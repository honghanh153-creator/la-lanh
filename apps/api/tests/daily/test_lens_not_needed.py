"""US-30 AC-LC-07 (#1275): feedback and "keep this action" work without the reading angle."""

import asyncio
from typing import Any, cast
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.domains.experiments.errors import ExperimentTargetNotFound
from app.domains.experiments.service import ExperimentService
from app.domains.readings.models import BackgroundLens
from app.main import create_app

ORIGIN = "http://127.0.0.1:5173"


def _client() -> TestClient:
    app = create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=[ORIGIN],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
        )
    )
    return TestClient(app, base_url=ORIGIN)


def _exact_time_reader(client: TestClient, key: str) -> tuple[dict[str, str], str]:
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": key,
        },
    )
    headers = {"Origin": ORIGIN, "X-CSRF-Token": guest.json()["csrf_token"]}
    born = client.post("/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=headers)
    assert born.status_code == 200
    assert client.get("/v1/daily-note").status_code == 200
    supplement = client.post(
        "/v1/birth-profile/supplement",
        json={
            "birth_time_mode": "exact",
            "birth_time_local": "08:15",
            "place_id": "vn-hanoi",
            "consent_version": "birth-profile-deep-v1",
        },
        headers=headers,
    )
    assert supplement.status_code == 200
    return headers, client.get("/v1/daily-note").json()["id"]


def _work_reading(client: TestClient, headers: dict[str, str]) -> dict[str, Any]:
    response = client.post(
        "/v1/daily-note/context", json={"background_lens": "work"}, headers=headers
    )
    assert response.status_code == 200
    return cast(dict[str, Any], response.json()["active"])


def test_keeping_an_angle_action_needs_no_angle_from_the_client() -> None:
    with _client() as client:
        headers, note_id = _exact_time_reader(client, "lens-not-needed-keep-12345")
        work = _work_reading(client, headers)
        url = f"/v1/daily-note/{note_id}/experiment"
        body = {
            "revision_id": work["revision_id"],
            "action_key": work["experiment"]["action_key"],
            "consent_version": "action-experiment-v1",
        }

        kept = client.put(url, json=body, headers=headers)

        assert kept.status_code == 200
        # The server reads the angle from the revision, so what it holds is unchanged (seen in the
        # person's own data file), while the answer no longer names it (AC-LC-07).
        assert "background_lens" not in kept.json()
        own_data = client.post("/v1/session/data-export", headers=headers).json()
        assert [row["background_lens"] for row in own_data["daily_experiments"]] == ["work"]
        assert kept.json()["action"] == work["experiment"]["action"]
        assert client.get("/v1/daily-note/experiment").json() == kept.json()
        # A repeat, with or without the field an older app still sends, is the same kept action.
        assert client.put(url, json=body, headers=headers).json() == kept.json()
        older = client.put(url, json={**body, "background_lens": "work"}, headers=headers)
        assert older.json() == kept.json()
        # An angle that is sent and does not match the revision is still refused.
        wrong = client.put(url, json={**body, "background_lens": "energy"}, headers=headers)
        assert wrong.status_code == 404


def test_feedback_stores_no_angle_even_when_an_older_app_sends_one() -> None:
    with _client() as client:
        headers, note_id = _exact_time_reader(client, "lens-not-needed-feedback-1")
        work = _work_reading(client, headers)
        url = f"/v1/daily-note/{note_id}/resonance"
        body = {
            "choice": "hit",
            "consent_version": "reading-resonance-v1",
            "revision_id": work["revision_id"],
        }

        for sent in (body, {**body, "background_lens": "work"}):
            recorded = client.put(url, json=sent, headers=headers)
            assert recorded.status_code == 200
            assert recorded.json()["background_lens"] is None

        assert client.get("/v1/daily-note/resonance").json()["feedback_count"] == 1


def _share(client: TestClient, headers: dict[str, str], note_id: str, **body: Any) -> Any:
    return client.post(
        f"/v1/daily-note/{note_id}/share-artifacts",
        json={"format": "story_9_16", **body},
        headers=headers,
    )


def test_sharing_an_angle_card_needs_no_angle_from_the_client() -> None:
    with _client() as client:
        headers, note_id = _exact_time_reader(client, "lens-not-needed-share-12345")
        work = _work_reading(client, headers)

        shared = _share(client, headers, note_id, revision_id=work["revision_id"])

        assert shared.status_code == 200
        assert "background_lens" not in shared.text
        # The frozen card is the angle reading the person was looking at, not the automatic one.
        assert shared.json()["revision_id"] == work["revision_id"]
        assert shared.json()["safe_snapshot"]["title"] == work["sections"]["hook"]
        assert shared.json()["safe_snapshot"]["body"] == work["sections"]["manifestation"]
        # What an older app sends still works, and an angle that does not match is still refused.
        older = _share(
            client, headers, note_id, revision_id=work["revision_id"], background_lens="work"
        )
        assert older.json()["revision_id"] == work["revision_id"]
        wrong = _share(
            client, headers, note_id, revision_id=work["revision_id"], background_lens="energy"
        )
        assert wrong.status_code == 404
        assert _share(client, headers, note_id, revision_id=str(uuid4())).status_code == 404


def test_another_persons_revision_is_not_shared() -> None:
    with _client() as client:
        headers, _ = _exact_time_reader(client, "lens-not-needed-owner-a-1234")
        theirs = _work_reading(client, headers)["revision_id"]
        client.cookies.clear()
        other_headers, other_note = _exact_time_reader(client, "lens-not-needed-owner-b-1234")

        refused = _share(client, other_headers, other_note, revision_id=theirs)

        assert refused.status_code == 404


class _NoAngleMatches:
    def __init__(self) -> None:
        self.tried: list[BackgroundLens] = []

    async def choose_with_consent(self, draft: Any, **_: Any) -> Any:
        self.tried.append(draft.background_lens)
        raise ExperimentTargetNotFound


@pytest.mark.parametrize("sent", [None, BackgroundLens.WORK])
def test_the_money_angle_is_never_tried_on_the_clients_behalf(sent: BackgroundLens | None) -> None:
    repository = _NoAngleMatches()
    service = ExperimentService(cast(Any, repository))
    with pytest.raises(ExperimentTargetNotFound):
        asyncio.run(
            service.choose(
                guest_id=uuid4(),
                daily_note_id=uuid4(),
                revision_id=uuid4(),
                background_lens=sent,
                action_key="a" * 64,
                consent_version=ExperimentService.CONSENT_VERSION,
            )
        )
    expected = [sent] if sent else [x for x in BackgroundLens if x is not BackgroundLens.MONEY]
    assert repository.tried == expected
