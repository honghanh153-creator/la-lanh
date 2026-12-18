"""Money lens, data-subject paths (#711, decision #709 sections 5 and 9, US-03 AC22/AC23/AC27).

Export, deletion and history for a stored money reading, driven through the real routes with a
synthetic profile and synthetic test keys. The flag stays an explicit test setting; nothing here
enables anything in a real environment. No amount or user text is used: the money readings are the
approved-sentence stand-ins of ``test_money_lens_storage``.

What "correct" is, from the sources:
- Export: decision section 9 keeps listing/exporting stored readings when the flag is off, and only
  filters OLD clients (needs the client-capability contract and #935 consent generations, not
  built yet). So the person's own money reading is in their file, and the file carries no id, key
  or identity (the existing export contract).
- Deletion: every route that erases the person's data must leave no money plan, revision or
  projection row (no plaintext column exists for money, so the rows are the whole footprint).
- History: a money reading follows the ordinary Daily retention window exactly; past it, it is
  unavailable and is not served or replayed.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from app.domains.daily.tables import DailyNoteRow
from app.domains.history.postgres import PostgresHistoryRepository
from app.domains.history.tables import HistoryRetentionPolicyRow
from app.domains.readings.tables import ReadingPlanRow, ReadingProjectionRow, ReadingRevisionRow
from tests.readings.test_money_lens_storage import (  # noqa: F401  (registry is a fixture)
    K0,
    _client,
    _money,
    _money_rows,
    _note,
    _ordinary,
    _state,
    _tables,
    registry,
)

STORY = "family_remittance"
OTHER_STORY = "costly_social_invitation"
CONSENT = {"consent_version": "history-retention-v1"}


@pytest.fixture
def on(request: pytest.FixtureRequest) -> Iterator[tuple[TestClient, dict[str, str]]]:
    request.getfixturevalue("registry")  # the approved-sentence stand-in
    client, headers = _client()
    try:
        yield client, headers
    finally:
        client.__exit__(None, None, None)


def _export(client: TestClient, headers: dict[str, str]) -> Any:
    return client.post("/v1/session/data-export", headers=headers)


def _run(client: TestClient, work: Any) -> Any:
    return client.portal.call(work, _state(client).database.sessions)  # type: ignore[union-attr]


def _reading_row_count(client: TestClient) -> int:
    return sum(len(rows) for rows in _tables(client).values())


def _assert_no_reading_rows(client: TestClient) -> None:
    """The footprint check used by every deletion test: nothing of any reading is left."""

    left = {name: len(rows) for name, rows in _tables(client).items() if rows}
    assert not left, f"reading rows left behind: {left}"


def _age_everything(client: TestClient, days: int) -> None:
    """Move the synthetic readings and notes `days` into the past (rows are test data only)."""

    old = datetime.now(UTC) - timedelta(days=days)

    async def work(sessions: Any) -> None:
        async with sessions() as session, session.begin():
            await session.execute(
                update(ReadingProjectionRow).values(
                    local_date=old.date(), created_at=old, updated_at=old
                )
            )
            await session.execute(update(ReadingPlanRow).values(created_at=old))
            await session.execute(update(ReadingRevisionRow).values(created_at=old))
            await session.execute(update(DailyNoteRow).values(note_date=old.date(), created_at=old))

    _run(client, work)


def _activate_history(client: TestClient, headers: dict[str, str]) -> None:
    done = client.post("/v1/session/history-retention", headers=headers, json=CONSENT)
    assert done.status_code == 200, done.text


def _backdate_policy(client: TestClient, days: int) -> None:
    """The history policy was activated long ago (the 30-day disclosure transition is over)."""

    old = datetime.now(UTC) - timedelta(days=days)

    async def work(sessions: Any) -> None:
        async with sessions() as session, session.begin():
            await session.execute(update(HistoryRetentionPolicyRow).values(activated_at=old))

    _run(client, work)


def _two_money_readings_and_an_ordinary_one(
    client: TestClient, headers: dict[str, str]
) -> dict[str, Any]:
    assert client.get("/v1/daily-note").status_code == 200
    assert _ordinary(client, headers).status_code == 200
    first = _money(client, headers, STORY)
    second = _money(client, headers, OTHER_STORY)
    assert first.status_code == 200 and second.status_code == 200
    rows = _money_rows(client)
    assert [len(v) for v in rows.values()] == [2, 2, 1]
    return {"first": first.json(), "second": second.json()}


# --- (a) export ---------------------------------------------------------------------------
def _leaks(body: str, readings: dict[str, Any]) -> list[str]:
    """Anything that is an identity, a key or a pointer rather than text the person read."""

    revisions = _money_rows_ids(readings)
    needles = [K0, *revisions]
    return [needle for needle in needles if needle and needle in body]


def _money_rows_ids(readings: dict[str, Any]) -> list[str]:
    ids: list[str] = []
    for shown in readings.values():
        ids.append(str(shown["active"]["revision_id"]))
        ids.append(str(shown["scope_key"]))
    return ids


def test_the_persons_money_readings_are_in_their_export_without_ids_or_keys(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    readings = _two_money_readings_and_an_ordinary_one(client, headers)
    response = _export(client, headers)
    assert response.status_code == 200, response.text
    assert "no-store" in response.headers["cache-control"]
    exported = response.json()["daily_notes"][0]["readings"]
    # The ordinary reading and the money reading that is the active one of the money scope: the
    # export carries the active revision of each projection, as for every other Daily reading.
    # The second sub-story is a stored revision that is not the active one (see the handoff).
    assert len(exported) == 2
    text = str(exported)
    assert _note(STORY) in text
    assert _note(OTHER_STORY) not in text
    for reading in exported:
        assert set(reading) == {"sections", "evidence", "disclaimer"}
    assert _leaks(response.text, readings) == []


def test_the_export_leak_check_can_go_red(on: tuple[TestClient, dict[str, str]]) -> None:
    """Negative control: a body that carried a revision id or a key would be flagged."""

    client, headers = on
    readings = _two_money_readings_and_an_ordinary_one(client, headers)
    revision_id = str(readings["first"]["active"]["revision_id"])
    assert _leaks(f'{{"x": "{revision_id}"}}', readings) == [revision_id]
    assert _leaks(f'{{"x": "{K0}"}}', readings) == [K0]


# --- (b) deletion -------------------------------------------------------------------------
def test_deleting_the_guest_session_removes_every_money_row(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    before = _reading_row_count(client)
    assert before == 8
    with pytest.raises(AssertionError, match="rows left behind"):
        _assert_no_reading_rows(client)  # negative control: the check is red while rows exist
    deleted = client.delete("/v1/guest-session", headers=headers)
    assert deleted.status_code == 204, deleted.text
    _assert_no_reading_rows(client)


def test_clearing_history_removes_past_money_readings_and_keeps_todays(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    _activate_history(client, headers)
    # A manual clear keeps today's active readings, money exactly like the ordinary one, and
    # removes the stored revision that no projection points at (the second sub-story).
    assert client.delete("/v1/session/history", headers=headers).status_code == 204
    assert [len(v) for v in _money_rows(client).values()] == [1, 1, 1]
    assert _reading_row_count(client) == 6
    _age_everything(client, 3)
    assert client.delete("/v1/session/history", headers=headers).status_code == 204
    _assert_no_reading_rows(client)


def test_the_history_clear_check_can_go_red_when_money_rows_are_left_behind(
    on: tuple[TestClient, dict[str, str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    """Negative control: if the clear skipped the plans, the footprint check fails."""

    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    _activate_history(client, headers)
    _age_everything(client, 3)

    async def nothing(*_args: Any, **_kwargs: Any) -> list[Any]:
        return []

    monkeypatch.setattr(PostgresHistoryRepository, "_daily_plan_ids", nothing)
    assert client.delete("/v1/session/history", headers=headers).status_code == 204
    with pytest.raises(AssertionError, match="rows left behind"):
        _assert_no_reading_rows(client)
    assert len(_money_rows(client)["plans"]) == 2


def test_the_retention_purge_removes_expired_money_readings(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    _activate_history(client, headers)
    _backdate_policy(client, 60)
    _age_everything(client, 5)
    history = _state(client).history_service._repository
    removed = client.portal.call(history.purge_expired, datetime.now(UTC), 500)  # type: ignore[union-attr]
    assert removed > 0
    assert _money_rows(client) == {"plans": [], "revisions": [], "projections": []}
    _assert_no_reading_rows(client)


def test_a_birth_date_correction_removes_every_money_row(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    revision = client.get("/v1/birth-profile").json()["profile_revision"]
    corrected = client.put(
        "/v1/birth-profile/date",
        headers=headers,
        json={
            "birth_date": "1991-02-03",
            "confirm_birth_date": "1991-02-03",
            "expected_revision": revision,
        },
    )
    assert corrected.status_code == 200, corrected.text
    assert _money_rows(client) == {"plans": [], "revisions": [], "projections": []}


# --- (c) history --------------------------------------------------------------------------
def test_a_money_reading_past_the_history_window_is_unavailable_like_an_ordinary_one(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _two_money_readings_and_an_ordinary_one(client, headers)
    _activate_history(client, headers)
    _backdate_policy(client, 60)
    _age_everything(client, 5)
    ordinary = _ordinary(client, headers)
    money = _money(client, headers, STORY)
    assert money.status_code == ordinary.status_code
    if money.status_code != 200:
        assert money.json()["code"] == ordinary.json()["code"]
    assert _note(STORY) not in money.text
