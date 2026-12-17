"""GET /v1/week-note through the real app (US-26 AC-W05/06/08/20/21; #1114 AC1, AC3, AC4)."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
import time_machine
from fastapi.testclient import TestClient

from app.config import Settings
from app.db.base import Base
from app.main import create_app
from tests.leak_checks import leaked

ORIGIN = "http://127.0.0.1:5173"
BIRTH_DATE = "1990-01-01"
# Noon in Ho Chi Minh City on a Wednesday.
NOON = datetime(2026, 12, 16, 5, 0, tzinfo=UTC)


def _client(tmp_path: Path, *, enabled: bool) -> Iterator[TestClient]:
    app = create_app(
        Settings(
            environment="test",
            database_url=f"sqlite+aiosqlite:///{tmp_path / 'week.db'}",
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            week_note_enabled=enabled,
        )
    )
    with TestClient(app, base_url=ORIGIN) as client:
        yield client


@pytest.fixture
def week_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from _client(tmp_path, enabled=True)


@pytest.fixture
def off_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from _client(tmp_path, enabled=False)


@pytest.fixture(autouse=True)
def _clock() -> Iterator[None]:
    with time_machine.travel(NOON, tick=True):
        yield


def _guest(client: TestClient, key: str) -> dict[str, str]:
    created = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": key,
        },
    )
    assert created.status_code == 200
    return {"Origin": ORIGIN, "X-CSRF-Token": created.json()["csrf_token"]}


def _date_only(client: TestClient, key: str) -> dict[str, str]:
    headers = _guest(client, key)
    assert (
        client.post(
            "/v1/birth-profile", json={"birth_date": BIRTH_DATE}, headers=headers
        ).status_code
        == 200
    )
    return headers


def _exact(client: TestClient, key: str) -> dict[str, str]:
    headers = _date_only(client, key)
    supplement = client.post(
        "/v1/birth-profile/supplement",
        json={
            "birth_time_mode": "exact",
            "birth_time_local": "19:00",
            "approx_window": None,
            "place_id": "vn-ho-chi-minh",
            "consent_version": "birth-profile-deep-v1",
        },
        headers=headers,
    )
    assert supplement.status_code == 200
    return headers


def test_route_is_off_by_default_and_never_builds_anything(off_client: TestClient) -> None:
    _date_only(off_client, "week-off-note-1234567890x")
    response = off_client.get("/v1/week-note")
    assert response.status_code == 404
    assert response.json()["code"] == "WEEK_NOTE_NOT_AVAILABLE"
    assert response.headers["cache-control"] == "no-store, max-age=0"
    assert response.headers["content-type"].startswith("application/problem+json")
    assert Settings(environment="test").week_note_enabled is False


def test_session_is_required_and_every_error_is_no_store(week_client: TestClient) -> None:
    missing = week_client.get("/v1/week-note")
    assert missing.status_code == 401
    assert missing.headers["cache-control"] == "no-store, max-age=0"
    week_client.cookies.set("la_lanh_guest", "not-a-real-token")
    forged = week_client.get("/v1/week-note")
    assert forged.status_code == 401
    assert "not-a-real-token" not in forged.text
    # A guest without a birth profile has no snapshot to read.
    week_client.cookies.clear()
    _guest(week_client, "week-noprofile-1234567890-abc")
    nothing = week_client.get("/v1/week-note")
    assert nothing.status_code == 404
    assert nothing.headers["cache-control"] == "no-store, max-age=0"


@pytest.mark.parametrize(
    "query",
    [
        "?week_start=2026-12-07",
        "?date=2026-12-23",
        "?week=-1",
        "?week_start=<script>x</script>",
        "?voice=roast",
    ],
)
def test_any_query_parameter_is_refused_and_never_echoed(
    week_client: TestClient, query: str
) -> None:
    _date_only(week_client, "week-params-1234567890-abc")
    response = week_client.get(f"/v1/week-note{query}")
    assert response.status_code == 422
    assert response.headers["cache-control"] == "no-store, max-age=0"
    body = response.text
    assert "script" not in body and "2026-12" not in body and "roast" not in body
    assert response.json() == {
        "type": "about:blank",
        "title": "Week note request was rejected",
        "status": 422,
        "code": "INPUT_INVALID",
    }


def test_only_get_exists_and_no_week_history_route_exists(week_client: TestClient) -> None:
    headers = _date_only(week_client, "week-methods-1234567890-abc")
    for method in ("post", "put", "delete", "patch"):
        response = getattr(week_client, method)("/v1/week-note", headers=headers)
        assert response.status_code == 405
    for path in ("/v1/week-notes", "/v1/week-note/2026-12-07", "/v1/week-note/history"):
        assert week_client.get(path).status_code == 404
    operation = week_client.get("/openapi.json").json()["paths"]["/v1/week-note"]
    assert set(operation) == {"get"}
    assert [p["in"] for p in operation["get"].get("parameters", [])] == ["cookie"]


def test_week_is_the_current_vietnam_week_and_replays_exactly(week_client: TestClient) -> None:
    _exact(week_client, "week-exact-1234567890-abc")
    first = week_client.get("/v1/week-note")
    assert first.status_code == 200, first.text
    assert first.headers["cache-control"] == "no-store, max-age=0"
    body = first.json()
    assert (body["week_start"], body["week_end"]) == ("2026-12-14", "2026-12-20")
    assert body["timezone"] == "Asia/Ho_Chi_Minh"
    assert body["precision"] == "exact"
    assert body["state"] in {"ready", "insufficient"}
    assert body["fallback_used"] is False
    assert set(body["versions"]) == {
        "rules",
        "knowledge",
        "renderer",
        "content",
        "week_catalog",
        "transit",
    }
    refs = {f["factor_ref"] for f in body["factors"]}
    if body["state"] == "ready":
        assert refs and {c["factor_ref"] for c in body["content"]["claims"]} == refs
    else:
        assert body["content"] is None and refs == set()
    # Replay: a second read and a read after a cache-free restart-like second call are equal.
    for _ in range(2):
        assert week_client.get("/v1/week-note").json() == body


def test_the_note_does_not_change_when_the_week_turns_over_but_the_next_read_does(
    week_client: TestClient,
) -> None:
    _exact(week_client, "week-turn-1234567890-abc")
    sunday_last_second = datetime(2026, 12, 20, 16, 59, 58, tzinfo=UTC)
    monday_first_second = datetime(2026, 12, 20, 17, 0, 1, tzinfo=UTC)
    with time_machine.travel(sunday_last_second, tick=False):
        before = week_client.get("/v1/week-note").json()
    with time_machine.travel(monday_first_second, tick=False):
        after = week_client.get("/v1/week-note").json()
    assert before["week_start"] == "2026-12-14"
    assert after["week_start"] == "2026-12-21"
    assert after["chart_snapshot_id"] == before["chart_snapshot_id"]


def test_date_only_reader_is_never_given_moon_house_or_angle(week_client: TestClient) -> None:
    _date_only(week_client, "week-dateonly-1234567890-abc")
    response = week_client.get("/v1/week-note")
    assert response.status_code == 200
    body = response.json()
    assert body["precision"] == "date_only"
    # The date-only sky is not configured in this app, so, like the Daily, it says "not enough".
    assert body["state"] == "insufficient"
    assert body["content"] is None and body["factors"] == []
    text = response.text.lower()
    assert "moon" not in text.replace("insufficient", "") and "house" not in text


def test_two_guests_never_see_each_other_and_no_personal_value_leaks(
    tmp_path: Path,
) -> None:
    for client in _client(tmp_path, enabled=True):
        _exact(client, "week-owner-a-1234567890-abc")
        a = client.get("/v1/week-note")
        a_id = a.json()["chart_snapshot_id"]
        client.cookies.clear()
        _date_only(client, "week-owner-b-1234567890-abc")
        b = client.get("/v1/week-note")
        assert b.status_code == 200
        assert b.json()["chart_snapshot_id"] != a_id
        assert b.json()["precision"] == "date_only"
        payload = a.text + b.text
        assert leaked(payload, ["1990-01-01", "19:00", "vn-ho-chi-minh", "10.8", "106.7"]) == []
        keys = ("birth_date", "birth_time", "latitude", "longitude", "place", "mood", "token")
        assert not any(key in payload for key in keys)


def test_a_birth_correction_gives_a_new_snapshot_and_a_new_note(week_client: TestClient) -> None:
    headers = _exact(week_client, "week-change-1234567890-abc")
    before = week_client.get("/v1/week-note").json()
    changed = week_client.post(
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
    assert changed.status_code == 200, changed.text
    after = week_client.get("/v1/week-note").json()
    assert after["chart_snapshot_id"] != before["chart_snapshot_id"]
    assert before["precision"] == "exact" and after["precision"] == "approx"


def test_no_table_is_added_for_the_week_so_nothing_needs_erasing() -> None:
    names = set(Base.metadata.tables)
    assert not [name for name in names if name.startswith(("week", "week_note"))]


def test_week_reads_are_bounded_per_peer(frozen_admission_window: None) -> None:
    """A read rebuilds seven days of sky, so one peer is capped (abuse control, #1114)."""

    from fastapi import FastAPI

    from app.middleware.admission import AdmissionControlMiddleware

    app = FastAPI()

    @app.get("/v1/week-note")
    async def week() -> dict[str, str]:
        return {"ok": "1"}

    app.add_middleware(AdmissionControlMiddleware, window_seconds=60)
    with TestClient(app) as client, TestClient(app, client=("203.0.113.9", 50000)) as other:
        for _ in range(60):
            assert client.get("/v1/week-note").status_code == 200
        limited = client.get("/v1/week-note")
        assert limited.status_code == 429
        assert limited.headers["cache-control"] == "no-store"
        assert limited.json()["code"] == "ADMISSION_LIMITED"
        assert other.get("/v1/week-note").status_code == 200
