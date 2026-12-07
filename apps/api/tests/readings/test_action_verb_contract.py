"""#1078: Daily actions that open with "Đọc" / "Gửi" were rejected at runtime.

The authoring gate (content_rewrite) accepts these verbs; the runtime check had no
read/send verb, so the meaning gate rejected such actions. Only these two verbs are
added, accented and as the first word. The lines below are synthetic, not catalog copy.
Known baseline false positives of the legacy substring list (e.g. "an " inside
"bản thân", "roi " inside "rồi") are pre-existing and out of scope here.
"""

from __future__ import annotations

import unicodedata
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from app.domains.grammar.gate import sentence_failures
from app.domains.grammar.models import Frame
from app.domains.readings.gates import evaluate_candidate, has_observable_action
from app.domains.readings.models import (
    GateFailureCode,
    GateName,
    ReadingCandidate,
    ReadingPlan,
)

# Each fails the legacy list alone (baseline FAIL) and must pass now.
READ_SEND_ACTIONS = (
    "Đọc kỹ đề bài một lượt.",
    "Đọc trang đầu của tài liệu trước giờ họp.",
    "Gửi tệp đó vào nhóm lớp.",
)

# Each fails the legacy list too (baseline FAIL) and must keep failing.
NEGATIVE_CONTROLS = (
    "Ngửi mùi cà phê buổi sáng.",
    "Độc lập trong suy nghĩ.",
    "Gửi niềm tin vào vũ trụ.",
    "Gửi gắm mong ước vào ngày mới.",
    "Gửi năng lượng tích cực đến mọi người.",
    "Gửi tín hiệu cầu may.",
    "Cứ để mọi chuyện tự nhiên.",
    "Sống chậm lại một chút.",
)

# The checked-in Daily advice frame; only its "advice" part matters here.
_FRAMES = Path(__file__).resolve().parents[2] / "app/domains/readings/grammar/frames"
_ADVICE = Frame.model_validate_json((_FRAMES / "daily.missing-context.advice.json").read_text())


@pytest.mark.parametrize("text", READ_SEND_ACTIONS)
def test_read_send_actions_are_observable(text: str) -> None:
    assert has_observable_action(text)
    assert has_observable_action(unicodedata.normalize("NFD", text))
    assert "action_not_observable" not in sentence_failures(_ADVICE, text)


@pytest.mark.parametrize("text", NEGATIVE_CONTROLS)
def test_vague_abstract_or_lookalike_lines_still_fail(text: str) -> None:
    assert not has_observable_action(text)
    assert "action_not_observable" in sentence_failures(_ADVICE, text)


def _daily_plan_and_candidate() -> tuple[ReadingPlan, ReadingCandidate]:
    from app.domains.astro.engine import NatalChartEngine
    from app.domains.astro.models import CalculationConfig, ChartInput
    from app.domains.readings.models import ReadingPurpose
    from app.domains.readings.planner import ReadingPlanner
    from app.domains.readings.renderers import DeterministicVietnameseRenderer

    engine = NatalChartEngine()
    chart = engine.calculate_chart(
        ChartInput(
            utc_datetime=datetime(1985, 1, 3, 0, 10, tzinfo=UTC), latitude=10.8, longitude=106.6
        ),
        CalculationConfig.western_recommended(),
    )
    day = datetime(2026, 10, 1, 5, tzinfo=UTC) + timedelta(days=7)
    plan = ReadingPlanner().plan(
        chart,
        purpose=ReadingPurpose.DAILY_NOTE,
        transits=engine.calculate_transit_to_natal(chart, day),
        editorial_seed=day.date().isoformat(),
    )
    return plan, DeterministicVietnameseRenderer().render(plan)


def _meaning_codes(
    plan: ReadingPlan, candidate: ReadingCandidate, action: str
) -> tuple[GateFailureCode, ...]:
    evaluation = evaluate_candidate(plan, candidate.model_copy(update={"micro_action": action}))
    report = next(r for r in evaluation.reports if r.gate is GateName.MEANING)
    return report.failure_codes


def test_the_runtime_meaning_gate_uses_the_same_read_send_contract() -> None:
    plan, candidate = _daily_plan_and_candidate()
    mismatch = GateFailureCode.MEANING_ACTION_MISMATCH
    for action in READ_SEND_ACTIONS:
        assert mismatch not in _meaning_codes(plan, candidate, action)
    for action in NEGATIVE_CONTROLS:
        assert mismatch in _meaning_codes(plan, candidate, action)
