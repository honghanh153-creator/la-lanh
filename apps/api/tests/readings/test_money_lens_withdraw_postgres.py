"""Withdrawing the money consent on PostgreSQL: deletion and the commit fence (#935 AC3/AC4).

The withdrawal deletes the owner's money rows in the same guest-locked transaction, and
``save_or_replay_money_reading`` re-checks the consent generation under that same lock. SQLite
cannot interleave two writers, so this runs against a migrated, throwaway PostgreSQL only (the
``postgres-concurrency`` CI job, or ``LA_LANH_TEST_POSTGRES_URL``); otherwise it is skipped.

What is asserted, whatever order the two requests land in:

* a withdrawal that returns leaves no money plan, revision or projection of that owner;
* a money request that passed the consent gate and is saved after the withdrawal committed is
  refused (403) and writes nothing (deterministic: the gate waits, the withdrawal commits);
* money racing a withdrawal with no help: the end state has no money row, no server error, and the
  ordinary Daily rows are untouched; another guest's money rows are untouched.

The flags are on only inside these tests, with a synthetic key; birth data is a synthetic date.
"""

import asyncio
import time
from functools import partial
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from tests.daily.test_keep_action_postgres import postgres_url  # noqa: F401
from tests.readings.test_money_lens_postgres import (  # noqa: F401
    CONSENT_PATH,
    Guest,
    Rows,
    _approved_copy,
    _ok,
    _revision,
    _together,
    client,
)
from tests.readings.test_money_lens_storage import STORIES

ROUNDS = 3
GATE_WAIT = 0.6  # seconds the gate holds a request after it read the generation
WITHDRAW_AFTER = 0.2  # seconds into that wait the withdrawal runs


def _withdraw(guest: Guest) -> Any:
    return guest.client.delete(CONSENT_PATH, headers=guest.headers)


def test_withdraw_deletes_the_money_rows_and_keeps_the_ordinary_daily_and_other_guests(
    client: TestClient,  # noqa: F811
) -> None:
    mine, other = Guest(client), Guest(client)
    seed = _ok(mine.ordinary())[0]
    theirs = _ok(other.money(STORIES[0]))[0]
    _ok(mine.money(STORIES[0]))
    ordinary_before = Rows(client, _revision(seed)).ordinary()
    assert Rows(client, _revision(seed)).counts() == (1, 1, 1)

    assert _withdraw(mine).status_code == 204
    after = Rows(client, _revision(seed))
    assert after.counts() == (0, 0, 0)
    assert after.ordinary() == ordinary_before
    # A retry changes nothing; the other guest's reading is untouched and still replays.
    assert _withdraw(mine).status_code == 204
    assert Rows(client, _revision(seed)).counts() == (0, 0, 0)
    assert Rows(client, _revision(theirs)).counts() == (1, 1, 1)
    assert _revision(_ok(other.money(STORIES[0]))[0]) == _revision(theirs)


def test_a_request_past_the_gate_when_the_withdrawal_commits_writes_no_row(
    client: TestClient,  # noqa: F811,
) -> None:
    real = client.app.state.money_consent  # type: ignore[attr-defined]

    class _SlowGate:
        enabled = True

        async def accept(self, *args: Any, **kwargs: Any) -> Any:
            # Each guest records a real consent through the real route, so the stand-in must
            # pass accept and status straight through; it only slows the generation read.
            return await real.accept(*args, **kwargs)

        async def status(self, *args: Any, **kwargs: Any) -> Any:
            return await real.status(*args, **kwargs)

        async def money_generation(self, guest_id: UUID) -> UUID | None:
            generation: UUID | None = await real.money_generation(guest_id)
            await asyncio.sleep(GATE_WAIT)
            return generation

        async def withdraw(self, guest_id: UUID) -> None:
            await real.withdraw(guest_id)

    client.app.state.money_consent = _SlowGate()  # type: ignore[attr-defined]
    try:
        for _ in range(ROUNDS):
            guest = Guest(client)
            seed = _ok(guest.ordinary())[0]

            def delayed_withdraw(guest: Guest = guest) -> Any:
                time.sleep(WITHDRAW_AFTER)
                return _withdraw(guest)

            money, withdrawn = _together(partial(guest.money, STORIES[0]), delayed_withdraw)
            assert withdrawn.status_code == 204, withdrawn.text
            assert money.status_code == 403, (money.status_code, money.text[:200])
            assert "MONEY_LENS_CONSENT_MISSING" in money.text
            assert Rows(client, _revision(seed)).counts() == (0, 0, 0)
    finally:
        client.app.state.money_consent = real  # type: ignore[attr-defined]


@pytest.mark.parametrize("round_no", range(ROUNDS))
def test_money_racing_a_withdrawal_ends_with_no_money_row(
    client: TestClient,  # noqa: F811
    round_no: int,
) -> None:
    guest = Guest(client)
    seed = _ok(guest.ordinary())[0]
    ordinary_before = Rows(client, _revision(seed)).ordinary()

    money, withdrawn = _together(
        partial(guest.money, STORIES[round_no % len(STORIES)]), partial(_withdraw, guest)
    )

    assert withdrawn.status_code == 204, withdrawn.text
    assert money.status_code in {200, 403}, (money.status_code, money.text[:200])
    after = Rows(client, _revision(seed))
    assert after.counts() == (0, 0, 0)
    assert after.ordinary() == ordinary_before
