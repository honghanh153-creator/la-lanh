"""#1120 S3 week note: judge only people whose note text changed since S2 (AC1).

Run from ``apps/api`` of the 18e78b5ab snapshot. ``run`` is the S3 ``persona_weeknote collect``
folder. The others of R keep the S2 record, because their packet is word for word the same.

    python week_changed.py packets <run> <s2-weeknotes.jsonl> <out-dir> <idmap>
    python week_changed.py scores <run> <s2-weeknotes.jsonl> <idmap> <s2-scores> <out> <judged...>
"""

import json
import sys
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_weeknote as wn
from scripts.persona_report import load_jsonl

FIELDS = ("state", "headline", "summary", "claims")
_recorded = l4.load_sets


def changed_people(run: Path, old_rows: Path) -> list[str]:
    old = {(r["persona"], r["day"]): r for r in load_jsonl(old_rows)}
    new = load_jsonl(run / "weeknotes.jsonl")
    return sorted(
        {
            r["persona"]
            for r in new
            if any(r.get(f) != old[(r["persona"], r["day"])].get(f) for f in FIELDS)
        }
    )


def main() -> None:
    cmd, run, old_rows = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    ids = changed_people(run, old_rows)

    def sets(*args: Any, **kwargs: Any) -> dict[str, Any]:
        recorded = _recorded(*args, **kwargs)
        assert set(ids) <= set(recorded["R"])
        return {**recorded, "R": ids}

    full = _recorded()["R"]
    l4.load_sets = sets
    if cmd == "packets":
        wn.cmd_packets(run, "R", Path(sys.argv[4]), "first", None, Path(sys.argv[5]))
        return
    out = Path(sys.argv[6])
    wn.cmd_scores(run, "R", Path(sys.argv[4]), sys.argv[7:], out)
    scored = json.loads(out.read_text(encoding="utf-8"))
    before = json.loads(Path(sys.argv[5]).read_text(encoding="utf-8"))
    carried = sorted(set(full) - set(ids))
    scored["people"].update({pid: before["people"][pid] for pid in carried})
    scored["n"] = len(scored["people"])
    scored["judged_now"] = len(ids)
    scored["carried_from_S2_unchanged_text"] = len(carried)
    out.write_text(json.dumps(scored, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
