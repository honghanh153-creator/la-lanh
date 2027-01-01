"""US-30 AC-LC-11: how many synthetic personas meet the three lens cards (issue #1275).

Definitions and the 30-person rule were written before the run:
``qa/personas/lens-cards/thresholds-2026-12-30.md``.

``meet`` is measured: each persona is onboarded through the real API (temporary SQLite), the real
``GET /v1/daily-note`` is called on days 1, 8, 15, 22, and the block counts as shown when the
note is on screen, the flag is on and every card sentence is approved. The last two are switched
on ONLY inside this measurement; the shipped web code is read, never changed.

``open`` and ``complete`` are behaviour. No approved measure for them exists, so they are reported
as not measured (``null``), never as 0 and never from an invented model. The funnel rules for them
are still here, so an approved source can only count an open after a meet and a completion after
an open.

Run from ``apps/api``::

    uv run python -m scripts.persona_lens_cards --out ../../qa/personas/lens-cards/result.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import tempfile
from collections.abc import Sequence
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
PERSONAS = ROOT / "qa" / "personas" / "personas-1000.json"
LENS_DIR = ROOT / "apps" / "web" / "src" / "features" / "home" / "lensCards"
THRESHOLDS = "lens-cards-thresholds-2026-12-30-v1"
DAY_OFFSETS = (0, 7, 14, 21)  # days 1, 8, 15, 22; a guest session lives 30 days
MIN_PEOPLE = 30
NOT_MEASURED = "chưa đo"
TOO_FEW = "chưa đủ bằng chứng"
ENOUGH = "đủ mẫu (>= 30)"
# Keys of web.lens-cards.* in lensCardsCopy.ts: the six card sentences, and the line shown when
# the chosen angle reads the same as the note already on screen.
CARD_SENTENCES = ("heading", "rest", "people", "work", "note", "other")
SAME_SENTENCE = "same"


# ------------------------------------------------------------------ shipped web switches


def shipped_flag_on(lens_dir: Path = LENS_DIR) -> bool:
    found = re.findall(
        r"^export const LENS_CARDS_ON = (true|false);",
        (lens_dir / "flag.ts").read_text(encoding="utf-8"),
        re.MULTILINE,
    )
    if len(found) != 1:
        raise ValueError("cannot read LENS_CARDS_ON")
    return str(found[0]) == "true"


def shipped_copy_ready(lens_dir: Path = LENS_DIR) -> bool:
    text = (lens_dir / "lensCardsCopy.ts").read_text(encoding="utf-8")
    found = re.findall(r'id: "web\.lens-cards\.([a-z]+)".*approved: (true|false) \}', text)
    approved = dict(found)
    if len(found) != len(approved) or set(approved) != {*CARD_SENTENCES, SAME_SENTENCE}:
        raise ValueError("expected the six card sentences and the same-words line (seven)")
    # The web offers the cards only when the same-words line is approved too.
    return all(value == "true" for value in approved.values())


def card_angles(lens_dir: Path = LENS_DIR) -> dict[str, str]:
    text = (lens_dir / "lensCardAngles.ts").read_text(encoding="utf-8")
    block = text.split("export const LENS_CARD_ANGLES", 1)[1].split("};", 1)[0]
    angles = dict(re.findall(r'(rest|people|work): "([a-z_]+)"', block))
    if len(angles) != 3:
        raise ValueError("expected the three card angles")
    return angles


# ------------------------------------------------------------------ counting (pure, tested)


def meets(row: dict[str, Any], *, flag_on: bool, copy_ready: bool) -> bool:
    return bool(flag_on and copy_ready and row.get("note_days"))


def verdict(count: int | None) -> str:
    if count is None:
        return NOT_MEASURED
    return ENOUGH if count >= MIN_PEOPLE else TOO_FEW


def count_group(
    rows: Sequence[dict[str, Any]], *, flag_on: bool, copy_ready: bool
) -> dict[str, Any]:
    """The three steps of one group. ``opened`` / ``completed`` all ``None``: not measured."""

    met = [r for r in rows if meets(r, flag_on=flag_on, copy_ready=copy_ready)]
    opened = None
    completed = None
    if any(r.get("opened") is not None for r in rows):
        opened = [r for r in met if r.get("opened") is True]
        if any(r.get("completed") is not None for r in rows):
            completed = [r for r in opened if r.get("completed") is True]
    steps = {
        "meet": len(met),
        "open": None if opened is None else len(opened),
        "complete": None if completed is None else len(completed),
    }
    readable: dict[str, int] = {}
    changed: dict[str, int] = {}
    for row in met:
        for angle, ok in (row.get("angles") or {}).items():
            readable[angle] = readable.get(angle, 0) + int(bool(ok))
        for angle, differs in (row.get("changed") or {}).items():
            changed[angle] = changed.get(angle, 0) + int(bool(differs))
    return {
        "personas": len(rows),
        "steps": steps,
        "verdicts": {name: verdict(value) for name, value in steps.items()},
        "angle_readable": dict(sorted(readable.items())),
        "angle_text_differs_from_default": dict(sorted(changed.items())),
        "no_angle_changes_the_text": sum(
            1 for r in met if r.get("changed") and not any(r["changed"].values())
        ),
    }


def summarise(
    rows: Sequence[dict[str, Any]], *, flag_on: bool, copy_ready: bool
) -> dict[str, dict[str, Any]]:
    groups = {"all": list(rows)}
    for precision in ("date_only", "approximate", "exact"):
        groups[precision] = [r for r in rows if r["precision"] == precision]
    return {
        name: count_group(members, flag_on=flag_on, copy_ready=copy_ready)
        for name, members in groups.items()
    }


# ------------------------------------------------------------------ real API walk


def visible_text(projection: Any) -> tuple[str, ...] | None:
    """The sentences of a reading a person reads, or ``None`` when it has no opening line."""

    sections = ((projection or {}).get("active") or {}).get("sections") or {}
    parts = ("hook", "thesis", "manifestation", "micro_action")
    text = tuple(str(sections.get(part) or "").strip() for part in parts)
    return text if text[0] else None


def run_persona(persona: dict[str, Any], db_url: str, angles: dict[str, str]) -> dict[str, Any]:
    import time_machine

    from scripts import persona_reach, persona_sim

    row: dict[str, Any] = {
        "persona": persona["id"],
        "precision": persona["birth"]["precision"],
        "note_days": [],
        "angles": {},
        "changed": {},
        "opened": None,
        "completed": None,
    }
    client = None
    persona_reach.seed_ids(persona["id"])
    try:
        with time_machine.travel(persona_sim._instant(0), tick=False):
            client = persona_sim._client(db_url)
            headers = persona_sim._setup(client, persona)
        for offset in DAY_OFFSETS:
            with time_machine.travel(persona_sim._instant(offset), tick=False):
                note = client.get("/v1/daily-note")
                if note.status_code != 200:
                    continue
                row["note_days"].append(offset + 1)
                if row["angles"]:
                    continue
                for angle in angles.values():
                    answer = client.post(
                        "/v1/daily-note/context",
                        json={"background_lens": angle},
                        headers=headers,
                    )
                    text = visible_text(answer.json()) if answer.status_code == 200 else None
                    default = visible_text(note.json().get("reading_projection"))
                    row["angles"][angle] = text is not None
                    row["changed"][angle] = text is not None and text != default
    except Exception as error:
        row["error"] = type(error).__name__
    finally:
        if client is not None:
            client.__exit__(None, None, None)
    return row


def _worker(job: dict[str, Any]) -> list[dict[str, Any]]:
    from scripts import persona_reach

    persona_reach.install_seeded_uuids()  # before any app import in this process
    with tempfile.TemporaryDirectory(prefix="la-lanh-lens-") as tmp:
        db_url = f"sqlite+aiosqlite:///{tmp}/lens-{os.getpid()}.db"
        return [run_persona(p, db_url, job["angles"]) for p in job["personas"]]


def _git(*args: str) -> str:
    return subprocess.check_output(["git", "-C", str(ROOT), *args], text=True).strip()  # noqa: S603, S607


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--limit", type=int, help="smoke run on the first N personas")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    sha = _git("rev-parse", "HEAD")
    dirty = bool(_git("status", "--porcelain", "--", "apps"))
    personas = json.loads(PERSONAS.read_text(encoding="utf-8"))["personas"][: args.limit]
    angles = card_angles()
    jobs = [
        {"personas": personas[i :: args.workers], "angles": angles} for i in range(args.workers)
    ]
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        rows = sorted(
            (row for part in pool.map(_worker, jobs) for row in part),
            key=lambda row: row["persona"],
        )
    flag_on, copy_ready = shipped_flag_on(), shipped_copy_ready()
    shipped = summarise(rows, flag_on=flag_on, copy_ready=copy_ready)
    flag_off = summarise(rows, flag_on=False, copy_ready=True)
    result = {
        "thresholds": THRESHOLDS,
        "sha": sha,
        "apps_dirty": dirty,
        "personas_file": PERSONAS.name,
        "personas_run": len(rows),
        "errors": {r["persona"]: r["error"] for r in rows if "error" in r},
        "days": [offset + 1 for offset in DAY_OFFSETS],
        "people_with_note_on_n_days": {
            str(n): sum(1 for r in rows if len(r["note_days"]) == n)
            for n in range(len(DAY_OFFSETS) + 1)
        },
        "shipped": {"flag_on": flag_on, "copy_ready": copy_ready},
        "measured_with": {"flag_on": True, "copy_ready": True},
        "groups": summarise(rows, flag_on=True, copy_ready=True),
        "control_flag_off_meet": flag_off["all"]["steps"]["meet"],
        "control_as_shipped_meet": shipped["all"]["steps"]["meet"],
    }
    text = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    args.out.write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
