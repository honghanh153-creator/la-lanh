"""US-30 AC-LC-07 (#1275): machine canary for the reading angle on the server side.

A person opens the reading from one angle, then does everything that follows it. Only the private
POST of the reading may name the angle. Every other answer (body and headers), request address and
log line is searched. The last test leaks on purpose, so a detector that sees nothing turns red.
"""

import json
import logging
from typing import Any

import pytest
from fastapi.responses import JSONResponse

from app.api.v1.routes import daily_notes
from tests.daily.test_lens_not_needed import _client, _exact_time_reader

CANARY = "relationships"
OTHER = "self_care"
CONSENT = "action-experiment-v1"
_REAL_RESPONSE = daily_notes._experiment_response


def _named_in(value: Any) -> bool:
    """A field that carries an angle, or a value that is the canary angle itself."""

    if isinstance(value, dict):
        if value.get("background_lens") is not None:
            return True
        return any(_named_in(item) for item in value.values())
    if isinstance(value, list):
        return any(_named_in(item) for item in value)
    return bool(value == CANARY)


def _leaks(answers: list[Any], logs: str) -> set[str]:
    found: set[str] = set()
    for answer in answers:
        if answer.content and _named_in(answer.json()):
            found.add("body")
        headers = str(dict(answer.headers))
        if CANARY in headers or "background_lens" in headers:
            found.add("headers")
        url = str(answer.request.url)
        if CANARY in url or "background_lens" in url:
            found.add("url")
    if CANARY in logs or "background_lens" in logs:
        found.add("log")
    return found


def _read(client: Any, headers: dict[str, str], lens: str) -> dict[str, Any]:
    response = client.post(
        "/v1/daily-note/context", json={"background_lens": lens}, headers=headers
    )
    assert response.status_code == 200
    active: dict[str, Any] = response.json()["active"]
    return active


def _after_the_reading(client: Any, key: str) -> list[Any]:
    headers, note_id = _exact_time_reader(client, key)
    active = _read(client, headers, CANARY)
    url = f"/v1/daily-note/{note_id}/experiment"
    body = {
        "revision_id": active["revision_id"],
        "action_key": active["experiment"]["action_key"],
        "consent_version": CONSENT,
    }
    kept = client.put(url, json=body, headers=headers)
    assert kept.status_code == 200
    held = client.get("/v1/daily-note/experiment")
    # What an older app still sends, and two requests the server refuses.
    older = client.put(url, json={**body, "background_lens": CANARY}, headers=headers)
    assert older.status_code == 200
    refused = client.put(url, json={**body, "background_lens": "energy"}, headers=headers)
    assert refused.status_code == 404
    invalid = client.put(url, json={**body, "action_key": CANARY}, headers=headers)
    assert invalid.status_code == 422
    outcome = client.post(
        "/v1/daily-note/experiment/outcome",
        json={
            "experiment_id": kept.json()["id"],
            "expected_version": kept.json()["version"],
            "outcome": "helpful",
        },
        headers=headers,
    )
    assert outcome.status_code == 200
    feedback = client.put(
        f"/v1/daily-note/{note_id}/resonance",
        json={
            "choice": "hit",
            "consent_version": "reading-resonance-v1",
            "revision_id": active["revision_id"],
            "background_lens": CANARY,
        },
        headers=headers,
    )
    assert feedback.status_code == 200
    return [
        kept,
        held,
        older,
        refused,
        invalid,
        outcome,
        feedback,
        client.get("/v1/daily-note/resonance"),
        client.get("/v1/daily-note/experiment"),
        client.get("/v1/daily-note"),
    ]


def test_the_angle_stays_inside_the_private_reading_request(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    with _client() as client:
        answers = _after_the_reading(client, "lens-canary-clean-123456")

    assert _leaks(answers, caplog.text) == set()


def test_choosing_an_angle_still_changes_what_is_read_and_kept() -> None:
    with _client() as client:
        headers, _ = _exact_time_reader(client, "lens-canary-control-1234")
        first = _read(client, headers, CANARY)
        second = _read(client, headers, OTHER)

    assert first["revision_id"] != second["revision_id"]
    assert first["experiment"]["action"] != second["experiment"]["action"]


@pytest.mark.parametrize("surface", ["body", "headers", "log"])
def test_the_canary_turns_red_on_a_deliberate_leak(
    surface: str, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO)

    def leaking(record: Any) -> Any:
        payload = json.loads(_REAL_RESPONSE(record).model_dump_json())
        angle = record.background_lens.value
        if surface == "body":
            payload["background_lens"] = angle
        if surface == "log":
            daily_notes.logger.info("kept angle=%s", angle)
        return JSONResponse(payload, headers={"X-Angle": angle} if surface == "headers" else {})

    monkeypatch.setattr(daily_notes, "_experiment_response", leaking)
    with _client() as client:
        answers = _after_the_reading(client, "lens-canary-leak-1234567")

    assert _leaks(answers, caplog.text) == {surface}
