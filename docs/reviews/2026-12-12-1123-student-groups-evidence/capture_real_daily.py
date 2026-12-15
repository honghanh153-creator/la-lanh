"""Capture REAL Daily output for the four student bundles through the real API (#1123 AC2).

Runs the real FastAPI app in-process (same Settings as scripts/persona_sim.py: local SQLite,
synthetic persona from qa/personas/personas-1000.json, no network, no provider, no production
flag), walks calendar days with time_machine and saves the raw ``GET /v1/daily-note`` body of
the first day on which each approved #704 bundle is served to a persona of one of the two student
groups (the bundle's own group first; bundles follow the Daily situation, not the reader's group).
Nothing is composed from the registry: a day counts only when the served headline, scene and
action equal the approved bundle text, so the screenshot spec cannot "infer" the new sentences.
Guest sessions of the simulation last about a month, so ``--max-days`` beyond 29 finds nothing.

    uv run --directory apps/api python <this file> --out <dir> [--max-days 400]

``--directory apps/api`` changes the working directory, so name this file by an absolute path
(``"$PWD/docs/reviews/<report>/capture_real_daily.py"``) and give ``--out`` as an absolute path too.
``--fresh`` ignores earlier captures and refuses an output
directory that already holds files, so every body written is new. The exit status is 1 when a core
bundle (the plain ``<issue>.json``, no ``--suffix``) is not served: a missing core capture is
missing evidence. Variants (``--suffix``, ``<issue>.vibe.json``) are optional and only reported.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
from datetime import timedelta
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = next(p for p in HERE.parents if (p / "apps" / "api").is_dir())
sys.path.insert(0, str(ROOT / "apps" / "api"))

import time_machine  # noqa: E402

from scripts import persona_sim as sim  # noqa: E402

BUNDLES = {
    "perfect-before-start": "final_year_job_hunt",
    "defend-old-choice": "final_year_job_hunt",
    "changed-plan": "part_time_job",
    "decision-fatigue": "part_time_job",
}


def approved_texts() -> dict[str, tuple[str, str, str]]:
    entries = json.loads(
        (ROOT / "apps/api/app/domains/content/copy_registry.json").read_text(encoding="utf-8")
    )["entries"]
    by_id = {e["id"]: e for e in entries} if isinstance(entries, list) else entries
    out: dict[str, tuple[str, str, str]] = {}
    for issue in BUNDLES:
        headline, scene, action = (
            by_id[f"daily.bundle.{issue}.13.{p}"]["text"] for p in ("headline", "scene", "action")
        )
        out[issue] = (headline, scene, action)
    return out


def matches(shown: tuple[str | None, ...], approved: tuple[str, str, str]) -> bool:
    """Headline and action equal the approved text; the scene is the approved text, optionally
    after the lead-in a chosen background lens puts in front of it (``_ARENA_LEADS``)."""
    headline, scene, action = shown
    if scene is None or headline != approved[0] or action != approved[2]:
        return False
    return bool(scene == approved[1] or scene.endswith(approved[1][0].lower() + approved[1][1:]))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True)
    parser.add_argument("--max-days", type=int, default=400)
    parser.add_argument("--persona-cap", type=int, default=30)
    parser.add_argument("--repeat", type=int, default=1, help="passes over the preferred personas")
    parser.add_argument("--prefer", nargs="*", default=[], help="persona ids to try first")
    parser.add_argument("--only-segment", default=None, help="try only personas of this segment")
    parser.add_argument("--suffix", default="", help="added to the file names, e.g. .pt")
    parser.add_argument("--issues", nargs="*", default=None, help="only these bundles")
    parser.add_argument(
        "--fresh",
        action="store_true",
        help="ignore earlier captures; refuse an output directory that already has files",
    )
    args = parser.parse_args()
    out = Path(args.out)
    if args.fresh and out.exists() and any(out.iterdir()):
        sys.exit(f"--fresh: {out} is not empty; use a new or empty directory")
    out.mkdir(parents=True, exist_ok=True)
    texts = approved_texts()
    personas = json.loads((ROOT / "qa/personas/personas-1000.json").read_text(encoding="utf-8"))[
        "personas"
    ]
    found: dict[str, dict[str, object]] = {}
    attempt = 0
    unserved: list[str] = []
    with tempfile.TemporaryDirectory(prefix="la-lanh-1123-") as tmp:
        for issue, segment in BUNDLES.items():
            if args.issues and issue not in args.issues:
                continue
            earlier = out / f"{issue}{args.suffix}.json"
            # Keep an earlier capture and rerun only what is missing (unless --fresh).
            if earlier.exists() and not args.fresh:
                found[issue] = json.loads(earlier.read_text(encoding="utf-8"))
                continue
            # Bundles are served by Daily situation, not by group (editorial groups describe the
            # copy, never the reader): try the matching group first, then the other student group.
            same = [p for p in personas if p["segment"] == segment]
            other = [
                p
                for p in personas
                if p["segment"] in set(BUNDLES.values()) and p["segment"] != segment
            ]
            pool = same[: args.persona_cap // 2] + other[: args.persona_cap // 2]
            if args.only_segment:
                pool = [p for p in pool if p["segment"] == args.only_segment]
            # Personas that a previous persona_sim run served this issue to are tried first.
            first = [
                p
                for p in personas
                if p["id"] in args.prefer
                and (not args.only_segment or p["segment"] == args.only_segment)
            ]
            # Each pass is a new guest, so a new per-person bundle calendar (random owner id).
            pool = first * args.repeat + [p for p in pool if p not in first]
            for persona in pool:
                if issue in found:
                    break
                attempt += 1
                db_url = f"sqlite+aiosqlite:///{tmp}/{issue}-{persona['id']}-{attempt}.db"
                with time_machine.travel(sim._instant(0), tick=False):
                    client = sim._client(db_url)
                    headers = sim._setup(client, persona)
                try:
                    for day in range(args.max_days):
                        with time_machine.travel(sim._instant(day, 1), tick=False):
                            response = client.get("/v1/daily-note")
                        if response.status_code != 200:
                            continue
                        note = response.json()
                        # As persona_sim does: the persona taps the day's mood, then the card
                        # is read again (the Daily note the web shows after a check-in).
                        with time_machine.travel(sim._instant(day, 2), tick=False):
                            client.put(
                                f"/v1/daily-note/{note['id']}/mood",
                                json={"mood": persona["mood_29"][day % len(persona["mood_29"])]},
                                headers=headers,
                            )
                        with time_machine.travel(sim._instant(day, 3), tick=False):
                            again = client.get("/v1/daily-note")
                        if again.status_code == 200:
                            note = again.json()
                        shown = tuple(
                            sim._section(note, k) for k in ("hook", "manifestation", "micro_action")
                        )
                        if matches(shown, texts[issue]):
                            # <issue>.json = a full-synthesis card; <issue>.vibe.json = a
                            # date-only (vibe_fallback) card, whose note page has no scene.
                            mode = note["reading_projection"]["active"]["mode"]
                            if mode != "full_synthesis":
                                vibe = out / f"{issue}{args.suffix}.vibe.json"
                                if not vibe.exists():
                                    record = {
                                        "issue": issue,
                                        "persona": persona["id"],
                                        "day_offset": day,
                                        "mode": mode,
                                        "git_head": sim.git_head(),
                                        "note": note,
                                    }
                                    vibe.write_text(
                                        json.dumps(record, ensure_ascii=False, indent=1) + "\n",
                                        encoding="utf-8",
                                    )
                                    print(issue, "date-only card", persona["id"], day, flush=True)
                                continue
                            found[issue] = {
                                "issue": issue,
                                "group_segment": segment,
                                "persona": persona["id"],
                                "day_offset": day,
                                "date": (sim.START + timedelta(days=day)).isoformat(),
                                "git_head": sim.git_head(),
                                "note": note,
                            }
                            (out / f"{issue}{args.suffix}.json").write_text(
                                json.dumps(found[issue], ensure_ascii=False, indent=1) + "\n",
                                encoding="utf-8",
                            )
                            print(issue, persona["id"], day, flush=True)
                            break
                finally:
                    client.__exit__(None, None, None)
            if issue not in found:
                core = not args.suffix
                kind = "CORE, required" if core else "optional variant"
                print(
                    f"{issue}{args.suffix}: NOT SERVED in {args.max_days} days to "
                    f"{args.persona_cap} personas ({kind})",
                    flush=True,
                )
                if core:
                    unserved.append(issue)
    if unserved:
        sys.exit(f"core bundle(s) not served, evidence incomplete: {', '.join(unserved)}")


if __name__ == "__main__":
    main()
