"""The sentences a quiet day shows, and whether they may reach people yet (US-03 section 26).

Kept apart from `quiet_day.py` on purpose: that module is the calendar and reads nothing but the
editorial seed and the date (AC-QUIET-01), so it imports nothing else.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_copy

# The two sentences the quiet day shows (the line and the button that opens the action). Same ids as
# in the copy store (`copy_registry.json`); a test holds the web's text equal to them.
QUIET_COPY_IDS: tuple[str, ...] = ("web.action.quiet.line", "web.action.quiet.open")


def quiet_copy_approved() -> bool:
    """True only when both quiet-day sentences are approved (AC-QUIET-10).

    The server sends `quiet_day` only then. While either sentence is pending the field is absent, so
    the page is as it was before section 26 and no unapproved text reaches anyone, even with the
    setting on.
    """

    return all(approved_copy(entry_id) is not None for entry_id in QUIET_COPY_IDS)
