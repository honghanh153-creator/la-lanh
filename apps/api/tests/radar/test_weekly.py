""" "Hai bạn tuần này" (Hợp gu AL1 direction C, second half). Off by default.

Keeping a pair stores the other person's birth date beyond the 24-hour check, so it needs the
switch AND the owner's approval of the opt-in sentences; the card is built from the current sky
against both date-only charts, shows an initial only, and the pair is deletable.
"""

import sqlite3
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import CalculationConfig, ChartInput
from app.domains.birth.service import date_only_reduction
from app.domains.content.copy_approval import load_registry
from app.domains.radar import weekly
from app.main import create_app
from tests.radar.test_reading import FORBIDDEN, JARGON

ORIGIN = "http://127.0.0.1:5173"


def _chart(day: date):  # type: ignore[no-untyped-def]
    engine = NatalChartEngine()
    chart = engine.calculate_chart(
        ChartInput(
            utc_datetime=datetime(day.year, day.month, day.day, 5, tzinfo=UTC),
            latitude=21.0285,
            longitude=105.8542,
        ),
        CalculationConfig.western_recommended(),
    )
    return engine, date_only_reduction(chart)


@pytest.fixture
def approved(monkeypatch: pytest.MonkeyPatch) -> None:
    registry = load_registry()
    monkeypatch.setattr(
        weekly,
        "approved_copy",
        lambda entry_id: registry[entry_id].text if entry_id in registry else None,
    )


def test_every_line_is_registered_and_plain() -> None:
    """Reading lines wait for Codex; the three opt-in sentences are owner-approved (AQ1, 21.11)."""

    registry = load_registry()
    for entry_id in weekly.registry_ids():
        entry = registry[entry_id]
        if entry_id.startswith("privacy."):
            assert (entry.category, entry.status, entry.approver, entry.date) == (
                "privacy",
                "approved",
                "owner",
                "2026-11-21",
            )
        else:
            assert (entry.category, entry.status) == ("reading", "pending")
        low = entry.text.lower()
        assert not [term for term in JARGON if term in low], entry.text
        assert not [term for term in FORBIDDEN if term in low], entry.text
    assert weekly.weekly_sentences() == {
        "optin-label": "Giữ cặp này để mỗi tuần xem hai bạn tuần này.",
        "optin-help": registry["privacy.radar.weekly.optin-help"].text,
        "home-note": "Chỉ hiện chữ cái đầu của tên. Bấm tắt là xoá luôn cặp này.",
    }


def test_week_starts_on_monday_and_the_card_is_deterministic() -> None:
    assert weekly.week_start(date(2026, 11, 20)) == date(2026, 11, 16)
    engine, a = _chart(date(1994, 3, 12))
    _, b = _chart(date(1996, 7, 21))
    first = weekly.weekly_hits(engine, (a, b), date(2026, 11, 16))
    assert first == weekly.weekly_hits(engine, (a, b), date(2026, 11, 16))
    assert all(tone in {"easy", "watch"} and orb <= weekly.ORB for tone, orb in first.values())


@pytest.mark.usefixtures("approved")
def test_card_names_no_date_and_never_guesses() -> None:
    card = weekly.card_for(
        {"communication": ("easy", 1.0), "pace": ("watch", 0.5)}, date(2026, 11, 16)
    )
    assert card is not None
    assert card.easy == "Tuần này dễ: nói chuyện và chốt kế hoạch cùng nhau."
    assert card.watch == "Dễ vướng: vội vàng, nói nhanh hơn nghĩ."
    assert card.try_line == "Thử: chia việc thành phần nhỏ và nói rõ ai làm phần nào."
    quiet = weekly.card_for({}, date(2026, 11, 16))
    assert quiet is not None and quiet.quiet and quiet.easy is None


def test_nothing_shows_while_lines_are_pending() -> None:
    assert weekly.card_for({"communication": ("easy", 1.0)}, date(2026, 11, 16)) is None


def _client(path: Path, *, on: bool) -> TestClient:
    app = create_app(
        Settings(
            environment="test",
            database_url=f"sqlite+aiosqlite:///{path}",
            cors_origins=[cast(Any, ORIGIN)],
            guest_cookie_secure=False,
            radar_weekly_pairs=on,
        )
    )
    return TestClient(app, base_url=ORIGIN)


