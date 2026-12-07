"""The red-line list for Học lessons keeps its shape (#693). Example sentences are synthetic."""

from __future__ import annotations

import re
from collections.abc import Callable
from pathlib import Path

import pytest

from app.domains.content.copy_approval import OWNER_ONLY_CATEGORIES, text_lint_problems

DOC = Path(__file__).resolve().parents[4] / "docs" / "content" / "learn-red-lines.md"
HEADING = re.compile(r"^### Lằn ranh (\d+)\. (.+)$")
EXAMPLE = re.compile(r'^- \*\*(Bị chặn|Được phép):\*\* "([^"]+)"$')
# Topics AC1 names; each must have its own red line.
REQUIRED = ("ghen", "thử lòng", "bị từ chối", "theo dõi", "ngoại hình", "tiền", "gia đình")
# Owner-only topics (R2) must not become a red line here.
OWNER_ONLY_WORDS = ("quyền riêng tư", "đồng ý", "khủng hoảng", "an toàn")


def red_lines(text: str) -> list[tuple[int, str, dict[str, list[str]]]]:
    lines: list[tuple[int, str, dict[str, list[str]]]] = []
    for row in text.splitlines():
        if heading := HEADING.match(row):
            lines.append((int(heading[1]), heading[2], {"Bị chặn": [], "Được phép": []}))
        elif row.startswith("## ") and lines:
            break
        elif (example := EXAMPLE.match(row)) and lines:
            lines[-1][2][example[1]].append(example[2])
    return lines


def problems(text: str) -> list[str]:
    found: list[str] = []
    lines = red_lines(text)
    if [number for number, _, _ in lines] != list(range(1, len(lines) + 1)):
        found.append("red lines are not numbered 1..n")
    for number, title, examples in lines:
        for kind, sentences in examples.items():
            if len(sentences) != 1:
                found.append(f"{number}: needs exactly one '{kind}' sentence")
            found += [f"{number}: {kind} {p}" for s in sentences for p in text_lint_problems(s)]
        if examples["Bị chặn"] and examples["Bị chặn"] == examples["Được phép"]:
            found.append(f"{number}: blocked and allowed sentences are the same")
        if any(word in title.lower() for word in OWNER_ONLY_WORDS):
            found.append(f"{number}: owner-only topic")
    titles = " ".join(title.lower() for _, title, _ in lines)
    found += [f"missing red line: {topic}" for topic in REQUIRED if topic not in titles]
    return found


def test_every_red_line_has_one_blocked_and_one_allowed_sentence() -> None:
    text = DOC.read_text(encoding="utf-8")
    assert problems(text) == []
    assert len(red_lines(text)) >= len(REQUIRED)


def test_owner_only_copy_stays_out_of_the_list() -> None:
    text = DOC.read_text(encoding="utf-8")
    assert {"privacy", "consent", "crisis", "safety"} == OWNER_ONLY_CATEGORIES
    assert "do owner duyệt" in text


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (
            lambda t: t.replace('- **Được phép:** "Kể chuyện này với một người bạn tin."\n', ""),
            "7: needs exactly one 'Được phép' sentence",
        ),
        (
            lambda t: t.replace("### Lằn ranh 5. Chê ngoại hình", "### Lằn ranh 5. Chê dáng"),
            "missing red line: ngoại hình",
        ),
        (
            lambda t: t.replace(
                "### Lằn ranh 8. Gây áp lực bắt trả lời", "### Lằn ranh 8. Ép đồng ý"
            ),
            "8: owner-only topic",
        ),
        (
            lambda t: t.replace("Kể chuyện này với một người bạn tin.", "Xem vidu.test nhé."),
            "7: Được phép",
        ),
        (
            lambda t: t.replace("### Lằn ranh 13.", "### Lằn ranh 15."),
            "red lines are not numbered 1..n",
        ),
    ],
)
def test_planted_faults_go_red(change: Callable[[str], str], expected: str) -> None:
    broken = change(DOC.read_text(encoding="utf-8"))
    assert any(found.startswith(expected) for found in problems(broken))
