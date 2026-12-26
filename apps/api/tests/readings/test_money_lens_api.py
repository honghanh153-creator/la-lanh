"""Money lens API (#711): flag OFF by default, closed contract, fail closed gates, AC22.

Keys here are synthetic test values, never a real secret.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from hashlib import sha256
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.guest.tables import MONEY_CONSENT_PURPOSE, ConsentRow
from app.domains.readings import money_lens_copy
from app.domains.readings.models import MoneySituation
from app.domains.readings.money_lens import MoneyKeyRing, MoneyKeyRingError
from app.main import create_app

TEST_KEYS = "t1:" + "ab" * 32 + ",t0:" + "cd" * 32
SITUATIONS = [item.value for item in MoneySituation]
CANARY = "CANARY-ZXQ-7731"
SENTENCES = {
    "label": "Chuyện tiền của bạn",
    "note": "Hôm nay chuyện tiền có thể làm bạn nghĩ nhiều hơn thường lệ.",
    "light": "Viết ra một khoản cần lo trước, trong hai phút.",
    "action": "Chọn một khoản để xem lại cho kỹ trong hôm nay.",
}


GENERATION = UUID("00000000-0000-4000-8000-0000000000e1")


class _Consent:
    """Synthetic #935 stand-in: a fixed consent generation (``E``) or none."""

    def __init__(self, allowed: bool, generation: UUID = GENERATION, sessions: Any = None) -> None:
        self.allowed = allowed
        self.generation = generation
        self._sessions = sessions

    async def money_generation(self, guest_id: UUID) -> UUID | None:
        if not self.allowed:
            return None
        if self._sessions is not None:
            # The save re-checks the generation in its transaction (#935): make it a live row.
            async with self._sessions() as session, session.begin():
                if await session.get(ConsentRow, self.generation) is None:
                    session.add(
                        ConsentRow(
                            id=self.generation,
                            guest_id=guest_id,
                            version=f"synthetic-{self.generation}",
                            purpose=MONEY_CONSENT_PURPOSE,
                            accepted_at=datetime.now(UTC),
                        )
                    )
        return self.generation


def _client(**settings: Any) -> tuple[TestClient, dict[str, str]]:
    app = create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=["http://127.0.0.1:5173"],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            **settings,
        )
    )
    client = TestClient(app, base_url="http://127.0.0.1:5173")
    client.__enter__()
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": "money-lens-context-1234567890",
        },
    )
    assert guest.status_code in {200, 201}, guest.text
    headers = {"Origin": "http://127.0.0.1:5173", "X-CSRF-Token": guest.json()["csrf_token"]}
    assert (
        client.post(
            "/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=headers
        ).status_code
        == 200
    )
    return client, headers


