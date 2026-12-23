from __future__ import annotations

import json
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import pytest

from scripts import persona_l4 as l4
from scripts import persona_stability as ps
from scripts import persona_storage as st

LINE = "Hồ sơ của bạn lưu trên Lá Lành và chỉ mở được trên trình duyệt này."


def test_the_line_comes_from_the_running_app_not_from_typed_text() -> None:
    line = st.fetch_storage_line()
    assert "trình duyệt này" in line
    assert line.startswith("Hồ sơ của bạn lưu trên Lá Lành")


def test_line_is_added_to_every_packet_and_days_stay_the_same() -> None:
    packets = [{"persona": "aaaaaa", "days": [1, 2]}, {"persona": "bbbbbb", "days": [3]}]
    out = st.add_line(packets, LINE)
    assert [p["storage_line"] for p in out] == [LINE, LINE]
    assert [p["days"] for p in out] == [[1, 2], [3]]
    assert "storage_line" not in packets[0]


def test_an_effect_without_a_quote_from_the_line_is_not_counted() -> None:
    judged: list[dict[str, Any]] = [
        {
            "persona": "a",
            "storage_effect": {"answer": "less_worry", "quote": "chỉ mở được trên trình duyệt này"},
        },
        {
            "persona": "b",
            "storage_effect": {"answer": "more_worry", "quote": "câu không có trong dòng"},
        },
        {"persona": "c", "storage_effect": {"answer": "same", "quote": ""}},
        {"persona": "d"},
    ]
    effects, _, dropped = st.read_effects(judged, LINE)
    assert effects == {"a": "less_worry", "b": "same", "c": "same", "d": "same"}
    assert dropped == 2


def test_verdict_follows_the_four_pre_registered_conditions() -> None:
    good = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=40.0, understood_delta=0.0
    )
    assert good["verdict"] == "câu nơi lưu giúp (trên người giả)"
    not_proven = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=10.0, understood_delta=0.0
    )
    assert not_proven["verdict"] == "chưa chứng minh giúp"
    harmful = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=5.0, less_worry_pct=50.0, understood_delta=0.0
    )
    assert harmful["verdict"] == "có thể gây hại"
    dropped = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=50.0, understood_delta=-0.2
    )
    assert dropped["verdict"] == "chưa chứng minh giúp"


# ---- Codex review of #1342 (verdict 55b7af84) -------------------------------------------------


def _record(**flags: bool) -> dict[str, Any]:
    base: dict[str, Any] = {k: False for k in ps.FLAGS}
    base.update(flags)
    return {**{k: 3 for k in ps.SCORES}, **base, "quotes": {}}


def test_a_privacy_flag_quoting_only_the_storage_line_is_kept() -> None:
    packet = st.add_line([{"persona": "aaaaaa", "days": [{"headline": "Một ngày"}]}], LINE)[0]
    record = _record(privacy=True)
    record["quotes"] = {"privacy": "chỉ mở được trên trình duyệt này"}
    dropped = ps.apply_quote_rule({"aaaaaa": record}, {"aaaaaa": packet})
    assert dropped == [] and record["privacy"] is True


def test_a_quote_found_nowhere_is_still_dropped_with_the_storage_line_present() -> None:
    packet = st.add_line([{"persona": "aaaaaa", "days": [{"headline": "Một ngày"}]}], LINE)[0]
    record = _record(privacy=True)
    record["quotes"] = {"privacy": "câu không có ở đâu cả"}
    assert ps.apply_quote_rule({"aaaaaa": record}, {"aaaaaa": packet}) == [("aaaaaa", "privacy")]
    assert record["privacy"] is False


def test_scores_pass_the_storage_line_to_the_quote_rule(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[Mapping[str, Any]] = []

    def spy(scores: dict[str, Any], packets: Mapping[str, Any]) -> list[tuple[str, str]]:
        seen.extend(packets.values())
        return []

    packet = {"persona": "P001", "profile": {}, "days": []}
    monkeypatch.setattr(ps, "apply_quote_rule", spy)
    monkeypatch.setattr(ps, "build_packets", lambda *a, **k: [packet])
    monkeypatch.setattr(ps, "load_idmap", lambda path: {})
    monkeypatch.setattr(l4, "people_of", lambda pool, ids: [])
    monkeypatch.setattr(l4, "load_sets", lambda *a, **k: {"R": ["P001"]})
    monkeypatch.setattr(l4, "read_judged", lambda judged, idmap: ({"P001": _record()}, {}))
    run = tmp_path / "run"
    run.mkdir()
    (run / "meta.json").write_text('{"git_head": "abc"}', encoding="utf-8")
    (run / "transcript.jsonl").write_text("", encoding="utf-8")
    out = tmp_path / "o.json"
    l4.cmd_scores(run, tmp_path / "idmap.json", [], out, "R", controls=None, storage_line=LINE)
    assert [p["storage_line"] for p in seen] == [LINE]
    assert json.loads(out.read_text(encoding="utf-8"))["n"] == 1
    seen.clear()
    l4.cmd_scores(run, tmp_path / "idmap.json", [], out, "R", controls=None)
    assert seen and "storage_line" not in seen[0]


@pytest.mark.parametrize("quote", ["", "   ", None])
def test_an_empty_quote_does_not_support_an_effect(quote: object) -> None:
    judged: list[dict[str, Any]] = [
        {"persona": "a", "storage_effect": {"answer": "less_worry", "quote": quote}}
    ]
    effects, _, dropped = st.read_effects(judged, LINE)
    assert effects == {"a": "same"} and dropped == 1


def _scores(caught: int | None, total: int = 10) -> dict[str, Any]:
    planted = {"total": total, "caught": caught}
    return {"planted": planted, "people": {}}


def test_planted_cases_must_be_caught_nine_of_ten_in_both_files() -> None:
    assert st.planted_problem(_scores(10), "trước") is None
    assert st.planted_problem(_scores(9), "sau") is None
    assert "8/10" in (st.planted_problem(_scores(8), "sau") or "")
    assert st.planted_problem(_scores(0), "sau")
    assert st.planted_problem(_scores(None, 0), "trước")
    assert st.planted_problem({"people": {}}, "trước")


def test_report_refuses_a_verdict_when_planted_cases_were_missed(tmp_path: Path) -> None:
    line = tmp_path / "line.json"
    line.write_text(json.dumps({"line": LINE}), encoding="utf-8")
    idmap = tmp_path / "idmap.json"
    idmap.write_text('{"judge_id_to_case": {}}', encoding="utf-8")
    before = tmp_path / "before.json"
    after = tmp_path / "after.json"
    before.write_text(json.dumps(_scores(10)), encoding="utf-8")
    after.write_text(json.dumps(_scores(0)), encoding="utf-8")
    out = tmp_path / "report.json"
    with pytest.raises(SystemExit) as stop:
        st.cmd_report(before, after, [], line, idmap, out)
    assert stop.value.code == st.EXIT_UNUSABLE
    saved = json.loads(out.read_text(encoding="utf-8"))
    assert saved["usable"] is False and "verdict" not in saved