def _owner(client: TestClient) -> dict[str, str]:
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": "radar-weekly-owner-1234567890",
        },
    )
    headers = {"Origin": ORIGIN, "X-CSRF-Token": str(guest.json()["csrf_token"])}
    client.post("/v1/birth-profile", headers=headers, json={"birth_date": "1994-03-12"})
    client.post(
        "/v1/birth-profile/supplement",
        headers=headers,
        json={
            "birth_time_mode": "exact",
            "birth_time_local": "08:15",
            "place_id": "vn-hanoi",
            "consent_version": "birth-profile-deep-v1",
        },
    )
    assert client.post("/v1/identity/claim", headers=headers).status_code == 200
    return headers


CHECK = {
    "recipient_label": "Mèo Hoang",
    "context": "partner",
    "birth_date": "1996-07-21",
    "birth_time_mode": "unknown",
    "place_id": "vn-hanoi",
    "consent_version": "radar-authorized-input-v1",
    "authorization_attested": True,
}


def test_switched_off_keeps_nothing(tmp_path: Path) -> None:
    database = tmp_path / "off.db"
    with _client(database, on=False) as client:
        headers = _owner(client)
        options = client.get("/v1/public/radar/consent-options").json()
        assert options["weekly"] is False and options["weekly_sentences"] == {}
        refused = client.post(
            "/v1/radar/private-checks", headers=headers, json={**CHECK, "keep_weekly": True}
        )
        assert refused.status_code == 422
        # The list answers an owner even while off (so a stored pair could be turned off); it
        # is empty because nothing was kept.
        listed = client.get("/v1/radar/weekly")
        assert listed.status_code == 200 and listed.json()["items"] == []
        assert TestClient(client.app, base_url=ORIGIN).get("/v1/radar/weekly").status_code == 404
        with sqlite3.connect(database) as connection:
            assert connection.execute("SELECT COUNT(*) FROM radar_weekly_pairs").fetchone()[0] == 0


