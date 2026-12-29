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
