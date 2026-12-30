"""Cà khịa (roast) copy was retired on 26.12.2026 (#1431): no sentence of that voice may be
approved from that day. Older approvals stay as history. Synthetic ids only."""

from __future__ import annotations

import json
from pathlib import Path

from app.domains.content import copy_approval

RETIRED_ON = "2026-12-26"
REGISTRY = Path(copy_approval.__file__).with_name("copy_registry.json")


def _is_roast(entry_id: str) -> bool:
    return entry_id.endswith(".roast") or ".roast." in entry_id


def test_no_roast_sentence_is_approved_after_the_voice_was_retired() -> None:
    entries = json.loads(REGISTRY.read_text(encoding="utf-8"))["entries"]
    late = sorted(
        entry["id"]
        for entry in entries
        if _is_roast(entry["id"])
        and entry.get("status") == "approved"
        and str(entry.get("date", "")) >= RETIRED_ON
    )
    assert late == [], f"roast approvals dated on or after {RETIRED_ON}: {late}"


def test_the_roast_check_matches_both_id_shapes_in_the_registry() -> None:
    assert _is_roast("la.issue.missing-context.02.roast")
    assert _is_roast("takeaway.roast.changed-plan.03")
    assert not _is_roast("la.issue.missing-context.02.direct")
