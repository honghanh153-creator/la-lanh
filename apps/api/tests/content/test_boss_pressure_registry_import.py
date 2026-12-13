"""Boss-pressure Daily sets in the copy registry as pending (#1119).

The 7 reviewed sets of ``docs/content/2026-12-11-boss-pressure-daily-draft.json`` are in
``copy_registry.json`` (headline, scene, action) with a picture-group tag for each action. Nothing
is approved and nothing is served: a pending line never reaches a card. The light sentences are not
imported (the frozen light slots cannot take them); that gap is recorded in the PR and on #1119.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import (
    BUNDLE_PARTS,
    approved_bundle_ordinals,
    approved_copy,
    bundle_problems,
    copy_digest,
    load_registry,
    parse_registry,
    registry_problems,
)
from app.domains.readings import action_tags
from app.domains.readings.lighter_action import ACTION_SHAPES
from tests.readings.test_daily_bundles import _notes
from tests.readings.test_daily_rotation import OWNER_A, OWNER_B

DRAFT_PATH = (
    Path(__file__).resolve().parents[4] / "docs/content/2026-12-11-boss-pressure-daily-draft.json"
)
BUNDLES: list[dict[str, Any]] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))["bundles"]
IDS = [bundle[part]["id"] for bundle in BUNDLES for part in BUNDLE_PARTS]
TEXTS = {bundle[part]["text"] for bundle in BUNDLES for part in BUNDLE_PARTS}
SCAN_DAYS = 400


def _approved_registry() -> Any:
    """The real registry with only the boss-pressure lines flipped to approved (control)."""

    entries: list[dict[str, Any]] = []
    for entry in load_registry().values():
        item: dict[str, Any] = {
            "id": entry.id,
            "category": entry.category,
            "text": entry.text,
            "status": entry.status,
        }
        if entry.id in IDS:
            item.update(
                status="approved",
                approver="codex",
                date="2026-12-13",
                digest=copy_digest(entry.text),
            )
        elif entry.status == "approved":
            item.update(approver=entry.approver, date=entry.date, digest=entry.digest)
        entries.append(item)
    return parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": entries})


def _served_hits() -> int:
    return sum(
        1
        for owner in (OWNER_A, OWNER_B)
        for note in _notes(owner, days=SCAN_DAYS)
        if any(text in note for text in TEXTS)
    )


def test_every_imported_line_is_the_reviewed_draft_text_and_pending() -> None:
    registry = load_registry()
    assert len(IDS) == 21
    for bundle in BUNDLES:
        for part in BUNDLE_PARTS:
            item = bundle[part]
            entry = registry[item["id"]]
            assert entry.text == item["text"], item["id"]
            assert copy_digest(entry.text) == item["digest"], item["id"]
            assert entry.category == "reading", item["id"]
            assert entry.status == "pending" and not entry.servable, item["id"]
            assert entry.approver is entry.date is entry.digest is None, item["id"]
            assert approved_copy(item["id"]) is None, item["id"]


def test_registry_stays_valid_and_light_sentences_stay_out() -> None:
    registry = load_registry()
    assert registry_problems(registry) == []
    assert bundle_problems(registry) == []
    assert not any(key.startswith("lighter.boss.") for key in registry)


def test_each_action_has_a_picture_group_with_its_digest() -> None:
    tags = action_tags.normal_tags()
    for bundle in BUNDLES:
        digest, shape = tags[bundle["action"]["id"]]
        assert digest == bundle["action"]["digest"] == copy_digest(bundle["action"]["text"])
        assert shape == bundle["action"]["shape"] and shape in ACTION_SHAPES
        assert bundle["light"]["id"] not in tags


def test_pending_set_is_never_a_whole_approved_bundle() -> None:
    for bundle in BUNDLES:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        assert ordinal not in approved_bundle_ordinals(bundle["issue"]), bundle["id"]
        texts = tuple(bundle[part]["text"] for part in BUNDLE_PARTS)
        assert texts not in approved_bundle_ordinals(bundle["issue"]).values()


def test_real_daily_caller_never_serves_a_pending_boss_pressure_line() -> None:
    """Negative control through ``apply_daily_psychology`` with the real registry."""

    assert _served_hits() == 0


def test_the_scan_goes_red_when_the_same_lines_are_approved(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Positive control: the scan above can see these lines, so its zero is not blind."""

    registry = _approved_registry()
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    for bundle in BUNDLES:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        assert ordinal in approved_bundle_ordinals(bundle["issue"])
    assert _served_hits() > 0
