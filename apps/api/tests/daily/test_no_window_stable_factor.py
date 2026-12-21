"""#1117 AC2 (US-06 AC05/06, US-07 AC14): the honest fallback when no birth time is precise enough.

Synthetic birth dates only. A person without a precise birth time must not be read a Sun sign that
the birth window could change: the daily note serves another topic and says why through
``fallback_reason = no_window_stable_factor``. The calls go through the real birth service, the real
chart engine, ``DailyNoteService.today`` and the real ``GET /v1/daily-note`` route; only the daily
storage is in memory (the Postgres-backed storage is covered by the existing daily suites in CI).
"""

from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime
from typing import cast
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.astro.models import (
    BodyName,
    BodyPosition,
    EngineProvenance,
    HouseSystem,
    NatalChart,
    TimePrecision,
    ZodiacSign,
)
from app.domains.content import copy_approval
from app.domains.daily import postgres
from app.domains.daily import service as daily_service_module
from app.domains.daily.models import DailyNoteRecord, FallbackReason, SourceLevel
from app.domains.daily.service import (
    NEUTRAL_CONTEXT_LABEL,
    NO_WINDOW_STABLE_FACTOR_COPY_ID,
    DailyNoteService,
    _snapshot_for,
)
from app.domains.daily.tables import DailyNoteRow
from app.domains.daily.window_reliability import birth_window_half_width_days
from app.infrastructure.crypto import AesGcmEnvelopeCipher, StaticDataKeyProvider
from app.main import create_app
from tests.birth.test_birth_api import (
    MemoryBirthRepository,
    birth_client,
    birth_repository,
    create_guest,
)
from tests.content import copy_state

__all__ = ["birth_client", "birth_repository"]

PLAN_SENTENCE = (
    "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."
)
# The Sun enters Aries on this date: any birth window of this civil date straddles the boundary.
CUSP_DATE = "1990-03-21"
# Mid-sign Sun: every window holds.
SAFE_DATE = "1990-09-01"


class MemoryDailyRepository:
    def __init__(self) -> None:
        self.rows: dict[tuple[UUID, object], DailyNoteRecord] = {}

    async def get_or_create(self, record: DailyNoteRecord) -> DailyNoteRecord:
        return self.rows.setdefault((record.guest_id, record.note_date), record)

    async def find(self, guest_id: UUID, note_id: UUID) -> DailyNoteRecord | None:
        return next((r for r in self.rows.values() if r.id == note_id), None)


@pytest.fixture(autouse=True)
def _plan_sentence_pending(monkeypatch: pytest.MonkeyPatch) -> None:
    """Every API case here runs on an explicit pending registry, whatever the checked-in one says,
    so a valid Codex approval cannot change the label these cases assert (#1356). The approved
    cases below substitute their own registry afterwards."""

    copy_state.use_registry(
        monkeypatch, copy_state.registry_with_pending([NO_WINDOW_STABLE_FACTOR_COPY_ID])
    )


@pytest.fixture
def daily_client(
    birth_client: TestClient, birth_repository: MemoryBirthRepository
) -> Iterator[TestClient]:
    state = birth_client.app.state  # type: ignore[attr-defined]
    state.daily_note_service = DailyNoteService(
        MemoryDailyRepository(), birth_repository, state.astro_engine, no_window_stable_factor=True
    )
    state.reading_application_service = None
    yield birth_client


@pytest.fixture
def daily_client_flag_off(
    birth_client: TestClient, birth_repository: MemoryBirthRepository
) -> Iterator[TestClient]:
    """The service as ``create_app`` wires it with the default settings: the switch is off."""
    state = birth_client.app.state  # type: ignore[attr-defined]
    state.daily_note_service = DailyNoteService(
        MemoryDailyRepository(), birth_repository, state.astro_engine
    )
    state.reading_application_service = None
    yield birth_client


