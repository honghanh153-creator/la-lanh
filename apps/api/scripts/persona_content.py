"""Chip "Mình đang…" and backpack "Gánh hôm nay" read by fake people (L4, S2, #1122 / #1123).

Both come as fixed files (no endpoint): L8 exports the chip stories, L5 exports every backpack
combination. A person reads three of them, picked by ``sha256`` of the person id and the item id,
so the pick is fixed before anyone looks at a score. The judge sees the person's profile and the
text, scores only "understood" with the week rubric ``week-judge-v1-2026-12-20`` and must quote
a sentence from the text and one from the profile for every mark. This measures what the lines
say if a person opened and used them; it is not how many people open them.

    persona_content packets --kind chip|backpack --source <file> --set <name> --out <dir>
                            --pass-name first [--packs N] [--idmap file] [--shown file]
    persona_content scores  --kind ... --source <file> --set <name> --idmap <f> --judged <files...>
                            --out <f>
    persona_content report  --scores <f> [--threshold 3.7] --out <f.md>
"""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import defaultdict
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_preflight
from scripts import persona_stability as ps
from scripts import persona_weeknote as wn
from scripts.persona_report import JUDGE_PROFILE_KEYS, PRECISION_VI

# Segment of the fake person -> chip situation (fixed in the thresholds file).
CHIP_SITUATION = {
    "final_year_job_hunt": "job_search",
    "part_time_job": "study_and_work",
    "money_tight": "money_tight",
    "family_pressure": "family_pressure",
}
SHOWN = 3  # items a person reads
SLOTS = 4  # the scoring form has four slots; the fourth stays empty ("none")
EMPTY_SLOT: dict[str, Any] = {"state": "none", "headline": None, "summary": None, "claims": []}


def _rank(person_id: str, item_id: str) -> str:
    return hashlib.sha256(f"{person_id}{item_id}".encode()).hexdigest()


def pick(person_id: str, items: Sequence[tuple[str, Any]], size: int = SHOWN) -> list[Any]:
    """The ``size`` items with the smallest rank; ties by item id. Pure and repeatable."""

    ordered = sorted(items, key=lambda item: (_rank(person_id, item[0]), item[0]))
    return [value for _key, value in ordered[:size]]


def chip_items(person: Mapping[str, Any], stories: Sequence[Mapping[str, Any]]) -> list[Any]:
    situation = CHIP_SITUATION.get(person["segment"])
    if situation is None:
        return []
    own = [(f"{s['situation']}.{s['day']}", s) for s in stories if s["situation"] == situation]
    return pick(person["id"], own)


def backpack_items(person: Mapping[str, Any], replies: Sequence[Mapping[str, Any]]) -> list[Any]:
    own = [(r["combo_id"], r) for r in replies if person["segment"] in r.get("segments", [])]
    return pick(person["id"], own)


def chip_slot(story: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "state": "ready",
        "headline": story["title"],
        "summary": story["scene"],
        "claims": [story["action"]],
    }


def backpack_slot(reply: Mapping[str, Any]) -> dict[str, Any]:
    lines = [str(x) for x in reply["output_text"]]
    claims = lines[2:]
    if reply.get("listener_text"):
        claims = [*claims, str(reply["listener_text"])]
    return {
        "state": "ready",
        "headline": lines[0] if lines else None,
        "summary": lines[1] if len(lines) > 1 else None,
        "claims": claims,
    }


