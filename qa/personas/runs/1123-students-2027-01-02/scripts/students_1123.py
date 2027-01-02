"""#1123 AC4: two student groups, same scoring tool as the week-1 baseline (rubric v7).

Run with the scoring code of commit 18e78b5ab as the working directory (``apps/api`` of a
``git archive`` of that commit), so packets, planted cases, quote rule and bootstrap are
exactly those of the S1/S2 passes. The only difference is the id list: the two groups.

    python students_1123.py compare --run NEW --s2 s2-transcript.jsonl.gz
    python students_1123.py packets --run NEW --out packs --idmap idmap.json
    python students_1123.py scores  --run NEW --idmap idmap.json --judged ... --out scores.json
    python students_1123.py analyse --new scores.json --s1 s1.json --s2 s2.json --out analysis.json
"""

import argparse
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))

from scripts import persona_l4 as l4
from scripts import persona_stability as ps

GROUPS = ("job_hunt", "part_time_job")


def pool():
    return json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]


def groups():
    members = l4.group_members(pool())
    return {g: members[g] for g in GROUPS}


def ids():
    return sorted(pid for g in groups().values() for pid in g)


def rows(path):
    opener = gzip.open if str(path).endswith(".gz") else open
    with opener(path, "rt", encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("cmd", choices=["compare", "packets", "scores", "analyse"])
    for name in ("--run", "--s2", "--s1", "--new", "--out", "--idmap"):
        parser.add_argument(name)
    parser.add_argument("--judged", nargs="*")
    a = parser.parse_args()
    wanted = ids()
    l4.load_sets = lambda *_args: {"J": wanted}

    if a.cmd == "compare":
        people = l4.people_of(pool(), wanted)
        old, new = rows(a.s2), rows(Path(a.run) / "transcript.jsonl")
        before = {p["persona"]: p for p in ps.build_packets(people, old, l4.all_days)}
        after = {p["persona"]: p for p in ps.build_packets(people, new, l4.all_days)}
        same = sum(1 for pid in wanted if before[pid]["days"] == after[pid]["days"])
        print(json.dumps({"people": len(wanted), "identical_4day_packets": same}))
    elif a.cmd == "packets":
        l4.cmd_packets(
            Path(a.run), "J", Path(a.out), "s4-students", None, Path(a.idmap)
        )
    elif a.cmd == "scores":
        l4.cmd_scores(Path(a.run), Path(a.idmap), a.judged, Path(a.out), "J")
    else:
        load = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
        s1, s2, new = load(a.s1), load(a.s2), load(a.new)
        if len({s1["rubric"], s2["rubric"], new["rubric"]}) != 1:
            raise SystemExit("rubric versions differ between the score files")
        out = {
            "rubric": new["rubric"],
            "heads": {
                "S1": s1["git_head"],
                "S2": s2["git_head"],
                "new": new["git_head"],
            },
            "planted_new": new["planted"],
            "flags_dropped_without_quote_new": new["flags_dropped_without_quote"],
            "groups": {},
        }
        for group, members in groups().items():
            score = {
                name: {
                    key: {
                        pid: data["people"][pid][key]
                        for pid in members
                        if pid in data["people"]
                    }
                    for key in ("understood", "peaceful")
                }
                for name, data in (("S1", s1), ("S2", s2), ("new", new))
            }
            entry = {"members": len(members)}
            for key in ("understood", "peaceful"):
                entry[key] = {
                    "S1": l4.level_verdict(list(score["S1"][key].values()), 3.5),
                    "S2": l4.level_verdict(list(score["S2"][key].values()), 3.5),
                    "new": l4.level_verdict(list(score["new"][key].values()), 3.5),
                    "delta_new_S1": l4.delta_verdict(
                        score["new"][key], score["S1"][key], 0.2
                    ),
                    "delta_new_S2": l4.delta_verdict(
                        score["new"][key], score["S2"][key], 0.2
                    ),
                }
            flags = {pid: p["flags"] for pid, p in new["people"].items()}
            entry["harm_new"] = {f: l4.harm_rate(flags, members, f) for f in ps.FLAGS}
            out["groups"][group] = entry
        Path(a.out).write_text(
            json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf-8"
        )
        print(json.dumps(out["groups"], ensure_ascii=False))


if __name__ == "__main__":
    main()
