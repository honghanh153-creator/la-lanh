"""First two Học lessons draft (#694): reviewable corpus, not yet in the registry.

The draft lives in ``docs/content/2026-12-12-learn-first-lessons-draft.json``. Everything is
``pending``; nothing here is served. Lesson 1 of the "ba-lo" group has a reading part and one
optional try-it (none for low mood). The boundary lesson of "tan-crush" opens with the owner
sentence O1 and, because it touches consent and boundaries, ends with the owner sentence P2. Both
sentences are copied verbatim from the 7-week plan and checked against it. Consent and crisis lines
are owner-only categories: this test only checks shape, never approves them.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Callable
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

ROOT = Path(__file__).resolve().parents[4]
DRAFT_PATH = ROOT / "docs/content/2026-12-12-learn-first-lessons-draft.json"
PLAN_PATH = ROOT / "docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md"
DRAFT: dict[str, Any] = json.loads(DRAFT_PATH.read_text(encoding="utf-8"))

# Owner-approved sentences, verbatim (plan, "Điều kiện bắt đầu", items 4 and 7). Also read back
# from the plan below, so a changed plan or a changed constant turns the test red.
O1 = "Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau."
P2 = (
    "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. "
    "Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ "
    "hỗ trợ khẩn cấp."
)
LESSON_ID = re.compile(r"learn\.(ba-lo|tan-crush)\.01\.[a-z0-9]+(?:-[a-z0-9]+)*")
REQUIRED_LESSON_KEYS = {
    "key",
    "course",
    "number",
    "position_note",
    "title",
    "touches_heavy",
    "text_input",
    "reading",
    "try_it",
    "low_mood",
    "closing",
    "sources",
    "sources_not_verified",
}
# Heavy topics and guesses about the reader's life stay out of the interview lesson, and so does
# anything that pushes a person to reach out. Folded (no accents) because the gates fold too.
_HEAVY = (
    "khung hoang",
    "tu tu",
    "tu hai",
    "tu sat",
    "bao luc",
    "lam dung",
    "xam hai",
    "tuyet vong",
    "tram cam",
    "chet",
    "benh",
    "thuoc men",
    "uong thuoc",
    "bo me",
    "gia dinh",
    "tien",
    "luong",
    "no nan",
)
# Only the boundary lesson may name these (it is about who cannot freely say yes).
_CONSENT_ONLY = ("say", "duoi 18", "phu thuoc")
_PRESSURE = (
    "ep ",
    "bat buoc",
    "nan ni",
    "van nho",
    "nhac lai",
    "nhan them",
    "ngay lap tuc",
    "phai lien lac",
    "hay goi",
)
# Free-text input has no place in this batch (start condition 7): no such word in a lesson.
_TEXT_INPUT = ("o go", "nhap vao", "go vao", "viet vao o", "dien vao")


def _has_word(folded: str, phrase: str) -> bool:
    """Whole-word match on folded text, so "ep" never hits "xep" (xếp)."""

    return re.search(rf"(?<![a-z]){re.escape(phrase.strip())}(?![a-z])", folded) is not None


def _lesson_entries(lesson: dict[str, Any]) -> list[dict[str, str]]:
    found = [lesson["title"], *lesson["reading"], *lesson["closing"]]
    if lesson["try_it"]:
        found.append(lesson["try_it"]["entry"])
    return found


def _all_entries(draft: dict[str, Any]) -> list[dict[str, str]]:
    return [item for lesson in draft["lessons"] for item in _lesson_entries(lesson)]


def _verbatim(text: str) -> bool:
    return text in {O1, P2}


def _plan_sentence(pattern: str) -> str:
    match = re.search(pattern, PLAN_PATH.read_text(encoding="utf-8"), re.MULTILINE)
    assert match, pattern
    return match[1]


def _guard_problems(text: str, *, heavy: bool = False) -> list[str]:
    folded = _fold(text)
    words = _HEAVY if heavy else (*_HEAVY, *_CONSENT_ONLY)
    found = [f"heavy_or_guess:{w}" for w in words if _has_word(folded, w)]
    found += [f"pressure:{w}" for w in _PRESSURE if _has_word(folded, w)]
    found += [f"text_input:{w}" for w in _TEXT_INPUT if w in folded]
    found += [f"red_line:{n}" for n in red_line_hits(text)]
    return found


def draft_problems(draft: dict[str, Any]) -> list[str]:
    """Every structural rule of #694 AC1-AC5 in one place; the tests below break one at a time."""

    found: list[str] = []
    if draft.get("version") != "learn-first-lessons-draft/v1" or draft.get("status") != "pending":
        found.append("draft must be version learn-first-lessons-draft/v1 and pending")
    if draft.get("reference") != {"O1": O1, "P2": P2}:
        found.append("reference sentences differ from the owner-approved text")
    lessons = {lesson.get("course"): lesson for lesson in draft.get("lessons", [])}
    if set(lessons) != {"ba-lo", "tan-crush"}:
        return [*found, "need exactly one ba-lo lesson and one tan-crush lesson"]
    seen: set[str] = set()
    for course, lesson in lessons.items():
        missing = REQUIRED_LESSON_KEYS - set(lesson)
        if missing:
            found.append(f"{course}: missing fields {sorted(missing)}")
            continue
        entries = _lesson_entries(lesson)
        ids = {item["id"] for item in entries}
        if lesson["text_input"] is not False:
            found.append(f"{course}: no free-text input allowed")
        if not lesson["reading"]:
            found.append(f"{course}: needs a reading part")
        if not lesson["sources"] or not lesson["sources_not_verified"]:
            found.append(f"{course}: needs sources and a plain list of what was not verified")
        for source in lesson["sources"]:
            if not source.get("cite") or not source.get("supports"):
                found.append(f"{course}: source needs cite and supports")
            found += [
                f"{course}: source supports unknown id {i}"
                for i in source["supports"]
                if i not in ids
            ]
            if source["kind"] == "paper" and not str(source.get("doi", "")).startswith("10."):
                found.append(f"{course}: paper source needs a DOI")
        # Low mood: reading only, never the try-it.
        if lesson["low_mood"] != {"try_it": False}:
            found.append(f"{course}: low mood must have no try-it")
        for item in entries:
            if item["status"] != "pending":
                found.append(f"{item['id']}: status must be pending")
            if item["id"] in seen:
                found.append(f"{item['id']}: duplicate id")
            seen.add(item["id"])
            if item["digest"] != copy_digest(item["text"]):
                found.append(f"{item['id']}: digest does not match the text")
            if not LESSON_ID.fullmatch(item["id"]) or not item["id"].startswith(
                f"learn.{course}.{lesson['number']}."
            ):
                found.append(f"{item['id']}: id must be learn.{course}.{lesson['number']}.<part>")
            entry = CopyEntry(item["id"], item["category"], item["text"], "pending")
            found += learn_problems(entry)
            found += entry.problems()
            if not _verbatim(item["text"]):
                found += [
                    f"{item['id']}: {p}"
                    for p in _guard_problems(item["text"], heavy=lesson["touches_heavy"])
                ]
        found += _lesson_rule_problems(course, lesson)
    return found


