"""Withdrawing the money consent deletes the money data (#935 AC4) and fences the commit (AC3).

Everything goes through the real routes: accept and withdraw on ``/v1/session/money-consent``,
readings on ``/v1/daily-note/context``. Guests, keys, version ids and sentences are synthetic
test values. "Which rows are money" is decided by the test's own oracle (the plaintext lens inside
the encrypted plan, ``_money_rows`` of the storage tests), never by the code under test.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.domains.readings import money_lens_copy
from app.domains.saved.tables import SavedNoteRow
from tests.readings.test_money_consent_wiring import (
    CONSENT_PATH,
    ORIGIN,
    VERSION,
    _accept,
    _build,
    _generations,
    _money,
    _withdraw,
)
from tests.readings.test_money_lens_storage import _money_rows, _state, _tables


@pytest.fixture(autouse=True)
def _registry(monkeypatch: pytest.MonkeyPatch) -> None:
    def approved(entry_id: str) -> str | None:
        return {
            "label": "synthetic label",
            "note": "Synthetic note for the money erasure test.",
            "light": "Synthetic light action.",
            "action": "Synthetic small action.",
        }[entry_id.rsplit(".", 1)[1]]

    monkeypatch.setattr(money_lens_copy, "approved_copy", approved)


@pytest.fixture
def on(tmp_path: Path) -> Iterator[tuple[TestClient, dict[str, str], Path]]:
    db = tmp_path / "money-erasure.db"
    client, headers = _build(db)
    try:
        yield client, headers, db
    finally:
        client.__exit__(None, None, None)


def _shape(client: TestClient) -> dict[str, int]:
    rows = _money_rows(client)
    return {name: len(rows[name]) for name in ("plans", "revisions", "projections")}


def _all(client: TestClient) -> dict[str, int]:
    tables = _tables(client)
    return {
        name: len(tables[name])
        for name in ("reading_plans", "reading_revisions", "reading_projections")
    }


def _saved(client: TestClient) -> list[UUID]:
    async def read(sessions: Any) -> list[UUID]:
        async with sessions() as session:
            return list(await session.scalars(select(SavedNoteRow.revision_id)))

    found: list[UUID] = client.portal.call(read, _state(client).database.sessions)  # type: ignore[union-attr]
    return found


def _base(client: TestClient) -> dict[str, list[dict[str, Any]]]:
    """The ordinary (non money) reading rows, found by the oracle's complement."""

    money = _money_rows(client)
    tables = _tables(client)
    out: dict[str, list[dict[str, Any]]] = {}
    for name, key in (
        ("reading_plans", "plans"),
        ("reading_revisions", "revisions"),
        ("reading_projections", "projections"),
    ):
        ids = {row["id"] for row in money[key]}
        out[name] = [row for row in tables[name] if row["id"] not in ids]
    return out


def _second_guest(client: TestClient) -> tuple[TestClient, dict[str, str]]:
    other = TestClient(client.app, base_url=ORIGIN)
    guest = other.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": "money-erasure-other-key-1234567890",
        },
    )
    assert guest.status_code in {200, 201}, guest.text
    headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
    born = other.post("/v1/birth-profile", json={"birth_date": "1991-02-03"}, headers=headers)
    assert born.status_code == 200, born.text
    return other, headers


# ---- 1. withdraw deletes the money data and only that ---------------------------------------


