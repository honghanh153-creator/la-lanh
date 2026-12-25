"""Approving, revising or withdrawing a takeaway changes the Daily renderer identity (AC04).

The explanation of a Daily card ends with the served takeaway, so a takeaway that Codex approves
changes rendered text. ``daily_content_fingerprint`` (in the renderer version, and so in the
revision identity) must change with it, or an accepted plan replayed after the approval would
show other text under the same revision (#1299 review, P1).

Synthetic registry states only; no personal data.
"""

from __future__ import annotations

import json

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import copy_digest, parse_registry
from app.domains.readings.daily_psychology import DAILY_ISSUES, daily_content_fingerprint
from app.domains.readings.takeaway_variants import (
    ROAST_TAKEAWAY_PREFIX,
    TAKEAWAY_PREFIX,
    roast_takeaway_id,
    takeaway_id,
)

ISSUE = DAILY_ISSUES[0].key


def _use(
    monkeypatch: pytest.MonkeyPatch,
    approved: set[str],
    *,
    revised: dict[str, str] | None = None,
    pending_text: dict[str, str] | None = None,
) -> None:
    """The checked-in registry with exactly ``approved`` takeaways approved (in memory only).

    Every other takeaway is forced pending with its record cleared, so the real registry state
    never decides the result. ``revised`` swaps the text of an approved entry (digest follows);
    ``pending_text`` swaps the text of a pending one.
    """

    revised = revised or {}
    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        if not entry["id"].startswith((TAKEAWAY_PREFIX, ROAST_TAKEAWAY_PREFIX)):
            continue
        if entry["id"] in approved:
            entry["text"] = revised.get(entry["id"], entry["text"])
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
        else:
            entry["text"] = (pending_text or {}).get(entry["id"], entry["text"])
            entry["status"] = "pending"
            for field in ("approver", "date", "digest"):
                entry.pop(field, None)
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def test_approving_a_takeaway_changes_the_fingerprint(monkeypatch: pytest.MonkeyPatch) -> None:
    _use(monkeypatch, set())
    pending = daily_content_fingerprint()
    _use(monkeypatch, {takeaway_id(ISSUE, 2)})
    assert daily_content_fingerprint() != pending


def test_revising_an_approved_takeaway_changes_the_fingerprint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    entry_id = takeaway_id(ISSUE, 2)
    _use(monkeypatch, {entry_id})
    before = daily_content_fingerprint()
    _use(monkeypatch, {entry_id}, revised={entry_id: "Một câu khác hẳn, đã sửa lại."})
    assert daily_content_fingerprint() != before


def test_withdrawing_an_approval_restores_the_fingerprint(monkeypatch: pytest.MonkeyPatch) -> None:
    _use(monkeypatch, set())
    pending = daily_content_fingerprint()
    _use(monkeypatch, {takeaway_id(ISSUE, 2), takeaway_id(ISSUE, 3)})
    both = daily_content_fingerprint()
    _use(monkeypatch, {takeaway_id(ISSUE, 2)})
    one = daily_content_fingerprint()
    _use(monkeypatch, set())
    assert daily_content_fingerprint() == pending
    assert len({pending, both, one}) == 3


def test_the_same_approved_set_gives_the_same_fingerprint(monkeypatch: pytest.MonkeyPatch) -> None:
    ids = {takeaway_id(ISSUE, 2), takeaway_id(DAILY_ISSUES[1].key, 4)}
    _use(monkeypatch, ids)
    first = daily_content_fingerprint()
    _use(monkeypatch, set(reversed(sorted(ids))))
    assert daily_content_fingerprint() == first


def test_a_pending_takeaway_leaves_the_fingerprint_where_it_was(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """While every variant is pending, today's revision identity stays put."""

    _use(monkeypatch, set())
    first = daily_content_fingerprint()
    _use(
        monkeypatch,
        set(),
        pending_text={takeaway_id(ISSUE, 2): "Một câu nháp khác, vẫn chờ duyệt."},
    )
    assert daily_content_fingerprint() == first


def test_approving_the_roast_sentence_changes_the_fingerprint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """With the direct sentence approved and its Roast pair pending, a Roast reader gets the old
    jab; approving the pair changes that same explanation, so the identity must change with it
    (#1299 review, round 2)."""

    direct = takeaway_id(ISSUE, 2)
    roast = roast_takeaway_id(ISSUE, 2)
    _use(monkeypatch, {direct})
    direct_only = daily_content_fingerprint()
    _use(monkeypatch, {direct, roast})
    both = daily_content_fingerprint()
    assert both != direct_only
    _use(monkeypatch, {roast})
    assert daily_content_fingerprint() not in {direct_only, both}
    _use(monkeypatch, {direct})
    assert daily_content_fingerprint() == direct_only


def test_revising_or_withdrawing_a_roast_sentence_changes_the_fingerprint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    direct = takeaway_id(ISSUE, 3)
    roast = roast_takeaway_id(ISSUE, 3)
    _use(monkeypatch, {direct, roast})
    before = daily_content_fingerprint()
    _use(monkeypatch, {direct, roast}, revised={roast: "Một câu Roast khác, đã sửa lại."})
    revised = daily_content_fingerprint()
    assert revised != before
    _use(monkeypatch, {direct})
    withdrawn = daily_content_fingerprint()
    assert withdrawn not in {before, revised}


def test_a_pending_roast_sentence_leaves_the_fingerprint_where_it_was(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    roast = roast_takeaway_id(ISSUE, 2)
    _use(monkeypatch, {takeaway_id(ISSUE, 2)})
    first = daily_content_fingerprint()
    _use(
        monkeypatch,
        {takeaway_id(ISSUE, 2)},
        pending_text={roast: "Một câu Roast nháp khác, vẫn chờ duyệt."},
    )
    assert daily_content_fingerprint() == first


def test_the_rotation_rule_is_not_a_pinned_copy_table() -> None:
    """The rule text is not copy: a name like ``TAKEAWAY_ROTATION_RULE`` in the Daily module would
    be hashed into the fallback approval and turn CI red (author check 22.12, #1299)."""

    from app.domains.readings import daily_psychology
    from scripts import fallback_approval

    tables = fallback_approval.module_tables(daily_psychology)
    assert not [name for name in tables if name.endswith("TAKEAWAY_ROTATION_RULE")]
    pinned = json.loads(fallback_approval.APPROVAL.read_text(encoding="utf-8"))
    assert fallback_approval.current()["daily"]["tables"] == pinned["approved"]["daily"]["tables"]
