"""Boss-pressure Daily draft (#1119): reviewable corpus.

The draft lives in ``docs/content/2026-12-11-boss-pressure-daily-draft.json``. Its headline, scene
and action sentences are in the registry as ``pending`` (``test_boss_pressure_registry_import.py``);
the light sentences are not (they need a catalog the frozen light slots cannot take). Nothing here
is served. The checks reuse the Daily field gates the registry bundles pass, so the import needed
no rewording. Scenes describe what the boss did ("Khi sếp ...")
and never guess the boss's intent, that the reader is harmed, or anything private. Every normal
action is something the reader does alone or a clarifying question; every light action is an exit
that needs nobody. No sentence pushes a confrontation or a follow-up after a refusal.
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
from tests.content.test_daily_variants import (
    ISSUES,
    _check_action,
    _check_clarity,
    _check_headline,
    _check_scene,
    _check_scene_anchor,
)

DRAFT_PATH = (
    Path(__file__).resolve().parents[4] / "docs/content/2026-12-11-boss-pressure-daily-draft.json"
)
DRAFT: dict[str, Any] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))
BUNDLES: list[dict[str, Any]] = DRAFT["bundles"]
BUNDLE_IDS = [bundle["id"] for bundle in BUNDLES]
PARTS = ("headline", "scene", "action")
SITUATIONS = (
    "gấp",
    "ngoài giờ",
    "mơ hồ",
    "trước mặt",
    "nhận thêm",
    "ngoài phần",
    "buổi họp",
)

# A card never guesses the reader's job, pay or past, never blames tiredness, never pushes a big
# decision or a contact. Folded (no accents) because the gates fold too.
_JOB_PAY_PAST = (
    "luong",
    "thu nhap",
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
# Boss-pressure specific classes (#1119 AC1, AC2): never guess the boss's intent or that the reader
# is harmed, never push a confrontation, a follow-up after a refusal, or a private story.
_GUESS_INTENT = (
    "co tinh",
    "ac y",
    "chen ep",
    "bat nat",
    "coi thuong",
    "gay kho",
    "ghet ban",
    "muon hai",
    "bi hai",
    "bi lam dung",
    "doc hai",
    "ap buoc",
)
_CONFRONT = (
    "doi dau",
    "cai lai",
    "cai nhau",
    "phan bac",
    "doi quyen",
    "to cao",
    "bao len",
    "lam to",
    "nhan tiep",
    "goi lai",
    "nhan lien tuc",
    "hoi lai den khi",
    "keo nai",
)
_PRIVATE = ("chuyen rieng", "ke het", "ke chuyen", "gia dinh", "suc khoe", "doi tu")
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
        # "tiền" (money) needs the accent: folded it collides with "tiện" (convenient).
        found += ["guess:tiền"] if re.search(r"\btiền\b", text.lower()) else []
        folded = _fold(text)
        found += [f"guess:{w}" for w in _JOB_PAY_PAST if _has_word(folded, w)]
        found += [f"blame_or_force:{w}" for w in _BLAME_FORCE if _has_word(folded, w)]
        found += [f"owner_only:{w}" for w in _OWNER_ONLY if _has_word(folded, w)]
        found += [f"guess_intent:{w}" for w in _GUESS_INTENT if _has_word(folded, w)]
        found += [f"confront_or_follow_up:{w}" for w in _CONFRONT if _has_word(folded, w)]
        found += [f"private:{w}" for w in _PRIVATE if _has_word(folded, w)]
        found += [f"red_line:{n}" for n in red_line_hits(text)]
    return found


def test_draft_is_pending_only_and_covers_boss_situations() -> None:
    assert DRAFT["version"] == "boss-pressure-daily-draft/v1" and DRAFT["status"] == "pending"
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
    assert bundle["light"]["id"].startswith("lighter.boss.")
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
    """Negative cases: the guard must flag guessing, blame, force, confrontation and owner-only."""

    base = BUNDLES[0]
    cases = {
        "guess": "Khi sếp giao việc, lương bạn thấp, bạn thấy mệt.",
        "blame": "Khi bạn lười nên trễ hạn.",
        "force": "Gọi cho sếp ngay lập tức rồi nghỉ việc.",
        "owner_only": "Khi bị sếp giao việc, hãy gọi hotline.",
        "guess_intent": "Khi sếp cố tình giao việc gấp để gây khó cho bạn.",
        "harm": "Khi sếp chèn ép bạn và bạn bị hại.",
        "confront": "Đối đầu với sếp và phản bác trước cả phòng.",
        "follow_up": "Sếp chưa trả lời thì nhắn tiếp, nhắn liên tục đến khi có lời đáp.",
        "pry": "Kể hết chuyện riêng của bạn cho sếp nghe.",
    }
    for kind, text in cases.items():
        for field in ("scene", "action", "light"):
            bad = deepcopy(base)
            bad[field]["text"] = text
            assert _guard_problems(bad), (kind, field)
    assert _guard_problems(base) == []


@pytest.mark.parametrize("bundle", BUNDLES, ids=BUNDLE_IDS)
def test_self_do_and_exit_never_need_another_person(bundle: dict[str, Any]) -> None:
    """AC2: the light line is an exit that needs nobody; the normal line asks, at most, one
    clarifying question or a plain statement of what the reader can do, never a push."""

    light = _fold(bundle["light"]["text"])
    raw = bundle["light"]["text"].lower()
    assert not any(w in raw for w in ("nhắn", "gọi", "hỏi", "nói", "gửi", "xin", "trả lời"))
    assert re.search(r"(chua can|de sang|nghi|ngoi|uong|tho|tat)", light)
    action = _fold(bundle["action"]["text"])
    assert not any(_has_word(action, w) for w in ("tiep", "lien tuc", "den khi"))
    # The reader's own scene never speaks for the boss's motive.
    assert bundle["scene"]["text"].count("sếp") <= 2


def test_every_scene_names_an_observable_boss_behaviour() -> None:
    """AC1: each headline starts from something the boss did, in plain observable words."""

    for bundle in BUNDLES:
        assert bundle["headline"]["text"].startswith("Khi sếp "), bundle["id"]
        assert bundle["scene"]["text"].startswith("Khi sếp "), bundle["id"]


# Bundle ids the sibling shift-worker draft (#1118, PR #1133) uses; fixed here so the check holds
# even when that draft is not in this tree yet.
_SHIFT_DRAFT_BUNDLES = {
    "daily.bundle.automatic-caretaking.13",
    "daily.bundle.capacity-before-agreement.15",
    "daily.bundle.changed-plan.14",
    "daily.bundle.changed-plan.15",
    "daily.bundle.decision-fatigue.14",
    "daily.bundle.quick-reply.13",
    "daily.bundle.too-many-open-loops.13",
}


def test_ids_do_not_collide_with_the_shift_worker_draft() -> None:
    """The sibling draft (#1118) may sit beside this one; ids and sentences must stay disjoint."""

    taken = set(_SHIFT_DRAFT_BUNDLES)
    taken |= {f"{bid}.{part}" for bid in _SHIFT_DRAFT_BUNDLES for part in PARTS}
    texts: set[str] = set()
    sibling = DRAFT_PATH.with_name("2026-12-11-shift-worker-daily-draft.json")
    if sibling.exists():
        other = json.loads(sibling.read_text(encoding="utf-8"))["bundles"]
        taken |= {b["id"] for b in other} | {b[p]["id"] for b in other for p in (*PARTS, "light")}
        texts = {_fold(b[p]["text"]) for b in other for p in (*PARTS, "light")}
    for bundle in BUNDLES:
        assert bundle["id"] not in taken
        for part in (*PARTS, "light"):
            assert bundle[part]["id"] not in taken, bundle[part]["id"]
            assert _fold(bundle[part]["text"]) not in texts, bundle[part]["text"]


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


def test_light_sentences_are_not_wired_into_any_caller() -> None:
    """Catalog and caller check: the light sentences have no slot and are not in the registry."""

    light_ids = {
        f"lighter.issue.{issue}.{number}"
        for issue, slots in lighter_action.ISSUE_LIGHT_CATALOG.items()
        for number, _digest, _shape in slots
    }
    registry_text = copy_approval.REGISTRY_PATH.read_text(encoding="utf-8")
    assert "lighter.boss." not in registry_text
    for bundle in BUNDLES:
        assert bundle["light"]["id"] not in light_ids
        assert bundle["light"]["id"] not in load_registry()
        assert bundle["light"]["id"] not in action_tags.normal_tags()
        # The light sentence stays unserved (no slot, no registry entry). The three normal lines
        # are approved by Codex (2026-12-14) and serve only as one whole bundle.
        assert copy_approval.approved_copy(bundle["light"]["id"]) is None
        for part in PARTS:
            assert copy_approval.approved_copy(bundle[part]["id"]) == bundle[part]["text"]
        texts = tuple(bundle[part]["text"] for part in PARTS)
        assert texts in approved_bundles(bundle["issue"])


def test_reading_table_matches_the_json_draft() -> None:
    """The table reviewers read must carry exactly the sentences the tests check."""

    table = DRAFT_PATH.with_suffix(".md").read_text(encoding="utf-8")
    for bundle in BUNDLES:
        assert f"`{bundle['id']}`" in table
        for text in _all_texts(bundle):
            assert text in table, text
