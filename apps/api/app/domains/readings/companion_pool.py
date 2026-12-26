"""More than one line of Lá per Daily issue (#626).

``companion.py`` holds one authored pair (direct + roast) per issue. Extra pairs live in
``copy_registry.json`` as ``la.issue.<issue>.<nn>.direct`` and ``la.issue.<issue>.<nn>.roast``.
A pair is served only when both sentences are approved and pass the same rules as the authored
lines; anything else is left out and Lá keeps the authored line (fail closed).

Which line comes next (W1, owner decision 17.11.2026; plan on #626). Every person has a fixed
order of their own over an issue's lines, taken from each line's stable pair id. The application
service picks the first line after the one the reader's device says Lá showed last for that issue.
The id is the cursor, never a position in the list: approving or withdrawing a pair never makes the
next step land on the line just shown, and a withdrawn id still marks its place in the order.

What that guarantees, and no more: while the device keeps its memory and the issue has at least two
lines, the next card of an issue never shows the line of that issue's last card, however far apart
the two cards are. With ``n`` lines it walks all ``n`` before one comes back, as long as the pool
stays the same. A new device, cleared history or a client that sends no memory starts at a line
drawn for that person, issue and day: it may repeat, but it never locks onto one line. The repeat
share over a month still depends on how many approved lines an issue has.

A card picked this way stores the pair id and both wordings (``ReadingCandidate.companion_pair``,
``companion`` and ``companion_roast``), the authored line included, so a card that was opened keeps
its line and both voices when pairs are approved, edited or withdrawn later. The switch is the
server setting ``daily_la_line_memory`` (off by default); while it is off no card stores a line.
"""

from __future__ import annotations

from dataclasses import dataclass
from hashlib import sha256

from app.domains.content.copy_approval import approved_copy, approved_ids
from app.domains.readings import companion
from app.domains.readings.companion import (
    COMPANION_FORBIDDEN_FRAGMENTS,
    COMPANION_ISSUE_LINES,
    DIRECT_MAX_WORDS,
    MIN_WORDS,
    ROAST_MAX_WORDS,
    CompanionIssueLine,
    CompanionLine,
    nudge_failures,
    word_count,
)
from app.domains.readings.models import BackgroundLens, DailyVariety
from app.domains.readings.no_repeat import wheel_applies, wheel_companion_pair, wheel_day
from app.domains.readings.review_agent import BANNED_CORE_FRAGMENTS

COMPANION_LINE_PREFIX = "la.issue."
# The pair id of an issue's own first line (``companion.py``), the same word the device memory uses.
AUTHORED_PAIR = "authored"
# The owner's sentence that tells the reader about the memory. No card is picked by memory while
# it is not approved, whatever the setting says (fail closed).
LINE_MEMORY_PRIVACY_COPY_ID = "privacy.la-line-device-memory"
COMPANION_LINE_VOICES = ("direct", "roast")
_SENTENCE_ENDS = (".", "?", "!", "…")


@dataclass(frozen=True)
class CompanionPair:
    """One line of an issue in both voices, with the stable id it is remembered by."""

    pair: str
    line: CompanionLine


def line_memory_approved() -> bool:
    return approved_copy(LINE_MEMORY_PRIVACY_COPY_ID) is not None


def _authored_texts() -> frozenset[str]:
    return frozenset(text for _, text, _ in companion._all_lines())


def extra_line_problems(line: CompanionLine, entry: CompanionIssueLine) -> list[str]:
    """Why a registry pair may not be served as one more line of ``entry`` (empty when it may)."""

    forbidden = tuple(
        fragment.casefold() for fragment in (*COMPANION_FORBIDDEN_FRAGMENTS, *BANNED_CORE_FRAGMENTS)
    )
    authored = _authored_texts()
    problems: list[str] = []
    if line.direct == line.roast:
        problems.append("roast must differ from direct")
    for voice, text, limit in (
        ("direct", line.direct, DIRECT_MAX_WORDS),
        ("roast", line.roast, ROAST_MAX_WORDS),
    ):
        count = word_count(text)
        if not MIN_WORDS <= count <= limit:
            problems.append(f"{voice} has {count} words (limit {MIN_WORDS}-{limit})")
        if any(fragment in text.casefold() for fragment in forbidden):
            problems.append(f"{voice} uses a forbidden fragment")
        if not text.rstrip().endswith(_SENTENCE_ENDS):
            problems.append(f"{voice} must end with punctuation")
        if text in authored:
            problems.append(f"{voice} repeats an authored line")
    problems += [f"direct {problem}" for problem in nudge_failures(line.direct, entry)]
    return problems


