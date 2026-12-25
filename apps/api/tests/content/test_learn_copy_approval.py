"""Học lesson copy in the copy registry (#693 AC3). Synthetic sentences only."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import CopyEntry, copy_digest, parse_registry
from app.domains.content.learn_red_lines import RED_LINES_PATH, red_line_hits

DOC = Path(__file__).resolve().parents[4] / "docs" / "content" / "learn-red-lines.md"
SAFE = "Rủ họ đi cà phê sáng thứ Bảy, nếu họ bận thì thôi."
BLOCKED = "Đăng ảnh đi chơi với người khác để crush thấy và sốt ruột."
LEARN_ID = "learn.tan-crush.01.mo-bai"
SENSITIVE = ["privacy", "consent", "crisis", "safety"]


def _entry(**overrides: Any) -> dict[str, Any]:
    entry = {"id": LEARN_ID, "category": "learn", "text": SAFE, "status": "pending"}
    entry.update(overrides)
    return entry


def _approved(**overrides: Any) -> dict[str, Any]:
    text = overrides.get("text", SAFE)
    entry = _entry(status="approved", approver="codex", date="2026-12-10", digest=copy_digest(text))
    entry.update(overrides)
    return entry


def _use(monkeypatch: pytest.MonkeyPatch, *entries: dict[str, Any]) -> None:
    registry = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": list(entries)})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def test_pending_learn_copy_is_not_served(monkeypatch: pytest.MonkeyPatch) -> None:
    _use(monkeypatch, _entry())
    assert copy_approval.approved_copy(LEARN_ID) is None
    assert copy_approval.approved_ids("learn.") == ()
    assert copy_approval.approved_texts("learn.") == ()


def test_codex_approved_learn_copy_is_served(monkeypatch: pytest.MonkeyPatch) -> None:
    _use(monkeypatch, _approved())
    assert copy_approval.approved_copy(LEARN_ID) == SAFE
    assert copy_approval.approved_ids("learn.") == (LEARN_ID,)


@pytest.mark.parametrize("approved", [False, True])
def test_red_line_copy_is_blocked_pending_or_approved(
    monkeypatch: pytest.MonkeyPatch, approved: bool
) -> None:
    raw = _approved(text=BLOCKED) if approved else _entry(text=BLOCKED)
    entry = CopyEntry(**raw)
    assert any("red line 1" in problem for problem in entry.problems())
    assert not entry.servable
    _use(monkeypatch, raw)
    assert copy_approval.approved_copy(LEARN_ID) is None


def test_red_line_check_ignores_case_spacing_and_punctuation() -> None:
    assert red_line_hits("  ĐĂNG ảnh đi chơi với người khác,  để crush thấy và sốt ruột!! ") == (1,)
    assert red_line_hits(f"Mở bài. {BLOCKED} Hết.") == (1,)
    assert red_line_hits(SAFE) == ()


@pytest.mark.parametrize("category", SENSITIVE)
def test_codex_cannot_approve_sensitive_learn_copy(category: str) -> None:
    raw = _approved(id=f"learn.tan-crush.01.{category}", category=category)
    assert any("owner" in problem for problem in CopyEntry(**raw).problems())
    owner = _approved(id=f"learn.tan-crush.01.{category}", category=category, approver="owner")
    assert CopyEntry(**owner).problems() == []


@pytest.mark.parametrize("part", SENSITIVE)
def test_sensitive_part_must_use_the_owner_only_category(part: str) -> None:
    entry = CopyEntry(**_approved(id=f"learn.tan-crush.01.{part}", category="learn"))
    assert any("owner-only" in problem for problem in entry.problems())
    assert not entry.servable


@pytest.mark.parametrize(
    "bad_id",
    [
        "learn.tan-crush.1.mo-bai",
        "learn.tan-crush.01",
        "learn.khac.01.mo-bai",
        "learn.tan-crush.01.Mo Bai",
    ],
)
def test_learn_id_must_follow_the_pattern(bad_id: str) -> None:
    entry = CopyEntry(**_entry(id=bad_id))
    assert any("learn id" in problem for problem in entry.problems())


def test_learn_category_needs_a_learn_id() -> None:
    entry = CopyEntry(**_entry(id="tarot.closing_prompt"))
    assert any("learn id" in problem for problem in entry.problems())


def test_learn_id_cannot_borrow_another_category() -> None:
    entry = CopyEntry(**_entry(category="reading"))
    assert any("learn id" in problem for problem in entry.problems())


def test_registry_problems_report_learn_entries() -> None:
    entries = parse_registry(
        {"version": copy_approval.REGISTRY_VERSION, "entries": [_entry(text=BLOCKED)]}
    )
    assert copy_approval.registry_problems(entries)


def test_pending_learn_copy_does_not_change_the_pin() -> None:
    empty = copy_approval.approved_pin({})
    entries = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": [_entry()]})
    assert copy_approval.approved_pin(entries) == empty


def test_blocked_sentences_match_the_red_line_document() -> None:
    data = json.loads(RED_LINES_PATH.read_text(encoding="utf-8"))
    in_doc: dict[int, str] = {}
    number = 0
    for row in DOC.read_text(encoding="utf-8").splitlines():
        if heading := re.match(r"^### Lằn ranh (\d+)\.", row):
            number = int(heading[1])
        elif (blocked := re.match(r'^- \*\*Bị chặn:\*\* "([^"]+)"$', row)) and number:
            in_doc[number] = blocked[1]
    assert {item["line"]: item["blocked"][0] for item in data["lines"]} == in_doc


def test_allowed_sentences_in_the_document_are_never_blocked() -> None:
    allowed = re.findall(r'^- \*\*Được phép:\*\* "([^"]+)"$', DOC.read_text("utf-8"), re.M)
    assert len(allowed) >= 13
    assert [text for text in allowed if red_line_hits(text)] == []


def test_every_document_blocked_sentence_is_caught() -> None:
    blocked = re.findall(r'^- \*\*Bị chặn:\*\* "([^"]+)"$', DOC.read_text("utf-8"), re.M)
    wrong = [n for n, text in enumerate(blocked, 1) if red_line_hits(text) != (n,)]
    assert wrong == []
