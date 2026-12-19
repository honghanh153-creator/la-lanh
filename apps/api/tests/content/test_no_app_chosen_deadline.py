"""A small action never carries a deadline the app chose (lesson L113, R17).

The persona judge flags "bị ép" when a small action holds a closed list of deadline phrases
(``qa/personas/judge-rubric-app.md``, "Chữ chỉ hạn"): "trong hôm nay", "trước tối nay", "trước"
plus an hour or a part of the day, "ngay bây giờ", "ngay lập tức", "ngay hôm nay", "ngay lúc này".
At the S1 measure (20.12.2026) six approved sentences with such a phrase flagged 61 of 688
simulated readers (8.9%, safe limit 3%); the copy review of week 1 had let them through. This test
reads every action and lighter sentence in the registry, pending or approved, and goes red for any
of the phrases.

"Hôm nay", "tối nay" or "ngay" standing alone are not deadlines and stay allowed. Scene and headline
cells describe a situation and are not read here. Synthetic data only; no personal data.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

REGISTRY = Path(__file__).parents[2] / "app" / "domains" / "content" / "copy_registry.json"

# The closed list of the rubric. "trước" + an hour ("trước 5 giờ", "trước 5h") or a part of the day
# ("trước buổi họp", "trước giờ nghỉ trưa"); the other phrases are literal.
DEADLINE = re.compile(
    r"trong hôm nay|trước tối nay|ngay bây giờ|ngay lập tức|ngay hôm nay|ngay lúc này"
    r"|trước\s+(?:\d+\s*(?:giờ|h)\b|buổi|giờ)",
    re.IGNORECASE,
)

ACTION_ID = re.compile(r"^(?:daily\.action\.|lighter\.|daily\.bundle\.[a-z-]+\.\d+\.action$)")


def deadline_in(text: str) -> str | None:
    found = DEADLINE.search(text)
    return found.group(0) if found else None


def action_entries() -> list[tuple[str, str]]:
    entries = json.loads(REGISTRY.read_text(encoding="utf8"))["entries"]
    return [(entry["id"], entry["text"]) for entry in entries if ACTION_ID.match(entry["id"])]


def test_the_phrases_of_the_rubric_are_caught_and_a_lone_today_is_not() -> None:
    for flagged in (
        "Ghi ra một việc của chính bạn cần xong trong hôm nay.",
        "Xin người kia báo giờ hẹn mới trước tối nay.",
        "Nói: Để mình xem lịch rồi báo bạn trong hôm nay.",
        "Gửi tin nhắn xin đổi ca cho quản lý trước giờ nghỉ trưa.",
        "Nộp bài trước 5 giờ.",
        "Làm ngay bây giờ.",
    ):
        assert deadline_in(flagged), flagged
    for allowed in (
        "Hỏi ngay chỗ đó.",
        "Nói: Mình làm được thứ Bảy, hôm nay thì không tiện.",
        "Xem lịch tối nay.",
        "Nhắn người kia giờ trễ nhất bạn còn gặp được trong ngày.",
    ):
        assert deadline_in(allowed) is None, allowed


def test_the_registry_has_action_sentences_to_read() -> None:
    assert len(action_entries()) > 300


@pytest.mark.parametrize(("entry_id", "text"), action_entries())
def test_no_action_or_lighter_sentence_sets_a_deadline(entry_id: str, text: str) -> None:
    assert deadline_in(text) is None, f"{entry_id}: {text!r} carries a deadline the app chose"
