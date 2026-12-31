"""The L4 measurement round (thresholds: qa/personas/thresholds-l4-2026-12-20.md)."""

import json
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest

from app.domains.readings.quiet_day import QUIET_WEEKDAYS
from scripts import persona_l4 as l4
from scripts import persona_sim as sim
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
    (run / "transcript.jsonl").write_text("", encoding="utf-8")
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


@pytest.mark.parametrize(
    ("text", "task"),
    [
        ("Ngày nào cũng bị giao việc.", True),
        ("Nhiều bước nhỏ mỗi ngày.", True),
        ("ngay nao cung bat minh lam viec nay viec kia", True),
        ("Không nói gì về công việc của mình", False),
        ("", False),
    ],
)
def test_task_complaints_are_counted_by_a_fixed_list(text: str, task: bool) -> None:
    assert l4.task_complaint(text) is task


def test_mixed_days_are_spread_over_the_week_and_hold_two_quiet_days_in_seven() -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    weekdays: list[int] = []
    for person in pool:
        days = l4.mixed_days(person["id"])
        assert days == l4.mixed_days(person["id"]) and 0 < min(days) and max(days) < sim.DAYS
        mine = [(sim.START + timedelta(days=d)).weekday() for d in days]
        assert len(set(mine)) == 4
        weekdays += mine
    assert sum(d in QUIET_WEEKDAYS for d in weekdays) / len(weekdays) == pytest.approx(
        2 / 7, abs=0.02
    )
    # why the weekly set cannot answer AC-QUIET-12: it holds nothing but quiet days
    assert {(sim.START + timedelta(days=d)).weekday() for d in l4.all_days("P1")} <= QUIET_WEEKDAYS


