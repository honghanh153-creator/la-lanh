"""Money lens ("Goc Tien bac") request gate, HMAC key ring and deterministic overlay (#711).

Design: ``docs/decisions/2026-11-25-goc-tien-bac-kien-truc.md``. Everything here fails closed:

* the flag ``money_lens_enabled`` is OFF by default;
* identities need a dedicated HMAC key ring (``money_hmac_keys``), never ``guest_hash_key`` and
  never an unkeyed hash; no keys means no money reading;
* the ``money_context`` consent comes through ``MoneyConsentChecker``; the app installs the
  ``MoneyConsentService`` of #935 AC2 as ``app.state.money_consent`` and the route falls back to
  the refusing checker when none is installed;
* the sentences come from ``money_lens_copy.money_copy``: a sub-story with any unapproved
  sentence is not served.

The reading itself is the ordinary Daily reading (same chart facts, factors, evidence, mode,
precision) with only the wording and the small actions replaced by approved copy, so the lens
changes presentation, not facts (US-03 AC22). No AI/provider is involved. The overlay is read
time presentation like a voice: nothing money related is written to a plan or revision column.
"""

from __future__ import annotations

import hmac
import re
from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import StrEnum
from hashlib import sha256
from typing import Protocol
from uuid import UUID

from app.domains.readings.models import (
    BackgroundLens,
    LighterActionProjection,
    MoneySituation,
    ReadingCandidate,
    ReadingContentProjection,
    ReadingPlanRecord,
    ReadingProjection,
    ReadingProjectionRecord,
    ReadingPurpose,
    ReadingRevisionRecord,
    ReadingSectionsProjection,
)
from app.domains.readings.money_lens_copy import MoneyCopy, money_copy

MIN_KEY_BYTES = 32
_KEY_ENTRY = re.compile(r"^(?P<id>[a-z0-9][a-z0-9-]{0,31}):(?P<hex>(?:[0-9a-f]{2}){32,})$")
IDENTITY_SCHEME = "money-identity/v1"


class MoneyRefusal(StrEnum):
    """Why a money request was refused. Never carries any value the user sent."""

    DISABLED = "MONEY_LENS_DISABLED"
    WRONG_PURPOSE = "MONEY_LENS_WRONG_PURPOSE"
    KEYS_MISSING = "MONEY_LENS_KEYS_MISSING"
    CONSENT_MISSING = "MONEY_LENS_CONSENT_MISSING"
    COPY_UNAPPROVED = "MONEY_LENS_COPY_UNAPPROVED"


class MoneyLensRefused(Exception):
    def __init__(self, refusal: MoneyRefusal) -> None:
        super().__init__(refusal.value)
        self.refusal = refusal


class MoneyKeyRingError(ValueError):
    """The configured key ring is unusable. The message never repeats key material."""


@dataclass(frozen=True, slots=True)
class MoneyKey:
    key_id: str
    secret: bytes

    def __repr__(self) -> str:  # never print key material
        return f"MoneyKey(key_id={self.key_id!r})"


