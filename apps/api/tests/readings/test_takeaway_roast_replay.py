"""A Daily card keeps the Roast sentence of its takeaway (#1299 review, round 4).

The Roast voice is read at display time. A takeaway from the copy registry has a Roast sentence
in the registry too; if the card did not store it, approving, revising or withdrawing that
sentence later would change the explanation of a card the reader already opened. The card stores
the sentence next to its direct text, as it does for Lá's extra line (#657).
"""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import timedelta
from uuid import UUID

import pytest
from pydantic import ValidationError

from app.domains.content import copy_approval
from app.domains.content.copy_approval import approved_copy, copy_digest, parse_registry
from app.domains.readings.application import _takeaway_issue
from app.domains.readings.daily_psychology import DAILY_ISSUES, apply_daily_psychology
from app.domains.readings.knowledge import full_frame
from app.domains.readings.models import (
    ReadingCandidate,
    ReadingContentProjection,
    ReadingPurpose,
)
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from app.domains.readings.takeaway_variants import (
    ROAST_TAKEAWAY_PREFIX,
    TAKEAWAY_COUNT,
    TAKEAWAY_PREFIX,
    roast_takeaway_id,
    takeaway_id,
)
from app.domains.readings.voice import (
    ROAST_ISSUES,
    ReadingVoice,
    apply_content_voice,
)
from tests.readings.test_candidate_compat import LegacyReadingCandidate
from tests.readings.test_daily_rotation import START, _date_only_plan, _variety
from tests.readings.test_voice import _content, _sections_for

ISSUE = "missing-context"
NUMBER = 2
ARENA = None  # the non-gentle reading of the issue


def _registry(
    monkeypatch: pytest.MonkeyPatch,
    *,
    direct: str = "approved",
    roast: str = "approved",
    edit_roast: Callable[[str], str] = lambda text: text,
    edit_direct: Callable[[str], str] = lambda text: text,
) -> None:
    """The checked-in registry with both takeaway families forced to a status, in memory only."""

    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        family = (
            direct
            if entry["id"].startswith(TAKEAWAY_PREFIX)
            else roast
            if entry["id"].startswith(ROAST_TAKEAWAY_PREFIX)
            else None
        )
        if family is None:
            continue
        if entry["id"].startswith(ROAST_TAKEAWAY_PREFIX):
            entry["text"] = edit_roast(entry["text"])
        else:
            entry["text"] = edit_direct(entry["text"])
        if family == "approved":
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
        else:
            entry["status"] = "pending"
            for field in ("approver", "date", "digest"):
                entry.pop(field, None)
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def _frames(days: int = 60) -> list[tuple[str, str | None]]:
    """(issue key, stored Roast sentence) of the frame served on each of ``days`` days.

    The direct sentence is stored with the Roast one, and with nothing else."""

    found: list[tuple[str, str | None]] = []
    for owner in (UUID(int=1), UUID(int=2)):
        for offset in range(days):
            plan = _date_only_plan(_variety(owner, START + timedelta(days=offset)))
            frame = apply_daily_psychology(plan, full_frame(plan))
            assert (frame.takeaway_roast is None) == (frame.takeaway_direct is None)
            found.append((frame.mechanism_key.removeprefix("psychology:"), frame.takeaway_roast))
    return found