def extra_pairs_by_issue() -> dict[str, tuple[CompanionPair, ...]]:
    """Approved extra pairs per issue, in id order. Fails closed: a broken pair is left out."""

    numbers: dict[str, list[str]] = {}
    for entry_id in approved_ids(COMPANION_LINE_PREFIX):
        parts = entry_id[len(COMPANION_LINE_PREFIX) :].split(".")
        if len(parts) != 3 or parts[0] not in COMPANION_ISSUE_LINES:
            continue
        if parts[1] not in numbers.setdefault(parts[0], []):
            numbers[parts[0]].append(parts[1])
    seen: set[str] = set()
    found: dict[str, tuple[CompanionPair, ...]] = {}
    for issue_key, issue_numbers in numbers.items():
        entry = COMPANION_ISSUE_LINES[issue_key]
        lines: list[CompanionPair] = []
        for number in issue_numbers:
            prefix = f"{COMPANION_LINE_PREFIX}{issue_key}.{number}."
            direct, roast = (approved_copy(f"{prefix}{voice}") for voice in COMPANION_LINE_VOICES)
            if direct is None or roast is None:
                continue
            line = CompanionLine(direct, roast)
            if extra_line_problems(line, entry) or seen & {direct, roast}:
                continue
            seen |= {direct, roast}
            lines.append(CompanionPair(f"{COMPANION_LINE_PREFIX}{issue_key}.{number}", line))
        if lines:
            found[issue_key] = tuple(lines)
    return found


def extra_lines_by_issue() -> dict[str, tuple[CompanionLine, ...]]:
    """The sentences of ``extra_pairs_by_issue`` without their ids."""

    return {
        issue: tuple(pair.line for pair in pairs) for issue, pairs in extra_pairs_by_issue().items()
    }


def _place(seed: str, issue_key: str, pair: str) -> tuple[str, str]:
    """Where a pair id stands in this person's order. It depends on no other pair, so a pool
    change never moves the lines that stay."""

    return sha256(f"{seed}\x1fcompanion:{issue_key}\x1f{pair}".encode()).hexdigest(), pair


def _draw(variety: DailyVariety, issue_key: str) -> int:
    drawn = sha256(f"{variety.seed}\x1fstart:{issue_key}\x1f{variety.day_index}".encode())
    return int.from_bytes(drawn.digest()[:8], "big")


def companion_pairs_after(
    issue_key: str, variety: DailyVariety, last_pair: str | None
) -> tuple[CompanionPair, ...]:
    """The issue's lines in the order they should be tried on a new card, the best first.

    ``last_pair`` is the pair id shown the last time this issue came up: the walk goes on right
    after it and the line itself comes back last. ``None`` when the device remembers nothing: a
    fixed draw per person, issue and day says where to start. A plain ``day mod n`` would lock an
    issue that comes back every ``n`` days onto one line (Codex r2 on #657). Empty when the issue
    has no approved extra pair (or is unknown): there is nothing to choose then, and Lá keeps the
    authored line.
    """

    entry = COMPANION_ISSUE_LINES.get(issue_key)
    extras = extra_pairs_by_issue().get(issue_key, ())
    if entry is None or not extras:
        return ()

    def place(pair: str) -> tuple[str, str]:
        return _place(variety.seed, issue_key, pair)

    order = sorted(
        (CompanionPair(AUTHORED_PAIR, entry.line), *extras), key=lambda item: place(item.pair)
    )
    start = (
        _draw(variety, issue_key)
        if last_pair is None
        else sum(place(item.pair) <= place(last_pair) for item in order)
    ) % len(order)
    return (*order[start:], *order[:start])


def wheel_companion_line(
    mechanism_key: str | None,
    variety: DailyVariety | None,
    background_lens: BackgroundLens | None = None,
) -> CompanionLine | None:
    """The pair a card of the no-repeat edition shows (``no_repeat``), or ``None`` for the authored
    line and for every other card. It follows the day alone: the device's memory is not read."""

    if (
        variety is None
        or not mechanism_key
        or not mechanism_key.startswith("psychology:")
        or not wheel_applies(variety, background_lens)
    ):
        return None
    issue_key = mechanism_key.removeprefix("psychology:")
    number = wheel_companion_pair(wheel_day(variety, background_lens), issue_key)
    if number is None:
        return None
    direct, roast = (
        approved_copy(f"{COMPANION_LINE_PREFIX}{issue_key}.{number:02d}.{voice}")
        for voice in COMPANION_LINE_VOICES
    )
    return None if direct is None or roast is None else CompanionLine(direct, roast)


def roast_companion_line(direct: str) -> str:
    """Roast wording for an authored or approved direct line; any other text passes through."""

    roast = companion.roast_companion_line(direct)
    if roast != direct:
        return roast
    for lines in extra_lines_by_issue().values():
        for line in lines:
            if line.direct == direct:
                return line.roast
    return direct
