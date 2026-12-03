from datetime import date, datetime
from typing import Annotated, Any, Literal, cast
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Header, Path, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.api.crisis_guard import crisis_guard
from app.domains.guest.errors import CsrfRejected, GuestDomainError
from app.domains.guest.service import GuestSessionService
from app.domains.identity.models import OwnerIdentity
from app.domains.identity.service import OwnerIdentityService, OwnerSessionUnavailable
from app.domains.radar.ask import ASK_VERSION
from app.domains.radar.cards import RadarCardView
from app.domains.radar.consent_drafts import invite_first_sentences
from app.domains.radar.models import RadarInviteView, RadarMode, RadarReceivedView, RadarStatus
from app.domains.radar.service import (
    AUTHORIZED_DATE_INPUT_VERSION,
    AUTHORIZED_INPUT_VERSION,
    CONSENT_VERSION,
    DATE_CONSENT_VERSION,
    RECEIPT_TTL,
    RadarChartRequired,
    RadarConflict,
    RadarError,
    RadarInvalid,
    RadarLimitReached,
    RadarRetired,
    RadarService,
)
from app.domains.radar.weekly import WEEKLY_VERSION, weekly_sentences
from app.domains.relationships.models import RelationshipVoice
from app.infrastructure.csrf import require_trusted_origin, trusted_origins
from app.infrastructure.owner_session import resume_owner_for_guest
from app.infrastructure.session_cookies import is_token_cookie_value, token_cookie_value

router = APIRouter()
public_router = APIRouter()
RADAR_COOKIE = "la_lanh_radar_invite"
RADAR_RECEIPT_COOKIE = "la_lanh_radar_receipt"


class RadarProblem(BaseModel):
    type: str = "about:blank"
    title: str
    status: int
    code: Literal[
        "RADAR_LIMIT_REACHED",
        "RADAR_IDEMPOTENCY_CONFLICT",
        "RADAR_CHART_REQUIRED",
        "ADMISSION_LIMITED",
    ]


RADAR_CREATE_ERRORS: dict[int | str, dict[str, Any]] = {
    status: {
        "description": description,
        "content": {"application/problem+json": {"schema": RadarProblem.model_json_schema()}},
    }
    for status, description in (
        (429, "Radar capacity reached or admission rate limited"),
        (409, "Chart required or conflicting retry"),
    )
}


def _creation_problem(
    error: RadarLimitReached | RadarConflict | RadarChartRequired,
) -> JSONResponse:
    limited = isinstance(error, RadarLimitReached)
    status = 429 if limited else 409
    problem = RadarProblem(
        title="Radar storage limit reached" if limited else "Radar chart or retry unavailable",
        status=status,
        code=(
            "RADAR_LIMIT_REACHED"
            if limited
            else "RADAR_CHART_REQUIRED"
            if isinstance(error, RadarChartRequired)
            else "RADAR_IDEMPOTENCY_CONFLICT"
        ),
    )
    return JSONResponse(
        status_code=status,
        content=problem.model_dump(),
        headers={"Cache-Control": "no-store"},
        media_type="application/problem+json",
    )


# Hợp gu AL1 (20.11.2026) adds Đồng nghiệp and Gia đình.
RadarContext = Literal["crush", "friend", "partner", "someone", "coworker", "family"]


class RadarCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    recipient_label: str = Field(min_length=1, max_length=40)
    context: RadarContext
    voice: RelationshipVoice = RelationshipVoice.STRAIGHT_WARM


class RadarPrivateCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    recipient_label: str = Field(min_length=1, max_length=40)
    context: RadarContext
    voice: RelationshipVoice = RelationshipVoice.STRAIGHT_WARM
    birth_date: date
    # "date_only" (AL1): only the date, no time and no place; accepted only with the
    # radar-authorized-input-v2 attestation while the invite-first consent is on.
    birth_time_mode: Literal["exact", "unknown", "date_only"] = "exact"
    birth_time_local: str | None = Field(default=None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    place_id: str | None = Field(default=None, min_length=2, max_length=80)
    consent_version: str = Field(min_length=1, max_length=64)
    authorization_attested: bool
    # AL1 direction C (off by default): keep this pair for "Hai bạn tuần này".
    keep_weekly: bool = False

    @model_validator(mode="after")
    def validate_birth_time(self) -> "RadarPrivateCheckRequest":
        if self.birth_time_mode == "exact" and self.birth_time_local is None:
            raise ValueError("exact birth time requires birth_time_local")
        if self.birth_time_mode == "unknown" and self.birth_time_local is not None:
            raise ValueError("unknown birth time must not include birth_time_local")
        if self.birth_time_mode == "date_only" and (
            self.birth_time_local is not None or self.place_id is not None
        ):
            raise ValueError("date_only must not include a birth time or place")
        if self.birth_time_mode != "date_only" and self.place_id is None:
            raise ValueError("a birth time mode other than date_only requires place_id")
        return self


class RadarInviteResponse(BaseModel):
    id: UUID
    recipient_label: str
    context: str
    voice: str
    mode: RadarMode
    status: RadarStatus
    created_at: datetime
    expires_at: datetime
    share_url: str | None = None


class PublicRadarInviteResponse(BaseModel):
    # No recipient_label: the sender's private label is owner-only (US-08 S37, issue #95).
    request_id: UUID
    context: str
    voice: str
    expires_at: datetime
    consent_version: str = CONSENT_VERSION
    # AL1: a birth date is enough; a fuller profile gives a fuller reading.
    requires_exact_birth_profile: bool = False
    # AR1: the link page shows B's weekly box only when this is true.
    weekly_offer: bool = False
    privacy_note: str = (
        "Người mời không nhìn thấy ngày, giờ hoặc nơi sinh của bạn. "
        "Kết quả chỉ mở sau khi bạn tự nhập và đồng ý."
    )


class RadarAcceptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    consent_version: str = Field(min_length=1, max_length=64)


class RadarDateAcceptRequest(BaseModel):
    """The one-field invite (AL1): B's own birth date and B's consent, nothing else."""

    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    birth_date: date
    consent_version: str = Field(min_length=1, max_length=64)
    # Owner AR1 (21.11.2026): B's own "Hai bạn tuần này" box, unticked by default. Only a tick
    # keeps B's birth date (encrypted, at most 90 days); without it nothing is kept.
    keep_weekly: bool = False


class RadarConsentOptionsResponse(BaseModel):
    """Whether the invite-first consent screens are live, with their owner-approved sentences."""

    invite_first: bool
    sentences: dict[str, str] = Field(default_factory=dict)
    # AL1 direction C: whether card links may be created (the image card needs no switch).
    card_links: bool = False
    # AL1 direction C: "Hai bạn tuần này" with its owner-approved opt-in sentences.
    weekly: bool = False
    weekly_sentences: dict[str, str] = Field(default_factory=dict)
    authorized_input_version: str
    date_consent_version: str


class RadarBoundActionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID


class RadarInviteWithdrawRequest(BaseModel):
    """B proves possession of the invite link; the token is in the body, never the URL."""

    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=43, max_length=43)


class RadarReceivedItem(BaseModel):
    request_id: UUID
    context: str
    voice: str
    completed_at: datetime
    expires_at: datetime


class RadarReceivedListResponse(BaseModel):
    items: list[RadarReceivedItem]
    # Pass as ``before`` for the next page. Null once a page returns fewer than ``limit`` items.
    # Every full page returns a cursor, so when the last page is exactly full, one extra request
    # returns an empty page.
    next_before: UUID | None = None


class PublicRadarResultResponse(BaseModel):
    """A pair result as B sees it: never carries A's private label (issue #95)."""

    request_id: UUID | None = None
    mode: RadarMode | None = None
    # Owner views only: when this stored result is hidden and queued for deletion.
    expires_at: datetime | None = None
    version: str
    headline: str
    summary: str
    pair_signature: dict[str, Any] | None = None
    compatibility_map: list[dict[str, Any]] = Field(default_factory=list)
    sections: list[dict[str, Any]] = Field(default_factory=list)
    dimensions: list[dict[str, Any]] = Field(default_factory=list)
    strongest_contacts: list[dict[str, Any]] = Field(default_factory=list)
    metadata: dict[str, Any] | None = None
    disclaimer: str


class RadarResultResponse(PublicRadarResultResponse):
    """Owner (A) views only: adds the label A set to manage the invite."""

    recipient_label: str | None = None
    # The relationship A chose (AL1: five contexts); used by "Hỏi về hai bạn" and the card.
    context: str | None = None


def _service(request: Request) -> RadarService:
    return cast(RadarService, request.app.state.radar_service)


def _guests(request: Request) -> GuestSessionService:
    return cast(GuestSessionService, request.app.state.guest_session_service)


