"""Chip "Đang đi học" draft (#1122, parent #706): reviewable corpus, imported as pending.

The draft lives in ``docs/content/2026-12-12-situation-chip-study-draft.json``; its 7 entries are in
the registry as ``pending`` and the chip has no "Đang đi học" option in code.
Nothing here is served. The checks reuse the Daily field gates the registry bundles pass.
Scenes describe a situation ("Khi ..."), never the reader's school, marks, money or
what already happened.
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
from app.domains.readings.lighter_action import ACTION_SHAPES
from tests.content.copy_state import real_state_problems, registry_with_pending, use_registry
from tests.content.test_daily_variants import (
    ISSUES,
    _check_action,
    _check_clarity,
    _check_headline,
    _check_scene,
    _check_scene_anchor,
)

DRAFT_PATH = (
    Path(__file__).resolve().parents[4] / "docs/content/2026-12-12-situation-chip-study-draft.json"
)
DRAFT: dict[str, Any] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))
LABEL: dict[str, Any] = DRAFT["label"]
BUNDLES: list[dict[str, Any]] = DRAFT["bundles"]
BUNDLE_IDS = [bundle["id"] for bundle in BUNDLES]
PARTS = ("headline", "scene", "action")

# A card never guesses the reader's school level, marks, fees, family or past, never blames, never
# pushes a big decision or a contact. Folded (no accents) because the gates fold too.
_GUESS = (
    "diem so",
    "hoc luc",
    "hoc phi",
    "hoc bong",
    "truot",
    "rot mon",
    "dau ",
    "tien ",
    "cha me",
    "bo me",
    "gia dinh",
    "hom qua",
    "tuan truoc",
    "ban da ",
    "lop 12",
    "dai hoc",
)
_BLAME_FORCE = (
    "luoi",
    "yeu kem",
    "tai ban",
    "loi cua ban",
    "phai ",
    "bat buoc",
    "ngay lap tuc",
    "dung ngu",
    "ep ",
    "goi cho",
    "bo hoc",
    "nghi hoc",
    "chuyen truong",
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
    "tram cam",
    "lo au",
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
    return [bundle[part]["text"] for part in PARTS]


def _has_word(folded: str, phrase: str) -> bool:
    """Whole-word match on folded text, so "ep" never hits "xep" (xếp)."""

    return re.search(rf"(?<![a-z]){re.escape(phrase.strip())}(?![a-z])", folded) is not None


def _guard_problems(texts: list[str]) -> list[str]:
    """Content-safety findings for some sentences; empty when they are acceptable."""

    found: list[str] = []
    for text in texts:
        folded = _fold(text)
        found += [f"guess:{w}" for w in _GUESS if _has_word(folded, w)]
        found += [f"blame_or_force:{w}" for w in _BLAME_FORCE if _has_word(folded, w)]
        found += [f"owner_only:{w}" for w in _OWNER_ONLY if _has_word(folded, w)]
        found += [f"red_line:{n}" for n in red_line_hits(text)]
    return found


def test_draft_is_pending_only_and_covers_the_study_situations() -> None:
    assert DRAFT["version"] == "situation-chip-study-draft/v1" and DRAFT["status"] == "pending"
    assert LABEL["status"] == "pending" and all(b["status"] == "pending" for b in BUNDLES)
    # The chip shows two stories per option, the same shape as the four options in code.
    assert len(BUNDLES) == 2
    assert len({bundle["issue"] for bundle in BUNDLES}) == 2
    blob = " ".join(text for bundle in BUNDLES for text in _all_texts(bundle)).lower()
    assert "tuần thi" in blob and "bài nhóm" in blob


def test_label_is_plain_nfc_with_its_digest() -> None:
    assert LABEL["id"] == "web.chip.situation.in_school"
    assert unicodedata.normalize("NFC", LABEL["text"]) == LABEL["text"]
    assert LABEL["digest"] == copy_digest(LABEL["text"])
    assert LABEL["text"] == "Đang là học sinh, sinh viên"
    assert _guard_problems([LABEL["text"]]) == []


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_every_bundle_has_all_fields_nfc_and_digest(bundle: dict[str, Any]) -> None:
    for part in PARTS:
        item = bundle[part]
        assert unicodedata.normalize("NFC", item["text"]) == item["text"], item["id"]
        assert item["digest"] == copy_digest(item["text"]), item["id"]
        assert item["text"] == item["text"].strip() and item["text"].endswith((".", "?"))
    assert bundle["issue"] in ISSUES
    assert bundle["id"].startswith(f"daily.bundle.{bundle['issue']}.")
    for part in PARTS:
        assert bundle[part]["id"] == f"{bundle['id']}.{part}"
    assert bundle["action"]["shape"] in ACTION_SHAPES


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_bundle_passes_the_daily_field_gates(bundle: dict[str, Any]) -> None:
    for part in PARTS:
        _check_clarity(bundle[part]["id"], bundle[part]["text"])
    _check_headline(bundle["headline"]["id"], bundle["headline"]["text"])
    _check_scene(bundle["scene"]["id"], bundle["scene"]["text"])
    _check_scene_anchor(bundle["scene"]["id"], bundle["scene"]["text"])
    _check_action(bundle["action"]["id"], bundle["action"]["text"])
    # Same wording rule as the other student bundles: a situation, framed with "Khi".
    assert bundle["headline"]["text"].startswith("Khi ")
    assert bundle["scene"]["text"].startswith("Khi ")


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_no_guess_blame_force_or_owner_only_copy(bundle: dict[str, Any]) -> None:
    assert _guard_problems(_all_texts(bundle)) == []


def test_guard_rejects_each_class_of_bad_copy() -> None:
    """Negative cases: the guard must flag guessing, blame, force and owner-only copy."""

    base = BUNDLES[0]
    cases = {
        "guess": "Khi điểm số kỳ trước thấp, bạn ngại mở vở.",
        "blame": "Khi bạn lười học nên bài dồn lại.",
        "force": "Gọi cho cô giáo ngay lập tức rồi nghỉ học.",
        "owner_only": "Khi thấy trầm cảm vì bài vở, hãy gọi hotline.",
    }
    for kind, text in cases.items():
        bad = deepcopy(base)
        bad["scene"]["text"] = text
        assert _guard_problems(_all_texts(bad)), kind
    assert _guard_problems(_all_texts(base)) == []


def test_draft_is_in_the_registry_once_and_nowhere_else() -> None:
    """The registry holds each draft id once; no other id carries the same sentence."""

    registry = load_registry()
    seen: set[str] = set()
    for bundle in BUNDLES:
        for part in PARTS:
            item = bundle[part]
            assert item["id"] in registry and item["id"] not in seen, item["id"]
            twins = [e.id for e in registry.values() if _fold(e.text) == _fold(item["text"])]
            assert twins == [item["id"]], twins
            seen.add(item["id"])
    # The label is new to the chip; the approved "đang đi học" opener sentence is another place.
    assert LABEL["id"] in registry
    assert [e.id for e in registry.values() if _fold(e.text) == _fold(LABEL["text"])] == [
        LABEL["id"]
    ]


def _draft_ids() -> list[str]:
    return [LABEL["id"], *(bundle[part]["id"] for bundle in BUNDLES for part in PARTS)]


def test_draft_in_the_registry_is_a_valid_registry() -> None:
    """Copy lint, shape and whole-bundle completeness hold with the draft imported.

    Each entry is the draft sentence; its state is pending or, after Codex's review, approved with
    a full record (#1183).
    """

    registry = load_registry()
    label = registry[LABEL["id"]]
    assert (label.id, label.category, label.text) == (LABEL["id"], "reading", LABEL["text"])
    for bundle in BUNDLES:
        for entry in _entries(bundle):
            real = registry[entry.id]
            assert (real.id, real.category, real.text) == (entry.id, entry.category, entry.text)
    assert real_state_problems(_draft_ids()) == []
    assert registry_problems(registry) == []


def test_draft_is_not_served_by_any_caller(monkeypatch: pytest.MonkeyPatch) -> None:
    """Pending is not approved: with the draft forced to pending nothing is served."""

    use_registry(monkeypatch, registry_with_pending(_draft_ids()))
    for bundle in BUNDLES:
        texts = tuple(bundle[part]["text"] for part in PARTS)
        assert texts not in approved_bundles(bundle["issue"])
        assert all(copy_approval.approved_copy(bundle[part]["id"]) is None for part in PARTS)
    assert copy_approval.approved_copy(LABEL["id"]) is None


def test_reading_table_matches_the_json_draft() -> None:
    """The table reviewers read must carry exactly the sentences the tests check."""

    table = DRAFT_PATH.with_suffix(".md").read_text(encoding="utf-8")
    assert f"`{LABEL['id']}`" in table and LABEL["text"] in table
    for bundle in BUNDLES:
        assert f"`{bundle['id']}`" in table
        for text in _all_texts(bundle):
            assert text in table, text
