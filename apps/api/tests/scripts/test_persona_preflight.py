"""Lesson L126: a persona run that cannot give a number must not exit 0 (20.12.2026)."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import pytest

from scripts import persona_preflight as pre

API = Path(__file__).resolve().parents[2]


def _library(tmp_path: Path) -> Path:
    path = tmp_path / "libswe.dylib"
    path.write_bytes(b"x")
    return path


def test_run_with_zero_people_exits_non_zero(tmp_path: Path) -> None:
    with pytest.raises(SystemExit) as stop:
        pre.require([], library=_library(tmp_path))
    assert stop.value.code == pre.EXIT_NO_RESULT


def test_missing_chart_library_is_named(tmp_path: Path) -> None:
    found = pre.problems([{"id": "P001"}], library=tmp_path / "libswe.dylib")
    assert len(found) == 1 and "make -C vendor/swisseph" in found[0]


def test_run_where_every_row_failed_exits_non_zero(tmp_path: Path) -> None:
    rows = [{"persona": "P001", "day": 1, "status": 0, "error": "setup: 503"}]
    with pytest.raises(SystemExit) as stop:
        pre.require([{"id": "P001"}], rows, library=_library(tmp_path))
    assert stop.value.code == pre.EXIT_NO_RESULT


def test_a_good_run_passes(tmp_path: Path) -> None:
    rows = [{"persona": "P001", "day": 1, "headline": "x"}]
    assert pre.problems([{"id": "P001"}], rows, library=_library(tmp_path)) == []


def test_persona_sim_with_unmatched_only_ids_exits_2(tmp_path: Path) -> None:
    done = subprocess.run(  # noqa: S603 - fixed argv, no shell
        [
            sys.executable,
            "-m",
            "scripts.persona_sim",
            "--out",
            str(tmp_path / "out"),
            "--workers",
            "1",
            "--only",
            "NO-SUCH-PERSONA",
        ],
        cwd=API,
        capture_output=True,
        text=True,
        check=False,
    )
    assert done.returncode == pre.EXIT_NO_RESULT
    assert "không có số đo" in done.stderr


# ---- Codex review of #1342: HTTP failures without an error field -----------------------------


def test_a_run_of_503_rows_without_an_error_field_exits_non_zero(tmp_path: Path) -> None:
    rows = [{"persona": f"P00{i}", "state": None, "status": 503} for i in range(3)]
    with pytest.raises(SystemExit) as stop:
        pre.require([{"id": "P001"}], rows, library=_library(tmp_path))
    assert stop.value.code == pre.EXIT_NO_RESULT
    assert "503" in "\n".join(pre.problems([{"id": "P001"}], rows, library=_library(tmp_path)))


def test_one_good_row_among_failures_still_passes(tmp_path: Path) -> None:
    rows = [{"persona": "P001", "status": 503}, {"persona": "P002", "status": 200}]
    assert pre.problems([{"id": "P001"}], rows, library=_library(tmp_path)) == []


@pytest.mark.parametrize("row", [{"state": "ready"}, {"status": 200}, {"status": True}])
def test_rows_without_a_failure_are_not_failures(row: dict[str, object]) -> None:
    assert pre._failed(row) is False


def test_week_note_503_rows_and_sim_rows_with_an_empty_error_are_failures(tmp_path: Path) -> None:
    from scripts import persona_weeknote as wn

    people = [{"id": "P001"}]
    note_rows = [{"persona": "P001", "day": d, **wn.note_view(503, None)} for d in (1, 8)]
    assert pre.problems(people, note_rows, library=_library(tmp_path))
    # persona_sim keeps the response code in "error", which is None when the body has no code
    sim_rows = [{"persona": "P001", "day": 1, "status": 503, "error": None}]
    assert pre.problems(people, sim_rows, library=_library(tmp_path))


def test_the_two_callers_run_the_check_after_writing_their_files() -> None:
    sim = (API / "scripts" / "persona_sim.py").read_text(encoding="utf-8")
    week = (API / "scripts" / "persona_weeknote.py").read_text(encoding="utf-8")
    assert "persona_preflight.require(personas, results)" in sim
    assert "persona_preflight.require(people, rows)" in week
