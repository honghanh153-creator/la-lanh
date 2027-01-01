"""#701 AC1: which small action each saved mood shows, through the real API (US-04 section 4).

One synthetic persona (qa/personas/personas-100.json); local SQLite; no provider call. The choice
is made by ``persona_sim.shown_action``, which the sibling test file holds equal to the web table.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
import time_machine

from app.domains.content import copy_approval
from app.domains.content.copy_approval import copy_digest, parse_registry
from scripts import persona_sim
from scripts.persona_sim import shown_action

# Saved mood -> (offer the screen shows, its weight). None is the card's own action.
MOOD_TABLE: dict[str, tuple[str, str] | None] = {
    "Đuối": ("lighter_action", "light"),
    "Căng": ("slow_action", "slow"),
    "Lạc trôi": ("clear_action", "clear"),
    "Rực": None,
    "Chill": None,
}


def _approve_every_mood_sentence(monkeypatch: pytest.MonkeyPatch) -> None:
    """The checked-in registry with every ``lighter.*`` sentence approved (in memory only)."""

    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        if entry["id"].startswith("lighter."):
            entry.update(
                status="approved",
                approver="codex",
                date="2026-11-17",
                digest=copy_digest(entry["text"]),
            )
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def test_the_saved_mood_picks_the_kind_of_small_action(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _approve_every_mood_sentence(monkeypatch)
    personas = json.loads(persona_sim.PERSONAS.read_text(encoding="utf-8"))["personas"]
    persona: dict[str, Any] = next(p for p in personas if p["birth"]["precision"] == "exact")

    with time_machine.travel(persona_sim._instant(0), tick=False):
        client = persona_sim._client(f"sqlite+aiosqlite:///{tmp_path}/mood-table.db")
        headers = persona_sim._setup(client, persona)
    try:

        def read() -> tuple[dict[str, Any], dict[str, Any]]:
            response = client.get("/v1/daily-note")
            assert response.status_code == 200
            note = response.json()
            return note, note["reading_projection"]["active"]

        def save(mood: str, minute: int) -> str:
            with time_machine.travel(persona_sim._instant(0, minute), tick=False):
                response = client.put(
                    f"/v1/daily-note/{note['id']}/mood", json={"mood": mood}, headers=headers
                )
            assert response.status_code == 200
            return str(response.json()["id"])

        def saved_mood() -> str | None:
            response = client.get(f"/v1/daily-note/{note['id']}/mood")
            assert response.status_code == 200
            body = response.json()
            return str(body["mood"]) if body else None

        with time_machine.travel(persona_sim._instant(0, 1), tick=False):
            note, before = read()
            # No saved mood: the card's own action, although all three offers are there.
            assert saved_mood() is None
        own = (before["sections"]["micro_action"], before["experiment"])
        offers = {field: before[field] for field, _ in filter(None, MOOD_TABLE.values())}
        assert all(offer and offer["experiment"] for offer in offers.values())
        assert len({offer["action"] for offer in offers.values()} | {own[0]}) == 4
        unsaved = shown_action(before, None)
        assert (unsaved["action"], unsaved["lighter_shown"]) == (own[0], False)

        record_ids = set()
        for minute, (mood, expected) in enumerate(MOOD_TABLE.items(), start=2):
            record_ids.add(save(mood, minute))
            with time_machine.travel(persona_sim._instant(0, minute), tick=False):
                current = saved_mood()
                _, active = read()
            assert current == mood
            # The server does not choose by mood: the same note and the same offers come back, so
            # the card's own action is still there for "Xem việc ban đầu" (US-04 AC14).
            assert (active["sections"]["micro_action"], active["experiment"]) == own
            assert {field: active[field] for field in offers} == offers
            view = shown_action(active, current)
            if expected is None:
                assert (view["action"], view["experiment"]) == own, mood
                assert view["lighter_shown"] is False
            else:
                field, weight = expected
                assert view["action"] == offers[field]["action"], mood
                assert view["experiment"] == offers[field]["experiment"], mood
                assert (view["weight"], view["lighter_shown"]) == (weight, True)

        # Newest answer wins: one record for the day, holding the last pick (AC-GWT-03).
        record_ids.add(save("Căng", 10))
        record_ids.add(save("Lạc trôi", 11))
        with time_machine.travel(persona_sim._instant(0, 12), tick=False):
            current = saved_mood()
            _, active = read()
        assert len(record_ids) == 1
        assert current == "Lạc trôi"
        assert shown_action(active, current)["action"] == offers["clear_action"]["action"]
    finally:
        client.__exit__(None, None, None)
