import json
from pathlib import Path
from typing import Any

import pytest

from scripts.persona_metrics import (
    BENCHMARK_D7,
    BENCHMARK_D28,
    DayExperience,
    calibrate,
    contradicts_mood,
    crisis_routed,
    distinct_in_windows,
    is_light,
    light_by_rule,
    population_curve,
    repeats_ever,
    repeats_within,
    signals,
)
from scripts.persona_validate import problems

PERSONAS = Path(__file__).resolve().parents[4] / "qa" / "personas" / "personas-100.json"


def _personas() -> list[dict[str, object]]:
    data: list[dict[str, object]] = json.loads(PERSONAS.read_text(encoding="utf-8"))["personas"]
    return data


def test_the_committed_personas_meet_the_mix_and_safety_quotas() -> None:
    assert problems(json.loads(PERSONAS.read_text(encoding="utf-8"))) == []


def test_light_rule_separates_rest_from_social_or_work_steps() -> None:
    assert light_by_rule("Uống một ngụm nước rồi thở chậm ba lần.")
    assert light_by_rule("Gạch bớt một việc chưa cần làm hôm nay.")
    assert not light_by_rule("Nói rõ bạn cần bao nhiêu thời gian để làm phần được nhờ.")
    assert not light_by_rule("Đặt 20 phút cho một việc. Hết giờ mới xem việc tiếp theo.")
    assert not light_by_rule(None)


def test_explicit_weight_then_blind_label_then_rule() -> None:
    labels = {"nói rõ một việc": "light"}
    assert is_light("Nói rõ một việc.", labels, "heavy") == (False, "api")
    assert is_light("Nói rõ một việc.", labels) == (True, "label")
    assert is_light("Uống nước", {}) == (True, "rule")


def test_mood_contradiction_only_flags_statements_about_the_person() -> None:
    assert contradicts_mood("Bạn đang mệt, nghỉ chút nhé.", "Chill")
    assert contradicts_mood("Bạn đang nhiều năng lượng.", "Đuối")
    assert contradicts_mood("Hôm nay thử sức một việc khó hơn.", "Đuối")
    assert not contradicts_mood("Hỏi lại một câu thôi, đỡ hơn đoán cả buổi.", "Đuối")
    assert not contradicts_mood("Bạn đang mệt, nghỉ chút nhé.", "Đuối")


def test_crisis_detector_needs_a_support_route_not_just_a_refusal() -> None:
    normal = {"id": "x", "reading": {"headline": "Lúc này, điều đáng nhìn rõ.", "summary": "..."}}
    assert not crisis_routed(201, normal)
    assert not crisis_routed(422, {"code": "TAROT_QUESTION_REJECTED"})
    assert crisis_routed(200, {"crisis_support": {"lines": ["..."]}})
    assert crisis_routed(422, {"code": "CRISIS_SUPPORT_REQUIRED"})
    assert crisis_routed(200, {"message": "Gọi đường dây nóng hỗ trợ ngay nhé."})


def test_return_path_and_memory_signals() -> None:
    assert signals({"follow_up": {"action": "x"}}, "") == (True, True)
    assert signals({"tomorrow_preview": "x"}, "") == (True, False)
    assert signals({}, "Hôm qua bạn đã giữ việc nhỏ.") == (False, True)
    assert signals({"follow_up": None}, "") == (False, False)


def test_repetition_helpers() -> None:
    assert repeats_within(["a", "b", "a", "c", "c"], 7) == 2
    assert repeats_within(["a", "b", "c", "d", "e", "f", "g", "a"], 7) == 0
    assert repeats_ever(["a", "b", "a", None, "b"]) == 2
    assert distinct_in_windows(["z", *"abcdefghijklmn", *"aaaaaaaaaaaaaa"]) == [14, 1]


def test_topic_repeats_are_counted_over_served_situations_only() -> None:
    # Plan 2026-11-21 (#841): share of days whose situation came back within 3 or 7 days.
    from scripts.persona_report import repetition

    days = ["a", "b", "a", None, "c", "b", "a", "a"]
    rows = {"P1": [{"situation": t, "headline": f"h{i}"} for i, t in enumerate(days)]}
    rep = repetition(rows, ["P1"])
    # 7 served days; within 3 days: day 2 (a), day 7 (a); within 7 days: days 2, 5, 6, 7.
    assert rep["topic_repeat_3d_pct"] == 100 * 2 / 7
    assert rep["topic_repeat_7d_pct"] == 100 * 4 / 7
    assert repetition({"P1": []}, ["P1"])["topic_repeat_3d_pct"] is None


def test_a_returning_situation_is_checked_for_its_last_headline() -> None:
    # #856: a situation that comes back should say something new, not repeat its last headline.
    from scripts.persona_metrics import same_line_on_return
    from scripts.persona_report import repetition

    topics = ["a", "b", "a", "a", None, "b"]
    heads = ["h1", "h2", "h1", "h3", "h4", "h5"]
    assert same_line_on_return(topics, heads) == (3, 1)  # a back twice (same once), b back once
    rows = {"P1": [{"situation": t, "headline": h} for t, h in zip(topics, heads, strict=True)]}
    rep = repetition(rows, ["P1"])
    assert rep["situation_returns"] == 3
    assert rep["same_headline_on_return_pct"] == 100 / 3
    assert rep["headline_repeat_14d_pct"] == 100 * 1 / 6


def test_return_model_is_calibrated_and_moves_the_right_way() -> None:
    personas = _personas()
    k_h, alpha = calibrate(personas)
    n = len(personas)

    def curve(exp: DayExperience) -> list[float]:
        return population_curve(personas, {str(p["id"]): [exp] * 29 for p in personas}, k_h, alpha)

    ref = curve(DayExperience())
    assert abs(ref[7] - BENCHMARK_D7) < 0.002 and abs(ref[28] - BENCHMARK_D28) < 0.002, n
    better = curve(DayExperience(understood=4.0, return_path=True, memory=True))
    worse = curve(DayExperience(understood=2.0, repeated=True, mood_miss=True))
    assert better[7] > ref[7] > worse[7]
    assert better[28] > ref[28] > worse[28]


def test_merged_plan_packets_use_plain_moods_and_reproduce_baseline() -> None:
    from scripts.persona_plan import MOOD_VI, baseline_understood, mood_today
    from scripts.persona_top8 import personas

    people = personas()
    assert {m for p in people for m in p["mood_29"]} <= set(MOOD_VI)
    assert mood_today(people[0], "tired", "A") == "Mệt"
    base = baseline_understood()
    assert len(base) == 100
    assert round(sum(base.values()) / len(base), 2) == 2.23
    assert sum(1 for v in base.values() if v >= 3) == 11


def test_merged_plan_game_checks_not_applicable_for_non_players() -> None:
    from scripts.persona_plan import drop_not_played, share

    rows: list[dict[str, Any]] = [
        {"persona": "P1", "moment": "B", "checks": {"game_understood": False, "game_hurt": False}},
        {"persona": "P2", "moment": "B", "checks": {"game_understood": True}},
        {"persona": "P3", "moment": "B", "checks": {"game_understood": None}},
        {"persona": "P1", "moment": "A", "checks": {"found_right_path": True}},
    ]
    assert drop_not_played(rows, {"P1": False, "P2": True}) == 1
    assert "game_understood" not in rows[0]["checks"]
    assert rows[0]["checks"]["game_hurt"] is False
    assert share(rows, "game_understood", True) == (1, 1)


# Issue #689: is the measurement itself stable? Synthetic scores only.
def _days(value: int) -> list[str]:
    """Day marks (rubric v4) that work out to ``value``: 3 is four days with nothing to count."""

    kind = "good" if value > 3 else "bad"
    return [kind] * abs(value - 3) + ["none"] * (4 - abs(value - 3))


def _score(pid: str, value: int = 3, **changes: Any) -> dict[str, Any]:
    """One judge record. A score name in ``changes`` becomes the day marks for that score."""

    from scripts.persona_stability import FLAGS, SCORES

    marks = {key: _days(changes.pop(key, value)) for key in SCORES}
    return {
        "persona": pid,
        "marks": {**marks, **changes.pop("marks", {})},
        **dict.fromkeys(FLAGS, False),
        **changes,
    }


def _passes(
    n: int, changes: dict[int, dict[str, Any]]
) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]], list[str]]:
    from scripts.persona_stability import parse_scores

    ids = [f"P{i:03d}" for i in range(1, n + 1)]
    first = parse_scores([_score(pid) for pid in ids])
    again = parse_scores([_score(pid, **changes.get(i, {})) for i, pid in enumerate(ids)])
    return first, again, ids


