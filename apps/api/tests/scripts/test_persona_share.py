"""The send-or-invite step (#1424): what counts, what is refused, and the planted controls."""

import json
from pathlib import Path
from typing import Any

import pytest

from scripts import persona_l4 as l4
from scripts import persona_share as share
from scripts.persona_metrics import JUDGED_DAYS

BUILD = "a" * 40
LINE = "Hôm nay cứ đi chậm lại một chút"


def _record(jid: str, **change: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "persona": jid,
        "send_or_post": False,
        "send_surface": "none",
        "send_quote": "",
        "invite": False,
        "invite_surface": "none",
        "save_image": False,
        "share_specific": "",
    }
    return {**base, **change}


def _send(jid: str, **change: Any) -> dict[str, Any]:
    yes = {"send_or_post": True, "send_surface": "note_card", "send_quote": LINE}
    return _record(jid, **{**yes, **change})


CASE = {"case": "P001", "precision": "date_only", "texts": [f"{LINE}."]}


def test_a_send_counts_only_with_a_listed_place_and_the_line_really_shown() -> None:
    assert share.counted(_send("x"), CASE) == (True, False)
    assert share.counted(_send("x", send_quote="Một câu app chưa từng nói"), CASE)[0] is False
    assert share.counted(_send("x", send_surface="none"), CASE)[0] is False
    assert share.counted(_send("x", send_surface="radar_invite"), CASE)[0] is False
    assert share.counted(_send("x", send_surface="birth_card", send_quote=""), CASE)[0] is True
    assert share.counted(_record("x", save_image=True), CASE) == (False, False)


def test_a_radar_invite_needs_birth_time_and_place() -> None:
    record = _record("x", invite=True, invite_surface="radar_invite")
    assert share.counted(record, CASE)[1] is False
    assert share.counted(record, {**CASE, "precision": "approximate"})[1] is True


def _run(folder: Path, head: str = BUILD, drop: int = 0) -> Path:
    folder.mkdir()
    ids = l4.load_sets()["H"]
    rows = [
        {
            "persona": pid,
            "day": day,
            "mood": "Chill",
            "status": 200,
            "headline": f"{LINE} {day}",
            "thesis": "Vì hôm nay nhịp chậm hơn mọi khi.",
            "scene": "Một tối ở phòng.",
            "action": "Uống một ly nước.",
            "la_line": "Lá ở đây.",
            "why_today": "Trăng đi chậm.",
            "mood_reaction": "Chill thì cứ chill.",
        }
        for pid in ids
        for day in JUDGED_DAYS
    ]
    (folder / "meta.json").write_text(json.dumps({"git_head": head}), encoding="utf-8")
    (folder / "transcript.jsonl").write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows[drop:]), encoding="utf-8"
    )
    return folder


def _round(tmp_path: Path, answer: Any) -> Path:
    run = _run(tmp_path / "run")
    out = tmp_path / "packs"
    share.cmd_packets(run, BUILD, out, "first", None)
    idmap = tmp_path / "packs-idmap.json"
    cases = json.loads(idmap.read_text(encoding="utf-8"))["cases"]
    files = []
    for pack in sorted(out.glob("*.json")):
        judged = [answer(p, cases[p["persona"]]) for p in json.loads(pack.read_text("utf-8"))]
        target = tmp_path / f"judged-{pack.name}"
        target.write_text(json.dumps(judged, ensure_ascii=False), encoding="utf-8")
        files.append(target)
    share.cmd_report(idmap, files, tmp_path / "result.json")
    return tmp_path / "result.json"


def _careful(packet: dict[str, Any], case: dict[str, Any]) -> dict[str, Any]:
    jid = packet["persona"]
    eager = share.CONTROL_LINES["eager"] in packet["profile"]["situation"]
    # every fifth real person sends, so the rate is neither zero nor everyone
    sends = eager or (not case["case"].startswith("S-") and int(case["case"][1:]) % 5 == 0)
    if not sends:
        return _record(jid)
    return _send(jid, send_quote=packet["days"][0]["headline"], share_specific="Gửi cho bạn thân")


def test_a_full_round_counts_the_hundred_real_people_only(tmp_path: Path) -> None:
    result = json.loads(_round(tmp_path, _careful).read_text(encoding="utf-8"))
    expected = [pid for pid in l4.load_sets()["H"] if int(pid[1:]) % 5 == 0]
    assert result["n"] == 100
    assert result["send_or_invite"] == result["specific"] == len(expected)
    assert result["senders"] == sorted(expected)
    assert result["build"] == BUILD
    assert (result["controls_right"], result["controls"]) == (10, 10)


@pytest.mark.parametrize("says", [True, False])
def test_a_judge_that_answers_everyone_the_same_is_refused(tmp_path: Path, says: bool) -> None:
    def flat(packet: dict[str, Any], _case: dict[str, Any]) -> dict[str, Any]:
        jid = packet["persona"]
        if not says:
            return _record(jid)
        return _send(jid, send_quote=packet["days"][0]["headline"])

    with pytest.raises(ValueError, match="Đối chứng"):
        _round(tmp_path, flat)


def test_packets_do_not_name_the_planted_cases(tmp_path: Path) -> None:
    out = tmp_path / "packs"
    share.cmd_packets(_run(tmp_path / "run"), BUILD, out, "first", None)
    text = "".join(p.read_text(encoding="utf-8") for p in out.glob("*.json"))
    assert "S-never" not in text and "S-eager" not in text and "precision" not in text
    assert sum(len(json.loads(p.read_text("utf-8"))) for p in out.glob("*.json")) == 110


def test_another_build_or_a_short_run_is_refused(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="không phải bản"):
        share.cmd_packets(_run(tmp_path / "a", head="b" * 40), BUILD, tmp_path / "o", "f", None)
    with pytest.raises(ValueError, match="không đủ để đo"):
        share.cmd_packets(_run(tmp_path / "b", drop=1), BUILD, tmp_path / "o2", "f", None)


def test_a_missing_repeated_or_malformed_answer_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "j.json"
    known = {"aaaaaa": CASE, "bbbbbb": CASE}
    for records, message in (
        ([_record("aaaaaa")], "Thiếu"),
        ([_record("aaaaaa"), _record("aaaaaa")], "lặp"),
        ([_record("aaaaaa", invite="yes")], "sai khuôn"),
        ([{"persona": "aaaaaa"}], "sai khuôn"),
    ):
        path.write_text(json.dumps(records), encoding="utf-8")
        with pytest.raises(ValueError, match=message):
            share.read_judged([path], known)


def test_the_instructions_exist_and_list_every_place_the_code_accepts() -> None:
    text = share.INSTRUCTIONS.read_text(encoding="utf-8")
    for surface in share.INVITE_SURFACES:
        assert f"`{surface}`" in text
