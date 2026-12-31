import logging
from datetime import UTC, datetime, time
from typing import Annotated, cast
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Header, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, field_validator

from app.domains.birth.errors import BirthDomainError
from app.domains.daily.service import DailyNoteService
from app.domains.guest.errors import GuestDomainError
from app.domains.guest.service import GuestSessionService
from app.domains.readings.application import ReadingApplicationError, ReadingApplicationService
from app.domains.readings.models import BackgroundLens, ReadingContentProjection, ReadingPurpose
from app.domains.share.errors import (
    ShareArtifactUnavailable,
    ShareDomainError,
    ShareReadingUnavailable,
)
from app.domains.share.models import ShareFormat, ShareLinkStatus
from app.domains.share.service import SHARE_LIST_MAX_PAGE, ShareArtifactService
from app.infrastructure.csrf import require_trusted_origin, trusted_origins

router = APIRouter()
logger = logging.getLogger(__name__)


class ShareArtifactRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    format: ShareFormat = ShareFormat.STORY_9_16
    revision_id: UUID | None = None
    background_lens: BackgroundLens = BackgroundLens.AUTO

    @field_validator("background_lens")
    @classmethod
    def _no_money(cls, value: BackgroundLens) -> BackgroundLens:
        # #709: a money reading is never shared; the share rebuilds a base reading instead.
        if value is BackgroundLens.MONEY:
            raise ValueError("lens not accepted here")
        return value


class SafeShareSnapshotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    body: str
    context_label: str
    content_version: str
    persona_mode: str
    persona_label: str
    persona_version: str
    watermark: str


class ShareArtifactResponse(BaseModel):
    id: UUID
    daily_note_id: UUID
    format: ShareFormat
    safe_snapshot: SafeShareSnapshotResponse
    token: str | None = None
    public_path: str | None = None
    created_at: datetime
    expires_at: datetime
    revision_id: UUID | None = None


class ShareLinkResponse(BaseModel):
    """One of the owner's links: dates, format and status only (US-23)."""

    id: UUID
    format: ShareFormat
    status: ShareLinkStatus
    created_at: datetime
    expires_at: datetime
    revoked_at: datetime | None


class ShareLinkListResponse(BaseModel):
    items: list[ShareLinkResponse]
    next_cursor: str | None


class PublicShareArtifactResponse(BaseModel):
    format: ShareFormat
    safe_snapshot: SafeShareSnapshotResponse
    expires_at: datetime


def _problem(error: BirthDomainError | GuestDomainError | ShareDomainError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={
            "type": "about:blank",
            "title": "Share artifact is unavailable"
            if isinstance(error, ShareArtifactUnavailable)
            else "Share artifact request was rejected",
            "status": error.status_code,
            "code": error.code,
        },
        media_type="application/problem+json",
    )


def _guest_service(request: Request) -> GuestSessionService:
    return cast(GuestSessionService, request.app.state.guest_session_service)


def _share_service(request: Request) -> ShareArtifactService:
    return cast(ShareArtifactService, request.app.state.share_artifact_service)


async def _active_daily_reading(
    request: Request,
    *,
    guest_id: UUID,
    daily_note_id: UUID,
    expected_revision_id: UUID | None,
    background_lens: BackgroundLens | None,
) -> tuple[UUID | None, ReadingContentProjection | None]:
    reading_service = cast(
        ReadingApplicationService | None,
        getattr(request.app.state, "reading_application_service", None),
    )
    daily_service = cast(
        DailyNoteService | None,
        getattr(request.app.state, "daily_note_service", None),
    )
    if reading_service is None or daily_service is None:
        if expected_revision_id is not None:
            raise ShareArtifactUnavailable
        return None, None
    try:
        note = await daily_service.find_owned(guest_id, daily_note_id)
        snapshot = await daily_service.current_birth_snapshot(guest_id)
        requested_at = datetime.combine(
            note.note_date,
            time(hour=12),
            tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"),
        )
        if background_lens is None and expected_revision_id is not None:
            # The app sends no angle (US-30 AC-LC-07): the revision being shared fixes it. A money
            # reading stays unshareable, and an unknown revision is refused by the check below.
            held = await reading_service.background_lens_of(
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                revision_id=expected_revision_id,
            )
            if held is not BackgroundLens.MONEY:
                background_lens = held
        projection = await reading_service.project(
            guest_id=guest_id,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=requested_at,
            background_lens=None if background_lens is BackgroundLens.AUTO else background_lens,
        )
    except BirthDomainError:
        raise
    except ReadingApplicationError as error:
        logger.warning("Could not resolve a reading for share freeze")
        raise ShareReadingUnavailable from error
    if expected_revision_id is not None and projection.active.revision_id != expected_revision_id:
        raise ShareArtifactUnavailable
    return snapshot.profile_id, projection.active


