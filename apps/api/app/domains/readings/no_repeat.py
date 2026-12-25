"""No line comes back within 30 days: the "wheel" of a Daily note (US-21).

A reader gets six topics that fit their own chart, in one fixed per-reader order, one topic a day.
Day ``d`` of the edition, counted from the date it was switched on, is appearance ``d // 6`` of
position ``d % 6``, and every part of the card (title, scene,
action, both explanation sentences, Lá's line, the lighter, slow, clear and no-contact actions) is
a fixed per-reader order walked by appearance. Five appearances of one topic are 30 days, and each
part has at least five lines per topic, so a line cannot return before day 30, whatever days the
reader opens. Nothing is remembered on the device or read from stored history (US-21 AC05): the
card is a function of the chart, the reader's rotation seed and the calendar day.

Lines the ordinary Daily already shows stand at the end of each order: a reader who read them just
before the switch meets them again about a month later, not in the first days. Moving the date once
the edition is on would restart every order, so it stays as it is.

The lines are pinned in ``no_repeat_catalog``. ``no_repeat_edition.edition_ready`` is false until
every one of them is approved, and the caller then keeps the ordinary rotation, so a half-approved
edition never shows. A frozen note whose line is withdrawn later falls back to the authored text
and never raises for it.

A reader who chooses an angle (Quan hệ, Công việc…) gets a wheel of six topics of that angle, by the
same rules. The views share the lines of a topic: each walks them from its own place, so the same
line stands in two views on different days, and only the last one, known from the ordinary Daily,
stands last in all of them. A topic of an angle that is also one of the Daily's six takes its lines
from a second shelf (``no_repeat_second_catalog``) once all of that is approved, so a reader of the
Daily and one angle meets no line twice. A topic only the angle has keeps the first shelf, and with
it the chart's own sentence.

A topic is personal only when a situation of the chart supports it. When a chart supports fewer than
six (a birth date on the edge of two signs), the missing positions are general topics: they carry no
sentence about the reader, only the general takeaway.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass

from app.domains.content.copy_approval import (
    approved_bundle_ordinals,
    approved_copy,
    approved_ids,
)
from app.domains.readings.daily_personalization import (
    PLACEMENT_ISSUES,
    SIGN_ELEMENTS,
    SIGN_MODALITIES,
    SUN_EXTRA_ISSUES,
    SUN_ISSUES,
    SUN_MODALITY_ISSUES,
    SupportedSituation,
    eligible_daily_situations,
)
from app.domains.readings.daily_rotation import (
    BUNDLE_WINDOW_DAYS,
    bundle_ordinal_on_day,
    cycle_order,
)
from app.domains.readings.daily_topics import ISSUE_THEMES, rotation_order
from app.domains.readings.models import (
    BackgroundLens,
    DailyVariety,
    FactorKind,
    ReadingPlan,
)
from app.domains.readings.no_repeat_catalog import (
    COMPANION_PAIRS,
    LENS_ISSUES,
    NO_REPEAT_BUNDLES,
    NO_REPEAT_EDITION,
    NO_REPEAT_SITUATIONS,
    NO_REPEAT_TAKEAWAYS,
    SLOTS_PER_ISSUE,
)
from app.domains.readings.no_repeat_second_catalog import (
    SECOND_BUNDLES,
    SECOND_COMPANION_PAIRS,
    SECOND_DAY_ACTIONS,
    SECOND_MEANINGS,
    SECOND_TAKEAWAYS,
)
from app.domains.readings.takeaway_variants import takeaway_id

NO_REPEAT_TOPICS = 6
NO_REPEAT_WINDOW_DAYS = NO_REPEAT_TOPICS * SLOTS_PER_ISSUE
AUTHORED_CARDS = 6
# Card numbers of the second shelf start here, above every card of the first one.
SECOND_SHELF_CARDS = 50
MEANING_PREFIX = "meaning.daily."
WHEEL_SITUATION_PREFIX = "situation.wheel."
# What the walk means; part of the Daily content fingerprint once the edition is approved.
NO_REPEAT_RULE = "wheel-6-topics-by-appearance-v3:familiar-lines-last;lens-views"
# The Daily itself, then every angle; the place in this list is the view number.
WHEEL_VIEWS = (BackgroundLens.AUTO, *LENS_ISSUES)
# In every list of lines, place 0 is the one written in code.
_CODE_LINE_LAST = {0: 1}

# The two angles that take a birth-date-only reader from four topics (three for some signs) to six.
WHEEL_SUN_ISSUES: dict[str, tuple[str, ...]] = {
    "aries": ("repair-reply", "capacity-before-agreement"),
    "taurus": ("changed-plan", "perfect-before-start"),
    "gemini": ("decision-fatigue", "changed-plan"),
    "cancer": ("missing-context", "defend-old-choice"),
    "leo": ("automatic-caretaking", "defend-old-choice"),
    "virgo": ("specific-feedback", "automatic-caretaking"),
    "libra": ("missing-context", "name-the-need"),
    "scorpio": ("repair-reply", "perfect-before-start"),
    "sagittarius": ("capacity-before-agreement", "missing-context"),
    "capricorn": ("perfect-before-start", "name-the-need"),
    "aquarius": ("defend-old-choice", "too-many-open-loops"),
    "pisces": ("decision-fatigue", "group-pressure"),
}
# Shared by a whole generation, so they fill a place only after everything closer to the reader.
_SLOW_RULES = tuple(
    f"placement-{body}-" for body in ("jupiter", "saturn", "uranus", "neptune", "pluto")
)


@dataclass(frozen=True)
class WheelDay:
    """One reader's calendar day on the wheel."""

    seed: str
    appearance: int
    position: int
    # The calendar day (``day_index``) on which the edition began.
    first_day: int
    # Place in ``WHEEL_VIEWS``.
    view: int = 0
    second_shelf: bool = False

    def slot(
        self, axis: str, size: int = SLOTS_PER_ISSUE, late: Mapping[int, int] = _CODE_LINE_LAST
    ) -> int:
        """Which of ``size`` values ``axis`` takes: every value once in ``size`` appearances.

        ``late`` ranks the values the ordinary Daily already shows, higher is later, so a reader
        who read them just before the edition began meets them again as late as possible."""

        order = cycle_order(self.seed, f"no-repeat-{NO_REPEAT_EDITION}:{axis}", 0, size)
        lines = sorted(order, key=lambda value: late.get(value, 0))
        if size > SLOTS_PER_ISSUE:
            # Every angle starts past the five lines of the Daily itself, where there are enough.
            blocks = max(1, size // SLOTS_PER_ISSUE - 1)
            shift = SLOTS_PER_ISSUE * (1 + (self.view - 1) % blocks) if self.view else 0
            if self.second_shelf:
                # The Daily walks the same cards: stay as far from it as the list allows.
                shift = size // 2
            return lines[(self.appearance + shift) % size]
        place = self.appearance % size
        return lines[place if place == size - 1 else (place + self.view) % (size - 1)]

    def bundles_before(self, issue_key: str) -> dict[int, int]:
        """The approved cards the ordinary Daily could show for a topic in the window before the
        edition began, ranked by day: the most recent one highest."""

        days = range(max(0, self.first_day - NO_REPEAT_WINDOW_DAYS), self.first_day)
        return {
            bundle_ordinal_on_day(self.seed, issue_key, day, BUNDLE_WINDOW_DAYS): rank
            for rank, day in enumerate(days, start=1)
        }

    def day_line(self, axis: str, size: int) -> int:
        """A line of the day (not of the topic): one per position from the first appearance on,
        starting at a per-reader place in the list."""

        place = self.appearance % SLOTS_PER_ISSUE * NO_REPEAT_TOPICS + self.position
        return (place + cycle_order(self.seed, f"no-repeat-day:{axis}", 0, size)[0]) % size


@dataclass(frozen=True)
class WheelTopic:
    """One of the reader's six topics. ``situation`` is ``None`` for a general topic."""

    issue_key: str
    situation: SupportedSituation | None
    first_general: bool = False
    # A topic of an angle that the Daily itself has too.
    shared: bool = False


def wheel_applies(variety: DailyVariety | None, background_lens: BackgroundLens | None) -> bool:
    """Whether this Daily card is a wheel card. The money angle keeps its own route."""

    return (
        variety is not None
        and variety.no_repeat_edition == NO_REPEAT_EDITION
        and (background_lens or BackgroundLens.AUTO) in WHEEL_VIEWS
    )


def wheel_day(variety: DailyVariety, background_lens: BackgroundLens | None = None) -> WheelDay:
    if variety.no_repeat_day is None:
        raise ValueError("the wheel needs the day of its edition")
    appearance, position = divmod(variety.no_repeat_day, NO_REPEAT_TOPICS)
    return WheelDay(
        variety.seed,
        appearance,
        position,
        variety.day_index - variety.no_repeat_day,
        WHEEL_VIEWS.index(background_lens or BackgroundLens.AUTO),
        variety.no_repeat_shelf == 2,
    )


def _sun_signs(plan: ReadingPlan) -> tuple[str, ...]:
    """The reader's possible Sun signs in this plan: one when certain, two on a sign's edge."""

    for factor in plan.factors:
        parts = factor.id.split(":")
        if factor.kind is FactorKind.DATE_ONLY_VIBE:
            return tuple(sign for sign in parts[4].split(",") if sign in SIGN_ELEMENTS)
        if factor.kind is FactorKind.PLANET_PLACEMENT and factor.subjects == ("sun",):
            return (parts[3],) if parts[3] in SIGN_ELEMENTS else ()
    return ()


def _sun_topics(sign: str) -> tuple[str, ...]:
    return tuple(
        dict.fromkeys(
            (
                SUN_ISSUES[sign],
                PLACEMENT_ISSUES["sun"][SIGN_ELEMENTS[sign]],
                SUN_MODALITY_ISSUES[SIGN_MODALITIES[sign]],
                *SUN_EXTRA_ISSUES.get(sign, ()),
                *WHEEL_SUN_ISSUES[sign],
            )
        )
    )


def _later_sentences() -> frozenset[str]:
    """Situation sentences approved after the edition was pinned: they must not change which six
    topics a reader already walks."""

    later = set(approved_ids("situation.")) - set(NO_REPEAT_SITUATIONS)
    return frozenset(text for entry in later if (text := approved_copy(entry)))


def wheel_situations(plan: ReadingPlan) -> tuple[SupportedSituation, ...]:
    """Everything the plan's factors support in this edition, best first."""

    later = _later_sentences()
    found = [item for item in eligible_daily_situations(plan) if item.meaning not in later]
    signs = _sun_signs(plan)
    if len(signs) == 1:
        sun = next(
            factor
            for factor in plan.factors
            if factor.kind is FactorKind.DATE_ONLY_VIBE
            or (factor.kind is FactorKind.PLANET_PLACEMENT and factor.subjects == ("sun",))
        )
        for issue_key in WHEEL_SUN_ISSUES[signs[0]]:
            sentence = approved_copy(f"{WHEEL_SITUATION_PREFIX}{signs[0]}.{issue_key}")
            if sentence:
                found.append(
                    SupportedSituation(
                        issue_key,
                        sentence,
                        (sun.id,),
                        f"wheel-sun-{signs[0]}-{issue_key}",
                        (0, 0, 0),
                    )
                )

    def closeness(item: SupportedSituation) -> int:
        if item.rule_key.startswith(_SLOW_RULES):
            return 2
        return int(item.rule_key.startswith("wheel-sun-"))

    return tuple(
        sorted(
            found,
            key=lambda item: (
                closeness(item),
                tuple(-part for part in item.rank),
                item.issue_key,
                item.rule_key,
            ),
        )
    )


def _general_topics(plan: ReadingPlan) -> Iterator[str]:
    """Topics for a chart that supports fewer than six: both candidate signs' first, in turn."""

    per_sign = [_sun_topics(sign) for sign in _sun_signs(plan)]
    for place in range(max(map(len, per_sign), default=0)):
        yield from (topics[place] for topics in per_sign if place < len(topics))
    yield from ISSUE_THEMES


def _six_topics(
    supported: Mapping[str, SupportedSituation | None], general: Iterable[str]
) -> dict[str, SupportedSituation | None]:
    chosen = dict(list(supported.items())[:NO_REPEAT_TOPICS])
    for issue_key in general:
        if len(chosen) == NO_REPEAT_TOPICS:
            break
        chosen.setdefault(issue_key, None)
    return chosen


def wheel_topics(plan: ReadingPlan) -> tuple[WheelTopic, ...]:
    """The reader's six topics in their fixed order, all of the angle they chose if they chose one:
    its topics the chart supports first, then its general topics, and in both, first those that are
    not among the six of the Daily itself, so that a reader of both meets fewer lines twice.
    ``plan`` holds every factor of the chart that may support a topic (a day's own selection of
    factors would change the six)."""

    if plan.daily_variety is None:
        raise ValueError("the wheel needs a rotation seed")
    best: dict[str, SupportedSituation | None] = {}
    for item in wheel_situations(plan):
        best.setdefault(item.issue_key, item)
    chosen = _six_topics(best, _general_topics(plan))
    daily: frozenset[str] = frozenset()
    if plan.background_lens in LENS_ISSUES:
        in_view = LENS_ISSUES[plan.background_lens]
        daily = frozenset(chosen)
        chosen = _six_topics(
            {key: best[key] for key in sorted(best, key=daily.__contains__) if key in in_view},
            sorted(
                (key for key in _general_topics(plan) if key in in_view), key=daily.__contains__
            ),
        )
    order = rotation_order(plan.daily_variety.seed, tuple(chosen))
    first_general = next((key for key in order if chosen[key] is None), None)
    return tuple(WheelTopic(key, chosen[key], key == first_general, key in daily) for key in order)


def wheel_topic(plan: ReadingPlan) -> WheelTopic:
    if plan.daily_variety is None:
        raise ValueError("the wheel needs a rotation seed")
    return wheel_topics(plan)[wheel_day(plan.daily_variety, plan.background_lens).position]


def wheel_takeaway(day: WheelDay, issue_key: str, code_takeaway: str) -> str:
    # In both lists the lines the ordinary Daily shows stand first, and are read last.
    numbers = (SECOND_TAKEAWAYS if day.second_shelf else NO_REPEAT_TAKEAWAYS)[issue_key]
    late = {place: len(numbers) - place for place in range(len(numbers))}
    number = numbers[day.slot(f"takeaway:{issue_key}", late=late)]
    if number == 1:
        return code_takeaway
    return approved_copy(takeaway_id(issue_key, number)) or code_takeaway


def wheel_meaning(day: WheelDay, issue_key: str, situation_meaning: str) -> str:
    """The sentence about the reader: the situation's own one, then the topic's other four. The
    second shelf has five others: the Daily already reads the situation's own one for this topic."""

    slot = day.slot(f"meaning:{issue_key}")
    if day.second_shelf:
        number = SECOND_MEANINGS[slot]
        return approved_copy(f"{MEANING_PREFIX}{issue_key}.{number:02d}") or situation_meaning
    if slot == 0:
        return situation_meaning
    return approved_copy(f"{MEANING_PREFIX}{issue_key}.{slot:02d}") or situation_meaning


def wheel_card(
    day: WheelDay,
    issue_key: str,
    headlines: tuple[str, ...],
    scenes: tuple[str, ...],
    actions: tuple[str, ...],
    *,
    own_actions: bool = False,
) -> tuple[str, str, str, int]:
    """Title, scene, action and card number. The first ``AUTHORED_CARDS`` numbers combine lines in
    code, each line in one card only; the others are approved bundles, served whole. With
    ``own_actions`` (written for the other person, Quan hệ) there are no bundles, as before. A
    topic the Daily has only authored cards for takes its own bundles on the second shelf."""

    if day.second_shelf and (
        others := SECOND_BUNDLES.get(WHEEL_VIEWS[day.view], {}).get(issue_key)
    ):
        number = others[day.slot(f"card-2:{issue_key}")]
        if (bundle := approved_bundle_ordinals(issue_key).get(number)) is not None:
            return (*bundle, SECOND_SHELF_CARDS + number)
    numbers = () if own_actions else NO_REPEAT_BUNDLES[issue_key]
    seen = day.bundles_before(issue_key)
    late = {
        AUTHORED_CARDS + place: seen[number]
        for place, number in enumerate(numbers)
        if number in seen
    } | dict.fromkeys(range(AUTHORED_CARDS), NO_REPEAT_WINDOW_DAYS + 1)
    card = day.slot(f"card:{issue_key}", AUTHORED_CARDS + len(numbers), late)
    if card >= AUTHORED_CARDS:
        bundle = approved_bundle_ordinals(issue_key).get(numbers[card - AUTHORED_CARDS])
        if bundle is not None:
            return (*bundle, card)

    def line(axis: str, lines: tuple[str, ...]) -> str:
        order = cycle_order(day.seed, f"no-repeat:{axis}:{issue_key}", 0, AUTHORED_CARDS)
        return lines[order[card % AUTHORED_CARDS]]

    return line("headline", headlines), line("scene", scenes), line("action", actions), card


def wheel_companion_pair(day: WheelDay, issue_key: str) -> int | None:
    """Number of Lá's pair (``la.issue.<issue>.<nn>``), or ``None`` for the authored line."""

    slot = day.slot(f"companion:{issue_key}")
    if day.second_shelf:
        return SECOND_COMPANION_PAIRS[issue_key][slot]
    return None if slot == 0 else COMPANION_PAIRS[issue_key][slot - 1]


# The small actions next to the card are looked up later, from the stored card (projection and
# "keep this action"), so the stored ``action_key`` names them: ``i<n>`` is the topic's own line n
# and ``d<n>`` a line of the day; ``e<n>`` is a line of the day of the second shelf.
_ACTION_CODE = re.compile(r"^nr1\.k\d+\.l([ide]\d+)\.s([ide]\d+)\.c([ide]\d+)$")
_KIND_GROUP = {"light": 1, "slow": 2, "clear": 3}
_OWN_LINES = {"light": 2, "slow": 1, "clear": 1}


def wheel_action_code(day: WheelDay, card: int) -> str:
    def code(kind: str) -> str:
        # The topic's own lines, which the ordinary Daily shows too, come after those of the day.
        days = SLOTS_PER_ISSUE - _OWN_LINES[kind]
        slot = day.appearance % SLOTS_PER_ISSUE
        if slot >= days and day.second_shelf:
            place = (slot - days) * NO_REPEAT_TOPICS + day.position
            return f"e{place % len(SECOND_DAY_ACTIONS[kind])}"
        if slot >= days:
            return f"i{slot - days}"
        return f"d{day.day_line(kind, days * NO_REPEAT_TOPICS)}"

    return f"nr1.k{card:02d}.l{code('light')}.s{code('slow')}.c{code('clear')}"


def wheel_action_slot(kind: str, action_key: str | None) -> tuple[str, int] | None:
    """(source, index) of a ``kind`` action, with the source letter explained above; ``None``
    when not a wheel card."""

    match = _ACTION_CODE.match((action_key or "").rpartition(":")[2])
    if match is None:
        return None
    code = match[_KIND_GROUP[kind]]
    return code[0], int(code[1:])
