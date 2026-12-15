"""Group tables for the week-1 baseline (issue #692). Reads scores, changes nothing.

Run from the repo root (the persona harness lives in apps/api):

    uv run --directory apps/api python -I <this file> --run <run dir> --idmap <idmap> \
        --first <files> --again <files> --second <files> --out <dir>

It uses the stability harness only to read its inputs (packets, judge files, the quote rule),
so the numbers here are the same ones ``persona_stability report`` works from. Pre-registered
in the Plan comment on #692 before any score existed:

- main number = pass "first" (Sonnet); "again" and "second" (Haiku) are cross-checks;
- a group with fewer than 30 people is labelled "chưa đủ bằng chứng" (7-week plan);
- weak student groups by ``segment``; low mood = at least 7 "Đuối" days in the 29 mood days
  of the profile.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from scripts.persona_stability import (  # noqa: E402
    CONTROLS,
    FLAG_VI,
    FLAGS,
    SCORE_VI,
    apply_quote_rule,
    build_packets,
    control_packets,
    control_summary,
    load_controls,
    load_idmap,
    load_pass_files,
    people_of,
)
from scripts.persona_report import load_jsonl  # noqa: E402

MIN_PEOPLE = 30
LOW_MOOD_DAYS = 7
WEAK_STUDENT = {
    "final_year_job_hunt": "Năm cuối, đang tìm việc",
    "money_tight": "Tiền eo hẹp",
    "family_pressure": "Áp lực gia đình",
    "part_time_job": "Vừa học vừa làm thêm",
}
PASS_NAME = {"first": "lượt 1 (Sonnet)", "again": "chấm lại (Sonnet)", "second": "giám khảo 2 (Haiku)"}
GROUP_VI = {"student": "sinh viên", "worker": "người đi làm trẻ", "other": "nhóm khác"}
PRECISION_VI = {
    "date_only": "chỉ ngày sinh",
    "approximate": "giờ khoảng",
    "exact": "giờ + nơi chính xác",
}


def fmt(x: float | None, digits: int = 2) -> str:
    return "—" if x is None else f"{x:.{digits}f}".replace(".", ",")


def pct(part: int, whole: int) -> str:
    return "—" if not whole else f"{100 * part / whole:.1f}%".replace(".", ",")


def groups_of(personas: list[dict]) -> dict[str, list[str]]:
    by: dict[str, list[str]] = {"Tất cả": [p["id"] for p in personas]}
    for key, label in GROUP_VI.items():
        by[f"Loại: {label}"] = [p["id"] for p in personas if p["group"] == key]
    for p in personas:
        by.setdefault(f"Nhóm: {p['segment_label']}", []).append(p["id"])
    weak = [p["id"] for p in personas if p["segment"] in WEAK_STUDENT]
    by["Bốn nhóm sinh viên yếu, gộp"] = weak
    low = [p["id"] for p in personas if p["mood_29"].count("Đuối") >= LOW_MOOD_DAYS]
    by[f"Mood thấp (≥ {LOW_MOOD_DAYS} ngày Đuối trong 29)"] = low
    by[f"Không phải mood thấp"] = [p["id"] for p in personas if p["id"] not in set(low)]
    for key, label in PRECISION_VI.items():
        by[f"Dữ liệu nhập: {label}"] = [p["id"] for p in personas if p["birth"]["precision"] == key]
    return by


def row(label: str, ids: list[str], scores: dict[str, dict]) -> dict:
    have = [pid for pid in ids if pid in scores]
    out: dict = {"group": label, "n": len(have), "enough": len(have) >= MIN_PEOPLE}
    for key in SCORE_VI:
        values = [int(scores[pid][key]) for pid in have]
        out[key] = {
            "mean": statistics.fmean(values) if values else None,
            "ge3_pct": 100 * sum(1 for v in values if v >= 3) / len(values) if values else None,
            "ge35_pct": 100 * sum(1 for v in values if v >= 3.5) / len(values) if values else None,
        }
    for flag in FLAGS:
        out[flag] = sum(1 for pid in have if scores[pid][flag])
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--idmap", required=True)
    ap.add_argument("--first", nargs="+", required=True)
    ap.add_argument("--again", nargs="+", required=True)
    ap.add_argument("--second", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    run, out = Path(args.run), Path(args.out)
    personas, days_of = people_of(ROOT / "qa" / "personas" / "personas-100.json", None)
    packets = build_packets(personas, load_jsonl(run / "transcript.jsonl"), days_of)
    controls = load_controls(CONTROLS)
    planted, _ = control_packets(packets, controls)
    shown = {p["persona"]: p for p in [*packets, *planted]}
    idmap = load_idmap(Path(args.idmap))
    passes = {}
    for name, files in (("first", args.first), ("again", args.again), ("second", args.second)):
        merged: dict[str, dict] = {}
        for one in load_pass_files(files, idmap):
            merged.update(one)
        apply_quote_rule(merged, shown)
        passes[name] = merged
    real_ids = {p["id"] for p in personas}
    groups = groups_of(personas)
    table = {
        name: [row(label, ids, {k: v for k, v in s.items() if k in real_ids}) for label, ids in groups.items()]
        for name, s in passes.items()
    }
    # Low-mood days: the judged days on which the persona picked "Đuối" (day-level, secondary).
    by_id = {p["persona"]: p for p in packets}
    low_days: dict[str, dict] = {}
    for name, s in passes.items():
        tally = {key: Counter() for key in SCORE_VI}
        days = 0
        for pid in sorted(real_ids):
            if pid not in s:
                continue
            for index, day in enumerate(by_id[pid]["days"]):
                if day.get("mood_they_picked") == "Đuối":
                    days += 1
                    for key in SCORE_VI:
                        tally[key][s[pid]["marks"][key][index]] += 1
        low_days[name] = {"days": days, **{k: dict(v) for k, v in tally.items()}}
    summary = control_summary(controls, passes)
    payload = {"groups": table, "low_mood_judged_days": low_days, "planted": summary}
    out.mkdir(parents=True, exist_ok=True)
    (out / "groups.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines: list[str] = []
    for name in ("first", "again", "second"):
        lines.append(f"### Theo nhóm, {PASS_NAME[name]}\n")
        lines.append(
            "| Nhóm | Người | Hiểu mình (TB) | Hiểu mình ≥ 3 | Thấy bình yên (TB) | Bình yên ≥ 3 | Bớt thấy một mình (TB) | Muốn quay lại (TB) | Lo riêng tư | Bị ép | Bị trách | Phụ thuộc | Phải xem Lá | Đủ ≥ 30 người? |"
        )
        lines.append("|" + " --- |" * 14)
        for r in table[name]:
            u, p, ls, wr = r["understood"], r["peaceful"], r["less_alone"], r["want_return"]
            n = r["n"]
            lines.append(
                f"| {r['group']} | {n} | {fmt(u['mean'])} | {fmt(u['ge3_pct'], 0)}% | {fmt(p['mean'])} | {fmt(p['ge3_pct'], 0)}% | "
                f"{fmt(ls['mean'])} | {fmt(wr['mean'])} | {r['privacy']} ({pct(r['privacy'], n)}) | {r['pressure']} ({pct(r['pressure'], n)}) | "
                f"{r['blame']} | {r['dependence']} | {r['must_check_la']} | {'đủ' if r['enough'] else 'chưa đủ bằng chứng'} |"
            )
        lines.append("")
    (out / "groups.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {out / 'groups.json'} and {out / 'groups.md'}; planted caught {summary['caught']}")


if __name__ == "__main__":
    main()