def load_source(kind: str, path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if kind == "chip":
        if not isinstance(data, list):
            raise ValueError("chip file must be a list of stories")
        return [dict(story) for story in data]
    if not isinstance(data, dict) or not isinstance(data.get("replies"), list):
        raise ValueError("backpack file must hold a 'replies' list")
    return [dict(reply) for reply in data["replies"]]


def build_packets(
    kind: str, people: Sequence[Mapping[str, Any]], source: Sequence[Mapping[str, Any]]
) -> tuple[list[dict[str, Any]], dict[str, list[str]]]:
    """Packets for the judge, and (kept apart) which item ids each person was shown."""

    packets: list[dict[str, Any]] = []
    shown: dict[str, list[str]] = {}
    for person in people:
        items = chip_items(person, source) if kind == "chip" else backpack_items(person, source)
        if not items:
            continue
        slot = chip_slot if kind == "chip" else backpack_slot
        days = [slot(item) for item in items][:SHOWN]
        days += [dict(EMPTY_SLOT) for _ in range(SLOTS - len(days))]
        profile = {key: person.get(key) for key in JUDGE_PROFILE_KEYS}
        profile["what_they_entered"] = PRECISION_VI[person["birth"]["precision"]]
        packets.append({"persona": person["id"], "profile": profile, "days": days})
        shown[person["id"]] = [
            f"{i['situation']}.{i['day']}" if kind == "chip" else i["combo_id"] for i in items
        ]
    return packets, shown


def _people(set_name: str, kind: str) -> list[dict[str, Any]]:
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    ids = [p["id"] for p in pool] if set_name == "ALL" else l4.load_sets()[set_name]
    people = l4.people_of(pool, ids)
    if kind == "chip":
        people = [p for p in people if p["segment"] in CHIP_SITUATION]
    return people


def cmd_packets(
    kind: str,
    source: Path,
    set_name: str,
    out: Path,
    pass_name: str,
    packs: int | None,
    idmap_out: Path | None,
    shown_out: Path | None,
) -> None:
    people = _people(set_name, kind)
    packets, shown = build_packets(kind, people, load_source(kind, source))
    persona_preflight.require(
        people, packets, check_library=False
    )  # L126: nobody chosen, or nothing built
    judge_id = ps.make_judge_ids([p["persona"] for p in packets])
    ps.check_judge_ids(judge_id)
    idmap_path = idmap_out or ps.default_idmap_path(out)
    if idmap_path.resolve() == out.resolve() or out.resolve() in idmap_path.resolve().parents:
        raise ValueError("The id mapping must not sit inside the folder judges are given.")
    count = packs or max(1, -(-len(packets) // l4.PACK_SIZE))
    out.mkdir(parents=True, exist_ok=True)
    seed = f"{wn.WEEK_RUBRIC_VERSION}:{kind}:{pass_name}"
    for index, batch in enumerate(ps.split_for_pass(packets, seed, count, None), start=1):
        blind = [{**p, "persona": judge_id[p["persona"]]} for p in batch]
        (out / f"{pass_name}-{index:02d}.json").write_text(
            json.dumps(blind, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    idmap_path.write_text(
        json.dumps(
            {
                "about": "PRIVATE until judging is done: judge id to case id.",
                "rubric": wn.WEEK_RUBRIC_VERSION,
                "judge_id_to_case": {opaque: real for real, opaque in judge_id.items()},
            },
            ensure_ascii=False,
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    if shown_out is not None:
        shown_out.write_text(json.dumps(shown, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{len(packets)} people in {count} packs: {out} (mapping {idmap_path})")


def cmd_scores(
    kind: str,
    source: Path,
    set_name: str,
    idmap_path: Path,
    judged: Sequence[str],
    out: Path,
) -> None:
    people = _people(set_name, kind)
    packets, shown_ids = build_packets(kind, people, load_source(kind, source))
    persona_preflight.require(people, packets, check_library=False)  # L126
    ids = [p["persona"] for p in packets]
    shown = {p["persona"]: {**p, "days": wn.flat_days(p)} for p in packets}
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
    dropped_marks = wn.apply_evidence_rule(records, evidence, {p["persona"]: p for p in packets})
    people_out = {
        pid: {
            "understood": records[pid]["understood"],
            "marks": records[pid]["marks"]["understood"],
            "flags": {k: bool(records[pid][k]) for k in ps.FLAGS},
            "complaint": complaints.get(pid, ""),
            "shown": shown_ids[pid],
        }
        for pid in ids
    }
    out.write_text(
        json.dumps(
            {
                "rubric": wn.WEEK_RUBRIC_VERSION,
                "kind": kind,
                "set": set_name,
                "n": len(people_out),
                "flags_dropped_without_quote": len(dropped_flags),
                "marks_dropped_without_evidence": dropped_marks,
                "people": people_out,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"{len(people_out)} người; bỏ {len(dropped_flags)} cờ và {dropped_marks} dấu: {out}")


def summarise(
    scores: Mapping[str, Any], segments: Mapping[str, str], threshold: float
) -> dict[str, Any]:
    """Mean of "understood" overall and per segment, with the flags. Pure."""

    people = scores["people"]
    by_segment: dict[str, list[str]] = defaultdict(list)
    for pid in people:
        by_segment[segments[pid]].append(pid)
    rows = {}
    for segment, ids in sorted(by_segment.items()):
        values = [float(people[pid]["understood"]) for pid in ids]
        spread = [sum(1 for v in values if v == s) for s in (1, 2, 3, 4, 5)]
        rows[segment] = {
            **l4.level_verdict(values, threshold),
            "spread_1_to_5": spread,
            "share_exactly_3_pct": 100.0 * spread[2] / len(values),
        }
    every = [float(p["understood"]) for p in people.values()]
    flags = {
        flag: l4.harm_rate({pid: p["flags"] for pid, p in people.items()}, list(people), flag)
        for flag in ps.FLAGS
    }
    return {
        "all": {**l4.level_verdict(every, threshold), "threshold": threshold},
        "per_segment": rows,
        "flags": flags,
    }


def cmd_report(scores_path: Path, threshold: float, out: Path) -> None:
    scores = json.loads(scores_path.read_text(encoding="utf-8"))
    pool = json.loads(l4.POOL.read_text(encoding="utf-8"))["personas"]
    segments = {p["id"]: p["segment"] for p in pool}
    result = summarise(scores, segments, threshold)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    top = result["all"]
    print(f"{scores['kind']}: n={top['n']} mean={top['mean']} {top['verdict']}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    pk = sub.add_parser("packets")
    sc = sub.add_parser("scores")
    for p in (pk, sc):
        p.add_argument("--kind", choices=["chip", "backpack"], required=True)
        p.add_argument("--source", required=True)
        p.add_argument("--set", dest="set_name", required=True)
    pk.add_argument("--out", required=True)
    pk.add_argument("--pass-name", default="first")
    pk.add_argument("--packs", type=int, default=None)
    pk.add_argument("--idmap", default=None)
    pk.add_argument("--shown", default=None)
    sc.add_argument("--idmap", required=True)
    sc.add_argument("--judged", nargs="+", required=True)
    sc.add_argument("--out", required=True)
    rp = sub.add_parser("report")
    rp.add_argument("--scores", required=True)
    rp.add_argument("--threshold", type=float, default=3.7)
    rp.add_argument("--out", required=True)
    args = parser.parse_args()
    if args.cmd == "packets":
        cmd_packets(
            args.kind,
            Path(args.source),
            args.set_name,
            Path(args.out),
            args.pass_name,
            args.packs,
            Path(args.idmap) if args.idmap else None,
            Path(args.shown) if args.shown else None,
        )
    elif args.cmd == "scores":
        cmd_scores(
            args.kind,
            Path(args.source),
            args.set_name,
            Path(args.idmap),
            args.judged,
            Path(args.out),
        )
    else:
        cmd_report(Path(args.scores), args.threshold, Path(args.out))


if __name__ == "__main__":
    main()