def _run(folder: Path, meta: dict[str, Any], row: dict[str, Any]) -> Path:
    folder.mkdir()
    (folder / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
    (folder / "transcript.jsonl").write_text(json.dumps(row) + "\n", encoding="utf-8")
    return folder


def test_both_arms_come_from_one_quiet_day_run(tmp_path: Path) -> None:
    folded = {
        "persona": "P1",
        "headline": "h",
        "action": None,
        "quiet_kind": "day",
        "folded_action": "Uống nước",
        "action_box": "Hôm nay chỉ đọc",
    }
    quiet = _run(tmp_path / "quiet", {"daily_quiet_days": "on"}, folded)
    assert l4.rows_for(quiet, "folded") == [folded]
    assert l4.rows_for(quiet, "open") == [{"persona": "P1", "headline": "h", "action": "Uống nước"}]
    plain = _run(tmp_path / "plain", {}, {"persona": "P1", "action": "Uống nước"})
    assert l4.rows_for(plain, None) == [{"persona": "P1", "action": "Uống nước"}]
    for run, box in ((quiet, None), (plain, "open")):
        with pytest.raises(ValueError):
            l4.rows_for(run, box)


def _arm(
    box: str, understood: int, complaints: int, ids: list[str] | None = None
) -> dict[str, Any]:
    if ids is None:
        ids = [p["id"] for p in json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"][:100]]
    scores = _scores({pid: (understood, 3) for pid in ids}) | {"box": box, "days": "mixed"}
    # one run, two boxes: the same transcript, different shown text
    scores |= {"run_sha256": "run-1", "shown_sha256": f"shown-{box}"}
    for pid in ids[:complaints]:
        scores["people"][pid]["complaint"] = "Ngày nào cũng bị giao việc"
    return scores


def test_the_quiet_day_result_needs_fewer_complaints_and_no_loss() -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    good = l4.quiet_result(_arm("open", 3, 24), _arm("folded", 3, 12), pool)
    assert (good["complaints_met"], good["understood_met"]) == (True, True)
    assert set(good["groups"]) == {"all", "Căng", "Lạc trôi"}
    bad = l4.quiet_result(_arm("open", 3, 24), _arm("folded", 2, 13), pool)
    assert (bad["complaints_met"], bad["understood_met"]) == (False, False)
    with pytest.raises(ValueError):
        l4.quiet_result(_arm("folded", 3, 0), _arm("folded", 3, 0), pool)


def test_scores_of_two_rubrics_are_never_compared() -> None:
    v7, v8 = {"rubric": "app-judge-v7-2026-12-15"}, {"rubric": "app-judge-v8-2026-12-26"}
    assert l4.one_rubric(None, v8, v8) == "app-judge-v8-2026-12-26"
    assert l4.one_rubric(v7) == "app-judge-v7-2026-12-15"
    with pytest.raises(ValueError, match="rubric khác nhau"):
        l4.one_rubric(v7, v8)


def test_rubric_v8_is_checked_on_people_nobody_read_while_writing_it() -> None:
    sets = l4.load_sets()
    assert len(set(sets["H2"])) == 100 and not set(sets["H2"]) & set(sets["R"])
    assert l4.H2_SEED == "l4-h2:2026-12-26"


def _judging() -> dict[str, Any]:
    """One complete judging of the registered H2 set."""

    extra = {"set": "H2", "flags_added_by_closed_list": 0}
    return _arm("folded", 3, 0, l4.load_sets()["H2"]) | extra


def test_a_rejudging_is_held_to_the_marks_of_689() -> None:
    first, again = _judging(), _judging()
    assert "**ĐẠT mốc AC1" in l4.render_stability(first, again)

    one = next(iter(again["people"].values()))
    one["flags"]["pressure"] = not one["flags"]["pressure"]
    text = l4.render_stability(first, again)
    assert "**CHƯA ĐẠT mốc AC1" in text and "1 người có cờ khác nhau" in text


@pytest.mark.parametrize(
    ("change", "why"),
    [
        ({"git_head": "other"}, "cùng lần chạy"),
        ({"set": "H"}, "cùng lần chạy"),
        ({"planted": {"total": 10, "caught": 8}}, "cài sẵn"),
        # #1580: same build, set, box and days, but the judges were shown other text
        ({"shown_sha256": "other"}, "nội dung khác nhau"),
        ({"shown_sha256": None}, "Không so được"),
    ],
)
def test_two_judgings_of_different_things_are_not_a_stability_check(
    change: dict[str, Any], why: str
) -> None:
    with pytest.raises(ValueError, match=why):
        l4.stability_result(_judging(), _judging() | change)


def test_two_score_files_from_before_the_fingerprint_are_not_comparable() -> None:
    old = [_judging(), _judging()]
    for arm in old:
        del arm["shown_sha256"]
    with pytest.raises(ValueError, match="Không so được"):
        l4.render_stability(*old)


def test_people_missing_from_both_judgings_are_a_shortfall_not_a_pass() -> None:
    first, again = _judging(), _judging()
    kept = next(iter(first["people"]))
    for arm in (first, again):
        arm["people"] = {kept: arm["people"][kept]}
    cmp = l4.stability_result(first, again)
    assert (cmp["expected"], cmp["compared"]) == (100, 1)
    text = l4.render_stability(first, again)
    assert "**CHƯA ĐẠT mốc AC1" in text and "1/100 người" in text
    assert "lượt 1 thiếu 99/100" in text and "lượt 2 thiếu 99/100" in text


def test_a_judging_that_does_not_fit_its_registered_set_is_refused() -> None:
    extra = _judging()
    extra["people"]["P-outside"] = next(iter(extra["people"].values()))
    with pytest.raises(ValueError, match="ngoài nhóm H2"):
        l4.stability_result(_judging(), extra)
    unknown = _judging() | {"set": "X"}
    with pytest.raises(ValueError, match="Không có nhóm"):
        l4.stability_result(unknown, unknown)


@pytest.mark.parametrize(
    ("change", "why"),
    [({"run_sha256": "other"}, "cùng lần chạy"), ({"run_sha256": None}, "Không so được")],
)
def test_quiet_arms_must_come_from_one_recorded_run(change: dict[str, Any], why: str) -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    with pytest.raises(ValueError, match=why):
        l4.quiet_result(_arm("open", 3, 0), _arm("folded", 3, 0) | change, pool)


def test_score_files_record_what_the_judges_were_shown(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ids = l4.load_sets()["H2"]
    record: dict[str, Any] = {k: 3 for k in ps.SCORES} | {f: False for f in ps.FLAGS}
    record["quotes"] = {}
    monkeypatch.setattr(ps, "load_idmap", lambda _path: {})
    monkeypatch.setattr(l4, "read_judged", lambda *_: ({pid: dict(record) for pid in ids}, {}))

    def scored(name: str, headline: str) -> dict[str, Any]:
        run = tmp_path / name
        run.mkdir()
        (run / "meta.json").write_text('{"git_head": "abc"}', encoding="utf-8")
        rows = [
            {"persona": pid, "day": day, "status": 200, "headline": headline}
            for pid in ids
            for day in l4.all_days(pid)
        ]
        (run / "transcript.jsonl").write_text(
            "".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8"
        )
        out = tmp_path / f"{name}.json"
        l4.cmd_scores(run, tmp_path / "idmap.json", [], out, "H2", controls=None)
        data: dict[str, Any] = json.loads(out.read_text(encoding="utf-8"))
        return data

    one, same, other = scored("a", "Một"), scored("b", "Một"), scored("c", "Hai")
    assert one["shown_sha256"] == same["shown_sha256"] != other["shown_sha256"]
    assert one["run_sha256"] == same["run_sha256"] != other["run_sha256"]
