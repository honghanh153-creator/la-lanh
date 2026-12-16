"""Hand a response that carries money prose to the client while the consent is held.

Decision #709 section 6.5 (review auto-2 on #1127): asking the consent once more at the end of
the handler is a read, and a withdrawal can commit right after it, before the bytes leave. This
response closes that gap. The body is rendered first; then, at the moment the server is about to
send it, the consent is read under a shared lock on the owner (``hold_money_generation``) and the
send happens inside that lock. A withdrawal waits for the send to finish, or has committed
already: then nothing of the body is sent and the ``refused`` response goes out instead.

The hold lasts until the last byte left the outermost layer of the app (review auto-3 on #1127):
the app's own middleware buffers the body, so the end of the response's own send is not enough.
``FinalSendMiddleware`` (outermost, plain ASGI) tells this response when that happened; without it
the response is not sent at all.

The send has a time limit so a stalled client cannot hold a withdrawal for long; past it the
response is cancelled (the connection is dropped), which is the "cancel pending responses" side.
Bytes that already reached the client cannot be recalled; that limit is documented, not hidden.
Nothing is logged here.
"""

import asyncio
from collections.abc import Mapping
from typing import Any
from uuid import UUID

from starlette.responses import JSONResponse, Response
from starlette.types import Receive, Scope, Send

from app.domains.readings.money_lens import MoneyConsentChecker, hold_money_generation
from app.middleware.final_send import FINAL_SEND_SCOPE_KEY, FinalSend

__all__ = ["SEND_LIMIT_SECONDS", "MoneyDeliveryResponse", "hold_money_generation"]

# Longest a hand-over may hold the owner lock (seconds). A normal response takes milliseconds.
SEND_LIMIT_SECONDS = 15.0


class MoneyDeliveryResponse(JSONResponse):
    """JSON that is only sent while ``generation`` is still the owner's live consent generation."""

    def __init__(
        self,
        content: Any,
        *,
        consent: MoneyConsentChecker,
        guest_id: UUID,
        generation: UUID,
        refused: Response,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        super().__init__(content=content, headers=dict(headers or {}))
        self._consent = consent
        self._guest_id = guest_id
        self._generation = generation
        self._refused = refused

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        final_send = scope.get(FINAL_SEND_SCOPE_KEY)
        if not isinstance(final_send, FinalSend):
            # Without the outermost layer nothing says when the bytes left: fail closed, before
            # the hold is taken and before any byte of the body is sent.
            raise RuntimeError("money delivery needs the outermost FinalSendMiddleware")
        async with hold_money_generation(self._consent, self._guest_id) as live:
            target: Response = (
                self if live == self._generation else self._refused  # fail closed on any doubt
            )
            async with asyncio.timeout(SEND_LIMIT_SECONDS):
                if target is self:
                    await JSONResponse.__call__(self, scope, receive, send)
                    # Returning from the send above only means the middleware inside the app took
                    # the body. Keep the hold until the last byte was handed to the server.
                    await final_send.wait()
                else:
                    await target(scope, receive, send)
