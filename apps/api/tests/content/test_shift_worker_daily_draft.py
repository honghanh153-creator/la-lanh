"""Shift-worker Daily draft (#1118): reviewable corpus.

The draft lives in ``docs/content/2026-12-11-shift-worker-daily-draft.json``. Its headline, scene
and action sentences are in the registry as ``pending`` (``test_shift_worker_registry_import.py``);
the light sentences are not (they need a catalog the frozen light slots cannot take). Nothing here
is served. The checks reuse the Daily field gates the registry bundles pass, so the import needed
no rewording. Scenes describe a situation ("Khi ..."), never the
reader's job, pay or what already happened.
"""

from __future__ import annotations

import json
import re
import unicodedata
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import (
    CopyEntry,
    approved_bundles,
    copy_digest,
    load_registry,
    registry_problems,
)
from app.domains.content.learn_red_lines import red_line_hits
from app.domains.content_rewrite.gates import _fold
from app.domains.readings import action_tags, lighter_action
from app.domains.readings.gates import has_observable_action
from app.domains.readings.lighter_action import ACTION_SHAPES, within_five_minutes
from app.domains.readings.models import LIGHTER_ACTION_MAX_CHARS
from scripts.persona_metrics import light_by_rule
from tests.content.copy_state import registry_with_pending, use_registry
from tests.content.test_daily_variants import (
    ISSUES,
    _check_action,
    _check_clarity,
    _check_headline,
    _check_scene,
    _check_scene_anchor,
)

DRAFT_PATH = (
    Path(__file__).resolve().parents[4] / "docs/content/2026-12-11-shift-worker-daily-draft.json"
)
DRAFT: dict[str, Any] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))
BUNDLES: list[dict[str, Any]] = DRAFT["bundles"]
BUNDLE_IDS = [bundle["id"] for bundle in BUNDLES]
PARTS = ("headline", "scene", "action")
SITUATIONS = ("ca đêm", "chuyển sang", "nghỉ giữa ca", "ở lại thêm", "đổi ca", "hết ca", "ban ngày")

# A card never guesses the reader's job, pay or past, never blames tiredness, never pushes a big
# decision or a contact. Folded (no accents) because the gates fold too.
_JOB_PAY_PAST = (
    "luong",
    "thu nhap",
    "tien ",
    "cong nhan",
    "bao ve",
    "y ta",
    "bac si",
    "tai xe",
    "nghe cua ban",
    "nghe nghiep",
    "hom qua",
    "tuan truoc",
    "ban da ",
)
_BLAME_FORCE = (
    "luoi",
    "yeu duoi",
    "tai ban",
    "loi cua ban",
    "phai ",
    "bat buoc",
    "ngay lap tuc",
    "dung ngu",
    "ep ",
    "goi cho",
    "nghi viec",
    "bo viec",
    "doi viec",
    "chuyen nha",
    "chia tay",
    "vay ",
)
# Privacy, consent, crisis and safety copy is owner-only and never part of this corpus.
_OWNER_ONLY = (
    "rieng tu",
    "du lieu",
    "dong y",
    "khan cap",
    "an toan",
    "tu tu",
    "tu hai",
    "chan doan",
    "mat ngu",
    "benh",
    "thuoc",
    "tu van",
    "hotline",
)


def _entries(bundle: dict[str, Any]) -> list[CopyEntry]:
    return [
        CopyEntry(bundle[part]["id"], "reading", bundle[part]["text"], "pending") for part in PARTS
    ]


def _all_texts(bundle: dict[str, Any]) -> list[str]:
    return [bundle[part]["text"] for part in (*PARTS, "light")]


def _has_word(folded: str, phrase: str) -> bool:
    """Whole-word match on folded text, so "ep" never hits "xep" (xếp)."""

    return re.search(rf"(?<![a-z]){re.escape(phrase.strip())}(?![a-z])", folded) is not None


def _guard_problems(bundle: dict[str, Any]) -> list[str]:
    """Content-safety findings for one bundle; empty when it is acceptable."""

    found: list[str] = []
    for text in _all_texts(bundle):
        folded = _fold(text)
        found += [f"guess:{w}" for w in _JOB_PAY_PAST if _has_word(folded, w)]
        found += [f"blame_or_force:{w}" for w in _BLAME_FORCE if _has_word(folded, w)]
        found += [f"owner_only:{w}" for w in _OWNER_ONLY if _has_word(folded, w)]
        found += [f"red_line:{n}" for n in red_line_hits(text)]
    return found


