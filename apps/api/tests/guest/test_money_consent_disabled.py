"""#1191: while ``money_consent_enabled`` is off, accept and status answer like a missing path.

That holds before the request body is read, so a missing, empty, malformed or oddly typed body
cannot turn the answer into a 422. Withdraw stays open. Synthetic data only.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from tests.guest.test_money_consent import PATH, V1, build, hdr, new_guest, rows

MISSING = "/v1/session/no-such-path"

BODIES: dict[str, dict[str, object]] = {
    "no-body": {},
    "empty-object": {"content": b"{}", "headers": {"Content-Type": "application/json"}},
    "malformed-json": {"content": b"{not json", "headers": {"Content-Type": "application/json"}},
    "unknown-field": {
        "content": b'{"consent_version":"x","extra":1}',
        "headers": {"Content-Type": "application/json"},
    },
    "wrong-content-type": {
        "content": b"consent_version=x",
        "headers": {"Content-Type": "text/plain"},
    },
    "form-content-type": {
        "content": b"consent_version=x",
        "headers": {"Content-Type": "application/x-www-form-urlencoded"},
    },
}


@pytest.fixture
def db(tmp_path: Path) -> Path:
    return tmp_path / "money-consent-disabled.db"


@pytest.fixture
def on(db: Path) -> Iterator[tuple[TestClient, str]]:
    client, _ = build(db)
    with client:
        yield client, new_guest(client, "synthetic-money-guest-key-0100")


def post(client: TestClient, csrf: str, case: dict[str, object]) -> int:
    headers = {**hdr(csrf), **case.get("headers", {})}  # type: ignore[dict-item]
    kwargs = {k: v for k, v in case.items() if k != "headers"}
    return client.post(PATH, headers=headers, **kwargs).status_code  # type: ignore[arg-type]


@pytest.mark.parametrize("name", sorted(BODIES))
def test_off_every_body_shape_answers_exactly_like_a_missing_path(db: Path, name: str) -> None:
    client, _ = build(db, enabled=False)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0101")
        missing = client.post(MISSING, headers=hdr(csrf))
        answer = client.post(
            PATH,
            headers={**hdr(csrf), **BODIES[name].get("headers", {})},  # type: ignore[dict-item]
            **{k: v for k, v in BODIES[name].items() if k != "headers"},  # type: ignore[arg-type]
        )
        assert answer.status_code == 404
        assert answer.json() == missing.json()
        assert answer.headers.get("content-type") == missing.headers.get("content-type")
        assert rows(db) == []


def test_off_a_request_with_no_cookie_and_no_csrf_is_also_404(db: Path) -> None:
    client, _ = build(db, enabled=False)
    with client:
        assert client.post(PATH, content=b"{not json").status_code == 404
        assert client.post(PATH).status_code == 404
        assert client.get(PATH).status_code == 404


def test_on_a_bad_body_is_still_refused_as_before(on: tuple[TestClient, str], db: Path) -> None:
    client, csrf = on
    for name in sorted(BODIES):
        assert post(client, csrf, BODIES[name]) == 422, name
    assert rows(db) == []


def test_withdraw_is_not_gated_by_the_switch_and_ignores_the_body(db: Path) -> None:
    client, _ = build(db, enabled=False)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0102")
        assert client.delete(PATH, headers=hdr(csrf)).status_code == 204
        assert client.post(PATH, headers=hdr(csrf), json={"consent_version": V1}).status_code == 404


def test_off_under_admission_pressure_the_money_path_limits_but_a_missing_path_does_not(
    db: Path,
    frozen_admission_window: None,
) -> None:
    # Documents what really happens (#1191, admission.py): the admission policy is chosen by path
    # alone, before routing, so it does not know the switch is off. Past the per-peer budget (30 a
    # minute) the disabled path answers 429 where a truly unknown path keeps answering 404.
    # Strict missing-path equivalence therefore does NOT hold under pressure; the difference is
    # reported on the issue and the middleware is deliberately not changed here.
    # The admission clock is frozen so the whole burst stays in one minute window (#1193).
    client, _ = build(db, enabled=False)
    with client:
        csrf = new_guest(client, "synthetic-money-guest-key-0103")
        first = [client.get(PATH).status_code for _ in range(30)]
        assert first == [404] * 30
        pressured = client.get(PATH)
        assert pressured.status_code == 429
        assert pressured.json()["code"] == "ADMISSION_LIMITED"
        assert pressured.headers["cache-control"] == "no-store"
        for _ in range(40):
            assert client.get(MISSING).status_code == 404
        assert client.post(MISSING, headers=hdr(csrf)).status_code == 404
