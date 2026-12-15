"""Money lens review round auto-1 on PR #1127 (#711, decision #709 sections 4, 6.5, 6.6).

Four blocking findings, each with a deterministic test that is red on the code before the fix:

1. the withdrawal fence reaches the response handoff: a withdrawal that commits during the last
   await before the response (route) or the file (export) leaves no money prose in it;
2. the export authenticates every money record against its own consent generation and the kept
   HMAC keys, not one boolean for the whole file;
3. a failing eraser cannot restore authorization: the denial is durable, the cleanup is retried;
4. (G8, the official-source review, lives in the PR body, not here.)

Synthetic guests, keys, version ids and sentences only. Real routes, real consent service.
"""

from collections.abc import Iterator
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import update

from app.config import Settings
from app.domains.data_export import service as export_service
from app.domains.money_consent import MoneyConsentService, PostgresMoneyConsentRepository
from app.domains.readings.tables import ReadingRevisionRow
from app.main import create_app
from tests.readings.test_money_lens_storage import (  # noqa: F401  (registry is a fixture)
    RING_NEW_ONLY,
    RING_OLD,
    RING_ROTATED,
    _money,
    _money_rows,
    _note,
    _state,
    registry,
)
from tests.readings.test_money_read_fence import (
    COOKIE,
    ORIGIN,
    STORY,
    V1,
    V2,
    _accept,
    _code,
    _export_text,
    _guest,
    _with_money,
)

Client = tuple[TestClient, dict[str, str]]


@pytest.fixture
def world(registry: Any) -> Iterator[Client]:  # noqa: F811
    app = create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=[ORIGIN],
            guest_cookie_name=COOKIE,
            guest_cookie_secure=False,
            money_lens_enabled=True,
            money_hmac_keys=RING_OLD,
            money_consent_enabled=True,
            money_consent_version=V1,
        )
    )
    client = TestClient(app, base_url=ORIGIN)
    client.__enter__()
    try:
        headers, _token = _guest(client, "money-review-r1-owner-a-123456")
        _install(client)
        yield client, headers
    finally:
        client.__exit__(None, None, None)


class _FailingEraser:
    """An eraser that cannot read what it must delete (for example an unreadable ordinary plan)."""

    async def erase(self, session: Any, guest_id: UUID, keep_generations: Any = ()) -> int:
        raise RuntimeError("synthetic eraser failure")


def _install(client: TestClient, *, version: str = V1, eraser: Any = None) -> None:
    from app.domains.readings.money_erasure import PostgresMoneyDataEraser

    state = _state(client)
    state.money_consent = MoneyConsentService(
        PostgresMoneyConsentRepository(
            state.database.sessions,
            eraser or PostgresMoneyDataEraser(state.birth_chart_service._envelope),
        ),
        enabled=True,
        version=version,
    )


# --- finding 1: the fence reaches the response handoff ---------------------------------------
def test_a_withdrawal_during_the_last_await_of_the_context_route_returns_no_money(
    world: Client,
) -> None:
    client, headers = world
    _accept(client, headers)
    assert client.get("/v1/daily-note").status_code == 200
    daily = _state(client).daily_note_service
    real_check = daily.assert_current_birth_source
    consent = _state(client).money_consent
    fired: list[bool] = []

    async def withdraw_then_check(snapshot: Any) -> Any:
        result = await real_check(snapshot)
        if not fired:
            fired.append(True)
            await consent.withdraw(snapshot_owner(snapshot))
        return result

    def snapshot_owner(snapshot: Any) -> UUID:
        owner: UUID = snapshot.guest_id
        return owner

    daily.assert_current_birth_source = withdraw_then_check
    try:
        response = _money(client, headers, STORY)
    finally:
        del daily.assert_current_birth_source
    assert fired == [True], "the withdrawal did land in the window under test"
    assert response.status_code == 403 and _code(response) == "MONEY_LENS_CONSENT_MISSING"
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert _note(STORY) not in response.text
    assert _money_rows(client)["plans"] == []
    # Control: with no withdrawal in the window the same request is served.
    _accept(client, headers)
    served = _money(client, headers, STORY)
    assert served.status_code == 200 and _note(STORY) in served.text


def test_an_unreadable_consent_at_the_last_await_of_the_context_route_fails_closed(
    world: Client,
) -> None:
    client, headers = world
    _accept(client, headers)
    assert client.get("/v1/daily-note").status_code == 200
    real = _state(client).money_consent
    calls = 0

    class _FlakyAfterTheGate:
        async def money_generation(self, guest_id: UUID) -> UUID | None:
            nonlocal calls
            calls += 1
            if calls > 1:
                raise RuntimeError("synthetic consent read failure")
            generation: UUID | None = await real.money_generation(guest_id)
            return generation

    _state(client).money_consent = _FlakyAfterTheGate()
    try:
        response = _money(client, headers, STORY)
    finally:
        _state(client).money_consent = real
    assert calls == 2, "the consent was asked again after the last await"
    assert response.status_code == 403 and _note(STORY) not in response.text