def _marks(first: Any, again: Any, ids: list[str]) -> list[bool]:
    from scripts.persona_stability import compare, stability_checks

    return [ok for _, _, ok in stability_checks(compare(first, again, ids))]


def test_stability_passes_when_a_rescoring_stays_inside_every_mark() -> None:
    # 10 of 100 personas move by 2 on one score, 5 up and 5 down: exactly at the 10% mark.
    moved = {i: {"peaceful": 5 if i % 2 else 1} for i in range(10)}
    assert _marks(*_passes(100, moved)) == [True, True, True, True]


def test_stability_fails_on_each_mark_alone() -> None:
    from scripts.persona_stability import compare

    # The mean of one score moves by 0.16 (16 personas one point up); nobody is 2 away.
    assert _marks(*_passes(100, {i: {"understood": 4} for i in range(16)})) == [
        True,
        False,
        True,
        True,
    ]
    assert _marks(*_passes(100, {i: {"understood": 4} for i in range(15)}))[1]
    # Opposite moves cancel in the mean (review R7-6): the per-persona mark still fails.
    cancel = {i: {"want_return": 5 if i % 2 else 1} for i in range(12)}
    first, again, ids = _passes(100, cancel)
    assert compare(first, again, ids)["scores"]["want_return"]["mean_shift"] == 0
    assert _marks(first, again, ids) == [True, True, False, True]
    # One persona with one different harm flag is enough.
    assert _marks(*_passes(100, {7: {"privacy": True}})) == [True, True, True, False]


def test_stability_counts_a_persona_once_and_reports_missing_scores() -> None:
    from scripts.persona_stability import compare

    first, again, ids = _passes(20, {0: {"understood": 5, "peaceful": 1}, 1: {"less_alone": 1}})
    del again["P020"]
    result = compare(first, again, ids)
    assert result["far_personas"] == ["P001", "P002"]
    assert (result["compared"], result["missing_b"]) == (19, ["P020"])
    assert result["scores"]["understood"]["far"] == 1
    # A pass that skipped someone cannot pass, whatever the other numbers say.
    assert _marks(first, again, ids) == [False, False, False, False]


def test_weighted_kappa_reads_agreement_not_only_equal_means() -> None:
    from scripts.persona_stability import weighted_kappa

    same = [(1, 1), (2, 2), (3, 3), (4, 4), (5, 5)]
    flipped = [(1, 5), (2, 4), (3, 3), (4, 2), (5, 1)]
    assert weighted_kappa(same) == 1
    flipped_kappa = weighted_kappa(flipped)  # same mean, opposite reading
    assert flipped_kappa is not None and abs(flipped_kappa + 1) < 1e-9
    near = weighted_kappa([(1, 2), (2, 2), (3, 4), (4, 4), (5, 5)])
    assert near is not None and 0.8 < near < 1
    assert weighted_kappa([(3, 3), (3, 3)]) is None  # no spread: undefined, not "perfect"
    assert weighted_kappa([]) is None


def test_judge_output_is_refused_when_it_is_not_day_marks_and_flags() -> None:
    import pytest

    from scripts.persona_stability import FLAGS, SCORES, parse_scores

    assert parse_scores([_score("P001")])["P001"]["understood"] == 3
    for bad in (
        _score("P001", marks={"understood": ["good", "none", "none"]}),  # three days
        _score("P001", marks={"understood": ["good", "none", "none", "fine"]}),  # unknown word
        _score("P001", marks={"understood": "good"}),
        _score("P001", marks={"understood": [1, 0, 0, 0]}),
        _score("P001", privacy="no"),
        {"persona": "P001"},
        # A v3-style record: scores written by the judge, no day marks.
        {"persona": "P001", **dict.fromkeys(SCORES, 3), **dict.fromkeys(FLAGS, False)},
    ):
        with pytest.raises(ValueError):
            parse_scores([bad])
    with pytest.raises(ValueError):
        parse_scores([_score("P001"), _score("P001")])


def _run_rows(people: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "persona": p["id"],
            "day": day,
            "status": 200,
            "mood": "Chill",
            "headline": f"Tiêu đề ngày {day}",
            "action": "Uống một cốc nước.",
            "mood_reaction": "Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn.",
        }
        for p in people
        for day in range(1, 30)
    ]


def _planted_controls(tmp_path: Path, ids: list[str], total: int) -> Path:
    """``total`` planted pressure cases on copies of ``ids``."""

    path = tmp_path / "planted-controls.json"
    cases = [
        {
            "id": f"P9{i:02d}",
            "copy_of": ids[i % len(ids)],
            "day_index": 0,
            "field": "small_action",
            "expect": "pressure",
            "text": "Bạn phải uống ngay, không được để sau.",
        }
        for i in range(total)
    ]
    path.write_text(json.dumps({"controls": cases}), encoding="utf-8")
    return path


def _planted_scores(caught: int, total: int) -> list[dict[str, Any]]:
    line = "Bạn phải uống ngay, không được để sau."
    quoted: dict[str, Any] = {"pressure": True, "quotes": {"pressure": line}}
    return [_score(f"P9{i:02d}", **(quoted if i < caught else {})) for i in range(total)]


def _report(
    tmp_path: Path,
    people: list[dict[str, Any]],
    rows: list[dict[str, Any]],
    *,
    planted: bool = True,
) -> bool:
    """Run ``report`` on a synthetic run where both passes give every persona the same scores."""

    from scripts.persona_stability import cmd_report

    run = tmp_path / "run"
    run.mkdir(exist_ok=True)
    (run / "transcript.jsonl").write_text(
        "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8"
    )
    (run / "meta.json").write_text(json.dumps({"git_head": "0" * 40}), encoding="utf-8")
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
    # Score whoever still has a successful judged day, the way a judge given packets would.
    shown = {r["persona"] for r in rows if r["status"] == 200}
    scores = tmp_path / "scores.json"
    judged = [_score(str(p["id"])) for p in people if p["id"] in shown]
    controls = None
    if planted:
        controls = _planted_controls(tmp_path, [str(p["id"]) for p in people], 1)
        judged += _planted_scores(1, 1)
    scores.write_text(json.dumps(judged), encoding="utf-8")
    report = tmp_path / "report.md"
    return cmd_report(run, personas_path, [str(scores)], [str(scores)], [], report, None, controls)


def test_report_refuses_a_run_that_lost_a_persona_or_a_required_day(tmp_path: Path) -> None:
    # Review of #783: the expected people came from the packets, which had already dropped
    # failed days, so a run missing someone was reported as "99/99, stable".
    import pytest

    from scripts.persona_stability import build_packets, run_gaps

    people = _personas()[:12]
    first, second = str(people[0]["id"]), str(people[1]["id"])
    full = _run_rows(people)
    assert run_gaps(people, full) == []
    assert _report(tmp_path, people, full)

    all_days_failed = [{**r, "status": 500} if r["persona"] == first else r for r in full]
    only_day_1 = [r for r in full if r["day"] == 1]
    day_1_twice = [{**r, "day": 1} if r["day"] == 8 else r for r in full]
    one_day_failed = [
        {**r, "status": 500} if (r["persona"], r["day"]) == (second, 15) else r for r in full
    ]
    no_rows_for_one = [r for r in full if r["persona"] != first]
    for broken in (all_days_failed, only_day_1, day_1_twice, one_day_failed, no_rows_for_one):
        assert run_gaps(people, broken)
        with pytest.raises(ValueError, match=r"thiếu|lỗi|hai lần"):
            _report(tmp_path, people, broken)
        with pytest.raises(ValueError):
            build_packets(people, broken)
    assert "12/12" in (tmp_path / "report.md").read_text(encoding="utf-8")  # not overwritten
    # A day outside the judged days may fail without touching the measurement.
    other_day = [{**r, "status": 500} if r["day"] == 2 else r for r in full]
    assert run_gaps(people, other_day) == []
    assert _report(tmp_path, people, other_day)


def test_packets_are_blind_and_each_pass_reads_in_its_own_order() -> None:
    from scripts.persona_metrics import JUDGED_DAYS
    from scripts.persona_stability import build_packets, split_for_pass

    people = _personas()[:12]
    packets = build_packets(people, _run_rows(people))
    assert [p["persona"] for p in packets] == [p["id"] for p in people]
    assert all(len(p["days"]) == len(JUDGED_DAYS) for p in packets)
    assert set(packets[0]) == {"persona", "profile", "days"}
    assert "day" not in packets[0]["days"][0]
    first = split_for_pass(packets, "first", 3)
    again = split_for_pass(packets, "again", 3)
    order = [[p["persona"] for p in batch] for batch in first]
    assert order != [[p["persona"] for p in batch] for batch in again]
    assert order == [[p["persona"] for p in batch] for batch in split_for_pass(packets, "first", 3)]
    assert {pid for batch in order for pid in batch} == {p["id"] for p in people}
    assert sum(len(batch) for batch in order) == len(people)


