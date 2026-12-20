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
response is cancelled and so is the send at the outermost layer, which is awaited before the hold
is released (review auto-4 on #1127), so no pending body message leaves after a withdrawal.
Bytes that already reached the client cannot be recalled; that limit is documented, not hidden.
Nothing is logged here.

The hold is released even when the response is cancelled. A client that goes away makes the app's
middleware cancel this response while it leaves the hold; a release cut in half by that
cancellation drops the database connection mid-way and leaves its close pending (on CI it kept the
whole test run from ending, #1127). The release therefore runs as its own task that the
cancellation cannot reach.
"""

import asyncio
from collections.abc import Mapping
from contextlib import AsyncExitStack
from typing import Any
from uuid import UUID

from starlette.responses import JSONResponse, Response
from starlette.types import Receive, Scope, Send

from app.domains.readings.money_lens import MoneyConsentChecker, hold_money_generation
from app.middleware.final_send import FINAL_SEND_SCOPE_KEY, FinalSend

__all__ = ["SEND_LIMIT_SECONDS", "MoneyDeliveryResponse", "hold_money_generation"]

# Longest a hand-over may hold the owner lock (seconds). A normal response takes milliseconds.
SEND_LIMIT_SECONDS = 15.0

# Releases in progress: the event loop keeps only weak references to tasks.
_RELEASING: set["asyncio.Task[None]"] = set()


async def _release(stack: AsyncExitStack, final_send: FinalSend | None) -> None:
    """Close the hold to the end, whatever happens to the caller meanwhile.

    First the outer send is stopped and awaited (review auto-4 on #1127): a body message still
    pending there must not leave once the hold is gone and a withdrawal can complete. A send that
    already finished is untouched. ``final_send`` is ``None`` when no prose was handed over (the
    refusal carries none and must be left to finish).
    """

    async def finish() -> None:
        try:
            if final_send is not None:
                await final_send.abort()
        finally:
            await stack.aclose()

    task = asyncio.ensure_future(finish())
    _RELEASING.add(task)
    task.add_done_callback(_RELEASING.discard)
    await asyncio.shield(task)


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
        stack = AsyncExitStack()
        live = await stack.enter_async_context(hold_money_generation(self._consent, self._guest_id))
        prose_pending = False
        try:
            target: Response = (
                self if live == self._generation else self._refused  # fail closed on any doubt
            )
            async with asyncio.timeout(SEND_LIMIT_SECONDS):
                if target is self:
                    final_send.arm()  # from here every message can be cancelled at the outer send
                    prose_pending = True
                    await JSONResponse.__call__(self, scope, receive, send)
                    # Returning from the send above only means the middleware inside the app took
                    # the body. Keep the hold until the last byte was handed to the server.
                    await final_send.wait()
                    prose_pending = False  # the last byte left: nothing is pending
                else:
                    await target(scope, receive, send)
        finally:
            await _release(stack, final_send if prose_pending else None)
