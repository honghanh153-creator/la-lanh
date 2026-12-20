"""Money lens storage (#711, decision #709 section 4): encrypted plan/revision, keyed identities,
exact replay, key rotation, nothing written on a refusal, and downstream provenance.

Keys, consent generations and sentences are synthetic test values, never real ones.
"""

import json
import logging
import re
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import select, update

from app.config import Settings
from app.domains.astro.models import DateOnlySunResult, EngineProvenance, ZodiacSign
from app.domains.guest.tables import MONEY_CONSENT_PURPOSE, ConsentRow
from app.domains.readings import money_lens_copy
from app.domains.readings.models import (
    BackgroundLens,
    MoneySituation,
    ReadingPlan,
    ReadingPlanRecord,
    ReadingProjectionRecord,
    ReadingPurpose,
    canonical_lens_variant,
    canonical_reading_plan_key,
)
from app.domains.readings.money_lens import MoneyContent, MoneyKeyRing, MoneyScope
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.tables import ReadingPlanRow, ReadingProjectionRow, ReadingRevisionRow
from app.main import create_app

K0 = "cd" * 32
K1 = "ab" * 32
RING_OLD = f"t0:{K0}"
RING_ROTATED = f"t1:{K1},t0:{K0}"
RING_NEW_ONLY = f"t1:{K1}"
GEN_1 = UUID("00000000-0000-4000-8000-0000000000e1")
GEN_2 = UUID("00000000-0000-4000-8000-0000000000e2")
LIGHT = "Viết ra một khoản cần lo trước, trong hai phút."
HEX64 = re.compile(r"^[0-9a-f]{64}$")
STORIES = [item.value for item in MoneySituation]


class _Consent:
    """Hands out a fixed generation. With ``sessions`` the generation is also recorded as a live
    consent row of the guest, because the save re-checks it inside its transaction (#935)."""

    def __init__(self, generation: UUID | None = GEN_1, sessions: Any = None) -> None:
        self.generation = generation
        self._sessions = sessions

    async def money_generation(self, guest_id: UUID) -> UUID | None:
        if self.generation is not None and self._sessions is not None:
            async with self._sessions() as session, session.begin():
                if await session.get(ConsentRow, self.generation) is None:
                    session.add(
                        ConsentRow(
                            id=self.generation,
                            guest_id=guest_id,
                            version=f"synthetic-{self.generation}",
                            purpose=MONEY_CONSENT_PURPOSE,
                            accepted_at=datetime.now(UTC),
                        )
                    )
        return self.generation


def _note(story: str, version: int = 1) -> str:
    return (
        f"Hôm nay chuyện tiền {story.replace('_', ' ')} có thể làm bạn nghĩ nhiều (bản {version})."
    )


def _action(story: str, version: int = 1) -> str:
    return f"Chọn một khoản để xem lại cho kỹ trong hôm nay ({story.replace('_', ' ')}, {version})."


class _Registry:
    """Stand-in for the approved registry: the test can change a sentence between requests."""

    def __init__(self) -> None:
        self.version = 1

    def __call__(self, entry_id: str) -> str | None:
        story = entry_id.rsplit(".", 2)[1].replace("-", "_")
        part = entry_id.rsplit(".", 1)[1]
        return {
            "label": "Chuyện tiền của bạn",
            "note": _note(story, self.version),
            "light": LIGHT,
            "action": _action(story, self.version),
        }[part]


@pytest.fixture
def registry(monkeypatch: pytest.MonkeyPatch) -> _Registry:
    registry = _Registry()
    monkeypatch.setattr(money_lens_copy, "approved_copy", registry)
    return registry


