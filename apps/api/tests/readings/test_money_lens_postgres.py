"""Money lens storage under real concurrency on PostgreSQL (#711 AC2, #709 section 4).

``save_or_replay_money_reading`` is one guest-locked transaction: it takes ``SELECT ... FOR
UPDATE`` on the guest row, looks the reading up under every accepted key and only then writes plan,
revision and projection. SQLite cannot test that (two writers fail with "database is locked"), so
this runs against a migrated, throwaway PostgreSQL only: the ``postgres-concurrency`` CI job, or a
local one set in ``LA_LANH_TEST_POSTGRES_URL``. Otherwise it is skipped.

Each round sends requests together on one app (its event loop interleaves them) and then reads
the stored rows. What the contract promises, and what is asserted:

* the same guest, same moment, same sub-story twice: one plan, one revision, one projection;
  both answers name that revision (replay), no server error;
* the same guest, two sub-stories: two plans and two revisions in the one shared money scope; the
  single active pointer stays on one of them and never moves, neither answer loses its own
  revision, no server error, no deadlock;
* money racing the ordinary Daily read: the ordinary rows and pointer are untouched (warm), or are
  created exactly once (cold); money rows never leak into the ordinary scope;
* another guest: its rows are its own, and a lock held on one guest never holds up the other.

A control shows the test can fail: with the guest row lock turned into a no-op and the window
between the checks widened, the same race produces a server error or a second plan.

The flags are switched on only inside these tests, with a synthetic test key; each guest records a
real money consent through ``/v1/session/money-consent`` (no stand-in);
birth data is a synthetic date. No secret, no real person.
"""

from __future__ import annotations

import asyncio
import threading
import time
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.sql import Select

from app.config import Settings
from app.domains.guest.tables import GuestSessionRow
from app.domains.readings import postgres as readings_postgres
from app.domains.readings.tables import ReadingPlanRow, ReadingProjectionRow, ReadingRevisionRow
from app.main import create_app
from tests.daily.test_keep_action_postgres import postgres_url  # noqa: F401
from tests.readings.test_money_lens_api import SENTENCES, TEST_KEYS
from tests.readings.test_money_lens_storage import STORIES, _plain

ORIGIN = "http://127.0.0.1:5173"
COOKIE = "la_lanh_guest"
CONSENT_PATH = "/v1/session/money-consent"
CONSENT_VERSION = "synthetic-money-v1"  # opaque test id, not a real consent text
ROUNDS = 5
ANSWER_WITHIN = 90  # seconds; a deadlock fails the test instead of hanging the job
WINDOW = 0.15  # seconds the storage waits after its checks, to make a missing lock visible


