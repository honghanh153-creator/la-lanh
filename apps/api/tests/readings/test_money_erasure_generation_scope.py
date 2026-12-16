"""The deferred cleanup after a withdrawal only touches the ended generations (#711, decision #709
section 6, review auto-2 on #1127).

The withdrawal commits first and the cleanup takes the guest lock afterwards. In that gap the
owner can accept again (a new generation ``E2``) and read; the cleanup of ``E1`` must then leave
``E2``'s reading alone. Driven through the real routes: the "gap" is a hook that runs the accept
and the money read of ``E2`` right before the cleanup transaction starts. Synthetic guest, keys,
version ids and sentences; nothing real.
"""

import asyncio
from pathlib import Path
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.domains.money_consent.postgres import PostgresMoneyConsentRepository
from app.domains.readings.money_erasure import MoneyKeepUnprovable, PostgresMoneyDataEraser
from tests.readings.test_money_consent_wiring import (
    CONSENT_PATH,
    _accept,
    _generations,
    _money,
)
from tests.readings.test_money_lens_storage import _money as _money_story
from tests.readings.test_money_lens_storage import _money_rows, _state
from tests.readings.test_money_withdraw_erasure import _all, _base, _registry, on  # noqa: F401

Client = tuple[TestClient, dict[str, str], Path]


def _hook_between_the_two_transactions(
    monkeypatch: pytest.MonkeyPatch, client: TestClient, headers: dict[str, str]
) -> list[Any]:
    """Accept again and read money after the revocation committed, before the cleanup runs."""

    seen: list[Any] = []
    original = PostgresMoneyConsentRepository._cleanup

    def second_generation() -> None:
        _accept(client, headers)
        reading = _money(client, headers)
        assert reading.status_code == 200, reading.text
        seen.append(reading.json())

    async def cleanup(self: Any, eraser: Any, guest_id: UUID) -> None:
        if not seen:
            await asyncio.to_thread(second_generation)
        await original(self, eraser, guest_id)

    monkeypatch.setattr(PostgresMoneyConsentRepository, "_cleanup", cleanup)
    return seen


