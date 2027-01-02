"""The leak canary helper: machine-made digits pass, a real leak is still caught."""

from typing import Any

import httpx
import pytest

from tests.radar.canary import canary_text


def _text(payload: Any) -> str:
    return canary_text(httpx.Response(200, json=payload))


def test_digits_from_timestamp_fractions_and_uuids_are_ignored() -> None:
    payload = {
        "items": [
            {"id": "0a1996bc-1996-4199-8199-619961996199", "expires_at": stamp}
            for stamp in (
                "2027-04-02T03:04:05.199669Z",
                "2027-04-02T19:09:06.001996+00:00",
                "2027-04-02T03:04:05.119960",
            )
        ]
    }
    assert "1996" not in _text(payload)


@pytest.mark.parametrize(
    ("payload", "canary"),
    [
        ({"birth_year": 1996}, "1996"),
        ({"items": [{"birth_date": "1996-07-21"}]}, "1996-07-21"),
        ({"born_at": "1996-07-21T05:00:00.000001Z"}, "1996"),
        ({"note": "sinh năm 1996"}, "1996"),
        ({"note": "lúc 2027-04-02T03:04:05.199669Z"}, "1996"),
        ({"1996": True}, "1996"),
        ({"id": "user-1996"}, "1996"),
        ({"initial": "Mèo Hoang"}, "Mèo"),
        ({"initial": "Mèo Hoang"}, "Hoang"),
        ({"place_id": "vn-hanoi"}, "vn-hanoi"),
    ],
)
def test_a_real_leak_is_still_caught(payload: dict[str, Any], canary: str) -> None:
    assert canary in _text(payload)
