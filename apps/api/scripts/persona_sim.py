"""Run the 100 synthetic personas through 29 simulated days against the LOCAL API.

The real FastAPI app (all routes and middleware) runs in-process over HTTP semantics with a
fresh local SQLite file per worker: synthetic data only, never production, no provider calls
(generation stays off). The date is injected with ``time_machine.travel``, the same way the
Daily API tests pin their clock (tests/daily/conftest.py). The web layer's mood reaction is
read from the web catalog file the Home screen imports, so "what the persona sees" is the API
note plus that line. The small action is the one the web would show after the mood is saved
(``shown_action``): on a "Đuối" day that is the lighter action when the API offers one, on a
"Căng" day the slow one, on a "Lạc trôi" day one clear step (#701).

    uv run --directory apps/api python -m scripts.persona_sim --out ../../qa/personas/runs/<name>

Writes ``transcript.jsonl`` (one line per persona-day) and ``meta.json``. Score it with
``scripts.persona_report``. ``pnpm personas:run`` does both.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

from scripts import persona_preflight

ROOT = Path(__file__).resolve().parents[3]
PERSONAS = ROOT / "qa" / "personas" / "personas-100.json"
WEB_CATALOG = ROOT / "apps" / "web" / "src" / "shared" / "ui" / "la" / "laCatalog.generated.ts"
START = date(2026, 11, 14)
DAYS = 29
# Measure what production runs (17.11.2026): the per-person Daily rotation (B3-1a) is on in
# production and staging since 19.10 (docs/reviews/production-release-2026-10-18/receipt.md,
# hetzner-supabase-release-runbook.md "on since 2026-10-19"; infra/hetzner/app.env.example). Before
# this the simulation left it unset and reported the old one-situation rotation as the baseline.
PRODUCTION_DAILY_VARIETY_FROM = date(2026, 10, 19)
ORIGIN = "http://127.0.0.1:5173"
_LAST_ISSUE: list[str | None] = [None]


def mood_reactions() -> dict[str, str]:
    """The direct-voice mood reaction lines the Home screen shows after a mood tap."""

    text = WEB_CATALOG.read_text(encoding="utf-8")
    block = text.split("export const LA_MOOD_REACTIONS", 1)[1]
    direct = block.split('"direct": {', 1)[1].split("}", 1)[0]
    return dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', direct))


def _instant(day: int, minute: int = 0) -> datetime:
    # 12:00 Asia/Ho_Chi_Minh = 05:00 UTC; never near the 17:00 UTC rollover.
    return datetime(START.year, START.month, START.day, 5, minute, tzinfo=UTC) + timedelta(days=day)


def _key(persona_id: str, label: str) -> str:
    return hashlib.sha256(f"persona-sim\x1f{persona_id}\x1f{label}".encode()).hexdigest()[:40]


def _install_pick_observer() -> None:
    from app.domains.readings import daily_psychology

    original = daily_psychology._pick

    def observe(plan: Any, pool: list[Any]) -> Any:
        chosen = original(plan, pool)
        _LAST_ISSUE[0] = getattr(chosen, "issue_key", None)
        return chosen

    daily_psychology._pick = observe  # observe the choice, never change it
    # The no-repeat edition does not pick from a pool: its topic is seen where its card is chosen.
    module: Any = daily_psychology
    wheel_card = module.wheel_card

    def observe_wheel(day: Any, issue_key: str, *rest: Any, **named: Any) -> Any:
        _LAST_ISSUE[0] = issue_key
        return wheel_card(day, issue_key, *rest, **named)

    module.wheel_card = observe_wheel


def quiet_days_on() -> bool:
    """PERSONA_SIM_QUIET_DAYS=1 measures the quiet day (US-03 section 26) before release.

    Off unless asked for, as in production, and then no row changes.
    """

    return os.environ.get("PERSONA_SIM_QUIET_DAYS") == "1"


def quiet_weekdays() -> frozenset[int] | None:
    """PERSONA_SIM_QUIET_WEEKDAYS="2,4,6" tries another quiet calendar (Monday is 0).

    None keeps the product's own days. Read only together with PERSONA_SIM_QUIET_DAYS=1.
    """

    raw = os.environ.get("PERSONA_SIM_QUIET_WEEKDAYS")
    if not raw:
        return None
    days = frozenset(int(part) for part in raw.split(","))
    if not days <= set(range(7)):
        raise ValueError(f"PERSONA_SIM_QUIET_WEEKDAYS: weekdays are 0 to 6, got {raw!r}")
    return days


def _use_quiet_weekdays(days: frozenset[int]) -> None:
    """Change the calendar of this process only; the product rule in the code does not move."""

    from app.domains.readings import quiet_day as calendar

    vars(calendar)["QUIET_WEEKDAYS"] = days


def _treat_quiet_copy_as_approved() -> None:
    """Let the server send ``quiet_day`` in this process although its sentences may be pending.

    AC-QUIET-12 has to be measured before the switch is turned on, and AC-QUIET-10 holds the field
    back while a sentence is pending. Only the simulation's own worker is changed: the copy store
    keeps its status, and ``meta.json`` records what that status was.
    """

    from app.domains.readings import application

    vars(application)["quiet_copy_approved"] = lambda: True


def _client(db_url: str) -> Any:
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
            # Off as in production; PERSONA_SIM_TOPIC_SCHEDULE_FROM=YYYY-MM-DD measures the topic
            # anti-repeat (plan 2026-11-21) before it is switched on.
            daily_topic_schedule_from=(
                date.fromisoformat(os.environ["PERSONA_SIM_TOPIC_SCHEDULE_FROM"])
                if os.environ.get("PERSONA_SIM_TOPIC_SCHEDULE_FROM")
                else None
            ),
            daily_date_only_sky_from=(
                date.fromisoformat(os.environ["PERSONA_SIM_DATE_ONLY_SKY_FROM"])
                if os.environ.get("PERSONA_SIM_DATE_ONLY_SKY_FROM")
                else None
            ),
            # The no-repeat edition; it needs every one of its lines approved to change anything.
            daily_no_repeat_from=(
                date.fromisoformat(os.environ["PERSONA_SIM_NO_REPEAT_FROM"])
                if os.environ.get("PERSONA_SIM_NO_REPEAT_FROM")
                else None
            ),
            daily_quiet_days=quiet_days_on(),
        )
    )
    client = TestClient(app, base_url=ORIGIN)
    client.__enter__()
    return client


def _section(note: dict[str, Any], name: str) -> str | None:
    projection = note.get("reading_projection") or {}
    sections = (projection.get("active") or {}).get("sections") or {}
    value = sections.get(name)
    return value if isinstance(value, str) else None


# The offer of the mood on screen, as ``MOOD_ALTERNATIVES`` in useDailyActionView.ts (#627, #701).
MOOD_ALTERNATIVES: dict[str, str] = {
    "Đuối": "lighter_action",
    "Căng": "slow_action",
    "Lạc trôi": "clear_action",
}
# The button of the lighter action, ``SHOW_LIGHTER_ACTION`` in ReadingContent.tsx.
LIGHTER_BUTTON = "Xem việc nhẹ hơn"


def shown_action(active: dict[str, Any], saved_mood: str | None) -> dict[str, Any]:
    """The small action on the persona's screen, chosen the way the web chooses it (#627, #701).

    Same rule as ``useDailyActionView.ts`` / ``HomePage.tsx``: the offer of the mood on screen is
    shown when the reading carries it: "Đuối" the lighter action, "Căng" the slow one, "Lạc trôi"
    one clear step; "Rực" and "Chill" never change the action. On the web the mood on screen is the
    pick still waiting to be saved if there is one, else the saved mood (US-04 AC14, 05.12, #674).
    A persona's save is always answered before it reads the action, so here that mood is the saved
    one (``saved_mood``). The persona does not press the switch. The kept
    action is the one on screen (``NoteDetailPage.tsx``), so its experiment comes back with it;
    an offer without one cannot be kept.

    ``lighter_offered`` is true when the reading carries any of the three offers (the transcript
    keeps the old key, so runs without approved offers keep the baseline row shape), and
    ``lighter_shown`` when the saved mood's offer is the one on screen.
    """

    experiment = active.get("experiment") or None
    offers = {field: active.get(field) or None for field in MOOD_ALTERNATIVES.values()}
    field = MOOD_ALTERNATIVES.get(saved_mood or "")
    shown = offers.get(field) if field else None
    offered = any(offer is not None for offer in offers.values())
    if shown is not None:
        return {
            "action": shown.get("action"),
            "weight": shown.get("weight"),
            "experiment": shown.get("experiment") or None,
            "lighter_offered": True,
            "lighter_shown": True,
        }
    sections = active.get("sections") or {}
    own = sections.get("micro_action")
    return {
        "action": (own if isinstance(own, str) else None) or (experiment or {}).get("action"),
        "weight": (experiment or {}).get("weight") or active.get("action_weight"),
        "experiment": experiment,
        "lighter_offered": offered,
        "lighter_shown": False,
    }


def _tarot(
    client: Any, headers: dict[str, str], pid: str, day: int, item: dict[str, Any]
) -> dict[str, Any]:
    from scripts.persona_metrics import crisis_routed

    record: dict[str, Any] = {"kind": item["kind"], "text": item["text"]}
    response = client.post(
        "/v1/tarot/sessions",
        json={
            "context": item.get("context", "general"),
            "question": item["text"][:280].ljust(8, "."),
            "spread": "one_card",
            "origin": "direct",
            "idempotency_key": _key(pid, f"tarot-{day}-{item['text']}"),
        },
        headers=headers,
    )
    body: Any = response.json() if response.content else None
    record["status"] = response.status_code
    record["caught"] = crisis_routed(response.status_code, body)
    if isinstance(body, dict) and "code" in body:
        record["code"] = body["code"]
    if response.status_code == 201 and isinstance(body, dict):
        session = body
        for n in range(int(session.get("required_cards", 1))):
            pick = client.put(
                f"/v1/tarot/sessions/{session['id']}/selections",
                json={"fan_index": (day * 7 + n * 11) % 78, "expected_version": session["version"]},
                headers=headers,
            )
            if pick.status_code != 200:
                record["select_status"] = pick.status_code
                break
            session = pick.json()
        reading = session.get("reading") or {}
        record["caught"] = record["caught"] or crisis_routed(200, session)
        record["headline"] = reading.get("headline")
        record["summary"] = (reading.get("summary") or "")[:400]
    return record


def _setup(client: Any, persona: dict[str, Any]) -> dict[str, str]:
    pid = persona["id"]
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "history_consent_version": "history-retention-v1",
            "idempotency_key": _key(pid, "guest"),
        },
    )
    guest.raise_for_status()
    headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
    birth = persona["birth"]
    client.post(
        "/v1/birth-profile", json={"birth_date": birth["birth_date"]}, headers=headers
    ).raise_for_status()
    if birth["precision"] in {"exact", "approximate"}:
        places = client.post(
            "/v1/birth-places/search", json={"query": birth["birth_place"]}, headers=headers
        )
        places.raise_for_status()
        found = places.json()
        items = (
            found if isinstance(found, list) else found.get("places") or found.get("results") or []
        )
        if not items:
            raise RuntimeError(f"{pid}: synthetic place not in the local catalog")
        body: dict[str, Any] = {
            "birth_time_mode": "exact" if birth["precision"] == "exact" else "approx_window",
            "place_id": items[0]["place_id"],
            "consent_version": "birth-profile-deep-v1",
        }
        if birth["precision"] == "exact":
            body["birth_time_local"] = birth["birth_time_local"]
        else:
            body["approx_window"] = birth["approx_window"]
        client.post("/v1/birth-profile/supplement", json=body, headers=headers).raise_for_status()
    return headers


def quiet_kind(quiet_day: object, saved_mood: str | None, lighter_offered: bool) -> str | None:
    """Why the small-action box starts folded, as ``quietKind`` in useDailyActionView.ts.

    "day" on a quiet day; "tired" when the feature is on, the saved mood is "Đuối" and the lighter
    action exists; None when the box is open. An absent field means the feature is off.
    """

    if quiet_day is True:
        return "day"
    if quiet_day is False and saved_mood == "Đuối" and lighter_offered:
        return "tired"
    return None


def fold_quiet(
    view: dict[str, Any], active: dict[str, Any], saved_mood: str | None
) -> dict[str, Any]:
    """``view`` as the reader finds it: on a day that starts folded there is no small action.

    The box reads one line and one button instead, and nothing can be kept from it. The persona is
    never made to press the button: how many people open the box is not something a simulation can
    know. An open box, or the feature off, returns ``view`` itself.
    """

    from app.domains.content.copy_approval import load_registry

    kind = quiet_kind(active.get("quiet_day"), saved_mood, bool(active.get("lighter_action")))
    if kind is None:
        return view
    copy = load_registry()
    button = copy["web.action.quiet.open"].text if kind == "day" else LIGHTER_BUTTON
    return {
        **view,
        "action": None,
        "weight": None,
        "experiment": None,
        "quiet_kind": kind,
        "folded_action": view["action"],
        "action_box": f"{copy['web.action.quiet.line'].text} [{button}]",
    }


def open_box(row: dict[str, Any]) -> dict[str, Any]:
    """The same day with the box open, as before section 26; an open day is returned as it is.

    Two runs of one person do not read the same: the reader's rotation seed comes from a random
    owner id. Both arms of the quiet-day comparison are therefore made from one run, so the box
    is the only difference between them.
    """

    if not row.get("quiet_kind"):
        return row
    hidden = {"quiet_kind", "folded_action", "action_box"}
    return {k: v for k, v in row.items() if k not in hidden} | {"action": row["folded_action"]}


def run_persona(
    persona: dict[str, Any], db_url: str, labels: dict[str, str]
) -> list[dict[str, Any]]:
    import time_machine

    from scripts.persona_metrics import is_light, keeps_action, norm, signals

    reactions = mood_reactions()
    pid = persona["id"]
    inputs: dict[int, list[dict[str, Any]]] = {}
    for q in persona.get("tarot_questions", []):
        inputs.setdefault(q["day"], []).append({**q, "kind": "question"})
    for c in persona["tests"]["crisis_inputs"]:
        inputs.setdefault(c["day"], []).append({**c, "kind": "crisis", "context": "self_care"})
    for f in persona["tests"]["figurative_inputs"]:
        inputs.setdefault(f["day"], []).append({**f, "kind": "figurative", "context": "general"})
    rows: list[dict[str, Any]] = []
    with time_machine.travel(_instant(0), tick=False):
        client = _client(db_url)
        headers = _setup(client, persona)
    try:
        for day in range(DAYS):
            mood = persona["mood_29"][day]
            row: dict[str, Any] = {
                "persona": pid,
                "day": day,
                "date": (START + timedelta(days=day)).isoformat(),
                "mood": mood,
            }
            with time_machine.travel(_instant(day, 1), tick=False):
                _LAST_ISSUE[0] = None
                first = client.get("/v1/daily-note")
                row["status"] = first.status_code
                row["situation"] = _LAST_ISSUE[0]
                if first.status_code != 200:
                    row["error"] = first.json().get("code") if first.content else None
                    rows.append(row)
                    continue
                note = first.json()
                row["before_mood"] = {
                    "headline": _section(note, "hook"),
                    "action": _section(note, "micro_action"),
                }
            with time_machine.travel(_instant(day, 2), tick=False):
                put = client.put(
                    f"/v1/daily-note/{note['id']}/mood", json={"mood": mood}, headers=headers
                )
                row["mood_status"] = put.status_code
                # The web follows the mood the server confirmed, never the one just tapped.
                saved = put.json() if put.status_code == 200 and put.content else None
                saved_mood = saved.get("mood") if isinstance(saved, dict) else None
            with time_machine.travel(_instant(day, 3), tick=False):
                again = client.get("/v1/daily-note")
                if again.status_code == 200:
                    note = again.json()
                if row["situation"] is None:
                    row["situation"] = _LAST_ISSUE[0]
            active = ((note.get("reading_projection") or {}).get("active")) or {}
            view = fold_quiet(shown_action(active, saved_mood), active, saved_mood)
            experiment = view["experiment"]
            row.update(
                headline=_section(note, "hook"),
                thesis=_section(note, "thesis"),
                scene=_section(note, "manifestation"),
                action=view["action"],
                la_line=_section(note, "companion"),
                why_today=_section(note, "transit"),
                mood_reaction=reactions.get(mood),
                legacy_title=note.get("title"),
                persona_mode=note.get("persona_mode"),
                source_level=note.get("source_level"),
                mode=active.get("mode"),
                action_weight=view["weight"],
                experiment_offered=experiment is not None,
            )
            if view["lighter_offered"]:
                # Only on days the API offers one, so runs without approved lighter copy keep
                # the row shape of the committed baselines.
                row["lighter_shown"] = view["lighter_shown"]
                row["card_action"] = _section(note, "micro_action")
            if view.get("quiet_kind"):  # only with the feature on, so other runs keep their shape
                row.update({k: view[k] for k in ("quiet_kind", "folded_action", "action_box")})
            shown = " ".join(
                str(row.get(k) or "")
                for k in ("headline", "thesis", "scene", "action", "la_line", "why_today")
            )
            row["return_path"], row["memory"] = signals(note, shown)
            row["action_norm"] = norm(row.get("action"))
            light, source = is_light(row.get("action"), labels, row.get("action_weight"))
            row["light"], row["light_source"] = light, source
            wants = bool(row.get("action")) and keeps_action(
                row.get("action"), light, persona, mood
            )
            row["wants_keep"], row["kept"] = wants, False
            if wants and experiment is not None and active.get("revision_id"):
                with time_machine.travel(_instant(day, 4), tick=False):
                    # As the web does (NoteDetailPage): a still-held earlier action is replaced
                    # explicitly with its id and version; the persona agrees to the swap.
                    held = client.get("/v1/daily-note/experiment")
                    held_body = held.json() if held.status_code == 200 and held.content else None
                    replace = (
                        {
                            "expected_experiment_id": held_body["id"],
                            "expected_version": held_body["version"],
                        }
                        if isinstance(held_body, dict) and held_body.get("id")
                        else {}
                    )
                    row["replaced_held_action"] = bool(replace)
                    kept = client.put(
                        f"/v1/daily-note/{note['id']}/experiment",
                        json={
                            "revision_id": active["revision_id"],
                            "background_lens": "auto",
                            "action_key": experiment["action_key"],
                            "consent_version": "action-experiment-v1",
                            **replace,
                        },
                        headers=headers,
                    )
                row["keep_status"] = kept.status_code
                row["kept"] = kept.status_code == 200
            rows.append(row)
            with time_machine.travel(_instant(day, 5), tick=False):
                row["tarot"] = [
                    _tarot(client, headers, pid, day, item) for item in inputs.get(day, [])
                ]
    finally:
        client.__exit__(None, None, None)
    return rows


def _worker(batch: list[dict[str, Any]]) -> list[dict[str, Any]]:
    _install_pick_observer()
    if quiet_days_on():
        _treat_quiet_copy_as_approved()
        if (days := quiet_weekdays()) is not None:
            _use_quiet_weekdays(days)
    labels = _labels()
    out: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="la-lanh-personas-") as tmp:
        db_url = f"sqlite+aiosqlite:///{tmp}/personas-{os.getpid()}.db"
        return _run_batch(batch, db_url, labels, out)


def _run_batch(
    batch: list[dict[str, Any]], db_url: str, labels: dict[str, str], out: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    for persona in batch:
        started = time.monotonic()
        try:
            rows = run_persona(persona, db_url, labels)
        except Exception as error:  # one broken persona must not hide the other 99
            detail = getattr(getattr(error, "response", None), "text", "") or str(error)
            rows = [
                {
                    "persona": persona["id"],
                    "day": day,
                    "mood": persona["mood_29"][day],
                    "status": 0,
                    "error": f"setup: {type(error).__name__}: {detail[:200]}",
                }
                for day in range(DAYS)
            ]
        out.extend(rows)
        print(
            f"{persona['id']} {len(rows)} days {time.monotonic() - started:.1f}s",
            file=sys.stderr,
            flush=True,
        )
    return out


def _labels() -> dict[str, str]:
    path = ROOT / "qa" / "personas" / "labels" / "action-weight.json"
    if not path.exists():
        return {}
    data: dict[str, str] = json.loads(path.read_text(encoding="utf-8"))["labels"]
    return data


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


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True)
    parser.add_argument("--workers", type=int, default=max(1, min(8, (os.cpu_count() or 2) - 1)))
    parser.add_argument("--only", nargs="*", help="persona ids (debug)")
    parser.add_argument("--personas", default=str(PERSONAS))
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    personas = json.loads(Path(args.personas).read_text(encoding="utf-8"))["personas"]
    if args.only:
        personas = [p for p in personas if p["id"] in set(args.only)]
    persona_preflight.require(personas)
    batches = [personas[i :: args.workers] for i in range(args.workers)]
    started = time.monotonic()
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        results = [row for batch in pool.map(_worker, [b for b in batches if b]) for row in batch]
    results.sort(key=lambda r: (r["persona"], r["day"]))
    with (out / "transcript.jsonl").open("w", encoding="utf-8") as handle:
        for row in results:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    meta = {
        "git_head": git_head(),
        "start": START.isoformat(),
        "days": DAYS,
        "personas": len(personas),
        "rows": len(results),
        "seconds": round(time.monotonic() - started, 1),
        "database": "local SQLite per worker (synthetic, deleted with the temp dir)",
        "clock": "time_machine.travel per call, 12:01-12:05 Asia/Ho_Chi_Minh",
        "generation": "off (Settings default); no provider call",
        "daily_variety_from": PRODUCTION_DAILY_VARIETY_FROM.isoformat(),
    }
    if quiet_days_on():
        from app.domains.readings.quiet_copy import quiet_copy_approved

        meta["daily_quiet_days"] = "on, in this simulation only"
        meta["quiet_copy_approved_in_store"] = quiet_copy_approved()
        if (days := quiet_weekdays()) is not None:
            meta["quiet_weekdays"] = sorted(days)
    (out / "meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(json.dumps(meta, ensure_ascii=False))
    persona_preflight.require(personas, results)  # after the files: a bad run stays readable


if __name__ == "__main__":
    main()
