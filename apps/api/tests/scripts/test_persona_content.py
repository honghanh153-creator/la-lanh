"""Chip and backpack packets for the judge: fixed pick, empty fourth slot, no ids leaked."""

from typing import Any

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
