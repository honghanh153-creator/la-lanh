"""#935 AC2: the separate money consent (accept, status, withdraw, generation).

Everything goes through the real app, real routes and a real SQLite database with synthetic
guests. The version ids below are synthetic placeholders; no consent text exists in the code.
"""

import sqlite3
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import cast
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from app.config import Settings
from app.domains.guest.errors import ConsentPurposeInvalid
from app.domains.guest.models import ConsentRecord
from app.domains.guest.postgres import PostgresGuestRepository
from app.domains.money_consent import MoneyConsentService, PostgresMoneyConsentRepository
from app.main import create_app

ORIGIN = "http://127.0.0.1:5173"
V1 = "synthetic-money-v1"
V2 = "synthetic-money-v2"
PATH = "/v1/session/money-consent"


def build(
    db: Path, *, enabled: bool = True, version: str | None = V1
) -> tuple[TestClient, Settings]:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=f"sqlite+aiosqlite:///{db}",
        cors_origins=[ORIGIN],
        money_consent_enabled=enabled,
        money_consent_version=version,
    )
    return TestClient(create_app(settings), base_url=ORIGIN), settings


def new_guest(client: TestClient, key: str) -> str:
    response = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": key,
        },
    )
    assert response.status_code == 200
    return str(response.json()["csrf_token"])


def hdr(csrf: str) -> dict[str, str]:
    return {"Origin": ORIGIN, "X-CSRF-Token": csrf}


def rows(db: Path) -> list[tuple[str, str, str | None, str | None]]:
    with sqlite3.connect(db) as connection:
        return connection.execute(
            "SELECT id, version, accepted_at, revoked_at FROM consents "
            "WHERE purpose = 'money_context' ORDER BY accepted_at, id"
        ).fetchall()


def guest_id(db: Path, nth: int = 0) -> UUID:
    with sqlite3.connect(db) as connection:
        found = connection.execute(
            "SELECT id FROM guest_sessions ORDER BY created_at, id"
        ).fetchall()[nth][0]
    return UUID(str(found))


@pytest.fixture
def db(tmp_path: Path) -> Path:
    return tmp_path / "money-consent.db"


@pytest.fixture
def on(db: Path) -> Iterator[tuple[TestClient, str]]:
    client, _ = build(db)
    with client:
        yield client, new_guest(client, "synthetic-money-guest-key-0001")


def generation(client: TestClient, db: Path, nth: int = 0) -> UUID | None:
    service: MoneyConsentService = client.app.state.money_consent  # type: ignore[attr-defined]
    return cast(UUID | None, client.portal.call(service.money_generation, guest_id(db, nth)))  # type: ignore[union-attr]


# ---- the switch is off: exactly as before this change ---------------------------------------


def test_default_settings_are_closed() -> None:
    settings = Settings(_env_file=None, environment="test")
    assert settings.money_consent_enabled is False
    assert settings.money_consent_version is None


def test_switch_off_routes_answer_like_a_missing_path_and_write_nothing(db: Path) -> None:
    client, _ = build(db, enabled=False)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0002")
        missing = client.get("/v1/session/no-such-path")
        for call in (
            client.get(PATH),
            client.post(PATH, headers=hdr(csrf), json={"consent_version": V1}),
        ):
            assert call.status_code == 404
            assert call.json() == missing.json()
        assert rows(db) == []
        assert generation(client, db) is None


def test_switch_on_without_an_approved_version_never_accepts(db: Path) -> None:
    client, _ = build(db, enabled=True, version=None)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0003")
        accept = client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
        status = client.get(PATH)
        for call in (accept, status):
            assert call.status_code == 503
            assert call.json()["code"] == "MONEY_CONSENT_UNAVAILABLE"
            assert "no-store" in call.headers["cache-control"]
        assert rows(db) == []
        assert generation(client, db) is None


# ---- accept, status, generation --------------------------------------------------------------