def _profile(
    client: TestClient,
    birth_date: str,
    *,
    mode: str | None = None,
    window: str | None = None,
    time_local: str | None = None,
    place_id: str | None = "vn-ho-chi-minh",
) -> None:
    headers = {"Origin": "http://127.0.0.1:5173", "X-CSRF-Token": create_guest(client)}
    posted = client.post("/v1/birth-profile", json={"birth_date": birth_date}, headers=headers)
    assert posted.status_code == 200, posted.text
    if mode is None:
        return
    supplement = client.post(
        "/v1/birth-profile/supplement",
        json={
            "birth_time_mode": mode,
            "birth_time_local": time_local,
            "approx_window": window,
            "place_id": place_id,
            "consent_version": "birth-profile-deep-v1",
        },
        headers=headers,
    )
    assert supplement.status_code == 200, supplement.text


def _note(client: TestClient) -> dict[str, object]:
    response = client.get("/v1/daily-note")
    assert response.status_code == 200, response.text
    return cast(dict[str, object], response.json())


@pytest.mark.parametrize("window", ["dawn", "morning", "noon", "afternoon", "evening", "night"])
def test_approximate_time_with_a_sun_on_a_sign_boundary_serves_another_topic(
    daily_client: TestClient, window: str
) -> None:
    _profile(daily_client, CUSP_DATE, mode="approx_window", window=window)

    note = _note(daily_client)

    assert note["fallback_used"] is True
    assert note["fallback_reason"] == "no_window_stable_factor"
    assert note["source_level"] == SourceLevel.NATAL_CHART.value
    assert note["persona_mode"] == "vibe"
    assert note["title"] == "Đừng vội rep."
    # Nothing in the note names a Sun sign, because none is reliable.
    assert note["context_label"] == NEUTRAL_CONTEXT_LABEL
    assert "Mặt Trời Cự Giải" not in str(note) and "Mặt Trời Bạch Dương" not in str(note)


def test_unknown_time_through_the_birth_api_keeps_the_date_only_reason(
    daily_client: TestClient,
) -> None:
    """The birth API stores an unknown time as a date-only result, which already serves another
    topic with ``ambiguous_sun`` on a boundary date; that reason is unchanged."""

    _profile(daily_client, CUSP_DATE, mode="unknown")

    note = _note(daily_client)

    assert note["fallback_reason"] == "ambiguous_sun"
    assert note["fallback_used"] is True
    assert note["source_level"] == SourceLevel.DATE_ONLY_SUN.value


def _unknown_chart(
    sun_degree: float, precision: TimePrecision, sign: ZodiacSign = ZodiacSign.ARIES
) -> NatalChart:
    sun = BodyPosition(
        body=BodyName.SUN,
        longitude=sun_degree,
        latitude=0.0,
        distance_au=1.0,
        longitude_speed=1.0,
        retrograde=False,
        sign=sign,
        degree_in_sign=sun_degree,
    )
    return NatalChart(
        julian_day_ut=2_460_000.5,
        bodies=(sun,),
        houses=None,
        angles=None,
        aspects=(),
        house_system=HouseSystem.PLACIDUS,
        provenance=EngineProvenance(version="2.10.03", profile="test"),
        time_precision=precision,
    )


@pytest.mark.parametrize("precision", [TimePrecision.UNKNOWN, TimePrecision.APPROXIMATE])
def test_a_chart_without_a_precise_time_is_read_only_away_from_the_boundary(
    precision: TimePrecision,
) -> None:
    near = _snapshot_for(_unknown_chart(0.3, precision), no_window_stable_factor=True)
    far = _snapshot_for(_unknown_chart(15.0, precision), no_window_stable_factor=True)

    assert near.fallback_reason is FallbackReason.NO_WINDOW_STABLE_FACTOR
    assert far.fallback_reason is FallbackReason.INCOMPLETE_NATAL_CHART
    assert far.context_label == "Mặt Trời Bạch Dương"


