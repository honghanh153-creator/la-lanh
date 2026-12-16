"""Money lens (#711) wired to the real money consent (#935 AC2), through the real routes.

Nothing is stubbed on the consent side: the app builds its own ``MoneyConsentService`` from the
two switches, and the tests accept and withdraw through ``/v1/session/money-consent``. Guests,
keys, version ids and sentences are synthetic test values; no real secret or consent text.
"""

import asyncio
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.readings import money_lens_copy
from app.domains.readings.models import MoneySituation, ReadingPurpose
from app.domains.readings.money_lens import (
    DenyAllMoneyConsent,
    MoneyKeyRing,
    MoneyLensRefused,
    MoneyRefusal,
    authorize_money,
)
from app.main import create_app

ORIGIN = "http://127.0.0.1:5173"
CONSENT_PATH = "/v1/session/money-consent"
VERSION = "synthetic-money-v1"
KEYS = "t0:" + "cd" * 32
STORY = "family_remittance"
TABLES = ("reading_plans", "reading_revisions", "reading_projections")


def _approved(entry_id: str) -> str | None:
    return {
        "label": "synthetic label",
        "note": "Synthetic note for the money wiring test.",
        "light": "Synthetic light action.",
        "action": "Synthetic small action.",
    }[entry_id.rsplit(".", 1)[1]]


