import faulthandler
import signal
from collections.abc import Iterator
from types import FrameType, SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture(autouse=True)
def stored_private_checks(monkeypatch: pytest.MonkeyPatch) -> None:
    """Owner AP2 (21.11.2026) retired self-attested private checks for users. Tests still build
    results through that path, so they turn it on; tests about the retirement pass
    ``radar_self_attested_checks=False`` explicitly."""

    monkeypatch.setenv("LA_LANH_RADAR_SELF_ATTESTED_CHECKS", "true")


@pytest.fixture
def test_app() -> FastAPI:
    return create_app(
        Settings(
            environment="test",
            database_url="postgresql+asyncpg://la_lanh:test@127.0.0.1:5432/la_lanh_test",
        )
    )


@pytest.fixture
def client(test_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(test_app) as test_client:
        yield test_client


@pytest.fixture
def frozen_admission_window(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep every request of a rate-limit test in one admission window.

    The admission windows are fixed minutes of time.monotonic(). A burst that crossed a minute
    boundary started a fresh count, so "the 6th export is refused" failed on a slow CI run
    (PR #354, 15.11.2026). Only the admission module's clock is frozen.
    """

    from app.middleware import admission

    monkeypatch.setattr(admission, "time", SimpleNamespace(monotonic=lambda: 1_000_020.0))


_TEST_SECONDS_LIMIT = 600


@pytest.fixture(autouse=True)
def a_hung_test_fails_by_name(request: pytest.FixtureRequest) -> Iterator[None]:
    """A test that waits forever must end as a red test with its stack, not as a job that the CI
    cancels after an hour without a name (#1127: pytest printed nothing after 76% for 45 minutes).

    The alarm interrupts the main thread (also while it waits for the app's event-loop thread),
    and every thread's stack is written to stderr first. The limit is far above the slowest test.
    """

    if not hasattr(signal, "SIGALRM"):
        yield
        return

    def interrupt(signum: int, frame: FrameType | None) -> None:
        faulthandler.dump_traceback(all_threads=True)
        raise TimeoutError(f"{request.node.nodeid} ran longer than {_TEST_SECONDS_LIMIT} s")

    previous = signal.signal(signal.SIGALRM, interrupt)
    signal.alarm(_TEST_SECONDS_LIMIT)
    try:
        yield
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, previous)
