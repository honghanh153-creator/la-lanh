"""Short story 1 draft (#697): reviewable corpus, not yet in the registry.

The draft lives in ``docs/content/2026-12-11-story-1-draft.json`` because the registry is being
edited by another open batch (PR #1131), so the sentences wait for import. Everything is
``pending``; nothing here is served. The story is fiction about a small task in a new place: three
frames (ask a person, do it alone, find another source of help) and a declined ask after which the
character is fine. It never touches heavy topics and never carries privacy, consent, crisis or
safety copy, which stays with the owner.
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
    OWNER_ONLY_CATEGORIES,
    CopyEntry,
    copy_digest,
    learn_problems,
    load_registry,
    registry_problems,
)
from app.domains.content.learn_red_lines import RED_LINES_PATH, red_line_hits
from app.domains.content_rewrite.gates import _fold
from app.domains.readings.clarity_lint import (
    MAX_SENTENCE_SYLLABLES,
    SAFETY_RULE_IDS,
    count_jargon,
    count_meta_talk,
    count_placeholders,
    count_safety,
    english_words,
    sentences,
    syllables,
)

DRAFT_PATH = Path(__file__).resolve().parents[4] / "docs/content/2026-12-11-story-1-draft.json"
DRAFT: dict[str, Any] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))
VERSIONS: list[dict[str, Any]] = DRAFT["versions"]
VERSION_KEYS = [version["key"] for version in VERSIONS]
FRAME_KEYS = ("nho-nguoi", "tu-lam", "cho-khac")
PREFIX = "learn.ket-ban.90."

# Heavy topics stay out, and so does anything that guesses money, family, health or job of the
# reader. Folded (no accents) because the gates fold too.
_HEAVY = (
    "khung hoang",
    "tu tu",
    "tu hai",
    "tu sat",
    "bao luc",
    "lam dung",
    "danh dap",
    "xam hai",
    "tuyet vong",
    "tram cam",
    "chet",
    "dau dien",
    "benh",
    "thuoc",
    "bo me",
    "gia dinh",
    "tien",
    "luong",
    "no nan",
)
# Privacy, consent, crisis and safety copy is owner-only and never part of this corpus.
_OWNER_ONLY = (
    "rieng tu",
    "du lieu",
    "dong y",
    "khan cap",
    "an toan",
    "hotline",
    "tu van",
    "bao mat",
    "xin phep",
)
# No pressure, blame or pushing a refused person to say yes.
_PRESSURE = (
    "ep ",
    "bat buoc",
    "nan ni",
    "van nho",
    "nhac lai",
    "nhan them",
    "loi cua",
    "ngay lap tuc",
)


def _entries(version: dict[str, Any]) -> list[dict[str, str]]:
    found = [version["opening"], version["choice_prompt"], version["closing"]]
    for frame in version["frames"]:
        found += [frame["label"], frame["text"]]
        found += [ending["text"] for ending in frame["endings"]]
    return found


# The three frame labels are the only copy the two persona versions share on purpose.
SHARED_LABEL_IDS = frozenset(f"{PREFIX}lua-{key}" for key in FRAME_KEYS)


def _raw_entries(versions: list[dict[str, Any]]) -> list[dict[str, str]]:
    """Every entry of every version, in order, with nothing dropped."""

    return [item for version in versions for item in _entries(version)]


def _repeat_problems(raw: list[dict[str, str]]) -> list[str]:
    """Check repeated ids on the raw list, before anything is deduplicated.

    A repeated id must carry identical text, digest and status, and only the common frame labels
    may repeat at all. Anything else would let a later entry hide behind an earlier one.
    """

    first: dict[str, dict[str, str]] = {}
    found: list[str] = []
    for item in raw:
        earlier = first.setdefault(item["id"], item)
        if earlier is item:
            continue
        if item["id"] not in SHARED_LABEL_IDS:
            found.append(f"repeated_not_shared:{item['id']}")
        for field in ("text", "digest", "status"):
            if item[field] != earlier[field]:
                found.append(f"repeated_differs_{field}:{item['id']}")
    return found


def _all_entries() -> list[dict[str, str]]:
    raw = _raw_entries(VERSIONS)
    problems = _repeat_problems(raw)
    if problems:
        raise AssertionError(f"repeated draft entries are inconsistent: {problems}")
    seen: dict[str, dict[str, str]] = {}
    for item in raw:
        seen.setdefault(item["id"], item)
    return list(seen.values())


RAW_ENTRIES = _raw_entries(VERSIONS)
ENTRIES = _all_entries()
ENTRY_IDS = [item["id"] for item in ENTRIES]


def _has_word(folded: str, phrase: str) -> bool:
    """Whole-word match on folded text, so "ep" never hits "xep" (xếp)."""

    return re.search(rf"(?<![a-z]){re.escape(phrase.strip())}(?![a-z])", folded) is not None


def _guard_problems(text: str) -> list[str]:
    folded = _fold(text)
    found = [f"heavy_or_guess:{w}" for w in _HEAVY if _has_word(folded, w)]
    found += [f"owner_only:{w}" for w in _OWNER_ONLY if _has_word(folded, w)]
    found += [f"pressure:{w}" for w in _PRESSURE if _has_word(folded, w)]
    found += [f"red_line:{n}" for n in red_line_hits(text)]
    return found


def _blocked_sentences() -> list[str]:
    data = json.loads(RED_LINES_PATH.read_text(encoding="utf-8"))
    return [sentence for item in data["lines"] for sentence in item["blocked"]]


def test_draft_is_pending_only_with_two_versions_and_deferred_rest() -> None:
    assert DRAFT["version"] == "story-draft/v1" and DRAFT["status"] == "pending"
    assert VERSION_KEYS == ["sv", "wk"]
    assert [version["persona"] for version in VERSIONS] == ["sinh-vien", "nguoi-di-lam"]
    assert DRAFT["deferred_versions"] == 2
    assert all(item["status"] == "pending" for item in RAW_ENTRIES)


@pytest.mark.parametrize("version", VERSIONS, ids=VERSION_KEYS)
def test_story_has_three_frames_and_a_declined_ending_that_stays_fine(
    version: dict[str, Any],
) -> None:
    assert [frame["key"] for frame in version["frames"]] == list(FRAME_KEYS)
    labels = [frame["label"]["text"] for frame in version["frames"]]
    assert labels == ["Nhờ một người", "Tự làm một mình", "Tìm chỗ hỗ trợ khác"]
    asked = version["frames"][0]
    assert [ending["kind"] for ending in asked["endings"]] == ["accepted", "declined"]
    assert all(not frame["endings"] for frame in version["frames"][1:])
    declined = asked["endings"][1]["text"]["text"]
    folded = _fold(declined)
    # Refused, the character accepts it, thanks the person and gets the task done anyway.
    assert "chua giup" in folded and "khong sao" in folded and "cam on" in folded
    assert "van on" in folded
    # The task still gets done after the refusal, so the character is not left stuck.
    assert "xong" in folded or "gui " in folded


@pytest.mark.parametrize("item", ENTRIES, ids=ENTRY_IDS)
def test_every_entry_has_nfc_digest_and_a_valid_learn_id(item: dict[str, str]) -> None:
    assert unicodedata.normalize("NFC", item["text"]) == item["text"]
    assert item["digest"] == copy_digest(item["text"])
    assert item["text"] == item["text"].strip()
    assert item["id"].startswith(PREFIX)
    part = item["id"].removeprefix(PREFIX)
    assert part not in OWNER_ONLY_CATEGORIES
    entry = CopyEntry(item["id"], "learn", item["text"], "pending")
    assert learn_problems(entry) == [] and entry.problems() == []


@pytest.mark.parametrize("item", ENTRIES, ids=ENTRY_IDS)
def test_plain_short_sentences(item: dict[str, str]) -> None:
    text = item["text"]
    assert not any(count_safety(rule, text) for rule in SAFETY_RULE_IDS)
    assert count_jargon(text) == count_meta_talk(text) == count_placeholders(text) == 0
    assert english_words(text) == (), english_words(text)
    for sentence in sentences(text):
        assert syllables(sentence) <= MAX_SENTENCE_SYLLABLES, sentence


@pytest.mark.parametrize("item", ENTRIES, ids=ENTRY_IDS)
def test_no_heavy_topic_owner_only_pressure_or_red_line_copy(item: dict[str, str]) -> None:
    assert _guard_problems(item["text"]) == []


def test_no_sentence_contains_a_blocked_red_line_sentence_verbatim() -> None:
    """Independent of ``red_line_hits``: fold every blocked sentence and look for it directly."""

    blocked = _blocked_sentences()
    assert len(blocked) >= 13
    blob = " ".join(_fold(item["text"]) for item in ENTRIES)
    for sentence in blocked:
        assert _fold(sentence).strip() not in blob, sentence


def test_guard_rejects_each_class_of_bad_copy() -> None:
    """Negative cases: the guard flags heavy topics, owner-only copy, pressure and a red line."""

    assert _guard_problems(ENTRIES[0]["text"]) == []
    cases = {
        "heavy": "Mai nghĩ đến tự hại sau chuyện đó.",
        "money": "Mai thiếu tiền nên không nhờ ai.",
        "owner_only": "Mai xem chính sách quyền riêng tư của trường.",
        "pressure": "Linh từ chối nhưng Mai vẫn nhắn thêm vài lần.",
        "pressure_force": "Mai ép Linh trả lời ngay lập tức.",
    }
    for kind, text in cases.items():
        assert _guard_problems(text), kind
    for sentence in _blocked_sentences():
        assert red_line_hits(f"Mai nói: {sentence}") != (), sentence
        assert _guard_problems(f"Mai nói: {sentence}"), sentence


def test_a_story_sentence_with_a_blocked_line_would_fail_the_registry_check() -> None:
    base = ENTRIES[0]
    bad = deepcopy(base)
    bad["text"] = "Họ nói không thì cứ nhắn thêm vài lần, kiên trì là được."
    entry = CopyEntry(bad["id"], "learn", bad["text"], "pending")
    assert entry.problems(), "a blocked sentence must make the entry unservable"


def test_ids_and_sentences_are_unique_and_not_in_the_registry() -> None:
    registry = load_registry()
    texts = {_fold(entry.text) for entry in registry.values()}
    # Counted on the raw list: only the common frame labels may appear more than once.
    raw_ids = [item["id"] for item in RAW_ENTRIES]
    assert _repeat_problems(RAW_ENTRIES) == []
    assert {i for i in raw_ids if raw_ids.count(i) > 1} <= SHARED_LABEL_IDS
    assert len(raw_ids) - len(set(raw_ids)) == (len(VERSIONS) - 1) * len(FRAME_KEYS)
    assert len(set(ENTRY_IDS)) == len(ENTRY_IDS)
    folded = [_fold(item["text"]) for item in ENTRIES]
    assert len(set(folded)) == len(folded)
    for item in ENTRIES:
        assert item["id"] not in registry, item["id"]
        assert _fold(item["text"]) not in texts, item["text"]


def test_draft_joined_to_the_registry_is_a_valid_pending_registry() -> None:
    registry = load_registry()
    for item in ENTRIES:
        registry[item["id"]] = CopyEntry(item["id"], "learn", item["text"], "pending")
    assert registry_problems(registry) == []


def test_draft_is_pending_and_never_served() -> None:
    """Caller check: the draft ids are unknown to the approved-copy lookup."""

    for item in ENTRIES:
        assert copy_approval.approved_copy(item["id"]) is None
    assert PREFIX not in copy_approval.REGISTRY_PATH.read_text(encoding="utf-8")


def test_reading_table_matches_the_json_draft() -> None:
    """The table reviewers read must carry exactly the sentences the tests check."""

    table = DRAFT_PATH.with_suffix(".md").read_text(encoding="utf-8")
    for item in ENTRIES:
        assert f"`{item['id']}`" in table, item["id"]
        assert item["text"] in table, item["text"]


def _mutated(edit: Any) -> list[dict[str, str]]:
    versions = deepcopy(VERSIONS)
    edit(versions)
    return _raw_entries(versions)


def test_repeat_check_passes_for_the_shared_common_labels() -> None:
    assert _repeat_problems(_mutated(lambda versions: None)) == []
    assert all(
        sum(item["id"] == shared for item in RAW_ENTRIES) == len(VERSIONS)
        for shared in SHARED_LABEL_IDS
    )


def test_repeat_check_catches_a_closing_that_reuses_the_opening_id_as_approved() -> None:
    """The reproduced case: it used to be dropped silently and every other check stayed green."""

    def edit(versions: list[dict[str, Any]]) -> None:
        closing = versions[0]["closing"]
        closing["id"] = versions[0]["opening"]["id"]
        closing["status"] = "approved"

    mutated = _mutated(edit)
    problems = _repeat_problems(mutated)
    opening_id = VERSIONS[0]["opening"]["id"]
    assert f"repeated_not_shared:{opening_id}" in problems
    assert f"repeated_differs_status:{opening_id}" in problems
    # The old collector kept only the first entry, so the approved closing disappeared.
    kept: dict[str, dict[str, str]] = {}
    for item in mutated:
        kept.setdefault(item["id"], item)
    assert all(item["status"] == "pending" for item in kept.values())
    assert not all(item["status"] == "pending" for item in mutated)


def test_repeat_check_catches_the_same_id_with_different_text() -> None:
    def edit(versions: list[dict[str, Any]]) -> None:
        versions[1]["frames"][0]["label"]["text"] = "Nhờ ai đó"

    problems = _repeat_problems(_mutated(edit))
    assert f"repeated_differs_text:{PREFIX}lua-nho-nguoi" in problems


def test_repeat_check_catches_a_different_digest_on_a_shared_label() -> None:
    def edit(versions: list[dict[str, Any]]) -> None:
        versions[1]["frames"][1]["label"]["digest"] = "0" * 64

    assert f"repeated_differs_digest:{PREFIX}lua-tu-lam" in _repeat_problems(_mutated(edit))


def test_repeat_check_catches_a_shared_label_with_a_different_status() -> None:
    def edit(versions: list[dict[str, Any]]) -> None:
        versions[1]["frames"][2]["label"]["status"] = "approved"

    assert f"repeated_differs_status:{PREFIX}lua-cho-khac" in _repeat_problems(_mutated(edit))


def test_repeat_check_catches_an_identical_copy_outside_the_common_labels() -> None:
    def edit(versions: list[dict[str, Any]]) -> None:
        versions[1]["closing"] = deepcopy(versions[0]["closing"])

    closing_id = VERSIONS[0]["closing"]["id"]
    assert _repeat_problems(_mutated(edit)) == [f"repeated_not_shared:{closing_id}"]