def test_a_registry_takeaway_carries_its_approved_roast_sentence(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _registry(monkeypatch)
    frames = _frames()
    stored = [(key, roast) for key, roast in frames if roast is not None]
    assert stored and len(stored) < len(frames)  # some days take the code takeaway: nothing stored
    for key, roast in stored:
        assert roast  # approved, so a real sentence
        approved = {
            approved_copy(roast_takeaway_id(key, number)) for number in range(2, TAKEAWAY_COUNT + 1)
        }
        assert roast in approved


def test_a_roast_sentence_not_approved_yet_is_stored_as_the_jab(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _registry(monkeypatch, roast="pending")
    stored = [roast for _, roast in _frames() if roast is not None]
    assert stored and set(stored) == {""}


def test_only_registry_takeaways_store_anything(monkeypatch: pytest.MonkeyPatch) -> None:
    _registry(monkeypatch, direct="pending", roast="pending")
    assert {roast for _, roast in _frames()} == {None}


def _opened_card(roast: str | None, *, store_direct: bool = True) -> ReadingContentProjection:
    """A Daily card opened with takeaway number 2 of the issue, as stored.

    A card with a stored Roast sentence stores the direct sentence beside it."""

    issue = next(item for item in DAILY_ISSUES if item.key == ISSUE)
    sections = _sections_for(ISSUE, arena=ARENA)
    direct = approved_copy(takeaway_id(ISSUE, NUMBER))
    assert direct is not None
    thesis = sections.thesis.removesuffix(issue.takeaway) + direct
    content = _content(
        type(sections)(sections.hook, thesis, sections.manifestation, sections.micro_action),
        purpose=ReadingPurpose.DAILY_NOTE,
    )
    stored = {
        "takeaway_roast": roast,
        "takeaway_direct": direct if store_direct else None,
        "takeaway_issue": ISSUE if store_direct else None,
    }
    return content.model_copy(update={"sections": content.sections.model_copy(update=stored)})


def _roast_thesis(content: ReadingContentProjection) -> str:
    return apply_content_voice(content, ReadingVoice.ROAST).sections.thesis


@pytest.mark.parametrize("change", ["approve", "revise", "withdraw"])
def test_an_opened_card_keeps_its_roast_sentence_when_the_registry_changes(
    monkeypatch: pytest.MonkeyPatch, change: str
) -> None:
    """Replay across the three transitions of the Roast sentence of the card's takeaway."""

    _registry(monkeypatch)
    sentence = approved_copy(roast_takeaway_id(ISSUE, NUMBER))
    assert sentence
    card = _opened_card(sentence)
    before = _roast_thesis(card)
    assert before.startswith(sentence)

    if change == "approve":
        _registry(monkeypatch, roast="pending")  # it was pending when the card opened ...
        stored_while_pending = _opened_card("")
        pending_view = _roast_thesis(stored_while_pending)
        assert not pending_view.startswith(sentence)
        _registry(monkeypatch)  # ... and is approved afterwards
        assert _roast_thesis(stored_while_pending) == pending_view
    elif change == "revise":
        _registry(monkeypatch, edit_roast=lambda text: f"{text} Chỉnh lại.")
        assert approved_copy(roast_takeaway_id(ISSUE, NUMBER)) != sentence
        assert _roast_thesis(card) == before
    else:
        _registry(monkeypatch, roast="pending")
        assert approved_copy(roast_takeaway_id(ISSUE, NUMBER)) is None
        assert _roast_thesis(card) == before


@pytest.mark.parametrize("change", ["revise", "withdraw", "revise-both", "withdraw-both"])
def test_an_opened_card_keeps_its_roast_when_the_direct_entry_changes(
    monkeypatch: pytest.MonkeyPatch, change: str
) -> None:
    """Codex r5: the stored Roast sentence replays whatever happens to the direct registry entry.

    The card's thesis ends with the direct sentence it was opened with; once the registry no
    longer lists that text, the Roast voice must still find it (the card stores it) instead of
    falling back to the direct wording."""

    _registry(monkeypatch)
    sentence = approved_copy(roast_takeaway_id(ISSUE, NUMBER))
    assert sentence
    card = _opened_card(sentence)
    before = _roast_thesis(card)
    assert before.startswith(sentence)

    if change == "revise":
        _registry(monkeypatch, edit_direct=lambda text: f"{text} Chỉnh lại.")
    elif change == "withdraw":
        _registry(monkeypatch, direct="pending")
    elif change == "revise-both":
        _registry(
            monkeypatch,
            edit_direct=lambda text: f"{text} Chỉnh lại.",
            edit_roast=lambda text: f"{text} Chỉnh lại.",
        )
    else:
        _registry(monkeypatch, direct="pending", roast="pending")
    assert approved_copy(takeaway_id(ISSUE, NUMBER)) != card.sections.takeaway_direct
    assert _roast_thesis(card) == before


def test_a_stored_jab_survives_a_direct_entry_change_too(monkeypatch: pytest.MonkeyPatch) -> None:
    """A card opened while its Roast sentence was pending (stored "") keeps saying the jab."""

    _registry(monkeypatch, roast="pending")
    card = _opened_card("")
    before = _roast_thesis(card)
    _registry(monkeypatch, direct="pending", roast="approved")
    assert _roast_thesis(card) == before


BUNDLE_ISSUE = "comparison-loop"  # not the first issue of the catalog: a wrong match shows


def _bundle_card(roast: str | None) -> ReadingContentProjection:
    """A bundle Daily card (headline and action are bundle copy, which Roast has no mapping for)
    of a later issue, opened with takeaway number 2 and storing it with its issue (r6)."""

    issue = next(item for item in DAILY_ISSUES if item.key == BUNDLE_ISSUE)
    base = _sections_for(BUNDLE_ISSUE, arena=ARENA)
    direct = approved_copy(takeaway_id(BUNDLE_ISSUE, NUMBER))
    headline = approved_copy("daily.bundle.comparison-loop.02.headline")
    action = approved_copy("daily.bundle.comparison-loop.02.action")
    assert direct and headline and action
    sections = type(base)(
        headline,
        base.thesis.removesuffix(issue.takeaway) + direct,
        base.manifestation,
        action,
    )
    content = _content(sections, purpose=ReadingPurpose.DAILY_NOTE)
    stored = {
        "takeaway_roast": roast,
        "takeaway_direct": direct,
        "takeaway_issue": BUNDLE_ISSUE,
    }
    return content.model_copy(update={"sections": content.sections.model_copy(update=stored)})


@pytest.mark.parametrize("roast_status", ["pending", "approved"])
def test_a_stored_sentence_is_only_read_for_its_own_issue(
    monkeypatch: pytest.MonkeyPatch, roast_status: str
) -> None:
    """Codex r6: a bundle card of a later issue, whose headline and action Roast cannot map, finds
    its issue by the stored sentence. It must not be matched against every issue, which made
    missing-context (the first issue) win and said its jab for any card."""

    _registry(monkeypatch, roast=roast_status)
    stored_roast = approved_copy(roast_takeaway_id(BUNDLE_ISSUE, NUMBER)) or ""
    thesis = _roast_thesis(_bundle_card(stored_roast))
    other_jabs = [voice.jab for key, voice in ROAST_ISSUES.items() if key != BUNDLE_ISSUE] + [
        voice.gentle_jab for key, voice in ROAST_ISSUES.items() if key != BUNDLE_ISSUE
    ]
    assert not any(thesis.startswith(jab) for jab in other_jabs)
    expected = stored_roast or ROAST_ISSUES[BUNDLE_ISSUE].jab
    assert thesis.startswith(expected)


def test_a_stored_sentence_without_its_issue_is_not_used(monkeypatch: pytest.MonkeyPatch) -> None:
    """Fail closed: the sentence alone (no issue stored with it) never picks an issue."""

    _registry(monkeypatch)
    card = _bundle_card("")
    sections = card.sections.model_copy(update={"takeaway_issue": None})
    stripped = card.model_copy(update={"sections": sections})
    first_jab = ROAST_ISSUES[DAILY_ISSUES[0].key].jab
    assert not _roast_thesis(stripped).startswith(first_jab)


def test_a_card_that_stored_nothing_still_reads_the_registry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Cards made before the field existed (none stored a registry takeaway) open as before."""

    _registry(monkeypatch)
    sentence = approved_copy(roast_takeaway_id(ISSUE, NUMBER))
    assert sentence and _roast_thesis(_opened_card(None)).startswith(sentence)


def _render_candidates(days: int = 60) -> list[ReadingCandidate]:
    return [
        DeterministicVietnameseRenderer().render(
            _date_only_plan(_variety(UUID(int=1), START + timedelta(days=offset)))
        )
        for offset in range(days)
    ]


def test_the_candidate_stores_the_sentence_and_only_then_is_v4(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A card with a stored Roast sentence is v4; every other deterministic card stays v1, so a
    pre-change reader still opens it (rollback floor: luna-rewrite-release-runbook.md)."""

    _registry(monkeypatch)
    candidates = _render_candidates()
    pinned = [c for c in candidates if c.takeaway_roast is not None]
    plain = [c for c in candidates if c.takeaway_roast is None]
    assert pinned and plain
    for candidate in plain:
        assert candidate.schema_version == "reading-candidate/v1"
        assert "takeaway_roast" not in candidate.model_dump(mode="json")
        assert "takeaway_direct" not in candidate.model_dump(mode="json")
        LegacyReadingCandidate.model_validate(candidate.model_dump(mode="json"))
    for candidate in pinned:
        assert candidate.schema_version == "reading-candidate/v4"
        stored = candidate.model_dump(mode="json")
        assert stored["takeaway_roast"] == candidate.takeaway_roast
        assert stored["takeaway_direct"] == candidate.takeaway_direct
        assert candidate.takeaway_direct and candidate.thesis.endswith(candidate.takeaway_direct)
        # the issue the stored sentence belongs to is the one of the stored blueprint
        assert candidate.semantic_blueprint is not None
        issue = _takeaway_issue(candidate)
        assert issue in {item.key for item in DAILY_ISSUES}
        assert candidate.semantic_blueprint.mechanism_key == f"psychology:{issue}"
        assert ReadingCandidate.model_validate(stored) == candidate
        with pytest.raises(ValidationError):  # the documented rollback floor
            LegacyReadingCandidate.model_validate(stored)


def test_nothing_is_stored_while_no_takeaway_is_approved(monkeypatch: pytest.MonkeyPatch) -> None:
    """Approving nothing writes no v4 card: the rollback floor does not move before an approval."""

    _registry(monkeypatch, direct="pending", roast="pending")
    assert {c.schema_version for c in _render_candidates()} == {"reading-candidate/v1"}
