"""Per-person Daily rotation (B3-1a / A1).

Spec: docs/plans/2026-10-16-personalisation-variety-plan.md §2.2-2.3 and US-21 AC01-AC06.

* The seed is stable and never contains the date:
  ``seed = HMAC(K[v], owner_scope ‖ "daily" ‖ catalog_version)``.
* The calendar day only picks a position: every axis (headline, scene, action)
  runs its own cycle of length ``n``. The order inside a cycle is a fresh
  deterministic shuffle of ``seed ‖ axis ‖ cycle_no``; the first value of a new
  cycle never repeats the last value of the previous one. So two consecutive
  days always differ on every axis that has at least two values, and every value
  appears exactly once per cycle.
* The situation comes from the top-K of the day's eligible pool, at
  ``day_index mod K``.

Pure functions only: no I/O, no clock, no ``random`` (its algorithm is not a
stability contract across Python versions).
"""

from __future__ import annotations

import hmac
import math
from collections.abc import Mapping, Sequence
from datetime import date
from functools import cache
from hashlib import sha256
from math import gcd
from uuid import UUID

VARIETY_KEY_VERSION = 1
DAY_INDEX_EPOCH = date(2026, 1, 1)
DAILY_TOP_K = 3
_KEY_LABEL = b"la-lanh/variety-salt/v"


def derive_variety_key(server_secret: bytes, version: int = VARIETY_KEY_VERSION) -> bytes:
    """Selection-only key K[v], domain-separated from the secret it is derived from.

    It never encrypts or authenticates data; knowing it reveals no personal data.
    """

    if version < 1:
        raise ValueError("variety key versions start at 1")
    return hmac.new(server_secret, _KEY_LABEL + str(version).encode(), sha256).digest()


def daily_variety_seed(key: bytes, owner_scope: UUID, catalog_version: str) -> str:
    message = b"\x1f".join((owner_scope.bytes, b"daily", catalog_version.encode()))
    return hmac.new(key, message, sha256).hexdigest()[:32]


def day_index(local_date: date) -> int:
    return (local_date - DAY_INDEX_EPOCH).days


def _stream(seed: str, axis: str, cycle_no: int) -> list[int]:
    """Deterministic 64-bit words for one (seed, axis, cycle)."""

    words: list[int] = []
    block = 0
    while len(words) < 32:
        digest = sha256(f"{seed}\x1f{axis}\x1f{cycle_no}\x1f{block}".encode()).digest()
        words.extend(int.from_bytes(digest[i : i + 8], "big") for i in range(0, 32, 8))
        block += 1
    return words


def _shuffled(seed: str, axis: str, cycle_no: int, n: int) -> list[int]:
    order = list(range(n))
    words = _stream(seed, axis, cycle_no)
    # Fisher-Yates. Modulo bias over 64-bit words is far below anything observable here.
    for i in range(n - 1, 0, -1):
        j = words[(n - 1 - i) % len(words)] % (i + 1)
        order[i], order[j] = order[j], order[i]
    return order


def cycle_order(seed: str, axis: str, cycle_no: int, n: int) -> tuple[int, ...]:
    """The order of one axis cycle, with the boundary rule already applied."""

    if n < 1:
        raise ValueError("an axis needs at least one value")
    if cycle_no < 0:
        raise ValueError("cycles start at day 0")
    if n == 2:
        # Strict alternation is the only order that never repeats a day, so every
        # cycle keeps the first cycle's order.
        return tuple(_shuffled(seed, axis, 0, n))
    order = _shuffled(seed, axis, cycle_no, n)
    if n >= 3 and cycle_no > 0:
        # The boundary swap touches positions 0 and 1 only, so for n >= 3 the
        # previous cycle's last value is its unswapped one: no recursion needed.
        if order[0] == _shuffled(seed, axis, cycle_no - 1, n)[-1]:
            order[0], order[1] = order[1], order[0]
    return tuple(order)


