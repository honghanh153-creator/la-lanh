"""#1120 S3: packets and scores for cohort W3 with the scorer used for S1 and S2.

Run from the ``apps/api`` folder of a checkout of commit 18e78b5ab (the last one with rubric
``app-judge-v7-2026-12-15``): HEAD uses v8, whose numbers are not comparable with S1/S2.
W3 = R (200) + date_only (300) + shift (96) + boss (51) from the recorded l4 sets.
This only adds one set name; packing, planted cases and scoring are the scorer's own.

    python w3_cohort.py packets <run> <out-dir> <idmap>
    python w3_cohort.py scores <run> <idmap> <scores.json> <judged files...>
"""

import sys
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_stability as ps

_recorded = l4.load_sets


def _with_w3(path: Path = l4.SETS_PATH, pool_path: Path = l4.POOL) -> dict[str, Any]:
    sets = _recorded(path, pool_path)
    groups = sets["groups"]
    sets["W3"] = sorted(
        set(sets["R"]) | set(groups["date_only"]) | set(groups["shift"]) | set(groups["boss"])
    )
    return sets


l4.load_sets = _with_w3


def main() -> None:
    assert ps.RUBRIC_VERSION == "app-judge-v7-2026-12-15", ps.RUBRIC_VERSION
    cmd, run = sys.argv[1], Path(sys.argv[2])
    if cmd == "packets":
        l4.cmd_packets(run, "W3", Path(sys.argv[3]), "first", None, Path(sys.argv[4]))
    elif cmd == "scores":
        l4.cmd_scores(run, Path(sys.argv[3]), sys.argv[5:], Path(sys.argv[4]), "W3")
    else:
        raise SystemExit(f"unknown command {cmd}")


if __name__ == "__main__":
    main()
