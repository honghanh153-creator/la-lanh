"""PR 1.2: Neutral 6-issue pool for date-only cusp, occurrence for approx_time, 24d block."""

from __future__ import annotations

import json
import re
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    ChartInput,
    DateOnlySunResult,
    EngineProvenance,
    NatalChart,
    TimePrecision,
    ZodiacSign,
)
from app.domains.content_rewrite.models import RewriteSurface
from app.domains.readings import daily_personalization, daily_psychology, daily_topics
from app.domains.readings.daily_personalization import (
    NO_PERSONAL_MEANING,
    eligible_daily_situations,
)
from app.domains.readings.daily_psychology import (
    DAILY_PSYCHOLOGY_MATRIX_VERSION,
    StaleDailySelection,
    _pick,
    _situation_pool,
)
from app.domains.readings.daily_rotation import (
    VARIETY_KEY_VERSION,
    daily_variety_seed,
    day_index,
    derive_variety_key,
)
from app.domains.readings.daily_topics import ISSUE_THEMES, SCHEDULE_BLOCK_DAYS, rotation_order
from app.domains.readings.gates import evaluate_candidate
from app.domains.readings.models import DailyVariety, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from app.domains.readings.rewrite import compile_daily_rewrite_request
from app.infrastructure.generation.privacy import PrivacyMinimiser
from tests.content_rewrite.test_daily_rewrite import _records

KEY = derive_variety_key(b"test-only-pr12-secret")
START = date(2026, 12, 26)
SIGN_WORDS = re.compile(
    r"\b(bạch dương|kim ngưu|song tử|cự giải|sư tử|xử nữ|thiên bình|bọ cạp|nhân mã|ma kết"
    r"|bảo bình|song ngư|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius"
    r"|capricorn|aquarius|pisces|cung mọc|nhà\s+\d+|giờ sinh|mặt trăng)\b",
    re.IGNORECASE,
)


def _variety(
    owner_num: int,
    local_date: date,
    *,
    topic_history: tuple[str, ...] | None = None,
) -> DailyVariety:
    owner = UUID(int=owner_num)
    return DailyVariety(
        key_version=VARIETY_KEY_VERSION,
        catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
        seed=daily_variety_seed(KEY, owner, DAILY_PSYCHOLOGY_MATRIX_VERSION),
        day_index=day_index(local_date),
        topic_history=topic_history,
    )


def _cusp_chart(status: str = "ambiguous") -> DateOnlySunResult:
    return DateOnlySunResult(
        status=status,
        sign=None,
        candidates=(ZodiacSign.PISCES, ZodiacSign.ARIES),
        provenance=EngineProvenance(version="test", profile="test"),
    )


def _approx_chart() -> NatalChart:
    engine = NatalChartEngine()
    chart = engine.calculate_chart(
        ChartInput(
            utc_datetime=datetime(1994, 7, 10, 5, 0, tzinfo=UTC),
            latitude=10.8231,
            longitude=106.6297,
        )
    )
    return chart.model_copy(
        update={"time_precision": TimePrecision.APPROXIMATE, "houses": None, "angles": None}
    )


def _repeats_within(values: list[str], window: int) -> int:
    return sum(1 for i, v in enumerate(values) if v in values[max(0, i - window + 1) : i])


@pytest.mark.parametrize("status", ["ambiguous", "candidates"])
def test_date_only_cusp_gets_neutral_6_issue_pool_and_zero_7d_headline_repeats(status: str) -> None:
    planner, renderer = ReadingPlanner(), DeterministicVietnameseRenderer()
    chart = _cusp_chart(status)

    # Legacy plan without daily_variety stays unchanged (returns empty eligible tuple).
    legacy_plan = planner.plan(
        chart, purpose=ReadingPurpose.DAILY_NOTE, editorial_seed=START.isoformat()
    )
    assert eligible_daily_situations(legacy_plan) == ()

    # With daily_variety, cusp opens 6 neutral issues across all 5 themes (NO_PERSONAL_MEANING).
    varied_plan = planner.plan(
        chart,
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
        daily_variety=_variety(1, START, topic_history=()),
    )
    situations = eligible_daily_situations(varied_plan)
    assert len(situations) == 6
    assert len({ISSUE_THEMES[s.issue_key] for s in situations}) == 5
    assert all(s.meaning == NO_PERSONAL_MEANING for s in situations)
    assert all(not SIGN_WORDS.search(s.meaning) for s in situations)

    # 29 days with both topic_history=None and topic_history=(): 0 headline repeats within 7 days.
    for topic_history in (None, ()):
        headlines: list[str] = []
        issues: list[str] = []
        for offset in range(29):
            day = START + timedelta(days=offset)
            plan = planner.plan(
                chart,
                purpose=ReadingPurpose.DAILY_NOTE,
                editorial_seed=day.isoformat(),
                daily_variety=_variety(1, day, topic_history=topic_history),
            )
            candidate = renderer.render(plan)
            assert evaluate_candidate(plan, candidate).accepted is True
            assert candidate.semantic_blueprint is not None
            issues.append(candidate.semantic_blueprint.mechanism_key.removeprefix("psychology:"))
            headlines.append(candidate.hook)
        assert len(set(issues)) >= 3
        assert _repeats_within(headlines, 7) == 0

    # M1 privacy check: no sign, birth date, house or birth time leaks into safe_payload.
    record, projection, _ = _records(varied_plan)
    baseline = renderer.render(varied_plan)
    request = compile_daily_rewrite_request(
        record, projection, baseline, model_version="offline", prompt_version="test"
    )
    safe = PrivacyMinimiser().minimise(RewriteSurface.DAILY_HOME, request.safe_payload)
    assert not SIGN_WORDS.search(json.dumps(safe, ensure_ascii=False))
    assert hasattr(daily_personalization, "NO_PERSONAL_MEANING")