def axis_slot(seed: str, axis: str, n: int, index: int) -> int:
    """Value of ``axis`` on day ``index`` (days before the epoch are not served)."""

    if index < 0:
        raise ValueError("day_index must not be negative")
    return cycle_order(seed, axis, index // n, n)[index % n]


def round_robin_slot(seed: str, axis: str, n: int, step: int) -> int:
    """Value of ``axis`` at ``step`` of one fixed per-person order, walked round-robin.

    Any ``n`` steps in a row are all different, and a value comes back exactly every ``n`` steps
    (no cycle boundary where a value can return after two steps, as with ``axis_slot``). Used
    where a step is one appearance of a situation, not a calendar day.
    """

    if step < 0:
        raise ValueError("step must not be negative")
    return cycle_order(seed, axis, 0, n)[step % n]


def _stride(period: int, n: int) -> int:
    """Extra step an axis takes each time the axes before it finish a full period.

    Coprime with ``n`` after adding ``period``, so the axis meets every value once against each
    combination of the earlier axes; never a full turn, so the axis still changes at the boundary.
    """

    for stride in range(1, n + 1):
        if gcd(period + stride, n) == 1 and (1 + stride) % n != 0:
            return stride
    return 0  # n == 2 with an even period: plain alternation keeps consecutive steps different


def staircase_slots(seed: str, axes: Sequence[tuple[str, int]], step: int) -> tuple[int, ...]:
    """One value per axis at ``step``, each axis walking its own fixed per-person order.

    The first axis comes back exactly every ``n`` steps (as ``round_robin_slot``). Each later axis
    moves one place per step plus a coprime stride whenever the axes before it complete their
    period, so the whole combination repeats only after the product of the axis sizes (US-21 AC03:
    a whole card never comes back within 90 days), while every axis with two or more values still
    changes on every step (AC02). Plain round-robin on every axis would repeat the whole card after
    the least common multiple of the sizes: 24 steps for 6 headlines, 8 scenes and 24 actions.
    """

    if step < 0:
        raise ValueError("step must not be negative")
    slots: list[int] = []
    period = 1
    for axis, n in axes:
        index = step if period == 1 else step + _stride(period, n) * (step // period)
        slots.append(cycle_order(seed, axis, 0, n)[index % n])
        period *= n
    return tuple(slots)


CARD_DAYS = 90  # US-21 AC03: a whole card does not come back within this many days
SCENE_STEP_DAYS = 7  # the scene takes its extra step every 7 days, see ``calendar_slots``


@cache
def _calendar_action_shift(n_headline: int, n_scene: int, n_action: int) -> int | None:
    """The extra step per headline cycle that the action axis needs, or ``None`` if none works.

    The smallest shift ``r`` (checked by walking a whole period of the three sequences, not
    sampled) for which every axis changes on every day and no card comes back within
    ``CARD_DAYS``. ``None`` for axis sizes the walk is not built for.
    """

    if n_headline < 3 or n_scene <= SCENE_STEP_DAYS or n_action < 8:
        return None
    horizon = math.lcm(n_headline * n_headline, SCENE_STEP_DAYS * n_scene, n_headline * n_action)
    for shift in range(1, n_action - 1):
        last: dict[tuple[int, int, int], int] = {}
        previous: tuple[int, int, int] | None = None
        for day in range(horizon + CARD_DAYS):
            card = (
                (day + day // n_headline) % n_headline,
                (day + day // SCENE_STEP_DAYS) % n_scene,
                (day + shift * (day // n_headline)) % n_action,
            )
            if previous is not None and any(a == b for a, b in zip(card, previous, strict=True)):
                break
            if card in last and day - last[card] < CARD_DAYS:
                break
            last[card] = day
            previous = card
        else:
            return shift
    return None


def calendar_slots(seed: str, axes: Sequence[tuple[str, int]], day: int) -> tuple[int, ...]:
    """One value for each of (headline, scene, action) on calendar ``day``.

    For a situation whose appearances are not counted (a frozen natal selection, or a one-situation
    pool; ``staircase_slots`` takes the appearance count when there is one). Each axis walks its
    own fixed per-person order by ``day`` plus an extra step now and then, so that:

    * the headline does not come back on the day six days later (an exact 6-day cycle, as plain
      ``staircase_slots(day)`` gave, repeated it on every third, second or every appearance of a
      situation served every 6, 3 or 2 days: 6004 days in 29,000 on the gate against 2726 before
      #1256, #1394). An extra step per cycle moves the match to days five apart across a cycle
      boundary, which a situation served every 2, 3, 4 or 6 days never reaches;
    * the scene, with 8 values and an extra step only every 7 days, never shows the same scene on
      two days less than 7 days apart, whatever days the situation is served on (the gate's
      "main content" repeat stays 0);
    * the action takes an extra step of ``_calendar_action_shift`` per headline cycle, chosen so
      that the whole card comes back only after at least ``CARD_DAYS`` days (US-21 AC03) and every
      axis changes every day (AC02).

    For axis sizes that walk is not built for, this is plain ``staircase_slots(day)``.
    """

    if day < 0:
        raise ValueError("day must not be negative")
    sizes = tuple(n for _, n in axes)
    shift = _calendar_action_shift(*sizes) if len(sizes) == 3 else None
    if shift is None:
        return staircase_slots(seed, axes, day)
    steps = (
        day + day // sizes[0],
        day + day // SCENE_STEP_DAYS,
        day + shift * (day // sizes[0]),
    )
    return tuple(
        cycle_order(seed, axis, 0, n)[step % n] for (axis, n), step in zip(axes, steps, strict=True)
    )


# Approved bundles (#1078): a bundle may only be served on one calendar day of every window, so
# the same bundle never comes back within the window, whatever the situation schedule does
# (occurrence counts restart when the topic schedule or the date-only sky switches on; calendar
# days do not). Both windows are primes, so they share no factor with any situation's return
# period (2 to 6 days) and every bundle meets a day its situation is served.
BUNDLE_WINDOW_DAYS = 97
LEGACY_BUNDLE_WINDOW_DAYS = 367


def bundle_ordinal_on_day(seed: str, situation: str, day: int, window: int) -> int:
    """The bundle ordinal (1..``window``) that owns calendar ``day`` for ``situation``.

    One fixed per-person permutation of the whole window gives every ordinal exactly one day in
    each ``window`` days. It does not depend on how many bundles are approved or on their order
    (root on #1091): approving or withdrawing a bundle never moves another one, so a bundle comes
    back exactly every ``window`` days and never sooner. The caller serves the bundle only when
    that ordinal is approved; every other day keeps the authored rotation unchanged.
    """

    if window < 1:
        raise ValueError("a bundle window needs at least one day")
    if day < 0:
        raise ValueError("day must not be negative")
    return cycle_order(seed, f"bundle:{situation}", 0, window)[day % window] + 1


def top_k_slot(index: int, pool_size: int) -> int:
    return index % min(pool_size, DAILY_TOP_K) if pool_size else 0


ANTI_REPEAT_WINDOW_DAYS = 30


def pick_avoiding_recent(
    candidates: Sequence[tuple[str, float]],
    recent: Mapping[str, date],
    today: date,
    seed: str,
    *,
    window_days: int = ANTI_REPEAT_WINDOW_DAYS,
) -> str:
    """Pick one content key, avoiding keys shown in the last ``window_days`` (C2d).

    ``candidates`` are ``(key, relevance)`` pairs; only the top-relevance tier is ever
    eligible, so anti-repeat never trades relevance for novelty. ``recent`` maps a key to the
    last local date it was shown; the caller passes it in (recomputed, never stored here).

    * Fresh keys in the top tier (not shown within the window) win; among them the order is
      a deterministic hash of ``seed ‖ today ‖ key``.
    * Fallback when every top-tier key is recent: the one shown longest ago (ties by key).

    Pure: no I/O, no clock, no stored history.
    """

    if not candidates:
        raise ValueError("anti-repeat needs at least one candidate")
    if window_days < 1:
        raise ValueError("the anti-repeat window is at least one day")
    best = max(relevance for _, relevance in candidates)
    tier = sorted({key for key, relevance in candidates if relevance == best})

    def is_recent(key: str) -> bool:
        seen = recent.get(key)
        return seen is not None and 0 <= (today - seen).days < window_days

    fresh = [key for key in tier if not is_recent(key)]
    if fresh:
        return min(
            fresh,
            key=lambda key: sha256(f"{seed}\x1f{today.isoformat()}\x1f{key}".encode()).digest(),
        )
    return min(tier, key=lambda key: (recent[key], key))
