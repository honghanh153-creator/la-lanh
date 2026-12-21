"""Registry states for tests that follow a copy batch through pending and approved (#1183).

``scripts/codex-copy-review.mjs`` approves a batch by changing only ``copy_registry.json`` and the
approval pin. A test that pins "this entry is still pending" in the real registry therefore turns
red on a valid approval and blocks the whole batch. These helpers split the two questions:

* "is a pending line ever served?" runs on a registry copy with the ids forced to pending
  (``registry_with_pending``), so it holds whatever the real registry says;
* "is the real registry honest about these ids?" accepts pending (no approval record) or approved
  with the full record the approval rules need (``real_state_problems``); a status flipped without
  evidence is still reported.

Synthetic data only; no personal data.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import replace

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import (
    OWNER_ONLY_CATEGORIES,
    CopyEntry,
    copy_digest,
    load_registry,
)

APPROVAL_DATE = "2026-12-13"


def registry_with_pending(ids: Iterable[str]) -> dict[str, CopyEntry]:
    """Real registry with ``ids`` forced to pending and stripped of any approval record."""

    forced = set(ids)
    return {
        key: replace(entry, status="pending", approver=None, date=None, digest=None)
        if key in forced
        else entry
        for key, entry in load_registry().items()
    }


def registry_with_approved(ids: Iterable[str]) -> dict[str, CopyEntry]:
    """Real registry with ``ids`` approved with full evidence (positive control).

    Owner-only categories (privacy, consent, crisis, safety) are approved by the owner, as the
    entry rules demand; everything else by Codex.
    """

    forced = set(ids)
    return {
        key: replace(
            entry,
            status="approved",
            approver="owner" if entry.category in OWNER_ONLY_CATEGORIES else "codex",
            date=APPROVAL_DATE,
            digest=copy_digest(entry.text),
        )
        if key in forced
        else entry
        for key, entry in load_registry().items()
    }


def registry_with_status_flipped(ids: Iterable[str]) -> dict[str, CopyEntry]:
    """Real registry with only the status of ``ids`` flipped to approved (no evidence)."""

    forced = set(ids)
    return {
        key: replace(entry, status="approved", approver=None, date=None, digest=None)
        if key in forced
        else entry
        for key, entry in load_registry().items()
    }


def real_state_problems(
    ids: Iterable[str], registry: dict[str, CopyEntry] | None = None
) -> list[str]:
    """Why the real registry is not honest about ``ids``; empty for pending or validly approved.

    Pending must carry no approval record. Approved must pass the entry rules (approver, date,
    digest of this exact text), so a bare status change is reported.
    """

    registry = load_registry() if registry is None else registry
    found: list[str] = []
    for entry_id in ids:
        entry = registry.get(entry_id)
        if entry is None:
            found.append(f"{entry_id}: missing from the registry")
        elif entry.status == "pending":
            if entry.approver or entry.date or entry.digest:
                found.append(f"{entry_id}: pending entry carries an approval record")
        elif entry.status == "approved":
            found.extend(entry.problems())
        else:
            found.append(f"{entry_id}: unknown status {entry.status}")
    return found


def use_registry(monkeypatch: pytest.MonkeyPatch, registry: dict[str, CopyEntry]) -> None:
    """Make the runtime callers read ``registry`` for the rest of the test."""

    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