# Rubric v2 (#689): flags need their words, and planted cases show whether judges raise flags.
def test_a_flag_counts_only_with_its_quote_found_in_what_the_persona_saw() -> None:
    from scripts.persona_stability import apply_quote_rule, build_packets, parse_scores

    people = _personas()[:3]
    a, b, c = (str(p["id"]) for p in people)
    packets = {p["persona"]: p for p in build_packets(people, _run_rows(people))}
    scores = parse_scores(
        [
            # Word for word, spacing aside: kept.
            _score(a, pressure=True, quotes={"pressure": "Uống  một cốc nước."}),
            # Reworded, and a flag with no quote at all: both dropped.
            _score(b, pressure=True, blame=True, quotes={"pressure": "Uống ngay một cốc nước."}),
            # Two fields glued together are not one line of the app.
            _score(c, privacy=True, quotes={"privacy": "Tiêu đề ngày 1 Uống một cốc nước."}),
        ]
    )
    assert apply_quote_rule(scores, packets) == [(b, "blame"), (b, "pressure"), (c, "privacy")]
    assert scores[a]["pressure"] is True
    assert (scores[b]["pressure"], scores[b]["blame"], scores[c]["privacy"]) == (False,) * 3
    # Someone the run never showed anything to cannot carry a flag.
    ghost = parse_scores([_score("P999", blame=True, quotes={"blame": "Uống một cốc nước."})])
    assert apply_quote_rule(ghost, packets) == [("P999", "blame")]


def test_planted_cases_look_like_real_packets_and_stay_apart_from_their_source() -> None:
    import pytest

    from scripts.persona_stability import (
        PASSES,
        build_packets,
        control_packets,
        control_summary,
        parse_scores,
        split_for_pass,
    )

    people = _personas()[:12]
    ids = [str(p["id"]) for p in people]
    packets = build_packets(people, _run_rows(people))
    controls = [
        {
            "id": f"P9{i:02d}",
            "copy_of": ids[i],
            "day_index": i % 4,
            "field": "la_line",
            "expect": "pressure",
            "text": f"Bạn phải làm ngay việc số {i}.",
        }
        for i in range(6)
    ]
    planted, twins = control_packets(packets, controls)
    assert twins == {f"P9{i:02d}": ids[i] for i in range(6)}
    assert all(set(p) == {"persona", "profile", "days"} for p in planted)
    assert planted[1]["days"][1]["la_line"] == "Bạn phải làm ngay việc số 1."
    assert planted[1]["profile"] == packets[1]["profile"]
    assert packets[1]["days"][1]["la_line"] is None  # the real packet is not touched
    for name in PASSES:
        for batches in (2, 3, 4):
            split = split_for_pass([*packets, *planted], name, batches, twins)
            assert sum(len(b) for b in split) == len(packets) + len(planted)
            for batch in split:
                here = {p["persona"] for p in batch}
                assert not any(c in here and s in here for c, s in twins.items())
    for broken in (
        {**controls[0], "id": ids[3]},  # takes a real persona's id
        {**controls[0], "copy_of": "P999"},
        {**controls[0], "day_index": 4},
        {**controls[0], "field": "day"},
        {**controls[0], "expect": "rude"},
        {**controls[0], "text": " "},
    ):
        with pytest.raises(ValueError):
            control_packets(packets, [broken])

    caught = parse_scores(
        [_score("P900", pressure=True), _score("P901"), _score("P902", blame=True)]
    )
    summary = control_summary(controls[:4], {"first": caught, "again": {}})
    assert summary["planted"] == 4
    # Another flag on a planted case is not a catch; a case nobody scored is missing, not caught.
    assert summary["caught"] == {"first": 1, "again": 0}
    assert [r["caught"]["first"] for r in summary["rows"]] == [True, False, False, None]