def test_draft_is_pending_only_and_covers_shift_situations() -> None:
    assert DRAFT["version"] == "shift-worker-daily-draft/v1" and DRAFT["status"] == "pending"
    assert len(BUNDLES) >= 6
    assert all(bundle["status"] == "pending" for bundle in BUNDLES)
    blob = " ".join(text for bundle in BUNDLES for text in _all_texts(bundle)).lower()
    assert all(word in blob for word in SITUATIONS), [w for w in SITUATIONS if w not in blob]
    assert len({bundle["issue"] for bundle in BUNDLES}) >= 5


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_every_bundle_has_all_fields_nfc_and_digest(bundle: dict[str, Any]) -> None:
    for part in (*PARTS, "light"):
        item = bundle[part]
        assert unicodedata.normalize("NFC", item["text"]) == item["text"], item["id"]
        assert item["digest"] == copy_digest(item["text"]), item["id"]
        assert item["text"] == item["text"].strip() and item["text"].endswith((".", "?"))
    assert bundle["issue"] in ISSUES
    assert bundle["id"].startswith(f"daily.bundle.{bundle['issue']}.")
    for part in PARTS:
        assert bundle[part]["id"] == f"{bundle['id']}.{part}"
    assert bundle["light"]["id"].startswith("lighter.shift.")
    assert bundle["action"]["shape"] in ACTION_SHAPES
    assert bundle["light"]["shape"] in ACTION_SHAPES


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_bundle_passes_the_daily_field_gates(bundle: dict[str, Any]) -> None:
    for part in PARTS:
        _check_clarity(bundle[part]["id"], bundle[part]["text"])
    _check_headline(bundle["headline"]["id"], bundle["headline"]["text"])
    _check_scene(bundle["scene"]["id"], bundle["scene"]["text"])
    _check_scene_anchor(bundle["scene"]["id"], bundle["scene"]["text"])
    _check_action(bundle["action"]["id"], bundle["action"]["text"])
    # Same wording rule as the student bundles: a situation, framed with "Khi".
    assert bundle["headline"]["text"].startswith("Khi ")
    assert bundle["scene"]["text"].startswith("Khi ")


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_light_action_is_a_real_lighter_choice(bundle: dict[str, Any]) -> None:
    text = bundle["light"]["text"]
    _check_clarity(bundle["id"] + ".action", text)
    assert len(text) <= LIGHTER_ACTION_MAX_CHARS
    assert has_observable_action(text) and light_by_rule(text) and within_five_minutes(text)
    # Self-do and skip: the light line is an alternative, never an added duty.
    assert text != bundle["action"]["text"]


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_no_job_pay_past_blame_force_or_owner_only_copy(bundle: dict[str, Any]) -> None:
    assert _guard_problems(bundle) == []


def test_guard_rejects_each_class_of_bad_copy() -> None:
    """Negative cases: the guard must flag guessing, blame, force and owner-only copy."""

    base = BUNDLES[0]
    cases = {
        "guess": "Khi ca đêm làm lương bạn thấp, bạn thấy mệt.",
        "blame": "Khi bạn lười dậy sớm nên trễ ca.",
        "force": "Gọi cho sếp ngay lập tức rồi nghỉ việc.",
        "owner_only": "Khi mất ngủ sau ca, hãy gọi hotline.",
    }
    for kind, text in cases.items():
        bad = deepcopy(base)
        bad["scene"]["text"] = text
        assert _guard_problems(bad), kind
    assert _guard_problems(base) == []


def test_draft_does_not_duplicate_ids_or_sentences_in_the_registry() -> None:
    """The registry holds each draft id once, and no other entry repeats a draft sentence."""

    registry = load_registry()
    imported = {bundle[part]["id"] for bundle in BUNDLES for part in PARTS}
    texts: dict[str, str] = {}
    for key, entry in registry.items():
        texts.setdefault(_fold(entry.text), key)
    seen: set[str] = set()
    for bundle in BUNDLES:
        for part in (*PARTS, "light"):
            item = bundle[part]
            assert item["id"] not in seen, item["id"]
            assert texts.get(_fold(item["text"]), item["id"]) == item["id"], item["text"]
            assert _fold(item["text"]) not in seen, item["text"]
            assert (item["id"] in registry) == (item["id"] in imported), item["id"]
            seen.add(item["id"])
            seen.add(_fold(item["text"]))


def test_draft_joined_to_the_registry_is_a_valid_pending_registry() -> None:
    """Copy lint, shape and whole-bundle completeness hold with the draft in the registry."""

    registry = load_registry()
    for bundle in BUNDLES:
        for entry in _entries(bundle):
            registry.setdefault(entry.id, entry)
    assert registry_problems(registry) == []


def test_light_sentences_are_not_wired_into_any_caller(monkeypatch: pytest.MonkeyPatch) -> None:
    """Catalog and caller check: the light sentences have no slot and are not in the registry.

    The three imported parts are forced to pending in a registry copy, so a valid approval of them
    in the real registry (#1183) does not turn this red.
    """

    use_registry(
        monkeypatch,
        registry_with_pending(bundle[part]["id"] for bundle in BUNDLES for part in PARTS),
    )
    light_ids = {
        f"lighter.issue.{issue}.{number}"
        for issue, slots in lighter_action.ISSUE_LIGHT_CATALOG.items()
        for number, _digest, _shape in slots
    }
    registry_text = copy_approval.REGISTRY_PATH.read_text(encoding="utf-8")
    assert "lighter.shift." not in registry_text
    for bundle in BUNDLES:
        assert bundle["light"]["id"] not in light_ids
        assert bundle["light"]["id"] not in load_registry()
        assert bundle["light"]["id"] not in action_tags.normal_tags()
        for part in PARTS:
            assert copy_approval.approved_copy(bundle[part]["id"]) is None
        texts = tuple(bundle[part]["text"] for part in PARTS)
        assert texts not in approved_bundles(bundle["issue"])


def test_reading_table_matches_the_json_draft() -> None:
    """The table reviewers read must carry exactly the sentences the tests check."""

    table = DRAFT_PATH.with_suffix(".md").read_text(encoding="utf-8")
    for bundle in BUNDLES:
        assert f"`{bundle['id']}`" in table
        for text in _all_texts(bundle):
            assert text in table, text