def _client(keys: str | None = RING_OLD, **settings: Any) -> tuple[TestClient, dict[str, str]]:
    app = create_app(
        Settings(
            environment="test",
            database_url="sqlite+aiosqlite:///:memory:",
            cors_origins=["http://127.0.0.1:5173"],
            guest_cookie_name="la_lanh_guest",
            guest_cookie_secure=False,
            money_lens_enabled=True,
            money_hmac_keys=keys,
            **settings,
        )
    )
    client = TestClient(app, base_url="http://127.0.0.1:5173")
    client.__enter__()
    guest = client.post(
        "/v1/guest-sessions",
        json={
            "consent_version": "birth-profile-v1",
            "purpose": "birth_profile_basic",
            "idempotency_key": "money-lens-storage-1234567890",
        },
    )
    assert guest.status_code in {200, 201}, guest.text
    headers = {"Origin": "http://127.0.0.1:5173", "X-CSRF-Token": guest.json()["csrf_token"]}
    assert (
        client.post(
            "/v1/birth-profile", json={"birth_date": "1990-01-01"}, headers=headers
        ).status_code
        == 200
    )
    state: Any = client.app.state  # type: ignore[attr-defined]
    state.money_consent = _Consent(sessions=state.database.sessions)
    return client, headers


@pytest.fixture
def on(registry: _Registry) -> Iterator[tuple[TestClient, dict[str, str]]]:
    client, headers = _client()
    try:
        yield client, headers
    finally:
        client.__exit__(None, None, None)


def _state(client: TestClient) -> Any:
    return client.app.state  # type: ignore[attr-defined]


def _money(client: TestClient, headers: dict[str, str], story: str) -> Any:
    return client.post(
        "/v1/daily-note/context",
        json={"background_lens": "money", "money_situation": story},
        headers=headers,
    )


def _rotate_to(client: TestClient, keys: str) -> None:
    _state(client).settings.money_hmac_keys = SecretStr(keys)


async def _dump(sessions: Any) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {}
    async with sessions() as session:
        for row_type in (ReadingPlanRow, ReadingRevisionRow, ReadingProjectionRow):
            rows = (await session.scalars(select(row_type))).all()
            out[row_type.__tablename__] = [
                {column.name: getattr(row, column.name) for column in row.__table__.columns}
                for row in rows
            ]
    return out


def _tables(client: TestClient) -> dict[str, list[dict[str, Any]]]:
    return client.portal.call(_dump, _state(client).database.sessions)  # type: ignore[union-attr]


def _plain(plan: dict[str, Any], envelope: Any) -> dict[str, Any]:
    payload = envelope.decrypt(
        plan["plan_ciphertext"], context=f"reading-plan:{plan['id']}".encode()
    )
    decoded: dict[str, Any] = json.loads(payload)
    return decoded


def _money_rows(client: TestClient) -> dict[str, list[dict[str, Any]]]:
    """Only the rows that belong to a money reading, found by the encrypted plan lens."""

    envelope = _state(client).birth_chart_service._envelope
    tables = _tables(client)
    plans = [
        p for p in tables["reading_plans"] if _plain(p, envelope).get("background_lens") == "money"
    ]
    plan_ids = {p["id"] for p in plans}
    revisions = [r for r in tables["reading_revisions"] if r["plan_id"] in plan_ids]
    revision_ids = {r["id"] for r in revisions}
    projections = [
        p
        for p in tables["reading_projections"]
        if p["active_revision_id"] in revision_ids or p["available_revision_id"] in revision_ids
    ]
    return {"plans": plans, "revisions": revisions, "projections": projections}


def _count_all(client: TestClient) -> int:
    return sum(len(rows) for rows in _tables(client).values())


# --- storage shape -------------------------------------------------------------------------