def test_window_width_by_precision() -> None:
    exact = _unknown_chart(1.2, TimePrecision.EXACT)
    unknown = _unknown_chart(1.2, TimePrecision.UNKNOWN)
    # 2_460_000.5 is 07:00 in Asia/Ho_Chi_Minh, not a daytime midpoint: the night window.
    night = _unknown_chart(1.2, TimePrecision.APPROXIMATE)

    assert birth_window_half_width_days(exact) == 0.0
    assert birth_window_half_width_days(unknown) > 0.5
    assert birth_window_half_width_days(night) > 1.0


@pytest.mark.parametrize(
    ("mode", "window"), [("unknown", None), ("approx_window", "dawn"), ("approx_window", "night")]
)
def test_a_mid_sign_sun_is_still_read_without_a_birth_time(
    daily_client: TestClient, mode: str, window: str | None
) -> None:
    _profile(daily_client, SAFE_DATE, mode=mode, window=window)

    note = _note(daily_client)

    assert note["fallback_reason"] != "no_window_stable_factor"
    assert note["context_label"] == "Mặt Trời Xử Nữ"


def test_exact_time_keeps_its_chart_based_note_even_on_a_boundary_date(
    daily_client: TestClient,
) -> None:
    _profile(daily_client, CUSP_DATE, mode="exact", time_local="08:30")

    note = _note(daily_client)

    assert note["fallback_reason"] is None
    assert note["fallback_used"] is False
    assert note["persona_mode"] == "aura"


def test_missing_birthplace_keeps_the_existing_date_only_reasons(
    daily_client: TestClient,
) -> None:
    """No place, no chart: the date-only path answers, with its own reasons, not the new one."""

    _profile(daily_client, CUSP_DATE, mode="approx_window", window="dawn", place_id=None)
    boundary = _note(daily_client)
    assert boundary["fallback_reason"] != "no_window_stable_factor"
    assert boundary["source_level"] == SourceLevel.DATE_ONLY_SUN.value


def test_a_date_only_profile_is_unchanged(daily_client: TestClient) -> None:
    _profile(daily_client, SAFE_DATE)

    note = _note(daily_client)

    assert note["fallback_reason"] is None
    assert note["context_label"] == "Mặt Trời Xử Nữ"


def test_the_new_reason_is_part_of_the_published_contract() -> None:
    assert FallbackReason("no_window_stable_factor") is FallbackReason.NO_WINDOW_STABLE_FACTOR
    assert len("no_window_stable_factor") <= 32  # daily_notes.fallback_reason is String(32)


def test_plan_sentence_is_pending_or_validly_approved() -> None:
    """A valid Codex approval must not turn this red (L112); the text stays the plan's."""

    entry = copy_approval.load_registry()[NO_WINDOW_STABLE_FACTOR_COPY_ID]

    assert entry.text == PLAN_SENTENCE
    assert copy_state.real_state_problems([NO_WINDOW_STABLE_FACTOR_COPY_ID]) == []
    assert len(PLAN_SENTENCE) <= 96  # daily_notes.context_label is String(96)


def test_a_pending_plan_sentence_is_never_served(monkeypatch: pytest.MonkeyPatch) -> None:
    pending = copy_state.registry_with_pending([NO_WINDOW_STABLE_FACTOR_COPY_ID])
    copy_state.use_registry(monkeypatch, pending)
    entry = pending[NO_WINDOW_STABLE_FACTOR_COPY_ID]

    assert (entry.approver, entry.date, entry.digest) == (None, None, None)
    assert not entry.servable
    assert copy_approval.approved_copy(NO_WINDOW_STABLE_FACTOR_COPY_ID) is None


@pytest.mark.parametrize("window", ["dawn", "morning", "noon", "afternoon", "evening", "night"])
def test_once_the_sentence_is_approved_it_replaces_the_label(
    daily_client: TestClient, monkeypatch: pytest.MonkeyPatch, window: str
) -> None:
    """The same six API cases as the pending ones, on an explicit approved registry (#1356)."""

    copy_state.use_registry(
        monkeypatch, copy_state.registry_with_approved([NO_WINDOW_STABLE_FACTOR_COPY_ID])
    )
    _profile(daily_client, CUSP_DATE, mode="approx_window", window=window)

    note = _note(daily_client)

    assert note["fallback_reason"] == "no_window_stable_factor"
    assert note["context_label"] == PLAN_SENTENCE


