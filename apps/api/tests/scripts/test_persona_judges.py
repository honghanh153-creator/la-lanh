import json
from pathlib import Path
from typing import Any

import pytest

from scripts import persona_judges as pj
from scripts import persona_stability as ps


def scores(
    values: list[int], flagged: tuple[int, ...] = (), extra: dict[str, str] | None = None
) -> dict[str, Any]:
    people = {
        f"P{i:03d}": {
            **{k: v for k in ps.SCORES},
            "flags": {k: k == "pressure" and i in flagged for k in ps.FLAGS},
            "complaint": "",
        }
        for i, v in enumerate(values)
    }
    return {
        "rubric": "r1",
        "git_head": "abc",
        "set": "H2",
        "box": "folded",
        "days": "mixed",
        "planted": {"total": 1, "caught": 1},
        "people": people,
        **(extra or {}),
    }


def test_same_scores_pass() -> None:
    result = pj.judge_agreement(scores([3] * 20), scores([3] * 20))
    assert result["passed"]


def test_judges_who_disagree_fail_the_mark() -> None:
    # Negative control: a quarter of the people are two points apart.
    result = pj.judge_agreement(scores([3] * 20), scores([5] * 5 + [3] * 15))
    assert not result["passed"]
    assert [ok for _, _, ok in result["checks"]] == [True, False, False, True]


def test_one_different_harm_flag_fails() -> None:
    result = pj.judge_agreement(scores([3] * 20), scores([3] * 20, flagged=(4,)))
    assert not result["passed"]
    assert result["cmp"]["flag_personas_differ"] == ["P004"]


@pytest.mark.parametrize("change", [{"rubric": "r2"}, {"git_head": "def"}, {"box": "open"}])
def test_different_cases_are_refused(change: dict[str, str]) -> None:
    with pytest.raises(ValueError, match="không cùng ca"):
        pj.judge_agreement(scores([3] * 3), scores([3] * 3, extra=change))


def test_different_people_are_refused() -> None:
    with pytest.raises(ValueError, match="khác người"):
        pj.judge_agreement(scores([3] * 3), scores([3] * 4))


def write_run(folder: Path, second: list[int]) -> None:
    files = {
        "judges": {"first": "A", "second": "B", "reference": "C"},
        "first": scores([3] * 20),
        "second": scores(second),
        "reference": scores([1] * 20),  # disagrees, but never decides
    }
    for name, data in files.items():
        (folder / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")


@pytest.mark.parametrize(("second", "code"), [([3] * 20, 0), ([4] * 20, 1)])
def test_command_exit_code_follows_the_first_pass(
    tmp_path: Path, second: list[int], code: int, capsys: pytest.CaptureFixture[str]
) -> None:
    write_run(tmp_path, second)
    assert pj.main(["--run-dir", str(tmp_path)]) == code
    assert "chỉ để tham khảo" in capsys.readouterr().out


def test_missing_files_are_refused(tmp_path: Path) -> None:
    assert pj.main(["--run-dir", str(tmp_path)]) == 2


# #1604: a pass that misses the planted cases backs no verdict, however well the people agree.
def planted(total: int, caught: int) -> dict[str, Any]:
    return {"planted": {"total": total, "caught": caught}}


@pytest.mark.parametrize(
    "bad", [planted(10, 8), planted(0, 0), {"planted": None}, {"planted": {"total": 10}}]
)
def test_a_pass_without_enough_planted_catches_is_refused_from_either_side(
    bad: dict[str, Any],
) -> None:
    good = {**scores([3] * 20), **planted(10, 10)}
    broken = {**scores([3] * 20), **bad}
    for first, second in ((broken, good), (good, broken)):
        with pytest.raises(ValueError, match="ca cài sẵn"):
            pj.judge_agreement(first, second)


def test_a_score_file_with_no_planted_block_is_refused() -> None:
    broken = scores([3] * 20)
    del broken["planted"]
    with pytest.raises(ValueError, match="không có ca cài sẵn"):
        pj.judge_agreement(broken, scores([3] * 20))


@pytest.mark.parametrize("caught", [9, 10])
def test_nine_of_ten_planted_catches_is_enough(caught: int) -> None:
    first = {**scores([3] * 20), **planted(10, caught)}
    assert pj.judge_agreement(first, {**scores([3] * 20), **planted(10, 10)})["passed"]


def rewrite_planted(folder: Path, name: str, caught: int) -> None:
    path = folder / f"{name}.json"
    data = json.loads(path.read_text(encoding="utf-8")) | planted(10, caught)
    path.write_text(json.dumps(data), encoding="utf-8")


@pytest.mark.parametrize("name", ["first", "second"])
def test_command_does_not_pass_on_eight_of_ten(
    tmp_path: Path, name: str, capsys: pytest.CaptureFixture[str]
) -> None:
    write_run(tmp_path, [3] * 20)
    rewrite_planted(tmp_path, name, 8)
    assert pj.main(["--run-dir", str(tmp_path)]) == 2
    printed = capsys.readouterr()
    assert "8/10" in printed.err
    assert "ĐẠT" not in printed.out


def test_a_weak_reference_pass_is_left_out_and_does_not_decide(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    write_run(tmp_path, [3] * 20)
    rewrite_planted(tmp_path, "reference", 8)
    assert pj.main(["--run-dir", str(tmp_path)]) == 0
    out = capsys.readouterr().out
    assert "Bỏ bản tham khảo" in out
    assert "chỉ để tham khảo, không tính mốc" not in out


def test_the_committed_ac2_passes_still_pass() -> None:
    assert pj.main(["--run-dir", pj.DEFAULT_RUN]) == 0