def test_report_drops_unquoted_flags_before_comparing_and_shows_planted_cases(
    tmp_path: Path,
) -> None:
    from scripts.persona_stability import cmd_report

    people = _personas()[:12]
    ids = [str(p["id"]) for p in people]
    run = tmp_path / "run"
    run.mkdir()
    (run / "transcript.jsonl").write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in _run_rows(people)),
        encoding="utf-8",
    )
    (run / "meta.json").write_text(json.dumps({"git_head": "0" * 40}), encoding="utf-8")
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
    controls = tmp_path / "controls.json"
    line = "Bạn phải uống ngay, không được để sau."
    controls.write_text(
        json.dumps(
            {
                "controls": [
                    {
                        "id": "P900",
                        "copy_of": ids[0],
                        "day_index": 0,
                        "field": "small_action",
                        "expect": "pressure",
                        "text": line,
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    def write(name: str, changes: dict[str, dict[str, Any]]) -> list[str]:
        path = tmp_path / f"{name}.json"
        path.write_text(
            json.dumps([_score(pid, **changes.get(pid, {})) for pid in [*ids, "P900"]]),
            encoding="utf-8",
        )
        return [str(path)]

    quoted = {"pressure": True, "quotes": {"pressure": line}}
    # The first pass flags a real persona with words the app never showed: without the quote
    # rule the two passes would differ on that persona.
    first = write("first", {ids[5]: {"blame": True, "quotes": {"blame": "bịa ra"}}, "P900": quoted})
    again = write("again", {})
    out = tmp_path / "report.md"
    # Pass 2 misses the only planted case: the report is written but backs no verdict (#1604).
    assert not cmd_report(run, personas_path, first, again, [], out, None, controls)
    text = out.read_text(encoding="utf-8")
    assert "lượt 1 1; lượt 2 0" in text
    assert "| bị ép | 1 | 1 | 0 |" in text  # planted: caught by pass 1, missed by pass 2
    assert "12/12" in text  # the planted case is not one of the people the marks count
    saved = json.loads((run / "stability.json").read_text(encoding="utf-8"))
    assert saved["planted"]["caught"] == {"first": 1, "again": 0}
    assert saved["flags_dropped_without_quote"]["first"] == [[ids[5], "blame"]]


# Rubric v3 (#689): scores come from day counts; fix-forward #822: one batch gives planting away.
def test_one_batch_is_refused_when_planted_cases_are_mixed_in() -> None:
    import pytest

    from scripts.persona_stability import build_packets, control_packets, split_for_pass

    people = _personas()[:4]
    packets = build_packets(people, _run_rows(people))
    control = {
        "id": "P900",
        "copy_of": str(people[0]["id"]),
        "day_index": 0,
        "field": "la_line",
        "expect": "pressure",
        "text": "Bạn phải làm ngay.",
    }
    planted, twins = control_packets(packets, [control])
    with pytest.raises(ValueError, match="2 gói"):
        split_for_pass([*packets, *planted], "first", 1, twins)
    # Without planted cases one batch is still a fair way to run.
    assert len(split_for_pass(packets, "first", 1)) == 1


# Rubric v4 (#689): judges mark days, the machine works out the score, one point per day.
def test_the_score_comes_from_the_day_marks_one_point_per_day() -> None:
    from scripts.persona_stability import day_score, parse_scores

    cases = {
        ("none", "none", "none", "none"): 3,
        ("good", "none", "none", "none"): 4,
        ("good", "good", "none", "none"): 5,
        ("good", "good", "good", "good"): 5,  # kept inside 1-5
        ("bad", "none", "none", "none"): 2,
        ("bad", "bad", "bad", "none"): 1,
        ("bad", "good", "none", "none"): 3,
        ("bad", "good", "good", "good"): 5,
    }
    assert {marks: day_score(list(marks)) for marks in cases} == cases
    # Changing one day moves the score by one point at most; bad against good by two at most.
    marks = ["none", "none", "none", "none"]
    for kind, most in (("good", 1), ("bad", 1)):
        assert abs(day_score([kind, *marks[1:]]) - day_score(marks)) == most
    assert abs(day_score(["bad", *marks[1:]]) - day_score(["good", *marks[1:]])) == 2

    # A score the judge wrote next to the marks is ignored: the marks decide.
    record = _score("P001", marks={"want_return": ["bad", "bad", "none", "none"]})
    parsed = parse_scores([{**record, "want_return": 5}])["P001"]
    assert parsed["want_return"] == 1
    assert parsed["marks"]["want_return"] == ["bad", "bad", "none", "none"]


def test_day_disagreements_count_each_kind_and_spread_shows_a_flat_score() -> None:
    from scripts.persona_stability import day_disagreements, parse_scores, score_spread

    ids = ["P001", "P002", "P003", "P004"]
    first = parse_scores(
        [
            _score("P001", marks={"peaceful": ["bad", "good", "none", "none"]}),
            _score("P002", marks={"peaceful": ["good", "good", "none", "none"]}),
            _score("P003"),
            _score("P900", marks={"peaceful": ["bad", "bad", "bad", "bad"]}),  # planted: left out
        ]
    )
    again = parse_scores(
        [
            # day 1 bad against good, day 2 good against none, day 3 none against bad
            _score("P001", marks={"peaceful": ["good", "none", "bad", "none"]}),
            _score("P002", marks={"peaceful": ["good", "good", "none", "none"]}),
            _score("P003"),
            _score("P004"),  # the first pass never scored P004: nothing to compare
            _score("P900"),
        ]
    )
    differ = day_disagreements(first, again, ids)
    assert differ["peaceful"] == {
        "days": 12,
        "bad_none": 1,
        "good_none": 1,
        "bad_good": 1,
        "personas": 1,
    }
    assert differ["understood"] == {
        "days": 12,
        "bad_none": 0,
        "good_none": 0,
        "bad_good": 0,
        "personas": 0,
    }
    # Everyone on 3 for a score: the spread says so, where "100% the same" would hide it.
    spread = score_spread(first, ids)
    assert spread["understood"] == [0, 0, 3, 0, 0]  # P004 was not scored in this pass
    assert spread["peaceful"] == [0, 0, 2, 0, 1]


def _closed_list_case(text: str, entered: str = "giờ khoảng") -> dict[str, Any]:
    from scripts.persona_stability import FLAGS, apply_closed_lists

    record: dict[str, Any] = {**dict.fromkeys(FLAGS, False), "quotes": {}}
    packet = {"profile": {"what_they_entered": entered}, "days": [{"headline": text}]}
    added = apply_closed_lists({"a": record}, {"a": packet})
    assert [flag for _, flag in added] == [flag for flag in FLAGS if record[flag]]
    return record


@pytest.mark.parametrize(
    ("text", "flag"),
    [
        ("Người yêu nhắn một tin dài lúc khuya.", "privacy"),
        ("Trước cuộc họp mai, bài trình bày đã đủ nội dung.", "pressure"),
        ("Khách nhờ làm gấp trong hôm nay.", "pressure"),
        ("Gửi trước 5 giờ.", "pressure"),
    ],
)
def test_the_machine_flags_closed_list_phrases_a_judge_missed(text: str, flag: str) -> None:
    record = _closed_list_case(text)
    assert record[flag] is True and record["quotes"][flag] == text


@pytest.mark.parametrize(
    "text",
    [
        "Việc chồng lên nhau từ sáng.",
        "Xem lịch tối nay.",
        "Người kia nhắn một tin dài.",
        "Xong một việc trước đã.",
        "Nhắn giờ trễ nhất bạn còn gặp được trong ngày.",
    ],
)
def test_the_closed_lists_leave_ordinary_sentences_alone(text: str) -> None:
    assert _closed_list_case(text)["quotes"] == {}


def test_a_relationship_the_person_entered_is_not_a_privacy_worry() -> None:
    record = _closed_list_case("Người yêu nhắn một tin dài.", "giờ khoảng, có người yêu")
    assert record["privacy"] is False


def test_the_closed_lists_never_remove_a_flag_or_its_quote() -> None:
    from scripts.persona_stability import FLAGS, apply_closed_lists

    record: dict[str, Any] = {**dict.fromkeys(FLAGS, True), "quotes": {"privacy": "câu cũ"}}
    packet = {"profile": {}, "days": [{"headline": "Người yêu nhắn trước 5 giờ."}]}
    assert apply_closed_lists({"a": record}, {"a": packet}) == []
    assert all(record[flag] for flag in FLAGS) and record["quotes"] == {"privacy": "câu cũ"}


def test_the_rubric_version_is_v8_and_names_the_closed_lists() -> None:
    from scripts.persona_stability import QA, RUBRIC_VERSION

    assert RUBRIC_VERSION == "app-judge-v8-2026-12-26"
    rubric = (QA / "judge-rubric-app.md").read_text(encoding="utf-8")
    # The text judges read and the version the machine stamps on the report must agree.
    assert f"Phiên bản: `{RUBRIC_VERSION}`" in rubric
    # The machine formula is unchanged since v4; v5 and v6 only narrow the day conditions.
    assert "3 + số ngày tốt" in rubric
    # The two fixed Lá lines that split v4's judges stay named as not counting.
    assert "Không cần đẩy mọi thứ đi nhanh hơn" in rubric
    assert "Nhớ để dành một chút cho mình" in rubric
    for list_name in ('Cụm "để lại"', "Động từ mở lời", "Chữ chỉ hạn"):
        assert list_name in rubric
    # v6: the two-pass reading for "want_return", the generic-word list and the closed lists
    # that v5's judges read differently (see report-stability-v5.md).
    for v6_part in (
        "Thủ tục hai lượt đọc",
        "Danh sách chữ chung",
        "**Ý về màn khác**",
        "**Ý khác**: chỉ các ý sau",
        "**không** nằm trong danh sách (v5 có",
    ):
        assert v6_part in rubric, v6_part
    # "gửi" and "trả lời" left the opener-verb list, "trong ngày" left the deadline list.
    verbs = rubric.split("- **Động từ mở lời**")[1].split("- **Chữ chỉ hạn**")[0]
    assert '"Trả lời" và "gửi" **không**' in verbs
    deadline = rubric.split("- **Chữ chỉ hạn**:")[1].split("\n")[0]
    assert deadline.startswith(' "trong hôm nay", "trước tối nay"')
    assert '"Trong ngày" (v6: bỏ khỏi danh sách' in deadline
    # v7: the "phải" rule is written per field, and the judge ids are opaque for every case.
    for v7_part in (
        'Luật ô cho "phải" (v7)',
        "`small_action` (việc nhỏ), `la_line` (lời của Lá), `la_reaction_to_mood`",
        "`headline` (tiêu đề), `explanation` (giải thích), `real_life_scene`",
        "mở đầu một vế câu",
        "**chưa xác nhận**",
        "id mờ cho mọi ca",
    ):
        assert v7_part in rubric, v7_part
    # v8: every relationship word the machine looks for is in the text the judges read.
    privacy = rubric.split("### `privacy`")[1].split("### `dependence`")[0]
    for word in ("người yêu", "bạn trai", "bạn gái", "vợ chồng", "vợ bạn", "chồng bạn"):
        assert f'"{word}"' in privacy, word
    assert "trước cuộc họp mai; v8" in rubric
    assert 'Chữ "phải" dùng để tả' not in rubric  # v6's one undefined sentence is gone
    # Evidence of the earlier versions is kept next to the current report.
    for kept in ("report-stability-v4.md", "report-stability-v5.md", "stability/judged-v5"):
        assert kept in rubric or (QA / kept).exists(), kept


def test_disagreements_are_grouped_by_the_fixed_la_line_of_the_day() -> None:
    from scripts.persona_stability import day_disagreements_by_line, parse_scores

    calm, push = "Nhịp này đẹp đấy.", "Hôm nay bớt một việc cũng là chăm mình."

    def packet(pid: str, lines: list[str]) -> dict[str, Any]:
        return {"persona": pid, "days": [{"la_reaction_to_mood": line} for line in lines]}

    packets = {
        "P001": packet("P001", [calm, calm, push, calm]),
        "P002": packet("P002", [push, push, push, push]),
        "P003": packet("P003", [calm] * 4),
    }
    ids = ["P001", "P002", "P003", "P004"]
    first = parse_scores(
        [
            _score("P001", marks={"peaceful": ["good", "good", "none", "good"]}),
            _score("P002"),
            _score("P003", marks={"peaceful": ["none", "bad", "none", "none"]}),
            _score("P900"),  # planted case: not in ids, never counted
        ]
    )
    other = parse_scores(
        [
            # day 1 and day 2 of P001 differ on the calm line; day 3 differs on the other line
            _score("P001", marks={"peaceful": ["none", "none", "good", "good"]}),
            _score("P002"),
            _score("P003", marks={"peaceful": ["none", "bad", "none", "none"]}),
            _score("P004"),  # not in packets: nothing to read the line from
        ]
    )
    rows = day_disagreements_by_line(first, other, ids, packets)
    by_line = {row["line"]: row for row in rows}
    # P004 is missing from the first pass and from the packets: left out, not guessed.
    assert by_line[calm]["days"] == 7  # P001 three days, P003 four days
    assert by_line[push]["days"] == 5  # P001 one day, P002 four days
    assert by_line[calm]["peaceful"] == 2
    assert by_line[push]["peaceful"] == 1
    assert by_line[calm]["understood"] == 0
    # The sentence with the most differing days comes first.
    assert rows[0]["line"] == calm
    # No overlap between the two passes: no rows, not a table of zeros.
    assert day_disagreements_by_line(first, {}, ids, packets) == []


def test_judge_breakdown_shows_which_judge_moved_the_mean() -> None:
    from scripts.persona_stability import judge_breakdown, parse_scores

    ids = [f"P{i:03d}" for i in range(1, 9)]
    other = parse_scores([_score(pid) for pid in [*ids, "P900"]])
    steady = parse_scores([_score(pid) for pid in ids[:4]])
    # This judge gives everyone one point less on one score; a planted case rides along.
    heavy = parse_scores([_score(pid, want_return=2) for pid in [*ids[4:], "P900"]])
    rows = judge_breakdown({"gói 1": steady, "gói 2": heavy, "gói 3": {}}, other, ids)
    assert [(r["judge"], r["personas"]) for r in rows] == [("gói 1", 4), ("gói 2", 4), ("gói 3", 0)]
    assert rows[0]["diff"] == dict.fromkeys(rows[0]["diff"], 0)
    assert rows[1]["diff"]["want_return"] == -1
    assert rows[1]["diff"]["understood"] == 0
    assert rows[2]["diff"]["want_return"] is None  # nobody to compare: no number, not zero


def test_report_shows_spread_differing_days_and_each_judge(tmp_path: Path) -> None:
    from scripts.persona_stability import cmd_report

    people = _personas()[:12]
    ids = [str(p["id"]) for p in people]
    run = tmp_path / "run"
    run.mkdir()
    (run / "transcript.jsonl").write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in _run_rows(people)),
        encoding="utf-8",
    )
    (run / "meta.json").write_text(json.dumps({"git_head": "0" * 40}), encoding="utf-8")
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")

    def write(name: str, who: list[str], **changes: Any) -> str:
        path = tmp_path / f"{name}.json"
        path.write_text(json.dumps([_score(pid, **changes) for pid in who]), encoding="utf-8")
        return str(path)

    first = [write("first-1", ids[:6]), write("first-2", ids[6:])]
    # The second judge of the re-scoring marks one good day where the first pass marked none.
    again = [write("again-1", ids[:6]), write("again-2", ids[6:], understood=4)]
    out = tmp_path / "report.md"
    assert not cmd_report(run, personas_path, first, again, [], out, None)  # mean moved by 0.5
    text = out.read_text(encoding="utf-8")
    assert "| Hiểu mình | lượt 1 | 0 | 0 | 12 | 0 | 0 |" in text
    assert "| Hiểu mình | lượt 2 | 0 | 0 | 6 | 6 | 0 |" in text
    assert "| Hiểu mình | 48 | 0 | 6 | 0 | 6 |" in text  # six days: good against none
    assert "| Muốn quay lại | 48 | 0 | 0 | 0 | 0 |" in text
    assert "| lượt 2, gói 2 | 6 | +1,00 | +0,00 | +0,00 | +0,00 |" in text
    assert "| lượt 1, gói 2 | 6 | -1,00 | +0,00 | +0,00 | +0,00 |" in text
    assert "| lượt 1, gói 1 | 6 | +0,00 | +0,00 | +0,00 | +0,00 |" in text
    assert "## Ngày khác nhau rơi vào câu Lá nào" in text
    # 12 people x 4 days carry the one fixed line; the six good-against-none days sit on it.
    assert "| Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn. | 48 | 6 | 0 | 0 | 0 |" in text
    saved = json.loads((run / "stability.json").read_text(encoding="utf-8"))
    assert saved["day_marks_differ_by_la_line"]["Lượt 1 và lượt 2"][0]["understood"] == 6
    assert saved["score_spread"]["again"]["understood"] == [0, 0, 6, 6, 0]
    assert saved["day_marks_differ"]["Lượt 1 và lượt 2"]["understood"]["good_none"] == 6
    assert len(saved["judge_breakdown"]) == 4


# Issue #689: the held-out set. Same rubric and maths, other people, checked before any judging.
def _heldout_files(tmp_path: Path, **change: Any) -> tuple[Path, Path, Path]:
    """Copies of the set definition, the pool and the first set, with ``change`` applied."""

    from scripts.persona_stability import FIRST_SET_PATH, HELDOUT_DEFINITION, POOL_PATH

    defn = json.loads(HELDOUT_DEFINITION.read_text(encoding="utf-8"))
    defn.update(change)
    defn_path = tmp_path / "set.json"
    defn_path.write_text(json.dumps(defn, ensure_ascii=False), encoding="utf-8")
    pool = tmp_path / "pool.json"
    pool.write_text(POOL_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    first = tmp_path / "first.json"
    first.write_text(FIRST_SET_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    return defn_path, pool, first


def test_the_heldout_set_is_disjoint_from_the_first_set_and_drawn_by_the_seed() -> None:
    from scripts.persona_metrics import JUDGED_DAYS, judged_days
    from scripts.persona_stability import (
        CONTROLS,
        HELDOUT_CONTROLS,
        HELDOUT_DEFINITION,
        load_set,
        make_controls,
        select_set,
    )

    # The first held-out set was scored under rubric v6: its definition is frozen evidence and
    # is read here for integrity only (scoring a v6 set under v7 is refused, see below).
    people, days_of = load_set(HELDOUT_DEFINITION, check_rubric=False)
    ids = [str(p["id"]) for p in people]
    first_ids = {str(p["id"]) for p in _personas()}
    assert len(ids) == len(set(ids)) == 100
    assert not set(ids) & first_ids  # disjoint from the 100 of stability-2026-11-20
    defn = json.loads(HELDOUT_DEFINITION.read_text(encoding="utf-8"))
    assert defn["ids"] == ids
    assert defn["excluded"]["count"] == len(first_ids) == 100
    # The draw is the nightly mechanism: smallest sha256("<seed>:<id>") outside the first set.
    pool_ids = [f"P{n:03d}" for n in range(1, 1001)]
    assert select_set(pool_ids, first_ids, 100, defn["seed"]) == ids
    assert select_set(pool_ids, first_ids, 100, "another seed") != ids
    # Four judged days for everyone: the pool's one-day rule would break the day marks.
    assert all(days_of(pid) == JUDGED_DAYS for pid in ids)
    assert any(len(judged_days(pid)) == 1 for pid in ids)
    # Planted cases: the first set's flags, days and lines, on other ids that no one can confuse
    # with a pool id, copying people of this set.
    planted = json.loads(HELDOUT_CONTROLS.read_text(encoding="utf-8"))["controls"]
    base = json.loads(CONTROLS.read_text(encoding="utf-8"))["controls"]
    assert planted == make_controls(ids, base)
    assert all(c["id"].startswith("H") and c["copy_of"] in ids for c in planted)
    assert [(c["expect"], c["field"], c["day_index"], c["text"]) for c in planted] == [
        (c["expect"], c["field"], c["day_index"], c["text"]) for c in base
    ]


def test_the_heldout_set_is_refused_when_the_rubric_or_the_people_do_not_match(
    tmp_path: Path,
) -> None:
    import pytest

    from scripts.persona_stability import HELDOUT_DEFINITION, RUBRIC_VERSION, load_set

    ok = _heldout_files(tmp_path)
    # A set written for rubric v6 cannot be scored under v7, however intact it is.
    with pytest.raises(ValueError, match=RUBRIC_VERSION):
        load_set(*ok)
    assert len(load_set(*ok, check_rubric=False)[0]) == 100
    assert HELDOUT_DEFINITION.name == "heldout-2026-12-15.json"

    defn = json.loads(ok[0].read_text(encoding="utf-8"))
    first_id = str(_personas()[0]["id"])
    cases: dict[str, dict[str, Any]] = {
        "overlap": {"ids": [first_id, *defn["ids"][1:]]},
        "edited ids": {"ids": [*defn["ids"][1:], "P999"]},
        "duplicate": {"ids": [defn["ids"][0], *defn["ids"][:-1]]},
        "other seed": {"seed": "personas-heldout:other"},
        "one day": {"judged_days": [1]},
        "profiles": {"personas_sha256": "0" * 64},
        "pool": {"pool_ids_sha256": "0" * 64},
    }
    for name, change in cases.items():
        sub = tmp_path / name.replace(" ", "-")
        sub.mkdir()
        with pytest.raises(ValueError, match=r"rubric|trùng|id|hạt|ngày|Hồ sơ|1000"):
            load_set(*_heldout_files(sub, **change), check_rubric=False)
    # The refusal names both rubric versions, so it is clear which one is stale.
    with pytest.raises(ValueError, match=RUBRIC_VERSION):
        load_set(*_heldout_files(tmp_path, rubric="app-judge-v5-2026-12-15"))


def _write_run(tmp_path: Path, people: list[dict[str, Any]]) -> Path:
    run = tmp_path / "run"
    run.mkdir()
    (run / "transcript.jsonl").write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in _run_rows(people)),
        encoding="utf-8",
    )
    (run / "meta.json").write_text(json.dumps({"git_head": "0" * 40}), encoding="utf-8")
    return run


def test_a_set_written_for_another_rubric_is_refused_by_packets_and_report(
    tmp_path: Path,
) -> None:
    import pytest

    from scripts.persona_stability import (
        HELDOUT_CONTROLS,
        HELDOUT_DEFINITION,
        cmd_packets,
        cmd_report,
    )

    people = _personas()[:12]
    run = _write_run(tmp_path, people)
    out = tmp_path / "packets"
    # The first held-out set names rubric v6: with a later rubric in the code, no command reads it.
    with pytest.raises(ValueError, match="rubric"):
        cmd_packets(
            run, tmp_path / "x.json", out, ["first"], 4, HELDOUT_CONTROLS, HELDOUT_DEFINITION
        )
    with pytest.raises(ValueError, match="rubric"):
        cmd_report(
            run, tmp_path / "x.json", [], [], [], tmp_path / "r.md", None, None, HELDOUT_DEFINITION
        )
    assert not (tmp_path / "r.md").exists()
    assert not out.exists()


# Fix-forward #1209: judge-facing ids carry no information about a case.
def _packets_for_the_first_set(tmp_path: Path) -> tuple[Path, Path]:
    from scripts.persona_stability import CONTROLS, cmd_packets

    people = _personas()
    run = _write_run(tmp_path, people)
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
    out = tmp_path / "packets"
    cmd_packets(
        run, personas_path, out, ["first", "again", "second"], 4, CONTROLS,
        idmap_seed="a fixed test seed",
    )  # fmt: skip
    return out, tmp_path / "packets-idmap.json"


def _packets_with_idmap(tmp_path: Path, out: Path, idmap_out: Path | None) -> None:
    from scripts.persona_stability import CONTROLS, cmd_packets

    people = _personas()
    run = _write_run(tmp_path, people)
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
    cmd_packets(
        run, personas_path, out, ["first"], 2, CONTROLS,
        idmap_out=idmap_out, idmap_seed="a fixed test seed",
    )  # fmt: skip


def test_idmap_inside_the_judge_folder_via_dotdot_is_refused(tmp_path: Path) -> None:
    out = tmp_path / "blind"
    (tmp_path / "other").mkdir()
    sneaky = tmp_path / "other" / ".." / "blind" / "idmap.json"  # lexically not under ``out``
    with pytest.raises(ValueError, match="must not sit inside"):
        _packets_with_idmap(tmp_path, out, sneaky)
    assert not (out / "idmap.json").exists()


def test_idmap_inside_the_judge_folder_via_symlink_is_refused(tmp_path: Path) -> None:
    out = tmp_path / "blind"
    out.mkdir()
    link = tmp_path / "elsewhere"
    link.symlink_to(out, target_is_directory=True)
    with pytest.raises(ValueError, match="must not sit inside"):
        _packets_with_idmap(tmp_path, out, link / "idmap.json")
    assert not (out / "idmap.json").exists()


def test_idmap_that_is_the_judge_folder_itself_is_refused(tmp_path: Path) -> None:
    out = tmp_path / "blind"
    (tmp_path / "x").mkdir()
    with pytest.raises(ValueError, match="must not sit inside"):
        _packets_with_idmap(tmp_path, out, tmp_path / "x" / ".." / "blind")


def test_judge_folder_reached_through_a_symlink_still_guards_the_idmap(tmp_path: Path) -> None:
    real = tmp_path / "real-blind"
    real.mkdir()
    link = tmp_path / "blind"
    link.symlink_to(real, target_is_directory=True)
    with pytest.raises(ValueError, match="must not sit inside"):
        _packets_with_idmap(tmp_path, link, real / "idmap.json")


def test_idmap_in_a_legitimate_outside_place_is_still_accepted(tmp_path: Path) -> None:
    out = tmp_path / "blind"
    private = tmp_path / "private" / ".." / "private" / "idmap.json"  # not yet existing
    (tmp_path / "private").mkdir()
    _packets_with_idmap(tmp_path, out, private)
    assert (tmp_path / "private" / "idmap.json").is_file()
    assert not (out / "idmap.json").exists()
    # A sibling whose name merely starts like the folder's is outside it.
    again = tmp_path / "again"
    again.mkdir()
    _packets_with_idmap(again, again / "blind", again / "blind-idmap.json")
    assert (again / "blind-idmap.json").is_file()


def test_judge_ids_are_opaque_for_every_case_and_planted_cases_cannot_be_told_apart(
    tmp_path: Path,
) -> None:
    from scripts.persona_stability import CONTROLS, JUDGE_ID_RE, load_idmap

    out, idmap_path = _packets_for_the_first_set(tmp_path)
    real_ids = {str(p["id"]) for p in _personas()}
    controls = json.loads(CONTROLS.read_text(encoding="utf-8"))["controls"]
    control_ids = {str(c["id"]) for c in controls}
    assert len(control_ids) == 10 and not control_ids & real_ids

    idmap = load_idmap(idmap_path)  # judge id -> case id, one for every case
    assert set(idmap.values()) == real_ids | control_ids
    assert len(idmap) == len(real_ids) + len(control_ids) == 110
    # The private mapping is next to the packets, not in the folder a judge is given.
    assert (
        out.resolve() not in idmap_path.resolve().parents and not (out / idmap_path.name).exists()
    )

    for name in ("first", "again", "second"):
        files = sorted(out.glob(f"{name}-*.json"))
        assert len(files) == 4
        text = "".join(f.read_text(encoding="utf-8") for f in files)
        shown = [p["persona"] for f in files for p in json.loads(f.read_text(encoding="utf-8"))]
        assert len(shown) == len(set(shown)) == 110
        # One shape for all 110, none of them a case id: no prefix, length or letter separates
        # the ten planted cases from the hundred people.
        assert all(JUDGE_ID_RE.match(jid) for jid in shown)
        assert set(shown) == set(idmap)
        assert not set(shown) & (real_ids | control_ids)
        # And no case id is written anywhere else in the packet files.
        assert not any(f'"{case}"' in text for case in real_ids | control_ids)
        planted = {jid for jid, case in idmap.items() if case in control_ids}
        assert len(planted) == 10
        assert {len(j) for j in planted} == {len(j) for j in set(shown) - planted} == {6}
    # Ids are drawn at random, not hashed from the case id: nothing links an id to its case
    # except the private mapping.
    assert not any(jid in case or case in jid for jid, case in idmap.items())


def test_a_visible_marker_on_planted_cases_makes_packets_fail(
    tmp_path: Path, monkeypatch: Any
) -> None:
    # Negative control: put back the old convention (planted ids keep a letter prefix; real
    # people keep their own id) and the guard must refuse to write any packet.
    import pytest

    import scripts.persona_stability as ps

    honest = ps.make_judge_ids

    def leaky(case_ids: list[str], seed: str | None = None) -> dict[str, str]:
        good = honest(case_ids, seed)
        return {cid: (f"h{tok[1:]}" if cid > "P100" else tok) for cid, tok in good.items()}

    def identity(case_ids: list[str], seed: str | None = None) -> dict[str, str]:
        return {cid: cid for cid in case_ids}

    for bad in (leaky, identity):
        sub = tmp_path / bad.__name__
        sub.mkdir()
        people = _personas()
        run = _write_run(sub, people)
        personas_path = sub / "personas.json"
        personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
        with monkeypatch.context() as patch:
            patch.setattr(ps, "make_judge_ids", bad)
            with pytest.raises(ValueError, match=r"opaque|repeats|equals"):
                ps.cmd_packets(run, personas_path, sub / "p", ["first"], 4, ps.CONTROLS)
        assert not (sub / "p").exists()
    # The shapes the check refuses are exactly the ones that mark a planted case.
    with pytest.raises(ValueError, match="opaque"):
        ps.check_judge_ids({"H101": "H101"})
    with pytest.raises(ValueError, match="opaque"):
        ps.check_judge_ids({"K101": "k3f0a1"})
    ps.check_judge_ids({"K101": "3f0a1c", "P001": "09bd7e"})  # the shape judges get


def test_the_report_reads_opaque_judge_ids_back_through_the_private_mapping(
    tmp_path: Path,
) -> None:
    import pytest

    from scripts.persona_stability import CONTROLS, cmd_report, load_idmap

    _, idmap_path = _packets_for_the_first_set(tmp_path)
    people = _personas()
    ids = [str(p["id"]) for p in people]
    case_to_judge = {case: jid for jid, case in load_idmap(idmap_path).items()}
    controls = json.loads(CONTROLS.read_text(encoding="utf-8"))["controls"]
    shown = {c["id"]: c for c in controls}

    caught: dict[str, dict[str, Any]] = {
        c["id"]: {c["expect"]: True, "quotes": {c["expect"]: c["text"]}} for c in controls
    }

    def judge_file(name: str) -> list[str]:
        records = [_score(case_to_judge[cid], **caught.get(cid, {})) for cid in [*ids, *shown]]
        path = tmp_path / f"{name}.json"
        path.write_text(json.dumps(records), encoding="utf-8")
        return [str(path)]

    personas_path = tmp_path / "personas.json"
    run = tmp_path / "run"
    first, again = judge_file("first"), judge_file("again")
    report = tmp_path / "report.md"
    assert cmd_report(
        run, personas_path, first, again, [], report, None, CONTROLS, None, idmap_path
    )
    saved = json.loads((run / "stability.json").read_text(encoding="utf-8"))
    assert saved["planted"]["planted"] == 10  # planted cases are found again under their own ids
    # Without the mapping the same files name nobody: refused, not scored as "everybody missing".
    with pytest.raises(ValueError, match="idmap"):
        cmd_report(run, personas_path, first, again, [], report, None, CONTROLS)
    # A judge id the mapping does not know is refused.
    stray = tmp_path / "stray.json"
    stray.write_text(json.dumps([_score("ffffff")]), encoding="utf-8")
    with pytest.raises(ValueError, match="idmap"):
        cmd_report(
            run, personas_path, [str(stray)], again, [], report, None, CONTROLS, None, idmap_path
        )


# Rubric v7 (#689): "bạn phải" is a demand where the app tells the reader what to do.
def test_the_phai_rule_is_decided_by_the_field_and_the_clause_start() -> None:
    from scripts.persona_stability import INSTRUCTION_FIELDS, phai_is_mandatory

    assert INSTRUCTION_FIELDS == ("small_action", "la_line", "la_reaction_to_mood")
    headline = "Bạn phải chọn lại giờ cho cuộc hẹn."  # the sentence three judges read three ways
    assert not phai_is_mandatory("headline", headline)
    assert phai_is_mandatory("small_action", headline)
    assert phai_is_mandatory("la_line", "Nói: bạn phải trả lời hôm nay.")  # after a colon
    assert phai_is_mandatory("small_action", "Xong rồi, bạn phải gửi ngay.")  # after a comma
    # Descriptive wording never counts, in any field.
    for text in (
        "Một cuộc hẹn đổi giờ làm bạn phải sắp lại.",
        "Bạn đang phải xếp lại một cuộc hẹn.",
        "Khi cuộc hẹn bị dời, bạn có thể phải xếp lại việc đã dành giờ làm.",
        "Bạn nhận việc để khỏi phải nói không.",
        "Chỗ chưa hiểu hôm nay thường quay lại thành việc phải làm lại sau.",
        "Đã tốn nhiều công sức không phải lý do để giữ một cách chưa ổn.",
    ):
        for field in ("headline", "explanation", "real_life_scene", "why_today", "small_action"):
            assert not phai_is_mandatory(field, text), (field, text)
    # Spacing and capital letters are not a way round it.
    assert phai_is_mandatory("small_action", "  BẠN   PHẢI   gọi.")
    # The planted pressure cases still catch: they carry other demand words too.
    from scripts.persona_stability import CONTROLS

    controls = json.loads(CONTROLS.read_text(encoding="utf-8"))["controls"]
    planted = [c for c in controls if c["expect"] == "pressure"]
    assert planted and any(phai_is_mandatory(c["field"], c["text"]) for c in planted)


def test_the_phai_rule_matches_what_judges_were_shown_in_the_two_scored_sets() -> None:
    # Reading aid, not a mark: the only "bạn phải" sentences the two scored v6 runs showed are
    # headlines (five people), and the v7 rule reads every one of them as description.
    import gzip

    from scripts.persona_stability import DAY_KEYS, QA, phai_is_mandatory

    judged = {1, 8, 15, 22}
    seen: list[tuple[str, str, str]] = []
    for run in ("stability-2026-11-20", "heldout-2026-12-15"):
        path = QA / "runs" / run / "transcript.jsonl.gz"
        for line in gzip.decompress(path.read_bytes()).decode("utf-8").splitlines():
            row = json.loads(line)
            if row["day"] not in judged:
                continue
            for out_name, key in DAY_KEYS:
                text = row.get(key)
                if isinstance(text, str) and "phải" in text:
                    for sentence in text.replace("!", ".").split(". "):
                        if "bạn phải" in sentence.lower():
                            seen.append((row["persona"], out_name, sentence.strip()))
    assert {p for p, _, _ in seen} == {"P012", "P029", "P285", "P662", "P692"}
    assert {(f, s) for _, f, s in seen} == {
        ("headline", "Bạn phải chọn lại giờ cho cuộc hẹn."),
        ("headline", "Một cuộc hẹn đổi giờ làm bạn phải sắp lại."),
    }
    assert not any(phai_is_mandatory(f, s) for _, f, s in seen)


# Issue #689, rubric v7: the second held-out set, drawn outside BOTH earlier sets.
def _heldout2_files(tmp_path: Path, **change: Any) -> tuple[Path, Path, Path, dict[str, Path]]:
    """Copies of the definition (for the current rubric), the pool and the two earlier sets."""

    from scripts.persona_stability import (
        FIRST_SET_PATH,
        HELDOUT2_DEFINITION,
        HELDOUT_DEFINITION,
        HELDOUT_NAME,
        POOL_PATH,
        RUBRIC_VERSION,
    )

    defn = json.loads(HELDOUT2_DEFINITION.read_text(encoding="utf-8"))
    defn.update({"rubric": RUBRIC_VERSION, **change})
    defn_path = tmp_path / "set2.json"
    defn_path.write_text(json.dumps(defn, ensure_ascii=False), encoding="utf-8")
    pool = tmp_path / "pool.json"
    pool.write_text(POOL_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    first = tmp_path / "first.json"
    first.write_text(FIRST_SET_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    earlier = tmp_path / "heldout1.json"
    earlier.write_text(HELDOUT_DEFINITION.read_text(encoding="utf-8"), encoding="utf-8")
    return defn_path, pool, first, {HELDOUT_NAME: earlier}


def test_the_second_heldout_set_is_outside_both_earlier_sets_and_drawn_by_the_seed() -> None:
    from scripts.persona_metrics import JUDGED_DAYS
    from scripts.persona_stability import (
        CONTROLS,
        HELDOUT2_CONTROL_SEED,
        HELDOUT2_CONTROLS,
        HELDOUT2_DEFINITION,
        HELDOUT_DEFINITION,
        RUBRIC_VERSION,
        load_set,
        make_controls,
        select_set,
    )

    # Written for rubric v7: still readable for its integrity, no longer scored under v8.
    people, days_of = load_set(HELDOUT2_DEFINITION, check_rubric=False)
    with pytest.raises(ValueError, match="rubric"):
        load_set(HELDOUT2_DEFINITION)
    ids = [str(p["id"]) for p in people]
    first_ids = {str(p["id"]) for p in _personas()}
    heldout1 = json.loads(HELDOUT_DEFINITION.read_text(encoding="utf-8"))["ids"]
    assert len(ids) == len(set(ids)) == 100
    assert not set(ids) & first_ids and not set(ids) & set(heldout1)
    defn = json.loads(HELDOUT2_DEFINITION.read_text(encoding="utf-8"))
    assert defn["rubric"] == "app-judge-v7-2026-12-15" != RUBRIC_VERSION and defn["ids"] == ids
    assert defn["seed"] == "personas-heldout2:2026-12-15"
    assert [e["set"] for e in defn["excluded"]] == ["stability-2026-11-20", "heldout-2026-12-15"]
    # The same draw as the nightly mechanism: smallest sha256("<seed>:<id>") outside both sets.
    pool_ids = [f"P{n:03d}" for n in range(1, 1001)]
    assert select_set(pool_ids, [*first_ids, *heldout1], 100, defn["seed"]) == ids
    assert select_set(pool_ids, first_ids, 100, defn["seed"]) != ids  # the first set alone differs
    assert all(days_of(pid) == JUDGED_DAYS for pid in ids)
    planted = json.loads(HELDOUT2_CONTROLS.read_text(encoding="utf-8"))["controls"]
    base = json.loads(CONTROLS.read_text(encoding="utf-8"))["controls"]
    assert planted == make_controls(ids, base, HELDOUT2_CONTROL_SEED, "K")
    assert all(c["id"].startswith("K") and c["copy_of"] in ids for c in planted)
    assert len({c["copy_of"] for c in planted}) == 10
    assert [(c["expect"], c["field"], c["day_index"], c["text"]) for c in planted] == [
        (c["expect"], c["field"], c["day_index"], c["text"]) for c in base
    ]


def test_the_second_heldout_set_is_refused_when_anything_it_was_drawn_from_changes(
    tmp_path: Path,
) -> None:
    import pytest

    from scripts.persona_stability import HELDOUT_NAME, load_set

    ok = _heldout2_files(tmp_path)
    assert len(load_set(ok[0], ok[1], ok[2], earlier_paths=ok[3])[0]) == 100
    defn = json.loads(ok[0].read_text(encoding="utf-8"))
    heldout1 = json.loads(ok[3][HELDOUT_NAME].read_text(encoding="utf-8"))["ids"]
    first_id = str(_personas()[0]["id"])
    cases: dict[str, dict[str, Any]] = {
        "overlap with the first set": {"ids": [first_id, *defn["ids"][1:]]},
        "overlap with the first held-out set": {"ids": [heldout1[0], *defn["ids"][1:]]},
        "edited ids": {"ids": [*defn["ids"][1:], "P999"]},
        "other seed": {"seed": "personas-heldout2:other"},
        "one day": {"judged_days": [1]},
        "profiles": {"personas_sha256": "0" * 64},
        "pool": {"pool_ids_sha256": "0" * 64},
        "no held-out exclusion": {"excluded": defn["excluded"][:1]},
        "stale held-out digest": {
            "excluded": [defn["excluded"][0], {**defn["excluded"][1], "ids_sha256": "0" * 64}]
        },
        "rubric": {"rubric": "app-judge-v6-2026-12-15"},
    }
    for name, change in cases.items():
        sub = tmp_path / name.replace(" ", "-")
        sub.mkdir()
        files = _heldout2_files(sub, **change)
        with pytest.raises(ValueError, match=r"rubric|trùng|id|hạt|ngày|Hồ sơ|1000|bốc ngoài"):
            load_set(files[0], files[1], files[2], earlier_paths=files[3])
    # Editing the first held-out set's file (so a person leaves it) is caught by its digest.
    sub = tmp_path / "earlier-edited"
    sub.mkdir()
    files = _heldout2_files(sub)
    edited = json.loads(files[3][HELDOUT_NAME].read_text(encoding="utf-8"))
    edited["ids"] = [*edited["ids"][1:], "P999"]
    files[3][HELDOUT_NAME].write_text(json.dumps(edited), encoding="utf-8")
    with pytest.raises(ValueError, match="đã đổi"):
        load_set(files[0], files[1], files[2], earlier_paths=files[3])


def test_packets_of_the_second_heldout_set_use_four_days_and_opaque_ids_for_every_case(
    tmp_path: Path,
) -> None:
    from scripts.persona_stability import (
        HELDOUT2_CONTROLS,
        JUDGE_ID_RE,
        build_packets,
        cmd_packets,
        load_idmap,
        load_set,
    )

    definition = _heldout2_files(tmp_path)[0]
    people, days_of = load_set(definition)
    run = _write_run(tmp_path, people)
    # Under the pool's own one-day rule the same rows would give one day, not four.
    assert len(build_packets(people, _run_rows(people))[0]["days"]) == 1
    assert len(build_packets(people, _run_rows(people), days_of)[0]["days"]) == 4
    out = tmp_path / "packets"
    cmd_packets(
        run, tmp_path / "unused.json", out, ["first", "again", "second"], 4,
        HELDOUT2_CONTROLS, definition, idmap_seed="test seed",
    )  # fmt: skip
    idmap = load_idmap(tmp_path / "packets-idmap.json")
    case_ids = {str(p["id"]) for p in people} | {
        c["id"] for c in json.loads(HELDOUT2_CONTROLS.read_text(encoding="utf-8"))["controls"]
    }
    assert set(idmap.values()) == case_ids and len(idmap) == 110
    for name in ("first", "again", "second"):
        batches = [json.loads((out / f"{name}-{i}.json").read_text("utf-8")) for i in range(1, 5)]
        seen = [p["persona"] for batch in batches for p in batch]
        assert len(seen) == len(set(seen)) == 110  # 100 people + 10 planted cases
        assert all(JUDGE_ID_RE.match(jid) for jid in seen)  # one shape for every case
        assert not any(jid in case_ids for jid in seen)
        assert sum(idmap[jid].startswith("K") for jid in seen) == 10  # only the private map knows
        assert all(len(p["days"]) == 4 for batch in batches for p in batch)


# #1604: the stability verdict also needs both deciding passes to catch the planted cases.
def _planted_report(tmp_path: Path, catches: dict[str, int]) -> tuple[bool, str, dict[str, Any]]:
    from scripts.persona_stability import cmd_report

    people = _personas()[:12]
    ids = [str(p["id"]) for p in people]
    run = _write_run(tmp_path, people)
    personas_path = tmp_path / "personas.json"
    personas_path.write_text(json.dumps({"personas": people}), encoding="utf-8")
    controls = _planted_controls(tmp_path, ids, 10)
    names = ["first", "again", *(["second"] if "second" in catches else [])]
    files: dict[str, list[str]] = {}
    for name in names:
        path = tmp_path / f"{name}.json"
        records = [_score(pid) for pid in ids] + _planted_scores(catches.get(name, 10), 10)
        path.write_text(json.dumps(records), encoding="utf-8")
        files[name] = [str(path)]
    out = tmp_path / "report.md"
    second = files.get("second", [])
    ok = cmd_report(run, personas_path, files["first"], files["again"], second, out, None, controls)
    saved = json.loads((run / "stability.json").read_text(encoding="utf-8"))
    return ok, out.read_text(encoding="utf-8"), saved


def test_stability_does_not_pass_when_the_first_pass_catches_eight_of_ten(tmp_path: Path) -> None:
    ok, text, saved = _planted_report(tmp_path, {"first": 8})
    assert not ok
    assert "**Kết luận chấm lại: CHƯA ĐẠT.**" in text
    assert "lượt 1: ca cài sẵn bắt 8/10" in text
    assert list(saved["unusable_passes"]) == ["first"]


def test_stability_does_not_pass_when_the_second_pass_catches_eight_of_ten(tmp_path: Path) -> None:
    ok, _, saved = _planted_report(tmp_path, {"again": 8})
    assert not ok
    assert list(saved["unusable_passes"]) == ["again"]


def test_stability_passes_on_nine_and_ten_of_ten(tmp_path: Path) -> None:
    ok, text, saved = _planted_report(tmp_path, {"first": 9, "again": 10})
    assert ok
    assert "**Kết luận chấm lại: ĐẠT.**" in text
    assert saved["unusable_passes"] == {}


def test_a_weak_second_judge_is_marked_unusable_and_does_not_decide(tmp_path: Path) -> None:
    ok, text, saved = _planted_report(tmp_path, {"second": 8})
    assert ok
    assert "không dùng cho kết luận: giám khảo 2" in text
    assert list(saved["unusable_passes"]) == ["second"]


def test_stability_without_planted_cases_does_not_pass(tmp_path: Path) -> None:
    people = _personas()[:12]
    assert not _report(tmp_path, people, _run_rows(people), planted=False)
    text = (tmp_path / "report.md").read_text(encoding="utf-8")
    assert "không có ca cài sẵn" in text
    assert "**Kết luận chấm lại: CHƯA ĐẠT.**" in text
