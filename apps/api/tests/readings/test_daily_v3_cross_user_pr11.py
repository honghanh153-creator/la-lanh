"""PR 1.1: break cross-user phase lock using ``DailyVariety.seed`` (no DB/consent/copy changes)."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import ChartInput, DateOnlySunResult, EngineProvenance, ZodiacSign
from app.domains.readings import daily_psychology
from app.domains.readings.daily_personalization import SupportedSituation
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    DAILY_PSYCHOLOGY_MATRIX_VERSION,
    _pick,
)
from app.domains.readings.daily_rotation import (
    VARIETY_KEY_VERSION,
    daily_variety_seed,
    day_index,
    derive_variety_key,
)
from app.domains.readings.models import DailyVariety, ReadingPlan, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner

KEY = derive_variety_key(b"test-only-pr11-secret")
START = date(2026, 12, 26)


def _variety(owner_num: int, local_date: date, recent: tuple[str, ...] = ()) -> DailyVariety:
    owner = UUID(int=owner_num)
    return DailyVariety(
        key_version=VARIETY_KEY_VERSION,
        catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
        seed=daily_variety_seed(KEY, owner, DAILY_PSYCHOLOGY_MATRIX_VERSION),
        day_index=day_index(local_date),
        recent_issue_keys=recent,
    )


def _situation(issue_key: str) -> SupportedSituation:
    return SupportedSituation(
        issue_key=issue_key,
        meaning="Synthetic meaning for PR 1.1 tests.",
        factor_refs=("date_only:sun:vibe:certain:aries",),
        rule_key=f"rule-{issue_key}",
        rank=(1, 0, 0),
    )


def _date_only_plan(
    variety: DailyVariety | None, sign: ZodiacSign = ZodiacSign.ARIES
) -> ReadingPlan:
    return ReadingPlanner().plan(
        DateOnlySunResult(
            status="certain",
            sign=sign,
            candidates=(sign,),
            provenance=EngineProvenance(version="test", profile="test"),
        ),
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
        daily_variety=variety,
    )


def test_pick_breaks_cross_user_lock_for_same_pool_and_respects_guard() -> None:
    keys = [issue.key for issue in DAILY_ISSUES[:3]]
    pool = [_situation(k) for k in keys]
    owners = list(range(1, 31))

    # On the same calendar day with the same 3-issue pool, readers must not all get one issue.
    day_picks = [
        _pick(_date_only_plan(_variety(owner, START)), pool).issue_key  # type: ignore[union-attr]
        for owner in owners
    ]
    assert len(set(day_picks)) == 3

    # Over 29 days, pairwise overlap across 30 readers stays near 1/3, never 100%.
    total_pairs = 0
    same_pairs = 0
    for offset in range(29):
        day = START + timedelta(days=offset)
        picks = [
            _pick(_date_only_plan(_variety(owner, day)), pool).issue_key  # type: ignore[union-attr]
            for owner in owners
        ]
        for i in range(len(picks)):
            for j in range(i + 1, len(picks)):
                total_pairs += 1
                if picks[i] == picks[j]:
                    same_pairs += 1
    assert same_pairs / total_pairs < 0.50

    # Guard pair (x, x) still avoids serving x a third day in a row.
    for owner in owners[:10]:
        chosen = _pick(_date_only_plan(_variety(owner, START)), pool)
        assert chosen is not None
        moved = _pick(
            _date_only_plan(_variety(owner, START, (chosen.issue_key, chosen.issue_key))), pool
        )
        assert moved is not None and moved.issue_key != chosen.issue_key


def test_pick_legacy_without_variety_is_unchanged() -> None:
    keys = [issue.key for issue in DAILY_ISSUES[:3]]
    pool = [_situation(k) for k in keys]
    first = _pick(_date_only_plan(None), pool)
    second = _pick(_date_only_plan(None), pool)
    assert first is not None and second is not None and first.issue_key == second.issue_key


def test_planner_focus_domain_and_higher_order_separate_twins_only_for_daily_note() -> None:
    engine = NatalChartEngine()
    chart = engine.calculate_chart(
        ChartInput(
            utc_datetime=datetime(1995, 5, 15, 6, 30, tzinfo=UTC),
            latitude=10.8231,
            longitude=106.6297,
        )
    )
    planner = ReadingPlanner()

    # Different readers with the exact same birth chart get independent focus domains on DAILY_NOTE.
    focus_domains = {
        planner._daily_focus_domain(START.isoformat(), _variety(owner, START))
        for owner in range(1, 21)
    }
    assert len(focus_domains) >= 4

    # Without daily_variety, _daily_focus_domain keeps the legacy editorial_seed output.
    assert planner._daily_focus_domain(START.isoformat(), None) == planner._daily_focus_domain(
        START.isoformat()
    )

    # Same-chart twins get distinct hero factor refs over a week on DAILY_NOTE.
    hero_sequences = set()
    for owner in range(1, 16):
        seq = tuple(
            planner.plan(
                chart,
                purpose=ReadingPurpose.DAILY_NOTE,
                editorial_seed=(START + timedelta(days=offset)).isoformat(),
                daily_variety=_variety(owner, START + timedelta(days=offset)),
            ).hero_factor_refs
            for offset in range(7)
        )
        hero_sequences.add(seq)
    assert len(hero_sequences) >= 4

    # Non-DAILY_NOTE purposes never take daily_variety and stay identical.
    aura_a = planner.plan(chart, purpose=ReadingPurpose.AURA, editorial_seed=START.isoformat())
    aura_b = planner.plan(chart, purpose=ReadingPurpose.AURA, editorial_seed=START.isoformat())
    assert aura_a.hero_factor_refs == aura_b.hero_factor_refs
    detail_a = planner.plan(
        chart, purpose=ReadingPurpose.READING_DETAIL, editorial_seed=START.isoformat()
    )
    detail_b = planner.plan(
        chart, purpose=ReadingPurpose.READING_DETAIL, editorial_seed=START.isoformat()
    )
    assert detail_a.hero_factor_refs == detail_b.hero_factor_refs
    assert hasattr(daily_psychology, "_issue_phase")
