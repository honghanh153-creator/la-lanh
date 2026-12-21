"""Note Tuần sentences from the copy registry (US-26, #1114). One place for the ids.

The week serves a registry sentence only when Codex has approved it (``servable``); until then it
keeps the placeholder frames in ``week_note`` (``week-content-v1-pending``). The ids:

- ``week.transit.<moving body>.<tone>``: what the contact asks of the week (exact time)
- ``week.natal.<natal body>``: which part of the reader it lands on (exact time, second sentence)
- ``week.stable.<body>``: a placement that holds all week (approximate time)
- ``week.sky.<body>.<tone>``: the public sky against the Sun sign (birth date only)
- ``week.headline.<easy|tense|mixed|steady>.<nn>`` and ``week.summary.<precision>``

Nothing here reads a person's data; the ids come from the factor references the week already
holds. The registry is read once per week built, and the result is cached by the file's stat.
"""

from __future__ import annotations

from collections.abc import Mapping
from hashlib import sha256

from app.domains.content import copy_approval
from app.domains.content.copy_approval import REGISTRY_PATH, copy_digest

WEEK_PREFIX = "week."
CONTENT_VERSION_PENDING = "week-content-v1-pending"

_cache: tuple[tuple[int, int], dict[str, tuple[str, str]]] | None = None


def _approved_with_digest() -> dict[str, tuple[str, str]]:
    """Approved ``week.*`` entries as ``{id: (text, digest)}``, reloaded when the file changes."""

    global _cache
    try:
        stat = REGISTRY_PATH.stat()
    except OSError:
        return {}
    stamp = (stat.st_mtime_ns, stat.st_size)
    if _cache is not None and _cache[0] == stamp:
        return _cache[1]
    # A fresh read, never ``copy_approval._runtime_registry()``: that one is cached for the life of
    # the process, so a changed file would keep serving the old approvals and text. Fail closed.
    try:
        registry = copy_approval.load_registry(REGISTRY_PATH)
    except (OSError, ValueError, TypeError):
        registry = {}
    found = {
        key: (entry.text, entry.digest or "")
        for key, entry in registry.items()
        if key.startswith(WEEK_PREFIX) and entry.servable
    }
    _cache = (stamp, found)
    return found


def approved_week_lines() -> Mapping[str, str]:
    """``{id: text}`` of the approved ``week.*`` sentences; empty while all are pending."""

    return {key: text for key, (text, _) in _approved_with_digest().items()}


def content_version(lines: Mapping[str, str] | None = None) -> str:
    """The content version of the week: pending while no registry sentence is served, otherwise
    named after the exact approved set, so a replay never mixes two sets of sentences.

    Pass the lines a week was built from: the version is then derived from those very sentences,
    never from a second read of the registry that an edit may have changed in between."""

    served = approved_week_lines() if lines is None else lines
    pairs = sorted((key, copy_digest(text)) for key, text in served.items())
    if not pairs:
        return CONTENT_VERSION_PENDING
    pin = sha256("\x1f".join(f"{key}={digest}" for key, digest in pairs).encode()).hexdigest()[:10]
    return f"week-content-v2-{pin}"


def transit_ids(transit_body: str, tone: str, natal_body: str) -> tuple[str, str]:
    return f"week.transit.{transit_body}.{tone}", f"week.natal.{natal_body}"


def stable_id(body: str) -> str:
    return f"week.stable.{body}"


def sky_id(body: str, tone: str) -> str:
    return f"week.sky.{body}.{tone}"


def summary_id(precision: str) -> str:
    return f"week.summary.{precision}"


def headline_ids(lines: Mapping[str, str], group: str) -> tuple[str, ...]:
    prefix = f"week.headline.{group}."
    return tuple(sorted(key for key in lines if key.startswith(prefix)))
