"""The parts of #1114 AC1-AC4 that had no test through the real caller.

The older files already hold the domain rules, the 200-pair matrix, the off flag, the refused
parameters and the overlapping reads. Here: a restarted server, no write on read, the three
precision levels through ``GET /v1/week-note``, the browser-origin and erasure controls, errors
that must not carry input, a cancelled request, and the committed schema.
"""

from __future__ import annotations

import asyncio
import json
import sqlite3
import threading
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest
import time_machine
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.readings import week_note
from app.main import create_app
from tests.week_note.test_week_note_api import NOON, ORIGIN, _client, _date_only, _exact

HOSTILE = "https://evil.example"
LEAKY_TEXT = "1990-01-01 19:00 secret-input"
CONTRACT = Path(__file__).resolve().parents[4] / "packages/contracts/openapi/v1.json"


@pytest.fixture
def week_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from _client(tmp_path, enabled=True)


@pytest.fixture(autouse=True)
def _clock() -> Iterator[None]:
    with time_machine.travel(NOON, tick=True):
        yield


def _rows(database: Path) -> list[str]:
    connection = sqlite3.connect(database)
    try:
        return list(connection.iterdump())
    finally:
        connection.close()


# AC1


def test_a_restarted_server_replays_the_same_note_from_the_same_database(tmp_path: Path) -> None:
    """A new app, a new engine and a cold sky cache rebuild the note byte for byte (AC-W06)."""

    for first in _client(tmp_path, enabled=True):
        _exact(first, "evidence-restart-1234567890-abc")
        cookie = first.cookies.get("la_lanh_guest")
        before = first.get("/v1/week-note")
    assert before.status_code == 200, before.text
    for second in _client(tmp_path, enabled=True):
        second.cookies.set("la_lanh_guest", str(cookie))
        after = second.get("/v1/week-note")
    assert after.status_code == 200, after.text
    assert after.content == before.content


def test_reading_the_week_stores_nothing_but_the_session_keep_alive(
    tmp_path: Path, week_client: TestClient
) -> None:
    """No history, view mark or stored week (contract §3.2, §7.2). The one row that may move
    is the guest session's own sliding expiry, which every signed read renews."""

    _exact(week_client, "evidence-nowrite-1234567890-abc")
    database = tmp_path / "week.db"
    stored = _rows(database)
    for _ in range(3):
        assert week_client.get("/v1/week-note").status_code == 200
    now = _rows(database)
    assert len(now) == len(stored)
    changed = [old for old, new in zip(stored, now, strict=True) if old != new]
    assert all(line.startswith('INSERT INTO "guest_sessions"') for line in changed), changed


# AC2


def test_an_approximate_time_reader_is_served_stable_placements_only(
    week_client: TestClient,
) -> None:
    headers = _date_only(week_client, "evidence-approx-1234567890-abc")
    supplement = week_client.post(
        "/v1/birth-profile/supplement",
        json={
            "birth_time_mode": "approx_window",
            "birth_time_local": None,
            "approx_window": "dawn",
            "place_id": "vn-ho-chi-minh",
            "consent_version": "birth-profile-deep-v1",
        },
        headers=headers,
    )
    assert supplement.status_code == 200, supplement.text
    body = week_client.get("/v1/week-note").json()
    assert body["precision"] == "approx"
    assert body["state"] == "ready" and body["factors"]
    assert {factor["precision"] for factor in body["factors"]} == {"approx"}
    assert {factor["kind"] for factor in body["factors"]} == {"natal_stable"}


def test_a_date_only_reader_with_a_configured_sky_is_served_public_sky_only(
    tmp_path: Path,
) -> None:
    """With the date-only sky on, the week is ready and still states no chart fact (AC-W18)."""

    app = create_app(
        Settings(
            environment="test",
            database_url=f"sqlite+aiosqlite:///{tmp_path / 'sky.db'}",
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            week_note_enabled=True,
            daily_date_only_sky_from="2026-01-01",
        )
    )
    states = set()
    with TestClient(app, base_url=ORIGIN) as client:
        _date_only(client, "evidence-sky-1234567890-abc")
        # Several weeks: a single week may honestly have no contact that holds long enough.
        for week in range(4):  # inside the 30-day guest session
            with time_machine.travel(NOON.timestamp() + week * 7 * 86400, tick=False):
                body = client.get("/v1/week-note").json()
            assert body["precision"] == "date_only"
            states.add(body["state"])
            if body["state"] == "insufficient":
                assert body["content"] is None and body["factors"] == []
                continue
            assert {factor["kind"] for factor in body["factors"]} == {"sky"}
            assert {factor["precision"] for factor in body["factors"]} == {"date_only"}
    assert "ready" in states


