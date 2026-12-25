"""The header the reader's device sends and the id the card answers with (W1, #626)."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, date, datetime, timedelta
from typing import Any, cast

import pytest
import time_machine
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.readings.companion import COMPANION_ISSUE_LINES
from app.domains.readings.companion_pool import AUTHORED_PAIR, extra_pairs_by_issue
from app.domains.readings.line_memory import LINE_MEMORY_HEADER
from app.main import create_app

ORIGIN = "http://127.0.0.1:5173"
NOON = datetime(2026, 12, 25, 5, 0, tzinfo=UTC)  # noon in Ho Chi Minh City


def _app(on: bool) -> Any:
    return create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            daily_variety_from=date(2026, 1, 1),  # the per-person rotation, as in production
            daily_la_line_memory=on,
        )
    )


@contextmanager
def _reader(
    on: bool, *, raise_server_exceptions: bool = True
) -> Iterator[tuple[TestClient, dict[str, str]]]:
    """A made-up reader with a birth date only."""

    with TestClient(
        _app(on), base_url=ORIGIN, raise_server_exceptions=raise_server_exceptions
    ) as client:
        guest = client.post(
            "/v1/guest-sessions",
            json={
                "consent_version": "birth-profile-v1",
                "purpose": "birth_profile_basic",
                "idempotency_key": f"la-line-memory-{on}-1234567890",
            },
        )
        assert guest.status_code in (200, 201), guest.text
        headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
        profile = client.post(
            "/v1/birth-profile", json={"birth_date": "1998-04-12"}, headers=headers
        )
        assert profile.status_code == 200, profile.text
        yield client, headers


def _active(client: TestClient, memory: str | None) -> dict[str, Any]:
    note = client.get("/v1/daily-note", headers={LINE_MEMORY_HEADER: memory} if memory else {})
    assert note.status_code == 200, note.text
    active = note.json()["reading_projection"]["active"]
    assert isinstance(active, dict)
    return active


def test_while_off_the_response_says_nothing_about_the_line() -> None:
    with time_machine.travel(NOON, tick=True), _reader(False) as (client, _):
        assert "la_line" not in client.get("/v1/daily-note").text


def test_the_card_tells_its_pair_and_the_next_one_differs() -> None:
    """Every day of a fortnight, with the pairs the owner approved."""

    deep = set(extra_pairs_by_issue())
    memory: dict[str, str] = {}
    changed = 0
    with time_machine.travel(NOON, tick=True) as clock, _reader(True) as (client, _):
        for day in range(14):
            clock.move_to(NOON + timedelta(days=day))
            header = ",".join(f"{issue}={pair}" for issue, pair in memory.items())
            line = _active(client, header or None)["la_line"]
            before = memory.get(line["issue"])
            if line["issue"] in deep:
                assert line["pair"] != before
                changed += before is not None
            else:
                assert line["pair"] == AUTHORED_PAIR
            # Opened again the same day, now with this card's own id in the memory: no step.
            memory[line["issue"]] = line["pair"]
            header = ",".join(f"{issue}={pair}" for issue, pair in memory.items())
            assert _active(client, header)["la_line"] == line
    assert changed > 0


def test_the_context_card_reads_the_same_header() -> None:
    with time_machine.travel(NOON, tick=True), _reader(True) as (client, headers):

        def context(memory: str) -> Any:
            response = client.post(
                "/v1/daily-note/context",
                json={"background_lens": "work"},
                headers={**headers, LINE_MEMORY_HEADER: memory},
            )
            assert response.status_code == 200, response.text
            return response.json()["active"]["la_line"]

        every = ",".join(f"{issue}={AUTHORED_PAIR}" for issue in COMPANION_ISSUE_LINES)
        line = context(every)
        if line["issue"] in extra_pairs_by_issue():
            assert line["pair"] != AUTHORED_PAIR
        assert context(f"{line['issue']}={line['pair']}") == line


@pytest.mark.parametrize("memory", ["not a memory", "a=b,a=b", "x" * 5000, "%0a=1"])
def test_a_bad_header_is_ignored(memory: str) -> None:
    with time_machine.travel(NOON, tick=True), _reader(True) as (client, _):
        assert _active(client, memory)["la_line"]["pair"]


def test_the_header_never_reaches_a_log(
    caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    pair = next(pairs[0].pair for pairs in extra_pairs_by_issue().values())
    issue = pair.split(".")[2]
    marks = ("not-a-known-issue", pair)
    header = f"{issue}={pair},{marks[0]}={AUTHORED_PAIR}"
    caplog.set_level(logging.DEBUG)
    # A server error comes back as a 500 answer, as in production, instead of failing the test.
    reader = _reader(True, raise_server_exceptions=False)
    with time_machine.travel(NOON, tick=True), reader as (client, _):
        _active(client, header)
        _active(client, f"{header},broken")

        async def broken(*_: object, line_memory: object = None, **__: object) -> None:
            raise RuntimeError(f"reading failed with {line_memory}")

        service = cast(Any, client.app).state.reading_application_service
        monkeypatch.setattr(service, "project", broken)
        failed = client.get("/v1/daily-note", headers={LINE_MEMORY_HEADER: header})
        assert failed.status_code == 500
        assert not any(mark in failed.text for mark in marks)
    ours = [record for record in caplog.records if not record.name.startswith("httpx")]
    for record in ours:
        assert not any(mark in record.getMessage() for mark in marks), record.name


def test_the_browser_may_send_the_header() -> None:
    with TestClient(_app(False), base_url=ORIGIN) as client:
        preflight = client.options(
            "/v1/daily-note",
            headers={
                "Origin": ORIGIN,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": LINE_MEMORY_HEADER,
            },
        )
    assert preflight.status_code == 200
    assert LINE_MEMORY_HEADER.lower() in preflight.headers["access-control-allow-headers"].lower()
