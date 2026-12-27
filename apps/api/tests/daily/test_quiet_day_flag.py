"""The `quiet_day` flag on the Daily note (US-03 section 26, AC-QUIET-03, AC-QUIET-11)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest
import time_machine
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

ORIGIN = "http://127.0.0.1:5173"
# Noon in Ho Chi Minh City (05:00 UTC): a Sunday and a Monday.
SUNDAY = datetime(2026, 6, 14, 5, 0, tzinfo=UTC)
MONDAY = datetime(2026, 6, 15, 5, 0, tzinfo=UTC)


def _app(quiet_days: bool) -> Any:
    return create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            daily_quiet_days=quiet_days,
        )
    )


def _daily_note_text(*, quiet_days: bool) -> str:
    """The raw bytes of the Daily note response, as the browser receives them."""

    with TestClient(_app(quiet_days), base_url=ORIGIN) as client:
        guest = client.post(
            "/v1/guest-sessions",
            json={
                "consent_version": "birth-profile-v1",
                "purpose": "birth_profile_basic",
                "idempotency_key": f"quiet-day-bytes-{quiet_days}-1234567890",
            },
        )
        assert guest.status_code in (200, 201), guest.text
        headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
        profile = client.post(
            "/v1/birth-profile", json={"birth_date": "1998-04-12"}, headers=headers
        )
        assert profile.status_code == 200, profile.text
        note = client.get("/v1/daily-note")
        assert note.status_code == 200, note.text
        return note.text


def _active_reading(*, quiet_days: bool) -> dict[str, Any]:
    with TestClient(_app(quiet_days), base_url=ORIGIN) as client:
        guest = client.post(
            "/v1/guest-sessions",
            json={
                "consent_version": "birth-profile-v1",
                "purpose": "birth_profile_basic",
                "idempotency_key": f"quiet-day-flag-{quiet_days}-1234567890",
            },
        )
        assert guest.status_code in (200, 201), guest.text
        headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
        profile = client.post(
            "/v1/birth-profile", json={"birth_date": "1998-04-12"}, headers=headers
        )
        assert profile.status_code == 200, profile.text
        note = client.get("/v1/daily-note")
        assert note.status_code == 200, note.text
        active: dict[str, Any] = note.json()["reading_projection"]["active"]
        return active


def _copy(approved: bool) -> Any:
    """Stand in for the copy store: both quiet-day sentences approved, or both still pending."""

    return lambda entry_id: "Câu thử" if approved else None


@pytest.mark.parametrize(("moment", "expected"), [(SUNDAY, True), (MONDAY, False)])
def test_on_the_server_sends_the_day_s_answer(
    moment: datetime, expected: bool, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.domains.readings.quiet_copy.approved_copy", _copy(True))
    with time_machine.travel(moment, tick=True):
        active = _active_reading(quiet_days=True)
    assert active["quiet_day"] is expected


@pytest.mark.parametrize("moment", [SUNDAY, MONDAY])
@pytest.mark.parametrize("only_pending", ["web.action.quiet.line", "web.action.quiet.open", None])
def test_on_but_copy_pending_the_note_is_as_before(
    moment: datetime, only_pending: str | None, monkeypatch: pytest.MonkeyPatch
) -> None:
    """AC-QUIET-10: while either sentence is pending no unapproved text can reach anyone, even
    with the setting on. The field is absent, so the page is exactly as it was before section 26."""

    def approved(entry_id: str) -> str | None:
        pending = only_pending is None or entry_id == only_pending
        return None if pending else "Câu thử"

    monkeypatch.setattr("app.domains.readings.quiet_copy.approved_copy", approved)
    with time_machine.travel(moment, tick=True):
        text = _daily_note_text(quiet_days=True)
    assert "quiet_day" not in text


@pytest.mark.parametrize("moment", [SUNDAY, MONDAY])
def test_off_the_note_carries_no_answer_at_all(moment: datetime) -> None:
    """AC-QUIET-11: with the setting off the reading is as it was before section 26."""

    with time_machine.travel(moment, tick=True):
        active = _active_reading(quiet_days=False)
    assert active.get("quiet_day") is None


@pytest.mark.parametrize("moment", [SUNDAY, MONDAY])
def test_off_the_response_has_no_quiet_day_key_at_all(moment: datetime) -> None:
    """AC-QUIET-11: the key is absent, not null: the bytes are as before section 26."""

    with time_machine.travel(moment, tick=True):
        text = _daily_note_text(quiet_days=False)
    assert "quiet_day" not in text


def test_the_reading_serializes_to_the_same_bytes_with_the_field_left_out() -> None:
    """The model-level byte comparison: an absent flag adds nothing, in JSON or in a dict."""

    from app.domains.readings.models import ReadingContentProjection

    fields = ReadingContentProjection.model_fields
    assert fields["quiet_day"].default is None
    blank: dict[str, Any] = {name: None for name in fields}
    sample = ReadingContentProjection.model_construct(**blank)
    with_flag_absent = sample.model_dump_json()
    assert "quiet_day" not in with_flag_absent
    assert with_flag_absent == sample.model_dump_json(exclude={"quiet_day"})
    assert "quiet_day" not in sample.model_dump(mode="json")
    # Present, it is a plain boolean in the same place as every other flag.
    sample_on = sample.model_copy(update={"quiet_day": True})
    assert '"quiet_day":true' in sample_on.model_dump_json()
    sample_false = sample.model_copy(update={"quiet_day": False})
    assert '"quiet_day":false' in sample_false.model_dump_json()