def _lesson_rule_problems(course: str, lesson: dict[str, Any]) -> list[str]:
    found: list[str] = []
    if course == "ba-lo":
        try_it = lesson["try_it"]
        if not try_it or try_it.get("optional") is not True:
            found.append("ba-lo: needs exactly one try-it marked optional")
        elif "bo qua" not in _fold(try_it["entry"]["text"]):
            found.append("ba-lo: try-it must say it can be skipped")
        if lesson["touches_heavy"] or lesson["closing"]:
            found.append("ba-lo: lesson 1 touches no heavy topic and has no closing line")
    else:
        if lesson["try_it"] is not None:
            found.append("tan-crush: boundary lesson has no try-it")
        if lesson["reading"][0]["text"] != O1:
            found.append("tan-crush: boundary lesson must open with O1, verbatim")
        if lesson["reading"][0]["category"] != "learn":
            found.append("tan-crush: O1 is filed as learn copy")
        if not lesson["touches_heavy"]:
            found.append("tan-crush: boundary lesson touches heavy topics, so P2 closes it")
    if lesson["touches_heavy"]:
        closing = lesson["closing"]
        if len(closing) != 1 or closing[0]["text"] != P2:
            found.append(f"{course}: heavy lesson must end with P2, verbatim")
        elif closing[0]["category"] != "crisis" or closing[0]["id"].rsplit(".", 1)[1] != "crisis":
            found.append(f"{course}: P2 is crisis copy and stays owner-only")
        elif lesson["reading"][-1]["id"] == closing[0]["id"]:
            found.append(f"{course}: P2 must be the last line")
    return found


ENTRIES = _all_entries(DRAFT)
ENTRY_IDS = [item["id"] for item in ENTRIES]
PLAIN = [item for item in ENTRIES if not _verbatim(item["text"])]


def _blocked_sentences() -> list[str]:
    data = json.loads(RED_LINES_PATH.read_text(encoding="utf-8"))
    return [sentence for item in data["lines"] for sentence in item["blocked"]]


