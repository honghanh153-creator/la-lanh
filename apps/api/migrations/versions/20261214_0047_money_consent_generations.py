"""Money consent generations: one immutable consent row per acceptance (#935 AC2).

Revision ID: 20261214_0047
Revises: 20261121_0046

``consents`` allowed one row per ``(guest_id, purpose)`` and an accept again overwrote it. The
separate consent of the money lens needs the opposite: every acceptance is its own row whose
``id`` is the generation, so a withdrawal followed by a new acceptance can never bring older
data back. The change is only two indexes, no column and no data:

- ``ix_consents_guest_purpose`` stays unique per guest and purpose, now for every purpose except
  ``money_context`` (all existing rows keep the old rule);
- ``ix_consents_money_active_version`` allows one row not yet withdrawn per guest and version
  for ``money_context``, so a retried acceptance reuses the same generation.

No money row exists until the owner turns the consent on (flag off by default), so upgrade has
nothing to rewrite. Downgrade refuses to run while two ``money_context`` rows of one guest
exist: it never deletes consent evidence to make an index fit.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261214_0047"
down_revision: str | Sequence[str] | None = "20261121_0046"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_NOT_MONEY = sa.text("purpose <> 'money_context'")
_MONEY_ACTIVE = sa.text("purpose = 'money_context' AND revoked_at IS NULL")


def upgrade() -> None:
    op.drop_index("ix_consents_guest_purpose", table_name="consents")
    op.create_index(
        "ix_consents_guest_purpose",
        "consents",
        ["guest_id", "purpose"],
        unique=True,
        postgresql_where=_NOT_MONEY,
        sqlite_where=_NOT_MONEY,
    )
    op.create_index(
        "ix_consents_money_active_version",
        "consents",
        ["guest_id", "version"],
        unique=True,
        postgresql_where=_MONEY_ACTIVE,
        sqlite_where=_MONEY_ACTIVE,
    )


def downgrade() -> None:
    repeated = (
        op.get_bind()
        .execute(
            sa.text(
                "SELECT 1 FROM consents WHERE purpose = 'money_context' "
                "GROUP BY guest_id HAVING COUNT(*) > 1 LIMIT 1"
            )
        )
        .first()
    )
    if repeated is not None:
        raise RuntimeError("money consent generations exist; withdraw and purge them first")
    op.drop_index("ix_consents_money_active_version", table_name="consents")
    op.drop_index("ix_consents_guest_purpose", table_name="consents")
    op.create_index("ix_consents_guest_purpose", "consents", ["guest_id", "purpose"], unique=True)
