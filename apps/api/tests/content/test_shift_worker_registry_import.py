"""Shift-worker Daily sets in the copy registry as pending (#1118).

The 7 reviewed sets of ``docs/content/2026-12-11-shift-worker-daily-draft.json`` are in
``copy_registry.json`` (headline, scene, action) with a picture-group tag for each action. Nothing
is served while pending: a pending line never reaches a card. The real registry holds these lines
pending or, after Codex's copy review, approved with a full record (#1183); the never-served
checks run on a registry copy forced to pending. The light sentences are not
imported (the frozen light slots cannot take them); that gap is recorded in the PR and on #1118.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

import json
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

DRAFT_PATH = (
    Path(__file__).resolve().parents[4] / "docs/content/2026-12-11-shift-worker-daily-draft.json"
)
BUNDLES: list[dict[str, Any]] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))["bundles"]
IDS = [bundle[part]["id"] for bundle in BUNDLES for part in BUNDLE_PARTS]
TEXTS = {bundle[part]["text"] for bundle in BUNDLES for part in BUNDLE_PARTS}
SCAN_DAYS = 400


def _served_hits() -> int:
    return sum(
        1
        for owner in (OWNER_A, OWNER_B)
        for note in _notes(owner, days=SCAN_DAYS)
        if any(text in note for text in TEXTS)
    )


def test_every_imported_line_is_the_reviewed_draft_text_and_honest() -> None:
    registry = load_registry()
    assert len(IDS) == 21
    for bundle in BUNDLES:
        for part in BUNDLE_PARTS:
            item = bundle[part]
            entry = registry[item["id"]]
            assert entry.text == item["text"], item["id"]
            assert copy_digest(entry.text) == item["digest"], item["id"]
            assert entry.category == "reading", item["id"]
    # Pending (no record) or approved with approver, date and the digest of this exact text.
    assert real_state_problems(IDS) == []


def test_registry_stays_valid_and_light_sentences_stay_out() -> None:
    registry = load_registry()
    assert registry_problems(registry) == []
    assert bundle_problems(registry) == []
    assert not any(key.startswith("lighter.shift.") for key in registry)


def test_each_action_has_a_picture_group_with_its_digest() -> None:
    tags = action_tags.normal_tags()
    for bundle in BUNDLES:
        digest, shape = tags[bundle["action"]["id"]]
        assert digest == bundle["action"]["digest"] == copy_digest(bundle["action"]["text"])
        assert shape == bundle["action"]["shape"] and shape in ACTION_SHAPES
        assert bundle["light"]["id"] not in tags


def test_pending_lines_are_not_served_and_never_a_whole_approved_bundle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The 21 ids forced to pending in a copy: nothing is served, whatever the real one says."""

    use_registry(monkeypatch, registry_with_pending(IDS))
    for item_id in IDS:
        assert approved_copy(item_id) is None, item_id
    for bundle in BUNDLES:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        assert ordinal not in approved_bundle_ordinals(bundle["issue"]), bundle["id"]
        texts = tuple(bundle[part]["text"] for part in BUNDLE_PARTS)
        assert texts not in approved_bundle_ordinals(bundle["issue"]).values()


def test_real_daily_caller_never_serves_a_pending_shift_worker_line(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Negative control through ``apply_daily_psychology`` with the 21 ids forced to pending."""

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
    assert _served_hits() > 0


@pytest.mark.parametrize("flipped", IDS)
def test_flipping_one_status_without_evidence_is_caught(flipped: str) -> None:
    """Approving a line by editing only its status fails the approval-evidence guard."""

    assert registry_problems(load_registry()) == []
    registry = registry_with_status_flipped({flipped})
    problems = registry_problems(registry)
    assert any(p.startswith(f"{flipped}: approved entry needs approver") for p in problems)
    assert any(p.startswith(f"{flipped}: digest does not match") for p in problems)
    assert real_state_problems(IDS, registry)