class MoneyKeyRing:
    """Versioned HMAC keys: the first writes, every key can look up (rotation replay)."""

    def __init__(self, keys: tuple[MoneyKey, ...]) -> None:
        if not keys:
            raise MoneyKeyRingError("money key ring is empty")
        if len({key.key_id for key in keys}) != len(keys):
            raise MoneyKeyRingError("money key ring has a repeated key id")
        if any(len(key.secret) < MIN_KEY_BYTES for key in keys):
            raise MoneyKeyRingError("money key is shorter than 32 bytes")
        self._keys = keys

    @classmethod
    def parse(cls, raw: str | None) -> MoneyKeyRing:
        """``None`` or blank raises: there is deliberately no development fallback."""

        if raw is None or not raw.strip():
            raise MoneyKeyRingError("money key ring is not configured")
        keys: list[MoneyKey] = []
        for entry in raw.split(","):
            match = _KEY_ENTRY.match(entry.strip())
            if match is None:
                raise MoneyKeyRingError("money key ring entry is malformed")
            keys.append(MoneyKey(match["id"], bytes.fromhex(match["hex"])))
        return cls(tuple(keys))

    @property
    def write_key(self) -> MoneyKey:
        return self._keys[0]

    @property
    def lookup_keys(self) -> tuple[MoneyKey, ...]:
        return self._keys

    def identity(self, key: MoneyKey, domain: str, parts: list[str]) -> str:
        """``H(k, domain, parts)``: HMAC-SHA-256, 64 hex, length-prefixed unambiguous encoding."""

        message = b"".join(
            len(piece).to_bytes(4, "big") + piece
            for piece in (part.encode() for part in (IDENTITY_SCHEME, domain, *parts))
        )
        return hmac.new(key.secret, message, sha256).hexdigest()

    def lens_variant(self, key: MoneyKey, owner: UUID, profile: UUID, generation: UUID) -> str:
        return self.identity(
            key, "reading-lens/v1", [str(owner), str(profile), str(generation), "money"]
        )

    def identity_for(
        self, key: MoneyKey, scope: MoneyScope, *, plan_json: str, content: MoneyContent
    ) -> MoneyIdentity:
        """The four keyed identities of one reading under one key (#709 section 4 table)."""

        base = [
            str(scope.owner),
            str(scope.profile),
            str(scope.generation),
            str(scope.source),
            scope.moment,
            scope.purpose,
            "money",
        ]
        plan = [*base, scope.situation, plan_json]
        return MoneyIdentity(
            key_id=key.key_id,
            lens_variant=self.lens_variant(key, scope.owner, scope.profile, scope.generation),
            scope_key=self.identity(key, "reading-scope/v1", base),
            plan_key=self.identity(key, "reading-plan/v1", plan),
            revision_key=self.identity(
                key,
                "reading-revision/v1",
                [*plan, "\x1f".join(content.versions), content.accepted_json],
            ),
        )

    def identities(
        self, scope: MoneyScope, *, plan_json: str, content: MoneyContent
    ) -> tuple[MoneyIdentity, ...]:
        """Identities under every accepted key, write key first.

        Computed before any lookup (not after reading a key id off a row), so a reading written
        under an older key is found after rotation and is never duplicated under the new key.
        """

        return tuple(
            self.identity_for(key, scope, plan_json=plan_json, content=content)
            for key in self.lookup_keys
        )

    def verify(
        self, scope: MoneyScope, *, plan_json: str, content: MoneyContent, stored: MoneyIdentity
    ) -> MoneyIdentity | None:
        """The key that reproduces the plan and revision identities, else ``None``.

        The plan and the revision must come from one key (the revision identity contains the
        plan). The scope and the lens identity belong to the first reading of the day and may
        be written under an older key after a rotation, so each only needs *some* accepted key.
        A stored row no accepted key reproduces (tampered, from a retired key or another owner)
        is refused, never trusted and never re-keyed by this check.
        """

        candidates = [
            self.identity_for(key, scope, plan_json=plan_json, content=content)
            for key in self.lookup_keys
        ]

        def same(left: str, right: str) -> bool:
            return hmac.compare_digest(left, right)

        for candidate in candidates:
            if (
                same(candidate.plan_key, stored.plan_key)
                and same(candidate.revision_key, stored.revision_key)
                and any(same(other.scope_key, stored.scope_key) for other in candidates)
                and any(same(other.lens_variant, stored.lens_variant) for other in candidates)
            ):
                return candidate
        return None


@dataclass(frozen=True, slots=True)
class MoneyScope:
    """The fixed parts ``O,P,E,C,T,U,S`` of the identity inputs (#709 section 4)."""

    owner: UUID
    profile: UUID
    generation: UUID
    source: UUID
    moment: str
    purpose: str
    situation: str


@dataclass(frozen=True, slots=True)
class MoneyContent:
    """``V`` (versions) and the canonical accepted content of one revision."""

    versions: tuple[str, ...]
    accepted_json: str


@dataclass(frozen=True, slots=True)
class MoneyIdentity:
    key_id: str
    lens_variant: str
    scope_key: str
    plan_key: str
    revision_key: str

    def __repr__(self) -> str:  # identities are linkable metadata: keep them out of logs
        return f"MoneyIdentity(key_id={self.key_id!r})"


class MoneyConsentChecker(Protocol):
    """Implemented by ``MoneyConsentService`` (#935 AC2).

    The current ``money_context`` consent generation of ``guest_id``.

    ``None`` means no current consent. The generation is the immutable UUID of the server side
    receipt (``E`` in the decision), never a value from the client.
    """

    async def money_generation(self, guest_id: UUID) -> UUID | None: ...


class DenyAllMoneyConsent:
    """Used when no consent service is installed: nobody has the consent."""

    async def money_generation(self, guest_id: UUID) -> UUID | None:
        return None


@dataclass(frozen=True, slots=True)
class MoneyAuthorization:
    """What a passed gate hands to the reading: approved copy, key ring, consent generation."""

    copy: MoneyCopy
    ring: MoneyKeyRing
    generation: UUID
    situation: MoneySituation


@asynccontextmanager
async def hold_money_generation(
    consent: MoneyConsentChecker, guest_id: UUID
) -> AsyncIterator[UUID | None]:
    """The live generation, held: a withdrawal cannot commit until the ``with`` block ends.

    Used around the hand-over of a response that carries money prose (#709 section 6.5, review
    auto-2 on #1127). A plain read is not a fence: the withdrawal can commit right after it. The
    store takes a shared lock on the owner row for the block; the withdrawal takes the exclusive
    one, so it waits for the hand-over, or has already committed and this yields ``None``.
    A consent without that lock (``DenyAllMoneyConsent``, a stub) falls back to a plain read.
    Fail closed: an unreadable consent yields ``None``; an error in the block still propagates.
    """

    async with AsyncExitStack() as stack:
        holder = getattr(consent, "hold_generation", None)
        generation: UUID | None = None
        try:
            if holder is None:
                generation = await consent.money_generation(guest_id)
            else:
                generation = await stack.enter_async_context(holder(guest_id))
        except Exception:  # an unreadable consent hides money, it never shows it
            generation = None
        yield generation


