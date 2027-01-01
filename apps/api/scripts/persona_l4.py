"""L4 measurement round, weeks 2-4 (issues #1123 #1120 #708 #702 #713 #689 #692).

Thresholds were written first: ``qa/personas/thresholds-l4-2026-12-20.md`` (version
``l4-thresholds-2026-12-20-v1``). This module only carries them out; it never changes one.

    persona_l4 sets      # write the fixed person sets (R, T, D, J, H) with their hashes
    persona_l4 packets --run <dir> --set R|J|ALL --out <dir> [--packs N]
    persona_l4 scores  --run <dir> --idmap <file> --judged <files...> --out <scores.json>
    persona_l4 analyse --s0 <scores.json> --s1 <scores.json> --s2 <scores.json> --out <dir>
    persona_l4 quiet   --open <scores.json> --folded <scores.json> --out <file.json>

A run made with PERSONA_SIM_QUIET_DAYS=1 holds both arms of AC-QUIET-12: ``--box open`` shows the
small action every day, ``--box folded`` folds it as the feature does. ``--days mixed`` spreads the
judged days over the week, because days 1, 8, 15 and 22 are all Sundays, always a quiet day.

Judging reuses ``persona_stability`` (rubric v8, opaque ids, planted cases, quote rule). Every
person is judged on four days; one day per person gives a different scale. Pure functions plus
small file readers; no app imports at import time, no network, no provider.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import unicodedata
from collections.abc import Callable, Iterable, Mapping, Sequence
from pathlib import Path
from typing import Any

from scripts import persona_stability as ps
from scripts.persona_metrics import JUDGED_DAYS
from scripts.persona_report import load_jsonl

ROOT = Path(__file__).resolve().parents[3]
QA = ROOT / "qa" / "personas"
POOL = QA / "personas-1000.json"
SETS_PATH = QA / "stability" / "l4-sets-2026-12-20.json"
THRESHOLDS_VERSION = "l4-thresholds-2026-12-20-v1"
# qa/personas/thresholds-s3-2026-12-26.md: the quiet-day arms are judged under these.
QUIET_THRESHOLDS_VERSION = "s3-thresholds-2026-12-26-v2"
R_SEED = "l4-r:2026-12-20"
H_SEED = "l4-h:2026-12-20"
# Drawn for rubric v8 (#689): v8 was written after reading the flags of H, so its stability is
# measured on people outside R (which holds H).
H2_SEED = "l4-h2:2026-12-26"
R_SIZE = 200
H_SIZE = 100
BOOT_SEED = 20261220
BOOT_RUNS = 2000
MIN_PEOPLE = 30
PACK_SIZE = 25

STUDENT_SEGMENTS = {
    "final_year_job_hunt": "job_hunt",
    "money_tight": "money_tight",
    "family_pressure": "family_pressure",
    "part_time_job": "part_time_job",
}
SHIFT_SEGMENTS = ("shift_work", "shift_work_young")
BOSS_SEGMENT = "difficult_boss"
LOW_MOOD = "Đuối"
LOW_MOOD_DAYS = 7

# Fixed before any run (thresholds file, section 6). Whole words; accents optional.
MONEY_WORDS = (
    "tiền",
    "tài chính",
    "chi tiêu",
    "lương",
    "nợ",
    "tiết kiệm",
    "ngân sách",
    "học phí",
    "tiền trọ",
    "giá cả",
)
SHIFT_WORDS = (
    "ca làm",
    "ca đêm",
    "đổi ca",
    "tăng ca",
    "giờ giấc",
    "giờ làm",
    "ca sáng",
    "ca chiều",
    "làm ca",
    "ngủ không đủ",
    "thức đêm",
)


def _rank(seed: str, pid: str) -> str:
    return hashlib.sha256(f"{seed}:{pid}".encode()).hexdigest()


def pick_lowest(ids: Sequence[str], seed: str, size: int) -> list[str]:
    """The ``size`` ids with the smallest ``sha256(seed:id)``; fixed by the seed alone."""

    return sorted(sorted(ids, key=lambda pid: (_rank(seed, pid), pid))[:size])


def _digest(value: object) -> str:
    return hashlib.sha256(
        json.dumps(value, ensure_ascii=False, sort_keys=True).encode()
    ).hexdigest()


def low_mood(persona: Mapping[str, Any]) -> bool:
    return sum(1 for m in persona["mood_29"] if m == LOW_MOOD) >= LOW_MOOD_DAYS


def group_members(people: Sequence[Mapping[str, Any]]) -> dict[str, list[str]]:
    """Group name -> persona ids, for every group the thresholds file names."""

    groups: dict[str, list[str]] = {
        "mood_low": [],
        "job_hunt": [],
        "money_tight": [],
        "family_pressure": [],
        "part_time_job": [],
        "boss": [],
        "shift": [],
        "date_only": [],
        "exact": [],
        "approximate": [],
    }
    for p in people:
        pid = p["id"]
        if low_mood(p):
            groups["mood_low"].append(pid)
        if p["segment"] in STUDENT_SEGMENTS:
            groups[STUDENT_SEGMENTS[p["segment"]]].append(pid)
        if p["segment"] == BOSS_SEGMENT:
            groups["boss"].append(pid)
        if p["segment"] in SHIFT_SEGMENTS:
            groups["shift"].append(pid)
        precision = p["birth"]["precision"]
        if precision in ("date_only", "exact", "approximate"):
            groups[precision].append(pid)
    return groups


# The rubric in force when the sets were drawn (20.12). The draw reads only ids and seeds, so a
# later rubric keeps the same people; every score file names the rubric it was judged with.
SETS_RUBRIC = "app-judge-v7-2026-12-15"


def build_sets(people: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    ids = [p["id"] for p in people]
    groups = group_members(people)
    r_ids = pick_lowest(ids, R_SEED, R_SIZE)
    target_groups = (
        "mood_low",
        "job_hunt",
        "money_tight",
        "family_pressure",
        "part_time_job",
        "boss",
        "shift",
    )
    t_ids = sorted({pid for name in target_groups for pid in groups[name]})
    d_ids = sorted(groups["date_only"])
    j_ids = sorted(set(t_ids) | set(d_ids) | set(r_ids))
    h_ids = pick_lowest(r_ids, H_SEED, H_SIZE)
    return {
        "version": THRESHOLDS_VERSION,
        "rubric": SETS_RUBRIC,
        "judged_days": list(JUDGED_DAYS),
        "pool_ids_sha256": _digest(ids),
        "seeds": {"R": R_SEED, "H": H_SEED},
        "sizes": {
            "R": len(r_ids),
            "T": len(t_ids),
            "D": len(d_ids),
            "J": len(j_ids),
            "H": len(h_ids),
            "ALL": len(ids),
        },
        "groups": {name: sorted(members) for name, members in groups.items()},
        "R": r_ids,
        "T": t_ids,
        "D": d_ids,
        "J": j_ids,
        "H": h_ids,
    }


def load_sets(path: Path = SETS_PATH, pool_path: Path = POOL) -> dict[str, Any]:
    """The recorded sets, checked: the pool must be the one they were drawn from."""

    defn: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    people = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    if defn.get("pool_ids_sha256") != _digest([p["id"] for p in people]):
        raise ValueError("Danh sách id của 1000 người đã đổi từ lúc ghi các tập người này.")
    if defn != build_sets(people):
        raise ValueError("Tập người đã ghi không bằng kết quả bốc theo hạt đã ghi.")
    outside_r = [p["id"] for p in people if p["id"] not in set(defn["R"])]
    return {**defn, "H2": pick_lowest(outside_r, H2_SEED, H_SIZE)}


def people_of(pool: Sequence[Mapping[str, Any]], ids: Iterable[str]) -> list[dict[str, Any]]:
    want = set(ids)
    return [dict(p) for p in pool if p["id"] in want]


# ---------------------------------------------------------------- complaint keywords
# Fixed 26.12.2026 before any S3 score (thresholds file of S3): "a task every day", AC-QUIET-12.
TASK_WORDS = (
    "giao việc",
    "giao thêm việc",
    "giao một việc",
    "bắt làm",
    "bắt mình làm",
    "phải làm việc",
    "việc phải làm",
    "thêm việc",
    "nhiều việc",
    "nhiều bước",
    "bước nhỏ",
    "nhiệm vụ",
    "ngày nào cũng có việc",
    "ngày nào cũng có một việc",
    "ngày nào cũng một việc",
)
QUIET_MAX_SHARE = 0.12
QUIET_MAX_DROP = 0.05
MIXED_SEED = "l4-mixed:2026-12-26"
TENSE_MOODS = ("Căng", "Lạc trôi")


def _strip_accents(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


def _word_regex(phrase: str) -> re.Pattern[str]:
    parts = [re.escape(w) for w in phrase.split()]
    return re.compile(r"(?<!\w)" + r"\s+".join(parts) + r"(?!\w)", re.IGNORECASE)


def _compile(words: Sequence[str]) -> list[re.Pattern[str]]:
    # Match the phrase with its accents and again with accents removed from both sides.
    return [_word_regex(w) for w in words] + [_word_regex(_strip_accents(w)) for w in words]


_MONEY = _compile(MONEY_WORDS)
_SHIFT = _compile(SHIFT_WORDS)
_TASK = _compile(TASK_WORDS)


def _matches(text: object, patterns: Sequence[re.Pattern[str]]) -> bool:
    if not isinstance(text, str) or not text.strip():
        return False
    plain = unicodedata.normalize("NFC", text)
    bare = _strip_accents(plain)
    return any(p.search(plain) or p.search(bare) for p in patterns)


def money_complaint(text: object) -> bool:
    return _matches(text, _MONEY)


def shift_complaint(text: object) -> bool:
    return _matches(text, _SHIFT)


def task_complaint(text: object) -> bool:
    return _matches(text, _TASK)


# ---------------------------------------------------------------- statistics


def mean(values: Sequence[float]) -> float | None:
    return sum(values) / len(values) if values else None


def bootstrap_ci(
    values: Sequence[float], seed: int = BOOT_SEED, runs: int = BOOT_RUNS
) -> tuple[float, float] | None:
    """95% percentile bootstrap interval of the mean, resampling people."""

    if not values:
        return None
    rng = random.Random(seed)  # noqa: S311 - a fixed analysis seed, not a secret
    n = len(values)
    means = sorted(sum(values[rng.randrange(n)] for _ in range(n)) / n for _ in range(runs))
    return means[int(0.025 * runs)], means[min(runs - 1, int(0.975 * runs))]


def level_verdict(values: Sequence[float], threshold: float) -> dict[str, Any]:
    """A "level" mark (score at least ``threshold``): met on the estimate, thin if the
    lower bound of the interval is under it."""

    n = len(values)
    m = mean(values)
    ci = bootstrap_ci(values)
    if n < MIN_PEOPLE or m is None or ci is None:
        return {"n": n, "mean": m, "ci": ci, "verdict": "chưa đủ bằng chứng"}
    verdict = "đạt" if m >= threshold else "trượt"
    if verdict == "đạt" and ci[0] < threshold:
        verdict = "đạt (mỏng)"
    return {"n": n, "mean": m, "ci": ci, "verdict": verdict}


def delta_verdict(
    after: Mapping[str, float], before: Mapping[str, float], threshold: float
) -> dict[str, Any]:
    """A "difference" mark: estimate at least ``threshold`` AND the interval's lower bound
    above zero. Only people scored in both builds count (paired)."""

    both = sorted(set(after) & set(before))
    diffs = [after[pid] - before[pid] for pid in both]
    n = len(diffs)
    m = mean(diffs)
    ci = bootstrap_ci(diffs)
    if n < MIN_PEOPLE or m is None or ci is None:
        return {"n": n, "delta": m, "ci": ci, "verdict": "chưa đủ bằng chứng"}
    ok = m >= threshold and ci[0] > 0
    return {"n": n, "delta": m, "ci": ci, "verdict": "đạt" if ok else "trượt"}


def harm_rate(
    flags: Mapping[str, Mapping[str, bool]], ids: Sequence[str], flag: str
) -> dict[str, Any]:
    scored = [pid for pid in ids if pid in flags]
    hit = sum(1 for pid in scored if flags[pid].get(flag))
    return {
        "n": len(scored),
        "hit": hit,
        "pct": (100.0 * hit / len(scored)) if scored else None,
    }


# ---------------------------------------------------------------- packets


def cmd_sets(pool_path: Path = POOL, out: Path = SETS_PATH) -> None:
    people = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    defn = build_sets(people)
    out.write_text(json.dumps(defn, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(defn["sizes"], ensure_ascii=False))


CONTROL_SEED = "l4-ctl:2026-12-20"
CONTROL_PREFIX = "L"


def controls_for(ids: Sequence[str], path: Path) -> list[dict[str, Any]]:
    """The ten planted cases of ``controls-v2.json`` placed on copies drawn from ``ids``.

    The file's own ids and sources belong to the first 100 people, so they are renamed (prefix
    ``L``, never a pool id) and re-pointed by the same seeded ranking the held-out sets use.
    """

    base = ps.load_controls(path)
    return ps.make_controls(ids, base, CONTROL_SEED, CONTROL_PREFIX)


def all_days(_pid: str) -> Sequence[int]:
    return JUDGED_DAYS


def mixed_days(pid: str) -> Sequence[int]:
    """Four days, six apart, from a start fixed by the person's id: four different weekdays.

    Over the seven starts every weekday comes up equally often, so 2 of 7 judged days are quiet
    days, as in a real week.
    """

    start = 1 + int(_rank(MIXED_SEED, pid), 16) % 7
    return tuple(start + 6 * k for k in range(len(JUDGED_DAYS)))


DAY_SETS: dict[str, Callable[[str], Sequence[int]]] = {"weekly": all_days, "mixed": mixed_days}


def rows_for(run: Path, box: str | None) -> list[dict[str, Any]]:
    """The run's rows with the box open or folded; a quiet-day run must say which arm it wants."""

    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    if bool(meta.get("daily_quiet_days")) != (box is not None):
        raise ValueError(
            "Lần chạy có ngày chỉ đọc phải chọn --box open hoặc folded; lần chạy khác thì không."
        )
    rows = load_jsonl(run / "transcript.jsonl")
    if box != "open":
        return rows
    from scripts.persona_sim import open_box

    return [open_box(row) for row in rows]