def test_a_withdrawal_during_the_birth_check_of_the_export_leaves_no_money_in_the_file(
    world: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, headers = world
    _with_money(client, headers)
    consent = _state(client).money_consent
    original_assemble = export_service.DataExportService._assemble
    original_key = export_service.DataExportService._birth_key
    assembled: list[bool] = []
    fired: list[bool] = []

    async def assemble(self: Any, guest_id: UUID, *args: Any, **kwargs: Any) -> Any:
        result = await original_assemble(self, guest_id, *args, **kwargs)
        assembled.append(_note(STORY) in result.model_dump_json())
        return result

    async def birth_key(self: Any, guest_id: UUID) -> Any:
        found = await original_key(self, guest_id)
        if assembled and not fired:  # the last await before the file is handed back
            fired.append(True)
            await consent.withdraw(guest_id)
        return found

    monkeypatch.setattr(export_service.DataExportService, "_assemble", assemble)
    monkeypatch.setattr(export_service.DataExportService, "_birth_key", birth_key)
    body = _export_text(client, headers)
    assert fired == [True] and assembled[0] is True
    assert _note(STORY) not in body
    assert _money_rows(client)["plans"] == []


# --- finding 2: each exported money record is authenticated ----------------------------------
def test_a_reading_of_an_older_consent_version_is_not_exported_after_a_new_version_is_accepted(
    world: Client,
) -> None:
    client, headers = world
    _with_money(client, headers)  # V1 reading under the V1 generation
    assert _note(STORY) in _export_text(client, headers)
    _install(client, version=V2)
    _accept(client, headers, V2)  # the current generation is now the V2 one
    exported = client.post("/v1/session/data-export", headers=headers)
    assert exported.status_code == 200, exported.text
    assert _note(STORY) not in exported.text
    notes = exported.json()["daily_notes"]
    assert len(notes) == 1 and len(notes[0]["readings"]) == 1  # the ordinary reading stays
    # Control: a reading made under V2 is exported.
    assert _money(client, headers, STORY).status_code == 200
    assert _note(STORY) in _export_text(client, headers)


def test_an_export_without_the_keys_that_made_the_identities_has_no_money(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    _state(client).settings.money_hmac_keys = SecretStr(RING_ROTATED)
    assert _note(STORY) in _export_text(client, headers)  # control: the old key is kept
    _state(client).settings.money_hmac_keys = SecretStr(RING_NEW_ONLY)  # t0 dropped too early
    dropped = client.post("/v1/session/data-export", headers=headers)
    assert dropped.status_code == 200 and _note(STORY) not in dropped.text
    _state(client).settings.money_hmac_keys = None  # no ring at all
    none = client.post("/v1/session/data-export", headers=headers)
    assert none.status_code == 200 and _note(STORY) not in none.text
    assert len(none.json()["daily_notes"][0]["readings"]) == 1  # the ordinary reading stays


def test_a_money_record_whose_revision_key_was_tampered_with_is_not_exported(
    world: Client,
) -> None:
    client, headers = world
    _with_money(client, headers)
    revision = _money_rows(client)["revisions"][0]

    async def tamper(sessions: Any) -> None:
        async with sessions() as session, session.begin():
            await session.execute(
                update(ReadingRevisionRow)
                .where(ReadingRevisionRow.id == revision["id"])
                .values(revision_key="f" * 64)
            )

    client.portal.call(tamper, _state(client).database.sessions)  # type: ignore[union-attr]
    exported = client.post("/v1/session/data-export", headers=headers)
    assert exported.status_code == 200 and _note(STORY) not in exported.text
    assert len(exported.json()["daily_notes"][0]["readings"]) == 1


# --- finding 3: a failing eraser cannot restore authorization --------------------------------
def test_a_failing_eraser_cannot_restore_read_or_write_authorization(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    _install(client, eraser=_FailingEraser())
    failed = client.delete("/v1/session/money-consent", headers=headers)
    assert failed.status_code == 503, failed.text
    assert failed.json()["code"] == "MONEY_ERASURE_PENDING"
    assert failed.headers["cache-control"] == "no-store, max-age=0"
    assert "synthetic eraser failure" not in failed.text
    # The consent stays ended: no read, no replay, no write, no export of money.
    refused = _money(client, headers, STORY)
    assert refused.status_code == 403 and _code(refused) == "MONEY_LENS_CONSENT_MISSING"
    assert _note(STORY) not in refused.text
    status = client.get("/v1/session/money-consent")
    assert status.status_code == 200 and status.json()["consented"] is False
    assert _note(STORY) not in _export_text(client, headers)
    # The cleanup is retried separately: the same call again, now with a working eraser.
    assert len(_money_rows(client)["plans"]) == 1, "the failed cleanup left the rows in place"
    _install(client)
    retried = client.delete("/v1/session/money-consent", headers=headers)
    assert retried.status_code == 204, retried.text
    assert _money_rows(client)["plans"] == []
    # Control: a new acceptance is a fresh consent and works again.
    _accept(client, headers)
    assert _money(client, headers, STORY).status_code == 200