def test_reading_is_stored_encrypted_with_only_keyed_identities(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    response = _money(client, headers, "family_remittance")
    assert response.status_code == 200, response.text
    rows = _money_rows(client)
    assert [len(rows[name]) for name in ("plans", "revisions", "projections")] == [1, 1, 1]
    plan, revision, projection = rows["plans"][0], rows["revisions"][0], rows["projections"][0]
    ring = MoneyKeyRing.parse(RING_OLD)
    # Identities are HMACs under the write key, never an unkeyed hash.
    assert projection["lens_variant"] == ring.lens_variant(
        ring.write_key, plan["guest_id"], plan["profile_id"], GEN_1
    )
    for value in (
        plan["plan_key"],
        revision["revision_key"],
        projection["scope_key"],
        projection["lens_variant"],
    ):
        assert HEX64.fullmatch(value)
    assert projection["lens_variant"] != canonical_lens_variant(BackgroundLens.MONEY)
    # Nothing money related in any plaintext column of any row (the three tables).
    haystack = json.dumps(
        [
            {k: str(v) for k, v in row.items() if not k.endswith("_ciphertext")}
            for table in _tables(client).values()
            for row in table
        ]
    ).lower()
    for needle in ("money", "tien", "family_remittance", "remittance", LIGHT.lower()):
        assert needle not in haystack
    # The encrypted payloads carry the story and the wording the user saw (the allowed place).
    envelope = _state(client).birth_chart_service._envelope
    stored_plan = _plain(plan, envelope)
    assert stored_plan["background_lens"] == "money"
    assert stored_plan["money_situation"] == "family_remittance"
    evaluation = json.loads(
        envelope.decrypt(
            revision["evaluation_ciphertext"], context=f"reading-revision:{revision['id']}".encode()
        )
    )
    assert evaluation["publishable_candidate"]["money_light"] == LIGHT
    assert plan["plan_ciphertext"].count("family") == 0


def test_money_plan_and_projection_records_refuse_unkeyed_identities() -> None:
    date_only = DateOnlySunResult(
        status="certain",
        sign=ZodiacSign.PISCES,
        candidates=(ZodiacSign.PISCES,),
        provenance=EngineProvenance(version="2.10.03", profile="test"),
    )
    plan = ReadingPlanner().plan(date_only, purpose=ReadingPurpose.DAILY_NOTE)
    money_plan = plan.model_copy(
        update={
            "background_lens": BackgroundLens.MONEY,
            "money_situation": MoneySituation.FAMILY_REMITTANCE,
        }
    )
    now = datetime.now(UTC)
    kwargs: dict[str, Any] = {
        "id": uuid4(),
        "guest_id": uuid4(),
        "profile_id": uuid4(),
        "chart_snapshot_id": uuid4(),
        "created_at": now,
    }
    for unkeyed in (
        canonical_reading_plan_key(money_plan),
        canonical_reading_plan_key(money_plan, chart_snapshot_id=kwargs["chart_snapshot_id"]),
    ):
        with pytest.raises(ValueError, match="keyed identity"):
            ReadingPlanRecord(plan_key=unkeyed, plan=money_plan, **kwargs)
    ReadingPlanRecord(plan_key="a" * 64, plan=money_plan, **kwargs)
    # A lens and a sub-story go together, never one without the other.
    with pytest.raises(ValueError, match="sub-story"):
        ReadingPlan.model_validate({**plan.model_dump(), "money_situation": "month_end_shortfall"})
    with pytest.raises(ValueError, match="sub-story"):
        ReadingPlan.model_validate({**plan.model_dump(), "background_lens": "money"})
    with pytest.raises(ValueError, match="unkeyed"):
        ReadingProjectionRecord(
            id=uuid4(),
            guest_id=kwargs["guest_id"],
            profile_id=kwargs["profile_id"],
            scope_key="b" * 64,
            purpose=ReadingPurpose.DAILY_NOTE,
            tradition=plan.tradition,
            config_hash=plan.config_hash,
            lens_variant=canonical_lens_variant(BackgroundLens.MONEY),
            local_date=now.date(),
            timezone_name="UTC",
            observed_at=now,
            created_at=now,
            updated_at=now,
        )


def test_ring_identities_separate_owner_generation_story_and_content() -> None:
    ring = MoneyKeyRing.parse(RING_ROTATED)
    owner, profile, source = uuid4(), uuid4(), uuid4()

    def scope(**change: Any) -> MoneyScope:
        base: dict[str, Any] = {
            "owner": owner,
            "profile": profile,
            "generation": GEN_1,
            "source": source,
            "moment": "2026-12-12|Asia/Ho_Chi_Minh|2026-12-12T05:00:00+00:00",
            "purpose": "daily_note",
            "situation": "family_remittance",
        }
        return MoneyScope(**{**base, **change})

    content = MoneyContent(versions=("v",), accepted_json="{}")
    first = ring.identities(scope(), plan_json="{}", content=content)
    assert [i.key_id for i in first] == ["t1", "t0"]  # write key first, then the lookup keys
    assert first[0].plan_key != first[1].plan_key  # keyed
    other = ring.identities(scope(owner=uuid4()), plan_json="{}", content=content)
    gen2 = ring.identities(scope(generation=GEN_2), plan_json="{}", content=content)
    story = ring.identities(scope(situation="month_end_shortfall"), plan_json="{}", content=content)
    body = ring.identities(scope(), plan_json="{ }", content=content)
    text = ring.identities(scope(), plan_json="{}", content=MoneyContent(("v",), "{ }"))
    for changed in (other, gen2):
        assert {c.scope_key for c in changed}.isdisjoint({f.scope_key for f in first})
        assert {c.lens_variant for c in changed}.isdisjoint({f.lens_variant for f in first})
    # The scope is shared by the four stories; the plan and the revision are not.
    assert [s.scope_key for s in story] == [f.scope_key for f in first]
    assert [s.plan_key for s in story] != [f.plan_key for f in first]
    assert [b.plan_key for b in body] != [f.plan_key for f in first]
    assert [t.plan_key for t in text] == [f.plan_key for f in first]
    assert [t.revision_key for t in text] != [f.revision_key for f in first]


# --- replay --------------------------------------------------------------------------------


def test_same_request_replays_the_stored_version_even_after_the_copy_changes(
    on: tuple[TestClient, dict[str, str]], registry: _Registry
) -> None:
    client, headers = on
    first = _money(client, headers, "month_end_shortfall").json()
    assert first["active"]["sections"]["manifestation"] == _note("month_end_shortfall", 1)
    before = _money_rows(client)
    registry.version = 2  # the approved sentences change after the user saw the first version
    second = _money(client, headers, "month_end_shortfall").json()
    assert second["active"]["revision_id"] == first["active"]["revision_id"]
    assert second["scope_key"] == first["scope_key"]
    assert second["active"]["sections"]["manifestation"] == _note("month_end_shortfall", 1)
    assert second["active"]["sections"]["micro_action"] == _action("month_end_shortfall", 1)
    assert second["active"]["lighter_action"]["action"] == LIGHT
    assert second["active"]["experiment"] is None
    after = _money_rows(client)
    assert {k: len(v) for k, v in after.items()} == {k: len(v) for k, v in before.items()}
    assert after["revisions"][0]["id"] == before["revisions"][0]["id"]


def test_another_story_is_its_own_revision_in_the_one_shared_scope(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    first = _money(client, headers, "family_remittance").json()
    second = _money(client, headers, "costly_social_invitation").json()
    assert first["scope_key"] == second["scope_key"]
    assert first["active"]["revision_id"] != second["active"]["revision_id"]
    assert second["active"]["sections"]["manifestation"] == _note("costly_social_invitation")
    rows = _money_rows(client)
    assert [len(rows[name]) for name in ("plans", "revisions", "projections")] == [2, 2, 1]
    # The single active pointer stays with the first reading; asking for the second again
    # returns exactly that one and never takes the active place by itself.
    assert rows["projections"][0]["active_revision_id"].hex == first["active"][
        "revision_id"
    ].replace("-", "")
    again = _money(client, headers, "family_remittance").json()
    assert again["active"]["revision_id"] == first["active"]["revision_id"]
    again_second = _money(client, headers, "costly_social_invitation").json()
    assert again_second["active"]["revision_id"] == second["active"]["revision_id"]
    assert len(_money_rows(client)["revisions"]) == 2


def test_activate_never_moves_the_active_place_to_a_money_reading(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    first = _money(client, headers, "family_remittance").json()
    second = _money(client, headers, "costly_social_invitation").json()
    scope = first["scope_key"]
    before = _money_rows(client)
    for revision in (second["active"]["revision_id"], first["active"]["revision_id"]):
        response = client.put(
            f"/v1/reading-projections/{scope}/activate",
            json={"expected_revision_id": revision},
            headers=headers,
        )
        # Money readings are never an "available update": nothing to activate, nothing written.
        assert response.status_code == 409, response.text
        assert response.headers["cache-control"] == "no-store, max-age=0"
        assert "manifestation" not in response.text
    assert _money_rows(client)["projections"] == before["projections"]
    # The guard is the pointer invariant: a money scope never has an "available" update.
    # Negative control (15.12): if the money writer set ``available_revision_id`` to a later
    # story's revision, the loop above got 200 instead of 409 and this test went red. The 409 is
    # not a blanket refusal: an ordinary available update still activates, see
    # tests/daily/test_reading_update_activation.py.
    assert [p["available_revision_id"] for p in before["projections"]] == [None]
    assert (
        _money(client, headers, "family_remittance").json()["active"]["revision_id"]
        == (first["active"]["revision_id"])
    )


def test_a_new_consent_generation_is_a_new_reading_and_the_old_one_is_not_reused(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    first = _money(client, headers, "family_remittance").json()
    _state(client).money_consent = _Consent(GEN_2, _state(client).database.sessions)
    second = _money(client, headers, "family_remittance").json()
    assert first["scope_key"] != second["scope_key"]
    assert first["active"]["revision_id"] != second["active"]["revision_id"]
    assert len(_money_rows(client)["revisions"]) == 2


# --- key rotation --------------------------------------------------------------------------


def test_rotated_key_ring_still_finds_the_reading_written_under_the_old_key(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    first = _money(client, headers, "tuition_or_rent_shortfall").json()
    before = _money_rows(client)
    _rotate_to(client, RING_ROTATED)  # t1 now writes, t0 stays a lookup key
    second = _money(client, headers, "tuition_or_rent_shortfall").json()
    assert second["active"]["revision_id"] == first["active"]["revision_id"]
    assert second["scope_key"] == first["scope_key"]  # not re-keyed when it is opened
    after = _money_rows(client)
    assert after == before  # nothing duplicated, nothing rewritten
    # A story that was never read is written under the new write key, in the same scope family.
    third = _money(client, headers, "family_remittance").json()
    assert third["active"]["revision_id"] != first["active"]["revision_id"]
    rows = _money_rows(client)
    keys = {row["plan_key"] for row in rows["plans"]}
    assert len(keys) == 2
    assert before["plans"][0]["plan_key"] in keys
    # The scope stays the one written under the old key: the same scope family, no second one.
    assert len(rows["projections"]) == 1
    assert rows["projections"][0]["scope_key"] == before["projections"][0]["scope_key"]


def test_a_key_removed_from_the_ring_is_not_trusted_and_nothing_is_shown_from_it(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    first = _money(client, headers, "family_remittance").json()
    _rotate_to(client, RING_NEW_ONLY)  # t0 dropped too early
    second = _money(client, headers, "family_remittance")
    # Replay cannot find it, so it is a new reading under the new key (the old key must be
    # kept until every live row is gone; the runbook says so). It is never a silent re-key.
    assert second.status_code == 200
    assert second.json()["active"]["revision_id"] != first["active"]["revision_id"]
    assert len(_money_rows(client)["revisions"]) == 2


def test_a_row_no_accepted_key_reproduces_is_refused_not_shown(
    on: tuple[TestClient, dict[str, str]], caplog: pytest.LogCaptureFixture
) -> None:
    client, headers = on
    assert _money(client, headers, "family_remittance").status_code == 200
    revision = _money_rows(client)["revisions"][0]

    async def tamper(sessions: Any) -> None:
        async with sessions() as session, session.begin():
            await session.execute(
                update(ReadingRevisionRow)
                .where(ReadingRevisionRow.id == revision["id"])
                .values(revision_key="f" * 64)
            )

    client.portal.call(tamper, _state(client).database.sessions)  # type: ignore[union-attr]
    with caplog.at_level(logging.INFO):
        response = _money(client, headers, "family_remittance")
    assert response.status_code == 503
    assert response.json()["code"] == "READING_UNAVAILABLE"
    assert _note("family_remittance") not in response.text
    assert "family_remittance" not in caplog.text


# --- nothing is written on a refusal ------------------------------------------------------


@pytest.mark.parametrize("case", ["flag_off", "no_keys", "no_consent", "unapproved", "wrong_voice"])
def test_a_refused_request_writes_no_row_at_all(
    registry: _Registry, monkeypatch: pytest.MonkeyPatch, case: str
) -> None:
    client, headers = _client(keys=None if case == "no_keys" else RING_OLD)
    try:
        state = _state(client)
        base = _count_all(client)
        if case == "flag_off":
            state.settings.money_lens_enabled = False
        if case == "no_consent":
            state.money_consent = _Consent(None)
        if case == "unapproved":
            monkeypatch.setattr(money_lens_copy, "approved_copy", lambda entry_id: None)
        body: dict[str, Any] = {"background_lens": "money", "money_situation": "family_remittance"}
        if case == "wrong_voice":
            body["voice"] = "roast"
        response = client.post("/v1/daily-note/context", json=body, headers=headers)
        assert response.status_code in {403, 422}
        assert response.headers["cache-control"] == "no-store, max-age=0"
        assert _count_all(client) == base == 0
    finally:
        client.__exit__(None, None, None)


def test_storage_unavailable_fails_closed_with_no_money_row(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    service = _state(client).reading_application_service
    real = service._repository

    class _NoMoney:
        """A repository that cannot do the multi key transaction: no money capability."""

        def __getattr__(self, name: str) -> Any:
            if name == "save_or_replay_money_reading":
                raise AttributeError(name)
            return getattr(real, name)

    service._repository = _NoMoney()
    try:
        response = _money(client, headers, "family_remittance")
    finally:
        service._repository = real
    assert response.status_code == 503
    assert response.json()["code"] == "READING_UNAVAILABLE"
    assert _money_rows(client) == {"plans": [], "revisions": [], "projections": []}


# --- no leak in logs ---------------------------------------------------------------------


def test_no_story_wording_key_or_identity_reaches_the_logs(
    on: tuple[TestClient, dict[str, str]], caplog: pytest.LogCaptureFixture
) -> None:
    client, headers = on
    # INFO is the production level; a driver's DEBUG statement log is not part of this contract.
    with caplog.at_level(logging.INFO):
        _money(client, headers, "family_remittance")
        _rotate_to(client, RING_ROTATED)
        _money(client, headers, "family_remittance")
    rows = _money_rows(client)
    secrets = [
        K0,
        K1,
        LIGHT,
        _note("family_remittance"),
        "family_remittance",
        rows["plans"][0]["plan_key"],
        rows["projections"][0]["scope_key"],
        rows["projections"][0]["lens_variant"],
        rows["revisions"][0]["revision_key"],
    ]
    for secret in secrets:
        assert secret not in caplog.text


# --- downstream provenance ------------------------------------------------------------------


def _money_revision_and_note(client: TestClient, headers: dict[str, str]) -> tuple[str, str]:
    note = client.get("/v1/daily-note").json()
    shown = _money(client, headers, "family_remittance").json()
    return shown["active"]["revision_id"], note["id"]


@pytest.mark.parametrize("lens", [None, "auto", "work", "relationships"])
def test_a_money_revision_id_is_refused_by_all_three_downstream_writers(
    on: tuple[TestClient, dict[str, str]], lens: str | None
) -> None:
    client, headers = on
    revision, note = _money_revision_and_note(client, headers)
    lens_field: dict[str, Any] = {} if lens is None else {"background_lens": lens}
    share = client.post(
        f"/v1/daily-note/{note}/share-artifacts",
        json={"revision_id": revision, **lens_field},
        headers=headers,
    )
    resonance = client.put(
        f"/v1/daily-note/{note}/resonance",
        json={
            "choice": "hit",
            "consent_version": "reading-resonance-v1",
            "revision_id": revision,
            **lens_field,
        },
        headers=headers,
    )
    experiment = client.put(
        f"/v1/daily-note/{note}/experiment",
        json={
            "revision_id": revision,
            "background_lens": lens or "auto",
            "action_key": "a" * 64,
            "consent_version": "reading-experiment-v1",
        },
        headers=headers,
    )
    for response in (share, resonance, experiment):
        assert response.status_code in {403, 404, 409, 422}, response.text
        assert "money" not in response.text
    rows = _tables(client)
    assert rows is not None

    # Nothing was written for the money revision by any of them.
    async def downstream(sessions: Any) -> int:
        from sqlalchemy import func

        from app.domains.experiments.tables import DailyExperimentRow
        from app.domains.resonance.tables import ResonanceFeedbackRow
        from app.domains.share.tables import ShareArtifactRow

        total = 0
        async with sessions() as session:
            for row_type in (DailyExperimentRow, ResonanceFeedbackRow, ShareArtifactRow):
                total += int(await session.scalar(select(func.count()).select_from(row_type)) or 0)
        return total

    assert client.portal.call(downstream, _state(client).database.sessions) == 0  # type: ignore[union-attr]


def test_the_ordinary_daily_revision_is_still_accepted_downstream(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    """Control: the provenance check refuses money only, not the ordinary reading."""

    client, headers = on
    note = client.get("/v1/daily-note").json()
    revision = note["reading_projection"]["active"]["revision_id"]
    _money(client, headers, "family_remittance")
    resonance = client.put(
        f"/v1/daily-note/{note['id']}/resonance",
        json={"choice": "hit", "consent_version": "reading-resonance-v1", "revision_id": revision},
        headers=headers,
    )
    assert resonance.status_code == 200, resonance.text


# --- switching between money and the ordinary reading ---------------------------------------


def _ordinary(client: TestClient, headers: dict[str, str], lens: str = "auto") -> Any:
    return client.post("/v1/daily-note/context", json={"background_lens": lens}, headers=headers)


def _ordinary_rows(client: TestClient) -> dict[str, list[dict[str, Any]]]:
    """Every row that is not a money row (the ordinary Daily reading and its pointer)."""

    money = _money_rows(client)
    tables = _tables(client)
    skip = {name: {row["id"] for row in rows} for name, rows in money.items()}
    return {
        "plans": [r for r in tables["reading_plans"] if r["id"] not in skip["plans"]],
        "revisions": [r for r in tables["reading_revisions"] if r["id"] not in skip["revisions"]],
        "projections": [
            r for r in tables["reading_projections"] if r["id"] not in skip["projections"]
        ],
    }


def test_asking_money_never_moves_the_ordinary_active_reading_and_back(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    base = _ordinary(client, headers).json()
    ordinary_before = _ordinary_rows(client)
    assert len(ordinary_before["projections"]) == 1
    first = _money(client, headers, "family_remittance").json()
    second = _money(client, headers, "costly_social_invitation").json()
    # Money lives in its own scope: it can never be the ordinary scope or revision.
    assert first["scope_key"] != base["scope_key"]
    assert first["active"]["revision_id"] != base["active"]["revision_id"]
    assert _ordinary_rows(client) == ordinary_before
    # Back to the ordinary reading: the very same revision, nothing written for it.
    back = _ordinary(client, headers).json()
    assert back["scope_key"] == base["scope_key"]
    assert back["active"]["revision_id"] == base["active"]["revision_id"]
    assert _ordinary_rows(client) == ordinary_before
    # Money again after the ordinary one: still each story's own revision, same pointer.
    assert (
        _money(client, headers, "family_remittance").json()["active"]["revision_id"]
        == first["active"]["revision_id"]
    )
    assert (
        _money(client, headers, "costly_social_invitation").json()["active"]["revision_id"]
        == second["active"]["revision_id"]
    )
    assert [len(v) for v in _money_rows(client).values()] == [2, 2, 1]


def test_another_ordinary_lens_after_money_leaves_every_money_row_alone(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    _money(client, headers, "family_remittance")
    money_before = _money_rows(client)
    work = _ordinary(client, headers, "work")
    assert work.status_code == 200, work.text
    assert "money" not in work.text
    assert _money_rows(client) == money_before


def test_flag_switched_off_after_money_rows_exist_serves_ordinary_and_reads_no_money(
    on: tuple[TestClient, dict[str, str]],
) -> None:
    client, headers = on
    base = _ordinary(client, headers).json()
    _money(client, headers, "family_remittance")
    everything = _tables(client)
    _state(client).settings.money_lens_enabled = False
    refused = _money(client, headers, "family_remittance")
    assert refused.status_code == 403
    assert refused.json()["code"] == "MONEY_LENS_DISABLED"
    assert refused.headers["cache-control"] == "no-store, max-age=0"
    assert LIGHT not in refused.text and "family" not in refused.text
    # The ordinary reading behaves as before, with the money rows left where they were.
    back = _ordinary(client, headers).json()
    assert back["active"]["revision_id"] == base["active"]["revision_id"]
    assert _tables(client) == everything
    # /activate cannot be used to reach the stored money reading either.
    money_revision = _money_rows(client)["revisions"][0]["id"]
    assert (
        client.put(
            f"/v1/reading-projections/{back['scope_key']}/activate",
            json={"expected_revision_id": str(money_revision)},
            headers=headers,
        ).status_code
        == 409
    )
