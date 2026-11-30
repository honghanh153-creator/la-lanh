"""Month answers for one guest: load the chart, pick the fact, compose (AK2, 20.11.2026).

Reads only. People pick a topic or a preset question (no typed text, owner AS1 21.11.2026).
Nothing here stores or logs anything about the person.
"""

from __future__ import annotations

from asyncio import to_thread
from dataclasses import dataclass
from datetime import UTC, date, datetime
from uuid import UUID

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import CalculationConfig, DateOnlySunResult, NatalChart
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.birth.service import BirthChartService
from app.domains.content.copy_approval import approved_copy
from app.domains.daily.service import DailyNoteService
from app.domains.month_answer.answer import (
    CopySource,
    MonthAnswer,
    WindowAnswer,
    compose,
    feature_ready,
    window_answer,
)
from app.domains.month_answer.facts import (
    PRODUCT_TIMEZONE,
    Topic,
    easier_window,
    month_fact,
    month_key,
)
from app.domains.month_answer.presets import PresetId, presets_for

# The Khám phá card: one line and one small thing per area, no dates (S21). "Bản thân" uses the
# mind topic's copy.
OVERVIEW_AREAS: tuple[tuple[str, Topic], ...] = (
    ("work", Topic.WORK),
    ("love", Topic.LOVE),
    ("money", Topic.MONEY),
    ("self", Topic.MIND),
)
OVERVIEW_LABELS = {"work": "Công việc", "love": "Tình cảm", "money": "Tiền", "self": "Bản thân"}


class MonthAnswerUnavailable(Exception):
    """Copy for this answer is not approved yet, or the engine is missing."""


@dataclass(frozen=True, slots=True)
class OverviewItem:
    area: str
    label: str
    line: str
    try_: str


def today_in_vietnam(now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(PRODUCT_TIMEZONE).date()


class MonthAnswerService:
    def __init__(
        self,
        engine: NatalChartEngine | None,
        birth_service: BirthChartService | None,
        daily_service: DailyNoteService,
        copy_source: CopySource = approved_copy,
    ) -> None:
        self._engine = engine
        self._birth = birth_service
        self._daily = daily_service
        self._copy = copy_source

    async def _source(
        self, guest_id: UUID
    ) -> tuple[BirthSnapshotRecord, NatalChart | DateOnlySunResult]:
        """The chart to compute from, with the source record it was read from.

        Callers keep the record and call ``_still_current`` after computing: the person may
        remove their birth time, correct their date or delete their profile meanwhile.
        """

        snapshot = await self._daily.current_birth_snapshot(guest_id)
        chart: NatalChart | None = None
        if self._birth is not None:
            chart = await self._birth.chart_for_config(
                guest_id, CalculationConfig.western_recommended()
            )
        await self._still_current(snapshot)
        return snapshot, chart if chart is not None else snapshot.result

    async def _still_current(self, snapshot: BirthSnapshotRecord) -> None:
        """Raise unless ``snapshot`` is still this guest's birth source (changed or gone)."""

        await self._daily.assert_current_birth_source(snapshot)

    def _engine_or_raise(self) -> NatalChartEngine:
        """The engine, once the whole feature is open (AC11).

        Every sentence the feature can show must be approved, not only the ones this request
        would use: a half-approved set stays closed on every surface, same as ``/month/status``.
        """

        if self._engine is None or not feature_ready(self._copy):
            raise MonthAnswerUnavailable
        return self._engine

    async def answer(
        self,
        guest_id: UUID,
        topic: Topic,
        preset: PresetId | None = None,
        *,
        today: date | None = None,
    ) -> MonthAnswer:
        engine = self._engine_or_raise()
        snapshot, chart = await self._source(guest_id)
        month = month_key(today or today_in_vietnam())
        fact = await to_thread(month_fact, engine, chart, topic, month)
        await self._still_current(snapshot)
        answer = compose(fact, preset, self._copy)
        if answer is None:
            raise MonthAnswerUnavailable
        return answer

    async def answer_for_key(
        self, guest_id: UUID, topic: Topic, answer_key: str, *, today: date | None = None
    ) -> tuple[MonthAnswer, BirthSnapshotRecord] | None:
        """The answer the person is looking at, recomputed; ``None`` if it no longer matches.

        Saving never takes text from the client: the server recomputes the answer from the chart,
        the topic and this month, tries the plain topic answer and each of the topic's preset
        questions, and keeps the one whose key matches.

        The birth source the answer was computed from comes back with it: the save checks it
        once more inside its own transaction, since the source can still change after this call.
        """

        engine = self._engine_or_raise()
        snapshot, chart = await self._source(guest_id)
        month = month_key(today or today_in_vietnam())
        fact = await to_thread(month_fact, engine, chart, topic, month)
        await self._still_current(snapshot)
        for preset in (None, *presets_for(topic)):
            answer = compose(fact, preset, self._copy)
            if answer is not None and answer.answer_key == answer_key:
                return answer, snapshot
        return None

    async def window(
        self, guest_id: UUID, topic: Topic, *, today: date | None = None
    ) -> WindowAnswer | None:
        engine = self._engine_or_raise()
        snapshot, chart = await self._source(guest_id)
        start = today or today_in_vietnam()
        found = await to_thread(easier_window, engine, chart, topic, start)
        await self._still_current(snapshot)
        if found is None:
            return None
        result = window_answer(found, self._copy)
        if result is None:
            raise MonthAnswerUnavailable
        return result

    async def overview(
        self, guest_id: UUID, *, today: date | None = None
    ) -> tuple[str, tuple[OverviewItem, ...]]:
        engine = self._engine_or_raise()
        snapshot, chart = await self._source(guest_id)
        month = month_key(today or today_in_vietnam())
        items: list[OverviewItem] = []
        for area, topic in OVERVIEW_AREAS:
            fact = await to_thread(month_fact, engine, chart, topic, month)
            answer = compose(fact, None, self._copy)
            if answer is None:
                raise MonthAnswerUnavailable
            items.append(OverviewItem(area, OVERVIEW_LABELS[area], answer.theme, answer.act))
        await self._still_current(snapshot)
        return month, tuple(items)
