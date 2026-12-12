"""Concurrent reads of the Note Tuần (US-26 AC-W06; #1114 AC1 replay and AC4 stale controls).

The week is never stored: it is rebuilt from (owner, week, chart snapshot, versions). So "one
snapshot, never two, never a mixed one" has to hold for reads that overlap in time. These tests go
through the real route with overlapping requests, and through the real engine with a cold cache,
and compare every answer against a sequential baseline.
"""

from __future__ import annotations

import json
from asyncio import to_thread
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from threading import Barrier
from typing import Any
from uuid import UUID

import pytest
import time_machine
from fastapi.testclient import TestClient

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import ChartInput
from app.domains.readings.week_note import (
    SkyReader,
    WeekNote,
    build_week,
)
from tests.week_note.test_week_note_api import NOON, _client, _date_only, _exact

WORKERS = 8
OWNER = UUID(int=11)
SNAPSHOT = UUID(int=12)
KEY = b"k" * 32


@pytest.fixture
def week_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from _client(tmp_path, enabled=True)


@pytest.fixture(autouse=True)
def _frozen_clock() -> Iterator[None]:
    # A frozen clock: every overlapping read belongs to the same week, so any difference between
    # two answers is a real defect and not a week turning over.
    with time_machine.travel(NOON, tick=False):
        yield


def _overlap[T](jobs: list[Callable[[], T]]) -> list[T]:
    """Run every job at once: all threads wait at one barrier, then start together."""

    barrier = Barrier(len(jobs))

    def start(job: Callable[[], T]) -> T:
        barrier.wait(timeout=30)
        return job()

    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        futures = [pool.submit(start, job) for job in jobs]
        return [future.result(timeout=120) for future in futures]


def _cookie_of(client: TestClient) -> str:
    value = client.cookies.get("la_lanh_guest")
    assert value
    return value


def _get_as(client: TestClient, cookie: str) -> tuple[int, dict[str, Any], str]:
    response = client.get("/v1/week-note", headers={"Cookie": f"la_lanh_guest={cookie}"})
    return response.status_code, response.json(), response.headers["cache-control"]


def _canonical(body: dict[str, Any]) -> str:
    return json.dumps(body, sort_keys=True, ensure_ascii=False)


def test_overlapping_reads_of_one_owner_replay_exactly_one_note(week_client: TestClient) -> None:
    _exact(week_client, "race-one-owner-1234567890-abc")
    cookie = _cookie_of(week_client)
    week_client.cookies.clear()
    baseline_status, baseline, _ = _get_as(week_client, cookie)
    assert baseline_status == 200, baseline

    answers = _overlap([lambda: _get_as(week_client, cookie) for _ in range(WORKERS)])

    assert {status for status, _, _ in answers} == {200}
    assert {cache for _, _, cache in answers} == {"no-store, max-age=0"}
    # One snapshot, byte for byte: the same chart snapshot, factors, claims and versions.
    assert {_canonical(body) for _, body, _ in answers} == {_canonical(baseline)}


def test_overlapping_reads_of_two_owners_are_never_mixed(week_client: TestClient) -> None:
    _exact(week_client, "race-owner-a-1234567890-abc")
    exact_cookie = _cookie_of(week_client)
    week_client.cookies.clear()
    _date_only(week_client, "race-owner-b-1234567890-abc")
    date_only_cookie = _cookie_of(week_client)
    week_client.cookies.clear()
    expected = {
        cookie: _get_as(week_client, cookie)[1] for cookie in (exact_cookie, date_only_cookie)
    }
    assert (
        expected[exact_cookie]["chart_snapshot_id"]
        != expected[date_only_cookie]["chart_snapshot_id"]
    )
    assert expected[exact_cookie]["precision"] == "exact"
    assert expected[date_only_cookie]["precision"] == "date_only"

    cookies = [exact_cookie, date_only_cookie] * (WORKERS // 2)
    answers = _overlap([partial(_get_as, week_client, cookie) for cookie in cookies])

    for cookie, (status, body, _) in zip(cookies, answers, strict=True):
        assert status == 200
        assert _canonical(body) == _canonical(expected[cookie])


def test_a_birth_correction_that_lands_during_a_build_never_serves_the_old_note(
    week_client: TestClient,
) -> None:
    """The correction is applied after the snapshot was read and before the build returns.

    The route must refuse (never answer 200 with the superseded snapshot), and the next read must
    be the whole new note. The write goes through the real API while the build is awaiting, so it
    is a real interleaving and not a mock of the check."""

    headers = _exact(week_client, "race-correct-1234567890-abc")
    old = week_client.get("/v1/week-note").json()
    assert old["precision"] == "exact"
    service = week_client.app.state.week_note_service  # type: ignore[attr-defined]
    real_read = service.read
    corrections: list[int] = []

    def correct() -> int:
        return week_client.post(
            "/v1/birth-profile/supplement",
            json={
                "birth_time_mode": "approx_window",
                "birth_time_local": None,
                "approx_window": "dawn",
                "place_id": "vn-ho-chi-minh",
                "consent_version": "birth-profile-deep-v1",
            },
            headers=headers,
        ).status_code

    async def read_then_correct(snapshot: Any, now: datetime) -> WeekNote:
        note: WeekNote = await real_read(snapshot, now)
        if not corrections:
            corrections.append(await to_thread(correct))
        return note

    service.read = read_then_correct
    try:
        raced = week_client.get("/v1/week-note")
    finally:
        service.read = real_read
    assert corrections == [200]
    assert raced.status_code != 200, raced.text
    assert raced.headers["cache-control"] == "no-store, max-age=0"
    assert old["chart_snapshot_id"] not in raced.text
    settled = [week_client.get("/v1/week-note").json() for _ in range(3)]
    assert {note["precision"] for note in settled} == {"approx"}
    assert {note["chart_snapshot_id"] for note in settled}.isdisjoint({old["chart_snapshot_id"]})
    assert len({_canonical(note) for note in settled}) == 1


def _read_week(engine: NatalChartEngine, day: datetime, owner: UUID) -> WeekNote:
    chart = engine.calculate_chart(
        ChartInput(
            utc_datetime=datetime(1990, 1, 1, 12, 0, tzinfo=UTC),
            latitude=10.8,
            longitude=106.7,
        )
    )
    sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)
    return build_week(
        chart,
        chart_snapshot_id=SNAPSHOT,
        owner_scope=owner,
        local_date=day.date(),
        sky=sky,
        variety_key=KEY,
        date_only_sky_from=None,
    )


def test_overlapping_builds_on_a_cold_engine_equal_the_sequential_ones() -> None:
    """The real sky engine behind a cold cache, in parallel threads, for two different weeks and
    two owners: every build equals the same build made alone."""

    cases = [
        (datetime(2026, 12, 16, tzinfo=UTC), OWNER),
        (datetime(2026, 12, 23, tzinfo=UTC), OWNER),
        (datetime(2026, 12, 16, tzinfo=UTC), UUID(int=13)),
        (datetime(2027, 3, 3, tzinfo=UTC), UUID(int=13)),
    ]
    alone = [_read_week(NatalChartEngine(), day, owner) for day, owner in cases]
    shared = NatalChartEngine()
    together = _overlap([partial(_read_week, shared, day, owner) for day, owner in cases * 2])
    for built, expected in zip(together, alone * 2, strict=True):
        assert built == expected
