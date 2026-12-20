"""A scene or explanation that says the reader is tired never lands on a "Rực" or "Chill" day.

The card is chosen before the mood, so a code scene such as "… dù đang khá mệt" or an explanation
such as "Khó chọn lúc mệt …" reaches readers who just said they feel light. In the 29-day run of 20
synthetic readers (20.12.2026) 29 scenes and 34 explanations on a "Rực" or "Chill" day said so
(US-04: the Daily must not contradict the mood the reader picks). Headlines already have a rewrite
mechanism (#777); scenes (``SCENE_REWRITES``) and the explanation (``takeaway.daily.<issue>.01``)
follow it: the rewrite is a pending registry sentence that replaces the code sentence once a Codex
copy batch approves it, and the code sentence stays until then.

A student bundle (headline, scene and action approved and served together, owner decision of
10.11.2026) is out of reach of a rewrite: six of them say "mệt" in the headline or scene and stay
as approved (#704 content, 97-day calendar). They are listed below and reported as an open item.

The scene pool is built when the Daily module is imported, so the end-to-end check runs in a fresh
process over a registry file, once as checked in and once with the rewrites approved.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import copy_digest, load_registry
from app.domains.readings import daily_psychology
from app.domains.readings.daily_psychology import _DAILY_VARIATIONS, DAILY_ISSUES
from app.domains.readings.headline_rewrites import (
    SCENE_REWRITE_PREFIX,
    SCENE_REWRITES,
    asserts_tiredness,
    scene_rewrite_id,
    served_scene,
)
from app.domains.readings.takeaway_variants import TAKEAWAY_PREFIX, served_takeaway, takeaway_id
from tests.content.test_daily_variants import _check_scene

API = Path(__file__).resolve().parents[2]
REGISTRY = load_registry()
LIGHT_MOODS = ("Chill", "Rực")
PERSONAS = 20

_ISSUES = {issue.key: issue for issue in DAILY_ISSUES}
_TIRED_TAKEAWAYS = {i.key: i.takeaway for i in DAILY_ISSUES if asserts_tiredness(i.takeaway)}


def _served_or_written_scenes() -> set[str]:
    written = {scene for _, scenes, _ in _DAILY_VARIATIONS.values() for scene in scenes}
    return written | {scene for issue in DAILY_ISSUES for scene in issue.scenes}


def test_every_code_scene_that_says_tired_has_a_rewrite_in_the_registry() -> None:
    tired = {scene for scene in _served_or_written_scenes() if asserts_tiredness(scene)}
    # A new scene that says "mệt" must get a rewrite here, not slip in unnoticed (R17).
    assert tired <= set(SCENE_REWRITES), sorted(tired - set(SCENE_REWRITES))
    for issue, number in SCENE_REWRITES.values():
        assert issue in _ISSUES
        entry_id = scene_rewrite_id(issue, number)
        assert entry_id in REGISTRY, entry_id
        assert REGISTRY[entry_id].category == "reading"


def test_every_code_takeaway_that_says_tired_has_a_rewrite_in_the_registry() -> None:
    assert set(_TIRED_TAKEAWAYS) == {"decision-fatigue", "name-the-need"}
    for key in _TIRED_TAKEAWAYS:
        assert takeaway_id(key, 1) in REGISTRY


def test_no_rewrite_entry_is_stray() -> None:
    wanted = {scene_rewrite_id(*found) for found in SCENE_REWRITES.values()}
    assert {i for i in REGISTRY if i.startswith(SCENE_REWRITE_PREFIX)} == wanted
    assert len(wanted) == len(SCENE_REWRITES)
    number_one = {i for i in REGISTRY if i.startswith(TAKEAWAY_PREFIX) and i.endswith(".01")}
    assert number_one == {takeaway_id(key, 1) for key in _TIRED_TAKEAWAYS}


@pytest.mark.parametrize("scene", sorted(SCENE_REWRITES))
def test_a_scene_rewrite_is_plain_names_the_habit_and_passes_the_scene_gates(scene: str) -> None:
    issue, number = SCENE_REWRITES[scene]
    entry_id = scene_rewrite_id(issue, number)
    text = REGISTRY[entry_id].text
    assert not asserts_tiredness(text)
    assert text != scene
    _check_scene(entry_id, text)
    # The scene keeps one of its issue's anchors, so the card's meaning gate still accepts it.
    assert any(a.casefold() in text.casefold() for a in _ISSUES[issue].scene_anchors), text
    # A rewrite never repeats a sentence of its own issue (the pool is meant to be varied).
    siblings = [s for s in _ISSUES[issue].scenes if s != scene]
    assert text not in siblings
    others = [
        REGISTRY[scene_rewrite_id(*found)].text
        for old, found in SCENE_REWRITES.items()
        if old != scene
    ]
    assert text not in others
    # Hedged like every scene ("bạn có thể"); nothing about what will happen to the reader.
    assert "bạn có thể" in text
    assert not any(word in text.casefold() for word in ("sẽ", "chắc chắn", "nhất định"))


@pytest.mark.parametrize("key", sorted(_TIRED_TAKEAWAYS))
def test_a_takeaway_rewrite_is_short_plain_and_not_tired(key: str) -> None:
    text = REGISTRY[takeaway_id(key, 1)].text
    assert not asserts_tiredness(text)
    assert text != _ISSUES[key].takeaway
    assert len(text) <= 100
    assert not any(word in text.casefold() for word in ("sẽ", "chắc chắn", "nhất định"))


def test_while_a_rewrite_is_pending_the_code_sentence_is_served() -> None:
    for scene in SCENE_REWRITES:
        assert served_scene(scene) == scene
    for key, code in _TIRED_TAKEAWAYS.items():
        assert all(served_takeaway("seed", key, code, step) == code for step in range(8))


def test_an_approved_scene_rewrite_replaces_its_code_scene(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    scene = sorted(SCENE_REWRITES)[0]
    entry_id = scene_rewrite_id(*SCENE_REWRITES[scene])
    text = REGISTRY[entry_id].text
    approved = {entry_id: text}
    monkeypatch.setattr(
        "app.domains.readings.headline_rewrites.approved_copy", lambda i: approved.get(i)
    )
    assert served_scene(scene) == text
    # A rewrite that says tired itself, or repeats the scene, is refused: fail closed.
    approved[entry_id] = scene
    assert served_scene(scene) == scene
    approved[entry_id] = "Khi bạn đã mệt, bạn có thể nhận lời ngay."
    assert served_scene(scene) == scene


def test_an_approved_takeaway_rewrite_takes_its_turn_without_moving_the_others(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    key, code = "decision-fatigue", _TIRED_TAKEAWAYS["decision-fatigue"]
    rewrite_id = takeaway_id(key, 1)
    approved = {rewrite_id: REGISTRY[rewrite_id].text}
    monkeypatch.setattr(
        "app.domains.readings.takeaway_variants.approved_copy", lambda i: approved.get(i)
    )
    # Only number 01 is approved: the code sentence is never served, a pending number gives its
    # turn to the rewrite.
    served = {served_takeaway(f"seed-{n}", key, code, step) for n in range(12) for step in range(4)}
    assert served == {REGISTRY[rewrite_id].text}
    # With all four numbers approved the tired code sentence is never served.
    approved.update({takeaway_id(key, n): REGISTRY[takeaway_id(key, n)].text for n in (2, 3, 4)})
    served = {served_takeaway(f"seed-{n}", key, code, step) for n in range(12) for step in range(4)}
    assert code not in served
    assert len(served) == 4


def test_the_pool_keeps_the_scenes_it_needs() -> None:
    # Rewriting replaces; it never thins the pool below what a Daily issue needs.
    assert all(len(issue.scenes) >= 8 for issue in daily_psychology.DAILY_ISSUES)


# --- through the API: 29 days of 20 synthetic readers ---------------------------------------

_PROBE = """
import json, sys, tempfile
from pathlib import Path
from app.domains.content import copy_approval
copy_approval.REGISTRY_PATH = Path(sys.argv[1])
from scripts import persona_sim

