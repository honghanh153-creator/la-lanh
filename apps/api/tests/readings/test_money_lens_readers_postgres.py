"""Reading, listing and exporting money readings against a withdrawal, on PostgreSQL (#935 AC3).

``test_money_lens_withdraw_postgres.py`` covers create and save against a withdrawal. This file
covers the readers. SQLite has no row locks, so it runs against a migrated, throwaway PostgreSQL
only (the ``postgres-concurrency`` CI job, or ``LA_LANH_TEST_POSTGRES_URL``); otherwise skipped.

The two orders are forced, not left to chance, by pausing at the hand-over of the response
(``money_delivery.hold_money_generation``), for the replay of ``POST /daily-note/context`` and for
``POST /session/data-export``:

* the withdrawal commits after the handler built the body and before the hand-over: the answer is
  a refusal and carries no money sentence;
* the withdrawal arrives while the hand-over holds the consent: it cannot commit until the bytes
  left, then it commits and deletes the money rows.

The list (``GET /saved-notes``) can only carry what the saved store accepted, so its race is a save
of the money revision against the withdrawal.

Each order has a control with the fence replaced by the defect it guards against (a plain read
instead of the held one, or no money check in the saved store). The control asserts the unsafe
outcome, so the safe assertions above it are shown to be able to fail.

Synthetic guests, key, consent version and sentences only.
"""

import asyncio
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from functools import partial
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.api.v1 import money_delivery
from app.domains.readings.models import ReadingPurpose
from app.domains.saved import postgres as saved_postgres
from app.domains.saved.errors import SavedRevisionUnavailable
from tests.daily.test_keep_action_postgres import postgres_url  # noqa: F401
from tests.readings.test_money_lens_api import SENTENCES
from tests.readings.test_money_lens_postgres import (  # noqa: F401  (fixtures)
    ANSWER_WITHIN,
    Guest,
    Rows,
    _approved_copy,
    _ok,
    _revision,
    _together,
    client,
)
from tests.readings.test_money_lens_storage import STORIES

STORY = STORIES[0]
MONEY_TEXT = SENTENCES["note"]
HELD_WINDOW = 1.5  # seconds the hand-over stays open while the withdrawal is already sent
READERS = ("read", "export")
REFUSED_STATUS = {"read": 403, "export": 409}


def _with_money(client: TestClient) -> tuple[Guest, str]:  # noqa: F811
    """A guest with a live consent and one stored money reading; the ordinary revision id.

    The daily note is opened first: the export lists readings under their daily note.
    """

    guest = Guest(client)
    _daily_note(guest)
    seed = _ok(guest.ordinary())[0]
    body = _ok(guest.money(STORY))[0]
    assert MONEY_TEXT in str(body)
    return guest, _revision(seed)


def _daily_note(guest: Guest) -> dict[str, Any]:
    response = guest.client.get("/v1/daily-note", headers=guest.headers)
    assert response.status_code == 200, response.text
    note: dict[str, Any] = response.json()
    return note


def _call(guest: Guest, reader: str) -> Any:
    if reader == "read":
        return guest.money(STORY)
    return guest.client.post("/v1/session/data-export", headers=guest.headers)


def _withdraw(guest: Guest) -> Any:
    return guest.client.delete("/v1/session/money-consent", headers=guest.headers)


def _read_while_withdrawing(
    guest: Guest, reader: str, reached: threading.Event, done: threading.Event
) -> tuple[Any, Any]:
    """Send the reader; once it is at the hand-over, send the withdrawal."""

    def withdraw() -> Any:
        assert reached.wait(ANSWER_WITHIN), "the reader never got to the hand-over"
        try:
            return _withdraw(guest)
        finally:
            done.set()

    answer, withdrawn = _together(lambda: _call(guest, reader), withdraw)
    return answer, withdrawn


# --- the withdrawal commits before the hand-over --------------------------------------------


def _withdraw_first(
    monkeypatch: pytest.MonkeyPatch, *, fenced: bool
) -> tuple[threading.Event, threading.Event]:
    """Pause at the hand-over until the withdrawal has committed.

    ``fenced=False`` is the defect: the consent is read before the pause and that stale answer is
    what the hand-over trusts.
    """

    reached, done = threading.Event(), threading.Event()
    real_hold = money_delivery.hold_money_generation

    @asynccontextmanager
    async def hold(consent: Any, guest_id: UUID) -> AsyncIterator[UUID | None]:
        stale = None if fenced else await consent.money_generation(guest_id)
        reached.set()
        assert await asyncio.to_thread(done.wait, ANSWER_WITHIN), "the withdrawal did not end"
        if not fenced:
            yield stale
            return
        async with real_hold(consent, guest_id) as live:
            yield live

    monkeypatch.setattr(money_delivery, "hold_money_generation", hold)
    return reached, done


@pytest.mark.parametrize("reader", READERS)
def test_a_withdrawal_committed_before_the_handover_sends_no_money(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    reader: str,
) -> None:
    guest, ordinary = _with_money(client)
    reached, done = _withdraw_first(monkeypatch, fenced=True)

    answer, withdrawn = _read_while_withdrawing(guest, reader, reached, done)

    assert withdrawn.status_code == 204, withdrawn.text
    assert answer.status_code == REFUSED_STATUS[reader], (answer.status_code, answer.text[:200])
    assert MONEY_TEXT not in answer.text
    assert Rows(client, ordinary).counts() == (0, 0, 0)


