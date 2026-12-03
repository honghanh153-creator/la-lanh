"""Deletion journal for explicit user erasures (audit P07, option A, owner decision 22/10/2026).

Each explicit erasure or withdrawal appends, in the same transaction, a keyed HMAC of its root id
with the kind of action and its time. After a restore, `replay` re-applies every exported entry
that the restored snapshot does not hold; time-based retention is re-run separately (option C).
The journal holds no content; dumps keep its rows as the snapshot checkpoint, and an hourly host
copy carries the entries committed after a snapshot.
"""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.erasure_journal.tables import ErasureJournalRow
from app.infrastructure.crypto import SecretHasher


class ErasureKind(StrEnum):
    GUEST_ERASED = "guest_erased"
    HISTORY_CLEARED = "history_cleared"
    BIRTH_SUPPLEMENT_REMOVED = "birth_supplement_removed"
    BIRTH_TIME_DOWNGRADED = "birth_time_downgraded"
    # US-23: a corrected birth date replaced the subject. Keyed by the guest id, empty scope: no
    # date or value. Replaying it on a pre-correction dump leaves no active subject (fail closed).
    BIRTH_DATE_REPLACED = "birth_date_replaced"
    RADAR_DELETED = "radar_deleted"
    RADAR_WITHDRAWN = "radar_withdrawn"
    CONSENT_REVOKED = "consent_revoked"
    RESONANCE_CLEARED = "resonance_cleared"
    MATCHING_CONSENT_WITHDRAWN = "matching_consent_withdrawn"
    # Owned artifacts (follow-up batch 1): the root is the row's own random id, so a later
    # re-save or a new reading is never touched by a replay.
    TAROT_SESSION_DELETED = "tarot_session_deleted"
    SHARE_REVOKED = "share_revoked"
    SAVED_NOTE_REMOVED = "saved_note_removed"
    # Batch 2, keyed the same way: La Chung invite and response rows, the experiment row and the
    # pending Radar invite. Revoke, withdraw and hide each touch only the row they name.
    LA_CHUNG_INVITE_REVOKED = "la_chung_invite_revoked"
    LA_CHUNG_RESPONSE_WITHDRAWN = "la_chung_response_withdrawn"
    LA_CHUNG_RESULT_HIDDEN = "la_chung_result_hidden"
    LA_CHUNG_RESULT_DELETED = "la_chung_result_deleted"
    EXPERIMENT_UNDONE = "experiment_undone"
    RADAR_INVITE_REVOKED = "radar_invite_revoked"
    # Human Tarot (US-24): cancel or delete of one request; replay also clears its Sheet row.
    HUMAN_TAROT_REQUEST_CANCELLED = "human_tarot_request_cancelled"
    # A request removed by a manual history clear. Journaled per request, beside the guest's
    # HISTORY_CLEARED, because the clear selects by status and a snapshot taken earlier can hold
    # the same request in a status that clear would skip (Codex #126 P1).
    HUMAN_TAROT_REQUEST_CLEARED = "human_tarot_request_cleared"
    # Account device sign-out (logout, revoke one, revoke others), keyed by the device row id,
    # empty scope. Replay keeps the device revoked, so a restore never revives its session (#206).
    DEVICE_REVOKED = "device_revoked"
    # US-25: one saved month answer deleted by its owner, keyed by the row's own random id.
    SAVED_MONTH_ANSWER_REMOVED = "saved_month_answer_removed"
    # Hợp gu share card: the owner revoked one card link, keyed by the card row's own random id,
    # empty scope. Replay keeps the card revoked, so a restore never makes its link readable.
    RADAR_CARD_REVOKED = "radar_card_revoked"
    # "Hai bạn tuần này": the owner turned one kept pair off, keyed by the pair row's own random
    # id, empty scope. Replay deletes the restored row, so the stored birth date never returns.
    RADAR_WEEKLY_PAIR_DELETED = "radar_weekly_pair_deleted"


class ErasureJournal:
    def __init__(self, hasher: SecretHasher) -> None:
        self._hasher = hasher

    def digest(self, kind: ErasureKind, subject: UUID) -> bytes:
        # A separate HMAC domain per kind: digests never match other credential digests.
        return self._hasher.digest(f"erasure-journal:{kind.value}", str(subject))

    def record(
        self,
        session: AsyncSession,
        kind: ErasureKind,
        subject: UUID,
        occurred_at: datetime,
        *,
        scope: str = "",
    ) -> None:
        """Append inside the caller's transaction, so the fact commits with the erasure."""

        session.add(
            ErasureJournalRow(
                kind=kind.value,
                subject_digest=self.digest(kind, subject),
                scope=scope,
                occurred_at=occurred_at,
            )
        )