everyone = json.loads(persona_sim.PERSONAS.read_text(encoding="utf-8"))["personas"]
people = everyone[::5][: int(sys.argv[2])]
work = Path(tempfile.mkdtemp())
days = []
for index, person in enumerate(people):
    for row in persona_sim.run_persona(person, f"sqlite+aiosqlite:///{work}/{index}.db", {}):
        if row.get("status") == 200 and row.get("mood") in ("Chill", "Rực"):
            keep = ("persona", "day", "mood", "headline", "thesis", "scene")
            days.append({k: row.get(k) for k in keep})
print(json.dumps(days, ensure_ascii=False))
"""


def _approved_registry(path: Path) -> None:
    """The checked-in registry with the scene and explanation rewrites approved."""

    raw = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in raw["entries"]:
        rewrite = entry["id"].startswith(SCENE_REWRITE_PREFIX) or entry["id"] in {
            takeaway_id(key, 1) for key in _TIRED_TAKEAWAYS
        }
        if rewrite:
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
    path.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")


def _light_days(registry: Path) -> list[dict[str, Any]]:
    done = subprocess.run(  # noqa: S603 - fixed argv: this interpreter and a literal script
        [sys.executable, "-c", _PROBE, str(registry), str(PERSONAS)],
        cwd=API,
        capture_output=True,
        text=True,
        check=False,
        timeout=1500,
    )
    assert done.returncode == 0, done.stderr[-2000:]
    days: list[dict[str, Any]] = json.loads(done.stdout.strip().splitlines()[-1])
    return days


def _bundle_scenes() -> set[str]:
    return {
        entry.text
        for entry_id, entry in REGISTRY.items()
        if entry_id.startswith("daily.bundle.") and entry_id.endswith(".scene")
    }


def _tired_scenes(days: list[dict[str, Any]]) -> list[str]:
    """Tired scenes served from the rotation (a whole approved bundle is not counted)."""

    bundles = _bundle_scenes()
    return [
        d["scene"]
        for d in days
        if asserts_tiredness(d["scene"] or "") and not any(b in d["scene"] for b in bundles)
    ]


def _tired_explanations(days: list[dict[str, Any]]) -> list[str]:
    return [
        d["thesis"]
        for d in days
        if any((d["thesis"] or "").endswith(code) for code in _TIRED_TAKEAWAYS.values())
    ]


def test_no_tired_scene_or_explanation_on_a_light_mood_day_once_the_rewrites_are_approved(
    tmp_path: Path,
) -> None:
    """Red while the code sentences are all there is; green once the rewrites are approved."""

    pending = _light_days(copy_approval.REGISTRY_PATH)
    assert len(pending) >= 200, "too few light-mood days: the simulation changed"
    # Control: as checked in (rewrites pending) the problem is real, so the green run below is
    # not passing by luck of the sample.
    assert _tired_scenes(pending), "control run has no tired scene: test is stale"
    assert _tired_explanations(pending), "control run has no tired explanation: test is stale"

    registry = tmp_path / "approved.json"
    _approved_registry(registry)
    days = _light_days(registry)
    assert len(days) >= 200
    assert _tired_scenes(days) == []
    assert _tired_explanations(days) == []
