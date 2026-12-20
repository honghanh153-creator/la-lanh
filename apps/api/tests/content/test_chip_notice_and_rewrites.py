"""Rewrites after Codex's 15.12 / 02.12 rejects, and the chip notice drafts (#703, #1122, #707).

Codex rejected six sentences (batches 2026-12-02 and 2026-12-15). Each was rewritten once and stays
pending until the next batch. A rejected sentence must not come back, and the two chip notice
sentences from the 15.12 draft sit in the registry as pending privacy copy: privacy text is the
owner's to approve, so a pending line is never served.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

from app.domains.content.copy_approval import CopyEntry, load_registry, registry_problems

REJECTED_TEXTS = (
    "Viết ra giấy phần việc bạn không nhận được, giữ cho riêng mình.",
    "Ghi ra giấy kết quả cách cũ đang cho bạn trong tuần này.",
    "Chọn một đoạn trong bản nháp mà bạn thấy chưa ổn nhất rồi đánh dấu lại.",
    "Khi bài tập dở nhiều trước tuần thi.",
    "Khi bản nháp bài nhóm đủ ý mà chưa gửi.",
    "Đang đi học",
)
REWRITTEN_IDS = (
    "lighter.alone.avoid-small-conflict.01",
    "lighter.alone.defend-old-choice.01",
    "lighter.alone.specific-feedback.01",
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


def test_each_rewrite_waits_for_the_next_batch() -> None:
    entries = _entries()
    for entry_id in REWRITTEN_IDS:
        assert entries[entry_id].status == "pending", entry_id


def test_chip_notice_drafts_are_pending_privacy_copy() -> None:
    entries = _entries()
    for entry_id in NOTICE_IDS:
        entry = entries[entry_id]
        assert entry.category == "privacy" and entry.status == "pending", entry_id
        assert not entry.approver
    assert registry_problems(load_registry()) == []
