"""Migration 0047 (#935): real DDL on SQLite, not mocks. Rows are synthetic."""

from collections.abc import Iterator
from importlib import import_module
from pathlib import Path
from uuid import uuid4

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

migration = import_module("migrations.versions.20261214_0047_money_consent_generations")


@pytest.fixture
def engine(tmp_path: Path) -> Iterator[sa.Engine]:
    engine = sa.create_engine(f"sqlite:///{tmp_path / 'migration.db'}")
    with engine.begin() as connection:
        # The table and its unique index exactly as migration 0001 created them.
        connection.execute(
            sa.text(
                "CREATE TABLE consents (id CHAR(32) NOT NULL PRIMARY KEY, guest_id CHAR(32) "
                "NOT NULL, version VARCHAR(64) NOT NULL, purpose VARCHAR(64) NOT NULL, "
                "accepted_at DATETIME NOT NULL, revoked_at DATETIME)"
            )
        )
        connection.execute(
            sa.text("CREATE UNIQUE INDEX ix_consents_guest_purpose ON consents (guest_id, purpose)")
        )
    yield engine
    engine.dispose()


def run(engine: sa.Engine, step: str) -> None:
    with engine.begin() as connection:
        with Operations.context(MigrationContext.configure(connection)):
            getattr(migration, step)()


def insert(
    engine: sa.Engine, guest: str, purpose: str, version: str = "v", revoked: str | None = None
) -> None:
    with engine.begin() as connection:
        connection.execute(
            sa.text(
                "INSERT INTO consents VALUES (:id, :g, :v, :p, '2026-12-14 00:00:00', :r)"
            ),
            {"id": uuid4().hex, "g": guest, "v": version, "p": purpose, "r": revoked},
        )


def test_upgrade_keeps_the_old_rule_and_allows_money_generations(engine: sa.Engine) -> None:
    other = "a" * 32
    insert(engine, other, "birth_profile_basic")  # an existing row survives the upgrade
    run(engine, "upgrade")
    with pytest.raises(sa.exc.IntegrityError):
        insert(engine, other, "birth_profile_basic")
    insert(engine, other, "money_context", "v1")
    with pytest.raises(sa.exc.IntegrityError):  # live twice for one version
        insert(engine, other, "money_context", "v1")
    insert(engine, other, "money_context", "v1", revoked="2026-12-14 01:00:00")
    insert(engine, other, "money_context", "v1", revoked="2026-12-14 02:00:00")
    insert(engine, other, "money_context", "v2")  # a new version while v1 is still live
    with engine.connect() as connection:
        count = connection.execute(sa.text("SELECT COUNT(*) FROM consents")).scalar()
    assert count == 5


def test_downgrade_restores_the_old_unique_index(engine: sa.Engine) -> None:
    guest = "b" * 32
    run(engine, "upgrade")
    insert(engine, guest, "money_context", "v1")
    run(engine, "downgrade")
    with pytest.raises(sa.exc.IntegrityError):
        insert(engine, guest, "money_context", "v1")
    with engine.connect() as connection:
        names = {row[1] for row in connection.execute(sa.text("PRAGMA index_list(consents)"))}
    assert names - {"sqlite_autoindex_consents_1"} == {"ix_consents_guest_purpose"}


def test_downgrade_never_deletes_consent_evidence(engine: sa.Engine) -> None:
    guest = "c" * 32
    run(engine, "upgrade")
    insert(engine, guest, "money_context", "v1", revoked="2026-12-14 01:00:00")
    insert(engine, guest, "money_context", "v1")
    with pytest.raises(RuntimeError, match="money consent generations exist"):
        run(engine, "downgrade")
    with engine.connect() as connection:
        assert connection.execute(sa.text("SELECT COUNT(*) FROM consents")).scalar() == 2