@router.post(
    "/daily-note/{daily_note_id}/share-artifacts",
    response_model=ShareArtifactResponse,
    responses={401: {}, 403: {}, 404: {}, 422: {}},
)
async def create_share_artifact(
    daily_note_id: UUID,
    body: ShareArtifactRequest,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> ShareArtifactResponse | Response:
    settings = request.app.state.settings
    token = request.cookies.get(settings.guest_cookie_name)
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guest_service(request).verify_csrf(token, csrf_token)
        profile_id, reading = await _active_daily_reading(
            request,
            guest_id=guest.id,
            daily_note_id=daily_note_id,
            expected_revision_id=body.revision_id,
            # Not sent is not the same as "auto": only then does the revision decide.
            background_lens=(
                body.background_lens if "background_lens" in body.model_fields_set else None
            ),
        )
        artifact, share_token = await _share_service(request).create(
            guest_id=guest.id,
            daily_note_id=daily_note_id,
            format=body.format,
            profile_id=profile_id,
            reading=reading,
        )
    except (BirthDomainError, GuestDomainError, ShareDomainError) as error:
        return _problem(error)
    public_path = f"/share/{share_token}"
    return ShareArtifactResponse(
        id=artifact.id,
        daily_note_id=artifact.daily_note_id,
        format=artifact.format,
        safe_snapshot=SafeShareSnapshotResponse.model_validate(artifact.safe_snapshot),
        token=share_token,
        public_path=public_path,
        created_at=artifact.created_at,
        expires_at=artifact.expires_at,
        revision_id=artifact.revision_id,
    )


@router.get(
    "/share-artifacts",
    response_model=ShareLinkListResponse,
    responses={401: {}, 422: {}},
)
async def list_share_artifacts(
    request: Request,
    response: Response,
    limit: Annotated[int, Query(ge=1, le=SHARE_LIST_MAX_PAGE)] = 20,
    cursor: Annotated[str | None, Query(max_length=120)] = None,
) -> ShareLinkListResponse | Response:
    """The session owner's own links, newest first. Never a token (only its hash is stored),
    never the snapshot, never the Daily note it came from."""

    response.headers["Cache-Control"] = "no-store, max-age=0"
    try:
        guest = await _guest_service(request).resume(
            request.cookies.get(request.app.state.settings.guest_cookie_name)
        )
        page, next_cursor = await _share_service(request).list_owned(
            guest_id=guest.id, limit=limit, cursor=cursor
        )
    except (GuestDomainError, ShareDomainError) as error:
        problem = _problem(error)
        problem.headers["Cache-Control"] = "no-store, max-age=0"
        return problem
    now = datetime.now(UTC)
    return ShareLinkListResponse(
        items=[
            ShareLinkResponse(
                id=item.id,
                format=item.format,
                status=item.status(now),
                created_at=item.created_at,
                expires_at=item.expires_at,
                revoked_at=item.revoked_at,
            )
            for item in page
        ],
        next_cursor=next_cursor,
    )


@router.get(
    "/share-artifacts/{share_token}",
    response_model=PublicShareArtifactResponse,
    responses={404: {}},
)
async def get_share_artifact(
    share_token: str, request: Request, response: Response
) -> PublicShareArtifactResponse | Response:
    response.headers["Cache-Control"] = "no-store, max-age=0"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    artifact = await _share_service(request).preview(share_token)
    if artifact is None:
        unavailable = _problem(ShareArtifactUnavailable())
        unavailable.headers.update(response.headers)
        return unavailable
    return PublicShareArtifactResponse(
        format=artifact.format,
        safe_snapshot=SafeShareSnapshotResponse.model_validate(artifact.safe_snapshot),
        expires_at=artifact.expires_at,
    )


@router.delete(
    "/share-artifacts/{artifact_id}",
    status_code=204,
    responses={401: {}, 403: {}, 404: {}},
)
async def revoke_share_artifact(
    artifact_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    settings = request.app.state.settings
    token = request.cookies.get(settings.guest_cookie_name)
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guest_service(request).verify_csrf(token, csrf_token)
        await _share_service(request).revoke(guest_id=guest.id, artifact_id=artifact_id)
    except (GuestDomainError, ShareDomainError) as error:
        return _problem(error)
    return Response(status_code=204)
