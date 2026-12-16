"""The consent hold lasts until the last byte left the OUTERMOST layer of the app (#711, decision
#709 section 6.5, review auto-3 on #1127).

Review auto-2 made the response of money prose leave inside the hold, but the hold ended when the
response's own ``send`` returned. The app also has ``BaseHTTPMiddleware`` layers (correlation id,
metrics, admission, cache policy) that take the body from an in-memory stream and write it later,
so a withdrawal could finish while the prose was still on its way out.

These tests drive the REAL, complete app (all its middleware) at the ASGI level and pause the
outermost ``send`` at the last body message, which is where the server would take the bytes. A
withdrawal that arrives while it is paused must not complete; it completes once the prose has left.
PostgreSQL's shared lock is modelled by a counter (``_LockedConsent``): what is proven here is the
ORDER of hold, outer send and withdrawal across the whole middleware stack; that the database lock
really blocks the withdrawal is proven in ``tests/guest/test_money_consent_postgres.py``.
Synthetic guests, keys and sentences only.
"""

# ruff: noqa: F811
import asyncio
import json
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Any, cast
from uuid import UUID

import pytest
from starlette.responses import JSONResponse
from starlette.types import Message

from app.api.v1 import money_delivery
from app.main import create_app
from app.middleware.final_send import FinalSendMiddleware
from tests.readings.test_money_lens_storage import _note, _state, registry  # noqa: F401
from tests.readings.test_money_read_fence import (  # noqa: F401  (world is a fixture)
    COOKIE,
    STORY,
    Client,
    _with_money,
    world,
)


class _LockedConsent:
    """The real consent, plus the one property of the database lock that matters here: a
    withdrawal waits until no hand-over holds the consent, and a hold after it sees nothing."""

    def __init__(self, real: Any, events: list[str]) -> None:
        self._real = real
        self._events = events
        self._holders = 0
        self._changed = asyncio.Condition()
        self.withdrawn = False
        self.release_takes = 0.0  # the database release is an await too (rollback, close)

    def __getattr__(self, name: str) -> Any:
        return getattr(self._real, name)

    async def money_generation(self, guest_id: UUID) -> UUID | None:
        return None if self.withdrawn else await self._real.money_generation(guest_id)

    @asynccontextmanager
    async def hold_generation(self, guest_id: UUID) -> AsyncIterator[UUID | None]:
        if self.withdrawn:
            yield None
            return
        async with self._real.hold_generation(guest_id) as generation:
            self._holders += 1
            self._events.append("hold")
            try:
                yield generation
            finally:
                try:
                    await asyncio.sleep(self.release_takes)
                except asyncio.CancelledError:
                    self._events.append("release-interrupted")  # a half-done database release
                    raise
                finally:
                    await self._free()

    async def _free(self) -> None:
        async with self._changed:
            self._holders -= 1
            self._events.append("release")
            self._changed.notify_all()

    async def withdraw_when_free(self) -> None:
        async with self._changed:
            await self._changed.wait_for(lambda: self._holders == 0)
            self.withdrawn = True
            self._events.append("withdrawn")


def _scope(client: Any, headers: dict[str, str], story: str) -> tuple[dict[str, Any], bytes]:
    body = json.dumps({"background_lens": "money", "money_situation": story}).encode()
    raw = [
        (b"host", b"127.0.0.1:5173"),
        (b"content-type", b"application/json"),
        (b"content-length", str(len(body)).encode()),
        (b"cookie", f"{COOKIE}={client.cookies.get(COOKIE)}".encode()),
        *[(k.lower().encode(), v.encode()) for k, v in headers.items()],
    ]
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/v1/daily-note/context",
        "raw_path": b"/v1/daily-note/context",
        "query_string": b"",
        "root_path": "",
        "headers": raw,
        "client": ("127.0.0.1", 50000),
        "server": ("127.0.0.1", 5173),
    }
    return scope, body


