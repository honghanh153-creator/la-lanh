"""GET /v1/week-note (US-26, #1114): the Note Tuần of the current week, read-only.

The route takes no parameter at all: the server picks the week, so there is no way to browse
other weeks (AC-W05). Every answer, error included, is ``no-store`` and never echoes input.
It answers 404 while ``week_note_enabled`` is off (the default for real users).
"""

from __future__ import annotations

import logging
from datetime import UTC, date, datetime
from typing import Annotated, cast
from uuid import UUID

from fastapi import APIRouter, Cookie, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.domains.birth.errors import BirthDomainError
from app.domains.daily.service import DailyNoteService
from app.domains.guest.errors import GuestDomainError
from app.domains.guest.service import GuestSessionService
from app.domains.readings.week_note import (
    FactorKind,
    Tone,
    WeekNote,
    WeekNoteService,
    WeekNoteUnavailable,
    WeekPrecision,
    WeekState,
)

router = APIRouter()
logger = logging.getLogger(__name__)
_NO_STORE = {"Cache-Control": "no-store, max-age=0"}


class WeekFactorResponse(BaseModel):
    factor_ref: str
    kind: FactorKind
    precision: WeekPrecision
    tone: Tone


class WeekClaimResponse(BaseModel):
    factor_ref: str
    text: str


class WeekContentResponse(BaseModel):
    headline: str
    summary: str
    claims: list[WeekClaimResponse]


class WeekVersionsResponse(BaseModel):
    rules: str
    knowledge: str
    renderer: str
    content: str
    week_catalog: str
    transit: str


class WeekNoteResponse(BaseModel):
    week_start: date
    week_end: date
    timezone: str
    precision: WeekPrecision
    state: WeekState
    content: WeekContentResponse | None
    factors: list[WeekFactorResponse]
    versions: WeekVersionsResponse
    chart_snapshot_id: UUID
    fallback_used: bool


def _problem(status: int, code: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={
            "type": "about:blank",
            "title": "Week note request was rejected",
            "status": status,
            "code": code,
        },
        media_type="application/problem+json",
        headers=_NO_STORE,
    )


def _response(note: WeekNote) -> WeekNoteResponse:
    content = note.content
    return WeekNoteResponse(
        week_start=note.week_start,
        week_end=note.week_end,
        timezone=note.timezone,
        precision=note.precision,
        state=note.state,
        content=None
        if content is None
        else WeekContentResponse(
            headline=content.headline,
            summary=content.summary,
            claims=[
                WeekClaimResponse(factor_ref=c.factor_ref, text=c.text) for c in content.claims
            ],
        ),
        factors=[
            WeekFactorResponse(factor_ref=f.ref, kind=f.kind, precision=f.precision, tone=f.tone)
            for f in note.factors
        ],
        versions=WeekVersionsResponse(
            rules=note.versions.rules,
            knowledge=note.versions.knowledge,
            renderer=note.versions.renderer,
            content=note.versions.content,
            week_catalog=note.versions.week_catalog,
            transit=note.versions.transit,
        ),
        chart_snapshot_id=note.chart_snapshot_id,
        fallback_used=note.fallback_used,
    )


@router.get(
    "/week-note",
    response_model=WeekNoteResponse,
    responses={401: {}, 404: {}, 409: {}, 422: {}, 503: {}},
)
async def get_week_note(
    request: Request,
    response: Response,
    guest_token: Annotated[str | None, Cookie(alias="la_lanh_guest")] = None,
) -> WeekNoteResponse | Response:
    response.headers["Cache-Control"] = _NO_STORE["Cache-Control"]
    settings = request.app.state.settings
    service = cast(WeekNoteService | None, getattr(request.app.state, "week_note_service", None))
    if not settings.week_note_enabled or service is None:
        return _problem(404, "WEEK_NOTE_NOT_AVAILABLE")
    # No query parameter exists on this route. Any one is refused, and never echoed back.
    if request.query_params:
        return _problem(422, "INPUT_INVALID")
    token = request.cookies.get(settings.guest_cookie_name, guest_token)
    daily = cast(DailyNoteService, request.app.state.daily_note_service)
    guests = cast(GuestSessionService, request.app.state.guest_session_service)
    try:
        guest = await guests.resume(token)
        snapshot = await daily.current_birth_snapshot(guest.id)
        note = await service.read(snapshot, datetime.now(UTC))
        # A birth-data change that raced the build must not serve a note of the old snapshot.
        await daily.assert_current_birth_source(snapshot)
    except (BirthDomainError, GuestDomainError) as error:
        return _problem(error.status_code, error.code)
    except WeekNoteUnavailable:
        logger.error("Week note could not be built", extra={"surface": "week_note"})
        return _problem(503, "WEEK_NOTE_UNAVAILABLE")
    return _response(note)
