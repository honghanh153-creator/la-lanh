"""/v1/session/money-consent: accept, status, withdraw (#935 AC2). Off by default.

The owner is the guest of the session cookie; accept and withdraw also need a trusted Origin and
the CSRF token. The client sends only the version id it was shown; the server compares it with
the configured owner-approved version and never returns or accepts a generation id. Every answer,
error included, is ``no-store`` and echoes no input.

While ``money_consent_enabled`` is off, accept and status answer 404 exactly like a path that
does not exist. That includes a body that is missing, empty or malformed: the switch is checked
before FastAPI reads or validates the body (``_SwitchedRoute``), so the answer never turns into a
422. Withdraw is never gated by the switch: nobody is stuck with a consent they cannot end.
"""

from collections.abc import Callable, Coroutine
from typing import Annotated, Any, cast

from fastapi import APIRouter, Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field

from app.domains.guest.errors import GuestDomainError
from app.domains.guest.service import GuestSessionService
from app.domains.money_consent import MoneyConsentService
from app.infrastructure.csrf import require_trusted_origin, trusted_origins


class _SwitchedRoute(APIRoute):
    """Answer 404 while the switch is off, before the request body is read or validated.

    A dependency or the handler body runs only after FastAPI has parsed the body, so a missing or
    broken body would answer 422 and tell a caller the route exists. Wrapping the route handler
    puts the check first. The published OpenAPI contract is unchanged. Only accept and status are
    wrapped; withdraw is registered on a router without this class.
    """

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        original = super().get_route_handler()

        async def guarded(request: Request) -> Response:
            _require_on(request)
            return await original(request)

        return guarded


router = APIRouter()
_switched = APIRouter(route_class=_SwitchedRoute)
_NO_STORE = {"Cache-Control": "no-store, max-age=0"}


class MoneyConsentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent_version: str = Field(min_length=1, max_length=64)


class MoneyConsentStatusResponse(BaseModel):
    version: str
    consented: bool


class MoneyConsentProblem(BaseModel):
    type: str = "about:blank"
    title: str
    status: int
    code: str


def _guests(request: Request) -> GuestSessionService:
    return cast(GuestSessionService, request.app.state.guest_session_service)


def _consent(request: Request) -> MoneyConsentService:
    return cast(MoneyConsentService, request.app.state.money_consent)


def _require_on(request: Request) -> MoneyConsentService:
    service = _consent(request)
    if not service.enabled:
        raise HTTPException(status_code=404)
    return service


def _problem(error: GuestDomainError) -> Response:
    return JSONResponse(
        status_code=error.status_code,
        content={
            "type": "about:blank",
            "title": "Money consent request was rejected",
            "status": error.status_code,
            "code": error.code,
        },
        media_type="application/problem+json",
        headers=_NO_STORE,
    )


_PROBLEMS: dict[int | str, dict[str, Any]] = {
    401: {"model": MoneyConsentProblem},
    403: {"model": MoneyConsentProblem},
    422: {"model": MoneyConsentProblem},
    503: {"model": MoneyConsentProblem},
}


@_switched.post("/session/money-consent", status_code=204, responses=_PROBLEMS)
async def accept_money_consent(
    body: MoneyConsentRequest,
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    service = _consent(request)
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guests(request).verify_csrf(
            request.cookies.get(request.app.state.settings.guest_cookie_name), csrf_token
        )
        await service.accept(guest.id, body.consent_version)
    except GuestDomainError as error:
        return _problem(error)
    return Response(status_code=204, headers=_NO_STORE)


@_switched.get(
    "/session/money-consent",
    response_model=MoneyConsentStatusResponse,
    responses={401: {"model": MoneyConsentProblem}, 503: {"model": MoneyConsentProblem}},
)
async def get_money_consent(request: Request) -> Response | dict[str, object]:
    service = _consent(request)
    try:
        guest = await _guests(request).resume(
            request.cookies.get(request.app.state.settings.guest_cookie_name)
        )
        status = await service.status(guest.id)
    except GuestDomainError as error:
        return _problem(error)
    return JSONResponse(
        {"version": status.version, "consented": status.consented}, headers=_NO_STORE
    )


router.include_router(_switched)


@router.delete("/session/money-consent", status_code=204, responses=_PROBLEMS)
async def withdraw_money_consent(
    request: Request,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> Response:
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await _guests(request).verify_csrf(
            request.cookies.get(request.app.state.settings.guest_cookie_name), csrf_token
        )
        await _consent(request).withdraw(guest.id)
    except GuestDomainError as error:
        return _problem(error)
    return Response(status_code=204, headers=_NO_STORE)
