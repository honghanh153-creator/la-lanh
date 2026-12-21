from __future__ import annotations

from typing import Any

from scripts import persona_storage as st

LINE = "Hồ sơ của bạn lưu trên Lá Lành và chỉ mở được trên trình duyệt này."


def test_the_line_comes_from_the_running_app_not_from_typed_text() -> None:
    line = st.fetch_storage_line()
    assert "trình duyệt này" in line
    assert line.startswith("Hồ sơ của bạn lưu trên Lá Lành")


def test_line_is_added_to_every_packet_and_days_stay_the_same() -> None:
    packets = [{"persona": "aaaaaa", "days": [1, 2]}, {"persona": "bbbbbb", "days": [3]}]
    out = st.add_line(packets, LINE)
    assert [p["storage_line"] for p in out] == [LINE, LINE]
    assert [p["days"] for p in out] == [[1, 2], [3]]
    assert "storage_line" not in packets[0]


def test_an_effect_without_a_quote_from_the_line_is_not_counted() -> None:
    judged: list[dict[str, Any]] = [
        {
            "persona": "a",
            "storage_effect": {"answer": "less_worry", "quote": "chỉ mở được trên trình duyệt này"},
        },
        {
            "persona": "b",
            "storage_effect": {"answer": "more_worry", "quote": "câu không có trong dòng"},
        },
        {"persona": "c", "storage_effect": {"answer": "same", "quote": ""}},
        {"persona": "d"},
    ]
    effects, _, dropped = st.read_effects(judged, LINE)
    assert effects == {"a": "less_worry", "b": "same", "c": "same", "d": "same"}
    assert dropped == 2


def test_verdict_follows_the_four_pre_registered_conditions() -> None:
    good = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=40.0, understood_delta=0.0
    )
    assert good["verdict"] == "câu nơi lưu giúp (trên người giả)"
    not_proven = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=10.0, understood_delta=0.0
    )
    assert not_proven["verdict"] == "chưa chứng minh giúp"
    harmful = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=5.0, less_worry_pct=50.0, understood_delta=0.0
    )
    assert harmful["verdict"] == "có thể gây hại"
    dropped = st.verdict(
        privacy_after_pct=1.0, more_worry_pct=1.0, less_worry_pct=50.0, understood_delta=-0.2
    )
    assert dropped["verdict"] == "chưa chứng minh giúp"
