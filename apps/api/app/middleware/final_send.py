"""Tell a response when its last byte has left the outermost layer of the app.

Review auto-3 on #1127: a response that carries money prose is handed over inside the consent
hold (``app.api.v1.money_delivery``). Returning from the response's own ``send`` is not "the bytes
left": the app also has middleware built on ``BaseHTTPMiddleware`` (correlation id, metrics,
admission, the cache policy), which takes the body from an in-memory stream and writes it to the
server later. A hold released at the end of the inner send could therefore be released, and a
withdrawal commit, while the prose is still on its way out.

This is the outermost layer, a plain ASGI one so it buffers nothing. It puts a ``FinalSend`` in the
request scope and wraps the real ``send``: the tracker is set when the final body message has been
handed to the server (or failed, or the app call ended), whichever comes first. It never reads or
changes a message and logs nothing. A response without a reason to wait never looks at it.
"""

import asyncio

from starlette.types import ASGIApp, Message, Receive, Scope, Send

FINAL_SEND_SCOPE_KEY = "la_lanh.final_send"


class FinalSend:
    """Set once the last body message of the response was handed to the server."""

    def __init__(self) -> None:
        self._event = asyncio.Event()

    def set(self) -> None:
        self._event.set()

    def is_set(self) -> bool:
        return self._event.is_set()

    async def wait(self) -> None:
        await self._event.wait()


class FinalSendMiddleware:
    """Outermost ASGI layer: reports when the response has left the app."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        tracker = FinalSend()
        scope[FINAL_SEND_SCOPE_KEY] = tracker

        async def tracked(message: Message) -> None:
            try:
                await send(message)
            finally:
                # Handed over, or the server refused it (client gone): nothing is left to leave.
                if message["type"] == "http.response.body" and not message.get("more_body", False):
                    tracker.set()

        try:
            await self.app(scope, receive, tracked)
        finally:
            tracker.set()  # the app call ended with or without a body: never wait on it again