@pytest.mark.parametrize("reader", READERS)
def test_control_a_plain_read_before_the_handover_would_send_withdrawn_money(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    reader: str,
) -> None:
    guest, ordinary = _with_money(client)
    reached, done = _withdraw_first(monkeypatch, fenced=False)

    answer, withdrawn = _read_while_withdrawing(guest, reader, reached, done)

    assert withdrawn.status_code == 204, withdrawn.text
    assert answer.status_code == 200 and MONEY_TEXT in answer.text
    assert Rows(client, ordinary).counts() == (0, 0, 0)


# --- the withdrawal arrives while the hand-over is open -------------------------------------


def _hold_open(
    monkeypatch: pytest.MonkeyPatch, *, fenced: bool
) -> tuple[threading.Event, threading.Event, dict[str, bool]]:
    """Keep the hand-over open for a while with the withdrawal already sent, and record whether
    the withdrawal got through meanwhile. ``fenced=False`` reads the consent without the lock."""

    reached, done = threading.Event(), threading.Event()
    seen: dict[str, bool] = {}
    real_hold = money_delivery.hold_money_generation

    async def look(consent: Any, guest_id: UUID) -> None:
        reached.set()
        seen["withdrawal_answered"] = await asyncio.to_thread(done.wait, HELD_WINDOW)
        seen["consent_still_live"] = await consent.money_generation(guest_id) is not None

    @asynccontextmanager
    async def hold(consent: Any, guest_id: UUID) -> AsyncIterator[UUID | None]:
        if not fenced:
            generation = await consent.money_generation(guest_id)
            await look(consent, guest_id)
            yield generation
            return
        async with real_hold(consent, guest_id) as live:
            await look(consent, guest_id)
            yield live

    monkeypatch.setattr(money_delivery, "hold_money_generation", hold)
    return reached, done, seen


@pytest.mark.parametrize("reader", READERS)
def test_a_withdrawal_during_the_handover_waits_for_it(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    reader: str,
) -> None:
    guest, ordinary = _with_money(client)
    reached, done, seen = _hold_open(monkeypatch, fenced=True)

    answer, withdrawn = _read_while_withdrawing(guest, reader, reached, done)

    assert seen == {"withdrawal_answered": False, "consent_still_live": True}
    assert answer.status_code == 200 and MONEY_TEXT in answer.text
    assert withdrawn.status_code == 204, withdrawn.text
    assert Rows(client, ordinary).counts() == (0, 0, 0)


@pytest.mark.parametrize("reader", READERS)
def test_control_without_the_lock_the_withdrawal_commits_during_the_handover(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    reader: str,
) -> None:
    guest, _ordinary = _with_money(client)
    reached, done, seen = _hold_open(monkeypatch, fenced=False)

    answer, withdrawn = _read_while_withdrawing(guest, reader, reached, done)

    assert withdrawn.status_code == 204, withdrawn.text
    assert seen == {"withdrawal_answered": True, "consent_still_live": False}
    assert answer.status_code == 200 and MONEY_TEXT in answer.text


# --- the list -------------------------------------------------------------------------------


def _save_money_revision(
    client: TestClient,  # noqa: F811
    guest: Guest,
) -> tuple[str, Callable[[], str]]:
    """A call that hands the money revision straight to the saved service, past the route (which
    only ever freezes the ordinary reading)."""

    daily_note_id = UUID(_daily_note(guest)["id"])
    money_revision = _revision(_ok(guest.money(STORY))[0])
    state: Any = client.app.state  # type: ignore[attr-defined]
    owner = Rows(client, money_revision).guest_id

    async def prepare() -> tuple[UUID, Any]:
        snapshot = await state.daily_note_service.current_birth_snapshot(owner)
        projection = await state.reading_application_service.project(
            guest_id=owner,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=datetime.now(UTC),
        )
        reading = projection.active.model_copy(update={"revision_id": UUID(money_revision)})
        return snapshot.profile_id, reading

    profile_id, reading = client.portal.call(prepare)  # type: ignore[union-attr]

    async def save() -> str:
        try:
            await state.saved_note_service.save(
                guest_id=owner,
                daily_note_id=daily_note_id,
                profile_id=profile_id,
                reading=reading,
            )
        except SavedRevisionUnavailable:
            return "refused"
        return "saved"

    def run() -> str:
        return str(client.portal.call(save))  # type: ignore[union-attr]

    return money_revision, run


def _listed(guest: Guest) -> str:
    response = guest.client.get("/v1/saved-notes", headers=guest.headers)
    assert response.status_code == 200, response.text
    return str(response.text)


def test_a_money_save_racing_a_withdrawal_never_reaches_the_saved_list(
    client: TestClient,  # noqa: F811
) -> None:
    for _ in range(3):
        guest, _ordinary = _with_money(client)
        money_revision, save = _save_money_revision(client, guest)

        outcome, withdrawn = _together(save, partial(_withdraw, guest))

        assert withdrawn.status_code == 204, withdrawn.text
        assert outcome == "refused"
        assert money_revision not in _listed(guest)


def test_control_without_the_money_check_the_saved_list_carries_the_money_revision(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def never_money(*_args: Any) -> bool:
        return False

    monkeypatch.setattr(saved_postgres, "is_money_revision", never_money)
    guest, _ordinary = _with_money(client)
    money_revision, save = _save_money_revision(client, guest)

    assert save() == "saved"
    assert money_revision in _listed(guest)
    # The withdrawal still removes it (AC4), so the control leaves nothing behind.
    assert _withdraw(guest).status_code == 204
    assert money_revision not in _listed(guest)
