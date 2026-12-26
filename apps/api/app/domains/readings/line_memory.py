"""What the reader's device remembers of Lá's lines, as sent with a Daily request (W1, #626).

The device keeps, per Daily issue, the stable id of the line Lá showed last, and sends the list in
the header ``X-La-Line-Memory``: ``<issue>=<pair id>`` entries joined by commas. The server reads
it for this one request, to pick the line of a card that does not exist yet
(``companion_pool.companion_pairs_after``). It is never stored, logged, traced or sent on.

Only ids of the catalog are taken: an entry whose issue or pair is unknown is dropped. A header
that is too long, malformed or names an issue twice is ignored whole. It is never an error: the
reader then gets a card as on a new device.
"""

from __future__ import annotations

import re

from app.domains.content.copy_approval import registry_ids
from app.domains.readings.companion import COMPANION_ISSUE_LINES
from app.domains.readings.companion_pool import AUTHORED_PAIR, COMPANION_LINE_PREFIX

LINE_MEMORY_HEADER = "X-La-Line-Memory"
# Room for every Daily issue at once (15 issues, about 60 characters each), and not much more.
MAX_LINE_MEMORY_BYTES = 2048

_ENTRY = re.compile(r"([a-z0-9-]{1,64})=([a-z0-9.-]{1,96})")


def parse_line_memory(value: str | None) -> dict[str, str]:
    """Issue to the pair id shown last; empty when the header is missing or not usable."""

    if not value or len(value.encode("utf-8", "replace")) > MAX_LINE_MEMORY_BYTES:
        return {}
    entries: dict[str, str] = {}
    for part in value.split(","):
        match = _ENTRY.fullmatch(part.strip())
        if match is None or match[1] in entries:
            return {}
        entries[match[1]] = match[2]
    return {issue: pair for issue, pair in entries.items() if _known(issue, pair)}


def _known(issue: str, pair: str) -> bool:
    """A pair that lost its approval is still known: it marks where the walk stopped."""

    if issue not in COMPANION_ISSUE_LINES:
        return False
    return pair == AUTHORED_PAIR or (
        pair.startswith(f"{COMPANION_LINE_PREFIX}{issue}.")
        and f"{pair}.direct" in registry_ids(f"{COMPANION_LINE_PREFIX}{issue}.")
    )
