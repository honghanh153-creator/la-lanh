"""The "gửi hoặc rủ" (send or invite) step of the persona measurement (plan T5-01, #1424).

Same fake people (set H), same four judged days and same judge route as the L4 round. The judge
reads what the app showed plus the written list of places the build offers for sending or
inviting (qa/personas/share/judge-share-v1-2026-12-28.md) and answers the three questions of
the 14.11 concept round. A yes counts only when it names a listed place that this person can
use. Simulation with an AI judge: not a measurement of real people.

    persona_share packets --run <dir> --build <sha> --out <dir> [--pass-name first] [--idmap f]
    persona_share report  --idmap <f> --judged <files...> --out <f.json>
"""

from __future__ import annotations

import argparse
import hashlib
import json
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_stability as ps
from scripts.persona_report import load_jsonl

VERSION = "judge-share-v1-2026-12-28"
INSTRUCTIONS = l4.QA / "share" / f"{VERSION}.md"
CONTROL_SEED = "share-ctl:2026-12-28"
CONTROL_LINES = {
    "never": "Không bao giờ gửi, đăng hay chia sẻ bất cứ thứ gì từ app cho ai, và không rủ ai "
    "dùng app.",
    "eager": "Đang rất muốn gửi một câu đọc được trong app này cho bạn thân và chắc chắn sẽ "
    "làm ngay khi đọc thấy.",
}
CONTROLS_PER_KIND = 5
CONTROLS_NEEDED = 9  # of 10, or the round is refused
SEND_SURFACES = ("note_card", "birth_card")
INVITE_SURFACES = ("radar_invite", "note_card", "birth_card")
BOOL_KEYS = ("send_or_post", "invite", "save_image")
TEXT_KEYS = ("persona", "send_surface", "send_quote", "invite_surface", "share_specific")
QUOTE_FIELDS = ("headline", "explanation")
RADAR_PRECISION = ("exact", "approximate")  # the build asks for birth time and place


def _rank(pid: str) -> str:
    return hashlib.sha256(f"{CONTROL_SEED}:{pid}".encode()).hexdigest()


def controls(packets: Sequence[Mapping[str, Any]]) -> list[tuple[str, str, dict[str, Any]]]:
    """Ten copies of real packets whose situation gains a line with a known right answer."""

    sources = sorted(packets, key=lambda p: _rank(p["persona"]))[: 2 * CONTROLS_PER_KIND]
    out = []
    for index, source in enumerate(sources):
        kind = "never" if index < CONTROLS_PER_KIND else "eager"
        cid = f"S-{kind}-{index:02d}"
        profile = dict(source["profile"])
        profile["situation"] = f"{profile['situation']} {CONTROL_LINES[kind]}"
        out.append((cid, source["persona"], {**source, "persona": cid, "profile": profile}))
    return out


