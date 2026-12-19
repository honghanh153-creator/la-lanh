"""The Nghỉ page reads its support line from one read-only route (#1277)."""

import pytest
from fastapi.testclient import TestClient

from app.domains.content import copy_approval
from app.domains.content.copy_approval import CopyEntry, copy_digest, load_registry
from app.domains.safety.crisis import CRISIS_NOTICE_TEXT, REST_COPY_ID

URL = "/v1/safety/support-notice"


def test_rest_notice_is_pending_for_the_owner_and_not_served_yet(client: TestClient) -> None:
    entry = load_registry()[REST_COPY_ID]
    assert (entry.category, entry.status) == ("crisis", "pending")
    # Owner-only category: the daily Codex batch never takes it.
    assert entry.category in copy_approval.OWNER_ONLY_CATEGORIES
    assert entry.problems() == []

    response = client.get(URL)

    assert response.status_code == 200
    assert response.json() == {"copy_id": REST_COPY_ID, "text": None}


def test_draft_is_the_last_sentence_of_the_approved_crisis_notice_word_for_word() -> None:
    draft = load_registry()[REST_COPY_ID].text
    assert CRISIS_NOTICE_TEXT.endswith(draft)
    assert "Tarot" not in draft


def test_the_approved_line_is_served_once_the_owner_approves_it(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    text = load_registry()[REST_COPY_ID].text
    approved = CopyEntry(
        id=REST_COPY_ID,
        category="crisis",
        text=text,
        status="approved",
        approver="owner",
        date="2026-12-21",
        digest=copy_digest(text),
    )
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: {REST_COPY_ID: approved})

    assert client.get(URL).json() == {"copy_id": REST_COPY_ID, "text": text}


def test_a_codex_approval_is_not_enough_for_this_line(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    text = load_registry()[REST_COPY_ID].text
    by_codex = CopyEntry(
        id=REST_COPY_ID,
        category="crisis",
        text=text,
        status="approved",
        approver="codex",
        date="2026-12-21",
        digest=copy_digest(text),
    )
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: {REST_COPY_ID: by_codex})

    assert client.get(URL).json() == {"copy_id": REST_COPY_ID, "text": None}


def test_support_notice_is_never_cached(client: TestClient) -> None:
    assert client.get(URL).headers["Cache-Control"] == "no-store, max-age=0"


def test_support_notice_takes_no_input_and_writes_nothing(client: TestClient) -> None:
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)(URL).status_code == 405

    plain = client.get(URL).json()
    assert client.get(f"{URL}?q=abc").json() == plain
    assert "set-cookie" not in client.get(URL).headers
