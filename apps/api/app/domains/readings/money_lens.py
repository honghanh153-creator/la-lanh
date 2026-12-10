"""Money lens ("Goc Tien bac") request gate, HMAC key ring and deterministic overlay (#711).

Design: ``docs/decisions/2026-11-25-goc-tien-bac-kien-truc.md``. Everything here fails closed:

* the flag ``money_lens_enabled`` is OFF by default;
* identities need a dedicated HMAC key ring (``money_hmac_keys``), never ``guest_hash_key`` and
  never an unkeyed hash; no keys means no money reading;
* the ``money_context`` consent comes through ``MoneyConsentChecker``; until #935 lands the
  default checker refuses;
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
from dataclasses import dataclass
from enum import StrEnum
from hashlib import sha256
from typing import Protocol
from uuid import UUID

from app.domains.readings.models import (
    BackgroundLens,
    LighterActionProjection,
    MoneySituation,
    ReadingContentProjection,
    ReadingProjection,
    ReadingPurpose,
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

    def lens_variant(self, key: MoneyKey, owner: UUID, profile: UUID, consent: UUID) -> str:
        return self.identity(
            key, "reading-lens/v1", [str(owner), str(profile), str(consent), "money"]
        )


class MoneyConsentChecker(Protocol):
    """Dependency on #935: does ``guest_id`` hold a current ``money_context`` consent?"""

    async def has_money_context(self, guest_id: UUID) -> bool: ...


class DenyAllMoneyConsent:
    """Default until #935 exists: nobody has the consent."""

    async def has_money_context(self, guest_id: UUID) -> bool:
        return False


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
) -> MoneyCopy:
    """Every gate in the order cheapest and least revealing first; returns the approved copy."""

    if not enabled:
        raise MoneyLensRefused(MoneyRefusal.DISABLED)
    if purpose is not ReadingPurpose.DAILY_NOTE:
        raise MoneyLensRefused(MoneyRefusal.WRONG_PURPOSE)
    try:
        MoneyKeyRing.parse(raw_keys)
    except MoneyKeyRingError:
        raise MoneyLensRefused(MoneyRefusal.KEYS_MISSING) from None
    if not await consent.has_money_context(guest_id):
        raise MoneyLensRefused(MoneyRefusal.CONSENT_MISSING)
    copy = money_copy(situation.value)
    if copy is None:
        raise MoneyLensRefused(MoneyRefusal.COPY_UNAPPROVED)
    return copy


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
        }
    )
    return projection.model_copy(update={"active": content, "available_update": None})
