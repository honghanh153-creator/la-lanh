"""persona_reach: the 'served' count of #1120 AC4 on real callers, with its negative controls.

The pure rules (who is in a group, what counts as a whole bundle, what counts as served) run
without the app. Two tests go through the real FastAPI app with a local SQLite file: the week-note
flag (off serves nobody, on serves a ready note) and the real Daily with a registry forced to
pending (a pending bundle reaches nobody) or approved (the same walk can see the lines).
Synthetic personas only.
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

import pytest

from app.domains.birth import service as birth_service
from app.domains.content import copy_approval
from scripts import persona_reach as pr
from tests.content.copy_state import registry_with_approved, registry_with_pending

PERSONAS: list[dict[str, Any]] = json.loads(pr.PERSONAS.read_text(encoding="utf-8"))["personas"]
BOSS = [p for p in PERSONAS if p["segment"] == "difficult_boss"]
SHIFT = [p for p in PERSONAS if p["segment"] in {"shift_work", "shift_work_young"}]
BUNDLES = {name: pr.load_bundles(path) for name, path in pr.DRAFTS.items()}


def test_groups_follow_the_profile_only() -> None:
    assert len(PERSONAS) == 1000
    assert sum("no_birth_time" in pr.groups_of(p) for p in PERSONAS) == 300
    assert sum("shift_worker" in pr.groups_of(p) for p in PERSONAS) == 96
    assert sum("boss_pressure" in pr.groups_of(p) for p in PERSONAS) == 51
    assert all("week_note" in pr.groups_of(p) for p in PERSONAS)
    outsider = {"segment": "dorm_boarding", "birth": {"precision": "exact"}}
    assert pr.groups_of(outsider) == {"week_note"}


def test_whole_bundle_needs_all_three_lines() -> None:
    one = BUNDLES["boss_pressure"][0]
    card = {"sections": {"hook": one["headline"], "manifestation": f"Lead. {one['scene']}"}}
    any_lines, whole = pr.bundle_hits(card, BUNDLES["boss_pressure"])
    assert any_lines == [one["id"]] and whole == []
    card["sections"]["micro_action"] = one["action"]
    assert pr.bundle_hits(card, BUNDLES["boss_pressure"])[1] == [one["id"]]
    # Lines of a boss bundle are not a shift bundle.
    assert pr.bundle_hits(card, BUNDLES["shift_worker"]) == ([], [])


def test_served_needs_ready_state_and_content() -> None:
    ready = {"state": "ready", "precision": "approx", "content": {"headline": "x"}, "factors": [1]}
    assert pr.week_view(200, ready)["served"] is True
    assert pr.week_view(200, {**ready, "state": "insufficient", "content": None})["served"] is False
    assert pr.week_view(404, {"code": "WEEK_NOTE_NOT_AVAILABLE"})["served"] is False
    assert pr.week_view(0, None)["served"] is False
    house = {"source_level": "date_only_sun", "x": [{"kind": "house_placement"}]}
    assert pr.daily_no_time_view(200, house)["served"] is False
    assert pr.daily_no_time_view(200, {"source_level": "date_only_sun"})["served"] is True


def _row(**over: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "groups": ["week_note", "boss_pressure"],
        "week": {"served": False, "state": "insufficient", "status": 200},
        "daily_no_time": {"served": False},
        "daily_days_ok": 29,
        "any_line_days": 0,
        "first_whole_day": {},
        "whole_bundles": [],
    }
    return {**base, **over}


def test_summary_counts_only_group_members_and_flags_below_thirty() -> None:
    hit = _row(first_whole_day={"boss_pressure": 20}, whole_bundles=["boss_pressure:b1"])
    other_group = _row(first_whole_day={"shift_worker": 3}, whole_bundles=["shift_worker:s1"])
    control = _row(control=True, groups=["week_note"], first_whole_day={"boss_pressure": 1})
    failed = _row(setup_error="boom", first_whole_day={"boss_pressure": 1})
    summary = pr.summarise([hit, other_group, control, failed], week_flag_on=True)["boss_pressure"]
    assert summary["eligible"] == 3  # the control is not a boss persona; the failed one is
    assert summary["setup_failed"] == 1
    assert summary["served"] == 1  # only the member who really got a boss bundle
    assert summary["verdict"].startswith("thiếu bằng chứng")
    assert pr.verdict(30).startswith("đủ mẫu") and pr.verdict(29).startswith("thiếu")


_RUNS = [0]


def _walk(person: dict[str, Any], tmp: Path, *, flag: bool, days: int) -> dict[str, Any]:
    _RUNS[0] += 1  # a fresh database per walk, as the controls do
    return pr.run_persona(
        person,
        f"sqlite+aiosqlite:///{tmp / f'reach-{_RUNS[0]}.db'}",
        week_note_enabled=flag,
        daily_days=days,
        bundles=BUNDLES,
    )


def test_week_flag_off_serves_nobody_and_on_serves_a_real_note(tmp_path: Path) -> None:
    approx = next(p for p in PERSONAS if p["birth"]["precision"] == "approximate")
    off = _walk(approx, tmp_path, flag=False, days=0)
    assert off["week"]["status"] == 404 and off["week"]["served"] is False
    on = _walk(approx, tmp_path, flag=True, days=0)
    assert on["week"]["status"] == 200 and on["week"]["state"] in {"ready", "insufficient"}
    assert on["week"]["served"] is (on["week"]["state"] == "ready")


def test_pending_boss_and_shift_lines_reach_nobody_through_the_real_daily(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ids = [
        bundle[part]["id"]
        for path in pr.DRAFTS.values()
        for bundle in json.loads(path.read_text(encoding="utf-8"))["bundles"]
        for part in pr.BUNDLE_PARTS
    ]
    pending = registry_with_pending(ids)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: pending)
    row = _walk(BOSS[0], tmp_path, flag=False, days=pr.WINDOW_DAYS)
    assert row["daily_days_ok"] == pr.WINDOW_DAYS
    assert row["whole_bundles"] == [] and row["any_line_days"] == 0


def test_approved_bundles_are_seen_by_the_same_walk_and_replay_identically(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Positive control on a synthetic registry with the boss bundles approved: some boss persona
    is served a whole one inside the window, so a 0 elsewhere is not a walk that cannot see
    lines. Two walks of that persona give the same row (deterministic)."""

    ids = [
        bundle[part]["id"]
        for bundle in json.loads(pr.DRAFTS["boss_pressure"].read_text(encoding="utf-8"))["bundles"]
        for part in pr.BUNDLE_PARTS
    ]
    approved = registry_with_approved(ids)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: approved)
    # The rotation is keyed by the random profile id; seed it per persona (``seed_ids``), as a
    # script run does for every id, so this test gives the same answer every time.
    monkeypatch.setattr(
        birth_service, "uuid4", lambda: uuid.UUID(int=pr._ID_RNG.getrandbits(128), version=4)
    )

    hit = None
    for person in BOSS[:20]:
        row = _walk(person, tmp_path, flag=False, days=pr.WINDOW_DAYS)
        if any(item.startswith("boss_pressure:") for item in row["whole_bundles"]):
            hit = (person, row)
            break
    assert hit is not None, "no boss persona was served a whole boss bundle in 29 days"
    person, first = hit
    assert _walk(person, tmp_path, flag=False, days=pr.WINDOW_DAYS) == first


def test_report_renders_one_persona_per_line_and_round_trips() -> None:
    report = {"a": {"x": 1}, "rows": [{"persona": "P1", "n": 1}, {"persona": "P2", "n": 2}]}
    text = pr.render_report(report)
    assert json.loads(text) == report
    assert sum(1 for line in text.splitlines() if '"persona"' in line) == 2