def is_money_request(
    background_lens: BackgroundLens | None, money_situation: MoneySituation | None
) -> bool:
    return background_lens is BackgroundLens.MONEY or money_situation is not None


async def authorize_money(
    *,
    enabled: bool,
    raw_keys: str | None,
    consent: MoneyConsentChecker,
    guest_id: UUID,
    purpose: ReadingPurpose,
    situation: MoneySituation,
) -> MoneyAuthorization:
    """Every gate in the order cheapest and least revealing first.

    Nothing is written before this returns: a refusal at any gate leaves no row behind.
    """

    if not enabled:
        raise MoneyLensRefused(MoneyRefusal.DISABLED)
    if purpose is not ReadingPurpose.DAILY_NOTE:
        raise MoneyLensRefused(MoneyRefusal.WRONG_PURPOSE)
    try:
        ring = MoneyKeyRing.parse(raw_keys)
    except MoneyKeyRingError:
        raise MoneyLensRefused(MoneyRefusal.KEYS_MISSING) from None
    generation = await consent.money_generation(guest_id)
    if generation is None:
        raise MoneyLensRefused(MoneyRefusal.CONSENT_MISSING)
    copy = money_copy(situation.value)
    if copy is None:
        raise MoneyLensRefused(MoneyRefusal.COPY_UNAPPROVED)
    return MoneyAuthorization(copy=copy, ring=ring, generation=generation, situation=situation)


def stored_money_is_authentic(
    ring: MoneyKeyRing,
    *,
    owner: UUID,
    generation: UUID,
    projection: ReadingProjectionRecord,
    plan: ReadingPlanRecord,
    revision: ReadingRevisionRecord,
) -> bool:
    """Whether one stored money reading belongs to exactly this owner and consent generation.

    The same rule the context route applies before it shows a stored reading (#709 section 4):
    every identity is re-derived from the decrypted plan and revision with the kept keys and the
    CURRENT generation, so a reading of an older generation or consent version, a key that was
    dropped, a tampered identity or a row of another owner is not authentic. Used by the export
    (one decision per record, not one flag for the file). Never raises: any doubt is False.
    """

    candidate = revision.evaluation.publishable_candidate
    situation = plan.plan.money_situation
    if (
        candidate is None
        or situation is None
        or plan.plan.background_lens is not BackgroundLens.MONEY
        or plan.chart_snapshot_id is None
        or plan.guest_id != owner
        or revision.guest_id != owner
        or projection.guest_id != owner
        or projection.local_date is None
        or projection.lens_variant is None
    ):
        return False
    try:
        return (
            ring.verify(
                MoneyScope(
                    owner=owner,
                    profile=projection.profile_id,
                    generation=generation,
                    source=plan.chart_snapshot_id,
                    moment="|".join(
                        (
                            projection.local_date.isoformat(),
                            projection.timezone_name,
                            _utc(projection.observed_at).isoformat(),
                        )
                    ),
                    purpose=projection.purpose.value,
                    situation=situation.value,
                ),
                plan_json=plan.plan.model_dump_json(exclude_none=False),
                content=MoneyContent(
                    versions=(
                        revision.source.value,
                        revision.renderer_version,
                        revision.content_version,
                        revision.schema_version,
                        revision.rules_version,
                        revision.gate_policy_version,
                    ),
                    accepted_json=candidate.model_dump_json(),
                ),
                stored=MoneyIdentity(
                    key_id="",
                    lens_variant=projection.lens_variant,
                    scope_key=projection.scope_key,
                    plan_key=plan.plan_key,
                    revision_key=revision.revision_key,
                ),
            )
            is not None
        )
    except Exception:  # a record that cannot be checked is not exported
        return False


def _utc(moment: datetime) -> datetime:
    return moment.astimezone(UTC)


def stored_copy(candidate: ReadingCandidate) -> MoneyCopy | None:
    """The wording of a stored money reading: what the user saw, not today's registry."""

    if candidate.money_light is None:
        return None
    return MoneyCopy(
        label="",
        note=candidate.manifestation,
        light=candidate.money_light,
        action=candidate.micro_action,
    )


def overlay_money(projection: ReadingProjection, copy: MoneyCopy) -> ReadingProjection:
    """Replace only the wording and the small actions; facts, evidence and mode stay as is.

    No experiment/held action, feedback hook, update banner or other baseline small action is
    carried over: the money reading offers its own two actions and nothing else downstream.
    """

    active = projection.active
    sections: ReadingSectionsProjection = active.sections.model_copy(
        update={"manifestation": copy.note, "micro_action": copy.action, "companion": None}
    )
    content: ReadingContentProjection = active.model_copy(
        update={
            "sections": sections,
            "experiment": None,
            "lighter_action": LighterActionProjection(action=copy.light, weight="light"),
            "slow_action": None,
            "clear_action": None,
            "alone_action": None,
            "common_line": None,
            "situation_variants": None,
            # A plain note of its own: the quiet-day fold does not apply (US-03 §25, §26).
            "quiet_day": None,
            # The money note shows no line of Lá, so there is none to remember (#626).
            "la_line": None,
        }
    )
    return projection.model_copy(update={"active": content, "available_update": None})
