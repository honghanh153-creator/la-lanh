"""#1116 (US-06 AC06/AC13, US-07 AC06): an approximate birth time never exposes houses or Rising.

Synthetic dates only. The stored snapshot keeps its chart (replay); the response does not.
"""

from typing import cast

import pytest
from fastapi.testclient import TestClient

from app.domains.geo.service import PLACE_BY_ID
from tests.birth.test_birth_api import birth_client, birth_repository, create_guest

__all__ = ["birth_client", "birth_repository"]


def _headers(client: TestClient) -> dict[str, str]:
    return {"Origin": "http://127.0.0.1:5173", "X-CSRF-Token": create_guest(client)}


def _supplement(client: TestClient, headers: dict[str, str], **fields: object) -> dict[str, object]:
    client.post("/v1/birth-profile", json={"birth_date": "1990-09-01"}, headers=headers)
    body = {
        "birth_time_mode": "approx_window",
        "birth_time_local": None,
        "approx_window": "dawn",
        "place_id": "vn-ho-chi-minh",
        "consent_version": "birth-profile-deep-v1",
    } | fields
    response = client.post("/v1/birth-profile/supplement", json=body, headers=headers)
    assert response.status_code == 200, response.text
    return cast(dict[str, object], response.json())


@pytest.mark.parametrize("window", ["dawn", "noon", "night"])
def test_an_approximate_window_returns_no_houses_or_angles_anywhere(
    birth_client: TestClient, window: str
) -> None:
    headers = _headers(birth_client)
    payload = _supplement(birth_client, headers, approx_window=window)

    assert payload["time_precision"] == "approximate"
    chart = cast(dict[str, object], payload["chart"])
    assert (chart["houses"], chart["angles"]) == (None, None)
    assert chart["time_precision"] == "approximate"
    assert chart["bodies"], "the placements still come back, labelled approximate"

    current = birth_client.get("/v1/birth-profile")
    assert current.status_code == 200
    calculation = cast(dict[str, object], current.json()["calculation"])
    assert (calculation["houses"], calculation["angles"]) == (None, None)
    assert calculation["time_precision"] == "approximate"


def test_an_exact_time_still_returns_houses_and_angles(birth_client: TestClient) -> None:
    headers = _headers(birth_client)
    payload = _supplement(
        birth_client, headers, birth_time_mode="exact", birth_time_local="08:30", approx_window=None
    )

    chart = cast(dict[str, object], payload["chart"])
    assert payload["time_precision"] == "exact"
    assert chart["houses"] is not None and chart["angles"] is not None
    calculation = cast(
        dict[str, object], birth_client.get("/v1/birth-profile").json()["calculation"]
    )
    assert calculation["houses"] is not None and calculation["angles"] is not None


def test_an_approximate_time_without_a_place_gives_no_chart_at_all(
    birth_client: TestClient,
) -> None:
    """The window needs the birthplace zone; without a place there is nothing to read."""

    headers = _headers(birth_client)
    payload = _supplement(birth_client, headers, place_id=None)

    assert payload["chart"] is None
    assert payload["profile_level"] == 2
    current = birth_client.get("/v1/birth-profile").json()
    assert current["calculation_kind"] == "date_only_sun"


def test_every_catalogue_place_is_in_the_zone_the_birth_window_assumes() -> None:
    """``astro.birth_window`` recognises a stored window in this zone; a new zone needs wiring."""

    from app.domains.astro.birth_window import CATALOGUE_BIRTH_TIMEZONE

    zones = {place.timezone_id for place in PLACE_BY_ID.values()}
    assert zones == {CATALOGUE_BIRTH_TIMEZONE}