def test_switch_alone_does_not_open_it(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(weekly, "approved_copy", lambda entry_id: None)
    with _client(tmp_path / "switch.db", on=True) as client:
        assert cast(FastAPI, client.app).state.radar_service.weekly_enabled is False
        assert client.get("/v1/public/radar/consent-options").json()["weekly"] is False


@pytest.mark.usefixtures("approved")
def test_kept_pair_shows_an_initial_only_and_is_deletable(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import app.domains.radar.service as service_module

    registry = load_registry()
    sentences = {key: registry[f"privacy.radar.weekly.{key}"].text for key in weekly.PRIVACY_KEYS}
    monkeypatch.setattr(service_module, "weekly_sentences", lambda: sentences)
    import app.api.v1.routes.radar as routes

    monkeypatch.setattr(routes, "weekly_sentences", lambda: sentences)
    database = tmp_path / "on.db"
    with _client(database, on=True) as client:
        headers = _owner(client)
        options = client.get("/v1/public/radar/consent-options").json()
        assert options["weekly"] is True and set(options["weekly_sentences"]) == set(sentences)

        made = client.post(
            "/v1/radar/private-checks", headers=headers, json={**CHECK, "keep_weekly": True}
        )
        assert made.status_code == 200
        plain = client.post(
            "/v1/radar/private-checks",
            headers=headers,
            json={**CHECK, "recipient_label": "Ai khác", "birth_date": "1990-01-01"},
        )
        assert plain.status_code == 200  # not kept: the default is No

        listed = client.get("/v1/radar/weekly")
        assert listed.status_code == 200
        assert listed.headers["cache-control"].startswith("no-store")
        items = listed.json()["items"]
        assert len(items) == 1
        item = items[0]
        assert item["initial"] == "M." and item["context"] == "partner"
        assert item["easy"] or item["watch"] or item["quiet"]
        for raw in ("1996", "Mèo", "Hoang", "vn-hanoi"):
            assert raw not in listed.text

        with sqlite3.connect(database) as connection:
            stored = connection.execute(
                "SELECT birth_date_ciphertext, label_ciphertext FROM radar_weekly_pairs"
            ).fetchone()
        assert "1996" not in stored[0] and "Mèo" not in stored[1]

        stranger = TestClient(client.app, base_url=ORIGIN)
        assert stranger.get("/v1/radar/weekly").status_code == 404
        assert client.delete(f"/v1/radar/weekly/{item['id']}", headers=headers).status_code == 204
        assert client.get("/v1/radar/weekly").json()["items"] == []
        with sqlite3.connect(database) as connection:
            assert connection.execute("SELECT COUNT(*) FROM radar_weekly_pairs").fetchone()[0] == 0


def _open(monkeypatch: pytest.MonkeyPatch) -> None:
    """The three opt-in sentences count as approved; the reading lines keep their real status."""

    import app.api.v1.routes.radar as routes
    import app.domains.radar.service as service_module

    registry = load_registry()
    sentences = {key: registry[f"privacy.radar.weekly.{key}"].text for key in weekly.PRIVACY_KEYS}
    monkeypatch.setattr(service_module, "weekly_sentences", lambda: sentences)
    monkeypatch.setattr(routes, "weekly_sentences", lambda: sentences)


LINES = ("easy", "watch", "try_line", "quiet")


def test_pair_stays_listed_and_deletable_while_reading_lines_are_pending(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Opt-in sentences approved, reading lines still pending: a pair can be stored, so its
    # owner must still see it and be able to delete it.
    _open(monkeypatch)
    database = tmp_path / "pending.db"
    with _client(database, on=True) as client:
        headers = _owner(client)
        made = client.post(
            "/v1/radar/private-checks", headers=headers, json={**CHECK, "keep_weekly": True}
        )
        assert made.status_code == 200
        items = client.get("/v1/radar/weekly").json()["items"]
        assert len(items) == 1 and items[0]["initial"] == "M."
        assert all(items[0][line] is None for line in LINES)
        assert (
            client.delete(f"/v1/radar/weekly/{items[0]['id']}", headers=headers).status_code == 204
        )
        with sqlite3.connect(database) as connection:
            assert connection.execute("SELECT COUNT(*) FROM radar_weekly_pairs").fetchone()[0] == 0


@pytest.mark.usefixtures("approved")
def test_pair_stays_listed_and_deletable_without_a_chart_or_with_the_switch_off(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.domains.birth.errors import BirthDomainError

    _open(monkeypatch)
    database = tmp_path / "closed.db"
    with _client(database, on=True) as client:
        headers = _owner(client)
        made = client.post(
            "/v1/radar/private-checks", headers=headers, json={**CHECK, "keep_weekly": True}
        )
        assert made.status_code == 200
        service = cast(FastAPI, client.app).state.radar_service
        first = client.get("/v1/radar/weekly").json()["items"]
        assert len(first) == 1 and any(first[0][line] for line in LINES)

        async def no_chart(*args: object, **kwargs: object) -> None:
            raise BirthDomainError

        with monkeypatch.context() as patch:
            patch.setattr(service._birth, "date_only_chart_for", no_chart)
            items = client.get("/v1/radar/weekly").json()["items"]
            assert [item["id"] for item in items] == [first[0]["id"]]
            assert all(items[0][line] is None for line in LINES)

        monkeypatch.setattr(service, "_weekly_pairs", False)  # the switch is closed again
        assert client.get("/v1/public/radar/consent-options").json()["weekly"] is False
        items = client.get("/v1/radar/weekly").json()["items"]
        assert [item["id"] for item in items] == [first[0]["id"]]
        assert all(items[0][line] is None for line in LINES)
        for raw in ("1996", "Mèo", "Hoang"):
            assert raw not in client.get("/v1/radar/weekly").text
        assert (
            client.delete(f"/v1/radar/weekly/{first[0]['id']}", headers=headers).status_code == 204
        )
        assert client.get("/v1/radar/weekly").json()["items"] == []
        with sqlite3.connect(database) as connection:
            assert connection.execute("SELECT COUNT(*) FROM radar_weekly_pairs").fetchone()[0] == 0
