"""Factor rotation (week-rules-v4): the week takes the next few durable factors, week by week."""

from __future__ import annotations

from datetime import date, timedelta

from app.domains.readings.week_note import (
    MAX_FACTORS,
    FactorKind,
    Tone,
    WeekFactor,
    WeekPrecision,
    select_factors,
)

BODIES = ("sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune")
START = date(2026, 12, 14)


def _stable(count: int, days: int = 7) -> tuple[WeekFactor, ...]:
    return tuple(
        WeekFactor(
            ref=f"stable:{body}:x",
            kind=FactorKind.NATAL_STABLE,
            precision=WeekPrecision.APPROX,
            tone=Tone.NEUTRAL,
            days=days,
        )
        for body in BODIES[:count]
    )


def _refs(factors: tuple[WeekFactor, ...]) -> set[str]:
    return {factor.ref for factor in factors}


def test_two_weeks_in_a_row_name_different_factors_when_there_are_enough() -> None:
    pool = _stable(6)
    for seed in ("a", "b", "c"):
        for n in range(10):
            this = select_factors(pool, seed, START + timedelta(weeks=n))
            after = select_factors(pool, seed, START + timedelta(weeks=n + 1))
            assert len(this) == MAX_FACTORS
            assert _refs(this).isdisjoint(_refs(after)), (seed, n)


def test_the_rotation_reaches_every_candidate() -> None:
    pool = _stable(9)
    seen: set[str] = set()
    for n in range(6):
        seen |= _refs(select_factors(pool, "seed", START + timedelta(weeks=n)))
    assert seen == _refs(pool)


def test_same_inputs_same_week_and_a_different_owner_starts_elsewhere() -> None:
    pool = _stable(8)
    assert select_factors(pool, "one", START) == select_factors(pool, "one", START)
    starts = {frozenset(_refs(select_factors(pool, f"owner-{k}", START))) for k in range(12)}
    assert len(starts) > 1


def test_few_candidates_are_all_named_longest_first() -> None:
    pool = (*_stable(2, days=5), *_stable(3, days=7)[2:])
    picked = select_factors(pool, "seed", START)
    assert _refs(picked) == _refs(pool)
    assert [factor.days for factor in picked] == sorted((f.days for f in pool), reverse=True)


def test_only_candidates_that_hold_are_ever_picked() -> None:
    pool = _stable(7, days=5)
    for n in range(8):
        picked = select_factors(pool, "seed", START + timedelta(weeks=n))
        assert _refs(picked) <= _refs(pool)