@pytest.fixture
def approved(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake(entry_id: str) -> str | None:
        return SENTENCES[entry_id.rsplit(".", 1)[1]]

    monkeypatch.setattr(money_lens_copy, "approved_copy", fake)


@pytest.fixture
def on() -> Iterator[tuple[TestClient, dict[str, str]]]:
    client, headers = _client(money_lens_enabled=True, money_hmac_keys=TEST_KEYS)
    client.app.state.money_consent = _Consent(True, sessions=client.app.state.database.sessions)  # type: ignore[attr-defined]
    try:
        yield client, headers
    finally:
        client.__exit__(None, None, None)


def _post(client: TestClient, headers: dict[str, str], body: dict[str, Any]) -> Any:
    return client.post("/v1/daily-note/context", json=body, headers=headers)


def _money(situation: str) -> dict[str, str]:
    return {"background_lens": "money", "money_situation": situation}


def test_flag_off_by_default_refuses_without_echo() -> None:
    client, headers = _client()
    try:
        assert Settings().money_lens_enabled is False
        for body in (_money("family_remittance"), _money(CANARY)):
            response = _post(client, headers, body)
            assert response.status_code in {403, 422}
            assert CANARY not in response.text
            assert "family_remittance" not in response.text
            assert response.headers["cache-control"] == "no-store, max-age=0"
        assert _post(client, headers, _money("family_remittance")).json()["code"] == (
            "MONEY_LENS_DISABLED"
        )
        # money_situation on another lens is refused whatever the flag.
        other = _post(client, headers, {"background_lens": "work", "money_situation": "x"})
        assert other.status_code == 422
        assert _post(client, headers, {"background_lens": "work"}).status_code == 200
    finally:
        client.__exit__(None, None, None)


@pytest.mark.parametrize("situation", SITUATIONS)
def test_four_sub_stories_are_served_when_flag_keys_consent_and_copy_are_present(
    on: tuple[TestClient, dict[str, str]], approved: None, situation: str
) -> None:
    client, headers = on
    response = _post(client, headers, _money(situation))
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store, max-age=0"
    active = response.json()["active"]
    assert active["sections"]["manifestation"] == SENTENCES["note"]
    assert active["sections"]["micro_action"] == SENTENCES["action"]
    assert active["lighter_action"]["action"] == SENTENCES["light"]
    assert active["experiment"] is None
    assert response.json()["available_update"] is None


@pytest.mark.parametrize(
    "body",
    [
        {"background_lens": "money"},
        {"background_lens": "money", "money_situation": None},
        {"background_lens": "money", "money_situation": "not_a_story"},
        {"background_lens": "money", "money_situation": ["month_end_shortfall"]},
        {"background_lens": "money", "money_situation": 120000},
        {"background_lens": "money", "money_situation": "month_end_shortfall", "amount": 5},
        {"background_lens": "work", "money_situation": "month_end_shortfall"},
        {"background_lens": "auto", "money_situation": "month_end_shortfall"},
        {"background_lens": "money", "money_situation": "month_end_shortfall", "voice": "roast"},
    ],
)
def test_bad_or_missing_sub_story_and_roast_voice_are_422_without_echo(
    on: tuple[TestClient, dict[str, str]], approved: None, body: dict[str, Any]
) -> None:
    client, headers = on
    response = _post(client, headers, body)
    assert response.status_code == 422
    assert response.json()["code"] == "INPUT_INVALID"
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert "month_end" not in response.text and "120000" not in response.text


def test_free_text_is_not_echoed(on: tuple[TestClient, dict[str, str]], approved: None) -> None:
    client, headers = on
    response = _post(client, headers, _money(CANARY))
    assert response.status_code == 422
    assert CANARY not in response.text


def test_unapproved_copy_is_not_served(on: tuple[TestClient, dict[str, str]]) -> None:
    # No monkeypatch: the real registry has no approved money sentence yet.
    client, headers = on
    response = _post(client, headers, _money("family_remittance"))
    assert response.status_code == 403
    assert response.json()["code"] == "MONEY_LENS_COPY_UNAPPROVED"


def test_partly_approved_set_is_not_served(
    on: tuple[TestClient, dict[str, str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    client, headers = on
    monkeypatch.setattr(
        money_lens_copy,
        "approved_copy",
        lambda entry_id: None if entry_id.endswith(".action") else "Câu đã duyệt.",
    )
    assert _post(client, headers, _money("month_end_shortfall")).status_code == 403


def test_flag_off_serves_nothing_even_with_every_other_gate_open(approved: None) -> None:
    # Keys, a live consent generation and fully approved copy are present; only the flag is off.
    client, headers = _client(money_hmac_keys=TEST_KEYS)
    client.app.state.money_consent = _Consent(True, sessions=client.app.state.database.sessions)  # type: ignore[attr-defined]
    try:
        for situation in SITUATIONS:
            response = _post(client, headers, _money(situation))
            assert response.status_code == 403
            assert response.json()["code"] == "MONEY_LENS_DISABLED"
            assert not any(sentence in response.text for sentence in SENTENCES.values())
    finally:
        client.__exit__(None, None, None)


@pytest.mark.parametrize("pending", money_lens_copy.MONEY_COPY_PARTS)
@pytest.mark.parametrize("situation", SITUATIONS)
def test_any_one_pending_part_withholds_the_whole_story(
    on: tuple[TestClient, dict[str, str]],
    monkeypatch: pytest.MonkeyPatch,
    situation: str,
    pending: str,
) -> None:
    client, headers = on
    held_back = money_lens_copy.money_copy_id(situation, pending)
    monkeypatch.setattr(
        money_lens_copy,
        "approved_copy",
        lambda entry_id: None if entry_id == held_back else SENTENCES["note"],
    )
    response = _post(client, headers, _money(situation))
    assert response.status_code == 403
    assert response.json()["code"] == "MONEY_LENS_COPY_UNAPPROVED"
    assert SENTENCES["note"] not in response.text


def test_missing_consent_fails_closed(approved: None) -> None:
    client, headers = _client(money_lens_enabled=True, money_hmac_keys=TEST_KEYS)
    try:  # no checker installed: default refuses
        response = _post(client, headers, _money("family_remittance"))
        assert response.status_code == 403
        assert response.json()["code"] == "MONEY_LENS_CONSENT_MISSING"
        client.app.state.money_consent = _Consent(False)  # type: ignore[attr-defined]
        assert _post(client, headers, _money("family_remittance")).status_code == 403
    finally:
        client.__exit__(None, None, None)


@pytest.mark.parametrize("keys", [None, "", "short:abcd", "bad key:" + "ab" * 32])
def test_missing_or_bad_keys_fail_closed(approved: None, keys: str | None) -> None:
    client, headers = _client(money_lens_enabled=True, money_hmac_keys=keys)
    client.app.state.money_consent = _Consent(True, sessions=client.app.state.database.sessions)  # type: ignore[attr-defined]
    try:
        response = _post(client, headers, _money("family_remittance"))
        assert response.status_code == 403
        assert response.json()["code"] == "MONEY_LENS_KEYS_MISSING"
    finally:
        client.__exit__(None, None, None)


def test_requires_owner_csrf_and_origin(
    on: tuple[TestClient, dict[str, str]], approved: None
) -> None:
    client, headers = on
    body = _money("family_remittance")
    no_csrf = client.post(
        "/v1/daily-note/context", json=body, headers={"Origin": headers["Origin"]}
    )
    bad_origin = client.post(
        "/v1/daily-note/context",
        json=body,
        headers={**headers, "Origin": "https://evil.example"},
    )
    assert no_csrf.status_code in {400, 401, 403}
    assert bad_origin.status_code in {400, 401, 403}
    for response in (no_csrf, bad_origin):
        assert response.headers["cache-control"] == "no-store, max-age=0"
        assert SENTENCES["note"] not in response.text
    client.cookies.clear()
    stranger = client.post("/v1/daily-note/context", json=body, headers=headers)
    assert stranger.status_code in {401, 403}
    assert SENTENCES["note"] not in stranger.text


def _reading_rows(client: TestClient) -> int:
    from sqlalchemy import func, select

    from app.domains.readings.tables import (
        ReadingPlanRow,
        ReadingProjectionRow,
        ReadingRevisionRow,
    )

    async def count(sessions: Any) -> int:
        total = 0
        async with sessions() as session:
            for row in (ReadingPlanRow, ReadingRevisionRow, ReadingProjectionRow):
                total += int(await session.scalar(select(func.count()).select_from(row)) or 0)
        return total

    return int(client.portal.call(count, client.app.state.database.sessions))  # type: ignore[union-attr, attr-defined]


def test_rejected_owner_csrf_origin_requests_serve_and_write_nothing_valid_one_does(
    on: tuple[TestClient, dict[str, str]], approved: None
) -> None:
    # AC4 (#711, US-03 AC27) with every other gate open: the guard runs first, so a rejected
    # request gets a no-store refusal, no sentence, and leaves no reading row behind. The last
    # request is the positive control: the same body with valid headers is served and stored.
    client, headers = on
    body = _money("family_remittance")
    before = _reading_rows(client)
    rejected = {
        "csrf missing": {"Origin": headers["Origin"]},
        "csrf wrong": {**headers, "X-CSRF-Token": "x" * 43},
        "origin foreign": {**headers, "Origin": "https://evil.example"},
        "origin missing": {"X-CSRF-Token": headers["X-CSRF-Token"]},
    }
    for name, bad_headers in rejected.items():
        response = client.post("/v1/daily-note/context", json=body, headers=bad_headers)
        assert response.status_code in {400, 401, 403}, name
        assert response.headers["cache-control"] == "no-store, max-age=0", name
        assert SENTENCES["note"] not in response.text, name
    assert _reading_rows(client) == before
    served = client.post("/v1/daily-note/context", json=body, headers=headers)
    assert served.status_code == 200, served.text
    assert served.headers["cache-control"] == "no-store, max-age=0"
    assert _reading_rows(client) > before


def test_changing_lens_keeps_facts_factors_and_evidence(
    on: tuple[TestClient, dict[str, str]], approved: None
) -> None:
    client, headers = on
    base = _post(client, headers, {"background_lens": "auto"}).json()["active"]
    for situation in SITUATIONS:
        money = _post(client, headers, _money(situation)).json()["active"]
        for key in ("evidence", "mode", "precision", "tradition", "purpose", "disclaimer"):
            assert money[key] == base[key]
        assert money["sections"]["hook"] == base["sections"]["hook"]
        assert money["sections"]["thesis"] == base["sections"]["thesis"]
        assert money["sections"]["manifestation"] != base["sections"]["manifestation"]


def test_three_downstream_bodies_reject_money(
    on: tuple[TestClient, dict[str, str]], approved: None
) -> None:
    client, headers = on
    note = client.get("/v1/daily-note").json()
    revision = note["reading_projection"]["active"]["revision_id"]
    share = client.post(
        f"/v1/daily-note/{note['id']}/share-artifacts",
        json={"revision_id": revision, "background_lens": "money"},
        headers=headers,
    )
    resonance = client.put(
        f"/v1/daily-note/{note['id']}/resonance",
        json={
            "choice": "yes",
            "consent_version": "x",
            "revision_id": revision,
            "background_lens": "money",
        },
        headers=headers,
    )
    experiment = client.put(
        f"/v1/daily-note/{note['id']}/experiment",
        json={
            "revision_id": revision,
            "background_lens": "money",
            "action_key": "a" * 64,
            "consent_version": "x",
        },
        headers=headers,
    )
    for response in (share, resonance, experiment):
        assert response.status_code == 422
        assert response.json()["code"] == "INPUT_INVALID"
        assert "money" not in response.text


def test_money_reading_is_not_kept_when_the_angle_is_left_out(approved: None) -> None:
    # The app no longer sends the angle (US-30 AC-LC-07). A money reading offers no action, and
    # asking to keep one without naming an angle is still refused.
    client, headers = _client(
        money_lens_enabled=True, money_hmac_keys=TEST_KEYS, keep_action_all_profiles=True
    )
    state: Any = client.app.state  # type: ignore[attr-defined]
    state.money_consent = _Consent(True, sessions=state.database.sessions)
    try:
        note = client.get("/v1/daily-note").json()
        money = _post(client, headers, _money("family_remittance")).json()["active"]
        response = client.put(
            f"/v1/daily-note/{note['id']}/experiment",
            json={
                "revision_id": money["revision_id"],
                "action_key": "a" * 64,
                "consent_version": "action-experiment-v1",
            },
            headers=headers,
        )
        assert response.status_code == 404
    finally:
        client.__exit__(None, None, None)


def test_money_never_reaches_generation(monkeypatch: pytest.MonkeyPatch, approved: None) -> None:
    client, headers = _client(money_lens_enabled=True, money_hmac_keys=TEST_KEYS)
    state: Any = client.app.state  # type: ignore[attr-defined]
    state.money_consent = _Consent(True, sessions=state.database.sessions)
    # General generation consent is ON for this guest.
    monkeypatch.setattr(state.settings, "generation_enabled", True)

    async def authorized(*args: Any, **kwargs: Any) -> bool:
        return True

    monkeypatch.setattr(state.content_rewrite_authorization, "authorized_guest", authorized)
    seen: list[bool] = []
    service = client.app.state.reading_application_service  # type: ignore[attr-defined]
    original = service.project

    async def spy(**kwargs: Any) -> Any:
        seen.append(kwargs["external_generation_authorized"])
        return await original(**kwargs)

    monkeypatch.setattr(service, "project", spy)
    try:
        assert _post(client, headers, {"background_lens": "work"}).status_code == 200
        assert _post(client, headers, _money("family_remittance")).status_code == 200
        assert seen == [True, False]  # the control shows the switch is live
    finally:
        client.__exit__(None, None, None)


def test_key_ring_is_keyed_versioned_and_never_unkeyed() -> None:
    ring = MoneyKeyRing.parse(TEST_KEYS)
    new, old = ring.lookup_keys
    assert ring.write_key is new
    parts = ["owner", "profile", "consent", "money"]
    a = ring.identity(new, "reading-lens/v1", parts)
    assert len(a) == 64
    assert a == ring.identity(new, "reading-lens/v1", parts)
    assert a != ring.identity(old, "reading-lens/v1", parts)  # keyed
    assert a != ring.identity(new, "reading-scope/v1", parts)  # domain separated
    assert ring.identity(new, "d", ["ab", "c"]) != ring.identity(new, "d", ["a", "bc"])
    assert a != sha256("|".join(parts).encode()).hexdigest()
    assert "ab" * 8 not in repr(new)
    for bad in (None, "", " ", "k:" + "ab" * 8, "k:" + "ab" * 32 + ",k:" + "cd" * 32):
        with pytest.raises(MoneyKeyRingError):
            MoneyKeyRing.parse(bad)
