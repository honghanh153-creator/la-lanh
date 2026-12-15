"""Money lens, the read side of the consent fence (#935 AC3, #711, decision #709 sections 5 and 9).

A guest with no live money consent (never accepted, withdrawn, a stale consent version, the consent
switch off) must get no money reading back from any read path; a guest with a live consent still
does; the ordinary Daily reading, the other lenses and the saved ordinary note are unaffected.

Driven through the real routes with the REAL consent service (not a stub), synthetic guests and
synthetic test keys. No amount, no user text, no real key. The approved-sentence stand-in of
``test_money_lens_storage`` supplies the money wording. The flags stay explicit test settings.

Traced readers of a money revision (the others only delete, or refuse a money id):
- POST /daily-note/context (read and replay): asks the consent every time, before any replay.
- GET /saved-notes and PUT /daily-note/{id}/saved: the route only freezes the ordinary active
  reading, so a money revision cannot be saved; proven below instead of rewritten.
- history: has no route that returns reading content (status, activate, clear only).
- POST /session/data-export: the one reader that returned money rows without asking the consent.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import pytest
import sqlalchemy
from fastapi.testclient import TestClient
from starlette.responses import JSONResponse

from app.api.v1 import money_delivery
from app.config import Settings
from app.domains.data_export import service as export_service
from app.domains.money_consent import MoneyConsentService, PostgresMoneyConsentRepository
from app.domains.readings.models import ReadingPurpose
from app.domains.readings.money_erasure import PostgresMoneyDataEraser
from app.domains.saved.errors import SavedRevisionUnavailable
from app.main import create_app
from tests.readings.test_money_lens_storage import (  # noqa: F401  (registry is a fixture)
    RING_OLD,
    _money,
    _money_rows,
    _note,
    _ordinary,
    _state,
    registry,
)

ORIGIN = "http://127.0.0.1:5173"
COOKIE = "la_lanh_guest"
V1 = "synthetic-money-v1"
V2 = "synthetic-money-v2"
STORY = "family_remittance"
Client = tuple[TestClient, dict[str, str]]


def _consent_service(client: TestClient, *, enabled: bool = True, version: str = V1) -> None:
    state = _state(client)
    state.money_consent = MoneyConsentService(
        PostgresMoneyConsentRepository(
            state.database.sessions, PostgresMoneyDataEraser(state.birth_chart_service._envelope)
        ),
        enabled=enabled,
        version=version,
    )


def _guest(client: TestClient, key: str) -> tuple[dict[str, str], str]:
    client.cookies.clear()
    created = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": key,
        },
    )
    assert created.status_code in {200, 201}, created.text
    headers = {"Origin": ORIGIN, "X-CSRF-Token": created.json()["csrf_token"]}
    birth = client.post("/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=headers)
    assert birth.status_code == 200, birth.text
    return headers, str(client.cookies.get(COOKIE))


def _become(client: TestClient, token: str) -> None:
    client.cookies.clear()
    client.cookies.set(COOKIE, token)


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
        headers, _token = _guest(client, "money-read-fence-owner-a-123456")
        _consent_service(client)
        yield client, headers
    finally:
        client.__exit__(None, None, None)


def _accept(client: TestClient, headers: dict[str, str], version: str = V1) -> None:
    done = client.post(
        "/v1/session/money-consent", json={"consent_version": version}, headers=headers
    )
    assert done.status_code == 204, done.text


def _export_text(client: TestClient, headers: dict[str, str]) -> str:
    response = client.post("/v1/session/data-export", headers=headers)
    assert response.status_code == 200, response.text
    assert "no-store" in response.headers["cache-control"]
    return response.text


def _code(response: Any) -> str:
    return str(response.json()["code"])


def _with_money(client: TestClient, headers: dict[str, str]) -> None:
    """The guest accepts, reads the ordinary Daily reading, then the money reading."""

    _accept(client, headers)
    assert client.get("/v1/daily-note").status_code == 200
    assert _ordinary(client, headers).status_code == 200
    assert _money(client, headers, STORY).status_code == 200


# --- read / replay: POST /daily-note/context ------------------------------------------------
def test_a_live_consent_reads_and_replays_the_money_reading(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    replay = _money(client, headers, STORY)
    assert replay.status_code == 200 and _note(STORY) in replay.text


def test_no_consent_ever_accepted_gets_no_money_reading(world: Client) -> None:
    client, headers = world
    refused = _money(client, headers, STORY)
    assert refused.status_code == 403 and _code(refused) == "MONEY_LENS_CONSENT_MISSING"
    assert _note(STORY) not in refused.text
    assert _money_rows(client)["plans"] == []


@pytest.mark.parametrize("how", ["stale-version", "switch-off", "withdrawn"])
def test_a_consent_that_is_not_live_replays_nothing(world: Client, how: str) -> None:
    client, headers = world
    _with_money(client, headers)
    if how == "stale-version":
        _consent_service(client, version=V2)
    elif how == "switch-off":
        _consent_service(client, enabled=False)
    else:
        assert client.delete("/v1/session/money-consent", headers=headers).status_code == 204
    again = _money(client, headers, STORY)
    assert again.status_code == 403 and _code(again) == "MONEY_LENS_CONSENT_MISSING"
    assert _note(STORY) not in again.text
    # Control: the ordinary reading and the base daily note do not depend on the money consent.
    ordinary = _ordinary(client, headers)
    assert ordinary.status_code == 200 and _note(STORY) not in ordinary.text
    assert client.get("/v1/daily-note").status_code == 200


# --- export: POST /session/data-export ------------------------------------------------------
def test_a_live_consent_has_the_money_reading_in_the_export(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    body = _export_text(client, headers)
    assert _note(STORY) in body
    assert len(client.post("/v1/session/data-export", headers=headers).json()["daily_notes"]) == 1


@pytest.mark.parametrize("how", ["stale-version", "switch-off", "withdrawn", "no-service"])
def test_an_export_without_a_live_consent_has_no_money_reading(world: Client, how: str) -> None:
    client, headers = world
    _with_money(client, headers)
    if how == "stale-version":
        _consent_service(client, version=V2)
    elif how == "switch-off":
        _consent_service(client, enabled=False)
    elif how == "no-service":
        del _state(client).money_consent
    else:
        assert client.delete("/v1/session/money-consent", headers=headers).status_code == 204
        assert _money_rows(client)["plans"] == []
    exported = client.post("/v1/session/data-export", headers=headers)
    assert exported.status_code == 200, exported.text
    assert _note(STORY) not in exported.text
    # Everything else is still in the file: the daily note and the ordinary reading.
    notes = exported.json()["daily_notes"]
    assert len(notes) == 1 and len(notes[0]["readings"]) == 1
    if how == "withdrawn":
        assert all(c["purpose"] != "money_context" for c in exported.json()["consents"])


def test_a_stale_consent_hides_but_does_not_delete_and_a_fresh_one_shows_it_again(
    world: Client,
) -> None:
    client, headers = world
    _with_money(client, headers)
    _consent_service(client, version=V2)
    assert _note(STORY) not in _export_text(client, headers)
    assert len(_money_rows(client)["plans"]) == 1  # hidden, not erased: only a withdrawal erases
    _consent_service(client, version=V1)
    assert _note(STORY) in _export_text(client, headers)


def test_the_export_fence_can_go_red(world: Client, monkeypatch: pytest.MonkeyPatch) -> None:
    """Negative control: with the filter taken out the same stale-version export leaks."""

    client, headers = world
    _with_money(client, headers)
    _consent_service(client, version=V2)
    assert _note(STORY) not in _export_text(client, headers)
    # Two independent layers hide a money reading without a live consent (the SQL filter and the
    # per-record check, review auto-1): taking out one alone still hides it...
    monkeypatch.setattr(export_service, "keyed_lens_projection", lambda: sqlalchemy.false())
    assert _note(STORY) not in _export_text(client, headers)
    # ...and taking out both leaks, so the control is real.
    monkeypatch.setattr(export_service, "is_keyed_lens_variant", lambda _variant: False)
    assert _note(STORY) in _export_text(client, headers)


def _withdraw_after_the_first_assembly(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> list[bool]:
    """The withdrawal commits right after the first assembly collected the money reading."""

    real = _state(client).money_consent
    collected: list[bool] = []
    original = export_service.DataExportService._assemble

    async def assemble(self: Any, guest_id: UUID, *args: Any, **kwargs: Any) -> Any:
        result = await original(self, guest_id, *args, **kwargs)
        collected.append(_note(STORY) in result.model_dump_json())
        if len(collected) == 1:
            await real.withdraw(guest_id)
        return result

    monkeypatch.setattr(export_service.DataExportService, "_assemble", assemble)
    return collected


def test_a_withdrawal_during_the_export_build_leaves_no_money_in_the_file(
    world: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The consent is asked again before the file is handed back; it ended meanwhile, so the file
    is rebuilt and the money text collected before the withdrawal is dropped."""

    client, headers = world
    _with_money(client, headers)
    collected = _withdraw_after_the_first_assembly(client, monkeypatch)
    body = _export_text(client, headers)
    assert collected[0] is True, "the first assembly did collect the money reading"
    assert len(collected) == 2 and collected[1] is False
    assert _note(STORY) not in body


