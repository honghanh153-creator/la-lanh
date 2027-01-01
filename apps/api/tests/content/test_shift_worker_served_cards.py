"""The shift-worker Daily sets as whole cards: registry audit and the real caller (#1118).

Companion of ``test_shift_worker_registry_import.py`` (import and never-served-while-pending).
Here the sets are approved, so the questions are: is every set complete and clean, and does
``GET /v1/daily-note`` really hand it to a reader as one card with a skip path?

The walks keep the real status of the shift-worker lines and force every OTHER Daily bundle line
to pending in a registry copy. A later copy batch then cannot move these days to another set and
turn this file red; what the unmodified registry serves is recorded in
``docs/reviews/2026-12-31-1118-shift-worker-served.md``.

The app has no shift-work selector: an approved set follows the day's situation, so a reader
outside the group gets it too. That is asserted as it is today, not as something wanted.

Synthetic personas and sentences only; no personal data.
"""

from __future__ import annotations

import json
import unicodedata
import uuid
from collections import Counter
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
import time_machine

from app.domains.birth import service as birth_service
from app.domains.content.copy_approval import (
    BUNDLE_PARTS,
    approved_bundle_ordinals,
    approved_copy,
    bundle_problems,
    copy_digest,
    load_registry,
    registry_problems,
)
from app.domains.readings import action_tags
from app.domains.readings.lighter_action import light_slots
from scripts import persona_reach as pr
from scripts import persona_sim
from tests.content.copy_state import registry_with_pending, use_registry

DRAFT: list[dict[str, Any]] = json.loads(pr.DRAFTS["shift_worker"].read_text(encoding="utf-8"))[
    "bundles"
]
BY_ID = {bundle["id"]: bundle for bundle in DRAFT}
IDS = [bundle[part]["id"] for bundle in DRAFT for part in BUNDLE_PARTS]
# The two sets that the last copy batch of 31.12.2026 completed (#1603).
COMPLETED_LAST = ("daily.bundle.decision-fatigue.14", "daily.bundle.quick-reply.13")
PEOPLE: dict[str, dict[str, Any]] = {
    p["id"]: p for p in json.loads(pr.PERSONAS.read_text(encoding="utf-8"))["personas"]
}
# Synthetic readers whose 29-day window reaches the set (found by walking the persona corpus).
SHIFT_READERS = {
    "daily.bundle.changed-plan.14": "P719",
    "daily.bundle.decision-fatigue.14": "P257",
    "daily.bundle.too-many-open-loops.13": "P346",
    "daily.bundle.capacity-before-agreement.15": "P140",
    "daily.bundle.automatic-caretaking.13": "P294",
    "daily.bundle.quick-reply.13": "P605",
}
# changed-plan.15 is reached by none of the 96 shift-worker personas in 29 days, so its card is
# checked with a reader outside that group.
OUTSIDE_READERS = {
    "daily.bundle.changed-plan.15": "P033",
    "daily.bundle.decision-fatigue.14": "P091",
    "daily.bundle.quick-reply.13": "P014",
}


def test_every_shift_set_is_complete_approved_tagged_and_not_repeated() -> None:
    registry = load_registry()
    assert registry_problems(registry) == []
    assert bundle_problems(registry) == []
    tags = action_tags.normal_tags()
    texts = Counter(entry.text for entry in registry.values())
    assert len(DRAFT) == 7 and len(set(IDS)) == 21
    for bundle in DRAFT:
        ordinal = int(bundle["id"].rsplit(".", 1)[1])
        served = approved_bundle_ordinals(bundle["issue"])
        assert served[ordinal] == tuple(bundle[part]["text"] for part in BUNDLE_PARTS)
        for part in BUNDLE_PARTS:
            item = bundle[part]
            text = approved_copy(item["id"])
            assert text is not None and text == item["text"], item["id"]
            assert unicodedata.is_normalized("NFC", text), item["id"]
            assert copy_digest(text) == item["digest"], item["id"]
            assert texts[text] == 1, item["id"]
        action = bundle["action"]
        assert tags[action["id"]] == (action["digest"], action["shape"])
        # The optional lighter action of the card comes from the issue's own reviewed store.
        slots = light_slots(bundle["issue"])
        assert slots
        for entry_id, digest, _shape in slots:
            light = approved_copy(entry_id)
            assert light is not None and copy_digest(light) == digest, entry_id


@pytest.fixture
def seeded_profiles(monkeypatch: pytest.MonkeyPatch) -> None:
    """The rotation is keyed by the profile id: seed it per persona (``pr.seed_ids``)."""

    monkeypatch.setattr(
        birth_service, "uuid4", lambda: uuid.UUID(int=pr._ID_RNG.getrandbits(128), version=4)
    )


