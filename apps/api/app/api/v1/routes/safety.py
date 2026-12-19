"""Read-only safety copy for screens that have no free-text box (US-27, #1277).

The Nghỉ page shows the approved support sentence, and it must be the same words the crisis
guard answers with. This route only reads that one registry entry: no input, no storage, no
session, no log of anything the user typed. The v1 middleware already adds ``Cache-Control:
no-store``.
"""

from fastapi import APIRouter
from pydantic import BaseModel

from app.domains.safety.crisis import crisis_notice

router = APIRouter()


class SupportNoticeResponse(BaseModel):
    copy_id: str
    text: str


@router.get(
    "/safety/support-notice",
    operation_id="getSupportNotice",
    response_model=SupportNoticeResponse,
)
async def support_notice() -> SupportNoticeResponse:
    notice = crisis_notice()
    return SupportNoticeResponse(copy_id=notice.copy_id, text=notice.text)
