"""Chip "Đang đi học" draft in the copy registry as pending (#1122, parent #706).

The 7 entries of ``docs/content/2026-12-12-situation-chip-study-draft.json`` (1 label, 2 stories of
3 parts) are in ``copy_registry.json`` and the two actions have a picture-group tag. The real
registry holds them pending or, after Codex's copy review, approved with a full record (#1183); a
pending line is never served, which is tested on a registry copy forced to pending. The chip has no
"Đang đi học" option in code while its flag is off.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest

from app.domains.content.copy_approval import (
    BUNDLE_PARTS,
    approved_bundle_ordinals,
    approved_copy,
    bundle_problems,
    copy_digest,
    load_registry,
    registry_problems,
)
from app.domains.readings import action_tags
from app.domains.readings.lighter_action import ACTION_SHAPES
from tests.content.copy_state import (
    real_state_problems,
    registry_with_approved,
    registry_with_pending,
    registry_with_status_flipped,
    use_registry,
)
from tests.readings.test_daily_bundles import _notes
from tests.readings.test_daily_rotation import OWNER_A, OWNER_B

ROOT = Path(__file__).resolve().parents[4]
DRAFT: dict[str, Any] = json.loads(
    (ROOT / "docs/content/2026-12-12-situation-chip-study-draft.json").read_text(encoding="utf-8")
)
LABEL: dict[str, Any] = DRAFT["label"]
BUNDLES: list[dict[str, Any]] = DRAFT["bundles"]
IDS = [LABEL["id"], *(bundle[part]["id"] for bundle in BUNDLES for part in BUNDLE_PARTS)]
BUNDLE_TEXTS = {bundle[part]["text"] for bundle in BUNDLES for part in BUNDLE_PARTS}
SCAN_DAYS = 400
SITUATIONS_TS = ROOT / "apps/web/src/features/home/situation/situations.ts"


def _served_hits() -> int:
    return sum(
        1
        for owner in (OWNER_A, OWNER_B)
        for note in _notes(owner, days=SCAN_DAYS)
        if any(text in note for text in BUNDLE_TEXTS)
    )


def test_seven_entries_are_the_draft_text_and_honestly_pending_or_approved() -> None:
    registry = load_registry()
    assert len(IDS) == 7 and len(set(IDS)) == 7
    items = [LABEL, *(bundle[part] for bundle in BUNDLES for part in BUNDLE_PARTS)]
    for item in items:
        entry = registry[item["id"]]
        assert entry.text == item["text"], item["id"]
        assert copy_digest(entry.text) == item["digest"], item["id"]
        assert entry.category == "reading", item["id"]
    # Pending (no record) or approved with approver, date and the digest of this exact text.
    assert real_state_problems(IDS) == []


def test_registry_stays_valid_with_the_draft_in_it() -> None:
    registry = load_registry()
    assert registry_problems(registry) == []
    assert bundle_problems(registry) == []


def test_each_action_has_a_picture_group_with_its_digest() -> None:
    tags = action_tags.normal_tags()
    for bundle in BUNDLES:
        digest, shape = tags[bundle["action"]["id"]]
        assert digest == bundle["action"]["digest"] == copy_digest(bundle["action"]["text"])
        assert shape == bundle["action"]["shape"] and shape in ACTION_SHAPES


def test_pending_lines_are_not_served_and_never_a_whole_approved_bundle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The 7 ids forced to pending in a copy: nothing is served, whatever the real registry says."""

    use_registry(monkeypatch, registry_with_pending(IDS))
    for item_id in IDS:
        assert approved_copy(item_id) is None, item_id
    for bundle in BUNDLES:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        assert ordinal not in approved_bundle_ordinals(bundle["issue"]), bundle["id"]
        texts = tuple(bundle[part]["text"] for part in BUNDLE_PARTS)
        assert texts not in approved_bundle_ordinals(bundle["issue"]).values()


def test_chip_option_is_not_offered_while_unapproved_and_flag_off(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """With the label pending nothing serves it; the chip code has neither the option nor its id."""

    use_registry(monkeypatch, registry_with_pending(IDS))
    assert approved_copy(LABEL["id"]) is None
    code = SITUATIONS_TS.read_text(encoding="utf-8")
    assert "in_school" not in code and LABEL["text"] not in code


def test_real_daily_caller_never_serves_a_pending_study_line(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Negative control through ``apply_daily_psychology`` with the 7 ids forced to pending."""

    use_registry(monkeypatch, registry_with_pending(IDS))
    assert _served_hits() == 0


def test_the_scan_goes_red_when_the_same_lines_are_approved(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Positive control: the scan above can see these lines, so its zero is not blind."""

    use_registry(monkeypatch, registry_with_approved(IDS))
    for bundle in BUNDLES:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        assert ordinal in approved_bundle_ordinals(bundle["issue"])
    assert approved_copy(LABEL["id"]) == LABEL["text"]
    assert _served_hits() > 0


@pytest.mark.parametrize("flipped", IDS)
def test_flipping_one_status_without_evidence_is_caught(flipped: str) -> None:
    """Approving a line by editing only its status fails the approval-evidence guard."""

    assert registry_problems(load_registry()) == []
    flipped_registry = registry_with_status_flipped({flipped})
    problems = registry_problems(flipped_registry)
    assert any(p.startswith(f"{flipped}: approved entry needs approver") for p in problems)
    assert any(p.startswith(f"{flipped}: digest does not match") for p in problems)
    # The real-state check the tests above rely on reports the same bare flip.
    assert real_state_problems(IDS, flipped_registry)


@pytest.mark.parametrize("stale", IDS)
def test_a_pending_entry_with_an_approval_record_is_caught(stale: str) -> None:
    """A leftover record on a pending entry is not an honest state either."""

    registry = load_registry()
    registry[stale] = replace(registry[stale], status="pending", approver="codex")
    problems = real_state_problems(IDS, registry)
    assert any("pending entry carries an approval record" in p for p in problems)
