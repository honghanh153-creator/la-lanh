"""The Nghỉ page reads the approved support sentence from one read-only route (#1277)."""

from fastapi.testclient import TestClient

from app.domains.safety.crisis import CRISIS_COPY_ID, crisis_notice


def test_support_notice_is_the_same_sentence_the_crisis_guard_uses(client: TestClient) -> None:
    response = client.get("/v1/safety/support-notice")

    assert response.status_code == 200
    notice = crisis_notice()
    assert response.json() == {"copy_id": CRISIS_COPY_ID, "text": notice.text}
    assert response.json()["text"].strip()


def test_support_notice_is_never_cached(client: TestClient) -> None:
    response = client.get("/v1/safety/support-notice")

    assert response.headers["Cache-Control"] == "no-store, max-age=0"


def test_support_notice_takes_no_input_and_writes_nothing(client: TestClient) -> None:
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)("/v1/safety/support-notice").status_code == 405

    # A query string is ignored: it neither changes the answer nor reaches a store.
    plain = client.get("/v1/safety/support-notice").json()
    assert client.get("/v1/safety/support-notice?q=abc").json() == plain
    assert "set-cookie" not in client.get("/v1/safety/support-notice").headers