def _repeat_the_first_generation(monkeypatch: pytest.MonkeyPatch) -> None:
    """The service's own second look repeats its first answer, so it never sees the withdrawal."""

    first: list[UUID | None] = []
    real_generation = export_service._money_generation

    async def first_answer_forever(checker: Any, guest_id: UUID) -> UUID | None:
        # The first answer (the live generation, still the one each record authenticates against)
        # is repeated for every later look, so the second look can never see the withdrawal.
        if not first:
            first.append(await real_generation(checker, guest_id))
        return first[0]

    monkeypatch.setattr(export_service, "_money_generation", first_answer_forever)


def test_the_hand_over_fence_refuses_a_file_the_service_let_through(
    world: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    """With the service's second look taken out, the response itself still checks the consent
    under the hold at the moment it sends: the stale file is refused (409, ask again)."""

    client, headers = world
    _with_money(client, headers)
    collected = _withdraw_after_the_first_assembly(client, monkeypatch)
    _repeat_the_first_generation(monkeypatch)
    refused = client.post("/v1/session/data-export", headers=headers)
    assert refused.status_code == 409 and _note(STORY) not in refused.text
    assert len(collected) == 1


def test_the_in_flight_fence_can_go_red(world: Client, monkeypatch: pytest.MonkeyPatch) -> None:
    """Negative control: with the service's second look AND the hand-over fence taken out, the
    first assembly wins and the money text collected before the withdrawal is handed over."""

    client, headers = world
    _with_money(client, headers)
    collected = _withdraw_after_the_first_assembly(client, monkeypatch)
    _repeat_the_first_generation(monkeypatch)
    monkeypatch.setattr(money_delivery.MoneyDeliveryResponse, "__call__", JSONResponse.__call__)
    assert _note(STORY) in _export_text(client, headers)
    assert len(collected) == 1


# --- the other owner ------------------------------------------------------------------------
def test_another_owner_never_gets_the_money_reading_of_a_live_owner(world: Client) -> None:
    client, headers_a = world
    token_a = str(client.cookies.get(COOKIE))
    _with_money(client, headers_a)
    headers_b, token_b = _guest(client, "money-read-fence-owner-b-123456")
    # B never accepted: a read is refused and B's export has no text of A.
    refused = _money(client, headers_b, STORY)
    assert refused.status_code == 403 and _note(STORY) not in refused.text
    assert _note(STORY) not in _export_text(client, headers_b)
    # B accepts but has no money reading of its own: still nothing of A in B's file.
    _accept(client, headers_b)
    assert client.get("/v1/daily-note").status_code == 200
    assert _note(STORY) not in _export_text(client, headers_b)
    # Control: A, still consented, keeps the reading.
    _become(client, token_a)
    assert _note(STORY) in _export_text(client, headers_a)
    # B withdrawing does not touch A.
    _become(client, token_b)
    assert client.delete("/v1/session/money-consent", headers=headers_b).status_code == 204
    _become(client, token_a)
    assert _note(STORY) in _export_text(client, headers_a)
    assert len(_money_rows(client)["plans"]) == 1


# --- saved notes ----------------------------------------------------------------------------
def test_a_money_revision_cannot_be_saved_and_the_saved_list_never_carries_it(
    world: Client,
) -> None:
    client, headers = world
    _with_money(client, headers)
    note = client.get("/v1/daily-note").json()
    money_revision = _money(client, headers, STORY).json()["active"]["revision_id"]
    refused = client.put(
        f"/v1/daily-note/{note['id']}/saved", json={"revision_id": money_revision}, headers=headers
    )
    assert refused.status_code in {403, 404, 409, 422}, refused.text
    assert _note(STORY) not in refused.text
    assert client.get("/v1/saved-notes").json() == []
    # Control: the ordinary save works, and its list and export never hold the money text.
    ordinary_revision = note["reading_projection"]["active"]["revision_id"]
    saved = client.put(
        f"/v1/daily-note/{note['id']}/saved",
        json={"revision_id": ordinary_revision},
        headers=headers,
    )
    assert saved.status_code == 200, saved.text
    listed = client.get("/v1/saved-notes")
    assert listed.status_code == 200 and "no-store" in listed.headers["cache-control"]
    assert len(listed.json()) == 1 and _note(STORY) not in listed.text
    assert listed.json()[0]["revision_id"] == ordinary_revision
    _consent_service(client, version=V2)  # stale consent: the saved ordinary note is unaffected
    assert len(client.get("/v1/saved-notes").json()) == 1
    assert _note(STORY) not in _export_text(client, headers)


def test_the_saved_store_itself_refuses_a_money_revision(world: Client) -> None:
    """The fence is at the commit, not only in the route: a caller that hands the saved service
    a money revision id (a future route) still cannot freeze it (#935 AC3, decision #709 s5)."""

    client, headers = world
    _with_money(client, headers)
    note = client.get("/v1/daily-note").json()
    money_revision = UUID(_money(client, headers, STORY).json()["active"]["revision_id"])
    ordinary_revision = UUID(note["reading_projection"]["active"]["revision_id"])
    state = _state(client)

    async def attempt(revision_id: UUID) -> str:
        verified = await state.guest_session_service.verify_csrf(
            client.cookies.get(COOKIE), headers["X-CSRF-Token"]
        )
        snapshot = await state.daily_note_service.current_birth_snapshot(verified.id)
        projection = await state.reading_application_service.project(
            guest_id=verified.id,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=datetime.now(UTC),
        )
        reading = projection.active.model_copy(update={"revision_id": revision_id})
        try:
            await state.saved_note_service.save(
                guest_id=verified.id,
                daily_note_id=UUID(note["id"]),
                profile_id=snapshot.profile_id,
                reading=reading,
            )
        except SavedRevisionUnavailable:
            return "refused"
        return "saved"

    assert client.portal is not None
    assert client.portal.call(attempt, money_revision) == "refused"
    assert client.get("/v1/saved-notes").json() == []
    # Control: the same call path saves the ordinary revision, so the refusal is the money fence.
    assert client.portal.call(attempt, ordinary_revision) == "saved"
    assert len(client.get("/v1/saved-notes").json()) == 1
