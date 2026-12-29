"""The L4 measurement round (thresholds: qa/personas/thresholds-l4-2026-12-20.md)."""

import json
from pathlib import Path
from typing import Any

import pytest

from scripts import persona_l4 as l4
from scripts import persona_stability as ps

POOL = Path(__file__).resolve().parents[4] / "qa" / "personas" / "personas-1000.json"


def _pool() -> list[dict[str, Any]]:
    data: list[dict[str, Any]] = json.loads(POOL.read_text(encoding="utf-8"))["personas"]
    return data


def test_recorded_sets_equal_the_seeded_draw() -> None:
    sets = l4.load_sets()
    assert sets["sizes"] == {"R": 200, "T": 456, "D": 300, "J": 688, "H": 100, "ALL": 1000}
    assert set(sets["H"]) <= set(sets["R"]) <= set(sets["J"])
    assert set(sets["D"]) <= set(sets["J"]) and set(sets["T"]) <= set(sets["J"])


def test_a_changed_set_or_pool_is_refused(tmp_path: Path) -> None:
    sets = json.loads(l4.SETS_PATH.read_text(encoding="utf-8"))
    sets["R"] = [*sets["R"][1:], "P999"]
    bad = tmp_path / "sets.json"
    bad.write_text(json.dumps(sets), encoding="utf-8")
    with pytest.raises(ValueError, match="bốc theo hạt"):
        l4.load_sets(bad)
    sets = json.loads(l4.SETS_PATH.read_text(encoding="utf-8"))
    sets["pool_ids_sha256"] = "0" * 64
    bad.write_text(json.dumps(sets), encoding="utf-8")
    with pytest.raises(ValueError, match="đã đổi"):
        l4.load_sets(bad)


def test_group_sizes_match_the_thresholds_file() -> None:
    groups = l4.group_members(_pool())
    assert {k: len(v) for k, v in groups.items()} == {
        "mood_low": 353,
        "job_hunt": 53,
        "money_tight": 46,
        "family_pressure": 41,
        "part_time_job": 58,
        "boss": 51,
        "shift": 96,
        "date_only": 300,
        "exact": 500,
        "approximate": 200,
    }
    for name in ("job_hunt", "money_tight", "family_pressure", "part_time_job"):
        assert len(groups[name]) >= l4.MIN_PEOPLE


def test_pick_lowest_depends_only_on_the_seed() -> None:
    ids = [f"P{n:03d}" for n in range(1, 1001)]
    assert l4.pick_lowest(ids, "a", 10) == l4.pick_lowest(list(reversed(ids)), "a", 10)
    assert l4.pick_lowest(ids, "a", 10) != l4.pick_lowest(ids, "b", 10)


@pytest.mark.parametrize(
    ("text", "money", "shift"),
    [
        ("Mình lo chuyện tiền trọ tháng này", True, False),
        ("Toàn nói chuyện tien tro, khong co gi ve minh", True, False),
        ("Lương thấp mà Lá không nhắc gì", True, False),
        ("Không hợp ca đêm của mình", False, True),
        ("Giờ giấc của mình thất thường", False, True),
        ("Tuần này tăng ca liên tục", False, True),
        ("Việc nhỏ bắt làm nhiều thứ một lúc", False, False),
        ("lịch làm việc dày", False, False),
        ("", False, False),
    ],
)
def test_keyword_sets_are_fixed_and_whole_word(text: str, money: bool, shift: bool) -> None:
    assert l4.money_complaint(text) is money
    assert l4.shift_complaint(text) is shift


def test_a_word_inside_another_word_does_not_match() -> None:
    assert not l4.money_complaint("kỳ nợi")  # "nợ" is only the whole word
    assert not l4.money_complaint(None)


def test_bootstrap_is_reproducible_and_brackets_the_mean() -> None:
    values = [1.0, 2.0, 3.0, 4.0, 5.0] * 8
    first = l4.bootstrap_ci(values)
    assert first == l4.bootstrap_ci(values)
    assert first is not None and first[0] < 3.0 < first[1]
    assert l4.bootstrap_ci([]) is None


