"""Text of a JSON response for leak canaries such as `"1996" not in ...`.

A microsecond fraction or a random UUID can contain the digits of a synthetic birth year, which
turns the canary red with nothing leaked. Only those two machine-made shapes are neutralised, and
only when they are the whole string value: a timestamp keeps its date (so its year is still
checked) and a UUID is blanked. Keys, numbers and every other string stay as they are.
"""

import json
import re
from typing import Any

_TIMESTAMP = re.compile(r"(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?")
_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def _scrub(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: _scrub(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_scrub(item) for item in value]
    if isinstance(value, str):
        stamp = _TIMESTAMP.fullmatch(value)
        if stamp:
            return stamp.group(1)
        if _UUID.fullmatch(value):
            return "<uuid>"
    return value


def canary_text(response: Any) -> str:
    return json.dumps(_scrub(response.json()), ensure_ascii=False)
