"""Daily explanations that do not repeat from one appearance to the next (US-21 AC03, extension).

A Daily card's explanation (``thesis``) is the reader's own placement sentence plus the issue's
takeaway, and the code holds one takeaway per issue. A reader without a birth time meets only
three issues in 29 days (``DAILY_TOP_K``), so the same explanation came back every third day: in
the 29-day run of 20.12.2026 all 20 date-only readers saw it repeat within 7 days, and a judged
run of the persona panel counted it as the most repeated part of the card.

Each issue now has up to six more takeaways in the copy registry, ``takeaway.daily.<issue>.<nn>``
with ``nn`` 02 to 07 (the takeaway written in code is number 01). They enter as ``pending`` and a
Codex copy batch approves them. The seven takeaways of an issue take turns in one fixed per-person
order, one step per appearance, so two appearances in a row never show the same one and a whole
cycle takes seven appearances. A number that is not approved yet gives its turn to the code
takeaway (fail closed): nothing changes for a reader until an approval, and an approval never
moves another number. Approve all of an issue's numbers together: with only some approved, the
code takeaway fills the gaps and comes back sooner than the seven days.

A reader whose situation has no appearance count (a frozen natal selection, or a pool of one) takes
the calendar day as the step, so there is one walk for every path. With seven variants the same
issue never reads the same explanation on any of the next six days, and the same one returns on
the seventh: the seven-day promise of US-21 AC03 holds on every path. (With four variants it held
for three days only; seven days, four sentences cannot all differ.)

The Roast voice does not read the direct takeaway: it says its own jab. Each number 02 to 07 has a
Roast sentence too (``takeaway.roast.<issue>.<nn>``, pending until approved); an unapproved one
gives its turn back to the issue's jab (fail closed), so Roast changes only after an approval.

Approved takeaways, direct and Roast, are part of the Daily renderer identity
(``approved_takeaways`` and ``TAKEAWAY_ROTATION_RULE`` enter ``daily_content_fingerprint``):
approving, revising or withdrawing either kind changes the revision of a Daily plan, so a replay
never shows other text under the same revision (AC04). A Roast reader sees the jab until the Roast
sentence is approved, so approving it changes that explanation and must change the identity too.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_copy, approved_ids, registry_texts
from app.domains.readings.daily_rotation import cycle_order

TAKEAWAY_PREFIX = "takeaway.daily."
ROAST_TAKEAWAY_PREFIX = "takeaway.roast."
# What the walk below means; part of the Daily content fingerprint once a takeaway is approved.
TAKEAWAY_ROTATION_RULE = (
    "takeaway-rotation-v4:one-step-per-appearance-or-calendar-day;seven-variants"
)
# The takeaway written in code is number 01; the registry holds 02 to 07.
TAKEAWAY_COUNT = 7
# Numbers 08 to 12 belong to the second shelf of the no-repeat Daily: never in the walk below.
LAST_TAKEAWAY = 12


def takeaway_id(issue_key: str, number: int) -> str:
    return f"{TAKEAWAY_PREFIX}{issue_key}.{number:02d}"


def roast_takeaway_id(issue_key: str, number: int) -> str:
    return f"{ROAST_TAKEAWAY_PREFIX}{issue_key}.{number:02d}"


def served_takeaway(seed: str, issue_key: str, code_takeaway: str, step: int) -> str:
    """The takeaway for ``step`` of ``issue_key``; the code one if that number is unapproved.

    ``step`` is the appearance count of the issue, or the calendar day when no appearance count
    is known. Every path takes one step at a time, so ``step`` and ``step + 1`` to ``step + 3``
    never give the same takeaway.
    """

    slot = cycle_order(seed, f"takeaway:{issue_key}", 0, TAKEAWAY_COUNT)[step % TAKEAWAY_COUNT]
    if slot == 0:
        return code_takeaway
    return approved_copy(takeaway_id(issue_key, slot + 1)) or code_takeaway


def known_takeaways(issue_key: str, code_takeaway: str) -> tuple[str, ...]:
    """Every takeaway text of an issue, approved or not, longest first.

    The Roast voice and the issue matcher read a saved or served thesis back by its takeaway; a
    pending or withdrawn sentence must still be recognised, so every registry text counts.
    """

    texts = (code_takeaway, *registry_texts(f"{TAKEAWAY_PREFIX}{issue_key}."))
    return tuple(sorted(dict.fromkeys(texts), key=len, reverse=True))


def approved_takeaways() -> dict[str, str]:
    """Approved takeaway sentences by id, direct and Roast: what the ordinary Daily can render, for
    its content fingerprint (the second shelf has its own part there). Both families count: a
    Roast reader sees the jab until the Roast sentence of an approved takeaway is approved, so
    approving it changes the text served."""

    return {
        entry_id: text
        for prefix in (TAKEAWAY_PREFIX, ROAST_TAKEAWAY_PREFIX)
        for entry_id in approved_ids(prefix)
        if int(entry_id.rpartition(".")[2]) <= TAKEAWAY_COUNT
        and (text := approved_copy(entry_id)) is not None
    }


def takeaway_number(issue_key: str, code_takeaway: str, text: str) -> int | None:
    """Which takeaway of the issue ``text`` is (1 is the one in code); ``None`` if none of them."""

    if text == code_takeaway:
        return 1
    for number in range(2, LAST_TAKEAWAY + 1):
        if text in registry_texts(takeaway_id(issue_key, number)):
            return number
    return None


def roast_takeaway(issue_key: str, code_takeaway: str, text: str) -> str | None:
    """The approved Roast sentence for the direct takeaway ``text``; ``None`` for the code one or
    while its Roast sentence is not approved (the issue's jab is said instead)."""

    number = takeaway_number(issue_key, code_takeaway, text)
    if number is None or number == 1:
        return None
    return approved_copy(roast_takeaway_id(issue_key, number))