class _Outer:
    """A server stand-in: takes the request, and holds the LAST body message until told."""

    def __init__(self, body: bytes, events: list[str]) -> None:
        self._body = body
        self._events = events
        self.sent: list[Message] = []
        self.at_last_message = asyncio.Event()
        self.resume = asyncio.Event()
        self.finished = asyncio.Event()
        self.fail_at_last = False
        self.pause_at_prose = False  # hold the first NON-EMPTY body message instead
        self.at_prose = asyncio.Event()
        self._served = False

    async def receive(self) -> Message:
        if not self._served:
            self._served = True
            return {"type": "http.request", "body": self._body, "more_body": False}
        await self.finished.wait()
        return {"type": "http.disconnect"}

    async def send(self, message: Message) -> None:
        if self.pause_at_prose and message["type"] == "http.response.body" and message.get("body"):
            self._events.append("outer-prose-offered")
            self.at_prose.set()
            try:
                await self.resume.wait()
            except asyncio.CancelledError:
                self._events.append("outer-send-cancelled")
                raise
            self._events.append("outer-prose-sent")
            self.sent.append(message)
            return
        if message["type"] == "http.response.body" and not message.get("more_body", False):
            self._events.append("outer-last-message-offered")
            self.at_last_message.set()
            await self.resume.wait()
            if self.fail_at_last:
                self._events.append("outer-send-failed")
                raise ConnectionResetError("client went away")
            self._events.append("outer-last-message-sent")
        self.sent.append(message)

    def text(self) -> str:
        return b"".join(
            m.get("body", b"") for m in self.sent if m["type"] == "http.response.body"
        ).decode()

    def status(self) -> int:
        return int(next(m["status"] for m in self.sent if m["type"] == "http.response.start"))


async def _settle() -> None:
    for _ in range(30):
        await asyncio.sleep(0)
    await asyncio.sleep(0.05)


def _arm(client: Any, headers: dict[str, str]) -> tuple[Any, list[str], _Outer, dict[str, Any]]:
    events: list[str] = []
    state = _state(client)
    consent = _LockedConsent(state.money_consent, events)
    state.money_consent = consent
    scope, body = _scope(client, headers, STORY)
    return consent, events, _Outer(body, events), scope


async def _serve(client: Any, scope: dict[str, Any], outer: _Outer) -> None:
    await client.app(scope, outer.receive, outer.send)


def _run(client: Any, work: Callable[[], Awaitable[None]]) -> None:
    client.portal.call(work)