# AC3


@pytest.mark.parametrize("path", ["/v1/week-note", "/v1/daily-note"])
def test_a_foreign_web_origin_cannot_read_the_answer(week_client: TestClient, path: str) -> None:
    """A GET has no CSRF token; the browser boundary is CORS, the same as the Daily read."""

    _exact(week_client, "evidence-origin-1234567890-abc")
    trusted = week_client.get(path, headers={"Origin": ORIGIN})
    assert trusted.status_code == 200, trusted.text
    assert trusted.headers["access-control-allow-origin"] == ORIGIN
    foreign = week_client.get(path, headers={"Origin": HOSTILE})
    assert "access-control-allow-origin" not in foreign.headers
    assert foreign.headers["cache-control"] == "no-store, max-age=0"
    preflight = week_client.options(
        path, headers={"Origin": HOSTILE, "Access-Control-Request-Method": "GET"}
    )
    assert preflight.status_code == 400
    assert "access-control-allow-origin" not in preflight.headers


def test_an_erased_session_cookie_reads_nothing(week_client: TestClient) -> None:
    headers = _exact(week_client, "evidence-erase-1234567890-abc")
    cookie = str(week_client.cookies.get("la_lanh_guest"))
    before = week_client.get("/v1/week-note").json()
    assert week_client.delete("/v1/guest-session", headers=headers).status_code == 204
    week_client.cookies.clear()
    week_client.cookies.set("la_lanh_guest", cookie)
    after = week_client.get("/v1/week-note")
    assert after.status_code == 401
    assert after.headers["cache-control"] == "no-store, max-age=0"
    assert before["chart_snapshot_id"] not in after.text
    assert "factors" not in after.json()


def test_a_failed_build_answers_a_fixed_problem_without_the_failure_text(
    week_client: TestClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    _exact(week_client, "evidence-503-1234567890-abc")

    def explode(*_args: Any, **_kwargs: Any) -> None:
        raise ValueError(LEAKY_TEXT)

    monkeypatch.setattr(week_note, "build_week", explode)
    response = week_client.get("/v1/week-note")
    assert response.status_code == 503
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json() == {
        "type": "about:blank",
        "title": "Week note request was rejected",
        "status": 503,
        "code": "WEEK_NOTE_UNAVAILABLE",
    }
    assert "Week note could not be built" in caplog.text
    assert "secret-input" not in caplog.text


# AC4


def test_a_cancelled_request_leaves_no_error_and_the_next_read_is_whole(
    week_client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    """The caller gives up while the week is being built. That is not a build failure, and
    nothing half built is kept for the next read."""

    _exact(week_client, "evidence-cancel-1234567890-abc")
    cookie = str(week_client.cookies.get("la_lanh_guest"))
    baseline = week_client.get("/v1/week-note").json()
    entered, release = threading.Event(), threading.Event()
    real_build = week_note.build_week

    def held_build(*args: Any, **kwargs: Any) -> Any:
        entered.set()
        assert release.wait(timeout=30)
        return real_build(*args, **kwargs)

    async def give_up() -> bool:
        transport = httpx.ASGITransport(app=week_client.app)
        async with httpx.AsyncClient(
            transport=transport, base_url=ORIGIN, cookies={"la_lanh_guest": cookie}
        ) as client:
            request = asyncio.ensure_future(client.get("/v1/week-note"))
            assert await asyncio.to_thread(entered.wait, 30)
            request.cancel()
            release.set()
            try:
                await request
            except asyncio.CancelledError:
                return True
            return False

    week_note.build_week = held_build
    try:
        assert week_client.portal is not None
        assert week_client.portal.call(give_up) is True
    finally:
        release.set()
        week_note.build_week = real_build
    assert "Week note could not be built" not in caplog.text
    assert week_client.get("/v1/week-note").json() == baseline


def test_the_committed_openapi_contract_matches_the_served_week_route(
    week_client: TestClient,
) -> None:
    """The web client's types are generated from this file, so it must say what is served."""

    served = week_client.get("/openapi.json").json()
    committed = json.loads(CONTRACT.read_text(encoding="utf-8"))
    assert served["paths"]["/v1/week-note"] == committed["paths"]["/v1/week-note"]
    schemas = served["components"]["schemas"]
    names = sorted(name for name in schemas if name.startswith("Week"))
    assert "WeekNoteResponse" in names
    for name in [*names, "FactorKind", "Tone"]:
        assert schemas[name] == committed["components"]["schemas"][name], name
