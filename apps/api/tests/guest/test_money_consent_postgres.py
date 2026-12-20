"""#935 AC2 on a real PostgreSQL: the money consent migration and its races.

SQLite has no row locks, so ``tests/guest/test_money_consent.py`` can only prove the unique-index
backstop. This file runs the same real routes and the real ``PostgresMoneyConsentRepository``
against a migrated, throwaway PostgreSQL: the ``postgres-concurrency`` CI job, or a local one set
in ``LA_LANH_TEST_POSTGRES_URL``. Otherwise every test is skipped.

It proves, with synthetic guests only and synthetic version ids (no consent text exists in code):

* migration 0047 is in place after ``alembic upgrade head``; its downgrade restores the old unique
  index, refuses while a guest has more than one money generation, and upgrades again (the DDL
  runs inside a transaction that is rolled back, so the shared test database is left unchanged);
* two accepts of one version at once: both answer 204, one live row;
* an accept racing a withdraw: either order ends consistent, never a revived revoked row, never two
  live rows;
* two withdraws at once: one row ended, ``revoked_at`` written once;
* an accept after a withdraw is a new generation and the older row stays withdrawn;
* every other purpose keeps one row per guest and purpose.

Not proven here: that the tests fail when the code is broken (no sabotage run on PostgreSQL). The
in-test controls below are the database's own refusals (the partial unique indexes).
"""

from __future__ import annotations

import asyncio
import os
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from importlib import import_module
from typing import Any
from uuid import UUID, uuid4

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi.testclient import TestClient
from sqlalchemy.engine import Connection, make_url
from sqlalchemy.exc import IntegrityError

from app.config import Settings
from app.db.session import Database
from app.domains.money_consent import PostgresMoneyConsentRepository
from app.main import create_app

migration = import_module("migrations.versions.20261214_0047_money_consent_generations")

ORIGIN = "http://127.0.0.1:5173"
V1 = "synthetic-money-v1"
V2 = "synthetic-money-v2"
PATH = "/v1/session/money-consent"
ROUNDS = 5


@pytest.fixture
def postgres_url() -> str:
    database_url = os.environ.get("LA_LANH_TEST_POSTGRES_URL")
    if not database_url:
        pytest.skip("set LA_LANH_TEST_POSTGRES_URL for isolated PostgreSQL verification")
    url = make_url(database_url)
    if (
        url.drivername != "postgresql+asyncpg"
        or url.host != "127.0.0.1"
        or url.port not in (55432, 55434)
        or url.database != "la_lanh_security_test"
    ):
        pytest.fail("refusing to use any database except the isolated localhost test database")
    return database_url


@pytest.fixture(autouse=True)
def _no_admission_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    # Every request here comes from one peer; the per-minute admission limits (10 guests, 30
    # consent calls) would answer 429 to a race test. This file tests the consent storage, not the
    # limits, which keep their own tests in tests/middleware/test_admission.py.
    from app.middleware import admission

    monkeypatch.setattr(admission, "_policy", lambda _request: None)


@pytest.fixture
def client(postgres_url: str) -> Iterator[TestClient]:
    app = create_app(
        Settings(
            _env_file=None,
            environment="test",
            database_url=postgres_url,
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            money_consent_enabled=True,
            money_consent_version=V1,
        )
    )
    with TestClient(app, base_url=ORIGIN) as test_client:
        yield test_client


def _together(*calls: Callable[[], Any]) -> list[Any]:
    """Send the calls at the same time (TestClient hands each one to the app's event loop)."""

    with ThreadPoolExecutor(max_workers=len(calls)) as pool:
        futures = [pool.submit(call) for call in calls]
        return [future.result() for future in futures]


