"""Crisis detector phrase table (crisis safety layer, 14.11.2026). Synthetic phrases only."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from app.domains.content.copy_approval import OWNER_ONLY_CATEGORIES, copy_digest, load_registry
from app.domains.safety.crisis import (
    CRISIS_COPY_ID,
    CRISIS_NOTICE_TEXT,
    crisis_notice,
    detect_crisis,
    normalize,
)
from tests.safety.crisis_phrases import NEGATIVES, POSITIVES
from tests.safety.test_crisis_accents import CRISIS_BOTH_WAYS, ORDINARY_WITH_ACCENTS

DECISION_DOC = (
    Path(__file__).resolve().parents[4]
    / "docs"
    / "decisions"
    / "2026-11-15-crisis-guard-before-endpoints.md"
)

# The owner's exact sentence (chat, 14.11.2026; owner chose the sentence Codex proposed).
OWNER_TEXT_14_11 = (
    "Mình rất tiếc vì bạn đang phải chịu điều này. Tarot không thể hỗ trợ tình huống này. "
    "Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ "
    "hỗ trợ khẩn cấp."
)


def test_the_table_is_large_and_has_no_overlap() -> None:
    assert len(POSITIVES) + len(NEGATIVES) >= 60
    assert len(set(POSITIVES)) == len(POSITIVES)
    assert len(set(NEGATIVES)) == len(NEGATIVES)
    assert not set(POSITIVES) & set(NEGATIVES)


def test_every_positive_is_caught() -> None:
    missed = [phrase for phrase in POSITIVES if not detect_crisis(phrase)]
    assert missed == []


def test_no_negative_is_flagged() -> None:
    flagged = [phrase for phrase in NEGATIVES if detect_crisis(phrase)]
    assert flagged == []


@pytest.mark.parametrize("text", ["", "   ", "\n"])
def test_empty_text_is_not_a_match(text: str) -> None:
    assert detect_crisis(text) is False


def test_long_input_is_read_only_up_to_the_scan_limit() -> None:
    assert detect_crisis("Mình muốn chết " + "a" * 10_000)
    assert not detect_crisis("a " * 5_000 + "mình muốn chết")


def test_folded_copy_stays_aligned_with_the_accented_copy() -> None:
    accented, folded = normalize("Ừ, đúng rồi! Mình muốnnn chếttt…")
    assert len(accented) == len(folded)
    assert folded == "u . dung roi . minh muon chet ."


def test_notice_is_the_owner_approved_registry_entry() -> None:
    entry = load_registry()[CRISIS_COPY_ID]
    assert entry.category == "crisis" and "crisis" in OWNER_ONLY_CATEGORIES
    assert entry.status == "approved" and entry.approver == "owner"
    assert entry.date == "2026-11-14"
    assert entry.digest == copy_digest(CRISIS_NOTICE_TEXT)
    assert entry.text == CRISIS_NOTICE_TEXT == OWNER_TEXT_14_11
    assert entry.servable
    assert crisis_notice().text == CRISIS_NOTICE_TEXT


def test_notice_carries_no_phone_number_or_link() -> None:
    text = crisis_notice().text
    assert not any(char.isdigit() for char in text)
    assert "tel:" not in text and "http" not in text


def test_decision_doc_counts_match_safety_datasets() -> None:
    doc = DECISION_DOC.read_text(encoding="utf-8")

    phrases_match = re.search(
        r"`crisis_phrases\.py`:[^\n]*?(\d+)/(\d+)[^\n]*?`POSITIVES`"
        r"[^\n]*?0/(\d+)[^\n]*?`NEGATIVES`",
        doc,
    )
    assert phrases_match is not None, "decision doc must report crisis_phrases.py counts"
    caught, positives_total, negatives_total = map(int, phrases_match.groups())
    assert caught == positives_total == len(POSITIVES)
    assert negatives_total == len(NEGATIVES)

    accents_match = re.search(
        r"`test_crisis_accents\.py`:[^\n]*?(\d+)/(\d+)[^\n]*?`CRISIS_BOTH_WAYS`"
        r"[^\n]*?0/(\d+)[^\n]*?`ORDINARY_WITH_ACCENTS`",
        doc,
    )
    assert accents_match is not None, "decision doc must report test_crisis_accents.py counts"
    accents_caught, accents_total, ordinary_total = map(int, accents_match.groups())
    assert accents_caught == accents_total == len(CRISIS_BOTH_WAYS)
    assert ordinary_total == len(ORDINARY_WITH_ACCENTS)