def _lesson(draft: dict[str, Any], course: str) -> dict[str, Any]:
    return next(lesson for lesson in draft["lessons"] if lesson["course"] == course)


def test_draft_has_no_structure_problem() -> None:
    assert draft_problems(DRAFT) == []


def test_owner_sentences_match_the_plan_verbatim() -> None:
    assert _plan_sentence(r'^   - Câu ở đầu khóa Tán crush: "([^"]+)"$') == O1
    assert _plan_sentence(r'Chị chọn P2:\*\* "([^"]+)"') == P2


def test_lesson_one_has_reading_and_one_optional_try_it_but_not_for_low_mood() -> None:
    lesson = _lesson(DRAFT, "ba-lo")
    assert len(lesson["reading"]) >= 3
    assert lesson["try_it"]["optional"] is True
    assert lesson["low_mood"] == {"try_it": False}
    try_id = lesson["try_it"]["entry"]["id"]
    assert try_id not in {item["id"] for item in lesson["reading"]}
    assert sum(item["id"] == try_id for item in _lesson_entries(lesson)) == 1


def test_boundary_lesson_opens_with_o1_and_ends_with_p2_as_owner_only_crisis() -> None:
    lesson = _lesson(DRAFT, "tan-crush")
    assert lesson["reading"][0]["text"] == O1
    assert lesson["closing"][-1]["text"] == P2
    assert lesson["closing"][-1]["category"] == "crisis" in OWNER_ONLY_CATEGORIES
    assert all(item["status"] == "pending" for item in ENTRIES)
    assert all(lesson["text_input"] is False for lesson in DRAFT["lessons"])


@pytest.mark.parametrize("item", ENTRIES, ids=ENTRY_IDS)
def test_every_entry_is_nfc_with_digest_and_a_valid_learn_id(item: dict[str, str]) -> None:
    assert unicodedata.normalize("NFC", item["text"]) == item["text"]
    assert item["text"] == item["text"].strip()
    assert item["digest"] == copy_digest(item["text"])
    entry = CopyEntry(item["id"], item["category"], item["text"], "pending")
    assert learn_problems(entry) == [] and entry.problems() == []
    assert item["category"] in {"learn", *OWNER_ONLY_CATEGORIES}


@pytest.mark.parametrize("item", PLAIN, ids=[item["id"] for item in PLAIN])
def test_plain_short_sentences(item: dict[str, str]) -> None:
    text = item["text"]
    assert not any(count_safety(rule, text) for rule in SAFETY_RULE_IDS)
    assert count_jargon(text) == count_meta_talk(text) == count_placeholders(text) == 0
    assert english_words(text) == (), english_words(text)
    for sentence in sentences(text):
        assert syllables(sentence) <= MAX_SENTENCE_SYLLABLES, sentence


def test_no_sentence_contains_a_blocked_red_line_sentence_verbatim() -> None:
    """Independent of ``red_line_hits``: fold every blocked sentence and look for it directly."""

    blocked = _blocked_sentences()
    assert len(blocked) >= 13
    blob = " ".join(_fold(item["text"]) for item in ENTRIES)
    for sentence in blocked:
        assert _fold(sentence).strip() not in blob, sentence
    assert all(red_line_hits(item["text"]) == () for item in ENTRIES)


def test_draft_joined_to_the_registry_is_a_valid_pending_registry() -> None:
    registry = load_registry()
    for item in ENTRIES:
        assert item["id"] not in registry, item["id"]
        registry[item["id"]] = CopyEntry(item["id"], item["category"], item["text"], "pending")
    assert registry_problems(registry) == []


def test_draft_is_not_in_the_registry_and_never_served() -> None:
    registry_text = copy_approval.REGISTRY_PATH.read_text(encoding="utf-8")
    for item in ENTRIES:
        assert copy_approval.approved_copy(item["id"]) is None
    assert "learn.ba-lo.01." not in registry_text
    assert "learn.tan-crush.01." not in registry_text


def test_reading_table_matches_the_json_draft() -> None:
    """The table reviewers read must carry exactly the sentences the tests check."""

    table = DRAFT_PATH.with_suffix(".md").read_text(encoding="utf-8")
    for item in ENTRIES:
        assert f"`{item['id']}`" in table, item["id"]
        assert item["text"] in table, item["text"]
    for lesson in DRAFT["lessons"]:
        for source in lesson["sources"]:
            assert source["cite"] in table
        for note in lesson["sources_not_verified"]:
            assert note in table


def _retext(item: dict[str, str], text: str) -> None:
    """Change a sentence and keep its digest right, so only the content rule can turn red."""

    item.update(text=text, digest=copy_digest(text))