class Guest:
    """One synthetic guest. All guests share the app's one client (and its one event loop, which
    the database engine is bound to), so each keeps its own session cookie and sends it by hand."""

    def __init__(self, app_client: TestClient) -> None:
        self.http = app_client
        response = self.http.post(
            "/v1/guest-sessions",
            json={
                "consent_version": "birth-profile-v1",
                "purpose": "birth_profile_basic",
                "idempotency_key": f"synthetic-money-pg-{uuid4().hex}",
            },
        )
        assert response.status_code == 200, response.text
        self.csrf = str(response.json()["csrf_token"])
        cookie = "; ".join(f"{name}={value}" for name, value in self.http.cookies.items())
        self.http.cookies.clear()
        self.headers = {"Origin": ORIGIN, "X-CSRF-Token": self.csrf, "Cookie": cookie}
        self._app_client = app_client
        self._gid: UUID = app_client.portal.call(self._lookup)  # type: ignore[union-attr]

    def close(self) -> None:
        self.http.cookies.clear()

    def accept(self, version: str = V1) -> Any:
        return self.http.post(PATH, headers=self.headers, json={"consent_version": version})

    def withdraw(self) -> Any:
        return self.http.delete(PATH, headers=self.headers)

    def status(self) -> Any:
        return self.http.get(PATH, headers={"Cookie": self.headers["Cookie"]})

    def rows(self) -> list[tuple[UUID, str, datetime | None]]:
        """Every money row of this guest, oldest first: (id, version, revoked_at)."""

        async def read() -> list[tuple[UUID, str, datetime | None]]:
            sessions = self._app_client.app.state.database.sessions  # type: ignore[attr-defined]
            async with sessions() as session:
                result = await session.execute(
                    sa.text(
                        "SELECT c.id, c.version, c.revoked_at FROM consents c "
                        "JOIN guest_sessions g ON g.id = c.guest_id "
                        "WHERE c.purpose = 'money_context' AND g.id = :gid "
                        "ORDER BY c.accepted_at, c.id"
                    ),
                    {"gid": self.guest_id()},
                )
                return [(r[0], r[1], r[2]) for r in result.all()]

        return self._app_client.portal.call(read)  # type: ignore[union-attr]

    def guest_id(self) -> UUID:
        return self._gid

    async def _lookup(self) -> UUID:
        # Guests of this database are synthetic and created one after another by these tests, so
        # the newest one, read right after creation, is this one.
        sessions = self._app_client.app.state.database.sessions  # type: ignore[attr-defined]
        async with sessions() as session:
            found = await session.scalar(
                sa.text("SELECT id FROM guest_sessions ORDER BY created_at DESC, id LIMIT 1")
            )
        assert isinstance(found, UUID)
        return found


@pytest.fixture
def guest(client: TestClient) -> Iterator[Guest]:
    created = Guest(client)
    try:
        yield created
    finally:
        created.close()


def _live(rows: list[tuple[UUID, str, datetime | None]]) -> list[UUID]:
    return [row[0] for row in rows if row[2] is None]


# ---- the migration on real PostgreSQL ---------------------------------------------------------


def _index_definitions(connection: Connection) -> dict[str, str]:
    result = connection.execute(
        sa.text("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'consents'")
    )
    return {row[0]: " ".join(str(row[1]).split()) for row in result}


def _run(connection: Connection, step: str) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        getattr(migration, step)()


def _insert(connection: Connection, guest: UUID, purpose: str, version: str, revoked: bool) -> None:
    now = datetime.now(UTC)
    connection.execute(
        sa.text(
            "INSERT INTO consents (id, guest_id, version, purpose, accepted_at, revoked_at) "
            "VALUES (:id, :g, :v, :p, :a, :r)"
        ),
        {
            "id": uuid4(),
            "g": guest,
            "v": version,
            "p": purpose,
            "a": now,
            "r": now + timedelta(seconds=1) if revoked else None,
        },
    )


def _in_rolled_back_transaction(url: str, work: Callable[[Connection], None]) -> None:
    """Run sync DDL/DML on the real database, then roll everything back (PostgreSQL DDL is
    transactional), so the migrated schema and the other tests are untouched."""

    async def go() -> None:
        database = Database(url)
        try:
            async with database.engine.connect() as connection:
                transaction = await connection.begin()
                try:
                    await connection.run_sync(work)
                finally:
                    await transaction.rollback()
        finally:
            await database.engine.dispose()

    asyncio.run(go())


def test_upgrade_head_left_the_two_partial_unique_indexes(client: TestClient) -> None:
    definitions: dict[str, str] = {}

    def read(connection: Connection) -> None:
        definitions.update(_index_definitions(connection))
        head = (
            connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalars().all()
        )
        assert head, "the throwaway database was migrated by alembic"

    _in_rolled_back_transaction(os.environ["LA_LANH_TEST_POSTGRES_URL"], read)
    purpose = definitions["ix_consents_guest_purpose"]
    assert "UNIQUE" in purpose and "(guest_id, purpose)" in purpose
    assert "money_context" in purpose and "<>" in purpose
    money = definitions["ix_consents_money_active_version"]
    assert "UNIQUE" in money and "(guest_id, version)" in money
    assert "revoked_at IS NULL" in money and "money_context" in money