async def _owner(request: Request) -> OwnerIdentity:
    identity = cast(OwnerIdentityService, request.app.state.owner_identity_service)
    return await resume_owner_for_guest(request, identity)


async def _owner_mutation(request: Request, csrf_token: str | None) -> OwnerIdentity:
    owner = await _owner(request)
    settings = request.app.state.settings
    require_trusted_origin(request, trusted_origins(request))
    guest = await _guests(request).verify_csrf(
        request.cookies.get(settings.guest_cookie_name), csrf_token
    )
    if guest.id != owner.source_guest_id:
        raise RadarInvalid
    return owner


def _safe_public(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store, max-age=0"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    )


def _invite(view: RadarInviteView, share_url: str | None = None) -> RadarInviteResponse:
    return RadarInviteResponse(
        id=view.id,
        recipient_label=view.recipient_label,
        context=view.context,
        voice=view.voice,
        mode=view.mode,
        status=view.status,
        created_at=view.created_at,
        expires_at=view.expires_at,
        share_url=share_url,
    )


@router.post(
    "/radar/private-checks",
    response_model=RadarResultResponse,
    # Owner AP2 (21.11.2026): retired; answers 410 RADAR_PRIVATE_CHECK_RETIRED.
    deprecated=True,
    responses=RADAR_CREATE_ERRORS,
    dependencies=[Depends(crisis_guard("recipient_label"))],
)
async def create_private_check(
    body: RadarPrivateCheckRequest,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=128)] = None,
) -> RadarResultResponse | Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        result = await _service(request).create_private_check(
            principal_id=owner.principal_id,
            owner_guest_id=owner.source_guest_id,
            recipient_label=body.recipient_label,
            context=body.context,
            voice=body.voice,
            birth_date=body.birth_date,
            birth_time_mode=body.birth_time_mode,
            birth_time_local=body.birth_time_local,
            place_id=body.place_id,
            consent_version=body.consent_version,
            authorization_attested=body.authorization_attested,
            idempotency_key=idempotency_key,
            keep_weekly=body.keep_weekly,
        )
    except OwnerSessionUnavailable:
        return Response(status_code=401)
    except GuestDomainError:
        return Response(status_code=403)
    except RadarRetired:
        return JSONResponse(
            status_code=410,
            content={
                "type": "about:blank",
                "title": "Private checks are retired",
                "status": 410,
                "code": "RADAR_PRIVATE_CHECK_RETIRED",
            },
            headers={"Cache-Control": "no-store"},
        )
    except RadarChartRequired as error:
        return _creation_problem(error)
    except (RadarLimitReached, RadarConflict) as error:
        return _creation_problem(error)
    except RadarError:
        return Response(status_code=422)
    return RadarResultResponse.model_validate(result)


@router.post(
    "/radar/requests",
    response_model=RadarInviteResponse,
    responses=RADAR_CREATE_ERRORS,
    dependencies=[Depends(crisis_guard("recipient_label"))],
)
async def create_request(
    body: RadarCreateRequest,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=128)] = None,
) -> RadarInviteResponse | Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        view, token = await _service(request).create(
            principal_id=owner.principal_id,
            owner_guest_id=owner.source_guest_id,
            recipient_label=body.recipient_label,
            context=body.context,
            voice=body.voice,
            idempotency_key=idempotency_key,
        )
    except OwnerSessionUnavailable:
        return Response(status_code=401)
    except GuestDomainError:
        return Response(status_code=403)
    except RadarChartRequired as error:
        return _creation_problem(error)
    except (RadarLimitReached, RadarConflict) as error:
        return _creation_problem(error)
    except RadarError:
        return Response(status_code=422)
    return _invite(view, f"/radar/i/{token}")