def _only_shift_bundles(monkeypatch: pytest.MonkeyPatch, *pending: str) -> None:
    others = [k for k in load_registry() if k.startswith("daily.bundle.") and k not in IDS]
    use_registry(monkeypatch, registry_with_pending([*others, *pending]))


def _cards(person: dict[str, Any], tmp: Path) -> Iterator[dict[str, Any]]:
    """Every Daily card of one persona's window through the real app."""

    db_url = f"sqlite+aiosqlite:///{tmp / (str(person['id']) + '.db')}"
    pr.seed_ids(person["id"])
    with time_machine.travel(pr._instant(0), tick=False):
        client = pr._client(db_url, week_note_enabled=False)
    try:
        with time_machine.travel(pr._instant(0), tick=False):
            persona_sim._setup(client, person)
        for day in range(pr.WINDOW_DAYS):
            with time_machine.travel(pr._instant(day), tick=False):
                response = client.get("/v1/daily-note")
            assert response.status_code == 200, (person["id"], day)
            yield response.json()
    finally:
        client.__exit__(None, None, None)


def _card_of(bundle_id: str, person_id: str, tmp: Path) -> dict[str, Any]:
    """The first card of this reader whose first screen is the set's headline."""

    for card in _cards(PEOPLE[person_id], tmp):
        hook = card["reading_projection"]["active"]["sections"]["hook"]
        if hook == BY_ID[bundle_id]["headline"]["text"]:
            return card
    raise AssertionError(f"{person_id} never got {bundle_id}")


def _assert_whole_card(bundle_id: str, card: dict[str, Any]) -> None:
    bundle = BY_ID[bundle_id]
    active = card["reading_projection"]["active"]
    sections = active["sections"]
    action = bundle["action"]["text"]
    assert sections["hook"] == bundle["headline"]["text"]
    scene = bundle["scene"]["text"]
    # A "Khi ..." scene may sit behind an arena lead, which lowers its first letter.
    assert sections["manifestation"].endswith((scene, scene[:1].lower() + scene[1:]))
    assert sections["micro_action"] == action
    lighter = active["lighter_action"]
    assert lighter["action"] in {approved_copy(slot[0]) for slot in light_slots(bundle["issue"])}
    # The written skip line comes with the keepable form, which today only an exact-time reading
    # gets (``keep_action_all_profiles`` is off). Other readers see the action as plain text.
    if active["mode"] == "full_synthesis" and active["precision"] == "exact":
        assert active["experiment"]["action"] == action
        assert "bỏ qua" in active["experiment"]["permission"]
        assert "bỏ qua" in lighter["experiment"]["permission"]
    else:
        assert active["experiment"] is None and lighter["experiment"] is None


def test_every_set_has_a_reader() -> None:
    assert set(SHIFT_READERS) | set(OUTSIDE_READERS) == set(BY_ID)


@pytest.mark.parametrize(("bundle_id", "person_id"), SHIFT_READERS.items())
def test_the_real_daily_serves_the_set_to_a_shift_worker_as_one_card(
    bundle_id: str,
    person_id: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    seeded_profiles: None,
) -> None:
    assert PEOPLE[person_id]["segment"] in pr.SEGMENTS["shift_worker"]
    _only_shift_bundles(monkeypatch)
    _assert_whole_card(bundle_id, _card_of(bundle_id, person_id, tmp_path))


@pytest.mark.parametrize(("bundle_id", "person_id"), OUTSIDE_READERS.items())
def test_a_reader_outside_shift_work_gets_the_same_sets_today(
    bundle_id: str,
    person_id: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    seeded_profiles: None,
) -> None:
    """Current behaviour, not a goal: no selector exists, so the sets are not targeted."""

    assert PEOPLE[person_id]["segment"] not in pr.SEGMENTS["shift_worker"]
    _only_shift_bundles(monkeypatch)
    _assert_whole_card(bundle_id, _card_of(bundle_id, person_id, tmp_path))


@pytest.mark.parametrize("bundle_id", COMPLETED_LAST)
@pytest.mark.parametrize("part", BUNDLE_PARTS)
def test_one_pending_part_keeps_the_whole_set_off_the_card(
    bundle_id: str,
    part: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    seeded_profiles: None,
) -> None:
    """Paired with the shift-worker test above: same reader and days, one line pending."""

    _only_shift_bundles(monkeypatch, BY_ID[bundle_id][part]["id"])
    bundles = [b for b in pr.load_bundles(pr.DRAFTS["shift_worker"]) if b["id"] == bundle_id]
    seen = [pr.bundle_hits(c, bundles) for c in _cards(PEOPLE[SHIFT_READERS[bundle_id]], tmp_path)]
    assert len(seen) == pr.WINDOW_DAYS
    assert all(not any_line for any_line, _whole in seen)