def test_withdraw_deletes_every_money_row_and_keeps_the_ordinary_daily(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    assert _shape(client) == {"plans": 1, "revisions": 1, "projections": 1}
    before_base = _base(client)
    assert before_base["reading_plans"], "the ordinary Daily must exist before the withdrawal"
    daily = client.get("/v1/daily-note")
    assert daily.status_code == 200

    _withdraw(client, headers)

    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
    # No keyed projection survives either (found by its lens, not only by the oracle).
    assert all(p["lens_variant"] is None for p in _tables(client)["reading_projections"])
    # The ordinary Daily reading rows are byte-for-byte what they were, and still served.
    assert _base(client) == before_base
    again = client.get("/v1/daily-note")
    assert again.status_code == 200
    assert again.json() == daily.json()
    # Chart, birth profile and account are untouched.
    assert client.get("/v1/birth-profile").status_code == 200
    assert client.get(CONSENT_PATH).status_code == 200


def test_withdraw_keeps_an_ordinary_reading_with_another_background_lens(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, _db = on
    _accept(client, headers)
    path = "/v1/daily-note/context"
    work = client.post(path, json={"background_lens": "work"}, headers=headers)
    assert work.status_code == 200, work.text
    assert _money(client, headers).status_code == 200
    # The "work" reading has its own (unkeyed, non null) lens identity: it is not money.
    assert any(p["lens_variant"] is not None for p in _base(client)["reading_projections"])
    before_base = _base(client)

    _withdraw(client, headers)

    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
    assert _base(client) == before_base
    replay = client.post(path, json={"background_lens": "work"}, headers=headers)
    assert replay.json() == work.json()


def test_withdraw_removes_the_saved_copy_of_a_money_revision_only(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    money = _money_rows(client)
    base = _base(client)
    owner = money["revisions"][0]["guest_id"]
    profile = money["revisions"][0]["profile_id"]

    async def add(sessions: Any) -> None:
        async with sessions() as session, session.begin():
            for revision in (money["revisions"][0], base["reading_revisions"][0]):
                session.add(
                    SavedNoteRow(
                        guest_id=owner,
                        daily_note_id=uuid4(),
                        note_snapshot={},
                        profile_id=profile,
                        revision_id=revision["id"],
                        reading_snapshot={},
                        saved_at=datetime.now(UTC),
                    )
                )

    client.portal.call(add, _state(client).database.sessions)  # type: ignore[union-attr]
    assert len(_saved(client)) == 2

    _withdraw(client, headers)

    assert _saved(client) == [base["reading_revisions"][0]["id"]]


# ---- 2. retry: idempotent, nothing comes back -----------------------------------------------


def test_a_retried_withdraw_changes_nothing_and_nothing_comes_back(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    _withdraw(client, headers)
    after_first = (_all(client), _base(client))
    _withdraw(client, headers)
    _withdraw(client, headers)
    assert (_all(client), _base(client)) == after_first
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
    # The retried withdraw did not create or revive a consent generation.
    assert len(_generations(db)) == 1
    refused = _money(client, headers)
    assert refused.status_code == 403
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}


def test_withdraw_deletes_even_when_the_consent_switch_was_turned_off_since(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, _db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    client.app.state.money_consent._enabled = False  # type: ignore[attr-defined]
    _withdraw(client, headers)
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}


# ---- 3. re-accept: a new generation, nothing of the old one is reused or shown ---------------


def test_accepting_again_after_withdraw_starts_from_nothing_with_a_new_generation(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    first = _money(client, headers).json()
    _withdraw(client, headers)
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
    _accept(client, headers)
    gen_1, gen_2 = _generations(db)
    assert gen_1 != gen_2
    second = _money(client, headers)
    assert second.status_code == 200, second.text
    assert second.json()["scope_key"] != first["scope_key"]
    assert second.json()["active"]["revision_id"] != first["active"]["revision_id"]
    # Exactly the new reading exists; no row of the old generation was kept or reused.
    assert _shape(client) == {"plans": 1, "revisions": 1, "projections": 1}
    old_ids = {first["active"]["revision_id"]}
    assert not old_ids & {row["id"] for row in _money_rows(client)["revisions"]}


# ---- 4. other owners are not touched --------------------------------------------------------


def test_withdrawing_one_owner_leaves_another_owners_money_data_alone(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, _db = on
    other_client, other = _second_guest(client)
    _accept(client, headers)
    assert (
        other_client.post(
            CONSENT_PATH, json={"consent_version": VERSION}, headers=other
        ).status_code
        == 204
    )
    mine = _money(client, headers)
    theirs = _money(other_client, other)
    assert mine.status_code == 200 and theirs.status_code == 200
    assert _shape(client) == {"plans": 2, "revisions": 2, "projections": 2}

    _withdraw(client, headers)

    remaining = _money_rows(client)
    assert {str(row["id"]) for row in remaining["revisions"]} == {
        theirs.json()["active"]["revision_id"]
    }
    assert len(remaining["plans"]) == 1 and len(remaining["projections"]) == 1
    replay = _money(other_client, other)
    assert replay.status_code == 200
    assert replay.json() == theirs.json()


# ---- 5. a request already in flight when the consent is withdrawn writes nothing -------------


def test_a_save_in_flight_when_the_consent_is_withdrawn_commits_no_money_row(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    real = client.app.state.money_consent  # type: ignore[attr-defined]

    class _WithdrawnAfterTheCheck:
        """The request passes the consent gate, then the person withdraws, then it saves."""

        async def money_generation(self, guest_id: UUID) -> UUID | None:
            generation: UUID | None = await real.money_generation(guest_id)
            await real.withdraw(guest_id)
            return generation

    client.app.state.money_consent = _WithdrawnAfterTheCheck()  # type: ignore[attr-defined]
    try:
        response = _money(client, headers)
    finally:
        client.app.state.money_consent = real  # type: ignore[attr-defined]

    assert response.status_code == 403, response.text
    assert response.json()["code"] == "MONEY_LENS_CONSENT_MISSING"
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert "family_remittance" not in response.text
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
    assert all(p["lens_variant"] is None for p in _tables(client)["reading_projections"])
    assert len(_generations(db)) == 1


def test_a_save_after_a_completed_withdraw_with_a_stale_generation_is_refused_too(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    """The fence is in the save, not only in the gate: a stale generation never commits."""

    client, headers, _db = on
    _accept(client, headers)
    real = client.app.state.money_consent  # type: ignore[attr-defined]

    class _Stale:
        def __init__(self) -> None:
            self.kept: UUID | None = None

        async def money_generation(self, guest_id: UUID) -> UUID | None:
            if self.kept is None:
                self.kept = await real.money_generation(guest_id)
            return self.kept

        enabled = True

        async def withdraw(self, guest_id: UUID) -> None:
            await real.withdraw(guest_id)

    stale = _Stale()
    client.app.state.money_consent = stale  # type: ignore[attr-defined]
    try:
        assert _money(client, headers).status_code == 200
        _withdraw(client, headers)
        assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
        # The consent is withdrawn but the gate still hands out the old generation.
        response = _money(client, headers)
    finally:
        client.app.state.money_consent = real  # type: ignore[attr-defined]
    assert response.status_code == 403, response.text
    assert _shape(client) == {"plans": 0, "revisions": 0, "projections": 0}
