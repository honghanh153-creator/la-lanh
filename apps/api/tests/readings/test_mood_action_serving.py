"""#701 AC4: approved mood actions reach the Daily reading; a pending one does not.

Goes through ``ReadingApplicationService.project`` (what the Daily API calls) with the checked-in
copy registry. Synthetic data only.
"""

from __future__ import annotations

from dataclasses import replace
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.content import copy_approval
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.models import ReadingContentProjection, ReadingPurpose
from tests.readings.test_application import NOW, MemoryReadingRepository, _date_only_snapshot

GUEST = UUID("20000000-0000-4000-8000-000000000701")
PROFILE = UUID("30000000-0000-4000-8000-000000000701")


async def _daily_card(issue_key: str) -> ReadingContentProjection:
    """The Daily reading of a card whose stored revision is about ``issue_key``."""

    repository = MemoryReadingRepository()
    service = ReadingApplicationService(repository, NatalChartEngine())
    snapshot = _date_only_snapshot(GUEST, PROFILE)

    async def project() -> ReadingContentProjection:
        result = await service.project(
            guest_id=GUEST,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=NOW,
        )
        return result.active

    first = await project()
    key = (GUEST, PROFILE, first.revision_id)
    revision = repository.revisions[key]
    candidate = revision.evaluation.publishable_candidate
    assert candidate is not None and candidate.semantic_blueprint is not None
    blueprint = candidate.semantic_blueprint.model_copy(
        update={"mechanism_key": f"psychology:{issue_key}"}
    )
    changed = candidate.model_copy(update={"semantic_blueprint": blueprint})
    evaluation = revision.evaluation.model_copy(update={"publishable_candidate": changed})
    repository.revisions[key] = revision.model_copy(update={"evaluation": evaluation})
    card = await project()
    assert card.revision_id == first.revision_id
    return card


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("kind", "issue_key"),
    [
        ("slow", "comparison-loop"),
        ("slow", "repair-reply"),
        ("clear", "decision-fatigue"),
        ("clear", "group-pressure"),
    ],
)
async def test_newly_approved_mood_action_is_on_the_daily_card(kind: str, issue_key: str) -> None:
    card = await _daily_card(issue_key)
    offered = card.slow_action if kind == "slow" else card.clear_action

    assert offered is not None and offered.weight == kind
    assert offered.action == copy_approval.approved_copy(f"lighter.{kind}.{issue_key}.01")


@pytest.mark.asyncio
async def test_pending_mood_action_leaves_the_normal_action(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Negative control. The entry is forced to pending so this stays true after its approval."""

    entry_id = "lighter.clear.defend-old-choice.01"
    registry = dict(copy_approval.load_registry())
    registry[entry_id] = replace(
        registry[entry_id], status="pending", approver=None, date=None, digest=None
    )
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)

    card = await _daily_card("defend-old-choice")

    assert card.clear_action is None
    assert card.sections.micro_action
    assert card.slow_action is not None  # the same card does offer its approved "slow" action
