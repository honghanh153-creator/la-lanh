"""Daily explanations that do not repeat from one appearance to the next (US-21 AC03, extension).

A Daily card's explanation (``thesis``) is the reader's own placement sentence plus the issue's
takeaway, and the code holds one takeaway per issue. A reader without a birth time meets only
three issues in 29 days (``DAILY_TOP_K``), so the same explanation came back every third day: in
the 29-day run of 20.12.2026 all 20 date-only readers saw it repeat within 7 days, and a judged
run of the persona panel counted it as the most repeated part of the card.

Each issue now has up to three more takeaways in the copy registry, ``takeaway.daily.<issue>.<nn>``
with ``nn`` 02 to 04 (the takeaway written in code is number 01). They enter as ``pending`` and a
Codex copy batch approves them. The four takeaways of an issue take turns in one fixed per-person
order, one step per appearance, so two appearances in a row never show the same one and a whole
cycle takes four appearances. A number that is not approved yet gives its turn to the code
takeaway (fail closed): nothing changes for a reader until an approval, and an approval never
moves another number.

A code takeaway that says the reader is tired ("Khó chọn lúc mệt …") would land on a "Rực" or
"Chill" day too, so its own number 01 holds a rewrite in the registry and replaces it once approved.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_copy, registry_texts
from app.domains.readings.daily_rotation import cycle_order
from app.domains.readings.headline_rewrites import asserts_tiredness

TAKEAWAY_PREFIX = "takeaway.daily."
# The takeaway written in code is number 01; the registry holds 02 to 04.
TAKEAWAY_COUNT = 4


def takeaway_id(issue_key: str, number: int) -> str:
    return f"{TAKEAWAY_PREFIX}{issue_key}.{number:02d}"


def served_takeaway(seed: str, issue_key: str, code_takeaway: str, step: int) -> str:
    """The takeaway for appearance number ``step`` of ``issue_key``; the code one if unapproved."""

    slot = cycle_order(seed, f"takeaway:{issue_key}", 0, TAKEAWAY_COUNT)[step % TAKEAWAY_COUNT]
    base = _code_or_its_rewrite(issue_key, code_takeaway)
    if slot == 0:
        return base
    return approved_copy(takeaway_id(issue_key, slot + 1)) or base


def _code_or_its_rewrite(issue_key: str, code_takeaway: str) -> str:
    """The code takeaway, or its approved rewrite when the code one says the reader is tired."""

    if not asserts_tiredness(code_takeaway):
        return code_takeaway
    rewrite = approved_copy(takeaway_id(issue_key, 1))
    return code_takeaway if rewrite is None or asserts_tiredness(rewrite) else rewrite


def known_takeaways(issue_key: str, code_takeaway: str) -> tuple[str, ...]:
    """Every takeaway text of an issue, approved or not, longest first.

    The Roast voice and the issue matcher read a saved or served thesis back by its takeaway; a
    pending or withdrawn sentence must still be recognised, so every registry text counts.
    """

    texts = (code_takeaway, *registry_texts(f"{TAKEAWAY_PREFIX}{issue_key}."))
    return tuple(sorted(dict.fromkeys(texts), key=len, reverse=True))