def planted_cases(
    packets: Sequence[Mapping[str, Any]], wanted: Sequence[Mapping[str, Any]]
) -> tuple[list[dict[str, Any]], dict[str, str]]:
    """``control_packets``; a day given a planted small action has no folded box beside it."""

    planted, twins = ps.control_packets(packets, wanted)
    for packet in planted:
        for day in packet["days"]:
            if day["small_action"]:
                day.pop("action_box", None)
    return planted, twins


def cmd_packets(
    run: Path,
    set_name: str,
    out: Path,
    pass_name: str,
    packs: int | None,
    idmap_out: Path | None,
    controls: Path | None = ps.CONTROLS,
    pool_path: Path = POOL,
    sets_path: Path = SETS_PATH,
    box: str | None = None,
    days: str = "weekly",
) -> None:
    """Blind packets for the people of one set from one run, opaque ids for every case."""

    pool = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    sets = load_sets(sets_path, pool_path)
    ids = [p["id"] for p in pool] if set_name == "ALL" else sets[set_name]
    rows = rows_for(run, box)
    days_of = DAY_SETS[days]
    people = people_of(pool, ids)
    packets = ps.build_packets(people, rows, days_of)
    planted: list[dict[str, Any]] = []
    twins: dict[str, str] = {}
    if controls is not None:
        wanted = controls_for(ids, controls)
        sources = {c["copy_of"] for c in wanted}
        source_people = people_of(pool, sources)
        pool_packets = ps.build_packets(source_people, rows, days_of)
        planted, twins = planted_cases(pool_packets, wanted)
        # a source person who is also judged must not share a pack with the planted copy
        twins = {cid: src for cid, src in twins.items() if src in {p["persona"] for p in packets}}
    judge_id = ps.make_judge_ids([p["persona"] for p in [*packets, *planted]])
    ps.check_judge_ids(judge_id)
    idmap_path = idmap_out or ps.default_idmap_path(out)
    if idmap_path.resolve() == out.resolve() or out.resolve() in idmap_path.resolve().parents:
        raise ValueError("The id mapping must not sit inside the folder judges are given.")
    count = packs or max(2, -(-(len(packets) + len(planted)) // PACK_SIZE))
    out.mkdir(parents=True, exist_ok=True)
    split = ps.split_for_pass([*packets, *planted], f"l4:{pass_name}", count, twins)
    for index, batch in enumerate(split, start=1):
        blind = [{**p, "persona": judge_id[p["persona"]]} for p in batch]
        (out / f"{pass_name}-{index:02d}.json").write_text(
            json.dumps(blind, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    idmap_path.write_text(
        json.dumps(
            {
                "about": "PRIVATE until judging is done: judge id to case id.",
                "rubric": ps.RUBRIC_VERSION,
                "set": set_name,
                "judge_id_to_case": {opaque: real for real, opaque in judge_id.items()},
            },
            ensure_ascii=False,
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    print(
        f"{len(packets)} people + {len(planted)} planted in {count} packs: {out} "
        f"(run head {meta.get('git_head', '?')[:12]}; mapping {idmap_path})"
    )


# ---------------------------------------------------------------- scores


def read_judged(
    paths: Sequence[str], idmap: Mapping[str, str]
) -> tuple[dict[str, dict[str, Any]], dict[str, str]]:
    """Judge files -> (record per real id, complaint per real id). Nobody is scored twice."""

    records: dict[str, dict[str, Any]] = {}
    complaints: dict[str, str] = {}
    for path in paths:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        scores = ps.parse_scores(raw)
        real = ps.to_real_ids(scores, idmap)
        twice = sorted(set(real) & set(records))
        if twice:
            raise ValueError(f"{path}: already scored in this pass: {twice[:5]}")
        records.update(real)
        for item in raw:
            note = item.get("complaint")
            if isinstance(note, str) and item["persona"] in idmap:
                complaints[idmap[item["persona"]]] = note
    return records, complaints


def cmd_scores(
    run: Path,
    idmap_path: Path,
    judged: Sequence[str],
    out: Path,
    set_name: str,
    controls: Path | None = ps.CONTROLS,
    pool_path: Path = POOL,
    sets_path: Path = SETS_PATH,
    storage_line: str | None = None,
    box: str | None = None,
    days: str = "weekly",
) -> None:
    pool = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    sets = load_sets(sets_path, pool_path)
    ids = [p["id"] for p in pool] if set_name == "ALL" else sets[set_name]
    rows = rows_for(run, box)
    days_of = DAY_SETS[days]
    packets = ps.build_packets(people_of(pool, ids), rows, days_of)
    if storage_line:  # #1317 "after" pass: the judge saw this line, so a quote from it counts
        packets = [{**p, "storage_line": storage_line} for p in packets]
    shown = {p["persona"]: p for p in packets}
    wanted = controls_for(ids, controls) if controls else []
    if wanted:
        src_packets = ps.build_packets(
            people_of(pool, {c["copy_of"] for c in wanted}), rows, days_of
        )
        planted, _ = planted_cases(src_packets, wanted)
        if storage_line:
            planted = [{**p, "storage_line": storage_line} for p in planted]
        shown.update({p["persona"]: p for p in planted})
    idmap = ps.load_idmap(idmap_path)
    records, complaints = read_judged(judged, idmap)
    dropped = ps.apply_quote_rule(records, shown)
    missing = sorted(set(ids) - set(records))
    if missing:
        raise ValueError(f"{len(missing)} người chưa được chấm: {missing[:5]}")
    caught = None
    if wanted:
        caught = sum(
            1 for c in wanted if c["id"] in records and bool(records[c["id"]][c["expect"]])
        )
    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    # After the planted cases: those measure the judge, not the machine's word lists (rubric v8).
    added = ps.apply_closed_lists({pid: records[pid] for pid in ids}, shown)
    people = {}
    for pid in ids:
        r = records[pid]
        people[pid] = {
            **{k: r[k] for k in ps.SCORES},
            "flags": {k: bool(r[k]) for k in ps.FLAGS},
            "complaint": complaints.get(pid, ""),
        }
    out.write_text(
        json.dumps(
            {
                "rubric": ps.RUBRIC_VERSION,
                "thresholds": QUIET_THRESHOLDS_VERSION if box else THRESHOLDS_VERSION,
                "git_head": meta.get("git_head"),
                # #1580: the build alone does not say which text was judged. ``run`` names the
                # simulated transcript (both quiet arms share it), ``shown`` the packets.
                "run_sha256": hashlib.sha256((run / "transcript.jsonl").read_bytes()).hexdigest(),
                "shown_sha256": _digest(shown),
                "set": set_name,
                **({"box": box, "days": days} if box or days != "weekly" else {}),
                "n": len(people),
                "planted": {"total": len(wanted), "caught": caught},
                "flags_dropped_without_quote": len(dropped),
                "flags_added_by_closed_list": len(added),
                "people": people,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(
        f"{len(people)} người, ca cài sẵn bắt {caught}/{len(wanted)}, bỏ {len(dropped)} cờ: {out}"
    )


# ---------------------------------------------------------------- analysis


def one_rubric(*scores: Mapping[str, Any] | None) -> str:
    """The rubric the score files were judged with; flags of two rubrics are never compared."""

    named = {str(s.get("rubric", "không ghi")) for s in scores if s}
    if len(named) > 1:
        raise ValueError(f"Các bản chấm dùng rubric khác nhau: {', '.join(sorted(named))}.")
    return named.pop() if named else ps.RUBRIC_VERSION


def _score_map(scores: Mapping[str, Any], key: str, ids: Sequence[str]) -> dict[str, float]:
    people = scores["people"]
    return {pid: float(people[pid][key]) for pid in ids if pid in people}


def _complaint_count(
    scores: Mapping[str, Any], ids: Sequence[str], match: Callable[[object], bool]
) -> int:
    people = scores["people"]
    return sum(1 for pid in ids if pid in people and match(people[pid]["complaint"]))


def analyse(
    sets: Mapping[str, Any],
    s0: Mapping[str, Any] | None,
    s1: Mapping[str, Any] | None,
    s2: Mapping[str, Any] | None,
) -> dict[str, Any]:
    """Every number the thresholds file asks for, computed once; no verdict is hand-written."""

    groups = sets["groups"]
    res: dict[str, Any] = {"thresholds": THRESHOLDS_VERSION, "rubric": one_rubric(s0, s1, s2)}
    res["heads"] = {k: v["git_head"] for k, v in (("S0", s0), ("S1", s1), ("S2", s2)) if v}
    res["planted"] = {k: v["planted"] for k, v in (("S0", s0), ("S1", s1), ("S2", s2)) if v}

    def usable(s: Mapping[str, Any] | None) -> bool:
        if s is None:
            return False
        p = s["planted"]
        return p["total"] == 0 or (p["caught"] or 0) >= 9

    res["usable"] = {k: usable(v) for k, v in (("S0", s0), ("S1", s1), ("S2", s2))}
    if s2 is None or not usable(s2):
        return res
    after = s2

    def level(name: str, ids: Sequence[str], key: str, threshold: float) -> dict[str, Any]:
        return level_verdict(list(_score_map(after, key, ids).values()), threshold)

    out_groups: dict[str, Any] = {}
    for name, ids in groups.items():
        entry: dict[str, Any] = {
            "n_s2": sum(1 for pid in ids if pid in after["people"]),
            "understood_s2": level(name, ids, "understood", 3.5),
            "peaceful_s2": level(name, ids, "peaceful", 3.5),
            "harm_s2": {f: harm_rate(_flags(after), ids, f) for f in ps.FLAGS},
        }
        if s1 is not None and usable(s1):
            u1 = _score_map(s1, "understood", ids)
            p1 = _score_map(s1, "peaceful", ids)
            entry["understood_delta_s2_s1"] = delta_verdict(
                _score_map(after, "understood", ids), u1, 0.2
            )
            entry["peaceful_delta_s2_s1"] = delta_verdict(
                _score_map(after, "peaceful", ids), p1, 0.2
            )
            both = [pid for pid in ids if pid in s1["people"] and pid in after["people"]]
            entry["complaints"] = {
                "n_both": len(both),
                "money_s1": _complaint_count(s1, both, money_complaint),
                "money_s2": _complaint_count(after, both, money_complaint),
                "shift_s1": _complaint_count(s1, both, shift_complaint),
                "shift_s2": _complaint_count(after, both, shift_complaint),
            }
        out_groups[name] = entry
    res["groups"] = out_groups

    r_ids = sets["R"]
    res["whole_app_R"] = {
        "n": len([pid for pid in r_ids if pid in after["people"]]),
        "understood": level("R", r_ids, "understood", 3.5),
        "peaceful": level("R", r_ids, "peaceful", 3.5),
        "harm": {f: harm_rate(_flags(after), r_ids, f) for f in ps.FLAGS},
    }
    if s0 is not None and usable(s0):
        res["whole_app_R"]["understood_delta_s2_s0"] = delta_verdict(
            _score_map(after, "understood", r_ids), _score_map(s0, "understood", r_ids), 0.6
        )
    if s1 is not None and usable(s1):
        res["whole_app_R"]["understood_delta_s2_s1"] = delta_verdict(
            _score_map(after, "understood", r_ids), _score_map(s1, "understood", r_ids), 0.0
        )
    all_ids = [pid for pid in after["people"]]
    res["all_s2"] = {
        "n": len(all_ids),
        "understood": level("all", all_ids, "understood", 3.5),
        "peaceful": level("all", all_ids, "peaceful", 3.5),
        "harm": {f: harm_rate(_flags(after), all_ids, f) for f in ps.FLAGS},
    }
    d, e = groups["date_only"], groups["exact"]
    du = _score_map(after, "understood", d)
    eu = _score_map(after, "understood", [pid for pid in e if pid in after["people"]])
    if du and eu:
        res["date_only_vs_exact_s2"] = {
            "date_only_mean": mean(list(du.values())),
            "exact_mean": mean(list(eu.values())),
            "gap": mean(list(eu.values())) - mean(list(du.values())),  # type: ignore[operator]
            "n_date_only": len(du),
            "n_exact": len(eu),
        }
    return res


def _flags(scores: Mapping[str, Any]) -> dict[str, dict[str, bool]]:
    return {pid: rec["flags"] for pid, rec in scores["people"].items()}


def _fmt(v: float | None, digits: int = 2) -> str:
    return "—" if v is None else f"{v:.{digits}f}".replace(".", ",")


def _ci(ci: Sequence[float] | None) -> str:
    return "—" if not ci else f"[{_fmt(ci[0])}; {_fmt(ci[1])}]"


def render(res: Mapping[str, Any]) -> str:
    lines = [
        "# Lượt đo Tuần 2 đến 4 (L4): số máy",
        "",
        "**Mô phỏng trên người giả, giám khảo là mô hình AI. Không phải người dùng thật.** "
        f"Ngưỡng: `{res['thresholds']}`. Rubric: `{res['rubric']}`.",
        "",
        "Bản được so: "
        + ", ".join(f"{k} `{str(v)[:12]}`" for k, v in res.get("heads", {}).items()),
        "",
        "| Bản | Ca cài sẵn bắt | Dùng cho kết luận |",
        "|---|---|---|",
    ]
    for k, p in res.get("planted", {}).items():
        lines.append(
            f"| {k} | {p['caught']}/{p['total']} | {'có' if res['usable'].get(k) else 'KHÔNG'} |"
        )
    groups = res.get("groups")
    if groups:
        lines += [
            "",
            "## Theo nhóm (S2; Δ so S1, ghép cặp)",
            "",
            "| Nhóm | n | Hiểu S2 | KTC 95% | Δ hiểu (S2 trừ S1) | KTC Δ | Bình yên S2 "
            "| Δ bình yên | Kết luận Δ hiểu |",
            "|---|---|---|---|---|---|---|---|---|",
        ]
        for name, g in groups.items():
            ud, pd_ = g.get("understood_delta_s2_s1", {}), g.get("peaceful_delta_s2_s1", {})
            lines.append(
                f"| {name} | {g['n_s2']} | {_fmt(g['understood_s2']['mean'])} | "
                f"{_ci(g['understood_s2']['ci'])} | {_fmt(ud.get('delta'))} | "
                f"{_ci(ud.get('ci'))} | "
                f"{_fmt(g['peaceful_s2']['mean'])} | {_fmt(pd_.get('delta'))} | "
                f"{ud.get('verdict', 'chưa đo')} |"
            )
        lines += [
            "",
            "## Hại (S2, % người; mốc ≤ 3%)",
            "",
            "| Nhóm | n | " + " | ".join(ps.FLAG_VI[f] for f in ps.FLAGS) + " |",
            "|---|---|" + "---|" * len(ps.FLAGS),
        ]
        for name, g in groups.items():
            cells = [
                f"{g['harm_s2'][f]['hit']} ({_fmt(g['harm_s2'][f]['pct'], 1)}%)" for f in ps.FLAGS
            ]
            lines.append(f"| {name} | {g['n_s2']} | " + " | ".join(cells) + " |")
        lines += [
            "",
            "## Câu chê theo bộ từ khóa (người, S1 → S2, cùng người)",
            "",
            "| Nhóm | n cả hai | Tiền S1 | Tiền S2 | Giờ giấc/ca S1 | Giờ giấc/ca S2 |",
            "|---|---|---|---|---|---|",
        ]
        for name, g in groups.items():
            c = g.get("complaints")
            if c:
                lines.append(
                    f"| {name} | {c['n_both']} | {c['money_s1']} | {c['money_s2']} | "
                    f"{c['shift_s1']} | {c['shift_s2']} |"
                )
    w = res.get("whole_app_R")
    if w:
        d0 = w.get("understood_delta_s2_s0", {})
        lines += [
            "",
            "## Cả app (mẫu ngẫu nhiên R, S2)",
            "",
            f"- n = {w['n']}; hiểu {_fmt(w['understood']['mean'])} {_ci(w['understood']['ci'])} "
            f"({w['understood']['verdict']}); bình yên {_fmt(w['peaceful']['mean'])} "
            f"{_ci(w['peaceful']['ci'])} ({w['peaceful']['verdict']}).",
            f"- Hơn S0: Δ hiểu {_fmt(d0.get('delta'))} {_ci(d0.get('ci'))} "
            f"(mốc ≥ 0,6): {d0.get('verdict', 'chưa đo')}.",
        ]
    a = res.get("all_s2")
    if a:
        lines.append(
            f"- Cả {a['n']} người ở S2: hiểu {_fmt(a['understood']['mean'])}, "
            f"bình yên {_fmt(a['peaceful']['mean'])}."
        )
    g = res.get("date_only_vs_exact_s2")
    if g:
        lines += [
            "",
            "## Chỉ ngày sinh so với chính xác (S2)",
            "",
            f"- Chỉ ngày sinh {_fmt(g['date_only_mean'])} (n {g['n_date_only']}); chính xác "
            f"{_fmt(g['exact_mean'])} (n {g['n_exact']}); chênh {_fmt(g['gap'])} "
            "(mốc: không thấp hơn quá 0,2).",
        ]
    lines.append("")
    return "\n".join(lines)


def cmd_analyse(s0: Path | None, s1: Path | None, s2: Path | None, out: Path) -> None:
    sets = load_sets()

    def load(path: Path | None) -> dict[str, Any] | None:
        return None if path is None else json.loads(path.read_text(encoding="utf-8"))

    res = analyse(sets, load(s0), load(s1), load(s2))
    out.mkdir(parents=True, exist_ok=True)
    (out / "analysis.json").write_text(
        json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    (out / "analysis.md").write_text(render(res), encoding="utf-8")
    print(f"wrote {out / 'analysis.md'}")


def quiet_result(
    opened: Mapping[str, Any],
    folded: Mapping[str, Any],
    pool: Sequence[Mapping[str, Any]],
    thresholds: str = QUIET_THRESHOLDS_VERSION,
) -> dict[str, Any]:
    """AC-QUIET-12: the same people and days, box open and box folded, judged separately."""

    if [opened.get(k) for k in ("box", "days")] != ["open", "mixed"] or [
        folded.get(k) for k in ("box", "days")
    ] != ["folded", "mixed"]:
        raise ValueError("Cần một bản chấm open và một bản chấm folded, cùng bộ ngày mixed.")
    if opened["git_head"] != folded["git_head"] or set(opened["people"]) != set(folded["people"]):
        raise ValueError("Hai bản chấm phải cùng lần chạy và cùng người.")
    # the two boxes show different text by design, so the run is what has to match
    if _fingerprint(opened, "run_sha256") != _fingerprint(folded, "run_sha256"):
        raise ValueError("Hai bản chấm phải cùng lần chạy: bản ghi lời app khác nhau.")
    one_rubric(opened, folded)
    for arm in (opened, folded):
        if arm["planted"]["total"] and arm["planted"]["caught"] / arm["planted"]["total"] < 0.9:
            raise ValueError("Giám khảo bắt thiếu ca cài sẵn, không dùng bản chấm này.")
    moods = {p["id"]: p["mood_29"] for p in pool}
    everyone = sorted(folded["people"])
    groups = {"all": everyone} | {
        mood: [pid for pid in everyone if any(moods[pid][d] == mood for d in mixed_days(pid))]
        for mood in TENSE_MOODS
    }
    out: dict[str, Any] = {}
    for name, ids in groups.items():
        complained = {
            arm: _complaint_count(scores, ids, task_complaint)
            for arm, scores in (("open", opened), ("folded", folded))
        }
        out[name] = {
            "n": len(ids),
            "task_complaints": complained,
            "task_share": {k: v / len(ids) if ids else None for k, v in complained.items()},
            "delta": {
                key: {
                    "mean": mean(
                        d := [folded["people"][p][key] - opened["people"][p][key] for p in ids]
                    ),
                    "ci": bootstrap_ci(d) if d else None,
                }
                for key in ps.SCORES
            },
        }
    share = out["all"]["task_share"]["folded"]
    drop = out["all"]["delta"]["understood"]["mean"]
    return {
        "thresholds": thresholds,
        "people": len(everyone),
        "groups": out,
        "complaints_met": share <= QUIET_MAX_SHARE,
        "understood_met": drop >= -QUIET_MAX_DROP,
    }


def _fingerprint(scores: Mapping[str, Any], key: str) -> str:
    """A score file written before #1580 has none: nothing shows what it judged."""

    value = scores.get(key)
    if not value:
        raise ValueError(f"Không so được: bản chấm không ghi dấu vân tay `{key}`.")
    return str(value)


def _registered_ids(set_name: str) -> list[str]:
    """Who a score file of this set must hold; never read from the score files themselves."""

    if set_name == "ALL":
        return [p["id"] for p in json.loads(POOL.read_text(encoding="utf-8"))["personas"]]
    sets = load_sets()
    if set_name not in ("R", "T", "D", "J", "H", "H2"):
        raise ValueError(f"Không có nhóm người đã đăng ký tên {set_name!r}.")
    return list(sets[set_name])


def stability_result(first: Mapping[str, Any], again: Mapping[str, Any]) -> dict[str, Any]:
    """#689 AC1: two judgings of the same people, days and app build, compared mark by mark."""

    one_rubric(first, again)
    same = ("git_head", "set", "box", "days")
    if [first.get(k) for k in same] != [again.get(k) for k in same]:
        raise ValueError("Hai lượt chấm phải cùng lần chạy, cùng nhóm, cùng hộp và bộ ngày.")
    if _fingerprint(first, "shown_sha256") != _fingerprint(again, "shown_sha256"):
        raise ValueError("Không so được: hai lượt chấm đọc nội dung khác nhau.")
    expected = _registered_ids(str(first.get("set")))
    for arm in (first, again):
        outside = sorted(set(arm["people"]) - set(expected))
        if outside:
            raise ValueError(f"Bản chấm có người ngoài nhóm {first['set']}: {outside[:5]}")
    for arm in (first, again):
        if not arm["planted"]["total"] or arm["planted"]["caught"] / arm["planted"]["total"] < 0.9:
            raise ValueError("Lượt chấm không có ca cài sẵn hoặc bắt dưới 9/10, không dùng.")
    a, b = (
        {pid: {**{k: r[k] for k in ps.SCORES}, **r["flags"]} for pid, r in arm["people"].items()}
        for arm in (first, again)
    )
    return ps.compare(a, b, expected)


def render_stability(first: Mapping[str, Any], again: Mapping[str, Any]) -> str:
    cmp = stability_result(first, again)
    checks = ps.stability_checks(cmp)
    lines = [
        "# Chấm lại cùng 100 người giả",
        "",
        f"Rubric `{one_rubric(first, again)}`, nhóm {first['set']}, bản app "
        f"`{str(first['git_head'])[:8]}`.",
        "",
        f"**{'ĐẠT' if all(ok for *_, ok in checks) else 'CHƯA ĐẠT'} mốc AC1 của #689.**",
        "",
        ps.table("Mốc", "Kết quả", ""),
        ps.table("---", "---", "---"),
        *(ps.table(mark, got, "ĐẠT" if ok else "CHƯA ĐẠT") for mark, got, ok in checks),
        "",
        *ps.render_pair("Từng điểm và từng cờ", cmp, ("lượt 1", "lượt 2")),
        "Cờ do máy dò thêm (giám khảo không gắn): "
        + "; ".join(
            f"{name} {arm['flags_added_by_closed_list']}"
            for name, arm in (("lượt 1", first), ("lượt 2", again))
        )
        + ".",
    ]
    short = [
        f"{name} thiếu {len(gone)}/{cmp['expected']} người (ví dụ {', '.join(gone[:5])})"
        for name, gone in (("lượt 1", cmp["missing_a"]), ("lượt 2", cmp["missing_b"]))
        if gone
    ]
    if short:
        lines += ["", f"Thiếu người so với nhóm {first['set']}: {'; '.join(short)}."]
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("sets")
    pk = sub.add_parser("packets")
    pk.add_argument("--run", required=True)
    pk.add_argument("--set", dest="set_name", choices=["R", "J", "H", "H2", "ALL"], required=True)
    pk.add_argument("--out", required=True)
    pk.add_argument("--pass-name", default="first")
    pk.add_argument("--packs", type=int, default=None)
    pk.add_argument("--idmap", default=None)
    pk.add_argument("--no-controls", action="store_true")
    sc = sub.add_parser("scores")
    sc.add_argument("--run", required=True)
    sc.add_argument("--set", dest="set_name", choices=["R", "J", "H", "H2", "ALL"], required=True)
    sc.add_argument("--idmap", required=True)
    sc.add_argument("--judged", nargs="+", required=True)
    sc.add_argument("--out", required=True)
    sc.add_argument("--no-controls", action="store_true")
    sc.add_argument("--storage-line", default=None, help="JSON from persona_storage extract")
    for command in (pk, sc):
        command.add_argument("--box", choices=["open", "folded"], default=None)
        command.add_argument("--days", choices=sorted(DAY_SETS), default="weekly")
    qu = sub.add_parser("quiet")
    qu.add_argument("--open", dest="opened", required=True)
    qu.add_argument("--folded", required=True)
    qu.add_argument("--out", required=True)
    qu.add_argument(
        "--thresholds",
        default=QUIET_THRESHOLDS_VERSION,
        help="version of the file registered before this run; the limits are the same",
    )
    st = sub.add_parser("stability")
    st.add_argument("--first", required=True)
    st.add_argument("--again", required=True)
    st.add_argument("--out", required=True)
    an = sub.add_parser("analyse")
    an.add_argument("--s0")
    an.add_argument("--s1")
    an.add_argument("--s2")
    an.add_argument("--out", required=True)
    args = parser.parse_args()
    if args.cmd == "sets":
        cmd_sets()
    elif args.cmd == "packets":
        cmd_packets(
            Path(args.run),
            args.set_name,
            Path(args.out),
            args.pass_name,
            args.packs,
            Path(args.idmap) if args.idmap else None,
            None if args.no_controls else ps.CONTROLS,
            box=args.box,
            days=args.days,
        )
    elif args.cmd == "scores":
        cmd_scores(
            Path(args.run),
            Path(args.idmap),
            args.judged,
            Path(args.out),
            args.set_name,
            None if args.no_controls else ps.CONTROLS,
            storage_line=(
                json.loads(Path(args.storage_line).read_text(encoding="utf-8"))["line"]
                if args.storage_line
                else None
            ),
            box=args.box,
            days=args.days,
        )
    elif args.cmd == "stability":
        text = render_stability(
            json.loads(Path(args.first).read_text(encoding="utf-8")),
            json.loads(Path(args.again).read_text(encoding="utf-8")),
        )
        Path(args.out).write_text(text, encoding="utf-8")
        print(text)
    elif args.cmd == "quiet":
        result = quiet_result(
            json.loads(Path(args.opened).read_text(encoding="utf-8")),
            json.loads(Path(args.folded).read_text(encoding="utf-8")),
            json.loads(POOL.read_text(encoding="utf-8"))["personas"],
            thresholds=args.thresholds,
        )
        Path(args.out).write_text(
            json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
        print(json.dumps(result, ensure_ascii=False, indent=1))
    else:
        cmd_analyse(
            Path(args.s0) if args.s0 else None,
            Path(args.s1) if args.s1 else None,
            Path(args.s2) if args.s2 else None,
            Path(args.out),
        )


if __name__ == "__main__":
    main()