def test_a_withdrawal_during_the_outer_send_waits_until_the_prose_has_left(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    consent, events, outer, scope = _arm(client, headers)

    async def work() -> None:
        app_call = asyncio.create_task(_serve(client, scope, outer))
        await asyncio.wait_for(outer.at_last_message.wait(), 10)
        await _settle()  # every middleware has taken the body; only the server send is pending
        withdrawal = asyncio.create_task(consent.withdraw_when_free())
        await _settle()
        assert not withdrawal.done(), (
            f"withdrawal completed while the prose was still leaving: {events}"
        )
        outer.resume.set()
        await asyncio.wait_for(app_call, 10)
        outer.finished.set()
        await asyncio.wait_for(withdrawal, 10)

    _run(client, work)
    assert outer.status() == 200 and _note(STORY) in outer.text()
    assert events.index("outer-last-message-sent") < events.index("release")
    assert events.index("release") < events.index("withdrawn")


def test_a_withdrawal_that_won_first_sends_the_refusal_and_no_prose(world: Client) -> None:
    client, headers = world
    _with_money(client, headers)
    consent, _events, outer, scope = _arm(client, headers)

    async def work() -> None:
        await consent.withdraw_when_free()
        outer.resume.set()
        await asyncio.wait_for(_serve(client, scope, outer), 10)
        outer.finished.set()

    _run(client, work)
    assert outer.status() == 403 and _note(STORY) not in outer.text()


def test_an_outer_send_that_fails_releases_the_hold(world: Client) -> None:
    """A client that went away must not keep a withdrawal waiting: nothing is left to leave."""

    client, headers = world
    _with_money(client, headers)
    consent, events, outer, scope = _arm(client, headers)
    outer.fail_at_last = True

    async def work() -> None:
        app_call = asyncio.create_task(_serve(client, scope, outer))
        await asyncio.wait_for(outer.at_last_message.wait(), 10)
        withdrawal = asyncio.create_task(consent.withdraw_when_free())
        outer.resume.set()
        await asyncio.gather(app_call, return_exceptions=True)
        outer.finished.set()
        await asyncio.wait_for(withdrawal, 10)

    _run(client, work)
    assert "outer-send-failed" in events and "withdrawn" in events


def test_a_response_cancelled_by_a_gone_client_still_finishes_releasing_the_hold(
    world: Client,
) -> None:
    """The app's middleware cancels the response when the outer send fails. That cancellation must
    not cut the release of the hold in half: a database connection dropped mid-release keeps its
    close pending, which on CI kept the whole test run from ending (#1127, run 49763508538)."""

    client, headers = world
    _with_money(client, headers)
    consent, events, outer, scope = _arm(client, headers)
    consent.release_takes = 0.05
    outer.fail_at_last = True

    async def work() -> None:
        app_call = asyncio.create_task(_serve(client, scope, outer))
        await asyncio.wait_for(outer.at_last_message.wait(), 10)
        withdrawal = asyncio.create_task(consent.withdraw_when_free())
        outer.resume.set()
        await asyncio.wait_for(asyncio.gather(app_call, return_exceptions=True), 10)
        outer.finished.set()
        await asyncio.wait_for(withdrawal, 10)  # the release ran to its end

    _run(client, work)
    assert "outer-send-failed" in events
    assert "release-interrupted" not in events, events
    assert events.index("release") < events.index("withdrawn")


def test_a_stalled_outer_send_is_cut_at_the_time_limit(
    world: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A server that never takes the last byte cannot hold a withdrawal beyond the limit."""

    client, headers = world
    _with_money(client, headers)
    monkeypatch.setattr(money_delivery, "SEND_LIMIT_SECONDS", 0.3)
    consent, events, outer, scope = _arm(client, headers)

    async def work() -> None:
        app_call = asyncio.create_task(_serve(client, scope, outer))
        await asyncio.wait_for(outer.at_last_message.wait(), 10)
        withdrawal = asyncio.create_task(consent.withdraw_when_free())
        await asyncio.wait_for(withdrawal, 10)  # freed by the limit although send never returned
        outer.resume.set()
        await asyncio.gather(app_call, return_exceptions=True)
        outer.finished.set()

    _run(client, work)
    assert events.index("release") < events.index("withdrawn")


def test_prose_pending_at_the_outer_send_never_leaves_after_a_withdrawal(
    world: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Review auto-4 on #1127 (P1): past the time limit only the response's own wait was cut, so
    the hold was released while the outer send still held a NON-EMPTY body message; once the
    withdrawal had completed and the server resumed, the prose still left. The outer send must be
    cancelled and have ended before the hold is released, and the prose must never leave."""

    client, headers = world
    _with_money(client, headers)
    monkeypatch.setattr(money_delivery, "SEND_LIMIT_SECONDS", 0.3)
    consent, events, outer, scope = _arm(client, headers)
    outer.pause_at_prose = True

    async def work() -> None:
        app_call = asyncio.create_task(_serve(client, scope, outer))
        await asyncio.wait_for(outer.at_prose.wait(), 10)
        withdrawal = asyncio.create_task(consent.withdraw_when_free())
        await asyncio.wait_for(withdrawal, 10)  # past the limit, the hold is let go
        outer.resume.set()  # the server comes back after the withdrawal
        await asyncio.wait_for(asyncio.gather(app_call, return_exceptions=True), 10)
        outer.finished.set()

    _run(client, work)
    assert _note(STORY) not in outer.text(), "prose left after the withdrawal"
    assert "outer-prose-sent" not in events, events
    assert (
        events.index("outer-send-cancelled") < events.index("release") < events.index("withdrawn")
    )


def test_the_final_send_layer_is_the_outermost_one() -> None:
    from app.config import Settings

    app = create_app(Settings(environment="test", database_url="sqlite+aiosqlite:///:memory:"))
    assert cast(Any, app.user_middleware[0].cls) is FinalSendMiddleware


def test_a_money_response_without_the_outermost_layer_is_never_sent(world: Client) -> None:
    """Fail closed: no tracker in the scope, no hold taken, no byte sent."""

    client, headers = world
    _with_money(client, headers)
    consent, events, outer, scope = _arm(client, headers)
    outer.resume.set()
    response = money_delivery.MoneyDeliveryResponse(
        {"note": _note(STORY)},
        consent=consent,
        guest_id=UUID(int=1),
        generation=UUID(int=2),
        refused=JSONResponse({}, status_code=403),
    )

    async def work() -> None:
        with pytest.raises(RuntimeError):
            await response(scope, outer.receive, outer.send)

    _run(client, work)
    assert events == [] and outer.sent == []  # no hold taken, nothing sent
