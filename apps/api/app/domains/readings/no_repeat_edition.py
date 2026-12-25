"""Whether the no-repeat Daily edition may be used: every line it walks is approved.

All or nothing: with one line missing a reader would meet another line twice, so the caller keeps
the ordinary rotation until ``edition_gaps`` is empty.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_bundle_ordinals, approved_copy
from app.domains.readings.lighter_action import day_action_gaps
from app.domains.readings.no_repeat import (
    MEANING_PREFIX,
    NO_REPEAT_RULE,
    WHEEL_SITUATION_PREFIX,
    WHEEL_SUN_ISSUES,
)
from app.domains.readings.no_repeat_catalog import (
    COMPANION_PAIRS,
    NO_REPEAT_BUNDLES,
    NO_REPEAT_SITUATIONS,
    NO_REPEAT_TAKEAWAYS,
    SLOTS_PER_ISSUE,
)
from app.domains.readings.no_repeat_second import second_shelf_fingerprint
from app.domains.readings.takeaway_variants import roast_takeaway_id, takeaway_id


def edition_copy_ids() -> tuple[str, ...]:
    """Every registry line the edition picks one by one: all but bundles and small actions."""

    ids: list[str] = [*NO_REPEAT_SITUATIONS]
    ids += [
        f"{WHEEL_SITUATION_PREFIX}{s}.{k}" for s, keys in WHEEL_SUN_ISSUES.items() for k in keys
    ]
    for issue_key, numbers in NO_REPEAT_TAKEAWAYS.items():
        ids += [f"{MEANING_PREFIX}{issue_key}.{n:02d}" for n in range(1, SLOTS_PER_ISSUE)]
        ids += [takeaway_id(issue_key, n) for n in numbers if n != 1]
        ids += [roast_takeaway_id(issue_key, n) for n in numbers if n != 1]
        ids += [
            f"la.issue.{issue_key}.{n:02d}.{voice}"
            for n in COMPANION_PAIRS[issue_key]
            for voice in ("direct", "roast")
        ]
    return tuple(ids)


def edition_texts() -> dict[str, str]:
    """The approved lines of the edition by id (content fingerprint and readiness)."""

    return {entry: text for entry in edition_copy_ids() if (text := approved_copy(entry))}


def edition_gaps() -> tuple[str, ...]:
    """What still keeps the edition off: lines not approved, or not the pinned text."""

    texts = edition_texts()
    gaps = [entry for entry in edition_copy_ids() if entry not in texts]
    for issue_key, numbers in NO_REPEAT_BUNDLES.items():
        approved = approved_bundle_ordinals(issue_key)
        gaps += [f"daily.bundle.{issue_key}.{n:02d}" for n in numbers if n not in approved]
    return (*gaps, *day_action_gaps(NO_REPEAT_TAKEAWAYS))


def edition_ready() -> bool:
    return not edition_gaps()


def edition_fingerprint() -> dict[str, object]:
    """The edition's part of the Daily content fingerprint; nothing until it may be served.

    Built here so that no table of the edition is a name of the Daily module, where the fallback
    approval would pin it as copy (#1299)."""

    if not edition_ready():
        return {}
    return {
        "no_repeat": edition_texts(),
        "no_repeat_rule": NO_REPEAT_RULE,
        "no_repeat_bundles": NO_REPEAT_BUNDLES,
        "no_repeat_takeaways": NO_REPEAT_TAKEAWAYS,
        **second_shelf_fingerprint(),
    }
