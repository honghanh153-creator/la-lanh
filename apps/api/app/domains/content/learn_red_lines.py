"""Machine guard for the Học red-line list (#693 AC3).

The list itself is ``docs/content/learn-red-lines.md``; ``learn_red_lines.json`` holds its
"blocked" sentences so runtime does not read docs. A Học sentence that contains one of them
(ignoring case, spacing and punctuation) is not servable, pending or approved. This catches the
known wordings only: whether a new sentence crosses a red line in meaning stays with the
Codex review of each lesson (``docs/operations/decision-checklist.md``).
"""

from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

RED_LINES_PATH = Path(__file__).with_name("learn_red_lines.json")
RED_LINES_VERSION = "learn-red-lines/v1"
_NOT_WORD = re.compile(r"[\W_]+")


class RedLinesUnavailable(Exception):
    """The red-line file cannot be read or does not have the expected shape.

    Callers treat it as "cannot prove the sentence is clean", so the sentence is withheld. The
    message is fixed on purpose: no path and no parser detail travels with it.
    """


def _fold(text: str) -> str:
    folded = unicodedata.normalize("NFKC", text).casefold()
    return f" {_NOT_WORD.sub(' ', folded).strip()} "


@lru_cache(maxsize=1)
def _blocked() -> tuple[tuple[int, str], ...]:
    # Failures are not cached (lru_cache stores returns only), so a repaired file is picked up.
    try:
        data = json.loads(RED_LINES_PATH.read_text(encoding="utf-8"))
        if data.get("version") != RED_LINES_VERSION:
            raise ValueError("version")
        return tuple(
            (int(item["line"]), _fold(sentence))
            for item in data["lines"]
            for sentence in item["blocked"]
        )
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
        raise RedLinesUnavailable("learn red lines cannot be loaded") from None


def red_line_hits(text: str) -> tuple[int, ...]:
    """Numbers of the red lines whose blocked sentence appears in ``text``, in order.

    Raises ``RedLinesUnavailable`` when the list cannot be loaded.
    """

    folded = _fold(text)
    return tuple(sorted({number for number, blocked in _blocked() if blocked in folded}))