@router.get("/radar/requests", response_model=tuple[RadarInviteResponse, ...])
async def list_requests(
    request: Request,
    before: UUID | None = None,
    mode: RadarMode | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> tuple[RadarInviteResponse, ...] | Response:
    try:
        owner = await _owner(request)
        views = await _service(request).list_owned(
            owner.principal_id,
            before=before,
            mode=mode,
            limit=limit,
        )
    except OwnerSessionUnavailable:
        return Response(status_code=401)
    except RadarError:
        return Response(status_code=404)
    return tuple(_invite(view) for view in views)


@router.post("/radar/requests/{request_id}/share", response_model=RadarInviteResponse)
async def share_request(
    request_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> RadarInviteResponse | Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        view, token = await _service(request).share_invite(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, GuestDomainError, RadarError):
        return Response(status_code=404)
    return _invite(view, f"/radar/i/{token}")


@router.post("/radar/requests/{request_id}/revoke", status_code=204)
async def revoke_request(
    request_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        await _service(request).revoke(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, GuestDomainError, RadarError):
        return Response(status_code=404)
    return Response(status_code=204)


@router.get("/radar/results/{request_id}", response_model=RadarResultResponse)
async def owner_result(request_id: UUID, request: Request) -> RadarResultResponse | Response:
    try:
        owner = await _owner(request)
        result = await _service(request).result(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, RadarError):
        return Response(status_code=404)
    return RadarResultResponse.model_validate(result)


class RadarAskQuestion(BaseModel):
    id: str
    text: str


class RadarAskQuestionsResponse(BaseModel):
    version: str
    questions: list[RadarAskQuestion]


class RadarAskBasis(BaseModel):
    theme: str
    label: str | None = None
    level_label: str
    technical_note: str | None = None
    evidence_ids: list[str] = Field(default_factory=list)


class RadarAskAnswerResponse(BaseModel):
    version: str
    question_id: str
    question: str
    say: str
    why: str
    try_today: str | None = None
    can_send: str
    refusal: bool
    based_on: RadarAskBasis | None = None


@router.get("/radar/results/{request_id}/ask", response_model=RadarAskQuestionsResponse)
async def ask_questions(
    request_id: UUID, request: Request, response: Response
) -> RadarAskQuestionsResponse | Response:
    """Hợp gu direction B: pre-written questions only, for the owner of a live result."""

    _safe_public(response)
    try:
        owner = await _owner(request)
        questions = await _service(request).ask_questions(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, RadarError):
        return Response(status_code=404, headers=dict(response.headers))
    return RadarAskQuestionsResponse(
        version=ASK_VERSION, questions=[RadarAskQuestion(**item) for item in questions]
    )


@router.get("/radar/results/{request_id}/ask/{question_id}", response_model=RadarAskAnswerResponse)
async def ask_answer(
    request_id: UUID,
    question_id: Annotated[str, Path(pattern=r"^[a-z]{1,16}$")],
    request: Request,
    response: Response,
) -> RadarAskAnswerResponse | Response:
    _safe_public(response)
    try:
        owner = await _owner(request)
        found = await _service(request).ask(owner.principal_id, request_id, question_id)
    except (OwnerSessionUnavailable, RadarError):
        return Response(status_code=404, headers=dict(response.headers))
    return RadarAskAnswerResponse.model_validate(found)


class RadarCardCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Off by default: the card shows no name unless the owner asks for the first letter.
    show_initial: bool = False


class RadarCardResponse(BaseModel):
    id: UUID
    status: str
    created_at: datetime
    expires_at: datetime
    share_url: str | None = None


class PublicRadarCardResponse(BaseModel):
    """A card as anyone with the link sees it: no birth data, no name beyond an initial."""

    version: str
    context: str
    tier: str
    line: str
    initial: str | None = None


def _card(view: RadarCardView, share_url: str | None = None) -> RadarCardResponse:
    return RadarCardResponse(
        id=view.id,
        status=view.status,
        created_at=view.created_at,
        expires_at=view.expires_at,
        share_url=share_url,
    )


@router.post("/radar/results/{request_id}/cards", response_model=RadarCardResponse)
async def create_card(
    request_id: UUID,
    body: RadarCardCreateRequest,
    request: Request,
    response: Response,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> RadarCardResponse | Response:
    """AL1 direction C: a revocable link to a frozen card. 404 while the switch is off."""

    _safe_public(response)
    try:
        owner = await _owner_mutation(request, csrf_token)
        view, token = await _service(request).create_card(
            owner.principal_id, request_id, show_initial=body.show_initial
        )
    except OwnerSessionUnavailable:
        return Response(status_code=401, headers=dict(response.headers))
    except GuestDomainError:
        return Response(status_code=403, headers=dict(response.headers))
    except RadarLimitReached:
        return Response(status_code=429, headers=dict(response.headers))
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    return _card(view, f"/radar/the/{token}")


@router.get("/radar/results/{request_id}/cards", response_model=list[RadarCardResponse])
async def list_cards(
    request_id: UUID, request: Request, response: Response
) -> list[RadarCardResponse] | Response:
    _safe_public(response)
    try:
        owner = await _owner(request)
        views = await _service(request).list_cards(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, RadarError):
        return Response(status_code=404, headers=dict(response.headers))
    return [_card(view) for view in views]


@router.post("/radar/cards/{card_id}/revoke", status_code=204)
async def revoke_card(
    card_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        await _service(request).revoke_card(owner.principal_id, card_id)
    except OwnerSessionUnavailable:
        return Response(status_code=401)
    except GuestDomainError:
        return Response(status_code=403)
    except RadarError:
        return Response(status_code=404)
    return Response(status_code=204)


class RadarWeeklyItem(BaseModel):
    id: UUID
    context: str
    initial: str | None = None
    week_of: date
    easy: str | None = None
    watch: str | None = None
    try_line: str | None = None
    quiet: str | None = None
    expires_at: datetime


class RadarWeeklyResponse(BaseModel):
    version: str
    items: list[RadarWeeklyItem]


@router.get("/radar/weekly", response_model=RadarWeeklyResponse)
async def weekly_pairs(request: Request, response: Response) -> RadarWeeklyResponse | Response:
    """Every kept pair of this owner, so each can always be turned off; 404 without an owner
    session. The week's lines are filled only while "Hai bạn tuần này" is on."""

    _safe_public(response)
    try:
        owner = await _owner(request)
        items = await _service(request).weekly(owner.principal_id)
    except (OwnerSessionUnavailable, RadarError):
        return Response(status_code=404, headers=dict(response.headers))
    return RadarWeeklyResponse(
        version=WEEKLY_VERSION, items=[RadarWeeklyItem.model_validate(item) for item in items]
    )


@router.delete("/radar/weekly/{pair_id}", status_code=204)
async def delete_weekly_pair(
    pair_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    """Turning a pair off deletes it, with the stored birth date."""

    try:
        owner = await _owner_mutation(request, csrf_token)
        await _service(request).delete_weekly(owner.principal_id, pair_id)
    except OwnerSessionUnavailable:
        return Response(status_code=401)
    except GuestDomainError:
        return Response(status_code=403)
    except RadarError:
        return Response(status_code=404)
    return Response(status_code=204)


@router.delete("/radar/results/{request_id}", status_code=204)
async def delete_owner_result(
    request_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    try:
        owner = await _owner_mutation(request, csrf_token)
        await _service(request).delete(owner.principal_id, request_id)
    except (OwnerSessionUnavailable, GuestDomainError, RadarError):
        return Response(status_code=404)
    return Response(status_code=204)


async def _recipient_guest(request: Request) -> UUID:
    settings = request.app.state.settings
    guest = await _guests(request).resume(request.cookies.get(settings.guest_cookie_name))
    return guest.id


def _received_item(view: RadarReceivedView) -> RadarReceivedItem:
    return RadarReceivedItem(
        request_id=view.request_id,
        context=view.context,
        voice=view.voice,
        completed_at=view.completed_at,
        expires_at=view.expires_at,
    )


@router.get("/radar/received", response_model=RadarReceivedListResponse)
async def received_results(
    request: Request,
    before: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> RadarReceivedListResponse | Response:
    """Results B accepted, found by B's own guest session (P09 D2): no receipt needed."""
    try:
        views = await _service(request).received(
            await _recipient_guest(request), before=before, limit=limit
        )
    except GuestDomainError:
        return Response(status_code=401)
    except RadarError:
        return Response(status_code=404)
    return RadarReceivedListResponse(
        items=[_received_item(view) for view in views],
        next_before=views[-1].request_id if len(views) == limit else None,
    )


@router.get("/radar/received/{request_id}", response_model=PublicRadarResultResponse)
async def received_result(
    request_id: UUID, request: Request
) -> PublicRadarResultResponse | Response:
    try:
        result = await _service(request).received_result(
            await _recipient_guest(request), request_id
        )
    except (GuestDomainError, RadarError):
        return Response(status_code=404)
    return PublicRadarResultResponse.model_validate(result)


@router.post("/radar/received/{request_id}/withdraw", status_code=204)
async def withdraw_received(
    request_id: UUID,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    settings = request.app.state.settings
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guests(request).verify_csrf(
            request.cookies.get(settings.guest_cookie_name), csrf_token
        )
        await _service(request).withdraw_received(guest.id, request_id)
    except (GuestDomainError, RadarError):
        return Response(status_code=404)
    return Response(status_code=204)


@public_router.post("/public/radar/invite/withdraw", status_code=204)
async def withdraw_by_invite(
    body: RadarInviteWithdrawRequest, request: Request, response: Response
) -> Response:
    """B withdraws by proving possession of the invite link, without receipt or session.

    Withdraw only: A holds the same link, so it never opens B's view.
    """
    _safe_public(response)
    try:
        require_trusted_origin(request, trusted_origins(request))
        await _service(request).withdraw_by_invite(body.token)
    except CsrfRejected:
        return Response(status_code=403, headers=dict(response.headers))
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    response.status_code = 204
    return response


@public_router.get("/public/radar/current", response_model=PublicRadarInviteResponse)
async def current_invite(
    request: Request,
    response: Response,
    token: Annotated[str | None, Cookie(alias=RADAR_COOKIE)] = None,
) -> PublicRadarInviteResponse | Response:
    _safe_public(response)
    try:
        invite = await _service(request).preview(token or "")
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    return PublicRadarInviteResponse(
        request_id=invite.request_id,
        context=invite.context,
        voice=invite.voice,
        expires_at=invite.expires_at,
        weekly_offer=invite.weekly_offer,
    )


@public_router.post("/public/radar/current/accept", response_model=PublicRadarResultResponse)
async def accept_invite(
    body: RadarAcceptRequest,
    request: Request,
    response: Response,
    token: Annotated[str | None, Cookie(alias=RADAR_COOKIE)] = None,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> PublicRadarResultResponse | Response:
    _safe_public(response)
    settings = request.app.state.settings
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guests(request).verify_csrf(
            request.cookies.get(settings.guest_cookie_name), csrf_token
        )
        result = await _service(request).accept(
            token or "",
            recipient_guest_id=guest.id,
            consent_version=body.consent_version,
            expected_request_id=body.request_id,
        )
    except GuestDomainError:
        return Response(status_code=401, headers=dict(response.headers))
    except RadarChartRequired:
        return Response(status_code=409, headers=dict(response.headers))
    except RadarError:
        return Response(status_code=422, headers=dict(response.headers))
    response.set_cookie(
        RADAR_RECEIPT_COOKIE,
        token_cookie_value(result.receipt_token),
        httponly=True,
        secure=settings.guest_cookie_secure,
        samesite="strict",
        max_age=int(RECEIPT_TTL.total_seconds()),
        path="/v1/public/radar/receipt",
    )
    response.delete_cookie(RADAR_COOKIE, path="/v1/public/radar")
    return PublicRadarResultResponse.model_validate(
        {
            "request_id": result.request_id,
            "mode": RadarMode.CONSENTED_INVITE,
            **result.result,
        }
    )


@public_router.post("/public/radar/current/accept-date", response_model=PublicRadarResultResponse)
async def accept_invite_with_date(
    body: RadarDateAcceptRequest,
    request: Request,
    response: Response,
    token: Annotated[str | None, Cookie(alias=RADAR_COOKIE)] = None,
) -> PublicRadarResultResponse | Response:
    """AL1 one-field invite. 404 while the invite-first consent is off or unapproved.

    No guest session: the capability cookie (SameSite=Lax, path-bound), the trusted Origin and the
    bound ``request_id`` guard the action, as for decline and invite-link withdrawal. The token is
    single use: completing it moves the invite out of ``pending`` under a row lock.
    """

    _safe_public(response)
    service = _service(request)
    if not service.invite_first_enabled:
        return Response(status_code=404, headers=dict(response.headers))
    settings = request.app.state.settings
    try:
        require_trusted_origin(request, trusted_origins(request))
        result = await service.accept_with_date(
            token or "",
            birth_date=body.birth_date,
            consent_version=body.consent_version,
            expected_request_id=body.request_id,
            keep_weekly=body.keep_weekly,
        )
    except CsrfRejected:
        return Response(status_code=403, headers=dict(response.headers))
    except RadarChartRequired:
        return Response(status_code=404, headers=dict(response.headers))
    except RadarError:
        return Response(status_code=422, headers=dict(response.headers))
    response.set_cookie(
        RADAR_RECEIPT_COOKIE,
        token_cookie_value(result.receipt_token),
        httponly=True,
        secure=settings.guest_cookie_secure,
        samesite="strict",
        max_age=int(RECEIPT_TTL.total_seconds()),
        path="/v1/public/radar/receipt",
    )
    response.delete_cookie(RADAR_COOKIE, path="/v1/public/radar")
    return PublicRadarResultResponse.model_validate(
        {
            "request_id": result.request_id,
            "mode": RadarMode.CONSENTED_INVITE,
            **result.result,
        }
    )


@public_router.get("/public/radar/cards/{token}", response_model=PublicRadarCardResponse)
async def public_card(
    token: str, request: Request, response: Response
) -> PublicRadarCardResponse | Response:
    """The card behind a link: no-store, no-referrer, noindex; one not-found for every refusal
    (off, unknown, revoked, expired, result gone or withdrawn)."""

    _safe_public(response)
    try:
        snapshot = await _service(request).card(token)
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    return PublicRadarCardResponse.model_validate(snapshot)


@public_router.get("/public/radar/consent-options", response_model=RadarConsentOptionsResponse)
async def consent_options(request: Request, response: Response) -> RadarConsentOptionsResponse:
    """No personal data; tells the web which consent screens it may show (AL1)."""

    _safe_public(response)
    service = _service(request)
    sentences = invite_first_sentences() if service.invite_first_enabled else None
    return RadarConsentOptionsResponse(
        card_links=service.share_card_links_enabled,
        weekly=service.weekly_enabled,
        weekly_sentences=(weekly_sentences() or {}) if service.weekly_enabled else {},
        invite_first=sentences is not None,
        sentences=sentences or {},
        authorized_input_version=(
            AUTHORIZED_DATE_INPUT_VERSION if sentences is not None else AUTHORIZED_INPUT_VERSION
        ),
        date_consent_version=DATE_CONSENT_VERSION,
    )


@public_router.post("/public/radar/current/decline", status_code=204)
async def decline_invite(
    body: RadarBoundActionRequest,
    request: Request,
    response: Response,
    token: Annotated[str | None, Cookie(alias=RADAR_COOKIE)] = None,
) -> Response:
    _safe_public(response)
    require_trusted_origin(request, trusted_origins(request))
    try:
        invite = await _service(request).preview(token or "")
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    if invite.request_id != body.request_id:
        return Response(status_code=409, headers=dict(response.headers))
    response.delete_cookie(RADAR_COOKIE, path="/v1/public/radar")
    response.status_code = 204
    return response


@public_router.post("/public/radar/receipt/withdraw", status_code=204)
async def withdraw_result(
    body: RadarBoundActionRequest,
    request: Request,
    response: Response,
    receipt: Annotated[str | None, Cookie(alias=RADAR_RECEIPT_COOKIE)] = None,
) -> Response:
    _safe_public(response)
    try:
        require_trusted_origin(request, trusted_origins(request))
        await _service(request).withdraw(receipt or "", expected_request_id=body.request_id)
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    response.delete_cookie(RADAR_RECEIPT_COOKIE, path="/v1/public/radar/receipt")
    response.status_code = 204
    return response


@public_router.get("/public/radar/receipt", response_model=PublicRadarResultResponse)
async def receipt_result(
    request: Request,
    response: Response,
    receipt: Annotated[str | None, Cookie(alias=RADAR_RECEIPT_COOKIE)] = None,
) -> PublicRadarResultResponse | Response:
    _safe_public(response)
    try:
        result = await _service(request).receipt_result(receipt or "")
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    return PublicRadarResultResponse.model_validate(result)


@public_router.get("/public/radar/{token}", response_model=PublicRadarInviteResponse)
async def public_preview(
    token: str, request: Request, response: Response
) -> PublicRadarInviteResponse | Response:
    _safe_public(response)
    # The path token becomes a cookie below. Refuse anything that is not the issued
    # capability shape up front (the service would also answer 404 for it).
    if not is_token_cookie_value(token):
        return Response(status_code=404, headers=dict(response.headers))
    try:
        invite = await _service(request).preview(token)
    except RadarError:
        return Response(status_code=404, headers=dict(response.headers))
    settings = request.app.state.settings
    response.set_cookie(
        RADAR_COOKIE,
        token_cookie_value(token),
        httponly=True,
        secure=settings.guest_cookie_secure,
        samesite="lax",
        max_age=7 * 86400,
        path="/v1/public/radar",
    )
    return PublicRadarInviteResponse(
        request_id=invite.request_id,
        context=invite.context,
        voice=invite.voice,
        expires_at=invite.expires_at,
        weekly_offer=invite.weekly_offer,
    )
