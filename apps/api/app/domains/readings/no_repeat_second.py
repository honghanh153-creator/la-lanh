"""Whether the second shelf of the no-repeat Daily may be used: every line of it is approved.

All or nothing, like ``no_repeat_edition``: until then an angle keeps the first shelf for every
topic, exactly as before. The planner writes the choice into the plan, so a stored card replays the
shelf it was made with. The Daily itself never reads this shelf and never waits for it.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_bundle_ordinals, approved_copy
from app.domains.readings.lighter_action import pinned_gaps
from app.domains.readings.no_repeat import MEANING_PREFIX
from app.domains.readings.no_repeat_second_catalog import (
    SECOND_BUNDLES,
    SECOND_COMPANION_PAIRS,
    SECOND_DAY_ACTIONS,
    SECOND_MEANINGS,
    SECOND_TAKEAWAYS,
)
from app.domains.readings.takeaway_variants import roast_takeaway_id, takeaway_id


def second_shelf_copy_ids() -> tuple[str, ...]:
    """Every registry line of the shelf but whole bundles and small actions."""

    ids: list[str] = []
    for issue_key, numbers in SECOND_TAKEAWAYS.items():
        ids += [f"{MEANING_PREFIX}{issue_key}.{n:02d}" for n in SECOND_MEANINGS]
        ids += [takeaway_id(issue_key, n) for n in numbers]
        ids += [roast_takeaway_id(issue_key, n) for n in numbers]
        ids += [
            f"la.issue.{issue_key}.{n:02d}.{voice}"
            for n in SECOND_COMPANION_PAIRS[issue_key]
            for voice in ("direct", "roast")
        ]
    return tuple(ids)


def second_shelf_gaps() -> tuple[str, ...]:
    """What still keeps the shelf off: lines not approved, or not the pinned text."""

    gaps = [entry for entry in second_shelf_copy_ids() if approved_copy(entry) is None]
    bundles = {
        (issue_key, n)
        for topics in SECOND_BUNDLES.values()
        for issue_key, numbers in topics.items()
        for n in numbers
    }
    gaps += [
        f"daily.bundle.{issue_key}.{n:02d}"
        for issue_key, n in sorted(bundles)
        if n not in approved_bundle_ordinals(issue_key)
    ]
    return (*gaps, *pinned_gaps(line for lines in SECOND_DAY_ACTIONS.values() for line in lines))


def second_shelf_ready() -> bool:
    return not second_shelf_gaps()


def second_shelf_fingerprint() -> dict[str, object]:
    """The shelf's part of the Daily content fingerprint; nothing until it may be served."""

    if not second_shelf_ready():
        return {}
    return {
        "no_repeat_second": {entry: approved_copy(entry) for entry in second_shelf_copy_ids()},
        "no_repeat_second_bundles": {lens.value: SECOND_BUNDLES[lens] for lens in SECOND_BUNDLES},
        "no_repeat_second_takeaways": SECOND_TAKEAWAYS,
    }
