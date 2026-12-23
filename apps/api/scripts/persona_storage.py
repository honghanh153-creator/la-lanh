"""#1317: does the "where it is stored" line on the Profile screen help? (milestone 3 of #692).

Synthetic people and an AI judge only; never real users. Pre-registered in
``qa/personas/thresholds-l4-1316-1317-2026-12-20.md``.

* ``extract`` asks the real app (``GET /v1/account`` for a guest) for the storage line, so the
  sentence is never typed by hand; it writes the line and the SHA to a small JSON file.
* ``packets`` copies the blind Daily packets of set H (and the planted cases) and adds the line to
  every one. The judge returns the usual marks plus ``storage_effect``.
* ``report`` joins the "after" scores with the "before" scores (same people, same rubric) and
  applies the pre-registered rule.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import tempfile
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from scripts import persona_l4 as l4
from scripts import persona_stability as ps

EFFECTS = ("less_worry", "more_worry", "same")
MAX_PRIVACY_PCT = 3.0
MAX_MORE_WORRY_PCT = 3.0
MIN_LESS_WORRY_PCT = 30.0
MAX_UNDERSTOOD_DROP = 0.1
MIN_CAUGHT_RATIO = (
    0.9  # pre-registered: a pass is usable only when 9 of 10 planted cases are caught
)
EXIT_UNUSABLE = 2


def _plain(text: object) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip().lower()


def fetch_storage_line() -> str:
    """The guest storage sentence as the running app returns it."""

    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.main import create_app

    origin = "http://localhost:5173"
    with tempfile.TemporaryDirectory() as tmp:
        app = create_app(
            Settings(
                environment="test",
                database_url=f"sqlite+aiosqlite:///{tmp}/storage.db",
                cors_origins=[origin],
                guest_cookie_name="la_lanh_guest",
                guest_cookie_secure=False,
            )
        )
        with TestClient(app, base_url=origin) as client:
            body = client.get("/v1/account").json()
    note = body.get("guest_storage_note")
    if not isinstance(note, str) or not note.strip():
        raise ValueError("The app returned no guest storage line.")
    return note


def add_line(packets: Sequence[Mapping[str, Any]], line: str) -> list[dict[str, Any]]:
    """Copy of the packets with the storage line added; the days are untouched."""

    return [{**p, "storage_line": line} for p in packets]


def read_effects(
    judged: Sequence[Mapping[str, Any]], line: str
) -> tuple[dict[str, str], dict[str, str], int]:
    """judge id -> effect, judge id -> quote, and how many answers lost their effect.

    An effect counts only with a quote copied from the storage line; otherwise it is "same".
    """

    effects: dict[str, str] = {}
    quotes: dict[str, str] = {}
    dropped = 0
    for item in judged:
        raw = item.get("storage_effect")
        answer = raw.get("answer") if isinstance(raw, Mapping) else raw
        quote = raw.get("quote") if isinstance(raw, Mapping) else None
        key = str(item.get("persona"))
        if answer not in EFFECTS:
            effects[key] = "same"
            dropped += 1
            continue
        if answer != "same" and (
            not isinstance(quote, str) or not _plain(quote) or _plain(quote) not in _plain(line)
        ):
            effects[key] = "same"
            dropped += 1
            continue
        effects[key] = str(answer)
        quotes[key] = str(quote or "")
    return effects, quotes, dropped


def planted_problem(doc: Mapping[str, Any], name: str) -> str | None:
    """Why this score file cannot back a verdict (planted cases missing or mostly missed)."""

    planted = doc.get("planted")
    total = planted.get("total") if isinstance(planted, Mapping) else None
    caught = planted.get("caught") if isinstance(planted, Mapping) else None
    if not isinstance(total, int) or not total or not isinstance(caught, int):
        return f"{name}: không có ca cài sẵn để kiểm giám khảo"
    if caught < MIN_CAUGHT_RATIO * total:
        return f"{name}: ca cài sẵn bắt {caught}/{total}, dưới mức ghi trước"
    return None


def verdict(
    *,
    privacy_after_pct: float,
    more_worry_pct: float,
    less_worry_pct: float,
    understood_delta: float,
) -> dict[str, Any]:
    checks = {
        "a_privacy_flag_after": privacy_after_pct <= MAX_PRIVACY_PCT,
        "b_more_worry": more_worry_pct <= MAX_MORE_WORRY_PCT,
        "c_less_worry": less_worry_pct >= MIN_LESS_WORRY_PCT,
        "d_understood_not_down": understood_delta >= -MAX_UNDERSTOOD_DROP,
    }
    if not checks["b_more_worry"]:
        text = "có thể gây hại"
    elif all(checks.values()):
        text = "câu nơi lưu giúp (trên người giả)"
    else:
        text = "chưa chứng minh giúp"
    return {"checks": checks, "verdict": text}


def cmd_extract(out: Path, sha: str) -> None:
    line = fetch_storage_line()
    out.write_text(
        json.dumps({"sha": sha, "line": line}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"storage line written to {out}")


def cmd_packets(packs: Path, idmap: Path, line_file: Path, out: Path, set_name: str) -> None:
    line = json.loads(line_file.read_text(encoding="utf-8"))["line"]
    judge_to_case = ps.load_idmap(idmap)
    members = set(l4.load_sets()[set_name]) if set_name != "ALL" else None
    chosen: list[dict[str, Any]] = []
    for path in sorted(packs.glob("first-*.json")):
        for item in json.loads(path.read_text(encoding="utf-8")):
            case = judge_to_case.get(item["persona"], "")
            planted = not case.startswith("P")
            if members is None or case in members or planted:
                chosen.append(item)
    out.mkdir(parents=True, exist_ok=True)
    blind = add_line(chosen, line)
    size = (len(blind) + 3) // 4
    for index in range(4):
        part = blind[index * size : (index + 1) * size]
        (out / f"after-{index + 1}.json").write_text(
            json.dumps(part, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    print(f"{len(blind)} cases with the storage line in {out}")


def cmd_report(
    before: Path, after: Path, judged: Sequence[Path], line_file: Path, idmap: Path, out: Path
) -> None:
    line = json.loads(line_file.read_text(encoding="utf-8"))["line"]
    judge_to_case = ps.load_idmap(idmap)
    items: list[dict[str, Any]] = []
    for path in judged:
        items.extend(json.loads(path.read_text(encoding="utf-8")))
    effects, quotes, dropped = read_effects(items, line)
    before_doc = json.loads(before.read_text(encoding="utf-8"))
    after_doc = json.loads(after.read_text(encoding="utf-8"))
    unusable = [
        p for p in (planted_problem(before_doc, "trước"), planted_problem(after_doc, "sau")) if p
    ]
    if unusable:
        out.write_text(
            json.dumps({"usable": False, "reasons": unusable}, ensure_ascii=False, indent=1) + "\n",
            encoding="utf-8",
        )
        for reason in unusable:
            print(f"persona: không kết luận được: {reason}", file=sys.stderr)
        raise SystemExit(EXIT_UNUSABLE)
    before_people = before_doc["people"]
    after_people = after_doc["people"]
    ids = sorted(set(before_people) & set(after_people))
    case_effect = {judge_to_case.get(k, k): v for k, v in effects.items()}
    n = len(ids)
    counts = {e: sum(1 for i in ids if case_effect.get(i) == e) for e in EFFECTS}
    pct = {e: round(100 * counts[e] / n, 1) if n else 0.0 for e in EFFECTS}
    priv_before = sum(1 for i in ids if before_people[i]["flags"]["privacy"])
    priv_after = sum(1 for i in ids if after_people[i]["flags"]["privacy"])

    def score(people: Mapping[str, Any]) -> list[float]:
        return [float(people[i]["understood"]) for i in ids]

    mean_b = l4.mean(score(before_people)) or 0.0
    mean_a = l4.mean(score(after_people)) or 0.0
    res = verdict(
        privacy_after_pct=100 * priv_after / n if n else 0.0,
        more_worry_pct=pct["more_worry"],
        less_worry_pct=pct["less_worry"],
        understood_delta=mean_a - mean_b,
    )
    report = {
        "n": n,
        "line": line,
        "counts": counts,
        "pct": pct,
        "privacy_before": priv_before,
        "privacy_after": priv_after,
        "understood_before": round(mean_b, 3),
        "understood_after": round(mean_a, 3),
        "effects_without_valid_quote": dropped,
        **res,
        "more_worry_quotes": [quotes[k] for k, v in effects.items() if v == "more_worry"],
    }
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=1))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    ex = sub.add_parser("extract")
    ex.add_argument("--out", required=True)
    ex.add_argument("--sha", required=True)
    pk = sub.add_parser("packets")
    pk.add_argument("--packs", required=True)
    pk.add_argument("--idmap", required=True)
    pk.add_argument("--line", required=True)
    pk.add_argument("--out", required=True)
    pk.add_argument("--set", dest="set_name", default="H")
    rp = sub.add_parser("report")
    rp.add_argument("--before", required=True)
    rp.add_argument("--after", required=True)
    rp.add_argument("--judged", nargs="+", required=True)
    rp.add_argument("--line", required=True)
    rp.add_argument("--idmap", required=True)
    rp.add_argument("--out", required=True)
    args = parser.parse_args()
    if args.cmd == "extract":
        cmd_extract(Path(args.out), args.sha)
    elif args.cmd == "packets":
        cmd_packets(
            Path(args.packs), Path(args.idmap), Path(args.line), Path(args.out), args.set_name
        )
    else:
        cmd_report(
            Path(args.before),
            Path(args.after),
            [Path(p) for p in args.judged],
            Path(args.line),
            Path(args.idmap),
            Path(args.out),
        )


if __name__ == "__main__":
    main()