def test_a_text_that_does_not_match_its_digest_is_never_served(
    daily_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    registry = copy_approval.load_registry()
    pending = registry[NO_WINDOW_STABLE_FACTOR_COPY_ID]
    forged = replace(
        pending, status="approved", approver="codex", date="2026-12-12", digest="0" * 64
    )
    monkeypatch.setattr(
        copy_approval,
        "_runtime_registry",
        lambda: {**registry, NO_WINDOW_STABLE_FACTOR_COPY_ID: forged},
    )
    _profile(daily_client, CUSP_DATE, mode="approx_window", window="dawn")

    assert _note(daily_client)["context_label"] == NEUTRAL_CONTEXT_LABEL


def test_the_service_module_asks_the_registry_for_the_sentence() -> None:
    assert daily_service_module.NO_WINDOW_STABLE_FACTOR_COPY_ID == NO_WINDOW_STABLE_FACTOR_COPY_ID


# --- Rollback floor (#1152 review, G4) ---------------------------------------------------------

_PREVIOUS_RELEASE_REASONS = {"ambiguous_sun", "incomplete_natal_chart", "missing_sun", "legacy_row"}
_ENVELOPE = AesGcmEnvelopeCipher(StaticDataKeyProvider(b"r" * 32))


def _previous_release_reader(row: DailyNoteRow) -> str | None:
    """What the reader of the reviewed base (4c8d4d25, ``daily/postgres.py::_record``) did with
    the plain column: ``FallbackReason(row.fallback_reason)`` over the four codes it knew. It never
    looked at extra keys of the encrypted content. Copied by behaviour, not imported: that code is
    gone."""
    value = row.fallback_reason
    if value and value not in _PREVIOUS_RELEASE_REASONS:
        raise ValueError(f"{value!r} is not a valid FallbackReason")
    return value


def _record_with(reason: FallbackReason | None) -> DailyNoteRecord:
    return DailyNoteRecord(
        id=uuid4(),
        guest_id=uuid4(),
        note_date=date(2026, 12, 12),
        title="Đừng vội rep.",
        body="b",
        full_body="f",
        context_label=NEUTRAL_CONTEXT_LABEL,
        content_version="v",
        chart_snapshot_id=None,
        created_at=datetime(2026, 12, 12, tzinfo=UTC),
        fallback_used=reason is not None,
        fallback_reason=reason,
    )


def test_a_stored_new_reason_row_is_readable_by_the_previous_release() -> None:
    row = postgres._new_row(_record_with(FallbackReason.NO_WINDOW_STABLE_FACTOR), _ENVELOPE)
    assert _previous_release_reader(row) == "incomplete_natal_chart"


def test_the_current_reader_still_returns_the_new_reason_from_the_same_row() -> None:
    record = _record_with(FallbackReason.NO_WINDOW_STABLE_FACTOR)
    back = postgres._record(postgres._new_row(record, _ENVELOPE), _ENVELOPE)
    assert back.fallback_reason is FallbackReason.NO_WINDOW_STABLE_FACTOR
    assert back.context_label == record.context_label


@pytest.mark.parametrize(
    "reason", [r for r in FallbackReason if r is not FallbackReason.NO_WINDOW_STABLE_FACTOR]
)
def test_every_other_reason_is_stored_and_read_unchanged(reason: FallbackReason) -> None:
    row = postgres._new_row(_record_with(reason), _ENVELOPE)
    assert row.fallback_reason == reason.value
    assert postgres._record(row, _ENVELOPE).fallback_reason is reason


def test_no_reason_stays_null_and_the_plain_column_never_holds_the_new_code() -> None:
    row = postgres._new_row(_record_with(None), _ENVELOPE)
    assert row.fallback_reason is None
    assert postgres._record(row, _ENVELOPE).fallback_reason is None
    new_row = postgres._new_row(_record_with(FallbackReason.NO_WINDOW_STABLE_FACTOR), _ENVELOPE)
    assert new_row.fallback_reason != "no_window_stable_factor"


def test_a_refreshed_row_keeps_the_same_rollback_floor() -> None:
    record = _record_with(FallbackReason.AMBIGUOUS_SUN)
    row = postgres._new_row(record, _ENVELOPE)
    changed = replace(
        record, content_version="v2", fallback_reason=FallbackReason.NO_WINDOW_STABLE_FACTOR
    )
    postgres._refresh(row, changed, _ENVELOPE)
    assert _previous_release_reader(row) == "incomplete_natal_chart"
    assert (
        postgres._record(row, _ENVELOPE).fallback_reason is FallbackReason.NO_WINDOW_STABLE_FACTOR
    )


# --- Plaintext columns do not single out the new inference (#1152 review auto-2, privacy) -------

_PLAINTEXT_COLUMNS = (
    "title",
    "body",
    "full_body",
    "context_label",
    "content_version",
    "persona_mode",
    "persona_label",
    "persona_version",
    "source_level",
    "astrology_source_version",
    "fallback_used",
    "fallback_reason",
)


def _plaintext(row: DailyNoteRow) -> tuple[object, ...]:
    return tuple(getattr(row, name) for name in _PLAINTEXT_COLUMNS)


def _stored_row(chart: NatalChart) -> tuple[DailyNoteRow, DailyNoteRecord]:
    snapshot = _snapshot_for(chart, no_window_stable_factor=True)
    record = replace(
        _record_with(snapshot.fallback_reason),
        title=snapshot.title,
        body=snapshot.body,
        full_body=snapshot.full_body,
        context_label=snapshot.context_label,
        content_version=snapshot.content_version,
        persona_mode=snapshot.persona_mode,
        persona_label=snapshot.persona_label,
        persona_version=snapshot.persona_version,
        source_level=snapshot.source_level,
        astrology_source_version=snapshot.astrology_source_version,
        fallback_used=snapshot.fallback_used,
    )
    return postgres._new_row(record, _ENVELOPE), record


def _cancer_chart(sun_degree: float) -> NatalChart:
    return _unknown_chart(sun_degree, TimePrecision.APPROXIMATE, ZodiacSign.CANCER)


def test_the_plaintext_columns_of_an_affected_row_equal_an_ordinary_natal_fallback_row() -> None:
    """Without the key, a reader of the database or a backup sees the same plaintext for a row
    that carries the new inference as for an ordinary inexact-time natal row of the Cancer Sun
    (the persona label of the neutral note is Cancer's). Only the encrypted content differs."""
    affected, affected_record = _stored_row(_unknown_chart(0.3, TimePrecision.APPROXIMATE))
    ordinary, ordinary_record = _stored_row(_cancer_chart(15.0))

    assert affected_record.fallback_reason is FallbackReason.NO_WINDOW_STABLE_FACTOR
    assert ordinary_record.fallback_reason is FallbackReason.INCOMPLETE_NATAL_CHART
    assert affected.source_level == SourceLevel.NATAL_CHART.value
    assert affected.fallback_reason == "incomplete_natal_chart"
    assert _plaintext(affected) == _plaintext(ordinary)
    assert affected.content_ciphertext != ordinary.content_ciphertext
    assert postgres._record(affected, _ENVELOPE).fallback_reason is (
        FallbackReason.NO_WINDOW_STABLE_FACTOR
    )
    assert postgres._record(ordinary, _ENVELOPE).fallback_reason is (
        FallbackReason.INCOMPLETE_NATAL_CHART
    )


def test_no_natal_row_pairs_the_date_only_reason_with_the_chart_source() -> None:
    """The earlier alias (``natal_chart`` + ``ambiguous_sun``) was reversible: the ordinary
    ``ambiguous_sun`` only comes with the date-only source."""
    created = postgres._new_row(_record_with(FallbackReason.NO_WINDOW_STABLE_FACTOR), _ENVELOPE)
    assert created.fallback_reason != "ambiguous_sun"
    refreshed = postgres._new_row(_record_with(FallbackReason.AMBIGUOUS_SUN), _ENVELOPE)
    postgres._refresh(
        refreshed,
        replace(
            _record_with(FallbackReason.NO_WINDOW_STABLE_FACTOR),
            id=refreshed.id,
            content_version="v2",
            source_level=SourceLevel.NATAL_CHART,
        ),
        _ENVELOPE,
    )
    assert (refreshed.source_level, refreshed.fallback_reason) == (
        "natal_chart",
        "incomplete_natal_chart",
    )


# --- The switch (R2 kind 4: a new inference from birth data ships off) --------------------------


def test_the_switch_is_off_by_default_and_wired_from_the_settings() -> None:
    assert Settings().daily_no_window_stable_factor_enabled is False
    for enabled in (False, True):
        settings = Settings(
            environment="test",
            database_url="postgresql+asyncpg://la_lanh:test@127.0.0.1:5432/la_lanh_test",
            cors_origins=["http://127.0.0.1:5173"],
            guest_cookie_secure=False,
            daily_no_window_stable_factor_enabled=enabled,
        )
        with TestClient(create_app(settings), base_url="http://127.0.0.1:5173") as client:
            service = client.app.state.daily_note_service  # type: ignore[attr-defined]
            assert service._no_window_stable_factor is enabled


@pytest.mark.parametrize("window", ["dawn", "noon", "night"])
def test_switch_off_behaves_exactly_as_before_the_pull_request(
    daily_client_flag_off: TestClient, window: str
) -> None:
    """Through the real route: a boundary-date approximate profile is read by sign with the
    pre-PR reason, and the new reason appears nowhere in the response."""
    _profile(daily_client_flag_off, CUSP_DATE, mode="approx_window", window=window)

    note = _note(daily_client_flag_off)

    assert note["fallback_reason"] == "incomplete_natal_chart"
    assert note["fallback_used"] is True
    assert str(note["context_label"]).startswith("Mặt Trời ")
    assert note["context_label"] != NEUTRAL_CONTEXT_LABEL
    assert note["title"] != "Đừng vội rep."
    assert "no_window_stable_factor" not in str(note)


def test_switch_off_stores_no_new_reason(daily_client_flag_off: TestClient) -> None:
    _profile(daily_client_flag_off, CUSP_DATE, mode="approx_window", window="dawn")
    _note(daily_client_flag_off)
    service = daily_client_flag_off.app.state.daily_note_service  # type: ignore[attr-defined]
    stored = list(service._repository.rows.values())

    assert stored
    for record in stored:
        assert record.fallback_reason is not FallbackReason.NO_WINDOW_STABLE_FACTOR
        row = postgres._new_row(record, _ENVELOPE)
        assert row.fallback_reason != "no_window_stable_factor"
        assert "fallback_reason" not in postgres._content(row, _ENVELOPE)


def test_switch_off_leaves_a_date_only_profile_unchanged(
    daily_client_flag_off: TestClient,
) -> None:
    _profile(daily_client_flag_off, CUSP_DATE, mode="unknown")
    assert _note(daily_client_flag_off)["fallback_reason"] == "ambiguous_sun"


def test_switch_off_snapshot_is_the_pre_pr_snapshot() -> None:
    chart = _unknown_chart(0.3, TimePrecision.APPROXIMATE)
    off = _snapshot_for(chart)
    assert off == _snapshot_for(chart, no_window_stable_factor=False)
    assert off.fallback_reason is FallbackReason.INCOMPLETE_NATAL_CHART
    assert off.context_label == "Mặt Trời Bạch Dương"
