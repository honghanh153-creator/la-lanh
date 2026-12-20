"""The light way out of a work-pressure card never asks the reader to contact anyone (#1119 AC2).

A boss-pressure card and a shift-worker card are served under a Daily issue
(``docs/content/2026-12-11-boss-pressure-daily-draft.json`` and the shift-worker draft). The
light action next to such a card is the issue's own light slot (``lighter.issue.<issue>.<nn>``).
#1119 AC2 asks for a way out that needs no message, no call and no answer to anyone, and #1118 AC2
asks for no blame for being tired. Both are checked here on the sentences themselves, pending or
approved, so a rewritten light sentence cannot bring a contact verb or a push back in.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

import pytest

from app.domains.content.copy_approval import load_registry
from app.domains.readings.lighter_action import ISSUE_LIGHT_CATALOG, ISSUE_LIGHT_PREFIX, light_slots

ROOT = Path(__file__).resolve().parents[4] / "docs/content"
DRAFTS = ("2026-12-11-boss-pressure-daily-draft.json", "2026-12-11-shift-worker-daily-draft.json")
ISSUES = sorted(
    {
        bundle["issue"]
        for name in DRAFTS
        for bundle in json.loads((ROOT / name).read_text(encoding="utf-8"))["bundles"]
    }
)
REGISTRY = load_registry()

# Accented words, whole-word on the NFC text: folding would make "hơi" (a breath) look like "hỏi"
# (to ask). A way out never asks the reader to reach anyone, answer anyone, face the source of the
# pressure again, or take a decision (#1119 AC2), and never blames tiredness (#1118).
_CONTACT_OR_PUSH = (
    "nhắn",
    "gọi",
    "nói",
    "hỏi",
    "gửi",
    "báo",
    "xin",
    "trả lời",
    "đối đầu",
    "gặp",
    "phải",
    "bắt buộc",
    "lười",
    "yếu đuối",
    "tại bạn",
)


def _has_word(text: str, phrase: str) -> bool:
    return (
        re.search(
            rf"(?<!\w){re.escape(phrase)}(?!\w)", unicodedata.normalize("NFC", text).casefold()
        )
        is not None
    )


def _slots(issue: str) -> list[tuple[str, str, str]]:
    return [(entry_id, digest, shape) for entry_id, digest, shape in light_slots(issue)]


def test_the_work_pressure_cards_cover_ten_issues_each_with_light_slots() -> None:
    assert len(ISSUES) == 10
    for issue in ISSUES:
        assert issue in ISSUE_LIGHT_CATALOG
        assert len(_slots(issue)) == 2, issue


@pytest.mark.parametrize("issue", ISSUES)
def test_the_light_way_out_asks_for_no_contact_and_blames_nobody(issue: str) -> None:
    for entry_id, _digest, _shape in _slots(issue):
        assert entry_id.startswith(ISSUE_LIGHT_PREFIX)
        text = REGISTRY[entry_id].text
        hits = [word for word in _CONTACT_OR_PUSH if _has_word(text, word)]
        assert hits == [], (entry_id, hits)


def test_the_check_goes_red_on_a_contact_or_blame_sentence() -> None:
    for text in (
        "Nhắn cho sếp là bạn chưa xem kịp.",
        "Gọi lại cho đồng nghiệp rồi nghỉ ba phút.",
        "Bạn phải nghỉ ba phút đã.",
        "Nghỉ ba phút, đừng lười nữa.",
    ):
        assert any(_has_word(text, word) for word in _CONTACT_OR_PUSH), text
    calm = "Úp điện thoại xuống bàn, thở chậm năm hơi rồi mới cầm lại."
    assert not any(_has_word(calm, word) for word in _CONTACT_OR_PUSH)
