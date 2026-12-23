"""How many synthetic personas are really SERVED a Week-3 feature (#1120 AC4, step "gặp").

    uv run --directory apps/api python -m scripts.persona_reach \
        --sha <HEAD> --out ../../qa/personas/runs/week3-1120-reach-2026-12-18

Each persona of ``qa/personas/personas-1000.json`` goes through the real FastAPI app, in process,
with a fresh local SQLite file: it is onboarded the way ``persona_sim`` does (guest session, birth
date, birth time or window), then ``GET /v1/week-note`` and ``GET /v1/daily-note`` are called for
real. ``week_note_enabled`` is switched on ONLY in this process (it is off by default and never
touched in production). Nothing is mocked, tuned or scored: a persona is counted when the real
caller returned the feature, and not otherwise.

Six groups: the four AC4 of #1120 names, and the two student groups of #1123 AC3. "Served" (gặp)
means:

* ``week_note``: ``/v1/week-note`` answered 200 with ``state=ready`` and a content block.
* ``no_birth_time``: the persona has a birth date only, and the same week-note test holds on a
  ``date_only`` note; the date-only Daily is counted next to it (200, source ``date_only_sun``,
  no house or angle on the card).
* ``shift_worker`` and ``boss_pressure``: on some day of the exposure window the real Daily
  served ALL THREE lines (headline, scene, action) of one reviewed bundle of that group's draft
  (``docs/content/2026-12-11-<group>-daily-draft.json``). Lines of a pending bundle are never
  served by the real caller, so an unapproved group reaches nobody. The caller picks a bundle by
  the day's situation, not by the persona's job: a persona outside the group can be served the
  same lines. Such a persona is never counted in the group; a control sample reports how many.

* ``job_hunt_student`` and ``part_time_student`` (#1123 AC3): the same whole-bundle test against the
  four approved student bundles (``daily.bundle.<issue>.13.*`` of ``copy_registry.json``), for the
  personas of ``final_year_job_hunt`` and ``part_time_job``. Like the boss bundles, they follow the
  Daily situation, not the reader's group, so both groups are tested against all four bundles.

Scene lines behind an arena lead ("Trong công việc hoặc chuyện học, khi ...") have a lowered first
letter; the matcher accepts that, and the count with the exact-text matcher of 18.12.2026 is kept
next to it (``served_exact_text_matcher``) so the two runs stay comparable.

"Opened" (mở) and "finished" (làm hết) are NOT measured: the persona tooling reads the Daily on
every day by construction (no tab-opening model, and an invented one was rejected on 15.12.2026)
and it models only keeping an action, not completing it. They are reported as not measured, with
that reason. Below ``MIN_REACHED`` served personas a group is "thiếu bằng chứng".

Synthetic data only, no network, no provider, no AI judge, no threshold changed. The output has no
timestamp and no identifier generated at run time, so two runs on the same SHA are identical.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable, Iterable, Iterator
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

from scripts import persona_preflight

ROOT = Path(__file__).resolve().parents[3]
PERSONAS = ROOT / "qa" / "personas" / "personas-1000.json"
DRAFTS = {
    "shift_worker": ROOT / "docs" / "content" / "2026-12-11-shift-worker-daily-draft.json",
    "boss_pressure": ROOT / "docs" / "content" / "2026-12-11-boss-pressure-daily-draft.json",
}
ORIGIN = "http://127.0.0.1:5173"
START = date(2026, 12, 18)
# The Daily window of one persona: 29 days, the persona_sim window. A guest session lasts 30 days
# (day 30 answers 401 GUEST_SESSION_MISSING), so a longer walk would measure nothing. A bundle has
# its own day in a 97-day calendar (``daily_rotation.BUNDLE_WINDOW_DAYS``), so 29 days can reach
# only part of it: the count is a floor of what one guest session can be served, not a ceiling.
WINDOW_DAYS = 29
# Day indexes 0..29 answer; index 30 is 401. A longer walk would silently count nothing.
MAX_DAYS = 30
MIN_REACHED = 30  # #1120 AC4
CONTROL_SAMPLE = 30
FLAG_OFF_SAMPLE = 5
POSITIVE_CONTROL_SHIFT = 40
STUDENT_PENDING_SAMPLE = 12  # personas per student group walked under the forced-pending registry
# Same production Daily switches as persona_sim (rotation on since 19.10.2026); topic schedule and
# date-only sky stay off, as in that tool, so the numbers are comparable with its runs.
PRODUCTION_DAILY_VARIETY_FROM = date(2026, 10, 19)
# Two local configurations. ``prod_like`` is what the release env example sets (rotation only).
# ``date_only_sky_on`` also switches on, in this process only, the two Daily dates the date-only
# week needs (``daily_date_only_sky_from`` feeds ``WeekNoteService``; it needs the topic schedule),
# the same switches ``scripts.week_matrix_served`` uses. Neither touches production.
CONFIGS: dict[str, dict[str, date]] = {
    "prod_like": {},
    "date_only_sky_on": {
        "daily_topic_schedule_from": date(2026, 1, 1),
        "daily_date_only_sky_from": date(2026, 1, 1),
    },
}

GROUPS = (
    "week_note",
    "no_birth_time",
    "shift_worker",
    "boss_pressure",
    "job_hunt_student",
    "part_time_student",
)
SEGMENTS = {
    "shift_worker": frozenset({"shift_work", "shift_work_young"}),
    "boss_pressure": frozenset({"difficult_boss"}),
}
# #1123 AC3: the two student groups, counted against the four approved ``.13`` bundles of #704.
# A bundle follows the Daily situation, not the reader's group, so BOTH student groups are counted
# against all four bundles (the 12.12.2026 report did the same); the bundles written for the
# group are also counted on their own (``own_group_bundle_served``).
STUDENT_SEGMENTS = {
    "job_hunt_student": frozenset({"final_year_job_hunt"}),
    "part_time_student": frozenset({"part_time_job"}),
}
STUDENT_BUNDLE_ISSUES = {
    "job_hunt_student": ("perfect-before-start", "defend-old-choice"),
    "part_time_student": ("changed-plan", "decision-fatigue"),
}
STUDENT_BUNDLE_NUMBER = "13"
COPY_REGISTRY = ROOT / "apps" / "api" / "app" / "domains" / "content" / "copy_registry.json"
# Groups whose reach is a Daily walk, and the bundle set each is counted against.
WALK_SETS = {
    "shift_worker": "shift_worker",
    "boss_pressure": "boss_pressure",
    "job_hunt_student": "student",
    "part_time_student": "student",
}
WALK_SEGMENTS = {**SEGMENTS, **STUDENT_SEGMENTS}
BUNDLE_PARTS = ("headline", "scene", "action")
HOUSE_OR_ANGLE_FACTORS = ("house_placement", "angle")


# ------------------------------------------------------------------ pure helpers (tested)


def groups_of(persona: dict[str, Any]) -> frozenset[str]:
    """Groups a persona belongs to (by its profile only, never by what it was served)."""

    found = {"week_note"}
    if persona["birth"]["precision"] == "date_only":
        found.add("no_birth_time")
    for name, segments in WALK_SEGMENTS.items():
        if persona["segment"] in segments:
            found.add(name)
    return frozenset(found)


def load_bundles(path: Path) -> list[dict[str, Any]]:
    """The reviewed bundles of a group draft as ``{id, headline, scene, action}`` texts."""

    data = json.loads(path.read_text(encoding="utf-8"))
    return [
        {"id": bundle["id"], **{part: bundle[part]["text"] for part in BUNDLE_PARTS}}
        for bundle in data["bundles"]
    ]


def student_line_ids() -> dict[str, list[str]]:
    """Registry ids of the three lines of each of the four student bundles, per issue."""

    return {
        issue: [f"daily.bundle.{issue}.{STUDENT_BUNDLE_NUMBER}.{part}" for part in BUNDLE_PARTS]
        for issues in STUDENT_BUNDLE_ISSUES.values()
        for issue in issues
    }


def load_student_bundles(path: Path = COPY_REGISTRY) -> list[dict[str, Any]]:
    """The four student bundles as ``{id, headline, scene, action}`` texts of the registry.

    The text is read whatever its status: the real Daily decides what is served, so a bundle that
    is not approved reaches nobody (the pending control checks it)."""

    entries = json.loads(path.read_text(encoding="utf-8"))["entries"]
    by_id = {e["id"]: e for e in entries} if isinstance(entries, list) else entries
    return [
        {
            "id": issue,
            **{
                part: by_id[f"daily.bundle.{issue}.{STUDENT_BUNDLE_NUMBER}.{part}"]["text"]
                for part in BUNDLE_PARTS
            },
        }
        for issue in student_line_ids()
    ]


def all_bundles() -> dict[str, list[dict[str, Any]]]:
    """Every bundle set a walk looks for: shift, boss, and the four student bundles."""

    bundles = {name: load_bundles(path) for name, path in DRAFTS.items()}
    bundles["student"] = load_student_bundles()
    return bundles


def string_leaves(value: Any) -> Iterator[str]:
    """Every string of a JSON value (what the card could show)."""

    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from string_leaves(item)
    elif isinstance(value, list):
        for item in value:
            yield from string_leaves(item)


def _lines_found(leaves: list[str], bundle: dict[str, Any], *, lead_aware: bool) -> list[bool]:
    """Which of the three lines of a bundle are on the card.

    ``lead_aware``: a "Khi ..." scene may sit behind an arena lead ("Trong công việc hoặc chuyện
    học, khi ..."), which lowers its first letter (``daily_psychology.lead_scene``); that is the
    same scene and counts. Without it only the exact text counts (the 18.12.2026 matcher)."""

    found: list[bool] = []
    for part in BUNDLE_PARTS:
        text = bundle[part]
        variants = [text]
        if lead_aware and part == "scene" and text.startswith("Khi "):
            variants.append(f"{text[:1].lower()}{text[1:]}")
        found.append(any(variant in leaf for leaf in leaves for variant in variants))
    return found


def bundle_hits(
    note: Any, bundles: Iterable[dict[str, Any]], *, lead_aware: bool = True
) -> tuple[list[str], list[str]]:
    """(bundles with any line on the card, bundles with all three lines on the card)."""

    leaves = list(string_leaves(note))
    any_lines: list[str] = []
    whole: list[str] = []
    for bundle in bundles:
        found = _lines_found(leaves, bundle, lead_aware=lead_aware)
        if any(found):
            any_lines.append(bundle["id"])
        if all(found):
            whole.append(bundle["id"])
    return any_lines, whole


def week_view(status: int, body: Any) -> dict[str, Any]:
    """What the week-note answer gives the reader; ``served`` is the AC4 'gặp' test."""

    ok = status == 200 and isinstance(body, dict)
    content = body.get("content") if ok else None
    served = ok and body.get("state") == "ready" and isinstance(content, dict) and bool(content)
    return {
        "status": status,
        "state": body.get("state") if ok else None,
        "precision": body.get("precision") if ok else None,
        "has_content": isinstance(content, dict) and bool(content),
        "factors": len(body.get("factors") or []) if ok else 0,
        "served": bool(served),
    }


def daily_no_time_view(status: int, body: Any) -> dict[str, Any]:
    """The date-only Daily as served: 200, date-only sun source, no house or angle shown."""

    ok = status == 200 and isinstance(body, dict)
    text = json.dumps(body, ensure_ascii=False) if ok else ""
    served = (
        ok
        and body.get("source_level") == "date_only_sun"
        and not any(f'"{kind}"' in text for kind in HOUSE_OR_ANGLE_FACTORS)
    )
    return {
        "status": status,
        "source_level": body.get("source_level") if ok else None,
        "served": bool(served),
    }


def summarise(
    rows: list[dict[str, Any]], *, week_flag_on: bool, days: int = WINDOW_DAYS
) -> dict[str, Any]:
    """Counts per group from per-persona rows. Pure; used by the run and by its tests.

    ``days`` is the Daily window the rows were walked for (day indexes 0..days-1): a first whole
    bundle on any index inside it counts, so the count follows ``--days``.
    """

    summary: dict[str, Any] = {}
    for name in GROUPS:
        members = [row for row in rows if name in row["groups"]]
        failed = [row for row in members if row.get("setup_error")]
        usable = [row for row in members if not row.get("setup_error")]
        entry: dict[str, Any] = {"eligible": len(members), "setup_failed": len(failed)}
        if name in {"week_note", "no_birth_time"}:
            served = [row for row in usable if row["week"]["served"]]
            entry["served"] = len(served)
            entry["week_states"] = _count(row["week"]["state"] for row in usable)
            entry["week_statuses"] = _count(str(row["week"]["status"]) for row in usable)
            entry["week_content_versions"] = _count(
                row["week"].get("content_version") for row in usable
            )
            if name == "no_birth_time":
                entry["daily_date_only_served"] = sum(
                    1 for row in usable if row["daily_no_time"]["served"]
                )
        else:
            key = WALK_SETS[name]
            entry["served"] = sum(
                1 for row in usable if row["first_whole_day"].get(key, days) < days
            )
            # The same count with the exact-text scene matcher of 18.12.2026 (rows without it, from
            # older runs, are counted as the matcher they were made with).
            entry["served_exact_text_matcher"] = sum(
                1
                for row in usable
                if row.get("first_whole_day_exact", row["first_whole_day"]).get(key, days) < days
            )
            entry["any_line_served_either_group"] = sum(
                1 for row in usable if row["any_line_days"] > 0
            )
            entry["daily_ok_personas"] = sum(1 for row in usable if row["daily_days_ok"] > 0)
            entry["bundles_whole_served"] = _count(
                bundle
                for row in usable
                for bundle in row["whole_bundles"]
                if bundle.startswith(f"{key}:")
            )
            if name in STUDENT_BUNDLE_ISSUES:
                own = {f"{key}:{issue}" for issue in STUDENT_BUNDLE_ISSUES[name]}
                entry["own_group_bundle_served"] = sum(
                    1 for row in usable if own & set(row["whole_bundles"])
                )
        entry["verdict"] = verdict(entry["served"], week_flag_on=week_flag_on)
        summary[name] = entry
    return summary


def verdict(served: int, *, week_flag_on: bool = True) -> str:
    if served >= MIN_REACHED:
        return "đủ mẫu (>= 30 người giả thực nhận)"
    return "thiếu bằng chứng (< 30 người giả thực nhận)"


def _count(items: Iterable[Any]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for item in items:
        counts[str(item)] = counts.get(str(item), 0) + 1
    return dict(sorted(counts.items()))


# ------------------------------------------------------------------ real callers

# The per-person Daily rotation is keyed by the random profile id (``uuid4``), so two runs of the
# same persona on the same SHA would differ. A run as a script therefore replaces ``uuid.uuid4``
# BEFORE the app is imported, with ids drawn from a generator re-seeded for each persona
# (``seed_ids``). The app code is unchanged; only the source of its random ids is fixed. Tests do
# not install it (it patches a global), so a pytest process keeps real random ids.
_ID_RNG = random.Random()  # noqa: S311 - test ids, not cryptography


def install_seeded_uuids() -> None:
    import uuid

    def seeded() -> uuid.UUID:
        return uuid.UUID(int=_ID_RNG.getrandbits(128), version=4)

    uuid.uuid4 = seeded


def seed_ids(persona_id: str) -> None:
    _ID_RNG.seed(f"persona-reach:{persona_id}")


def _instant(day: int) -> datetime:
    # 12:00 Asia/Ho_Chi_Minh = 05:00 UTC; never near the 17:00 UTC rollover.
    return datetime(START.year, START.month, START.day, 5, 0, tzinfo=UTC) + timedelta(days=day)


def _client(db_url: str, *, week_note_enabled: bool, flags: dict[str, Any] | None = None) -> Any:
    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.main import create_app

    app = create_app(
        Settings(
            environment="test",
            database_url=db_url,
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            daily_variety_from=PRODUCTION_DAILY_VARIETY_FROM,
            week_note_enabled=week_note_enabled,
            **(flags or {}),
        )
    )
    client = TestClient(app, base_url=ORIGIN)
    client.__enter__()
    return client


def _json(response: Any) -> Any:
    return response.json() if response.content else None


def run_persona(
    persona: dict[str, Any],
    db_url: str,
    *,
    week_note_enabled: bool,
    flags: dict[str, Any] | None = None,
    daily_days: int,
    bundles: dict[str, list[dict[str, Any]]],
    control: bool = False,
    daily_no_time: bool = False,
) -> dict[str, Any]:
    """One persona through the real week-note and Daily callers; counts nothing it cannot see."""

    import time_machine

    from scripts import persona_sim

    row: dict[str, Any] = {
        "persona": persona["id"],
        "segment": persona["segment"],
        "precision": persona["birth"]["precision"],
        "groups": sorted(groups_of(persona)),
        "week": week_view(0, None),
        "daily_no_time": daily_no_time_view(0, None),
        "daily_days_ok": 0,
        "any_line_days": 0,
        "first_whole_day": {},
        "first_whole_day_exact": {},
        "whole_bundles": [],
    }
    if control:
        row["control"] = True
    client = None
    seed_ids(persona["id"])
    try:
        with time_machine.travel(_instant(0), tick=False):
            client = _client(db_url, week_note_enabled=week_note_enabled, flags=flags)
            persona_sim._setup(client, persona)
            week = client.get("/v1/week-note")
            body = _json(week)
            row["week"] = week_view(week.status_code, body)
            if isinstance(body, dict) and week.status_code == 200:
                row["week"]["content_version"] = (body.get("versions") or {}).get("content")
            if daily_no_time:
                first = client.get("/v1/daily-note")
                row["daily_no_time"] = daily_no_time_view(first.status_code, _json(first))
        whole_seen: set[str] = set()
        for day in range(daily_days):
            with time_machine.travel(_instant(day), tick=False):
                note = client.get("/v1/daily-note")
            if note.status_code != 200:
                continue
            row["daily_days_ok"] += 1
            card = _json(note)
            day_any: set[str] = set()
            day_whole: set[str] = set()
            day_exact: set[str] = set()
            for name, items in bundles.items():
                found_any, found_whole = bundle_hits(card, items)
                day_any.update(f"{name}:{item}" for item in found_any)
                day_whole.update(f"{name}:{item}" for item in found_whole)
                day_exact.update(
                    f"{name}:{item}" for item in bundle_hits(card, items, lead_aware=False)[1]
                )
            if day_any:
                row["any_line_days"] += 1
            for item in day_whole:
                whole_seen.add(item)
                row["first_whole_day"].setdefault(item.split(":", 1)[0], day)
            for item in day_exact:
                row["first_whole_day_exact"].setdefault(item.split(":", 1)[0], day)
        row["whole_bundles"] = sorted(whole_seen)
    except Exception as error:  # one broken persona must not hide the others; it is not counted
        row["setup_error"] = f"{type(error).__name__}: {str(error)[:160]}"
    finally:
        if client is not None:
            client.__exit__(None, None, None)
    return row


def _worker(job: dict[str, Any]) -> list[dict[str, Any]]:
    install_seeded_uuids()  # before any app import in this process
    bundles = all_bundles()
    out: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="la-lanh-reach-") as tmp:
        db_url = f"sqlite+aiosqlite:///{tmp}/reach-{os.getpid()}.db"
        for item in job["items"]:
            started = time.monotonic()
            out.append(
                run_persona(
                    item["persona"],
                    db_url,
                    week_note_enabled=job["week_note_enabled"],
                    flags=job["flags"],
                    daily_days=item["daily_days"],
                    bundles=bundles,
                    control=item.get("control", False),
                    daily_no_time=item["daily_no_time"],
                )
            )
            print(
                f"{item['persona']['id']} {time.monotonic() - started:.1f}s",
                file=sys.stderr,
                flush=True,
            )
    return out


def _run(
    items: list[dict[str, Any]],
    *,
    week_note_enabled: bool,
    workers: int,
    flags: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    batches = [items[i::workers] for i in range(workers)]
    jobs = [
        {"items": batch, "week_note_enabled": week_note_enabled, "flags": flags}
        for batch in batches
        if batch
    ]
    if len(jobs) == 1:
        rows = _worker(jobs[0])
    else:
        with ProcessPoolExecutor(max_workers=len(jobs)) as pool:
            rows = [row for part in pool.map(_worker, jobs) for row in part]
    rows.sort(key=lambda row: row["persona"])
    return rows


def plan_items(personas: list[dict[str, Any]], *, days: int) -> list[dict[str, Any]]:
    """Who is run, and for how long. Daily is walked only for the groups that need it."""

    items: list[dict[str, Any]] = []
    control_pool = [p for p in personas if not (groups_of(p) & set(WALK_SEGMENTS))]
    controls = sorted(
        control_pool, key=lambda p: hashlib.sha256(f"reach-control:{p['id']}".encode()).hexdigest()
    )[:CONTROL_SAMPLE]
    control_ids = {p["id"] for p in controls}
    for persona in personas:
        member = groups_of(persona)
        needs_daily = bool(member & set(WALK_SEGMENTS)) or persona["id"] in control_ids
        items.append(
            {
                "persona": persona,
                "daily_days": days if needs_daily else 0,
                "daily_no_time": "no_birth_time" in member,
                "control": persona["id"] in control_ids and not (member & set(WALK_SEGMENTS)),
            }
        )
    return items


# ------------------------------------------------------------------ negative / positive controls


def _with_registry(registry: Any, run: Callable[[], Any]) -> Any:
    from app.domains.content import copy_approval

    original = copy_approval._runtime_registry
    setattr(copy_approval, "_runtime_registry", lambda: registry)  # noqa: B010 - typed cache
    try:
        return run()
    finally:
        setattr(copy_approval, "_runtime_registry", original)  # noqa: B010 - restore the cache


def walk_completeness(rows: list[dict[str, Any]], days: int) -> dict[str, int]:
    """How many walked personas finished the whole window: no ``setup_error`` and a successful
    Daily on every requested day (``daily_days_ok == days``). A pending control that read zero
    hits from a walk that failed (exception or 500) proves nothing, so the gate counts these."""

    complete = sum(1 for r in rows if not r.get("setup_error") and r.get("daily_days_ok") == days)
    return {
        "days_required": days,
        "complete_walks": complete,
        "incomplete_walks": len(rows) - complete,
    }


def controls_report(
    personas: list[dict[str, Any]], *, days: int, flags: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Controls the numbers must pass before they mean anything (run in this process).

    1. flag off: ``week_note_enabled`` False answers 404 and serves nobody.
    2. outside the group: a persona with no group job served a boss line is not in that group.
    3. forced pending: with every boss line pending the real Daily serves 0 whole bundles.
    4. forced approved (synthetic registry): the same walk sees the lines, so a 0 is not blindness.
    5. broken case: a card with two of three lines is not a whole bundle.
    """

    from tests.content.copy_state import registry_with_approved, registry_with_pending

    bundles = all_bundles()
    ids = {
        name: [
            bundle[part]["id"]
            for bundle in json.loads(path.read_text(encoding="utf-8"))["bundles"]
            for part in BUNDLE_PARTS
        ]
        for name, path in DRAFTS.items()
    }
    student_ids = [line for lines in student_line_ids().values() for line in lines]
    students = {
        name: sorted((p for p in personas if p["segment"] in segments), key=lambda p: p["id"])[
            :STUDENT_PENDING_SAMPLE
        ]
        for name, segments in STUDENT_SEGMENTS.items()
    }
    boss = sorted(
        (p for p in personas if p["segment"] in SEGMENTS["boss_pressure"]), key=lambda p: p["id"]
    )[:12]
    shift = sorted(
        (p for p in personas if p["segment"] in SEGMENTS["shift_worker"]), key=lambda p: p["id"]
    )[:POSITIVE_CONTROL_SHIFT]
    out: dict[str, Any] = {}

    with tempfile.TemporaryDirectory(prefix="la-lanh-reach-ctl-") as tmp:
        counter = [0]

        def walk(people: list[dict[str, Any]], *, flag: bool, days_: int) -> list[dict[str, Any]]:
            # A fresh database per walk: a note stored under one registry must not be replayed
            # (or refused as a different revision) under another registry.
            counter[0] += 1
            db = f"sqlite+aiosqlite:///{tmp}/controls-{counter[0]}.db"
            return [
                run_persona(
                    p, db, week_note_enabled=flag, flags=flags, daily_days=days_, bundles=bundles
                )
                for p in people
            ]

        off = walk(boss[:FLAG_OFF_SAMPLE], flag=False, days_=0)
        out["flag_off"] = {
            "personas": len(off),
            "week_statuses": _count(str(r["week"]["status"]) for r in off),
            "served": sum(1 for r in off if r["week"]["served"]),
            "expected": "all 404, served 0",
        }
        on = walk(boss[:FLAG_OFF_SAMPLE], flag=True, days_=0)
        out["flag_on_same_personas"] = {
            "week_statuses": _count(str(r["week"]["status"]) for r in on),
            "served": sum(1 for r in on if r["week"]["served"]),
        }
        pending = _with_registry(
            # The student bundles are forced pending too: this walk counts a whole bundle of ANY
            # set, and an approved student bundle served to a boss persona is not a leak.
            registry_with_pending(ids["boss_pressure"] + ids["shift_worker"] + student_ids),
            lambda: walk(boss + shift[:6], flag=False, days_=days),
        )
        out["forced_pending_boss_and_shift"] = {
            "personas": len(pending),
            "whole_bundles_served": sum(len(r["whole_bundles"]) for r in pending),
            "any_line_days": sum(r["any_line_days"] for r in pending),
            **walk_completeness(pending, days),
            "expected": 0,
        }
        approved = _with_registry(
            registry_with_approved(ids["boss_pressure"] + ids["shift_worker"]),
            lambda: walk(boss + shift, flag=False, days_=days),
        )
        out["forced_approved_synthetic_registry"] = {
            "boss_personas_with_whole_bundle": sum(
                1
                for r in approved
                if r["segment"] in SEGMENTS["boss_pressure"]
                and any(x.startswith("boss_pressure:") for x in r["whole_bundles"])
            ),
            "shift_personas_with_whole_bundle": sum(
                1
                for r in approved
                if r["segment"] in SEGMENTS["shift_worker"]
                and any(x.startswith("shift_worker:") for x in r["whole_bundles"])
            ),
            "boss_personas_walked": len(boss),
            "shift_personas_walked": len(shift),
            "expected": "boss + shift > 0: the walk sees reviewed lines, so a 0 is not blindness",
        }
        # Student groups (#1123 AC3): the four bundles forced pending on a registry copy must reach
        # nobody, on a fresh database, through the same real Daily.
        student_people = [p for group in students.values() for p in group]
        student_pending = _with_registry(
            # Boss and shift lines are pending too: the line counters see every set, and an
            # approved boss bundle served to a student is not a leak of a student bundle.
            registry_with_pending(student_ids + ids["boss_pressure"] + ids["shift_worker"]),
            lambda: walk(student_people, flag=False, days_=days),
        )
        out["forced_pending_students"] = {
            "personas": len(student_pending),
            "whole_bundles_served": sum(
                1
                for r in student_pending
                for item in r["whole_bundles"]
                if item.startswith("student:")
            ),
            "any_line_days": sum(r["any_line_days"] for r in student_pending),
            **walk_completeness(student_pending, days),
            "expected": 0,
        }
    one = bundles["boss_pressure"][0]
    partial = {"hook": one["headline"], "scene": one["scene"], "action": "x"}
    got_any, got_whole = bundle_hits(partial, bundles["boss_pressure"])
    full = {"hook": one["headline"], "scene": one["scene"], "micro_action": one["action"]}
    out["broken_card_two_of_three_lines"] = {
        "any_line": got_any,
        "whole": got_whole,
        "full_card_whole": bundle_hits(full, bundles["boss_pressure"])[1],
        "expected": "partial: any yes, whole none; full: whole yes",
    }
    stu = bundles["student"][0]
    stu_partial = {"hook": stu["headline"], "scene": stu["scene"], "action": "x"}
    stu_any, stu_whole = bundle_hits(stu_partial, bundles["student"])
    stu_full = {"hook": stu["headline"], "scene": stu["scene"], "micro_action": stu["action"]}
    out["broken_card_students_two_of_three_lines"] = {
        "any_line": stu_any,
        "whole": stu_whole,
        "full_card_whole": bundle_hits(stu_full, bundles["student"])[1],
        "expected": "partial: any yes, whole none; full: whole yes",
    }
    outsider = {"id": "PX", "segment": "dorm_boarding", "birth": {"precision": "exact"}}
    out["outside_group_not_counted"] = {
        "groups": sorted(groups_of(outsider)),
        "expected": ["week_note"],
    }
    out["student_groups_by_profile_only"] = {
        "job_hunt": sorted(
            groups_of({"segment": "final_year_job_hunt", "birth": {"precision": "exact"}})
        ),
        "part_time": sorted(
            groups_of({"segment": "part_time_job", "birth": {"precision": "exact"}})
        ),
        "expected": "each student group holds only its own segment, plus week_note",
    }
    out["gate_bundle_ids"] = {"boss": one["id"], "student": stu["id"]}
    return out


def finalize_controls(controls: dict[str, Any], rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Add the control that needs the main walk, then the gate.

    ``student_walk_sees_bundles``: the main walk of the student personas was served at least one
    whole student bundle. If it saw none, a 0 could be a blind matcher, so the gate stays closed."""

    usable = [r for r in rows if not r.get("setup_error") and not r.get("control")]
    served = {
        name: sum(1 for r in usable if name in r["groups"] and "student" in r["first_whole_day"])
        for name in STUDENT_SEGMENTS
    }
    controls["student_walk_sees_bundles"] = {
        "personas_served_by_group": served,
        "served_either_group": sum(served.values()),
        "expected": (
            "> 0 across the two groups: the walk can see the lines, so a 0 is not blindness"
        ),
    }
    ids = controls["gate_bundle_ids"]
    controls["passed"] = controls_passed(
        controls, full_bundle_id=ids["boss"], student_full_bundle_id=ids["student"]
    )
    return controls


def controls_passed(
    controls: dict[str, Any],
    *,
    full_bundle_id: str,
    student_full_bundle_id: str | None = None,
    require_complete_walks: bool = True,
) -> bool:
    """The gate of the numbers: EVERY control must hold; a missing or odd value fails it.

    Positive controls are checked per group (boss and shift each reached by someone, never as a
    sum), the pending walk must leak neither a whole bundle nor a single line, and the flag-on walk
    (the same personas as the flag-off one) must answer 200 to all of them and serve at least one.
    A pending walk only counts when every persona finished it: no ``setup_error`` and a successful
    Daily on every requested day, so zero hits from failed walks cannot pass (#1266).
    ``require_complete_walks=False`` is only for run files stored before that field existed.
    """

    def count(section: str, key: str) -> int:
        value = controls.get(section, {}).get(key)
        return value if isinstance(value, int) and not isinstance(value, bool) else -1

    approved = "forced_approved_synthetic_registry"
    pending = "forced_pending_boss_and_shift"
    walked = count("flag_off", "personas")

    def walks_complete(section: str) -> bool:
        if not require_complete_walks:
            return True
        personas_ = count(section, "personas")
        return (
            personas_ > 0
            and count(section, "days_required") > 0
            and count(section, "complete_walks") == personas_
            and count(section, "incomplete_walks") == 0
        )

    broken = controls.get("broken_card_two_of_three_lines", {})
    students_ok = True
    if student_full_bundle_id is not None:  # runs made before #1123 AC3 have no student controls
        stu_broken = controls.get("broken_card_students_two_of_three_lines", {})
        stu_groups = controls.get("student_groups_by_profile_only", {})
        sees = controls.get("student_walk_sees_bundles", {}).get("served_either_group")
        students_ok = bool(
            isinstance(sees, int)
            and not isinstance(sees, bool)
            and sees > 0
            and count("forced_pending_students", "personas") > 0
            and walks_complete("forced_pending_students")
            and count("forced_pending_students", "whole_bundles_served") == 0
            and count("forced_pending_students", "any_line_days") == 0
            and stu_broken.get("whole") == []
            and stu_broken.get("full_card_whole") == [student_full_bundle_id]
            and stu_groups.get("job_hunt") == ["job_hunt_student", "week_note"]
            and stu_groups.get("part_time") == ["part_time_student", "week_note"]
        )
    return students_ok and bool(
        walked > 0
        and count("flag_off", "served") == 0
        and controls["flag_off"].get("week_statuses") == {"404": walked}
        and count("flag_on_same_personas", "served") > 0
        and controls["flag_on_same_personas"].get("week_statuses") == {"200": walked}
        and count(approved, "boss_personas_with_whole_bundle") > 0
        and count(approved, "shift_personas_with_whole_bundle") > 0
        and count(pending, "personas") > 0
        and walks_complete(pending)
        and count(pending, "whole_bundles_served") == 0
        and count(pending, "any_line_days") == 0
        and broken.get("whole") == []
        and broken.get("full_card_whole") == [full_bundle_id]
        and controls.get("outside_group_not_counted", {}).get("groups") == ["week_note"]
    )


# ------------------------------------------------------------------ main


def git_head() -> str:
    try:
        return subprocess.run(
            ["git", "rev-parse", "HEAD"],  # noqa: S607 - fixed argv, no shell
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def _flag(config: str, name: str) -> str | None:
    value = CONFIGS[config].get(name)
    return value.isoformat() if value else None


def build_report(
    rows: list[dict[str, Any]],
    controls: dict[str, Any],
    *,
    sha: str,
    days: int,
    count: int,
    config: str = "prod_like",
) -> dict[str, Any]:
    summary = summarise(rows, week_flag_on=True, days=days)
    control_rows = [row for row in rows if row.get("control")]
    return {
        "report": "persona_reach",
        "issue": 1120,
        "also_issue": 1123,
        "sha_measured": sha,
        "min_reached": MIN_REACHED,
        "personas_file_sha256": hashlib.sha256(PERSONAS.read_bytes()).hexdigest(),
        "personas_in_set": count,
        "config": config,
        "flags_local_to_this_process": {
            "week_note_enabled": True,
            "daily_variety_from": PRODUCTION_DAILY_VARIETY_FROM.isoformat(),
            "daily_topic_schedule_from": _flag(config, "daily_topic_schedule_from"),
            "daily_date_only_sky_from": _flag(config, "daily_date_only_sky_from"),
        },
        "environment": (
            "in-process FastAPI, local SQLite per worker, synthetic personas, "
            "no network, no provider, no AI judge"
        ),
        "window": {"start": START.isoformat(), "days": days},
        "served_means": {
            "week_note": "GET /v1/week-note 200, state ready, content block present",
            "no_birth_time": (
                "birth date only AND the same week-note test; date-only Daily counted next to it"
            ),
            "shift_worker": (
                "real Daily served all three lines of one reviewed shift bundle in the window"
            ),
            "boss_pressure": (
                "real Daily served all three lines of one reviewed boss bundle in the window"
            ),
            "job_hunt_student": (
                "real Daily served all three lines of one of the four approved student bundles "
                "(#704, .13) to a final_year_job_hunt persona in the window"
            ),
            "part_time_student": (
                "real Daily served all three lines of one of the four approved student bundles "
                "(#704, .13) to a part_time_job persona in the window"
            ),
        },
        "opened_and_finished": {
            "opened": (
                "chua do: persona tooling reads the Daily every day by construction and has no "
                "week-tab opening model; an invented one was rejected on 15.12.2026"
            ),
            "finished": "chua do: persona tooling models keeping an action, not finishing it",
        },
        "groups": summary,
        "outside_group_control_sample": {
            "personas": len(control_rows),
            "any_line_served": sum(1 for row in control_rows if row["any_line_days"] > 0),
            "whole_bundle_served": sum(1 for row in control_rows if row["whole_bundles"]),
            "note": "situation-based serving: these personas are NOT counted in any group",
        },
        "negative_controls": controls,
        "rows": [
            {
                key: row[key]
                for key in (
                    "persona",
                    "segment",
                    "precision",
                    "groups",
                    "week",
                    "daily_no_time",
                    "daily_days_ok",
                    "any_line_days",
                    "first_whole_day",
                    "first_whole_day_exact",
                    "whole_bundles",
                    "control",
                    "setup_error",
                )
                if key in row
            }
            for row in rows
        ],
    }


def render_report(report: dict[str, Any]) -> str:
    """JSON with the summary indented and one persona per line (a diff a person can read)."""

    def one(value: Any) -> str:
        return json.dumps(value, ensure_ascii=False, sort_keys=True)

    parts: list[str] = []
    for key in sorted(report):
        if key == "rows":
            body = ",\n".join(f"  {one(row)}" for row in report[key])
            parts.append(f' "rows": [\n{body}\n ]')
        else:
            text = json.dumps(report[key], ensure_ascii=False, sort_keys=True, indent=1)
            parts.append(f" {one(key)}: " + text.replace("\n", "\n "))
    return "{\n" + ",\n".join(parts) + "\n}\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, help="folder for reach-<config>.json")
    parser.add_argument("--config", choices=sorted(CONFIGS), default="prod_like")
    parser.add_argument("--sha", default=None, help="SHA measured (default: git HEAD)")
    parser.add_argument(
        "--days",
        type=int,
        default=WINDOW_DAYS,
        help=f"Daily days walked per persona, 1..{MAX_DAYS} (a guest session lives 30 days)",
    )
    parser.add_argument("--workers", type=int, default=max(1, min(4, (os.cpu_count() or 2) - 1)))
    parser.add_argument("--only", nargs="*", help="persona ids (debug; not a valid measurement)")
    parser.add_argument("--personas", default=str(PERSONAS))
    parser.add_argument("--no-controls", action="store_true", help="debug: skip the controls")
    args = parser.parse_args()
    if not 1 <= args.days <= MAX_DAYS:
        parser.error(f"--days must be 1..{MAX_DAYS}: day index {MAX_DAYS} answers 401")
    install_seeded_uuids()  # before any app import in this process
    personas = json.loads(Path(args.personas).read_text(encoding="utf-8"))["personas"]
    if args.only:
        personas = [p for p in personas if p["id"] in set(args.only)]
    persona_preflight.require(personas)
    started = time.monotonic()
    flags = CONFIGS[args.config]
    rows = _run(
        plan_items(personas, days=args.days),
        week_note_enabled=True,
        workers=args.workers,
        flags=flags,
    )
    controls = (
        {"passed": True, "skipped": "--no-controls (debug, not a valid measurement)"}
        if args.no_controls
        else finalize_controls(
            controls_report(
                json.loads(Path(args.personas).read_text(encoding="utf-8"))["personas"],
                days=args.days,
                flags=flags,
            ),
            rows,
        )
    )
    sha = (args.sha or git_head())[:12]
    report = build_report(
        rows, controls, sha=sha, days=args.days, count=len(personas), config=args.config
    )
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / f"reach-{args.config}.json").write_text(render_report(report), encoding="utf-8")
    print(
        json.dumps(
            {
                "groups": report["groups"],
                "controls_passed": controls["passed"],
                "seconds": round(time.monotonic() - started, 1),
            },
            ensure_ascii=False,
            indent=1,
        )
    )
    sys.exit(0 if controls["passed"] else 1)


if __name__ == "__main__":
    main()