def test_nothing_is_consented_before_an_accept_and_cancel_leaves_zero_rows(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, _ = on
    status = client.get(PATH)
    assert status.status_code == 200
    assert status.json() == {"version": V1, "consented": False}
    assert generation(client, db) is None
    assert rows(db) == []  # the user opened the notice and cancelled: nothing was written


def test_accept_writes_one_generation_and_never_returns_it(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    accept = client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    assert accept.status_code == 204
    assert accept.content == b""
    assert "no-store" in accept.headers["cache-control"]
    stored = rows(db)
    assert len(stored) == 1
    assert stored[0][1] == V1 and stored[0][3] is None
    assert generation(client, db) == UUID(stored[0][0])
    status = client.get(PATH)
    assert status.json() == {"version": V1, "consented": True}
    assert "no-store" in status.headers["cache-control"]
    assert stored[0][0] not in accept.text + status.text


def test_retry_of_the_same_accept_reuses_the_generation(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    for _ in range(3):
        assert client.post(PATH, headers=hdr(csrf), json={"consent_version": V1}).status_code == 204
    assert len(rows(db)) == 1


def test_an_accept_that_loses_a_race_returns_the_winners_generation(
    db: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # SQLite has no row locks, so a real race cannot run here; the PostgreSQL suite
    # (test_money_consent_postgres.py) runs real races, reported green by CI; its negative
    # controls are still to do.
    # This proves the backstop: the unique index refuses the loser, who then reads the winner.
    client, _ = build(db)
    with client:
        new_guest(client, "synthetic-money-guest-key-0004")
        repository = PostgresMoneyConsentRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
        gid, now = guest_id(db), datetime.now(UTC)

        async def lose() -> UUID:
            winner = await repository.accept(gid, V1, now)

            async def refused(*_: object) -> UUID:
                raise IntegrityError("insert", {}, Exception("unique"))

            monkeypatch.setattr(repository, "_accept", refused)
            assert await repository.accept(gid, V1, now) == winner
            return winner

        winner = client.portal.call(lose)  # type: ignore[union-attr]
        assert [UUID(r[0]) for r in rows(db)] == [winner]


@pytest.mark.parametrize("sent", [V2, "", "x" * 65, "synthetic-money-v1 "])
def test_wrong_stale_or_odd_version_is_refused_and_writes_nothing(
    on: tuple[TestClient, str], db: Path, sent: str
) -> None:
    client, csrf = on
    response = client.post(PATH, headers=hdr(csrf), json={"consent_version": sent})
    assert response.status_code == 422
    assert "no-store" in response.headers["cache-control"]
    assert sent.strip() == "" or sent not in response.text  # nothing is echoed back
    assert rows(db) == []
    assert generation(client, db) is None


@pytest.mark.parametrize(
    "body",
    [
        {"consent_version": V1, "generation": str(uuid4())},
        {"consent_version": V1, "guest_id": str(uuid4())},
        {"consent_version": V1, "accepted": True},
        {},
    ],
)
def test_the_client_cannot_name_a_generation_or_an_owner(
    on: tuple[TestClient, str], db: Path, body: dict[str, object]
) -> None:
    client, csrf = on
    assert client.post(PATH, headers=hdr(csrf), json=body).status_code == 422
    assert rows(db) == []


def test_accept_needs_session_csrf_and_a_trusted_origin(db: Path) -> None:
    client, _ = build(db)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0005")
        body = {"consent_version": V1}
        assert client.post(PATH, headers={"X-CSRF-Token": csrf}, json=body).status_code == 403
        assert (
            client.post(
                PATH, headers={"Origin": "https://evil.example", "X-CSRF-Token": csrf}, json=body
            ).status_code
            == 403
        )
        assert client.post(PATH, headers={"Origin": ORIGIN}, json=body).status_code == 403
        assert client.post(PATH, headers=hdr("wrong-token"), json=body).status_code == 403
        assert rows(db) == []
        client.cookies.clear()
        assert client.post(PATH, headers=hdr(csrf), json=body).status_code == 401
        assert client.get(PATH).status_code == 401
        assert client.delete(PATH, headers=hdr(csrf)).status_code == 401
        assert rows(db) == []


def test_another_owner_cannot_use_or_end_my_consent(db: Path) -> None:
    first, _ = build(db)
    with first:
        mine = new_guest(first, "synthetic-money-guest-key-0006")
        assert first.post(PATH, headers=hdr(mine), json={"consent_version": V1}).status_code == 204
        with TestClient(first.app, base_url=ORIGIN) as other:
            theirs = new_guest(other, "synthetic-money-guest-key-0007")
            assert other.get(PATH).json()["consented"] is False
            assert generation(other, db, 1) is None
            # Their own withdraw and a copy of my token with their cookie end nothing of mine.
            assert other.delete(PATH, headers=hdr(theirs)).status_code == 204
            assert other.delete(PATH, headers=hdr(mine)).status_code == 403
        assert first.get(PATH).json()["consented"] is True
        assert [r[3] for r in rows(db)] == [None]


# ---- withdraw and a new generation -----------------------------------------------------------


def test_withdraw_ends_the_generation_and_keeps_the_first_time(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    (first,) = rows(db)
    done = client.delete(PATH, headers=hdr(csrf))
    assert done.status_code == 204 and "no-store" in done.headers["cache-control"]
    (ended,) = rows(db)
    assert ended[0] == first[0] and ended[3] is not None
    assert client.get(PATH).json()["consented"] is False
    assert generation(client, db) is None
    assert client.delete(PATH, headers=hdr(csrf)).status_code == 204
    assert rows(db)[0][3] == ended[3]  # written once, never moved


def test_withdraw_needs_csrf_and_origin(on: tuple[TestClient, str], db: Path) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    assert client.delete(PATH).status_code == 403
    assert client.delete(PATH, headers={"X-CSRF-Token": csrf}).status_code == 403
    assert client.delete(PATH, headers={"Origin": ORIGIN}).status_code == 403
    assert rows(db)[0][3] is None


def test_accept_again_after_withdraw_is_a_new_generation_and_old_stays_dead(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    first = generation(client, db)
    client.delete(PATH, headers=hdr(csrf))
    assert generation(client, db) is None
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    second = generation(client, db)
    assert first is not None and second is not None and first != second
    old, new = rows(db)
    assert UUID(old[0]) == first and old[3] is not None  # the first stays ended
    assert UUID(new[0]) == second and new[3] is None
    # ending the second never rewrites the first one's time
    client.delete(PATH, headers=hdr(csrf))
    after = rows(db)
    assert after[0][3] == old[3] and after[1][3] is not None
    assert generation(client, db) is None


def test_a_new_version_needs_a_new_acceptance_and_withdraw_ends_all(
    db: Path,
) -> None:
    first, _ = build(db, version=V1)
    with first:
        csrf = new_guest(first, "synthetic-money-guest-key-0008")
        first.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
        e1 = generation(first, db)
        cookies = dict(first.cookies)
    second, _ = build(db, version=V2)
    with second:
        second.cookies.update(cookies)
        assert second.get(PATH).json() == {"version": V2, "consented": False}
        assert generation(second, db) is None  # the old acceptance is not the current version
        assert second.post(PATH, headers=hdr(csrf), json={"consent_version": V1}).status_code == 422
        assert second.post(PATH, headers=hdr(csrf), json={"consent_version": V2}).status_code == 204
        e2 = generation(second, db)
        assert e1 is not None and e2 is not None and e1 != e2
        assert [r[3] for r in rows(db)] == [None, None]  # the older one is not rewritten
        second.delete(PATH, headers=hdr(csrf))
        assert all(r[3] is not None for r in rows(db))


def test_withdraw_works_after_the_switch_is_turned_off(db: Path) -> None:
    on_client, _ = build(db)
    with on_client:
        csrf = new_guest(on_client, "synthetic-money-guest-key-0009")
        on_client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
        cookies = dict(on_client.cookies)
    off_client, _ = build(db, enabled=False)
    with off_client:
        off_client.cookies.update(cookies)
        assert generation(off_client, db) is None  # off: no generation even though a row is live
        assert off_client.get(PATH).status_code == 404
        assert off_client.delete(PATH, headers=hdr(csrf)).status_code == 204
        assert rows(db)[0][3] is not None


def test_a_session_that_is_no_longer_active_gets_no_generation(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    assert generation(client, db) is not None
    fmt = "%Y-%m-%d %H:%M:%S.%f"
    ended = (datetime.now(UTC) - timedelta(days=1)).strftime(fmt)
    began = (datetime.now(UTC) - timedelta(days=2)).strftime(fmt)
    with sqlite3.connect(db) as connection:
        connection.execute(
            "UPDATE guest_sessions SET expires_at = ?, created_at = ?", (ended, began)
        )
    assert generation(client, db) is None


def test_direct_calls_without_consent_get_no_generation(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, _ = on
    service: MoneyConsentService = client.app.state.money_consent  # type: ignore[attr-defined]
    for who in (guest_id(db), uuid4()):
        assert client.portal.call(service.money_generation, who) is None  # type: ignore[union-attr]


# ---- the old generic consent path cannot touch the money consent -----------------------------


def test_generic_consent_paths_refuse_the_money_purpose(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    repository = PostgresGuestRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
    gid = guest_id(db)
    now = datetime.now(UTC)

    async def attempts() -> None:
        with pytest.raises(ConsentPurposeInvalid):
            await repository.save_consent(
                ConsentRecord(guest_id=gid, version=V1, purpose="money_context", accepted_at=now)
            )
        with pytest.raises(ConsentPurposeInvalid):
            await repository.revoke_consent(gid, "money_context", now)
        with pytest.raises(ConsentPurposeInvalid):
            await repository.has_consent(gid, V1, "money_context")

    client.portal.call(attempts)  # type: ignore[union-attr]
    assert [r[3] for r in rows(db)] == [None]


def test_the_old_one_row_rule_still_holds_for_every_other_purpose(db: Path) -> None:
    client, _ = build(db)
    with client:
        new_guest(client, "synthetic-money-guest-key-0010")
        with sqlite3.connect(db) as connection:
            gid = connection.execute("SELECT id FROM guest_sessions").fetchone()[0]
            with pytest.raises(sqlite3.IntegrityError):
                connection.execute(
                    "INSERT INTO consents (id, guest_id, version, purpose, accepted_at) "
                    "VALUES (?, ?, 'x', 'birth_profile_basic', '2026-12-14 00:00:00')",
                    (uuid4().hex, gid),
                )
            # a live money row twice for one version is refused; after the end it is allowed
            insert = (
                "INSERT INTO consents (id, guest_id, version, purpose, accepted_at, revoked_at) "
                "VALUES (?, ?, 'v', 'money_context', '2026-12-14 00:00:00', ?)"
            )
            connection.execute(insert, (uuid4().hex, gid, None))
            with pytest.raises(sqlite3.IntegrityError):
                connection.execute(insert, (uuid4().hex, gid, None))
            connection.execute(insert, (uuid4().hex, gid, "2026-12-14 01:00:00"))
            connection.execute(insert, (uuid4().hex, gid, "2026-12-14 02:00:00"))


# ---- the export does not keep an ended generation --------------------------------------------


def test_an_export_after_withdraw_lists_no_money_receipt(
    on: tuple[TestClient, str], db: Path
) -> None:
    client, csrf = on
    client.post(PATH, headers=hdr(csrf), json={"consent_version": V1})
    before = client.post("/v1/session/data-export", headers=hdr(csrf))
    assert before.status_code == 200
    assert "money_context" in before.text
    client.delete(PATH, headers=hdr(csrf))
    after = client.post("/v1/session/data-export", headers=hdr(csrf))
    assert after.status_code == 200
    assert "money_context" not in after.text
    assert "birth_profile_basic" in after.text  # other consents are listed as before
