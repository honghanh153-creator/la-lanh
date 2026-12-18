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


# ---------------------------------------------------------------- "Đổi … thành …" (#1078, #1091)
# The authoring gate accepts an action that opens with "đổi"; the runtime check did not, so the
# approved `daily.action.comparison-loop.15` was rejected once comparison-loop served its authored
# rotation (census 07.12: 441 served actions, this one the only author-pass/runtime-fail line).
# Only "Đổi" is added, accented, as the first word, in the concrete form "Đổi X thành Y"; "dừng"
# and "bỏ" stay out (no served action uses them). Synthetic lines; each fails the legacy list.

CHANGE_ACTIONS = (
    "Đổi lời trách thành một câu hỏi.",
    "Đổi danh sách việc thành ba việc nhỏ.",
)

CHANGE_NEGATIVE_CONTROLS = (
    "Đổi năng lượng của ngày hôm nay thành niềm vui.",  # abstract
    "Đổi tín hiệu xấu thành tốt.",  # abstract
    "Đổi câu so sánh của bạn.",  # no "thành"
    "Đổi thành công.",  # nothing changed into anything
    "Hôm nay đổi câu so sánh thành câu hỏi.",  # not the first word
    "Đổimới thành công.",  # not the word "đổi"
    "Đỗi khi gió thành mưa.",  # lookalike
    "Đôi khi gió thành mưa.",  # lookalike
    "Đối diện gió thành mưa.",  # lookalike
)


@pytest.mark.parametrize("text", CHANGE_ACTIONS)
def test_concrete_change_actions_are_observable(text: str) -> None:
    assert has_observable_action(text)
    assert has_observable_action(unicodedata.normalize("NFD", text))
    assert has_observable_action(text.upper())
    assert "action_not_observable" not in sentence_failures(_ADVICE, text)


@pytest.mark.parametrize("text", CHANGE_NEGATIVE_CONTROLS)
def test_abstract_unformed_or_lookalike_change_lines_still_fail(text: str) -> None:
    assert not has_observable_action(text)
    assert "action_not_observable" in sentence_failures(_ADVICE, text)


def test_the_runtime_meaning_gate_uses_the_same_change_contract() -> None:
    plan, candidate = _daily_plan_and_candidate()
    mismatch = GateFailureCode.MEANING_ACTION_MISMATCH
    for action in CHANGE_ACTIONS:
        assert mismatch not in _meaning_codes(plan, candidate, action)
    for action in CHANGE_NEGATIVE_CONTROLS:
        assert mismatch in _meaning_codes(plan, candidate, action)


def _served_actions() -> list[tuple[str, str, str]]:
    from app.domains.content.copy_approval import approved_bundles
    from app.domains.readings.daily_psychology import DAILY_ISSUES

    served: list[tuple[str, str, str]] = []
    for issue in DAILY_ISSUES:
        for field, texts in (
            ("advice", issue.advice),
            ("relationship_advice", issue.relationship_advice),
            ("bundle", tuple(bundle[2] for bundle in approved_bundles(issue.key))),
        ):
            served.extend((issue.key, field, text) for text in dict.fromkeys(texts))
    return served


def test_every_served_action_passes_the_authoring_and_the_runtime_contract() -> None:
    """Durable guard: rebuilt from what the runtime can serve (every situation's general and
    relationship actions and its approved bundle actions), never from a hand-written list."""

    from app.domains.content_rewrite.gates import _ACTION_VERBS
    from app.domains.content_rewrite.gates import _fold as author_fold

    served = _served_actions()
    assert len(served) >= 400  # 441 on 07.12; a shrinking census would hide failures
    author_only = [
        row
        for row in served
        if any(author_fold(row[2]).startswith(author_fold(v)) for v in _ACTION_VERBS)
        and not has_observable_action(row[2])
    ]
    runtime_only = [
        row
        for row in served
        if has_observable_action(row[2])
        and not any(author_fold(row[2]).startswith(author_fold(v)) for v in _ACTION_VERBS)
    ]
    assert author_only == [] and runtime_only == []


async def test_the_service_serves_the_approved_change_action_on_its_generic_day() -> None:
    """Minimal actual caller: the production service, a synthetic full chart, the census test's
    start. Before the change contract this day was rejected (`meaning_action_mismatch`)."""

    from dataclasses import replace
    from uuid import UUID

    from tests.readings.test_application import MemoryReadingRepository
    from tests.readings.test_daily_rotation import START, _open, _service, _snapshots

    change = "Đổi câu so sánh thành câu hỏi: Mình học được gì từ người đó?"
    found = None
    # 2026-12-12 onwards. The action is one line of one situation, and a situation walks its lines
    # by calendar day with a per-person order (#1253), so which reader meets it, and when, depends
    # on the reader: try a few synthetic readers (same chart, different owner) in a fixed order.
    for owner_number in range(16):
        owner = UUID(f"30000000-0000-4000-8000-{900 + owner_number:012d}")
        snapshot = replace(_snapshots(24)[3], profile_id=owner)
        for offset in range(53, 53 + 150):
            day = START + timedelta(days=offset)
            repository = MemoryReadingRepository()
            projection = await _open(_service(repository, START), snapshot, day)
            revision = next(
                r
                for key, r in repository.revisions.items()
                if key[2] == projection.active.revision_id
            )
            served = revision.evaluation.publishable_candidate
            assert served is not None
            if served.micro_action == change:
                found = day
                break
        if found is not None:
            break
    assert found is not None
