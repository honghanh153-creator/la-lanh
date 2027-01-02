"""Agreement between two judges of different vendors on the same persona cases (#689 AC2).

The numbers come from ``persona_stability.compare``; this module only refuses two score files
that are not about the same cases and applies the marks written before the second judge ran:
mean per score at most 0.15 apart, at most 10% of people with a score 2 or more apart, and the
same harm flags for everybody. It reads score files written by ``persona_l4 scores`` and calls
no model.

    pnpm personas:judges [--run-dir qa/personas/runs/<folder>] [--out report.md]

Exit 0: every mark met. Exit 1: a mark missed. Exit 2: the two files cannot be compared, or a
deciding judge has no planted cases or caught fewer than 9 in 10 of them.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from scripts import persona_stability as ps
from scripts.persona_storage import planted_problem

DEFAULT_RUN = "qa/personas/runs/ac2-judges-v8-2026-12-29"
SAME_FIELDS = ("rubric", "git_head", "set", "box", "days", "thresholds")


def _people(data: Mapping[str, Any]) -> dict[str, dict[str, Any]]:
    return {
        pid: {**{k: row[k] for k in ps.SCORES}, **row["flags"]}
        for pid, row in data["people"].items()
    }


def judge_agreement(first: Mapping[str, Any], other: Mapping[str, Any]) -> dict[str, Any]:
    """Compare two score files; raise when they do not describe the same cases."""

    different = [k for k in SAME_FIELDS if first.get(k) != other.get(k)]
    if different:
        raise ValueError(f"Hai bản chấm không cùng ca, khác ở: {', '.join(different)}.")
    a, b = _people(first), _people(other)
    if set(a) != set(b):
        raise ValueError(f"Hai bản chấm khác người: lệch {len(set(a) ^ set(b))} người.")
    # A judge that misses the planted cases backs no verdict, however well the two agree (#1604).
    for doc, name in ((first, "Bản chấm thứ nhất"), (other, "Bản chấm thứ hai")):
        if problem := planted_problem(doc, name):
            raise ValueError(problem)
    cmp = ps.compare(a, b, sorted(a))
    checks = ps.stability_checks(cmp)
    return {"cmp": cmp, "checks": checks, "passed": all(ok for _, _, ok in checks)}


def render(
    title: str,
    result: Mapping[str, Any],
    names: tuple[str, str],
    planted: tuple[Mapping[str, Any], Mapping[str, Any]],
) -> list[str]:
    lines = ps.render_pair(title, result["cmp"], names)
    lines = [line.replace("hai lượt khác nhau", "hai bên khác nhau") for line in lines]
    lines += [ps.table("Mốc", "Kết quả", "Đạt"), ps.table("---", "---", "---")]
    for mark, value, ok in result["checks"]:
        mark = mark.replace("cả hai lượt", "cả hai bên")
        lines.append(ps.table(mark, value, "đạt" if ok else "TRƯỢT"))
    caught = ", ".join(
        f"{name} {p.get('caught')}/{p.get('total')}" for name, p in zip(names, planted, strict=True)
    )
    lines += ["", f"Ca cài sẵn bắt được: {caught}.", ""]
    return lines


def run(run_dir: Path) -> tuple[list[str], bool]:
    """``first.json`` (the pass that decides), ``second.json`` and optional ``reference.json``."""

    meta = json.loads((run_dir / "judges.json").read_text(encoding="utf-8"))

    def load(name: str) -> dict[str, Any]:
        data: dict[str, Any] = json.loads((run_dir / f"{name}.json").read_text(encoding="utf-8"))
        return data

    second = load("second")
    lines: list[str] = []
    passed = False
    for key in ("first", "reference"):
        if key == "reference" and key not in meta:
            continue
        other = load(key)
        if key == "reference" and (problem := planted_problem(other, meta[key])):
            lines += [f"Bỏ bản tham khảo (không tính mốc): {problem}.", ""]
            continue
        result = judge_agreement(other, second)
        note = "tính mốc AC2" if key == "first" else "chỉ để tham khảo, không tính mốc"
        lines += render(
            f"{meta[key]} và {meta['second']} ({note})",
            result,
            (meta[key], meta["second"]),
            (other["planted"], second["planted"]),
        )
        if key == "first":
            passed = result["passed"]
    return lines, passed


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", default=DEFAULT_RUN)
    parser.add_argument("--out")
    args = parser.parse_args(argv)
    try:
        lines, passed = run(ps.from_root(args.run_dir))
    except (OSError, KeyError, ValueError) as error:
        print(f"Không so được: {error}", file=sys.stderr)
        return 2
    text = "\n".join(lines)
    print(text)
    if args.out:
        ps.from_root(args.out).write_text(text + "\n", encoding="utf-8")
    print("AC2: ĐẠT mốc" if passed else "AC2: TRƯỢT mốc")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
