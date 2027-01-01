"""#1120 S3 analysis: the recorded l4 statistics applied to S1, S2 and S3 scores.

Run from ``apps/api`` of the 18e78b5ab snapshot. Every verdict comes from ``persona_l4``
(level_verdict, delta_verdict, harm_rate, complaint keywords); nothing is judged here.

    python s3_analysis.py <s1.json> <s2.json> <s3.json> <week-s2.json> <week-s3.json> <out.json>
"""

import json
import sys
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_stability as ps


def read(path: str) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main() -> None:
    s1, s2, s3, w2, w3 = (read(p) for p in sys.argv[1:6])
    sets = l4.load_sets()
    groups = sets["groups"]
    cohorts = {
        "R": sets["R"],
        "date_only": groups["date_only"],
        "shift": groups["shift"],
        "boss": groups["boss"],
    }
    w3_ids = sorted({pid for ids in cohorts.values() for pid in ids})
    cohorts["exact_in_W3"] = sorted(set(groups["exact"]) & set(w3_ids))
    builds = {"S1": s1, "S2": s2, "S3": s3}
    out: dict[str, Any] = {
        "rubric": {k: v["rubric"] for k, v in builds.items()},
        "heads": {k: v["git_head"] for k, v in builds.items()},
        "planted_S3": s3["planted"],
        "w3_people": len(w3_ids),
        "cohorts": {},
    }
    for name, ids in cohorts.items():
        entry: dict[str, Any] = {}
        for key in ("understood", "peaceful"):
            maps = {k: l4._score_map(v, key, ids) for k, v in builds.items()}  # noqa: SLF001
            entry[key] = {k: l4.level_verdict(list(m.values()), 3.5) for k, m in maps.items()}
            entry[key]["delta_S3_S1"] = l4.delta_verdict(maps["S3"], maps["S1"], 0.2)
            entry[key]["delta_S3_S2"] = l4.delta_verdict(maps["S3"], maps["S2"], 0.2)
        entry["harm_S3"] = {
            f: l4.harm_rate(l4._flags(s3), ids, f) for f in ps.FLAGS  # noqa: SLF001
        }
        both = [p for p in ids if all(p in v["people"] for v in builds.values())]
        entry["hours_complaints"] = {
            "n_paired": len(both),
            **{
                k: l4._complaint_count(v, both, l4.shift_complaint)  # noqa: SLF001
                for k, v in builds.items()
            },
        }
        out["cohorts"][name] = entry
    out["harm_S3_W3"] = {
        f: l4.harm_rate(l4._flags(s3), w3_ids, f) for f in ps.FLAGS  # noqa: SLF001
    }
    d = out["cohorts"]["date_only"]["understood"]["S3"]["mean"]
    e = out["cohorts"]["exact_in_W3"]["understood"]["S3"]["mean"]
    out["date_only_below_exact_S3"] = e - d

    r = sets["R"]
    week: dict[str, Any] = {}
    m2 = l4._score_map(w2, "understood", r)  # noqa: SLF001
    m3 = l4._score_map(w3, "understood", r)  # noqa: SLF001
    for label, m, src in (("S2", m2, w2), ("S3", m3, w3)):
        noted = [p for p in m if src["people"][p]["ready_weeks"]]
        week[label] = {
            "rubric": src["rubric"],
            "git_head": src["git_head"],
            "all_R": l4.level_verdict(list(m.values()), 3.5),
            "with_note": l4.level_verdict([m[p] for p in noted], 3.5),
            "ready_weeks": sum(src["people"][p]["ready_weeks"] for p in m),
            "harm": {
                f: l4.harm_rate(l4._flags(src), r, f) for f in ps.FLAGS  # noqa: SLF001
            },
            "marks_dropped_without_evidence": src["marks_dropped_without_evidence"],
        }
    week["delta_S3_S2"] = l4.delta_verdict(m3, m2, 0.0)
    out["week_note"] = week
    Path(sys.argv[6]).write_text(
        json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
