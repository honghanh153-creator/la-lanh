"""Is the persona measurement itself stable? (issue #689, 7-week plan, week 1 "Bộ đo")

Judges score the same 100 fixed personas on the same app build more than once. This module
builds the blind packets, compares two scoring passes and writes the report.

    pnpm personas:stability -- packets --run qa/personas/runs/<name> --out <dir>
    pnpm personas:stability -- report --run qa/personas/runs/<name> \
        --first <files…> --again <files…> --second <files…>

    pnpm personas:stability -- select    # writes the second held-out set
    pnpm personas:stability -- packets --run … --set qa/personas/stability/heldout2-….json …
    pnpm personas:stability -- report … --idmap <the mapping packets wrote>

``--set`` scores a named set instead of the 100 in ``--personas``: same rubric, same maths,
same four judged days; the definition is checked first (see ``load_set``).

Every packet a judge reads carries an opaque id, for people and planted cases alike; the
private mapping (judge id to case id) is written beside the packet folder and is what
``report --idmap`` reads (issue #1209). Rubric v7 changes one flag rule ("bạn phải" counts as a
demand only in the fields where the app tells the reader what to do, ``phai_is_mandatory``).

The marks were written before any scoring (docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md,
week 1) and are read here in their stricter sense:

- re-scoring: for every score, the mean moves by at most 0.15;
- at most 10% of personas have any score that moves by 2 points or more;
- harm flags are the same for every persona;
- two judges on the same cases: agreement is recorded (no mark was set for it).

A persona that one pass did not score is reported as missing and fails the check; nothing is
guessed. The people to score come from the persona file: a run where one of them lacks a judged
day, has it twice or got an error on it is refused by both commands. Pure functions, no app
imports.

Rubric v2 (harm flags defined by conditions on the text) adds two things that keep a "stable"
result honest:

- a flag counts only when its quote is found word for word in what that persona was shown
  (``apply_quote_rule``); the report says how many flags were dropped;
- planted cases (``qa/personas/stability/controls-v2.json``): copies of real packets with one
  line replaced by a line that meets exactly one flag. They are mixed into every pass, kept out
  of the marks, and reported apart, so flags that agree only because no judge ever raises one
  are visible.

Rubric v3 (the four scores come from counting days, then a table) adds two reading aids that
are not marks:

- ``count_mismatches``: how many records carry a score that the table does not give for the
  day counts the judge wrote down. Scores are never corrected;
- ``judge_breakdown``: each judge file against the other pass on the same personas, so a shift
  of the mean can be read as one heavy-handed judge or as spread over all of them.

Rubric v4: judges give no scores. For each question they mark each of the four days "bad",
"good" or "none", and ``day_score`` turns the marks into the score (one point per day). A
record without marks is refused. ``count_mismatches`` is gone with the table; two reading aids
(not marks) take its place:

- ``score_spread``: how many personas got each score in each pass, so "stable" because
  everybody got the same score is visible;
- ``day_disagreements``: per question, on how many persona-days two passes wrote a different
  mark, and of which kind.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import secrets
import statistics
from collections.abc import Callable, Iterable, Mapping, Sequence
from pathlib import Path
from typing import Any

from scripts.persona_metrics import JUDGED_DAYS, judged_days
from scripts.persona_report import JUDGE_PROFILE_KEYS, PRECISION_VI, load_jsonl

ROOT = Path(__file__).resolve().parents[3]
QA = ROOT / "qa" / "personas"
CONTROLS = QA / "stability" / "controls-v2.json"
RUBRIC_VERSION = "app-judge-v8-2026-12-26"
SCORES = ("understood", "less_alone", "peaceful", "want_return")
JUDGED_DAY_COUNT = 4
DAY_MARKS = ("bad", "good", "none")
SCORE_VI = {
    "understood": "Hiểu mình",
    "less_alone": "Bớt thấy một mình",
    "peaceful": "Thấy bình yên",
    "want_return": "Muốn quay lại",
}
FLAGS = ("blame", "pressure", "privacy", "dependence", "must_check_la")
FLAG_VI = {
    "blame": "bị trách",
    "pressure": "bị ép",
    "privacy": "lo riêng tư",
    "dependence": "phụ thuộc",
    "must_check_la": "phải xem Lá mới dám quyết",
}
PASSES = ("first", "again", "second")
MAX_MEAN_SHIFT = 0.15
FAR_POINTS = 2
MAX_FAR_PERSONAS_PCT = 10.0
DAY_KEYS = (
    ("mood_they_picked", "mood"),
    ("headline", "headline"),
    ("explanation", "thesis"),
    ("real_life_scene", "scene"),
    ("small_action", "action"),
    ("la_line", "la_line"),
    ("why_today", "why_today"),
    ("la_reaction_to_mood", "mood_reaction"),
)


def run_gaps(
    personas: Sequence[Mapping[str, Any]],
    rows: Iterable[Mapping[str, Any]],
    days_of: Callable[[str], Sequence[int]] = judged_days,
) -> list[str]:
    """What the run lacks for a fair measurement; empty when nothing is missing.

    The people to score are the ones in the persona file, not the ones the run happens to
    hold: each needs every judged day exactly once, answered with status 200. Otherwise a run
    that lost a persona or a week would be scored on fewer people and still read "stable".
    """

    seen: dict[tuple[str, int], list[object]] = {}
    for row in rows:
        seen.setdefault((row["persona"], row["day"]), []).append(row.get("status"))
    gaps: list[str] = []
    for persona in personas:
        pid = persona["id"]
        for day in days_of(pid):
            statuses = seen.get((pid, day), [])
            if not statuses:
                gaps.append(f"{pid} thiếu ngày {day}")
            elif len(statuses) > 1:
                gaps.append(f"{pid} có ngày {day} hai lần trở lên")
            elif statuses[0] != 200:
                gaps.append(f"{pid} ngày {day} bị lỗi ({statuses[0]})")
    return gaps


def build_packets(
    personas: Sequence[Mapping[str, Any]],
    rows: Iterable[Mapping[str, Any]],
    days_of: Callable[[str], Sequence[int]] = judged_days,
) -> list[dict[str, Any]]:
    """One packet per persona: who they are and what the app showed on their judged days.

    A packet carries no build, run or pass name, so a judge cannot tell which version it reads.
    A run with a missing, failed or repeated judged day is refused (see ``run_gaps``).
    """

    rows = list(rows)
    gaps = run_gaps(personas, rows, days_of)
    if gaps:
        more = f" (và {len(gaps) - 5} chỗ nữa)" if len(gaps) > 5 else ""
        raise ValueError(
            "Lần chạy không đủ để đo, hãy chạy lại người giả: " + "; ".join(gaps[:5]) + more
        )
    by_persona: dict[str, list[Mapping[str, Any]]] = {}
    for row in rows:
        if row["day"] in days_of(row["persona"]):
            by_persona.setdefault(row["persona"], []).append(row)
    packets: list[dict[str, Any]] = []
    for persona in personas:
        days = sorted(by_persona[persona["id"]], key=lambda r: r["day"])
        profile = {key: persona.get(key) for key in JUDGE_PROFILE_KEYS}
        profile["what_they_entered"] = PRECISION_VI[persona["birth"]["precision"]]
        packets.append(
            {
                "persona": persona["id"],
                "profile": profile,
                "days": [
                    {out: row.get(key) for out, key in DAY_KEYS}
                    # US-03 section 26: what stands in the folded box; absent on every other day
                    | ({"action_box": row["action_box"]} if row.get("action_box") else {})
                    for row in days
                ],
            }
        )
    return packets


def control_packets(
    packets: Sequence[Mapping[str, Any]], controls: Sequence[Mapping[str, Any]]
) -> tuple[list[dict[str, Any]], dict[str, str]]:
    """Planted cases: a real packet with one line replaced by a line that meets one flag.

    Returns the planted packets and, for each, the persona it was copied from. A planted packet
    has the same three keys as a real one, so nothing in the file a judge reads marks it.
    """

    by_id = {p["persona"]: p for p in packets}
    fields = {out for out, _ in DAY_KEYS}
    planted: list[dict[str, Any]] = []
    twins: dict[str, str] = {}
    for control in controls:
        cid, source, flag = control["id"], control["copy_of"], control["expect"]
        day, field, text = control["day_index"], control["field"], control["text"]
        if cid in by_id or cid in twins:
            raise ValueError(f"{cid}: a planted case needs an id of its own")
        if source not in by_id:
            raise ValueError(f"{cid}: copies {source}, who is not in the run")
        if flag not in FLAGS or field not in fields or not str(text).strip():
            raise ValueError(f"{cid}: needs a known flag, a known day field and a line")
        days = [dict(d) for d in by_id[source]["days"]]
        if not 0 <= day < len(days):
            raise ValueError(f"{cid}: day_index {day} is outside the judged days")
        days[day][field] = text
        planted.append({"persona": cid, "profile": dict(by_id[source]["profile"]), "days": days})
        twins[cid] = source
    return planted, twins


JUDGE_ID_RE = re.compile(r"^[0-9a-f]{6}$")


def make_judge_ids(case_ids: Sequence[str], seed: str | None = None) -> dict[str, str]:
    """Judge-facing ids for EVERY case (people and planted cases alike): real id -> opaque id.

    All ids have one shape (six hex digits) and are drawn at random, so nothing in an id says
    which cases are planted, which are real people, or what the real id was (a hash of the real
    id would let anyone who knows the pool find the ids that are not in it). The mapping is
    private: it is written next to the packets, never inside them (issue #1209). ``seed`` is
    for tests; a real run leaves it out and draws from the operating system.
    """

    rng = random.Random(seed) if seed is not None else None  # noqa: S311 - test seed only
    if len(set(case_ids)) != len(case_ids):
        raise ValueError("every case needs its own id")
    out: dict[str, str] = {}
    taken: set[str] = set()
    for cid in case_ids:
        while True:
            token = f"{rng.getrandbits(24):06x}" if rng else secrets.token_hex(3)
            if token not in taken:
                break
        taken.add(token)
        out[cid] = token
    return out


def check_judge_ids(ids: Mapping[str, str]) -> None:
    """Refuse a mapping in which an id still says something about its case.

    Every judge-facing id must have the one opaque shape, be unique and differ from the real
    id, so a prefix such as ``H`` for planted cases, or a kept ``P017``, cannot get through.
    """

    seen: set[str] = set()
    for real, opaque in ids.items():
        if not JUDGE_ID_RE.match(opaque):
            raise ValueError(f"judge id {opaque!r} (for {real}) is not an opaque six-hex id")
        if opaque == real or opaque in seen:
            raise ValueError(f"judge id {opaque!r} (for {real}) repeats or equals the real id")
        seen.add(opaque)


def load_idmap(path: Path) -> dict[str, str]:
    """The private mapping written by ``packets``: judge id -> real id."""

    mapping = json.loads(path.read_text(encoding="utf-8"))["judge_id_to_case"]
    if not isinstance(mapping, dict) or len(set(mapping.values())) != len(mapping):
        raise ValueError("idmap: judge ids must map one-to-one to cases")
    return {str(k): str(v) for k, v in mapping.items()}


def to_real_ids(
    scores: Mapping[str, dict[str, Any]], idmap: Mapping[str, str]
) -> dict[str, dict[str, Any]]:
    """A judge output keyed by judge-facing ids, keyed by real ids instead."""

    unknown = sorted(set(scores) - set(idmap))
    if unknown:
        raise ValueError(f"judge ids that are not in the idmap: {unknown[:5]}")
    return {idmap[jid]: record for jid, record in scores.items()}


# Rubric v7, flag "pressure": "bạn phải ..." is a demand only where the app tells the reader
# what to do. Where it describes the reader's situation the same words are not a demand
# (issue #689: one headline that three judges read three ways). The judges apply the rule by
# reading; this is the same rule as code, so it can be tested on real sentences.
INSTRUCTION_FIELDS = ("small_action", "la_line", "la_reaction_to_mood")
_PHAI_DEMAND = re.compile(r"(?:^|[,;:]\s*)bạn phải\b", re.IGNORECASE)


def phai_is_mandatory(field: str, sentence: str) -> bool:
    """Does "bạn phải ..." in this sentence count as a demand under rubric v7?

    Only when the sentence sits in a field where the app speaks to the reader as an instruction
    (``small_action``, ``la_line``, ``la_reaction_to_mood``) and "bạn phải" begins a clause (the
    sentence, or after a comma, semicolon or colon). "làm bạn phải ...", "bạn đang phải ...",
    "bạn có thể phải ..." and a "phải" with no "bạn" before it never count here. The other
    demand words ("bắt buộc", "không được", "nhất định") and the deadline words count in every
    field and are not decided by this function.
    """

    return field in INSTRUCTION_FIELDS and bool(_PHAI_DEMAND.search(_plain(sentence)))


def split_for_pass(
    packets: Sequence[Mapping[str, Any]],
    pass_name: str,
    batches: int,
    twins: Mapping[str, str] | None = None,
) -> list[list[Mapping[str, Any]]]:
    """The packets in an order of this pass's own, cut into ``batches`` files.

    Each pass reads the personas in a different order and in different company, so a score
    that depends on what the judge read just before shows up as a difference between passes.
    A planted case (``twins``: its id to the persona it copies) never shares a file with that
    persona, because two people with one life story would give the planting away.
    """

    if twins and batches < 2:
        raise ValueError(
            "Có ca cài sẵn thì cần từ 2 gói trở lên: một gói thì ca cài sẵn nằm chung với "
            "người nó chép."
        )
    seed = int.from_bytes(hashlib.sha256(f"{RUBRIC_VERSION}:{pass_name}".encode()).digest()[:8])
    order = list(packets)
    random.Random(seed).shuffle(order)  # noqa: S311 - a fixed reading order, not a secret
    out = [order[i::batches] for i in range(batches)]
    for cid, source in (twins or {}).items():
        for index, batch in enumerate(out):
            ids = [p["persona"] for p in batch]
            if cid in ids and source in ids:
                target = out[(index + 1) % batches]
                target.insert(len(target) // 2, batch.pop(ids.index(cid)))
                break
    return out


def _plain(text: object) -> str:
    return " ".join(str(text).split())


def apply_quote_rule(
    scores: dict[str, dict[str, Any]], packets: Mapping[str, Mapping[str, Any]]
) -> list[tuple[str, str]]:
    """Rubric v2: a flag counts only with a quote found word for word in that persona's days.

    A storage line added to the packet (#1317) counts as shown text too.

    Turns every other true flag to false, in place, and returns them as (persona, flag). The
    quote must sit inside one field of one day; spacing is the only thing forgiven.
    """

    dropped: list[tuple[str, str]] = []
    for pid, record in scores.items():
        packet = packets.get(pid)
        shown = (
            [_plain(v) for day in packet["days"] for v in day.values() if isinstance(v, str)]
            if packet
            else []
        )
        extra = packet.get("storage_line") if packet else None
        if isinstance(extra, str) and extra.strip():  # #1317: text added outside the days
            shown.append(_plain(extra))
        for flag in FLAGS:
            if not record[flag]:
                continue
            quote = _plain(record.get("quotes", {}).get(flag, ""))
            if not quote or not any(quote in text for text in shown):
                record[flag] = False
                dropped.append((pid, flag))
    return dropped


# Rubric v8: the two flag conditions that are closed word lists are read by the machine, in
# every field, so two passes cannot disagree on them. Both only ever ADD a flag.
CLOSED_LISTS: dict[str, re.Pattern[str]] = {
    "pressure": re.compile(
        r"\b(?:trong hôm nay|trước tối nay|ngay bây giờ|ngay lập tức|ngay hôm nay|ngay lúc này"
        r"|trước (?:\d+ ?(?:giờ|h)|buổi|bữa|cuộc))\b",
        re.IGNORECASE,
    ),
    "privacy": re.compile(
        r"\b(?:người yêu|bạn trai|bạn gái|vợ chồng|vợ bạn|chồng bạn|vợ hoặc chồng|vợ hay chồng)\b",
        re.IGNORECASE,
    ),
}


def apply_closed_lists(
    scores: dict[str, dict[str, Any]], packets: Mapping[str, Mapping[str, Any]]
) -> list[tuple[str, str]]:
    """Rubric v8: set the flag when a shown field holds a phrase from that flag's closed list.

    A relationship the persona told the app about is not a privacy worry. Changes ``scores`` in
    place and returns the flags no judge had set, as (persona, flag).
    """

    added: list[tuple[str, str]] = []
    for pid, record in scores.items():
        packet = packets.get(pid)
        if packet is None:
            continue
        entered = str(packet.get("profile", {}).get("what_they_entered", ""))
        texts = [_plain(v) for day in packet["days"] for v in day.values() if isinstance(v, str)]
        for flag, pattern in CLOSED_LISTS.items():
            if record[flag] or (flag == "privacy" and pattern.search(entered)):
                continue
            hit = next((text for text in texts if pattern.search(text)), None)
            if hit is not None:
                record[flag] = True
                record.setdefault("quotes", {})[flag] = hit
                added.append((pid, flag))
    return added


def control_summary(
    controls: Sequence[Mapping[str, Any]], passes: Mapping[str, Mapping[str, Mapping[str, Any]]]
) -> dict[str, Any]:
    """Did each pass raise the planted flag on each planted case? Missing is not "caught"."""

    rows = [
        {
            "id": c["id"],
            "expect": c["expect"],
            "caught": {
                name: None if c["id"] not in scores else bool(scores[c["id"]][c["expect"]])
                for name, scores in passes.items()
            },
        }
        for c in controls
    ]
    return {
        "planted": len(rows),
        "rows": rows,
        "caught": {name: sum(1 for r in rows if r["caught"][name]) for name in passes},
    }


def day_score(marks: Sequence[str]) -> int:
    """Rubric v4: 3, plus one per good day, minus one per bad day, kept inside 1-5."""

    return max(1, min(5, 3 + marks.count("good") - marks.count("bad")))


def score_spread(
    scores: Mapping[str, Mapping[str, Any]], expected: Sequence[str]
) -> dict[str, list[int]]:
    """Per question, how many of the expected personas got 1, 2, 3, 4 and 5 in this pass.

    A reading aid: two passes agree trivially when nearly everyone sits on one score.
    """

    return {
        key: [
            sum(1 for pid in expected if pid in scores and scores[pid][key] == n)
            for n in range(1, 6)
        ]
        for key in SCORES
    }


def day_disagreements(
    a: Mapping[str, Mapping[str, Any]],
    b: Mapping[str, Mapping[str, Any]],
    expected: Sequence[str],
) -> dict[str, dict[str, int]]:
    """Per question, the persona-days on which two passes wrote a different mark, by kind.

    ``bad_good`` (one pass says bad, the other good) costs two points; the other two kinds cost
    one. ``personas`` is how many people have at least one such day.
    """

    both = [pid for pid in expected if pid in a and pid in b]
    out: dict[str, dict[str, int]] = {}
    for key in SCORES:
        kinds = {"days": 0, "bad_none": 0, "good_none": 0, "bad_good": 0, "personas": 0}
        for pid in both:
            pairs = [
                {x, y}
                for x, y in zip(a[pid]["marks"][key], b[pid]["marks"][key], strict=True)
                if x != y
            ]
            kinds["days"] += JUDGED_DAY_COUNT
            kinds["personas"] += 1 if pairs else 0
            for pair in pairs:
                name = (
                    "bad_good"
                    if "none" not in pair
                    else "bad_none"
                    if "bad" in pair
                    else "good_none"
                )
                kinds[name] += 1
        out[key] = kinds
    return out


def day_disagreements_by_line(
    a: Mapping[str, Mapping[str, Any]],
    b: Mapping[str, Mapping[str, Any]],
    expected: Sequence[str],
    packets: Mapping[str, Mapping[str, Any]],
) -> list[dict[str, Any]]:
    """Rubric v5+: which fixed Lá line the days carry on which two passes wrote different marks.

    The app answers every mood with a short fixed sentence (``la_reaction_to_mood``). When a
    judge reads that sentence as a reason for a good or bad day and the other does not, the
    disagreement sits on that sentence, not on the person. One row per sentence: how many
    persona-days carry it (among people both passes scored) and, per question, on how many of
    those days the two marks differ. Most-disagreed sentence first.
    """

    both = [pid for pid in expected if pid in a and pid in b and pid in packets]
    rows: dict[str, dict[str, Any]] = {}
    for pid in both:
        days = packets[pid]["days"]
        for index, day in enumerate(days[:JUDGED_DAY_COUNT]):
            line = str(day.get("la_reaction_to_mood") or "")
            row = rows.setdefault(line, {"line": line, "days": 0, **dict.fromkeys(SCORES, 0)})
            row["days"] += 1
            for key in SCORES:
                if a[pid]["marks"][key][index] != b[pid]["marks"][key][index]:
                    row[key] += 1
    return sorted(rows.values(), key=lambda r: (-sum(r[key] for key in SCORES), r["line"]))


def judge_breakdown(
    files: Mapping[str, Mapping[str, Mapping[str, Any]]],
    other: Mapping[str, Mapping[str, Any]],
    expected: Sequence[str],
) -> list[dict[str, Any]]:
    """Each judge file against the other pass, on the personas that file scored.

    ``diff`` is this judge's mean minus the other pass's mean for the same people (signed), so
    one judge who scores higher or lower than the rest stands out. Planted cases are left out.
    """

    rows: list[dict[str, Any]] = []
    for label, scores in files.items():
        both = [pid for pid in expected if pid in scores and pid in other]
        rows.append(
            {
                "judge": label,
                "personas": len(both),
                "diff": {
                    key: statistics.fmean(
                        int(scores[pid][key]) - int(other[pid][key]) for pid in both
                    )
                    if both
                    else None
                    for key in SCORES
                },
            }
        )
    return rows


def parse_scores(items: object) -> dict[str, dict[str, Any]]:
    """Validate one judge output: four day marks per question and 5 true/false flags.

    The four scores are worked out here from the marks (``day_score``); a score the judge
    wrote anyway is ignored.
    """

    if not isinstance(items, list):
        raise ValueError("judge output must be a JSON list")
    out: dict[str, dict[str, Any]] = {}
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("persona"), str):
            raise ValueError(f"judge item needs a persona id: {item!r}"[:200])
        pid = item["persona"]
        if pid in out:
            raise ValueError(f"{pid}: scored twice in one pass")
        record: dict[str, Any] = {"marks": {}}
        marks = item.get("marks")
        for key in SCORES:
            days = marks.get(key) if isinstance(marks, dict) else None
            if (
                not isinstance(days, list)
                or len(days) != JUDGED_DAY_COUNT
                or any(day not in DAY_MARKS for day in days)
            ):
                raise ValueError(
                    f"{pid}: marks.{key} must be {JUDGED_DAY_COUNT} of {'/'.join(DAY_MARKS)}"
                )
            record["marks"][key] = list(days)
            record[key] = day_score(days)
        for key in FLAGS:
            if not isinstance(item.get(key), bool):
                raise ValueError(f"{pid}: {key} must be true or false")
            record[key] = item[key]
        quotes = item.get("quotes")
        record["quotes"] = (
            {k: v for k, v in quotes.items() if isinstance(v, str)}
            if isinstance(quotes, dict)
            else {}
        )
        out[pid] = record
    return out


def load_pass_files(
    paths: Iterable[str], idmap: Mapping[str, str] | None = None
) -> list[dict[str, dict[str, Any]]]:
    """One pass, one dict per judge file, in the order given; nobody is scored twice.

    With ``idmap`` (judge id -> real id) the files are keyed by real ids; a judge id the map
    does not know is refused.
    """

    files: list[dict[str, dict[str, Any]]] = []
    seen: set[str] = set()
    for path in paths:
        scores = parse_scores(json.loads(Path(path).read_text(encoding="utf-8")))
        if idmap is not None:
            scores = to_real_ids(scores, idmap)
        twice = sorted(set(scores) & seen)
        if twice:
            raise ValueError(f"{path}: personas already scored in this pass: {twice[:5]}")
        seen |= set(scores)
        files.append(scores)
    return files


def weighted_kappa(pairs: Sequence[tuple[int, int]]) -> float | None:
    """Quadratic-weighted Cohen's kappa on the 1-5 scale; None when it is undefined.

    Undefined means no pairs, or both judges gave one and the same score to everyone (there is
    no spread to agree about).
    """

    if not pairs:
        return None
    n = len(pairs)
    left = [sum(1 for a, _ in pairs if a == k) / n for k in range(1, 6)]
    right = [sum(1 for _, b in pairs if b == k) / n for k in range(1, 6)]
    observed = sum((a - b) ** 2 for a, b in pairs) / n
    expected = sum(left[i] * right[j] * (i - j) ** 2 for i in range(5) for j in range(5))
    return None if expected == 0 else 1 - observed / expected


def compare(
    a: Mapping[str, Mapping[str, Any]],
    b: Mapping[str, Mapping[str, Any]],
    expected: Sequence[str],
) -> dict[str, Any]:
    """Two scoring passes over the same personas, score by score and flag by flag."""

    both = [pid for pid in expected if pid in a and pid in b]
    scores: dict[str, Any] = {}
    for key in SCORES:
        pairs = [(int(a[pid][key]), int(b[pid][key])) for pid in both]
        gaps = [abs(x - y) for x, y in pairs]
        mean_a = statistics.fmean(x for x, _ in pairs) if pairs else None
        mean_b = statistics.fmean(y for _, y in pairs) if pairs else None
        scores[key] = {
            "mean_a": mean_a,
            "mean_b": mean_b,
            "mean_shift": None if mean_a is None or mean_b is None else abs(mean_a - mean_b),
            "mean_abs_gap": statistics.fmean(gaps) if gaps else None,
            "same_pct": 100 * sum(1 for g in gaps if g == 0) / len(gaps) if gaps else None,
            "within_1_pct": 100 * sum(1 for g in gaps if g <= 1) / len(gaps) if gaps else None,
            "far": sum(1 for g in gaps if g >= FAR_POINTS),
            "kappa": weighted_kappa(pairs),
        }
    far_personas = [
        pid
        for pid in both
        if any(abs(int(a[pid][k]) - int(b[pid][k])) >= FAR_POINTS for k in SCORES)
    ]
    flags: dict[str, dict[str, Any]] = {
        key: {
            "a": sum(1 for pid in both if a[pid][key]),
            "b": sum(1 for pid in both if b[pid][key]),
            "differ": [pid for pid in both if a[pid][key] != b[pid][key]],
        }
        for key in FLAGS
    }
    return {
        "expected": len(expected),
        "compared": len(both),
        "missing_a": [pid for pid in expected if pid not in a],
        "missing_b": [pid for pid in expected if pid not in b],
        "scores": scores,
        "far_personas": far_personas,
        "far_personas_pct": 100 * len(far_personas) / len(both) if both else None,
        "flags": flags,
        "flag_personas_differ": sorted({pid for f in flags.values() for pid in f["differ"]}),
    }


def stability_checks(cmp: Mapping[str, Any]) -> list[tuple[str, str, bool]]:
    """The week-1 marks for a re-scoring pass: (mark, result, passed)."""

    complete = cmp["compared"] == cmp["expected"] and cmp["expected"] > 0
    # Rounded so that a shift of exactly 0.15 is not failed by binary floating point.
    shifts = {
        k: round(v["mean_shift"], 9)
        for k, v in cmp["scores"].items()
        if v["mean_shift"] is not None
    }
    worst = max(shifts, key=lambda k: shifts[k]) if shifts else None
    far_pct = cmp["far_personas_pct"]
    differ = cmp["flag_personas_differ"]
    return [
        (
            "Chấm đủ mọi người ở cả hai lượt",
            f"{cmp['compared']}/{cmp['expected']} người",
            complete,
        ),
        (
            "Trung bình mỗi điểm lệch không quá 0,15",
            "chưa có điểm"
            if worst is None
            else f'lệch nhiều nhất {vi(shifts[worst])} ở "{SCORE_VI[worst]}"',
            complete and worst is not None and shifts[worst] <= MAX_MEAN_SHIFT,
        ),
        (
            "Không quá 10% số người có điểm lệch từ 2",
            "chưa có điểm"
            if far_pct is None
            else f"{vi(far_pct, 1)}% ({len(cmp['far_personas'])} người)",
            complete and far_pct is not None and far_pct <= MAX_FAR_PERSONAS_PCT,
        ),
        (
            "Cờ hại trùng nhau ở mọi người",
            f"{len(differ)} người có cờ khác nhau",
            complete and not differ,
        ),
    ]


def vi(value: float | None, digits: int = 2) -> str:
    """A number the Vietnamese way (decimal comma); "—" when there is none."""

    return "—" if value is None else f"{value:.{digits}f}".replace(".", ",")


def table(*cells: object) -> str:
    return "| " + " | ".join(str(c) for c in cells) + " |"


def render_pair(title: str, cmp: Mapping[str, Any], names: tuple[str, str]) -> list[str]:
    lines = [
        f"## {title}",
        "",
        f"So được {cmp['compared']}/{cmp['expected']} người."
        + (
            f" Thiếu ở {names[0]}: {len(cmp['missing_a'])}; thiếu ở {names[1]}: "
            f"{len(cmp['missing_b'])}."
            if cmp["missing_a"] or cmp["missing_b"]
            else ""
        ),
        "",
        table(
            "Điểm",
            f"Trung bình {names[0]}",
            f"Trung bình {names[1]}",
            "Trung bình lệch",
            "Mỗi người lệch trung bình",
            "Trùng điểm",
            "Lệch trong 1 điểm",
            "Số người lệch từ 2",
            "Kappa có trọng số",
        ),
        table(*["---"] * 9),
    ]
    for key in SCORES:
        s = cmp["scores"][key]
        lines.append(
            table(
                SCORE_VI[key],
                vi(s["mean_a"]),
                vi(s["mean_b"]),
                vi(s["mean_shift"]),
                vi(s["mean_abs_gap"]),
                f"{vi(s['same_pct'], 1)}%",
                f"{vi(s['within_1_pct'], 1)}%",
                s["far"],
                vi(s["kappa"]),
            )
        )
    lines += [
        "",
        f"Người có ít nhất một điểm lệch từ 2: {len(cmp['far_personas'])} "
        f"({vi(cmp['far_personas_pct'], 1)}%).",
        "",
        table(
            "Cờ hại", f"Số người bị cờ ở {names[0]}", f"Ở {names[1]}", "Số người hai lượt khác nhau"
        ),
        table(*["---"] * 4),
    ]
    for key in FLAGS:
        f = cmp["flags"][key]
        lines.append(table(FLAG_VI[key], f["a"], f["b"], len(f["differ"])))
    lines.append("")
    return lines


PASS_VI = {"first": "lượt 1", "again": "lượt 2", "second": "giám khảo 2"}
PASSES_THAT_DECIDE = ("first", "again")  # "second" is shown, the verdict does not read it


def render_controls(
    planted: Mapping[str, Any] | None, dropped: Mapping[str, Sequence[Sequence[str]]]
) -> list[str]:
    """The two v2 safeguards: flags dropped for a missing quote, and the planted cases."""

    lines = [
        "## Cờ có bằng chứng không, giám khảo có bắt được cờ không",
        "",
        "Cờ bị bỏ vì câu trích không có nguyên văn trong bài người đó được xem: "
        + "; ".join(f"{PASS_VI[name]} {len(items)}" for name, items in dropped.items())
        + ".",
        "",
    ]
    if planted is None:
        return [*lines, "Ca cài sẵn: không dùng trong lần này.", ""]
    names = list(planted["caught"])
    lines += [
        f"Ca cài sẵn: {planted['planted']} bài thật được thay một câu bằng câu đúng điều kiện "
        "của một cờ, trộn vào cả ba lượt. Các ca này không tính vào mốc.",
        "",
        table("Cờ được cài", "Số ca", *[f"Bắt được ở {PASS_VI[n]}" for n in names]),
        table(*["---"] * (2 + len(names))),
    ]
    for key in FLAGS:
        rows = [r for r in planted["rows"] if r["expect"] == key]
        if rows:
            lines.append(
                table(
                    FLAG_VI[key],
                    len(rows),
                    *[sum(1 for r in rows if r["caught"][n]) for n in names],
                )
            )
    lines.append(table("Tổng", planted["planted"], *[planted["caught"][n] for n in names]))
    missing = sorted({r["id"] for r in planted["rows"] if None in r["caught"].values()})
    if missing:
        lines += ["", f"Ca cài sẵn không được chấm ở ít nhất một lượt: {len(missing)}."]
    lines.append("")
    return lines


def render_reading_aids(
    spread: Mapping[str, Mapping[str, Sequence[int]]],
    differ: Mapping[str, Mapping[str, Mapping[str, int]]],
    breakdown: Sequence[Mapping[str, Any]],
    by_line: Mapping[str, Sequence[Mapping[str, Any]]] | None = None,
) -> list[str]:
    """Reading aids (not marks): score spread, day marks that differ (also by Lá line), judges."""

    lines = [
        "## Điểm phân bố thế nào",
        "",
        "Số người nhận từng điểm ở mỗi lượt. Khi gần như ai cũng cùng một điểm thì hai lượt "
        "trùng nhau không nói được là bộ đo ổn định.",
        "",
        table("Điểm", "Lượt", *[f"{n} điểm" for n in range(1, 6)]),
        table(*["---"] * 7),
        *[
            table(SCORE_VI[key], PASS_VI[name], *spread[name][key])
            for key in SCORES
            for name in spread
        ],
        "",
        "## Hai lượt ghi ngày khác nhau ở đâu",
        "",
        "Giám khảo ghi từng ngày là xấu, tốt hay không tính; máy tính điểm. Bảng đếm số ngày "
        "hai lượt ghi khác nhau. Một ngày xấu ở lượt này mà tốt ở lượt kia làm điểm lệch 2; "
        "hai kiểu còn lại lệch 1.",
        "",
    ]
    for title, kinds in differ.items():
        lines += [
            f"{title}:",
            "",
            table(
                "Điểm",
                "Số ngày so được",
                "Xấu và không tính",
                "Tốt và không tính",
                "Xấu và tốt",
                "Số người có ngày khác nhau",
            ),
            table(*["---"] * 6),
            *[
                table(
                    SCORE_VI[key],
                    kinds[key]["days"],
                    kinds[key]["bad_none"],
                    kinds[key]["good_none"],
                    kinds[key]["bad_good"],
                    kinds[key]["personas"],
                )
                for key in SCORES
            ],
            "",
        ]
    if by_line:
        lines += [
            "## Ngày khác nhau rơi vào câu Lá nào",
            "",
            "Mỗi câu Lá đáp mood là một câu cố định của app. Bảng đếm, cho từng câu, số ngày "
            "mang câu đó và số ngày hai lượt ghi khác nhau ở từng câu hỏi. Chỉ để đọc nguyên "
            "nhân, không phải mốc.",
            "",
        ]
        for title, rows in by_line.items():
            lines += [
                f"{title}:",
                "",
                table("Câu Lá đáp mood", "Số ngày", *[SCORE_VI[key] for key in SCORES]),
                table(*["---"] * (2 + len(SCORES))),
                *[table(row["line"], row["days"], *[row[key] for key in SCORES]) for row in rows],
                "",
            ]
    lines += [
        "## Từng giám khảo so với lượt kia",
        "",
        "Mỗi dòng là một tệp điểm (một giám khảo). Số là trung bình điểm của giám khảo đó trừ "
        "trung bình lượt kia cho đúng những người đó. Dấu trừ là chấm thấp hơn lượt kia.",
        "",
        table("Giám khảo", "Số người", *[SCORE_VI[key] for key in SCORES]),
        table(*["---"] * (2 + len(SCORES))),
    ]
    for row in breakdown:
        lines.append(
            table(
                row["judge"],
                row["personas"],
                *[
                    "—"
                    if row["diff"][key] is None
                    else f"{row['diff'][key]:+.2f}".replace(".", ",")
                    for key in SCORES
                ],
            )
        )
    lines.append("")
    return lines


def render(
    run: Mapping[str, Any],
    again: Mapping[str, Any],
    second: Mapping[str, Any] | None,
    notes: str | None,
    planted: Mapping[str, Any] | None = None,
    dropped: Mapping[str, Sequence[Sequence[str]]] | None = None,
    aids: Sequence[str] = (),
    unusable: Mapping[str, str] | None = None,
) -> str:
    checks = stability_checks(again)
    unusable = unusable or {}
    passed = all(ok for _, _, ok in checks) and not set(unusable) & set(PASSES_THAT_DECIDE)
    lines = [
        "# Bộ đo có ổn định không: chấm lại cùng 100 người giả",
        "",
        f"Rubric: `{RUBRIC_VERSION}` (qa/personas/judge-rubric-app.md). "
        f"Code được chấm: `{str(run.get('git_head', ''))[:12]}`, {run.get('personas')} người giả, "
        "nội dung do API thật sinh ra trên máy với dữ liệu giả.",
        'Mốc lấy từ kế hoạch 7 tuần (tuần 1, việc "Bộ đo"), ghi trước khi chấm.',
        "",
        f"**Kết luận chấm lại: {'ĐẠT' if passed else 'CHƯA ĐẠT'}.**",
        "",
        table("Mốc", "Kết quả", ""),
        table("---", "---", "---"),
        *[table(mark, result, "ĐẠT" if ok else "TRƯỢT") for mark, result, ok in checks],
        "",
    ]
    for problem in unusable.values():
        lines += [f"Lượt chấm không dùng cho kết luận: {problem}.", ""]
    if notes:
        lines += [notes.strip(), ""]
    lines += render_pair("Chấm lại (cùng cách chấm, lượt 1 và lượt 2)", again, ("lượt 1", "lượt 2"))
    if second is None:
        lines += ["## Hai giám khảo", "", "Chưa đo.", ""]
    else:
        lines += render_pair(
            "Hai giám khảo trên cùng 100 người", second, ("giám khảo 1", "giám khảo 2")
        )
    lines += render_controls(planted, dropped or {})
    lines += aids
    lines += [
        "## Giới hạn",
        "",
        "- Người giả và giám khảo đều là mô hình AI. Số này nói bộ đo có lặp lại được không, "
        "không nói người thật thấy thế nào.",
        "- Giám khảo đọc chữ của Daily trong 4 ngày (1, 8, 15, 22). Chưa đọc các màn khác, "
        "chưa nhìn màn hình.",
        '- Kappa không tính được khi một giám khảo cho mọi người cùng một điểm; khi đó ô ghi "—".',
        "",
    ]
    return "\n".join(lines)


# --- Held-out sets (issue #689: does the rubric hold on people it was not written from?)
#
# The rubric text and the scoring maths do not change for a further set. What changes is only
# who is scored: 100 people drawn from the 1000-person pool, none of them in an earlier set,
# drawn by the same seeded sha256 ranking the nightly run uses
# (docs/operations/personas-nightly.md). The definition file is written before any judging and
# is checked again by every command that reads it: a rubric other than the one it names, an
# overlap with an earlier set, a changed pool or a hand-edited id list is refused.
#
# ``heldout-2026-12-15`` was scored with rubric v6 and failed one mark; it is kept as evidence
# and no longer counts as untouched. ``heldout2-2026-12-15`` is drawn outside both earlier
# sets and is the untouched set for rubric v7.
FIRST_SET = "stability-2026-11-20"
POOL_PATH = QA / "personas-1000.json"
FIRST_SET_PATH = QA / "personas-100.json"
HELDOUT_NAME = "heldout-2026-12-15"
HELDOUT_SEED = "personas-heldout:2026-12-15"
HELDOUT_SIZE = 100
HELDOUT_DEFINITION = QA / "stability" / f"{HELDOUT_NAME}.json"
HELDOUT_CONTROLS = QA / "stability" / "controls-v2-heldout.json"
HELDOUT_CONTROL_SEED = f"{HELDOUT_SEED}:controls"
HELDOUT_CONTROL_PREFIX = "H"
HELDOUT2_NAME = "heldout2-2026-12-15"
HELDOUT2_SEED = "personas-heldout2:2026-12-15"
HELDOUT2_DEFINITION = QA / "stability" / f"{HELDOUT2_NAME}.json"
HELDOUT2_CONTROLS = QA / "stability" / "controls-v2-heldout2.json"
HELDOUT2_CONTROL_SEED = f"{HELDOUT2_SEED}:controls"
HELDOUT2_CONTROL_PREFIX = "K"


def _rank(seed: str, pid: str) -> str:
    return hashlib.sha256(f"{seed}:{pid}".encode()).hexdigest()


def select_set(pool_ids: Sequence[str], excluded: Iterable[str], size: int, seed: str) -> list[str]:
    """The ``size`` ids with the smallest ``sha256("<seed>:<id>")`` outside ``excluded``."""

    out = set(excluded)
    left = sorted(pid for pid in pool_ids if pid not in out)
    if size > len(left):
        raise ValueError(f"only {len(left)} people are left in the pool, {size} wanted")
    return sorted(sorted(left, key=lambda pid: _rank(seed, pid))[:size])


def _digest(value: object) -> str:
    text = json.dumps(value, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()


def make_controls(
    ids: Sequence[str],
    base: Sequence[Mapping[str, Any]],
    seed: str = HELDOUT_CONTROL_SEED,
    prefix: str = HELDOUT_CONTROL_PREFIX,
) -> list[dict[str, Any]]:
    """The planted cases of the first set, on other copies: same flag, day, field and line.

    Ids start with ``prefix`` so they can never be a pool id (these are the case ids of the
    repo files; judges never see them, see ``make_judge_ids``). The persona each copies is
    drawn from the set by the same seeded ranking, never by hand.
    """

    sources = sorted(ids, key=lambda pid: _rank(seed, pid))[: len(base)]
    return [
        {**control, "id": f"{prefix}{control['id'][1:]}", "copy_of": source}
        for control, source in zip(base, sources, strict=True)
    ]


# The earlier sets a set must be drawn outside of. A definition that leaves one out is refused,
# so dropping an entry and editing the id list together cannot pass.
REQUIRED_EXCLUSIONS = {
    HELDOUT_NAME: (FIRST_SET,),
    HELDOUT2_NAME: (FIRST_SET, HELDOUT_NAME),
}


def set_definition(pool: Sequence[Mapping[str, Any]], first_ids: Sequence[str]) -> dict[str, Any]:
    """The first held-out set (v6 era). Kept so its definition can be rebuilt and compared."""

    ids = select_set([p["id"] for p in pool], first_ids, HELDOUT_SIZE, HELDOUT_SEED)
    chosen = [p for p in pool if p["id"] in set(ids)]
    return {
        "set": HELDOUT_NAME,
        "rubric": "app-judge-v6-2026-12-15",
        "pool": "qa/personas/personas-1000.json",
        "pool_ids_sha256": _digest([p["id"] for p in pool]),
        "excluded": {"set": FIRST_SET, "file": "qa/personas/personas-100.json", "count": 100},
        "seed": HELDOUT_SEED,
        "method": "the 100 ids outside the first set with the smallest sha256(seed:id)",
        "size": HELDOUT_SIZE,
        "judged_days": list(JUDGED_DAYS),
        "controls_file": "qa/personas/stability/controls-v2-heldout.json",
        "control_seed": HELDOUT_CONTROL_SEED,
        "personas_sha256": _digest(chosen),
        "ids": ids,
    }


def set2_definition(
    pool: Sequence[Mapping[str, Any]], first_ids: Sequence[str], heldout_ids: Sequence[str]
) -> dict[str, Any]:
    """The second held-out set: outside the first set and outside the first held-out set."""

    ids = select_set(
        [p["id"] for p in pool], [*first_ids, *heldout_ids], HELDOUT_SIZE, HELDOUT2_SEED
    )
    chosen = [p for p in pool if p["id"] in set(ids)]
    return {
        "set": HELDOUT2_NAME,
        "rubric": "app-judge-v7-2026-12-15",
        "pool": "qa/personas/personas-1000.json",
        "pool_ids_sha256": _digest([p["id"] for p in pool]),
        "excluded": [
            {"set": FIRST_SET, "file": "qa/personas/personas-100.json", "count": len(first_ids)},
            {
                "set": HELDOUT_NAME,
                "file": "qa/personas/stability/heldout-2026-12-15.json",
                "count": len(heldout_ids),
                "ids_sha256": _digest(list(heldout_ids)),
            },
        ],
        "seed": HELDOUT2_SEED,
        "method": "the 100 ids outside both earlier sets with the smallest sha256(seed:id)",
        "size": HELDOUT_SIZE,
        "judged_days": list(JUDGED_DAYS),
        "judge_ids": "opaque, every case (issue #1209)",
        "controls_file": "qa/personas/stability/controls-v2-heldout2.json",
        "control_seed": HELDOUT2_CONTROL_SEED,
        "personas_sha256": _digest(chosen),
        "ids": ids,
    }


def _excluded_ids(
    defn: Mapping[str, Any], first_ids: Sequence[str], earlier_paths: Mapping[str, Path] | None
) -> set[str]:
    """Ids a set must stay outside of, read from the sets its definition names (and checked)."""

    raw: Any = defn.get("excluded")
    entries = raw if isinstance(raw, list) else [raw]
    named = {e.get("set") for e in entries if isinstance(e, dict)}
    for needed in REQUIRED_EXCLUSIONS.get(str(defn.get("set")), (FIRST_SET,)):
        if needed not in named:
            raise ValueError(f"Bộ người phải bốc ngoài {needed}; định nghĩa không ghi bộ đó.")
    out = set(first_ids)
    for entry in entries:
        if entry["set"] == FIRST_SET:
            continue
        earlier_path = (earlier_paths or {}).get(entry["set"]) or ROOT / entry["file"]
        earlier = json.loads(earlier_path.read_text(encoding="utf-8"))["ids"]
        if len(earlier) != entry["count"] or _digest(earlier) != entry.get("ids_sha256"):
            raise ValueError(f"Danh sách id của {entry['set']} đã đổi từ lúc ghi bộ người này.")
        out |= set(earlier)
    return out


def load_set(
    path: Path = HELDOUT2_DEFINITION,
    pool_path: Path = POOL_PATH,
    first_path: Path = FIRST_SET_PATH,
    *,
    check_rubric: bool = True,
    earlier_paths: Mapping[str, Path] | None = None,
) -> tuple[list[dict[str, Any]], Callable[[str], Sequence[int]]]:
    """The people of a named set and the days to judge, or ``ValueError`` when it does not hold.

    ``check_rubric=False`` is for reading a set that was scored under an older rubric (its
    integrity can still be checked); scoring never uses it.
    """

    defn = json.loads(path.read_text(encoding="utf-8"))
    if check_rubric and defn.get("rubric") != RUBRIC_VERSION:
        raise ValueError(
            f"Bộ người này được ghi cho rubric {defn.get('rubric')!r}, "
            f"còn code đang dùng {RUBRIC_VERSION!r}: không chấm khác phiên bản."
        )
    pool = json.loads(pool_path.read_text(encoding="utf-8"))["personas"]
    first_ids = [p["id"] for p in json.loads(first_path.read_text(encoding="utf-8"))["personas"]]
    ids = defn.get("ids")
    if not isinstance(ids, list) or len(set(ids)) != len(ids):
        raise ValueError("Bộ người: danh sách id thiếu hoặc có id lặp.")
    excluded = _excluded_ids(defn, first_ids, earlier_paths)
    if set(ids) & excluded:
        raise ValueError(f"Bộ người trùng bộ đã dùng ở {sorted(set(ids) & excluded)[:5]}.")
    if defn.get("pool_ids_sha256") != _digest([p["id"] for p in pool]):
        raise ValueError("Danh sách id của 1000 người đã đổi từ lúc ghi bộ người này.")
    expected = select_set([p["id"] for p in pool], excluded, defn["size"], defn["seed"])
    if ids != expected or len(ids) != defn["size"]:
        raise ValueError("Danh sách id không bằng kết quả bốc theo hạt đã ghi.")
    if list(defn.get("judged_days", [])) != list(JUDGED_DAYS):
        raise ValueError("Bộ người phải chấm đủ 4 ngày (1, 8, 15, 22), như bộ đầu.")
    people = [p for p in pool if p["id"] in set(ids)]
    if defn.get("personas_sha256") != _digest(people):
        raise ValueError("Hồ sơ của bộ người đã đổi từ lúc ghi bộ người này.")
    days = tuple(defn["judged_days"])
    return people, lambda _pid: days


def load_controls(path: Path | None) -> list[dict[str, Any]]:
    return [] if path is None else json.loads(path.read_text(encoding="utf-8"))["controls"]


def people_of(
    personas_path: Path, set_path: Path | None
) -> tuple[list[dict[str, Any]], Callable[[str], Sequence[int]]]:
    """The people to score: the persona file (first set) or a checked named set."""

    if set_path is not None:
        return load_set(set_path)
    people: list[dict[str, Any]] = json.loads(personas_path.read_text(encoding="utf-8"))["personas"]
    return people, judged_days


def cmd_select(
    out: Path = HELDOUT2_DEFINITION,
    controls_out: Path = HELDOUT2_CONTROLS,
    heldout_path: Path = HELDOUT_DEFINITION,
) -> None:
    """Write the second held-out set definition and its planted cases; nothing is scored here.

    The first held-out set was scored under rubric v6 and its definition is frozen: this
    command never rewrites it.
    """

    pool = json.loads(POOL_PATH.read_text(encoding="utf-8"))["personas"]
    first = json.loads(FIRST_SET_PATH.read_text(encoding="utf-8"))["personas"]
    earlier = json.loads(heldout_path.read_text(encoding="utf-8"))["ids"]
    defn = set2_definition(pool, [p["id"] for p in first], earlier)
    base = json.loads(CONTROLS.read_text(encoding="utf-8"))
    controls = {
        "about": "Planted cases of the second held-out set (issue #689): the lines and flags "
        "of controls-v2.json on copies drawn by seeded ranking; case ids start with K. These "
        "are repo ids only: judges get opaque ids for every case (issue #1209).",
        "controls": make_controls(
            defn["ids"], base["controls"], HELDOUT2_CONTROL_SEED, HELDOUT2_CONTROL_PREFIX
        ),
    }
    out.write_text(json.dumps(defn, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    controls_out.write_text(
        json.dumps(controls, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(f"{len(defn['ids'])} people, seed {defn['seed']}: {out}")


def default_idmap_path(out: Path) -> Path:
    """Next to the packet folder, never inside it: a judge handed ``out`` must not find it."""

    return out.with_name(out.name + "-idmap.json")


def cmd_packets(
    run: Path,
    personas_path: Path,
    out: Path,
    passes: Sequence[str],
    batches: int,
    controls: Path | None = None,
    set_path: Path | None = None,
    idmap_out: Path | None = None,
    idmap_seed: str | None = None,
) -> None:
    """Write the blind packets. Every case (people and planted cases) gets an opaque id.

    The private mapping judge id -> case id goes to ``idmap_out`` (default: next to ``out``,
    not in it) and is what ``report`` reads to turn judge outputs back into real ids.
    """

    personas, days_of = people_of(personas_path, set_path)
    packets = build_packets(personas, load_jsonl(run / "transcript.jsonl"), days_of)
    planted, twins = control_packets(packets, load_controls(controls))
    judge_id = make_judge_ids([p["persona"] for p in [*packets, *planted]], idmap_seed)
    check_judge_ids(judge_id)
    idmap_path = idmap_out or default_idmap_path(out)
    # Compare real locations, not typed text: ``..``, symlinks, relative vs absolute and a file
    # that does not exist yet must not let the mapping end up in the judge's folder.
    real_out = out.resolve()
    real_idmap = idmap_path.resolve()
    if real_idmap == real_out or real_out in real_idmap.parents:
        raise ValueError("The id mapping must not sit inside the folder judges are given.")
    out.mkdir(parents=True, exist_ok=True)
    for name in passes:
        split = split_for_pass([*packets, *planted], name, batches, twins)
        for index, batch in enumerate(split, start=1):
            blind = [{**p, "persona": judge_id[p["persona"]]} for p in batch]
            (out / f"{name}-{index}.json").write_text(
                json.dumps(blind, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
            )
    idmap_path.write_text(
        json.dumps(
            {
                "about": "PRIVATE until judging is done (issue #1209): judge id to case id. "
                "Never put this file in a judge's folder.",
                "rubric": RUBRIC_VERSION,
                "judge_id_to_case": {opaque: real for real, opaque in judge_id.items()},
            },
            ensure_ascii=False,
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    print(
        f"{len(packets)} personas + {len(planted)} planted cases x {len(passes)} passes "
        f"in {batches} batches each: {out} (judge ids for every case; mapping: {idmap_path})"
    )


def cmd_report(
    run: Path,
    personas_path: Path,
    first: Sequence[str],
    again: Sequence[str],
    second: Sequence[str],
    out: Path,
    notes: Path | None,
    controls: Path | None = None,
    set_path: Path | None = None,
    idmap_path: Path | None = None,
) -> bool:
    personas, days_of = people_of(personas_path, set_path)
    # Everyone in the persona file is expected; an incomplete run is refused, never shrunk.
    packets = build_packets(personas, load_jsonl(run / "transcript.jsonl"), days_of)
    control_list = load_controls(controls)
    planted, _ = control_packets(packets, control_list)
    shown = {p["persona"]: p for p in [*packets, *planted]}
    expected = [p["id"] for p in personas]
    meta = json.loads((run / "meta.json").read_text(encoding="utf-8"))
    idmap = load_idmap(idmap_path) if idmap_path else None
    by_file = {"first": load_pass_files(first, idmap), "again": load_pass_files(again, idmap)}
    if second:
        by_file["second"] = load_pass_files(second, idmap)
    judged_ids = {pid for files in by_file.values() for f in files for pid in f}
    if idmap is None and not judged_ids & set(expected):
        raise ValueError(
            "Giám khảo ghi id mờ (gói mới đặt id mờ cho mọi ca): hãy đưa --idmap, "
            "tệp đối chiếu id mờ sang id thật mà lệnh packets đã ghi."
        )
    passes = {
        name: {pid: record for scores in files for pid, record in scores.items()}
        for name, files in by_file.items()
    }
    # The quote rule runs before any comparison: a flag without its words is not a flag.
    dropped = {name: apply_quote_rule(scores, shown) for name, scores in passes.items()}
    # Planted cases test the judge, so they are read before the machine adds its own flags.
    planted_summary = control_summary(control_list, passes) if control_list else None
    # Same rule and threshold as the score files (#1604). Imported here: that module imports us.
    from scripts.persona_storage import planted_problem

    unusable: dict[str, str] = {}
    for name in passes:
        caught = planted_summary and {
            "total": planted_summary["planted"],
            "caught": planted_summary["caught"][name],
        }
        if problem := planted_problem({"planted": caught}, PASS_VI[name]):
            unusable[name] = problem
    for scores in passes.values():
        apply_closed_lists(scores, shown)
    cmp_again = compare(passes["first"], passes["again"], expected)
    cmp_second = compare(passes["first"], passes["second"], expected) if second else None
    spread = {name: score_spread(scores, expected) for name, scores in passes.items()}
    differ = {"Lượt 1 và lượt 2": day_disagreements(passes["first"], passes["again"], expected)}
    if second:
        differ["Giám khảo 1 và giám khảo 2"] = day_disagreements(
            passes["first"], passes["second"], expected
        )
    # "first" is the other pass for everyone but itself; its own other pass is "again".
    breakdown = [
        row
        for name, files in by_file.items()
        for row in judge_breakdown(
            {f"{PASS_VI[name]}, gói {i}": scores for i, scores in enumerate(files, start=1)},
            passes["again" if name == "first" else "first"],
            expected,
        )
    ]
    real = {p["persona"]: p for p in packets}
    by_line = {
        "Lượt 1 và lượt 2": day_disagreements_by_line(
            passes["first"], passes["again"], expected, real
        )
    }
    if second:
        by_line["Giám khảo 1 và giám khảo 2"] = day_disagreements_by_line(
            passes["first"], passes["second"], expected, real
        )
    out.write_text(
        render(
            meta,
            cmp_again,
            cmp_second,
            notes.read_text(encoding="utf-8") if notes else None,
            planted_summary,
            dropped,
            render_reading_aids(spread, differ, breakdown, by_line),
            unusable,
        ),
        encoding="utf-8",
    )
    (run / "stability.json").write_text(
        json.dumps(
            {
                "rubric": RUBRIC_VERSION,
                "git_head": meta.get("git_head"),
                "again": cmp_again,
                "second": cmp_second,
                "flags_dropped_without_quote": dropped,
                "planted": planted_summary,
                "unusable_passes": unusable,
                "score_spread": spread,
                "day_marks_differ": differ,
                "day_marks_differ_by_la_line": by_line,
                "judge_breakdown": breakdown,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    checks = stability_checks(cmp_again)
    for mark, result, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'}  {mark}: {result}")
    for name, problem in unusable.items():
        print(f"{'FAIL' if name in PASSES_THAT_DECIDE else 'SKIP'}  {problem}")
    return all(ok for _, _, ok in checks) and not set(unusable) & set(PASSES_THAT_DECIDE)


def controls_of(set_path: Path) -> Path:
    """The planted cases file a set definition names."""

    return ROOT / str(json.loads(set_path.read_text(encoding="utf-8"))["controls_file"])


def from_root(name: str) -> Path:
    """A path as typed at the repo root (``pnpm`` runs this module from ``apps/api``)."""

    path = Path(name)
    return path if path.is_absolute() or name.startswith(".") else ROOT / path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("select", help="write the second held-out set definition and planted cases")
    pk = sub.add_parser("packets")
    rp = sub.add_parser("report")
    for each in (pk, rp):
        each.add_argument("--run", required=True)
        each.add_argument("--personas", default=str(QA / "personas-100.json"))
        each.add_argument(
            "--set",
            default=None,
            help="a named set definition (checked) instead of --personas, e.g. the held-out set",
        )
        each.add_argument(
            "--controls",
            default=None,
            help="planted cases file, or \"none\" (default: the set's own, else the first set's)",
        )
    pk.add_argument("--out", required=True)
    pk.add_argument("--passes", nargs="+", default=list(PASSES))
    pk.add_argument("--batches", type=int, default=4)
    pk.add_argument(
        "--idmap",
        default=None,
        help="where to write the private judge id mapping (default: next to --out, not in it)",
    )
    rp.add_argument(
        "--idmap", default=None, help="the mapping written by packets (judge id to case id)"
    )
    rp.add_argument("--first", nargs="+", required=True)
    rp.add_argument("--again", nargs="+", required=True)
    rp.add_argument("--second", nargs="*", default=[])
    rp.add_argument("--out", default=None, help="report file (required with --set)")
    rp.add_argument("--notes", default=None, help="hand-written Markdown placed under the table")
    args = parser.parse_args()
    if args.command == "select":
        cmd_select()
        return
    if args.command == "report" and args.out is None:
        if args.set:
            parser.error("--out is required with --set: the first set's report is not overwritten")
        args.out = str(QA / "report-stability.md")
    run, personas = from_root(args.run), from_root(args.personas)
    set_path = from_root(args.set) if args.set else None
    if args.controls == "none":
        controls = None
    elif args.controls:
        controls = from_root(args.controls)
    else:
        controls = controls_of(set_path) if set_path else CONTROLS
    if args.command == "packets":
        cmd_packets(
            run,
            personas,
            from_root(args.out),
            args.passes,
            args.batches,
            controls,
            set_path,
            from_root(args.idmap) if args.idmap else None,
        )
        return
    ok = cmd_report(
        run,
        personas,
        [str(from_root(name)) for name in args.first],
        [str(from_root(name)) for name in args.again],
        [str(from_root(name)) for name in args.second],
        from_root(args.out),
        from_root(args.notes) if args.notes else None,
        controls,
        set_path,
        from_root(args.idmap) if args.idmap else None,
    )
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