def test_cleanup_of_the_ended_generation_keeps_a_reading_made_in_the_gap(
    on: Client,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, headers, db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    assert client.get("/v1/daily-note").status_code == 200
    ordinary_before = _base(client)
    assert len(_money_rows(client)["plans"]) == 1
    first = _generations(db)

    seen = _hook_between_the_two_transactions(monkeypatch, client, headers)
    assert client.delete(CONSENT_PATH, headers=headers).status_code == 204

    assert len(seen) == 1
    first_and_second = _generations(db)
    assert len(first_and_second) == 2 and first_and_second[0] == first[0]
    # E1's reading is gone, E2's reading is still there and is served unchanged.
    rows = _money_rows(client)
    assert (len(rows["plans"]), len(rows["revisions"]), len(rows["projections"])) == (1, 1, 1)
    assert client.get(CONSENT_PATH).json()["consented"] is True
    replay = _money(client, headers)
    assert replay.status_code == 200
    assert replay.json() == seen[0]
    assert _base(client) == ordinary_before


def test_cleanup_of_the_ended_generation_can_go_red(
    on: Client,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Negative control: the old cleanup (delete everything of the owner) removes E2's reading."""

    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    original = PostgresMoneyDataEraser.erase

    async def erase_all(self: Any, session: Any, guest_id: UUID, keep: Any = ()) -> int:
        return await original(self, session, guest_id, frozenset())

    monkeypatch.setattr(PostgresMoneyDataEraser, "erase", erase_all)
    seen = _hook_between_the_two_transactions(monkeypatch, client, headers)
    assert client.delete(CONSENT_PATH, headers=headers).status_code == 204
    assert len(seen) == 1
    assert _money_rows(client)["plans"] == []  # E2's reading was deleted: the defect


def test_a_generation_that_cannot_be_proven_blocks_the_cleanup_and_keeps_both(
    on: Client,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Without a usable key ring E2's rows cannot be told from E1's: nothing is deleted, the
    withdrawal answers 'pending' (503) and a retry with the keys back finishes the job."""

    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    seen = _hook_between_the_two_transactions(monkeypatch, client, headers)
    eraser = _state(client).money_consent._store._eraser
    kept_keys = eraser._money_keys
    eraser._money_keys = None
    failed = client.delete(CONSENT_PATH, headers=headers)
    assert failed.status_code == 503 and failed.json()["code"] == "MONEY_ERASURE_PENDING"
    assert len(seen) == 1
    assert len(_money_rows(client)["plans"]) == 2  # neither generation was touched

    eraser._money_keys = kept_keys
    assert client.delete(CONSENT_PATH, headers=headers).status_code == 204
    assert _money_rows(client)["plans"] == []  # E2 withdrawn too: nothing is live, all goes
    assert _all(client)["reading_plans"] >= 1  # the ordinary Daily reading stays


class _Rows:
    def __init__(self, rows: list[Any]) -> None:
        self._rows = rows

    def all(self) -> list[Any]:
        return self._rows


class _RecordingSession:
    """Answers the one keyed-projection select and records every statement it is given."""

    def __init__(self, rows: list[Any]) -> None:
        self._rows = rows
        self.statements: list[Any] = []

    async def execute(self, statement: Any) -> _Rows:
        self.statements.append(statement)
        return _Rows(self._rows)


def test_no_keyed_rows_need_no_key_ring_to_prove_nothing() -> None:
    """A live generation but no keyed row: nothing to prove, so no key ring is needed."""

    eraser = PostgresMoneyDataEraser(None, None)  # type: ignore[arg-type]
    session = _RecordingSession([])
    kept = asyncio.run(
        eraser._proven_rows(session, UUID(int=1), frozenset({UUID(int=2)}))  # type: ignore[arg-type]
    )
    assert kept == ([], set())
    assert len(session.statements) == 1


def test_keyed_rows_without_a_key_ring_fail_closed_and_delete_nothing() -> None:
    row = (UUID(int=3), UUID(int=4), "keyed-variant", None, None)
    eraser = PostgresMoneyDataEraser(None, None)  # type: ignore[arg-type]
    session = _RecordingSession([row])
    with pytest.raises(MoneyKeepUnprovable):
        asyncio.run(
            eraser.erase(session, UUID(int=1), frozenset({UUID(int=2)}))  # type: ignore[arg-type]
        )
    # Only the keyed-projection select ran: no delete statement was issued.
    assert len(session.statements) == 1


SECOND_STORY = "month_end_shortfall"


def test_cleanup_keeps_every_story_of_the_live_generation_not_only_the_pointed_one(
    on: Client,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Review auto-3 on #1127: E2 asks two different stories before the cleanup resumes. Both
    plans share one projection whose pointer sits on the first revision; the second plan is not
    pointed to by anything and must still survive, and both stories must replay unchanged."""

    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200  # E1: one story, to be erased
    assert len(_money_rows(client)["plans"]) == 1

    seen: list[Any] = []
    original = PostgresMoneyConsentRepository._cleanup

    def second_generation_two_stories() -> None:
        _accept(client, headers)
        first = _money(client, headers)
        second = _money_story(client, headers, SECOND_STORY)
        assert first.status_code == 200 and second.status_code == 200, (first.text, second.text)
        seen.extend([first.json(), second.json()])

    async def cleanup(self: Any, eraser: Any, guest_id: UUID) -> None:
        if not seen:
            await asyncio.to_thread(second_generation_two_stories)
        await original(self, eraser, guest_id)

    monkeypatch.setattr(PostgresMoneyConsentRepository, "_cleanup", cleanup)
    assert client.delete(CONSENT_PATH, headers=headers).status_code == 204

    assert len(seen) == 2 and seen[0] != seen[1]
    rows = _money_rows(client)
    # E1's plan is gone; both E2 plans, their revisions and the one shared projection stay.
    assert (len(rows["plans"]), len(rows["revisions"]), len(rows["projections"])) == (2, 2, 1)
    assert _money(client, headers).json() == seen[0]
    assert _money_story(client, headers, SECOND_STORY).json() == seen[1]
    assert len(_money_rows(client)["plans"]) == 2  # replays, not new readings