def test_approx_time_uses_occurrence_without_breaking_frozen_selection() -> None:
    planner, renderer = ReadingPlanner(), DeterministicVietnameseRenderer()
    chart = _approx_chart()

    # StaleDailySelection is still raised if the persisted selection mismatches the plan.
    plan = planner.plan(
        chart,
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
        daily_variety=_variety(2, START, topic_history=()),
    )
    assert plan.daily_selection is not None
    bad_selection = plan.daily_selection.model_copy(update={"rule_key": "stale-nonexistent-rule"})
    with pytest.raises(StaleDailySelection):
        renderer.render(plan.model_copy(update={"daily_selection": bad_selection}))

    # Over 29 days with topic_history=(), consecutive appearances of an issue advance headline &
    # takeaway cleanly, with 0 headline repeats within 7 days.
    by_issue_hooks: dict[str, list[str]] = {}
    headlines: list[str] = []
    for offset in range(29):
        day = START + timedelta(days=offset)
        p = planner.plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=day.isoformat(),
            daily_variety=_variety(2, day, topic_history=()),
        )
        candidate = renderer.render(p)
        assert evaluate_candidate(p, candidate).accepted is True
        assert candidate.semantic_blueprint is not None
        issue = candidate.semantic_blueprint.mechanism_key.removeprefix("psychology:")
        by_issue_hooks.setdefault(issue, []).append(candidate.hook)
        headlines.append(candidate.hook)

    assert _repeats_within(headlines, 7) == 0
    for issue, hooks in by_issue_hooks.items():
        if len(hooks) >= 2:
            assert all(hooks[i] != hooks[i - 1] for i in range(1, len(hooks))), issue

    # Over 60 days, static approx_time pool keeps an exact round-robin period without block breaks.
    topics: list[str] = []
    for offset in range(60):
        day = START + timedelta(days=offset)
        p = planner.plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=day.isoformat(),
            daily_variety=_variety(2, day, topic_history=()),
        )
        pool = _situation_pool(p, eligible_daily_situations(p))
        chosen = _pick(p, pool)
        assert chosen is not None
        topics.append(chosen.issue_key)
    order = rotation_order(
        daily_variety_seed(KEY, UUID(int=2), DAILY_PSYCHOLOGY_MATRIX_VERSION),
        [s.issue_key for s in pool],
    )
    phase = daily_psychology._issue_phase(
        daily_variety_seed(KEY, UUID(int=2), DAILY_PSYCHOLOGY_MATRIX_VERSION), len(order)
    )
    expected = [
        order[(day_index(START + timedelta(days=d)) + phase) % len(order)] for d in range(60)
    ]
    assert topics == expected


def test_schedule_block_days_is_24_and_static_date_only_has_no_block_breaks() -> None:
    assert SCHEDULE_BLOCK_DAYS == 24
    assert daily_topics.SCHEDULE_BLOCK_DAYS == 24

    planner = ReadingPlanner()
    chart = DateOnlySunResult(
        status="certain",
        sign=ZodiacSign.GEMINI,
        candidates=(ZodiacSign.GEMINI,),
        provenance=EngineProvenance(version="test", profile="test"),
    )
    topics: list[str] = []
    for offset in range(60):
        day = START + timedelta(days=offset)
        p = planner.plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=day.isoformat(),
            daily_variety=_variety(3, day, topic_history=()),
        )
        pool = _situation_pool(p, eligible_daily_situations(p))
        chosen = _pick(p, pool)
        assert chosen is not None
        topics.append(chosen.issue_key)
    size = len(set(topics))
    assert size >= 2
    assert all(topics[i] == topics[i - size] for i in range(size, len(topics)))
