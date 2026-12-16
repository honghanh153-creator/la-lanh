"""The money response leaves the server inside the consent hold (#711, decision #709 section 6.5,
review auto-2 on #1127).

A read of the consent right before returning is not a fence: a withdrawal can commit right after
it and the buffered prose still goes out. The money context response and the export that carries
money are therefore ``MoneyDeliveryResponse``: at send time the consent is read under a shared
owner lock and the bytes go out inside that lock, so a withdrawal waits for the send or has won
(then 403 / 409 and nothing of the body is sent).

SQLite has no row locks, so what runs here is the ORDER (read, send, release) and the refusal when
the hold sees no live generation. That a withdrawal really cannot commit while the hold is open is
proven on PostgreSQL in ``tests/guest/test_money_consent_postgres.py`` (the postgres-concurrency
CI job). Synthetic guests, keys and sentences only.
"""

# ruff: noqa: F811
from contextlib import asynccontextmanager
from typing import Any
from uuid import UUID

import pytest
from starlette.responses import JSONResponse

from app.api.v1 import money_delivery
from tests.readings.test_money_lens_storage import (  # noqa: F401  (registry is a fixture)
    _money,
    _money_rows,
    _note,
    registry,
)
from tests.readings.test_money_read_fence import (  # noqa: F401  (world is a fixture)
    STORY,
    Client,
    _with_money,
    world,
)


def _record_the_hold(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Record enter / send / exit of the hold around the real ones."""

    events: list[str] = []
    real_hold = money_delivery.hold_money_generation
    real_send = JSONResponse.__call__

    @asynccontextmanager
    async def hold(consent: Any, guest_id: UUID) -> Any:
        async with real_hold(consent, guest_id) as live:
            events.append("hold")
            yield live
        events.append("release")

    async def send(self: Any, scope: Any, receive: Any, send_: Any) -> None:
        events.append("send")
        await real_send(self, scope, receive, send_)

    monkeypatch.setattr(money_delivery, "hold_money_generation", hold)
    monkeypatch.setattr(JSONResponse, "__call__", send)
    return events


def test_the_money_context_is_sent_inside_the_hold(
    world: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, headers = world
    _with_money(client, headers)
    events = _record_the_hold(monkeypatch)
    replay = _money(client, headers, STORY)
    assert replay.status_code == 200 and _note(STORY) in replay.text
    assert "no-store" in replay.headers["cache-control"]
    assert events[-3:] == ["hold", "send", "release"]


def test_the_export_with_money_is_sent_inside_the_hold(
    world: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, headers = world
    _with_money(client, headers)
    events = _record_the_hold(monkeypatch)
    exported = client.post("/v1/session/data-export", headers=headers)
    assert exported.status_code == 200 and _note(STORY) in exported.text
    assert "attachment" in exported.headers["content-disposition"]
    assert events == ["hold", "send", "release"]


def test_an_export_without_money_does_not_take_the_hold(
    world: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, headers = world
    _with_money(client, headers)
    assert client.delete("/v1/session/money-consent", headers=headers).status_code == 204
    events = _record_the_hold(monkeypatch)
    exported = client.post("/v1/session/data-export", headers=headers)
    assert exported.status_code == 200 and _note(STORY) not in exported.text
    assert "hold" not in events


def test_a_hold_that_sees_no_generation_sends_the_refusal_not_the_body(
    world: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The body exists in memory; the hold finds the consent gone: only the refusal is sent."""

    client, headers = world
    _with_money(client, headers)
    sent: list[bytes] = []
    real_send = JSONResponse.__call__

    async def spy(self: Any, scope: Any, receive: Any, send_: Any) -> None:
        sent.append(bytes(self.body))
        await real_send(self, scope, receive, send_)

    @asynccontextmanager
    async def nothing_live(_consent: Any, _guest: UUID) -> Any:
        yield None

    monkeypatch.setattr(JSONResponse, "__call__", spy)
    monkeypatch.setattr(money_delivery, "hold_money_generation", nothing_live)
    refused = _money(client, headers, STORY)
    assert refused.status_code == 403 and refused.json()["code"] == "MONEY_LENS_CONSENT_MISSING"
    assert _note(STORY) not in refused.text
    assert all(_note(STORY).encode() not in body for body in sent)
    assert len(_money_rows(client)["plans"]) == 1  # hidden, not deleted: only a withdrawal erases


def test_the_hand_over_fence_can_go_red(
    world: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Negative control: with the hold taken out of the response, nothing is read at send time and
    the order test above fails (no hold event)."""

    client, headers = world
    _with_money(client, headers)
    monkeypatch.setattr(money_delivery.MoneyDeliveryResponse, "__call__", JSONResponse.__call__)
    events = _record_the_hold(monkeypatch)
    replay = _money(client, headers, STORY)
    assert replay.status_code == 200
    assert "hold" not in events