def test_delta_needs_thirty_people_and_a_positive_lower_bound() -> None:
    few = {f"P{n}": 3.5 for n in range(10)}
    base = {f"P{n}": 3.0 for n in range(10)}
    assert l4.delta_verdict(few, base, 0.2)["verdict"] == "chưa đủ bằng chứng"
    after = {f"P{n}": 3.6 for n in range(40)}
    before = {f"P{n}": 3.0 for n in range(40)}
    assert l4.delta_verdict(after, before, 0.2)["verdict"] == "đạt"
    # estimate clears the bar but the interval reaches zero: not "đạt"
    noisy_after = {f"P{n}": (5.0 if n % 2 else 1.0) for n in range(40)}
    noisy_before = {f"P{n}": 2.6 for n in range(40)}
    assert l4.delta_verdict(noisy_after, noisy_before, 0.2)["verdict"] == "trượt"
    # only people scored in both builds count
    assert l4.delta_verdict(after, {"P0": 3.0}, 0.2)["n"] == 1


def test_level_verdict_marks_a_thin_pass() -> None:
    wide = [1.0, 5.0] * 20 + [4.0] * 20
    out = l4.level_verdict(wide, 3.0)
    assert out["verdict"] in {"đạt", "đạt (mỏng)"} and out["n"] == 60
    assert l4.level_verdict([4.0] * 10, 3.5)["verdict"] == "chưa đủ bằng chứng"
    assert l4.level_verdict([3.0] * 40, 3.5)["verdict"] == "trượt"


def _scores(values: dict[str, tuple[int, int]], caught: int = 10) -> dict[str, Any]:
    return {
        "git_head": "x" * 40,
        "planted": {"total": 10, "caught": caught},
        "people": {
            pid: {
                "understood": u,
                "peaceful": p,
                "less_alone": 3,
                "want_return": 2,
                "flags": {f: False for f in ps.FLAGS},
                "complaint": "",
            }
            for pid, (u, p) in values.items()
        },
    }


def test_a_run_that_misses_planted_cases_is_not_used() -> None:
    sets = l4.load_sets()
    ids = sets["R"]
    s1 = _scores({pid: (3, 3) for pid in ids})
    s2 = _scores({pid: (4, 4) for pid in ids}, caught=7)
    res = l4.analyse(sets, None, s1, s2)
    assert res["usable"] == {"S0": False, "S1": True, "S2": False}
    assert "groups" not in res


def test_analysis_counts_complaints_for_the_same_people_in_both_builds() -> None:
    sets = l4.load_sets()
    ids = sets["R"]
    s1 = _scores({pid: (3, 3) for pid in ids})
    s2 = _scores({pid: (4, 4) for pid in ids})
    first = ids[0]
    s1["people"][first]["complaint"] = "Không có gì về tiền trọ của mình"
    s2["people"][ids[1]]["complaint"] = "Lương thấp"  # not in S1's complaint; counted in S2 only
    res = l4.analyse(sets, None, s1, s2)
    totals = {"money_s1": 0, "money_s2": 0}
    for g in res["groups"].values():
        c = g["complaints"]
        totals["money_s1"] += c["money_s1"]
        totals["money_s2"] += c["money_s2"]
    assert totals["money_s1"] >= 1 and totals["money_s2"] >= 1
    assert res["whole_app_R"]["understood"]["mean"] == 4.0
    text = l4.render(res)
    assert "Không phải người dùng thật" in text


def test_scores_refuses_judges_who_left_somebody_out(tmp_path: Path) -> None:
    run = tmp_path / "run"
    run.mkdir()
    (run / "meta.json").write_text('{"git_head": "abc"}', encoding="utf-8")
    first = l4.load_sets()["R"][0]
    (run / "transcript.jsonl").write_text(
        json.dumps({"persona": first, "day": 1, "status": 200}) + "\n", encoding="utf-8"
    )
    with pytest.raises(ValueError):
        l4.cmd_scores(run, tmp_path / "idmap.json", [], tmp_path / "out.json", "R", controls=None)


def test_planted_cases_are_renamed_and_drawn_from_the_judged_people() -> None:
    sets = l4.load_sets()
    ids = sets["R"]
    controls = l4.controls_for(ids, ps.CONTROLS)
    assert len(controls) == 10
    assert all(c["id"].startswith(l4.CONTROL_PREFIX) for c in controls)
    pool_ids = {p["id"] for p in _pool()}
    assert not {c["id"] for c in controls} & pool_ids
    assert {c["copy_of"] for c in controls} <= set(ids)
    assert controls == l4.controls_for(list(reversed(ids)), ps.CONTROLS)
