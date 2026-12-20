"""#701 AC5, the two Sun-sign angle sentences Codex rejected on 09.12.2026 are reworded.

The census of 18.12.2026 leaves 5 of 37 approximate readers under five stories in 14 days. Two of
them (an Aries Sun with Mercury in Aries, and a Scorpio Sun with Venus, Mars and Mercury in
Scorpio) have the Sun in their plan, and the only angle their sign could still open is a sentence
that is not servable: ``situation.sun.aries.comparison-loop`` and
``situation.sun.scorpio.defend-old-choice``. Codex rejected the old wording on 09.12 as too vague
("về nhất", "giữ chặt điều mình đã quyết"). The sentences are reworded in plain, concrete speech.
They stay pending, so today nothing changes for a reader. Once Codex approves them, those two
readers reach five. This file pins both halves: pending changes nothing, approved opens the angle.
The other three readers (no Sun in the plan) are not helped by copy; see the issue.
"""

import json
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import REGISTRY_PATH, copy_digest, parse_registry
from app.domains.readings.daily_personalization import eligible_daily_situations
from app.domains.readings.daily_psychology import _situation_pool
from app.domains.readings.models import ReadingPlan
from tests.readings.test_approximate_sun_angles import _approximate, _plan
from tests.readings.test_daily_rotation import _snapshots

# Digests of the wording Codex rejected on 09.12.2026 (copy-judge log). Resending one is a loop.
REJECTED_0912 = {
    "situation.sun.aries.comparison-loop": (
        "7ac99c4831b58ed36140b343b95e10c00cb2bc2b785ae2ed7ca0b63653e4885b"
    ),
    "situation.sun.scorpio.defend-old-choice": (
        "751f3eef2b009c4014e6517c3c795698f27ee8da0fd08a0b7c5a997ff81d3b7f"
    ),
}
# Synthetic readers: the signs of the four time-stable placements of the two census cases.
ARIES_READER = {"sun": "aries", "venus": "gemini", "mars": "gemini", "mercury": "aries"}
SCORPIO_READER = {"sun": "scorpio", "venus": "scorpio", "mars": "scorpio", "mercury": "scorpio"}
EXTRA = {
    "aries": ("situation.sun.aries.comparison-loop", "comparison-loop"),
    "scorpio": ("situation.sun.scorpio.defend-old-choice", "defend-old-choice"),
}


def _reader_plan(signs: dict[str, str]) -> ReadingPlan:
    """A topic-schedule approximate plan whose Sun, Venus, Mars and Mercury sit in ``signs``."""

    plan = _plan(_approximate(_snapshots(8)[3]).result)
    renamed: dict[str, str] = {}
    factors = []
    for factor in plan.factors:
        body = factor.subjects[0]
        new_id = f"natal:{body}:sign:{signs[body]}"
        renamed[factor.id] = new_id
        factors.append(factor.model_copy(update={"id": new_id, "evidence_refs": (new_id,)}))
    assert {f.subjects[0] for f in factors} == set(signs)
    return plan.model_copy(
        update={
            "factors": tuple(factors),
            "hero_factor_refs": tuple(renamed.get(ref, ref) for ref in plan.hero_factor_refs),
        }
    )


def _pool(plan: ReadingPlan) -> set[str]:
    return {s.issue_key for s in _situation_pool(plan, eligible_daily_situations(plan))}


def _approve(monkeypatch: pytest.MonkeyPatch, *ids: str) -> None:
    raw: dict[str, Any] = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    entries = []
    for item in raw["entries"]:
        if item["id"] in ids:
            item = item | {
                "status": "approved",
                "approver": "codex",
                "date": "2026-12-20",
                "digest": copy_digest(item["text"]),
            }
        entries.append(item)
    registry = parse_registry({"version": raw["version"], "entries": entries})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


@pytest.mark.parametrize("entry_id", sorted(REJECTED_0912))
def test_a_rejected_sentence_is_never_sent_again_unchanged(entry_id: str) -> None:
    raw = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    entry = next(item for item in raw["entries"] if item["id"] == entry_id)
    assert copy_digest(entry["text"]) != REJECTED_0912[entry_id]
    assert entry["category"] == "reading"


@pytest.mark.parametrize(("signs", "sign"), [(ARIES_READER, "aries"), (SCORPIO_READER, "scorpio")])
def test_pending_sentences_change_nothing_for_the_reader(
    signs: dict[str, str], sign: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    entry_id, issue = EXTRA[sign]
    raw = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    entry = next(item for item in raw["entries"] if item["id"] == entry_id)
    if entry["status"] == "approved":
        pytest.skip("approved by Codex; the approved-state test below covers the reader")
    pool = _pool(_reader_plan(signs))
    assert issue not in pool
    assert len(pool) == 4


@pytest.mark.parametrize(("signs", "sign"), [(ARIES_READER, "aries"), (SCORPIO_READER, "scorpio")])
def test_approved_sentence_lifts_the_reader_from_four_to_five_stories(
    signs: dict[str, str], sign: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    entry_id, issue = EXTRA[sign]
    _approve(monkeypatch, entry_id)
    plan = _reader_plan(signs)
    pool = _pool(plan)
    assert issue in pool
    assert len(pool) >= 5
    rules = [s.rule_key for s in eligible_daily_situations(plan)]
    assert f"extra-sun-{sign}-{issue}" in rules
    # No factor, fact or sky contact is added: the plan keeps its four placements.
    assert len(plan.factors) == 4
