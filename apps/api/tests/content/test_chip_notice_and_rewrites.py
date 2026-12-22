"""Rewrites after Codex's 15.12 / 02.12 rejects, and the chip notice drafts (#703, #1122, #707).

Codex rejected seven sentences (batches 2026-12-02, 2026-12-03 and 2026-12-15). Each was
rewritten once and waits for the next batch (pending, or approved with a full record).
"giữ cho riêng mình" touches privacy content (Codex, 03.12), so no alone sentence may carry it.
A rejected sentence must not come back. The two chip notice sentences from the 15.12 draft sit
in the registry as privacy copy: a pending line is never served, and approval needs its full
record (L112).

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

import pytest

from app.domains.content.copy_approval import (
    CopyEntry,
    approved_copy,
    load_registry,
    registry_problems,
)
from tests.content import copy_state

REJECTED_TEXTS = (
    "Viết ra giấy phần việc bạn không nhận được, giữ cho riêng mình.",
    "Ghi ra giấy kết quả cách cũ đang cho bạn trong tuần này.",
    "Chọn một đoạn trong bản nháp mà bạn thấy chưa ổn nhất rồi đánh dấu lại.",
    "Khi bài tập dở nhiều trước tuần thi.",
    "Khi bản nháp bài nhóm đủ ý mà chưa gửi.",
    "Đang đi học",
    "Ghi ra giấy một chỗ bạn chưa hiểu trong tin nhắn, giữ cho riêng mình.",
)
REWRITTEN_IDS = (
    "lighter.alone.avoid-small-conflict.01",
    "lighter.alone.defend-old-choice.01",
    "lighter.alone.specific-feedback.01",
    "lighter.alone.missing-context.01",
    "daily.bundle.too-many-open-loops.14.headline",
    "daily.bundle.perfect-before-start.14.headline",
    "web.chip.situation.in_school",
)
NOTICE_IDS = ("privacy.situation-chip-device-memory", "privacy.situation-chip-notice")


def _entries() -> dict[str, CopyEntry]:
    return load_registry()


def test_a_sentence_codex_rejected_is_not_back_in_the_registry() -> None:
    texts = {entry.text for entry in _entries().values()}
    assert not texts & set(REJECTED_TEXTS)


def test_each_rewrite_is_pending_or_validly_approved() -> None:
    """A valid Codex approval (full record, matching digest) must not turn this red (L112)."""

    assert copy_state.real_state_problems(REWRITTEN_IDS) == []


def test_a_pending_rewrite_is_never_served(monkeypatch: pytest.MonkeyPatch) -> None:
    pending = copy_state.registry_with_pending(REWRITTEN_IDS)
    copy_state.use_registry(monkeypatch, pending)
    for entry_id in REWRITTEN_IDS:
        assert not pending[entry_id].servable, entry_id
        assert approved_copy(entry_id) is None, entry_id


def test_chip_notice_drafts_are_privacy_copy_without_a_false_approval() -> None:
    entries = _entries()
    for entry_id in NOTICE_IDS:
        assert entries[entry_id].category == "privacy", entry_id
    assert copy_state.real_state_problems(NOTICE_IDS) == []
    assert registry_problems(load_registry()) == []


def test_a_pending_chip_notice_is_never_served(monkeypatch: pytest.MonkeyPatch) -> None:
    pending = copy_state.registry_with_pending(NOTICE_IDS)
    copy_state.use_registry(monkeypatch, pending)
    for entry_id in NOTICE_IDS:
        assert not pending[entry_id].servable, entry_id
        assert approved_copy(entry_id) is None, entry_id


def test_no_alone_sentence_carries_the_phrase_codex_sent_to_the_owner() -> None:
    for entry_id, entry in _entries().items():
        if entry_id.startswith("lighter.alone."):
            assert "giữ cho riêng mình" not in entry.text, entry_id
