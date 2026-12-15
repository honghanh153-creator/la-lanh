"""Inventory of every module that reads or deletes Daily plan/revision/projection rows (#711).

A money reading lives in the same encrypted plan/revision tables as an ordinary Daily reading.
Decision #709 (docs/decisions/2026-11-25-goc-tien-bac-kien-truc.md, sections 5 and 9) says what each
downstream reader must do with it. This test does not decide any product behaviour. It only fails
when a module touches those tables without a written money rule, so a new reader cannot slip in
while ``money_lens_enabled`` is still OFF.

Statuses:
- ``owner``: the storage module that writes and reads money readings.
- ``blocked``: refuses a money revision today; the named test proves it.
- ``open``: still reads every Daily revision. Safe only while the flag is OFF (no money row can
  exist). Whoever turns the flag on must first replace it with the rule from decision #709 section
  5/9 (needs the client-capability contract and #935 consent generations). Tracked on #711.
- ``delete-only`` / ``existence-only`` / ``fk-only``: never returns revision content.
"""

import re
from pathlib import Path

import pytest

from app.config import Settings

APP = Path(__file__).resolve().parents[2] / "app"
TESTS = Path(__file__).resolve().parent
MARKER = re.compile(
    r"ReadingRevisionRow|ReadingPlanRow|ReadingProjectionRow"
    r"|reading_revisions|reading_plans|reading_projections"
)
TABLE_DEFINITION = "domains/readings/tables.py"
OPEN_TRACKING = "#711"

Proof = tuple[str, str]
Rule = tuple[str, str, Proof | None]

STORAGE_TEST: Proof = (
    "test_money_lens_storage.py",
    "test_a_money_revision_id_is_refused_by_all_three_downstream_writers",
)

EXPORT_TEST: Proof = (
    "test_money_read_fence.py",
    "test_an_export_without_a_live_consent_has_no_money_reading",
)

RULES: dict[str, Rule] = {
    "domains/readings/postgres.py": ("owner", "stores money plan/revision", None),
    "domains/readings/money_erasure.py": (
        "delete-only",
        "withdrawal deletes the owner money rows",
        None,
    ),
    "domains/resonance/postgres.py": ("blocked", "feedback on a money revision", STORAGE_TEST),
    "domains/experiments/postgres.py": ("blocked", "held action from money", STORAGE_TEST),
    "domains/share/postgres.py": ("blocked", "money is never shared", STORAGE_TEST),
    # History has no route that returns reading content (status, activate, clear): it only
    # selects ids to delete, so it needs no consent filter (traced 15.12, #935 AC3).
    "domains/history/postgres.py": ("delete-only", "selects ids to delete; no content read", None),
    "domains/data_export/service.py": (
        "blocked",
        "money rows only with a live consent",
        EXPORT_TEST,
    ),
    # Open in the repository, closed by the route: PUT saved only freezes the ordinary active
    # reading, so a money revision cannot be saved (test_money_read_fence). It stays open here
    # because the repository itself would accept a money id; the step that allows saving money
    # (decision #709 section 5) must replace this with a fence at the commit.
    "domains/saved/postgres.py": ("open", "only checks the revision exists", None),
    "domains/birth/postgres.py": ("delete-only", "birth edit deletes plans", None),
    "domains/content_rewrite/postgres.py": ("existence-only", "parent plan exists", None),
    "domains/content_rewrite/tables.py": ("fk-only", "foreign key", None),
    "domains/experiments/tables.py": ("fk-only", "foreign key", None),
    "domains/resonance/tables.py": ("fk-only", "foreign key", None),
}


def _readers() -> set[str]:
    found: set[str] = set()
    for path in APP.rglob("*.py"):
        rel = path.relative_to(APP).as_posix()
        if rel == TABLE_DEFINITION:
            continue
        if MARKER.search(path.read_text(encoding="utf-8")):
            found.add(rel)
    return found


def test_every_reader_of_daily_revisions_has_a_written_money_rule() -> None:
    readers = _readers()
    missing = sorted(readers - RULES.keys())
    stale = sorted(RULES.keys() - readers)
    assert not missing, (
        f"{missing} read Daily plan/revision rows without a money rule. Add a RULES entry "
        "(decision #709 section 5/9) before merging."
    )
    assert not stale, f"RULES lists modules that no longer read these tables: {stale}"


@pytest.mark.parametrize("module", [m for m, r in RULES.items() if r[0] == "blocked"])
def test_blocked_readers_name_a_test_that_exists(module: str) -> None:
    proof = RULES[module][2]
    assert proof is not None, module
    text = (TESTS / proof[0]).read_text(encoding="utf-8")
    assert f"def {proof[1]}(" in text, f"{module}: proof test {proof} is missing"


def test_open_readers_are_only_acceptable_while_the_flag_is_off() -> None:
    open_modules = sorted(m for m, r in RULES.items() if r[0] == "open")
    assert open_modules, "when no reader is open, delete this guard"
    assert Settings.model_fields["money_lens_enabled"].default is False, (
        f"money_lens_enabled must stay OFF while these still read every revision: "
        f"{open_modules} (tracked on {OPEN_TRACKING})"
    )
