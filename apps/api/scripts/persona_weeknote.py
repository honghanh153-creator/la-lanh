"""Note Tuần seen by the fake people, and the stability of scoring it (L4, #1120 AC2).

Rubric ``week-judge-v1-2026-12-20`` (``qa/personas/judge-rubric-week.md``); thresholds in
``qa/personas/thresholds-l4-2026-12-20.md`` section 9. The week-note flag is switched on only in
this process (as in ``persona_reach``); nothing is stored outside a temporary SQLite file.

    persona_weeknote collect --set H|R --out <dir> [--workers N]
    persona_weeknote packets --run <dir> --set H|R --out <dir> --pass-name first [--packs N]
    persona_weeknote scores --run <dir> --set H|R --idmap <file> --judged <files...> --out <f>
    persona_weeknote stability --first <scores.json> --again <scores.json> --out <report.md>
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import time
from collections.abc import Mapping, Sequence
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_preflight
from scripts import persona_stability as ps
from scripts.persona_metrics import JUDGED_DAYS
from scripts.persona_report import JUDGE_PROFILE_KEYS, PRECISION_VI, load_jsonl

WEEK_RUBRIC_VERSION = "week-judge-v1-2026-12-20"
NOTE_KEYS = ("state", "headline", "summary", "claims")


def note_view(status: int, body: Any) -> dict[str, Any]:
    """What one week-note answer shows the reader. Pure."""

    ok = status == 200 and isinstance(body, dict)
    content = body.get("content") if ok else None
    content = content if isinstance(content, dict) else {}
    ready = ok and body.get("state") == "ready" and bool(content)
    return {
        "status": status,
        "state": body.get("state") if ok else None,
        "headline": content.get("headline") if ready else None,
        "summary": content.get("summary") if ready else None,
        "claims": [c.get("text") for c in content.get("claims") or [] if c.get("text")]
        if ready
        else [],
        "content_version": (body.get("versions") or {}).get("content") if ok else None,
    }


def collect_persona(persona: dict[str, Any], db_url: str) -> list[dict[str, Any]]:
    import time_machine

    from scripts import persona_reach, persona_sim

    rows: list[dict[str, Any]] = []
    with time_machine.travel(persona_reach._instant(0), tick=False):
        client = persona_reach._client(db_url, week_note_enabled=True)
        persona_sim._setup(client, persona)
    for day in JUDGED_DAYS:
        with time_machine.travel(persona_reach._instant(day), tick=False):
            response = client.get("/v1/week-note")
        body = response.json() if response.content else None
        rows.append({"persona": persona["id"], "day": day, **note_view(response.status_code, body)})
    return rows


def _worker(batch: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="la-lanh-weeknote-") as tmp:
        db_url = f"sqlite+aiosqlite:///{tmp}/weeknote-{os.getpid()}.db"
        for persona in batch:
            started = time.monotonic()
            try:
                rows = collect_persona(persona, db_url)
            except Exception as error:  # one broken persona must not hide the others
                rows = [
                    {
                        "persona": persona["id"],
                        "day": day,
                        "status": 0,
                        "error": f"setup: {type(error).__name__}: {str(error)[:200]}",
                    }
                    for day in JUDGED_DAYS
                ]
            out.extend(rows)
            print(f"{persona['id']} {time.monotonic() - started:.1f}s", file=sys.stderr, flush=True)
    return out


def cmd_collect(set_name: str, out: Path, workers: int) -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    sets = l4.load_sets()
    people = l4.people_of(pool, sets[set_name])
    persona_preflight.require(people)
    out.mkdir(parents=True, exist_ok=True)
    batches = [people[i::workers] for i in range(workers)]
    with ProcessPoolExecutor(max_workers=workers) as executor:
        rows = [row for batch in executor.map(_worker, [b for b in batches if b]) for row in batch]
    rows.sort(key=lambda r: (r["persona"], r["day"]))
    with (out / "weeknotes.jsonl").open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    states: dict[str, int] = {}
    for row in rows:
        key = str(row.get("state") or row.get("error") or row.get("status"))
        states[key] = states.get(key, 0) + 1
    meta = {
        "git_head": _git_head(),
        "set": set_name,
        "personas": len(people),
        "rows": len(rows),
        "states": states,
        "flags": "week_note_enabled=True in this process only; release-like otherwise",
        "database": "temporary SQLite per worker, deleted afterwards",
    }
    (out / "meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(json.dumps(meta, ensure_ascii=False))
    persona_preflight.require(people, rows)  # after the files: a bad run stays readable


def _git_head() -> str:
    import subprocess

    return subprocess.run(
        ["git", "rev-parse", "HEAD"],  # noqa: S607
        cwd=l4.ROOT,
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()


# ---------------------------------------------------------------- packets and scoring


def flat_days(packet: Mapping[str, Any]) -> list[dict[str, str]]:
    """The text of each week as plain strings, one per field (claims numbered)."""

    out: list[dict[str, str]] = []
    for day in packet["days"]:
        flat: dict[str, str] = {}
        for key in ("headline", "summary"):
            if isinstance(day.get(key), str):
                flat[key] = day[key]
        for index, claim in enumerate(day.get("claims") or [], start=1):
            flat[f"claim_{index}"] = claim
        out.append(flat)
    return out


def build_week_packets(
    people: Sequence[Mapping[str, Any]], rows: Sequence[Mapping[str, Any]]
) -> list[dict[str, Any]]:
    by_persona: dict[str, dict[int, Mapping[str, Any]]] = {}
    for row in rows:
        by_persona.setdefault(row["persona"], {})[row["day"]] = row
    packets: list[dict[str, Any]] = []
    for person in people:
        seen = by_persona.get(person["id"], {})
        missing = [d for d in JUDGED_DAYS if d not in seen or seen[d].get("status") != 200]
        if missing:
            raise ValueError(f"{person['id']}: Note Tuần thiếu hoặc lỗi ở ngày {missing}")
        profile = {key: person.get(key) for key in JUDGE_PROFILE_KEYS}
        profile["what_they_entered"] = PRECISION_VI[person["birth"]["precision"]]
        days = []
        for day in JUDGED_DAYS:
            row = seen[day]
            days.append({k: row.get(k) for k in NOTE_KEYS})
        packets.append({"persona": person["id"], "profile": profile, "days": days})
    return packets


def apply_evidence_rule(
    records: dict[str, dict[str, Any]],
    evidence: Mapping[str, Sequence[Any]],
    packets: Mapping[str, Mapping[str, Any]],
) -> int:
    """A "good" or "bad" week stands only with both quoted sentences found word for word.

    Turns the rest into "none" and recomputes ``understood``; returns how many marks were dropped.
    """

    dropped = 0
    for pid, record in records.items():
        packet = packets.get(pid)
        if packet is None:
            continue
        weeks = flat_days(packet)
        profile_text = [ps._plain(v) for v in packet["profile"].values() if isinstance(v, str)] + [
            ps._plain(x)
            for v in packet["profile"].values()
            if isinstance(v, list)
            for x in v
            if isinstance(x, str)
        ]
        marks = record["marks"]["understood"]
        items = list(evidence.get(pid, [None] * len(marks)))
        for index, mark in enumerate(marks):
            if mark == "none":
                continue
            item = items[index] if index < len(items) else None
            ok = False
            if isinstance(item, dict):
                note = ps._plain(item.get("note", ""))
                prof = ps._plain(item.get("profile", ""))
                ok = (
                    bool(note)
                    and bool(prof)
                    and any(note in ps._plain(v) for v in weeks[index].values())
                    and any(prof in text for text in profile_text)
                )
            if not ok:
                marks[index] = "none"
                dropped += 1
        record["understood"] = ps.day_score(marks)
    return dropped


def cmd_packets(
    run: Path, set_name: str, out: Path, pass_name: str, packs: int | None, idmap_out: Path | None
) -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    sets = l4.load_sets()
    people = l4.people_of(pool, sets[set_name])
    packets = build_week_packets(people, load_jsonl(run / "weeknotes.jsonl"))
    judge_id = ps.make_judge_ids([p["persona"] for p in packets])
    ps.check_judge_ids(judge_id)
    idmap_path = idmap_out or ps.default_idmap_path(out)
    if idmap_path.resolve() == out.resolve() or out.resolve() in idmap_path.resolve().parents:
        raise ValueError("The id mapping must not sit inside the folder judges are given.")
    count = packs or max(1, -(-len(packets) // l4.PACK_SIZE))
    out.mkdir(parents=True, exist_ok=True)
    seed_name = f"{WEEK_RUBRIC_VERSION}:{pass_name}"
    order = ps.split_for_pass(packets, seed_name, count, None)
    for index, batch in enumerate(order, start=1):
        blind = [{**p, "persona": judge_id[p["persona"]]} for p in batch]
        (out / f"{pass_name}-{index:02d}.json").write_text(
            json.dumps(blind, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    idmap_path.write_text(
        json.dumps(
            {
                "about": "PRIVATE until judging is done: judge id to case id.",
                "rubric": WEEK_RUBRIC_VERSION,
                "judge_id_to_case": {opaque: real for real, opaque in judge_id.items()},
            },
            ensure_ascii=False,
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"{len(packets)} people in {count} packs: {out} (mapping {idmap_path})")


def cmd_scores(
    run: Path, set_name: str, idmap_path: Path, judged: Sequence[str], out: Path
) -> None:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    sets = l4.load_sets()
    ids = sets[set_name]
    packets = build_week_packets(l4.people_of(pool, ids), load_jsonl(run / "weeknotes.jsonl"))
    shown = {p["persona"]: {**p, "days": flat_days(p)} for p in packets}
    idmap = ps.load_idmap(idmap_path)
    records: dict[str, dict[str, Any]] = {}
    evidence: dict[str, Sequence[Any]] = {}
    complaints: dict[str, str] = {}
    for path in judged:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        scores = ps.to_real_ids(ps.parse_scores(raw), idmap)
        twice = sorted(set(scores) & set(records))
        if twice:
            raise ValueError(f"{path}: scored twice: {twice[:5]}")
        records.update(scores)
        for item in raw:
            pid = idmap.get(item["persona"])
            if pid is None:
                continue
            ev = item.get("evidence")
            evidence[pid] = ev if isinstance(ev, list) else []
            if isinstance(item.get("complaint"), str):
                complaints[pid] = item["complaint"]
    missing = sorted(set(ids) - set(records))
    if missing:
        raise ValueError(f"{len(missing)} người chưa được chấm: {missing[:5]}")
    dropped_flags = ps.apply_quote_rule(records, shown)
    dropped_marks = apply_evidence_rule(records, evidence, {p["persona"]: p for p in packets})
    people = {
        pid: {
            "understood": records[pid]["understood"],
            "marks": records[pid]["marks"]["understood"],
            "flags": {k: bool(records[pid][k]) for k in ps.FLAGS},
            "complaint": complaints.get(pid, ""),
            "ready_weeks": sum(1 for d in shown[pid]["days"] if d),
        }
        for pid in ids
    }
    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    out.write_text(
        json.dumps(
            {
                "rubric": WEEK_RUBRIC_VERSION,
                "git_head": meta.get("git_head"),
                "set": set_name,
                "n": len(people),
                "flags_dropped_without_quote": len(dropped_flags),
                "marks_dropped_without_evidence": dropped_marks,
                "people": people,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"{len(people)} người; bỏ {len(dropped_flags)} cờ và {dropped_marks} dấu: {out}")


def stability(first: Mapping[str, Any], again: Mapping[str, Any]) -> dict[str, Any]:
    """The pre-registered stability marks for one scored question and the five flags."""

    ids = sorted(set(first["people"]) & set(again["people"]))
    n = len(ids)
    a = [first["people"][pid]["understood"] for pid in ids]
    b = [again["people"][pid]["understood"] for pid in ids]
    shift = abs((sum(b) - sum(a)) / n) if n else None
    far = sum(1 for x, y in zip(a, b, strict=True) if abs(x - y) >= ps.FAR_POINTS)
    differing_flags = {
        flag: sum(
            1
            for pid in ids
            if first["people"][pid]["flags"][flag] != again["people"][pid]["flags"][flag]
        )
        for flag in ps.FLAGS
    }
    checks = {
        "mean_shift_max_0.15": shift is not None and shift <= ps.MAX_MEAN_SHIFT,
        "far_people_max_10pct": n > 0 and 100.0 * far / n <= ps.MAX_FAR_PERSONAS_PCT,
        "flags_identical": all(v == 0 for v in differing_flags.values()),
    }
    return {
        "n": n,
        "mean_first": sum(a) / n if n else None,
        "mean_again": sum(b) / n if n else None,
        "mean_shift": shift,
        "far_people": far,
        "differing_flags": differing_flags,
        "checks": checks,
        "stable": n > 0 and all(checks.values()),
    }


def cmd_stability(first: Path, again: Path, out: Path) -> bool:
    result = stability(
        json.loads(first.read_text(encoding="utf-8")),
        json.loads(again.read_text(encoding="utf-8")),
    )
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for name, ok in result["checks"].items():
        print(f"{'PASS' if ok else 'FAIL'}  {name}")
    print("ỔN ĐỊNH" if result["stable"] else "KHÔNG ỔN ĐỊNH: chỉ là chấm thăm dò")
    return bool(result["stable"])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    co = sub.add_parser("collect")
    co.add_argument("--set", dest="set_name", choices=["H", "R"], required=True)
    co.add_argument("--out", required=True)
    co.add_argument("--workers", type=int, default=3)
    pk = sub.add_parser("packets")
    pk.add_argument("--run", required=True)
    pk.add_argument("--set", dest="set_name", choices=["H", "R"], required=True)
    pk.add_argument("--out", required=True)
    pk.add_argument("--pass-name", default="first")
    pk.add_argument("--packs", type=int, default=None)
    pk.add_argument("--idmap", default=None)
    sc = sub.add_parser("scores")
    sc.add_argument("--run", required=True)
    sc.add_argument("--set", dest="set_name", choices=["H", "R"], required=True)
    sc.add_argument("--idmap", required=True)
    sc.add_argument("--judged", nargs="+", required=True)
    sc.add_argument("--out", required=True)
    st = sub.add_parser("stability")
    st.add_argument("--first", required=True)
    st.add_argument("--again", required=True)
    st.add_argument("--out", required=True)
    args = parser.parse_args()
    if args.cmd == "collect":
        cmd_collect(args.set_name, Path(args.out), args.workers)
    elif args.cmd == "packets":
        cmd_packets(
            Path(args.run),
            args.set_name,
            Path(args.out),
            args.pass_name,
            args.packs,
            Path(args.idmap) if args.idmap else None,
        )
    elif args.cmd == "scores":
        cmd_scores(Path(args.run), args.set_name, Path(args.idmap), args.judged, Path(args.out))
    else:
        if not cmd_stability(Path(args.first), Path(args.again), Path(args.out)):
            raise SystemExit(persona_preflight.EXIT_NO_RESULT)  # unstable rubric: stop the pipeline


if __name__ == "__main__":
    main()
