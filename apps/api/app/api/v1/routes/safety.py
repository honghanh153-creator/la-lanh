"""Read-only safety copy for screens that have no free-text box (US-27, #1277).

The Nghỉ page shows one support line (crisis.rest.notice, owner-only). This route only reads that
one registry entry and answers ``text: null`` while it is pending. It takes no input, stores
nothing, opens no session and logs nothing a user typed. The v1 middleware already adds
``Cache-Control: no-store``.
"""

from fastapi import APIRouter
from pydantic import BaseModel

from app.domains.safety.crisis import REST_COPY_ID, rest_notice_text

router = APIRouter()


class SupportNoticeResponse(BaseModel):
    copy_id: str
    text: str | None


@router.get(
    "/safety/support-notice",
    operation_id="getSupportNotice",
    response_model=SupportNoticeResponse,
)
async def support_notice() -> SupportNoticeResponse:
    # None until the owner approves crisis.rest.notice: the page then shows no support line.
    return SupportNoticeResponse(copy_id=REST_COPY_ID, text=rest_notice_text())
