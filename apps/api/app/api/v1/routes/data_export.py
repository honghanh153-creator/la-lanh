"""POST /v1/session/data-export: the owner's own data as a private JSON file.

POST, not GET: the file is a bulk disclosure, so it takes the same proofs as a mutation (session
cookie, X-CSRF-Token and a trusted Origin, or the native client marker). A cross-site link,
prefetcher or crawler therefore cannot make a browser fetch it. The admission middleware limits
the rate per peer and globally. The private-response middleware already marks every /v1 response
``no-store``; this route repeats it with ``Pragma: no-cache``, ``nosniff`` and a fixed,
non-identifying attachment name. Nothing in the file is logged.
"""

from typing import Annotated, Any, cast

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from app.api.v1.money_delivery import MoneyDeliveryResponse
from app.domains.data_export.errors import DataExportBusy
from app.domains.data_export.models import DataExport
from app.domains.data_export.service import DataExportService
from app.domains.guest.errors import GuestDomainError
from app.domains.guest.service import GuestSessionService
from app.domains.readings.money_lens import (
    DenyAllMoneyConsent,
    MoneyConsentChecker,
    MoneyKeyRing,
    MoneyKeyRingError,
)
from app.infrastructure.csrf import require_trusted_origin, trusted_origins

router = APIRouter()

EXPORT_FILENAME = "la-lanh-du-lieu-cua-toi.json"
EXPORT_HEADERS = {
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


def _money_ring(settings: Any) -> MoneyKeyRing | None:
    """The kept HMAC keys, or None (no ring means no money reading in the file)."""

    raw = settings.money_hmac_keys.get_secret_value() if settings.money_hmac_keys else None
    try:
        return MoneyKeyRing.parse(raw)
    except MoneyKeyRingError:
        return None


def _problem(error: GuestDomainError | DataExportBusy) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={
            "type": "about:blank",
            "title": "Data export request was rejected",
            "status": error.status_code,
            "code": error.code,
        },
        headers=EXPORT_HEADERS,
        media_type="application/problem+json",
    )


@router.post(
    "/session/data-export",
    response_model=DataExport,
    responses={401: {}, 403: {}, 409: {}, 429: {}},
)
async def export_my_data(
    request: Request,
    response: Response,
    csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> DataExport | Response:
    settings = request.app.state.settings
    try:
        require_trusted_origin(request, trusted_origins(request))
        guest = await cast(
            GuestSessionService, request.app.state.guest_session_service
        ).verify_csrf(request.cookies.get(settings.guest_cookie_name), csrf_token)
        consent = cast(
            MoneyConsentChecker,
            getattr(request.app.state, "money_consent", DenyAllMoneyConsent()),
        )
        export, generation = await cast(
            DataExportService, request.app.state.data_export_service
        ).export_for_delivery(guest.id, money_consent=consent, money_ring=_money_ring(settings))
    except (GuestDomainError, DataExportBusy) as error:
        return _problem(error)
    headers = {**EXPORT_HEADERS, "Content-Disposition": f'attachment; filename="{EXPORT_FILENAME}"'}
    if generation is not None:
        # The file carries money text: it is sent only while that consent is held (#709 section
        # 6.5, review auto-2 on #1127). A withdrawal that won meanwhile answers 409 "ask again":
        # the next file is built without money. Nothing of the file leaves in that case.
        return MoneyDeliveryResponse(
            jsonable_encoder(export),
            consent=consent,
            guest_id=guest.id,
            generation=generation,
            refused=_problem(DataExportBusy()),
            headers=headers,
        )
    response.headers.update(headers)
    return export