def test_downgrade_restores_the_old_index_and_upgrade_brings_the_new_ones_back(
    guest: Guest,
) -> None:
    gid = guest.guest_id()

    def work(connection: Connection) -> None:
        # Start from a table without money rows so the downgrade guard does not trip on rows that
        # other tests of this file left; the delete is rolled back with everything else.
        connection.execute(sa.text("DELETE FROM consents WHERE purpose = 'money_context'"))
        _run(connection, "downgrade")
        old = _index_definitions(connection)
        assert "ix_consents_money_active_version" not in old
        assert "WHERE" not in old["ix_consents_guest_purpose"]
        _insert(connection, gid, "money_context", V1, revoked=False)
        savepoint = connection.begin_nested()
        with pytest.raises(IntegrityError):  # the old rule: one row per guest and purpose
            _insert(connection, gid, "money_context", V2, revoked=False)
        savepoint.rollback()
        connection.execute(sa.text("DELETE FROM consents WHERE purpose = 'money_context'"))
        _run(connection, "upgrade")
        new = _index_definitions(connection)
        assert "ix_consents_money_active_version" in new
        assert "WHERE" in new["ix_consents_guest_purpose"]
        _insert(connection, gid, "money_context", V1, revoked=True)  # generations are allowed again
        _insert(connection, gid, "money_context", V1, revoked=False)

    _in_rolled_back_transaction(os.environ["LA_LANH_TEST_POSTGRES_URL"], work)


def test_downgrade_refuses_while_a_guest_has_two_generations_and_keeps_every_row(
    guest: Guest,
) -> None:
    gid = guest.guest_id()
    counts: list[int] = []

    def work(connection: Connection) -> None:
        connection.execute(sa.text("DELETE FROM consents WHERE purpose = 'money_context'"))
        _insert(connection, gid, "money_context", V1, revoked=True)
        _insert(connection, gid, "money_context", V1, revoked=False)
        savepoint = connection.begin_nested()
        with pytest.raises(RuntimeError, match="money consent generations exist"):
            _run(connection, "downgrade")
        savepoint.rollback()
        counts.append(
            int(
                connection.execute(
                    sa.text("SELECT COUNT(*) FROM consents WHERE purpose = 'money_context'")
                ).scalar_one()
            )
        )
        # The refusal changed nothing: both new indexes are still there.
        assert "ix_consents_money_active_version" in _index_definitions(connection)

    _in_rolled_back_transaction(os.environ["LA_LANH_TEST_POSTGRES_URL"], work)
    assert counts == [2]


def test_database_itself_refuses_a_second_live_row_and_keeps_the_old_rule_for_other_purposes(
    guest: Guest,
) -> None:
    """In-test controls that need no sabotage: the partial unique indexes do the refusing."""

    gid = guest.guest_id()

    def work(connection: Connection) -> None:
        connection.execute(sa.text("DELETE FROM consents WHERE purpose = 'money_context'"))
        _insert(connection, gid, "money_context", V1, revoked=False)
        for version, revoked, refused in (
            (V1, False, True),  # a second live row of the same version: refused
            (V1, True, False),  # an ended row of the same version: allowed
            (V2, False, False),  # a live row of another version: allowed
        ):
            savepoint = connection.begin_nested()
            if refused:
                with pytest.raises(IntegrityError):
                    _insert(connection, gid, "money_context", version, revoked)
                savepoint.rollback()
            else:
                _insert(connection, gid, "money_context", version, revoked)
                savepoint.commit()
        # Another purpose keeps the legacy rule: the guest already holds birth_profile_basic.
        savepoint = connection.begin_nested()
        with pytest.raises(IntegrityError):
            _insert(connection, gid, "birth_profile_basic", "birth-profile-v1", revoked=False)
        savepoint.rollback()

    _in_rolled_back_transaction(os.environ["LA_LANH_TEST_POSTGRES_URL"], work)


# ---- the races through the real routes --------------------------------------------------------


def test_two_accepts_of_one_version_at_once_leave_one_live_row(client: TestClient) -> None:
    for _ in range(ROUNDS):
        person = Guest(client)
        try:
            first, second = _together(person.accept, person.accept)
            assert (first.status_code, second.status_code) == (204, 204), (first.text, second.text)
            rows = person.rows()
            assert len(rows) == 1 and _live(rows) == [rows[0][0]] and rows[0][1] == V1
            assert person.status().json() == {"version": V1, "consented": True}
        finally:
            person.close()


def test_an_accept_racing_a_withdraw_ends_consistent(client: TestClient) -> None:
    outcomes: set[str] = set()
    for _ in range(ROUNDS * 2):
        person = Guest(client)
        try:
            assert person.accept().status_code == 204
            (before,) = person.rows()
            accepted, withdrawn = _together(person.accept, person.withdraw)
            assert (accepted.status_code, withdrawn.status_code) == (204, 204)
            rows = person.rows()
            assert len(_live(rows)) <= 1
            assert before[0] in {row[0] for row in rows}  # nothing was deleted
            # The older generation is never revived: if it ended, its end time never goes back.
            old = next(row for row in rows if row[0] == before[0])
            assert old[2] is not None, "the earlier generation was revived or never ended"
            if len(rows) == 1:
                outcomes.add("accept-first")  # accept reused the live row, withdraw ended it
                assert _live(rows) == []
            else:
                outcomes.add("withdraw-first")  # withdraw ended it, accept made a new generation
                assert len(rows) == 2 and len(_live(rows)) == 1
                assert _live(rows)[0] != before[0]
            consented = person.status().json()["consented"]
            assert consented is (len(_live(rows)) == 1)
        finally:
            person.close()
    assert outcomes <= {"accept-first", "withdraw-first"}


