"""Chip and backpack packets for the judge: fixed pick, empty fourth slot, no ids leaked."""

import json
from pathlib import Path
from typing import Any

import pytest

from scripts import persona_content as pc

PERSON = {
    "id": "P001",
    "segment": "money_tight",
    "birth": {"precision": "date_only"},
}
STORIES = [
    {"situation": "money_tight", "day": d, "title": f"T{d}", "scene": f"S{d}", "action": f"A{d}"}
    for d in range(1, 15)
] + [{"situation": "job_search", "day": 1, "title": "x", "scene": "x", "action": "x"}]
REPLIES = [
    {
        "combo_id": f"c{i}",
        "output_text": ["Một.", "Hai.", "Ba."],
        "segments": ["money_tight"] if i % 2 else ["parent"],
        "listener_text": "Nghe tôi." if i == 1 else "",
    }
    for i in range(1, 9)
]


def test_the_pick_is_fixed_and_stays_inside_the_persons_group() -> None:
    first = pc.chip_items(PERSON, STORIES)
    assert first == pc.chip_items(PERSON, STORIES)
    assert len(first) == 3 and {s["situation"] for s in first} == {"money_tight"}
    mine = pc.backpack_items(PERSON, REPLIES)
    assert len(mine) == 3 and all("money_tight" in r["segments"] for r in mine)


def test_a_segment_without_a_chip_reads_none() -> None:
    assert pc.chip_items({**PERSON, "segment": "parent"}, STORIES) == []


def test_packets_have_four_slots_with_the_fourth_empty_and_keep_ids_apart() -> None:
    packets, shown = pc.build_packets("backpack", [PERSON], REPLIES)
    days = packets[0]["days"]
    assert len(days) == 4 and days[3]["headline"] is None and days[0]["headline"] == "Một."
    assert set(packets[0]) == {"persona", "profile", "days"}
    assert len(shown["P001"]) == 3 and all(x.startswith("c") for x in shown["P001"])


def test_the_listener_line_is_shown_with_the_reply() -> None:
    reply: dict[str, Any] = {"output_text": ["A.", "B.", "C."], "listener_text": "Nhờ nghe."}
    slot = pc.backpack_slot(reply)
    assert slot["claims"] == ["C.", "Nhờ nghe."]


def _reply(items: list[str], groups: list[str]) -> dict[str, Any]:
    return {
        "combo_id": "+".join(items) + "|light|rest",
        "inputs": {"items": items, "weight": "light", "want": "rest"},
        "output_text": ["A.", "B."],
        "segments": groups,
    }


# One-item replies define each item's groups; the pairs carry the union, as the web export does.
GROUPS = {
    "coursework": ["deadline_heavy", "first_year_away"],
    "someone": ["first_year_away"],
    "boss": ["difficult_boss"],
    "unnamed": ["deadline_heavy", "first_year_away", "difficult_boss"],
    "a": ["first_year_away"],
}
BAG = [_reply([item], groups) for item, groups in GROUPS.items()] + [
    _reply(["coursework", "boss"], ["deadline_heavy", "first_year_away", "difficult_boss"]),
    _reply(["coursework", "someone"], ["deadline_heavy", "first_year_away"]),
    _reply(["someone", "a"], ["first_year_away"]),
]
STUDENT = {**PERSON, "segment": "first_year_away", "group": "student"}
WORKER = {**PERSON, "id": "P002", "segment": "deadline_heavy", "group": "worker"}


def _all_picked(person: dict[str, Any], bag: list[dict[str, Any]]) -> set[str]:
    """Every item any seed can show this profile."""

    return {
        item
        for n in range(200)
        for reply in pc.backpack_items({**person, "id": f"P{n}"}, bag, "carried")
        for item in reply["inputs"]["items"]
    }


def test_carried_pick_never_shows_an_item_outside_the_persons_group() -> None:
    assert _all_picked(STUDENT, BAG) == {"coursework", "someone", "a", "unnamed"}
    # The old pick does show it: the control would fail on the old behaviour.
    old = {
        item
        for n in range(200)
        for r in pc.backpack_items({**STUDENT, "id": f"P{n}"}, BAG)
        for item in r["inputs"]["items"]
    }
    assert "boss" in old


def test_a_worker_does_not_carry_school_items() -> None:
    bag = [*BAG, _reply(["b"], ["deadline_heavy"]), _reply(["c"], ["deadline_heavy"])]
    assert _all_picked(WORKER, bag) == {"b", "c", "unnamed"}


def test_carried_pick_is_repeatable_and_reads_no_score() -> None:
    first = pc.backpack_items(STUDENT, BAG, "carried")
    scored = [{**reply, "understood": 5} for reply in reversed(BAG)]
    again = pc.backpack_items({**STUDENT, "understood": 1}, scored, "carried")
    assert [r["combo_id"] for r in first] == [r["combo_id"] for r in again]


def test_carried_pick_stops_instead_of_filling_with_other_items() -> None:
    with pytest.raises(ValueError, match="fewer than 3"):
        pc.backpack_items(WORKER, BAG, "carried")
    with pytest.raises(ValueError, match="without a one-item reply"):
        pc.backpack_items(STUDENT, [_reply(["x", "y"], ["first_year_away"])], "carried")
    with pytest.raises(ValueError, match="unknown pick mode"):
        pc.backpack_items(STUDENT, BAG, "carry")


def test_scores_refuse_a_pick_other_than_the_one_judged() -> None:
    shown = {"P001": ["a"]}
    stored = {
        "pick": "carried",
        "source_sha256": pc.fingerprint(BAG),
        "shown_sha256": pc.fingerprint(shown),
    }
    pc.check_pick(stored, "carried", BAG, shown)
    with pytest.raises(ValueError, match="--pick carried"):
        pc.check_pick(stored, "segment", BAG, shown)
    with pytest.raises(ValueError, match="source_sha256"):
        pc.check_pick(stored, "carried", BAG[1:], shown)
    with pytest.raises(ValueError, match="shown_sha256"):
        pc.check_pick(stored, "carried", BAG, {"P001": ["b"]})
    with pytest.raises(ValueError, match="source_sha256"):
        pc.check_pick({"pick": "carried"}, "carried", BAG, shown)
    pc.check_pick({}, "segment", BAG, shown)  # id mappings of the earlier runs
    with pytest.raises(ValueError, match="--pick segment"):
        pc.check_pick({}, "carried", BAG, shown)


def test_packets_then_scores_must_name_the_same_pick(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pc, "_people", lambda _set, _kind: [STUDENT])
    source = tmp_path / "bag.json"
    source.write_text(json.dumps({"replies": BAG}), encoding="utf-8")
    idmap = tmp_path / "idmap.json"
    pc.cmd_packets(
        "backpack", source, "ALL", tmp_path / "packs", "first", None, idmap, None, "segment"
    )
    with pytest.raises(ValueError, match="--pick segment"):
        pc.cmd_scores("backpack", source, "ALL", idmap, [], tmp_path / "s.json", "carried")