@pytest.fixture(autouse=True)
def _registry(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(money_lens_copy, "approved_copy", _approved)


def _build(
    db: Path,
    *,
    lens: bool = True,
    consent: bool = True,
    version: str | None = VERSION,
    keys: str | None = KEYS,
) -> tuple[TestClient, dict[str, str]]:
    app = create_app(
        Settings(
            environment="test",
            database_url=f"sqlite+aiosqlite:///{db}",
            cors_origins=[ORIGIN],
            guest_cookie_secure=False,
            money_lens_enabled=lens,
            money_hmac_keys=keys,
            money_consent_enabled=consent,
            money_consent_version=version,
        )
    )
    client = TestClient(app, base_url=ORIGIN)
    client.__enter__()
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": "money-wiring-guest-key-1234567890",
        },
    )
    assert guest.status_code in {200, 201}, guest.text
    headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
    born = client.post("/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=headers)
    assert born.status_code == 200, born.text
    return client, headers


@pytest.fixture
def db(tmp_path: Path) -> Path:
    return tmp_path / "money-wiring.db"


@pytest.fixture
def on(db: Path) -> Iterator[tuple[TestClient, dict[str, str], Path]]:
    client, headers = _build(db)
    try:
        yield client, headers, db
    finally:
        client.__exit__(None, None, None)


def _accept(client: TestClient, headers: dict[str, str]) -> None:
    assert (
        client.post(CONSENT_PATH, json={"consent_version": VERSION}, headers=headers).status_code
        == 204
    )


def _withdraw(client: TestClient, headers: dict[str, str]) -> None:
    assert client.delete(CONSENT_PATH, headers=headers).status_code == 204


def _money(client: TestClient, headers: dict[str, str]) -> Any:
    return client.post(
        "/v1/daily-note/context",
        json={"background_lens": "money", "money_situation": STORY},
        headers=headers,
    )


def _counts(db: Path) -> dict[str, int]:
    with sqlite3.connect(db) as connection:
        return {t: connection.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in TABLES}  # noqa: S608


def _generations(db: Path) -> list[UUID]:
    with sqlite3.connect(db) as connection:
        found = connection.execute(
            "SELECT id FROM consents WHERE purpose = 'money_context' ORDER BY accepted_at, rowid"
        ).fetchall()
    return [UUID(str(row[0])) for row in found]


def _projections(db: Path) -> list[tuple[str, str, str, str]]:
    """Per projection: lens_variant, scope_key, owner, profile (the stored identities)."""

    with sqlite3.connect(db) as connection:
        return connection.execute(
            "SELECT p.lens_variant, p.scope_key, p.guest_id, p.profile_id "
            "FROM reading_projections p ORDER BY p.created_at, p.rowid"
        ).fetchall()


def _expected_variant(db: Path, generation: UUID) -> str:
    ring = MoneyKeyRing.parse(KEYS)
    (_variant, _scope, owner, profile) = _projections(db)[0]
    return ring.lens_variant(ring.write_key, UUID(owner), UUID(profile), generation)


def _no_row(response: Any, code: str) -> None:
    assert response.status_code == 403, response.text
    assert response.json()["code"] == code
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert STORY not in response.text


# ---- both switches on, real consent ----------------------------------------------------------


def test_accepted_consent_produces_and_stores_a_reading_under_the_server_generation(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")  # before any accept
    assert sum(_counts(db).values()) == 0
    _accept(client, headers)
    (generation,) = _generations(db)

    response = _money(client, headers)
    assert response.status_code == 200, response.text
    first_rows = _counts(db)  # the money reading plus the ordinary Daily it is built on
    assert all(first_rows[t] >= 1 for t in TABLES)
    # E in the stored HMAC identity is exactly the consent row id the server issued.
    assert _expected_variant(db, generation) in {row[0] for row in _projections(db)}
    # The generation never leaves the server.
    assert str(generation) not in response.text
    # The same request again is an exact replay: no new rows.
    again = _money(client, headers)
    assert again.status_code == 200
    assert again.json()["active"]["revision_id"] == response.json()["active"]["revision_id"]
    assert _counts(db) == first_rows


def test_withdraw_refuses_the_next_request_and_writes_nothing(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    assert _money(client, headers).status_code == 200
    with_money = _counts(db)
    _withdraw(client, headers)
    # The money rows are deleted with the withdrawal (#935 AC4); the ordinary Daily stays.
    after = _counts(db)
    assert all(after[t] == with_money[t] - 1 for t in TABLES)
    _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")
    assert _counts(db) == after
    # A withdrawn reading is not replayed to a person who no longer consents.
    _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")
    assert _counts(db) == after


def test_accepting_again_is_a_new_generation_and_a_new_identity_not_a_replay(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    first = _money(client, headers).json()
    first_rows = _counts(db)
    _withdraw(client, headers)
    _accept(client, headers)
    gen_1, gen_2 = _generations(db)
    assert gen_1 != gen_2
    second = _money(client, headers)
    assert second.status_code == 200, second.text
    # Decision #709 sections 4 and 6: the new consent is a new lens/scope, the old reading is not
    # revived, and the withdrawal already deleted the old rows (#935 AC4).
    assert second.json()["scope_key"] != first["scope_key"]
    assert second.json()["active"]["revision_id"] != first["active"]["revision_id"]
    # The old money rows are gone and exactly one new money reading exists.
    assert _counts(db) == first_rows
    variants = {row[0] for row in _projections(db)}
    ring = MoneyKeyRing.parse(KEYS)
    owner, profile = _projections(db)[-1][2:]
    assert ring.lens_variant(ring.write_key, UUID(owner), UUID(profile), gen_2) in variants
    assert ring.lens_variant(ring.write_key, UUID(owner), UUID(profile), gen_1) not in variants


def test_a_new_version_without_a_new_acceptance_gets_no_reading(
    db: Path,
) -> None:
    client, headers = _build(db)
    try:
        _accept(client, headers)
        assert _money(client, headers).status_code == 200
        before = _counts(db)
        client.app.state.money_consent._version = "synthetic-money-v2"  # type: ignore[attr-defined]
        _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")
        assert _counts(db) == before
    finally:
        client.__exit__(None, None, None)


# ---- fail closed: every missing piece refuses and writes zero rows ----------------------------


@pytest.mark.parametrize(
    ("case", "code"),
    [
        ("lens_off", "MONEY_LENS_DISABLED"),
        ("consent_flag_off", "MONEY_LENS_CONSENT_MISSING"),
        ("no_version", "MONEY_LENS_CONSENT_MISSING"),
        ("no_keys", "MONEY_LENS_KEYS_MISSING"),
    ],
)
def test_a_missing_switch_version_or_key_refuses_and_writes_zero_rows(
    db: Path, case: str, code: str
) -> None:
    client, headers = _build(
        db,
        lens=case != "lens_off",
        consent=case != "consent_flag_off",
        version=None if case == "no_version" else VERSION,
        keys=None if case == "no_keys" else KEYS,
    )
    try:
        if case in {"lens_off", "no_keys"}:
            _accept(client, headers)  # a real consent exists; the other gate still refuses
        _no_row(_money(client, headers), code)
        assert sum(_counts(db).values()) == 0
    finally:
        client.__exit__(None, None, None)


def test_consent_switch_turned_off_after_accept_refuses_without_writing(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    client.app.state.money_consent._enabled = False  # type: ignore[attr-defined]
    _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")
    assert sum(_counts(db).values()) == 0


def test_default_settings_and_a_bare_app_deny() -> None:
    settings = Settings(_env_file=None)
    assert settings.money_lens_enabled is False
    assert settings.money_consent_enabled is False
    assert settings.money_consent_version is None


def test_the_default_checker_denies_even_with_both_other_gates_open() -> None:
    with pytest.raises(MoneyLensRefused) as refused:
        asyncio.run(
            authorize_money(
                enabled=True,
                raw_keys=KEYS,
                consent=DenyAllMoneyConsent(),
                guest_id=UUID(int=1),
                purpose=ReadingPurpose.DAILY_NOTE,
                situation=MoneySituation.FAMILY_REMITTANCE,
            )
        )
    assert refused.value.refusal is MoneyRefusal.CONSENT_MISSING


def test_an_app_without_a_consent_service_refuses_and_writes_zero_rows(
    on: tuple[TestClient, dict[str, str], Path],
) -> None:
    client, headers, db = on
    _accept(client, headers)
    del client.app.state.money_consent  # type: ignore[attr-defined]
    _no_row(_money(client, headers), "MONEY_LENS_CONSENT_MISSING")
    assert sum(_counts(db).values()) == 0