def test_two_withdraws_at_once_end_the_row_once(client: TestClient, guest: Guest) -> None:
    assert guest.accept().status_code == 204
    repository = PostgresMoneyConsentRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
    gid = guest.guest_id()

    async def both() -> list[int]:
        now = datetime.now(UTC)
        return list(
            await asyncio.gather(repository.withdraw(gid, now), repository.withdraw(gid, now))
        )

    ended = client.portal.call(both)  # type: ignore[union-attr]
    assert sorted(ended) == [0, 1]  # one request ended the row, the other found nothing to end
    (row,) = guest.rows()
    assert row[2] is not None
    first_end = row[2]
    again = _together(guest.withdraw, guest.withdraw)
    assert [r.status_code for r in again] == [204, 204]
    (row,) = guest.rows()
    assert row[2] == first_end  # written once, never overwritten
    assert guest.status().json()["consented"] is False


def test_accept_after_withdraw_is_a_new_generation_and_the_old_one_stays_withdrawn(
    guest: Guest,
) -> None:
    assert guest.accept().status_code == 204
    (old,) = guest.rows()
    assert guest.withdraw().status_code == 204
    assert guest.status().json()["consented"] is False
    assert guest.accept().status_code == 204
    rows = guest.rows()
    assert len(rows) == 2 and len(_live(rows)) == 1
    assert rows[0][0] == old[0] and rows[0][2] is not None
    assert _live(rows)[0] != old[0]
    assert guest.status().json()["consented"] is True
    # A retry of the same accept reuses the new generation and adds no row.
    assert guest.accept().status_code == 204
    assert len(guest.rows()) == 2


def test_a_stale_version_is_refused_and_writes_nothing(guest: Guest) -> None:
    assert guest.accept(V2).status_code == 422
    assert guest.rows() == []


def test_the_loser_of_a_raw_insert_race_reads_the_winners_generation(
    client: TestClient, guest: Guest
) -> None:
    """The repository answers every concurrent accept with one generation (no 500)."""

    repository = PostgresMoneyConsentRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
    gid = guest.guest_id()

    async def both() -> list[UUID]:
        now = datetime.now(UTC)
        return list(await asyncio.gather(*(repository.accept(gid, V1, now) for _ in range(4))))

    generations = client.portal.call(both)  # type: ignore[union-attr]
    assert len(set(generations)) == 1
    assert _live(guest.rows()) == [generations[0]]


def test_a_withdrawal_waits_for_a_handover_that_holds_the_consent(
    client: TestClient, guest: Guest
) -> None:
    """#709 section 6.5 (auto-2 on #1127): while a response carrying money prose is handed over
    under ``hold``, a withdrawal cannot commit; once the hand-over ends it does, and a hold taken
    after it sees no generation. SQLite cannot show this (no row locks): PostgreSQL only."""

    assert guest.accept().status_code == 204
    repository = PostgresMoneyConsentRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
    gid = guest.guest_id()

    async def scenario() -> tuple[UUID | None, bool, UUID | None]:
        now = datetime.now(UTC)
        async with repository.hold(gid, V1, now) as held:
            waiter = asyncio.ensure_future(repository.withdraw(gid, now))
            done, _ = await asyncio.wait({waiter}, timeout=1.0)
            blocked = not done  # the withdrawal is still waiting for the hand-over
        await asyncio.wait_for(waiter, timeout=15)
        async with repository.hold(gid, V1, datetime.now(UTC)) as after:
            return held, blocked, after

    held, blocked, after = client.portal.call(scenario)  # type: ignore[union-attr]
    assert held is not None and blocked is True
    assert after is None  # the withdrawal committed after the hand-over; nothing is live now
    assert _live(guest.rows()) == []


def test_hand_overs_of_one_owner_share_the_hold(client: TestClient, guest: Guest) -> None:
    """Two responses in flight for one owner do not block each other (shared lock)."""

    assert guest.accept().status_code == 204
    repository = PostgresMoneyConsentRepository(client.app.state.database.sessions)  # type: ignore[attr-defined]
    gid = guest.guest_id()

    async def one() -> UUID | None:
        async with repository.hold(gid, V1, datetime.now(UTC)) as held:
            await asyncio.sleep(0.5)
            return held

    async def both() -> list[UUID | None]:
        return list(await asyncio.wait_for(asyncio.gather(one(), one()), timeout=10))

    first, second = client.portal.call(both)  # type: ignore[union-attr]
    assert first is not None and first == second