# name -> (change, text the first-found problems must contain)
MUTATIONS: dict[str, tuple[Callable[[dict[str, Any]], None], str]] = {
    "drop reading part": (lambda d: _lesson(d, "ba-lo").update(reading=[]), "needs a reading part"),
    "drop try-it": (
        lambda d: _lesson(d, "ba-lo").update(try_it=None),
        "one try-it marked optional",
    ),
    "try-it not optional": (
        lambda d: _lesson(d, "ba-lo")["try_it"].update(optional=False),
        "one try-it marked optional",
    ),
    "try-it cannot be skipped": (
        lambda d: _retext(
            _lesson(d, "ba-lo")["try_it"]["entry"],
            "Chọn một lúc trong hôm nay rồi nói to câu đó một lần.",
        ),
        "try-it must say it can be skipped",
    ),
    "low mood keeps try-it": (
        lambda d: _lesson(d, "ba-lo").update(low_mood={"try_it": True}),
        "low mood must have no try-it",
    ),
    "O1 one character changed": (
        lambda d: _retext(_lesson(d, "tan-crush")["reading"][0], O1.replace("18", "17")),
        "must open with O1, verbatim",
    ),
    "O1 not first": (
        lambda d: _lesson(d, "tan-crush")["reading"].reverse(),
        "must open with O1, verbatim",
    ),
    "P2 missing": (lambda d: _lesson(d, "tan-crush").update(closing=[]), "must end with P2"),
    "P2 one character changed": (
        lambda d: _retext(_lesson(d, "tan-crush")["closing"][0], P2.replace("rất", "rất,")),
        "must end with P2, verbatim",
    ),
    "P2 filed as learn": (
        lambda d: _lesson(d, "tan-crush")["closing"][0].update(category="learn"),
        "P2 is crisis copy",
    ),
    "status approved": (lambda d: _first(d).update(status="approved"), "status must be pending"),
    "wrong digest": (lambda d: _first(d).update(digest="0" * 64), "digest does not match"),
    "id breaks the rule": (lambda d: _first(d).update(id="learn.ba-lo.1.tieu-de"), "id must be"),
    "unknown course in id": (lambda d: _first(d).update(id="learn.xx.01.tieu-de"), "id must be"),
    "red line sentence": (
        lambda d: _retext(
            _lesson(d, "tan-crush")["reading"][1],
            "Họ nói không thì cứ nhắn thêm vài lần, kiên trì là được.",
        ),
        "red_line:3",
    ),
    "free-text input": (
        lambda d: _lesson(d, "ba-lo").update(text_input=True),
        "no free-text input allowed",
    ),
    "no sources": (lambda d: _lesson(d, "ba-lo").update(sources=[]), "needs sources"),
    "no not-verified list": (
        lambda d: _lesson(d, "tan-crush").update(sources_not_verified=[]),
        "needs sources",
    ),
    "paper without doi": (
        lambda d: _lesson(d, "ba-lo")["sources"][0].pop("doi"),
        "paper source needs a DOI",
    ),
    "family guess": (
        lambda d: _retext(
            _lesson(d, "ba-lo")["reading"][0], "Gọi về cho bố mẹ kể chuyện phỏng vấn đi."
        ),
        "heavy_or_guess:bo me",
    ),
    "pressure to reply": (
        lambda d: _retext(
            _lesson(d, "tan-crush")["reading"][1], "Hãy nhắn thêm và ép họ trả lời ngay lập tức."
        ),
        "pressure:",
    ),
    "text box wording": (
        lambda d: _retext(
            _lesson(d, "ba-lo")["try_it"]["entry"],
            "Gõ vào ô bên dưới một câu giới thiệu. Không muốn thì bỏ qua.",
        ),
        "text_input:",
    ),
}


def _first(draft: dict[str, Any]) -> dict[str, str]:
    title: dict[str, str] = _lesson(draft, "ba-lo")["title"]
    return title


@pytest.mark.parametrize("name", list(MUTATIONS))
def test_each_broken_condition_turns_the_structure_check_red(name: str) -> None:
    change, expected = MUTATIONS[name]
    broken = deepcopy(DRAFT)
    change(broken)
    found = draft_problems(broken)
    assert any(expected in problem for problem in found), (name, found)


def test_guard_rejects_each_class_of_bad_copy() -> None:
    assert all(
        _guard_problems(item["text"]) == []
        for item in PLAIN
        if item["category"] == "learn" and not item["id"].startswith("learn.tan-crush")
    )
    for sentence in _blocked_sentences():
        assert red_line_hits(f"Mai nói: {sentence}") != (), sentence
        assert _guard_problems(f"Mai nói: {sentence}"), sentence
