"""Daily words that fit a reader's chip choice, chosen on the device (#706, US-21 AC15-AC18).

The chip "Mình đang…" stays on the reader's device: nothing about it reaches the server
(#706 AC1, AC3). So the server cannot pick a variant for a reader. Instead, every Daily reading
carries the same small pack: for each chip value, the whole student bundle (headline, scene,
action) of the card's own Daily issue, when there is one and all three lines are approved. The
device shows the one that fits the choice it holds, or the plain card when there is none.

The pack is a function of the card only (its Daily issue); it reads nothing about the reader.
It is sent only while ``SITUATION_VARIANTS_SERVED`` is true. A test keeps it false: serving is
a release decision (R12), made together with the web flag ``SITUATION_CHIP_ON``.
"""

from __future__ import annotations

from collections.abc import Mapping
from hashlib import sha256
from uuid import UUID

from app.domains.content.copy_approval import approved_bundle_ordinals
from app.domains.readings.models import SituationChoice, SituationVariantProjection

SITUATION_VARIANTS_SERVED = False

# Which student bundles (Daily issue, registry number) each chip value points to. The web copy of
# this list is ``SITUATION_STORIES`` in ``features/home/situation/situations.ts``; a test keeps
# the two equal.
SITUATION_BUNDLES: Mapping[SituationChoice, tuple[tuple[str, int], ...]] = {
    "job_search": (("perfect-before-start", 13), ("defend-old-choice", 13)),
    "study_and_work": (("changed-plan", 13), ("decision-fatigue", 13)),
    "money_tight": (("comparison-loop", 13), ("group-pressure", 13)),
    "family_pressure": (("capacity-before-agreement", 13), ("capacity-before-agreement", 14)),
}


def _issue_key(mechanism_key: str | None) -> str | None:
    if mechanism_key and mechanism_key.startswith("psychology:"):
        return mechanism_key.removeprefix("psychology:")
    return None


def situation_variants_for(
    revision_id: UUID, mechanism_key: str | None, *, card_hook: str
) -> dict[SituationChoice, SituationVariantProjection] | None:
    """The pack of a Daily card, or ``None`` while not served or when the card has none.

    A chip value with several bundles for this issue takes one by the card's revision, so the
    same card always carries the same one. A bundle whose headline is the card's own headline adds
    nothing and is left out.
    """

    if not SITUATION_VARIANTS_SERVED:
        return None
    issue_key = _issue_key(mechanism_key)
    if issue_key is None:
        return None
    approved = approved_bundle_ordinals(issue_key)
    pack: dict[SituationChoice, SituationVariantProjection] = {}
    for choice, bundles in SITUATION_BUNDLES.items():
        found = [
            approved[number] for key, number in bundles if key == issue_key and number in approved
        ]
        if not found:
            continue
        seed = sha256(f"situation-variant-v1\x1f{choice}\x1f{revision_id}".encode()).digest()
        headline, scene, action = found[int.from_bytes(seed[:8], "big") % len(found)]
        if headline == card_hook:
            continue
        pack[choice] = SituationVariantProjection(
            hook=headline, manifestation=scene, micro_action=action
        )
    return pack or None
