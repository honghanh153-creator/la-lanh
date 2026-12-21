"""A valid Codex copy approval must not turn the pending-state tests red (#1188, lesson L112).

Incident (#1183, twice on PR #1182): ``scripts/codex-copy-review.mjs`` approved a batch by changing
only ``copy_registry.json`` and the approval pin, and tests that pinned "this entry is still
pending" in the real registry blocked the approval. #1185 moved those tests to the helpers in
``copy_state.py``. Nothing, though, ran those same real-registry tests against a registry that
Codex has approved, so the next pinned "pending" would only surface on the next real approval.

This file runs the real-registry tests of the Daily batches on three registry states:

* every id approved with the full record (approver, date, digest of this exact text): green;
* every id pending with no record: green, and nothing is served;
* every id with the status flipped and no evidence: red.

Synthetic data only; no personal data.
"""

from __future__ import annotations

from collections.abc import Callable
from types import ModuleType

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import CopyEntry, approved_copy
from app.domains.daily.service import NO_WINDOW_STABLE_FACTOR_COPY_ID
from tests.content import (
    copy_state,
)
from tests.content import (
    test_chip_notice_and_rewrites as chip_rewrites,
)
from tests.content import (
    test_shift_worker_registry_import as shift_worker,
)
from tests.content import (
    test_situation_chip_study_draft as chip_draft,
)
from tests.content import (
    test_situation_chip_study_registry_import as chip_registry,
)
from tests.daily import (
    test_no_window_stable_factor as no_window,
)

Registry = dict[str, CopyEntry]


def _real_state_checks() -> list[tuple[ModuleType, Callable[[], None], list[str]]]:
    """Each real-registry test of a batch, with the module it reads and the batch ids."""

    shift_ids = list(shift_worker.IDS)
    chip_ids = list(chip_registry.IDS)
    draft_ids = list(chip_draft._draft_ids())
    rewrite_ids = list(chip_rewrites.REWRITTEN_IDS)
    notice_ids = list(chip_rewrites.NOTICE_IDS)
    plan_ids = [NO_WINDOW_STABLE_FACTOR_COPY_ID]
    return [
        (
            chip_rewrites,
            chip_rewrites.test_each_rewrite_is_pending_or_validly_approved,
            rewrite_ids,
        ),
        (
            chip_rewrites,
            chip_rewrites.test_chip_notice_drafts_are_privacy_copy_without_a_false_approval,
            notice_ids,
        ),
        (no_window, no_window.test_plan_sentence_is_pending_or_validly_approved, plan_ids),
        (
            shift_worker,
            shift_worker.test_every_imported_line_is_the_reviewed_draft_text_and_honest,
            shift_ids,
        ),
        (
            shift_worker,
            shift_worker.test_registry_stays_valid_and_light_sentences_stay_out,
            shift_ids,
        ),
        (
            chip_registry,
            chip_registry.test_seven_entries_are_the_draft_text_and_honestly_pending_or_approved,
            chip_ids,
        ),
        (chip_registry, chip_registry.test_registry_stays_valid_with_the_draft_in_it, chip_ids),
        (chip_draft, chip_draft.test_draft_in_the_registry_is_a_valid_registry, draft_ids),
    ]


def _all_ids() -> list[str]:
    return sorted({key for _, _, ids in _real_state_checks() for key in ids})


def _read_registry(monkeypatch: pytest.MonkeyPatch, registry: Registry) -> None:
    """Make every registry reader read ``registry`` (#1356).

    That is the module-local ``load_registry`` names, ``copy_approval.load_registry`` (read by the
    plan-sentence check) and the runtime reader that ``approved_copy`` uses.
    """

    for module in (shift_worker, chip_registry, chip_draft, chip_rewrites, copy_state):
        monkeypatch.setattr(module, "load_registry", lambda: registry, raising=False)
    monkeypatch.setattr(copy_approval, "load_registry", lambda *_args, **_kwargs: registry)
    copy_state.use_registry(monkeypatch, registry)


def test_valid_approval_does_not_turn_the_real_registry_tests_red(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    approved = copy_state.registry_with_approved(_all_ids())
    assert all(approved[key].servable for key in _all_ids())
    _read_registry(monkeypatch, approved)
    for _, check, _ in _real_state_checks():
        check()


def test_pending_registry_keeps_the_real_registry_tests_green_and_serves_nothing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    pending = copy_state.registry_with_pending(_all_ids())
    _read_registry(monkeypatch, pending)
    copy_state.use_registry(monkeypatch, pending)
    for _, check, _ in _real_state_checks():
        check()
    assert all(approved_copy(key) is None for key in _all_ids())


@pytest.mark.parametrize("index", range(len(_real_state_checks())))
def test_status_flipped_without_evidence_turns_the_real_registry_tests_red(
    monkeypatch: pytest.MonkeyPatch, index: int
) -> None:
    _, check, ids = _real_state_checks()[index]
    flipped = copy_state.registry_with_status_flipped(ids)
    _read_registry(monkeypatch, flipped)
    with pytest.raises(AssertionError):
        check()


def test_every_registry_reader_sees_the_substituted_registry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """#1356: the check that reads ``copy_approval.load_registry()`` and the runtime reader must
    both see the registry a test substitutes, or an old pending pin would still pass."""

    plan = NO_WINDOW_STABLE_FACTOR_COPY_ID
    for substitute, served in (
        (copy_state.registry_with_approved([plan]), True),
        (copy_state.registry_with_pending([plan]), False),
    ):
        with monkeypatch.context() as patch:
            _read_registry(patch, substitute)
            assert copy_approval.load_registry()[plan] is substitute[plan]
            assert (approved_copy(plan) is not None) is served
