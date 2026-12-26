"""With every bundle approved, a reader with a birth date alone never meets the same headline,
scene or action twice within 7 days (US-21 AC02/AC03, S2 measure 21.12.2026).

S2 judges said "ngày thứ tư đọc lại gần y như ngày đầu". A reader with a birth date alone meets
about three situations, so one situation comes back every third day. Headline, scene and action
already never repeat inside 7 days with the lines written in code
(``test_date_only_issue_rotation``); the only part that repeats is the explanation (#1299).
This file closes the other half of the question: once Codex approves the bundles, which take
their own calendar days, they must not bring a repeat back. It reads the live registry and
approves every bundle on a copy, in memory, the way ``tests/content/test_copy_state.py`` does;
the registry file is never written.

Synthetic data only; no personal data.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import CopyEntry, copy_digest, load_registry
from app.domains.readings.daily_rotation import BUNDLE_WINDOW_DAYS
from app.domains.readings.models import ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from tests.readings.test_date_only_issue_rotation import START, _source, _variety

SIGNS = ("virgo", "libra", "aries", "scorpio")
DAYS = BUNDLE_WINDOW_DAYS + 3  # every bundle ordinal gets its one calendar day


def _everything_approved() -> dict[str, CopyEntry]:
    registry = load_registry()
    return {
        key: replace(
            entry,
            status="approved",
            approver="codex",
            date="2026-12-21",
            digest=copy_digest(entry.text),
        )
        if key.startswith("daily.bundle.")
        else entry
        for key, entry in registry.items()
    }


@pytest.fixture
def all_bundles_approved(monkeypatch: pytest.MonkeyPatch) -> dict[str, CopyEntry]:
    approved = _everything_approved()
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: approved)
    return approved


def _days(sign: str) -> list[tuple[str, str, str]]:
    planner, renderer = ReadingPlanner(), DeterministicVietnameseRenderer()
    out = []
    for offset in range(DAYS):
        local_date = START + timedelta(days=offset)
        plan = planner.plan(
            _source(sign),
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=local_date.isoformat(),
            daily_variety=_variety(local_date),
        )
        card = renderer.render(plan)
        out.append((card.hook, card.manifestation, card.micro_action))
    return out


@pytest.mark.parametrize("sign", SIGNS)
def test_with_every_bundle_approved_no_headline_scene_or_action_repeats_in_seven_days(
    sign: str, all_bundles_approved: dict[str, CopyEntry]
) -> None:
    days = _days(sign)
    problems = []
    for i, today in enumerate(days):
        for back in range(max(0, i - 6), i):
            for part, (a, b) in zip(
                ("headline", "scene", "action"), zip(today, days[back], strict=True), strict=True
            ):
                if a == b:
                    problems.append(f"{sign}: day {i} repeats the {part} of day {back}")
    assert problems == []


@pytest.mark.parametrize("sign", SIGNS)
def test_the_forced_approval_really_serves_bundles(
    sign: str, all_bundles_approved: dict[str, CopyEntry]
) -> None:
    # Without this the test above could pass with no bundle served at all.
    bundle_texts = {
        entry.text for key, entry in all_bundles_approved.items() if key.startswith("daily.bundle.")
    }
    served = [hook for hook, _, _ in _days(sign) if hook in bundle_texts]
    assert len(served) >= 5, f"{sign}: only {len(served)} bundle headlines in {DAYS} days"
