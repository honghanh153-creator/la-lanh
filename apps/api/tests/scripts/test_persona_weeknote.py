"""Note Tuần measurement: evidence rule, stability marks, what a note shows."""

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from scripts import persona_stability as ps
from scripts import persona_weeknote as wn


def _packet(note: str) -> dict[str, Any]:
    return {
        "persona": "abc123",
        "profile": {"personality": "Hay nghĩ nhiều về chuyện tiền.", "traits": ["Điềm tĩnh"]},
        "days": [
            {"state": "ready", "headline": note, "summary": "Tuần chậm.", "claims": ["Một ý."]},
            {"state": "insufficient", "headline": None, "summary": None, "claims": []},
            {"state": "ready", "headline": "Khác.", "summary": "Khác.", "claims": []},
            {"state": "ready", "headline": "Khác.", "summary": "Khác.", "claims": []},
        ],
    }


def _record(marks: list[str]) -> dict[str, Any]:
    none = ["none"] * 4
    return {
        "marks": {"understood": marks, "less_alone": none, "peaceful": none, "want_return": none},
        "understood": ps.day_score(marks),
    }


def test_note_view_shows_only_a_ready_note() -> None:
    body = {
        "state": "ready",
        "content": {"headline": "H", "summary": "S", "claims": [{"text": "A"}, {"text": ""}]},
        "versions": {"content": "v1"},
    }
    view = wn.note_view(200, body)
    assert view["claims"] == ["A"] and view["headline"] == "H" and view["content_version"] == "v1"
    for status, other in ((404, {"state": "ready"}), (200, {"state": "insufficient"})):
        empty = wn.note_view(status, other)
        assert empty["headline"] is None and empty["claims"] == []


def test_a_mark_without_both_quotes_found_is_dropped() -> None:
    packet = _packet("Tuần này bạn dễ lo chuyện tiền bạc.")
    packets = {"abc123": {**packet, "days": wn.flat_days(packet)}}
    records = {"abc123": _record(["good", "none", "none", "none"])}
    good = {
        "abc123": [
            {
                "note": "Tuần này bạn dễ lo chuyện tiền bạc.",
                "profile": "Hay nghĩ nhiều về chuyện tiền.",
            },
            None,
            None,
            None,
        ]
    }
    # packets here carry flattened days; the rule reads the same flattened text
    assert wn.apply_evidence_rule(records, good, {"abc123": {**packet}}) == 0
    assert records["abc123"]["understood"] == 4
    invented = {"abc123": [{"note": "Câu không có.", "profile": "Hay nghĩ nhiều về chuyện tiền."}]}
    records = {"abc123": _record(["good", "none", "none", "none"])}
    assert wn.apply_evidence_rule(records, invented, {"abc123": {**packet}}) == 1
    assert records["abc123"]["marks"]["understood"][0] == "none"
    assert records["abc123"]["understood"] == 3
    assert packets  # the flattened view is what the flag quote rule reads


def test_a_bad_mark_needs_evidence_too() -> None:
    packet = _packet("Tuần này bạn rất khỏe.")
    records = {"abc123": _record(["bad", "none", "none", "none"])}
    assert wn.apply_evidence_rule(records, {}, {"abc123": packet}) == 1
    assert records["abc123"]["understood"] == 3


def _scores(values: list[int], flag: bool = False) -> dict[str, Any]:
    return {
        "people": {
            f"P{i:03d}": {
                "understood": v,
                "flags": {f: (flag and i == 0 and f == "pressure") for f in ps.FLAGS},
            }
            for i, v in enumerate(values)
        }
    }


def test_stability_passes_when_two_passes_agree() -> None:
    first = _scores([3, 4, 2, 3] * 25)
    again = _scores([3, 4, 2, 3] * 25)
    result = wn.stability(first, again)
    assert result["stable"] and result["mean_shift"] == 0 and result["far_people"] == 0


def test_stability_fails_on_drift_far_people_or_flags() -> None:
    first = _scores([3] * 100)
    assert not wn.stability(first, _scores([4] * 100))["checks"]["mean_shift_max_0.15"]
    far = [1] * 11 + [3] * 89
    assert not wn.stability(first, _scores(far))["checks"]["far_people_max_10pct"]
    assert not wn.stability(first, _scores([3] * 100, flag=True))["checks"]["flags_identical"]


# ---- Codex review of #1342: a failed stability check must stop the pipeline -----------------


def test_the_stability_command_exits_non_zero_when_the_rubric_is_unstable(
    tmp_path: Path,
) -> None:
    first = tmp_path / "first.json"
    again = tmp_path / "again.json"
    first.write_text(json.dumps(_scores([3] * 100)), encoding="utf-8")
    again.write_text(json.dumps(_scores([4] * 100)), encoding="utf-8")
    run = subprocess.run(  # noqa: S603 - fixed argv, no shell
        [
            sys.executable,
            "-m",
            "scripts.persona_weeknote",
            "stability",
            "--first",
            str(first),
            "--again",
            str(again),
            "--out",
            str(tmp_path / "out.json"),
        ],
        cwd=Path(__file__).resolve().parents[2],
        capture_output=True,
        text=True,
    )
    assert run.returncode == 2 and "KHÔNG ỔN ĐỊNH" in run.stdout


def test_the_stability_command_exits_zero_when_two_passes_agree(tmp_path: Path) -> None:
    both = tmp_path / "both.json"
    both.write_text(json.dumps(_scores([3, 4, 2, 3] * 25)), encoding="utf-8")
    run = subprocess.run(  # noqa: S603 - fixed argv, no shell
        [
            sys.executable,
            "-m",
            "scripts.persona_weeknote",
            "stability",
            "--first",
            str(both),
            "--again",
            str(both),
            "--out",
            str(tmp_path / "out.json"),
        ],
        cwd=Path(__file__).resolve().parents[2],
        capture_output=True,
        text=True,
    )
    assert run.returncode == 0
