"""Serving fails closed when the Học red-line file cannot load (#1129, #693 AC3).

Synthetic sentences and files only. The registry is faked in memory; the red-line path is faked
on disk, so the four real serving helpers run end to end.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval, learn_red_lines
from app.domains.content.copy_approval import copy_digest, parse_registry

SAFE = "Rủ họ đi cà phê sáng thứ Bảy, nếu họ bận thì thôi."
BLOCKED = "Đăng ảnh đi chơi với người khác để crush thấy và sốt ruột."
LEARN_ID = "learn.tan-crush.01.mo-bai"
OTHER_ID = "daily.synthetic.01"
FALLBACK = "câu dự phòng"
VALID = {"version": learn_red_lines.RED_LINES_VERSION, "lines": [{"line": 1, "blocked": [BLOCKED]}]}


def _approved(entry_id: str, category: str, text: str) -> dict[str, Any]:
    return {
        "id": entry_id,
        "category": category,
        "text": text,
        "status": "approved",
        "approver": "codex",
        "date": "2026-12-13",
        "digest": copy_digest(text),
    }


def _serve(monkeypatch: pytest.MonkeyPatch, *entries: dict[str, Any]) -> None:
    registry = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": list(entries)})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


@pytest.fixture(autouse=True)
def _fresh_cache() -> Iterator[None]:
    learn_red_lines._blocked.cache_clear()
    yield
    learn_red_lines._blocked.cache_clear()


def _file(monkeypatch: pytest.MonkeyPatch, tmp_path: Path, content: str | None) -> None:
    path = tmp_path / "learn_red_lines.json"
    if content is not None:
        path.write_text(content, encoding="utf-8")
    monkeypatch.setattr(learn_red_lines, "RED_LINES_PATH", path)


def _learn_served() -> tuple[object, ...]:
    return (
        copy_approval.approved_texts("learn."),
        copy_approval.approved_ids("learn."),
        copy_approval.copy_text(LEARN_ID, FALLBACK),
        copy_approval.approved_copy(LEARN_ID),
    )


BROKEN: dict[str, str | None] = {
    "missing": None,
    "malformed": "{not json",
    "wrong-version": json.dumps({**VALID, "version": "learn-red-lines/v0"}),
    "wrong-shape": json.dumps({"version": learn_red_lines.RED_LINES_VERSION, "lines": [{}]}),
    "not-an-object": "[]",
}


@pytest.mark.parametrize("kind", sorted(BROKEN))
def test_unloadable_red_lines_withhold_learn_entry(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, kind: str
) -> None:
    _serve(monkeypatch, _approved(LEARN_ID, "learn", SAFE))
    _file(monkeypatch, tmp_path, BROKEN[kind])
    assert _learn_served() == ((), (), FALLBACK, None)


@pytest.mark.parametrize("kind", sorted(BROKEN))
def test_unloadable_red_lines_leave_other_copy_alone(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, kind: str
) -> None:
    _serve(monkeypatch, _approved(OTHER_ID, "daily", SAFE))
    _file(monkeypatch, tmp_path, BROKEN[kind])
    assert copy_approval.approved_texts("daily.") == (SAFE,)
    assert copy_approval.approved_ids("daily.") == (OTHER_ID,)
    assert copy_approval.copy_text(OTHER_ID, FALLBACK) == SAFE
    assert copy_approval.approved_copy(OTHER_ID) == SAFE


def test_problem_text_has_no_path_or_detail(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _file(monkeypatch, tmp_path, "{not json")
    entry = copy_approval.CopyEntry(**_approved(LEARN_ID, "learn", SAFE))
    text = " ".join(entry.problems())
    assert str(tmp_path) not in text and "JSON" not in text and "Expecting" not in text
    assert "red lines unavailable" in text


def test_valid_file_still_serves_clean_learn_entry(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _serve(monkeypatch, _approved(LEARN_ID, "learn", SAFE))
    _file(monkeypatch, tmp_path, json.dumps(VALID))
    assert _learn_served() == ((SAFE,), (LEARN_ID,), SAFE, SAFE)


def test_valid_file_still_withholds_red_line_entry(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _serve(monkeypatch, _approved(LEARN_ID, "learn", BLOCKED))
    _file(monkeypatch, tmp_path, json.dumps(VALID))
    assert _learn_served() == ((), (), FALLBACK, None)


def test_recovers_after_file_is_fixed(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    _serve(monkeypatch, _approved(LEARN_ID, "learn", SAFE))
    _file(monkeypatch, tmp_path, "{not json")
    assert copy_approval.approved_copy(LEARN_ID) is None
    learn_red_lines.RED_LINES_PATH.write_text(json.dumps(VALID), encoding="utf-8")
    assert copy_approval.approved_copy(LEARN_ID) == SAFE