@pytest.fixture(autouse=True)
def _approved_copy(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.domains.readings import money_lens_copy

    monkeypatch.setattr(
        money_lens_copy, "approved_copy", lambda entry_id: SENTENCES[entry_id.rsplit(".", 1)[1]]
    )


@pytest.fixture(autouse=True)
def _wide_window(monkeypatch: pytest.MonkeyPatch) -> None:
    """Wait inside the money transaction, between the guest lock and the lookup.

    With the lock this only makes the second request wait longer. Without it, both requests
    pass the lookup before either writes, which is the race the lock exists to prevent.
    """

    original = readings_postgres._require_snapshot

    async def slow(*args: Any, **kwargs: Any) -> None:
        await original(*args, **kwargs)
        await asyncio.sleep(WINDOW)

    monkeypatch.setattr(readings_postgres, "_require_snapshot", slow)


@pytest.fixture
def client(postgres_url: str) -> Iterator[TestClient]:  # noqa: F811
    app = create_app(
        Settings(
            environment="test",
            database_url=postgres_url,
            cors_origins=[ORIGIN],
            guest_cookie_name=COOKIE,
            guest_cookie_secure=False,
            money_lens_enabled=True,
            money_hmac_keys=TEST_KEYS,
            money_consent_enabled=True,
            money_consent_version=CONSENT_VERSION,
        )
    )
    # No consent stand-in: the app builds its own MoneyConsentService and each guest records a
    # real, live consent through the real route (see Guest).
    # A server error comes back as a 500 answer here, so the test can name it.
    with TestClient(app, base_url=ORIGIN, raise_server_exceptions=False) as test_client:
        yield test_client


def _together(*calls: Callable[[], Any]) -> list[Any]:
    with ThreadPoolExecutor(max_workers=len(calls)) as pool:
        futures = [pool.submit(call) for call in calls]
        return [future.result(timeout=ANSWER_WITHIN) for future in futures]


class Guest:
    """One synthetic guest: its own cookie and CSRF token, sent explicitly on each request."""

    def __init__(self, client: TestClient, *, consent: bool = True) -> None:
        self.client = client
        response = client.post(
            "/v1/guest-sessions",
            json={
                "consent_version": "birth-profile-v1",
                "purpose": "birth_profile_basic",
                "idempotency_key": f"money-pg-{uuid4().hex}",
            },
        )
        assert response.status_code in {200, 201}, response.text
        self.headers = {
            "Origin": ORIGIN,
            "X-CSRF-Token": response.json()["csrf_token"],
            "Cookie": f"{COOKIE}={client.cookies.get(COOKIE)}",
        }
        client.cookies.clear()
        profile = client.post(
            "/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=self.headers
        )
        assert profile.status_code == 200, profile.text
        if consent:
            accepted = client.post(
                CONSENT_PATH, json={"consent_version": CONSENT_VERSION}, headers=self.headers
            )
            assert accepted.status_code == 204, accepted.text

    def post(self, body: dict[str, Any]) -> Any:
        return self.client.post("/v1/daily-note/context", json=body, headers=self.headers)

    def money(self, story: str) -> Any:
        return self.post({"background_lens": "money", "money_situation": story})

    def ordinary(self) -> Any:
        return self.post({"background_lens": "auto"})


def _ok(*responses: Any) -> list[dict[str, Any]]:
    for response in responses:
        assert response.status_code == 200, (response.status_code, response.text[:200])
    return [response.json() for response in responses]


def _revision(body: dict[str, Any]) -> str:
    return str(body["active"]["revision_id"])


async def _guest_rows(sessions: Any, guest_id: UUID) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {}
    async with sessions() as session:
        for name, row_type in (
            ("plans", ReadingPlanRow),
            ("revisions", ReadingRevisionRow),
            ("projections", ReadingProjectionRow),
        ):
            rows = (
                await session.scalars(select(row_type).where(row_type.guest_id == guest_id))
            ).all()
            out[name] = [
                {column.name: getattr(row, column.name) for column in row.__table__.columns}
                for row in rows
            ]
    return out


async def _owner_of(sessions: Any, revision_id: str) -> UUID:
    async with sessions() as session:
        owner = await session.scalar(
            select(ReadingRevisionRow.guest_id).where(ReadingRevisionRow.id == UUID(revision_id))
        )
    assert owner is not None
    return UUID(str(owner))


class Rows:
    """The stored rows of one guest, split into money and ordinary by the encrypted plan lens."""

    def __init__(self, client: TestClient, revision_id: str) -> None:
        state: Any = client.app.state  # type: ignore[attr-defined]
        sessions = state.database.sessions
        self.guest_id: UUID = client.portal.call(_owner_of, sessions, revision_id)  # type: ignore[union-attr]
        tables = client.portal.call(_guest_rows, sessions, self.guest_id)  # type: ignore[union-attr]
        envelope = state.birth_chart_service._envelope
        is_money = {
            p["id"]: _plain(p, envelope).get("background_lens") == "money" for p in tables["plans"]
        }
        self.money_plans = [p for p in tables["plans"] if is_money[p["id"]]]
        self.other_plans = [p for p in tables["plans"] if not is_money[p["id"]]]
        money_ids = {p["id"] for p in self.money_plans}
        self.money_revisions = [r for r in tables["revisions"] if r["plan_id"] in money_ids]
        self.other_revisions = [r for r in tables["revisions"] if r["plan_id"] not in money_ids]
        revision_ids = {r["id"] for r in self.money_revisions}
        self.money_projections = [
            p
            for p in tables["projections"]
            if p["active_revision_id"] in revision_ids or p["available_revision_id"] in revision_ids
        ]
        self.other_projections = [
            p for p in tables["projections"] if p not in self.money_projections
        ]

    def counts(self) -> tuple[int, int, int]:
        return (len(self.money_plans), len(self.money_revisions), len(self.money_projections))

    def ordinary(self) -> dict[str, list[dict[str, Any]]]:
        def by_id(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
            return sorted(rows, key=lambda row: str(row["id"]))

        return {
            "plans": by_id(self.other_plans),
            "revisions": by_id(self.other_revisions),
            "projections": by_id(self.other_projections),
        }


def test_control_without_consent_the_same_request_is_refused_and_writes_nothing(
    client: TestClient,
) -> None:
    """Negative control for the consent fixture: no consent recorded, so 403 and 0 money rows."""

    guest = Guest(client, consent=False)
    seed = _ok(guest.ordinary())[0]
    before = Rows(client, _revision(seed))
    refused = guest.money(STORIES[0])
    assert refused.status_code == 403, (refused.status_code, refused.text[:200])
    assert "MONEY_LENS_CONSENT_MISSING" in refused.text
    after = Rows(client, _revision(seed))
    assert after.counts() == (0, 0, 0)
    assert after.ordinary() == before.ordinary()


def test_the_same_story_twice_at_once_is_stored_once_and_replayed(client: TestClient) -> None:
    for round_no in range(ROUNDS):
        guest = Guest(client)
        story = STORIES[round_no % len(STORIES)]
        first, second = _ok(*_together(partial(guest.money, story), partial(guest.money, story)))
        assert _revision(first) == _revision(second)
        assert first["scope_key"] == second["scope_key"]
        rows = Rows(client, _revision(first))
        assert rows.counts() == (1, 1, 1), (story, rows.counts())
        projection = rows.money_projections[0]
        assert str(projection["active_revision_id"]) == _revision(first)
        assert projection["available_revision_id"] is None
        again = _ok(guest.money(story))[0]
        assert _revision(again) == _revision(first)
        assert Rows(client, _revision(first)).counts() == (1, 1, 1)


def test_two_stories_at_once_each_keep_their_own_revision_and_the_pointer_stays(
    client: TestClient,
) -> None:
    for round_no in range(ROUNDS):
        guest = Guest(client)
        a, b = STORIES[round_no % 4], STORIES[(round_no + 1) % 4]
        first, second = _ok(*_together(partial(guest.money, a), partial(guest.money, b)))
        assert _revision(first) != _revision(second)
        assert first["scope_key"] == second["scope_key"]
        rows = Rows(client, _revision(first))
        assert rows.counts() == (2, 2, 1), (a, b, rows.counts())
        stored = {str(r["id"]) for r in rows.money_revisions}
        assert stored == {_revision(first), _revision(second)}
        projection = rows.money_projections[0]
        active = str(projection["active_revision_id"])
        assert active in {_revision(first), _revision(second)}
        assert projection["available_revision_id"] is None
        # Asking again replays each story's own revision and never moves the active place.
        for story, answer in ((a, first), (b, second)):
            assert _revision(_ok(guest.money(story))[0]) == _revision(answer)
        after = Rows(client, _revision(first))
        assert after.counts() == (2, 2, 1)
        assert str(after.money_projections[0]["active_revision_id"]) == active
        assert after.money_projections[0]["updated_at"] == projection["updated_at"]


def test_money_racing_the_ordinary_reading_leaves_the_ordinary_rows_alone(
    client: TestClient,
) -> None:
    for round_no in range(ROUNDS):
        guest = Guest(client)
        base = _ok(guest.ordinary())[0]
        before = Rows(client, _revision(base))
        assert before.counts() == (0, 0, 0)
        story = STORIES[round_no % len(STORIES)]
        money, ord_a, ord_b = _ok(
            *_together(partial(guest.money, story), guest.ordinary, guest.ordinary)
        )
        assert _revision(ord_a) == _revision(ord_b) == _revision(base)
        assert ord_a["scope_key"] == base["scope_key"] != money["scope_key"]
        assert _revision(money) != _revision(base)
        after = Rows(client, _revision(base))
        assert after.counts() == (1, 1, 1)
        assert after.ordinary() == before.ordinary()


def test_money_racing_a_first_ordinary_read_creates_each_scope_once(client: TestClient) -> None:
    for round_no in range(ROUNDS):
        guest = Guest(client)
        story = STORIES[round_no % len(STORIES)]
        money, ordinary = _ok(*_together(partial(guest.money, story), guest.ordinary))
        assert ordinary["scope_key"] != money["scope_key"]
        assert _revision(ordinary) != _revision(money)
        rows = Rows(client, _revision(money))
        assert rows.counts() == (1, 1, 1)
        assert [len(v) for v in rows.ordinary().values()] == [1, 1, 1]
        assert str(rows.other_projections[0]["scope_key"]) == ordinary["scope_key"]
        later = _ok(guest.ordinary())[0]
        assert _revision(later) == _revision(ordinary)


def test_two_guests_racing_keep_their_own_rows(client: TestClient) -> None:
    for round_no in range(ROUNDS):
        one, two = Guest(client), Guest(client)
        story = STORIES[round_no % len(STORIES)]
        a1, a2, b1, b2 = _ok(
            *_together(
                partial(one.money, story),
                partial(one.money, story),
                partial(two.money, story),
                partial(two.money, story),
            )
        )
        assert _revision(a1) == _revision(a2)
        assert _revision(b1) == _revision(b2)
        assert _revision(a1) != _revision(b1)
        assert a1["scope_key"] != b1["scope_key"]  # keyed by owner, so no shared scope
        rows_one, rows_two = Rows(client, _revision(a1)), Rows(client, _revision(b1))
        assert rows_one.guest_id != rows_two.guest_id
        assert rows_one.counts() == rows_two.counts() == (1, 1, 1)


def test_a_lock_held_on_one_guest_does_not_hold_up_another(client: TestClient) -> None:
    held = Guest(client)
    other = Guest(client)
    seed = _ok(held.ordinary())[0]
    owner = Rows(client, _revision(seed)).guest_id
    state: Any = client.app.state  # type: ignore[attr-defined]
    locked, release = threading.Event(), threading.Event()

    async def hold() -> None:
        async with state.database.sessions() as session, session.begin():
            await session.scalar(
                select(GuestSessionRow).where(GuestSessionRow.id == owner).with_for_update()
            )
            locked.set()
            await asyncio.to_thread(release.wait, ANSWER_WITHIN)

    holder = client.portal.start_task_soon(hold)  # type: ignore[union-attr]
    try:
        assert locked.wait(ANSWER_WITHIN)
        with ThreadPoolExecutor(max_workers=2) as pool:
            blocked = pool.submit(held.money, STORIES[0])
            started = time.monotonic()
            free = pool.submit(other.money, STORIES[0]).result(timeout=ANSWER_WITHIN)
            assert free.status_code == 200, free.text
            assert time.monotonic() - started < ANSWER_WITHIN
            time.sleep(1.0)
            assert not blocked.done(), "the locked guest's request must wait for its own lock"
            release.set()
            _ok(blocked.result(timeout=ANSWER_WITHIN))
    finally:
        release.set()
        holder.result(timeout=ANSWER_WITHIN)
    assert Rows(client, _revision(seed)).counts() == (1, 1, 1)


def test_control_without_the_guest_lock_the_same_race_is_caught(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The negative control: this test passes only when the race below really happens.

    The guest row lock is turned into a no-op for this test only. The same two simultaneous
    requests then both miss the lookup and both try to write: a server error (the unique key on
    the plan) or a second plan. If this stopped detecting anything, the tests above would prove
    nothing about the lock.
    """

    monkeypatch.setattr(Select, "with_for_update", lambda self, *args, **kwargs: self)
    caught = 0
    for round_no in range(3):
        guest = Guest(client)
        story = STORIES[round_no % len(STORIES)]
        answers = _together(partial(guest.money, story), partial(guest.money, story))
        statuses = [answer.status_code for answer in answers]
        revisions = {a.json()["active"]["revision_id"] for a in answers if a.status_code == 200}
        if any(s >= 500 for s in statuses) or len(revisions) > 1:
            caught += 1
            continue
        winner = next(a.json() for a in answers if a.status_code == 200)
        if Rows(client, _revision(winner)).counts() != (1, 1, 1):
            caught += 1
    assert caught >= 1, "removing the lock must make the race visible"
