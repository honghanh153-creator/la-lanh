"""Hand a response that carries money prose to the client while the consent is held.

Decision #709 section 6.5 (review auto-2 on #1127): asking the consent once more at the end of
the handler is a read, and a withdrawal can commit right after it, before the bytes leave. This
response closes that gap. The body is rendered first; then, at the moment the server is about to
send it, the consent is read under a shared lock on the owner (``hold_money_generation``) and the
send happens inside that lock. A withdrawal waits for the send to finish, or has committed
already: then nothing of the body is sent and the ``refused`` response goes out instead.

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
        async with hold_money_generation(self._consent, self._guest_id) as live:
            target: Response = (
                self if live == self._generation else self._refused  # fail closed on any doubt
            )
            async with asyncio.timeout(SEND_LIMIT_SECONDS):
                if target is self:
                    await JSONResponse.__call__(self, scope, receive, send)
                else:
                    await target(scope, receive, send)