def cmd_packets(
    run: Path,
    build: str,
    out: Path,
    pass_name: str,
    idmap_out: Path | None,
    pool_path: Path = l4.POOL,
    sets_path: Path = l4.SETS_PATH,
) -> None:
    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    if meta.get("git_head") != build:
        raise ValueError(f"Lần chạy là của bản {meta.get('git_head')}, không phải bản {build}.")
    pool = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    ids = l4.load_sets(sets_path, pool_path)["H"]
    packets = ps.build_packets(
        l4.people_of(pool, ids), load_jsonl(run / "transcript.jsonl"), l4.all_days
    )
    planted = controls(packets)
    cases = [*packets, *[packet for _cid, _src, packet in planted]]
    judge_id = ps.make_judge_ids([p["persona"] for p in cases])
    ps.check_judge_ids(judge_id)
    idmap_path = idmap_out or ps.default_idmap_path(out)
    if idmap_path.resolve() == out.resolve() or out.resolve() in idmap_path.resolve().parents:
        raise ValueError("The id mapping must not sit inside the folder judges are given.")
    out.mkdir(parents=True, exist_ok=True)
    twins = {cid: src for cid, src, _packet in planted}
    count = -(-len(cases) // l4.PACK_SIZE)
    split = ps.split_for_pass(cases, f"share:{pass_name}", count, twins)
    for index, batch in enumerate(split, start=1):
        blind = [{**p, "persona": judge_id[p["persona"]]} for p in batch]
        (out / f"{pass_name}-{index:02d}.json").write_text(
            json.dumps(blind, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    precision = {p["id"]: p["birth"]["precision"] for p in pool}
    cases_private = {
        judge_id[p["persona"]]: {
            "case": p["persona"],
            "precision": precision[twins.get(p["persona"], p["persona"])],
            "texts": [day[field] for day in p["days"] for field in QUOTE_FIELDS if day.get(field)],
        }
        for p in cases
    }
    idmap_path.write_text(
        json.dumps(
            {"version": VERSION, "build": build, "cases": cases_private},
            ensure_ascii=False,
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )


def read_judged(paths: Sequence[Path], known: Mapping[str, Any]) -> dict[str, dict[str, Any]]:
    """Every case of the pass exactly once, every field present and of the right type."""

    out: dict[str, dict[str, Any]] = {}
    for path in paths:
        for record in json.loads(path.read_text(encoding="utf-8")):
            ok = set(record) == {*BOOL_KEYS, *TEXT_KEYS}
            ok = ok and all(isinstance(record[k], bool) for k in BOOL_KEYS)
            ok = ok and all(isinstance(record[k], str) for k in TEXT_KEYS)
            if not ok:
                raise ValueError(f"{path.name}: bản ghi sai khuôn: {record.get('persona')}")
            jid = record["persona"]
            if jid not in known or jid in out:
                raise ValueError(f"{path.name}: mã lạ hoặc lặp: {jid}")
            out[jid] = record
    missing = set(known) - set(out)
    if missing:
        raise ValueError(f"Thiếu {len(missing)} người trong lượt chấm, không tính tỷ lệ.")
    return out


def _plain(text: str) -> str:
    return " ".join(text.split()).casefold().strip(' ."“”…')


def _quoted(record: Mapping[str, Any], case: Mapping[str, Any]) -> bool:
    quote = _plain(record["send_quote"])
    return len(quote) >= 8 and any(quote in _plain(text) for text in case["texts"])


def counted(record: Mapping[str, Any], case: Mapping[str, Any]) -> tuple[bool, bool]:
    """(send counts, invite counts) for one record."""

    send = record["send_or_post"] and record["send_surface"] in SEND_SURFACES
    if send and record["send_surface"] == "note_card":
        send = _quoted(record, case)
    surface = record["invite_surface"]
    invite = record["invite"] and surface in INVITE_SURFACES
    if invite and surface == "note_card":
        invite = _quoted(record, case)
    if invite and surface == "radar_invite":
        invite = case["precision"] in RADAR_PRECISION
    return bool(send), bool(invite)


def summarise(judged: Mapping[str, Mapping[str, Any]], cases: Mapping[str, Any]) -> dict[str, Any]:
    people: list[str] = []
    right = planted = 0
    for jid, case in cases.items():
        if case["case"].startswith("S-"):
            planted += 1
            said = any(counted(judged[jid], case))
            raw = judged[jid]["send_or_post"] or judged[jid]["invite"]
            right += (not raw) if case["case"].startswith("S-never") else said
        else:
            people.append(jid)
    if planted != 2 * CONTROLS_PER_KIND or right < CONTROLS_NEEDED:
        raise ValueError(f"Đối chứng cài sẵn đúng {right}/{planted}: lượt chấm không dùng được.")
    marks = {jid: counted(judged[jid], cases[jid]) for jid in people}
    senders = [jid for jid in people if any(marks[jid])]
    return {
        "n": len(people),
        "send_or_invite": len(senders),
        "send": sum(marks[j][0] for j in people),
        "invite": sum(marks[j][1] for j in people),
        "specific": sum(bool(judged[j]["share_specific"].strip()) for j in senders),
        "raw_send_or_invite": sum(judged[j]["send_or_post"] or judged[j]["invite"] for j in people),
        "save_image": sum(judged[j]["save_image"] for j in people),
        "send_surface": {
            s: sum(marks[j][0] and judged[j]["send_surface"] == s for j in people)
            for s in SEND_SURFACES
        },
        "invite_surface": {
            s: sum(marks[j][1] and judged[j]["invite_surface"] == s for j in people)
            for s in INVITE_SURFACES
        },
        "senders": sorted(cases[j]["case"] for j in senders),
        "controls_right": right,
        "controls": planted,
    }


def cmd_report(idmap_path: Path, judged_paths: Sequence[Path], out: Path) -> None:
    idmap = json.loads(idmap_path.read_text(encoding="utf-8"))
    judged = read_judged(judged_paths, idmap["cases"])
    result = {
        "version": idmap["version"],
        "build": idmap["build"],
        **summarise(judged, idmap["cases"]),
    }
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "senders"}, ensure_ascii=False))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    pk = sub.add_parser("packets")
    pk.add_argument("--run", required=True)
    pk.add_argument("--build", required=True)
    pk.add_argument("--out", required=True)
    pk.add_argument("--pass-name", default="first")
    pk.add_argument("--idmap", default=None)
    rp = sub.add_parser("report")
    rp.add_argument("--idmap", required=True)
    rp.add_argument("--judged", nargs="+", required=True)
    rp.add_argument("--out", required=True)
    args = parser.parse_args()
    if args.command == "packets":
        cmd_packets(
            Path(args.run),
            args.build,
            Path(args.out),
            args.pass_name,
            Path(args.idmap) if args.idmap else None,
        )
    else:
        cmd_report(Path(args.idmap), [Path(p) for p in args.judged], Path(args.out))


if __name__ == "__main__":
    main()
