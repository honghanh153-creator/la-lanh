"""Quiet days of the Daily note (US-03 section 26, AC-QUIET-01 to 03).

On a quiet day the small-action box does not start open: the reader reads, and asks for the
action if they want it. The rule is a fixed calendar so it can be proved, and it is a function of
exactly two things, the editorial seed and the local date. It never reads a profile, a chart, a
mood, a history or any other user data (AC-QUIET-01), so the same day gives the same answer to
everyone.

Today the Daily plan's ``editorial_seed`` is the local date in ISO form (``application.py``), so
the seed names the day. The day is read from the seed when it is an ISO date and from
``local_date`` otherwise; both are inputs of the day, never of the person.
"""

from __future__ import annotations

from datetime import date

from app.domains.content.copy_approval import approved_copy

# The two sentences the quiet day shows (the line and the button that opens the action). Same ids as
# in the copy store (`copy_registry.json`); a test holds the web's text equal to them.
QUIET_COPY_IDS: tuple[str, ...] = ("web.action.quiet.line", "web.action.quiet.open")

# Wednesday and Sunday (``date.weekday()``: Monday is 0). Two days in seven, never next to each
# other (three days from Wednesday to Sunday, four from Sunday to Wednesday), so every four days in
# a row hold at least one quiet day (AC-QUIET-02).
QUIET_WEEKDAYS: frozenset[int] = frozenset({2, 6})


def quiet_day(editorial_seed: str, local_date: date) -> bool:
    """True when the Daily note of this day starts with the small-action box folded."""

    try:
        day = date.fromisoformat(editorial_seed)
    except ValueError:
        day = local_date
    return day.weekday() in QUIET_WEEKDAYS


def quiet_copy_approved() -> bool:
    """True only when both quiet-day sentences are approved (AC-QUIET-10).

    The server sends `quiet_day` only then. While either sentence is pending the field is absent, so
    the page is as it was before section 26 and no unapproved text reaches anyone, even with the
    setting on.
    """

    return all(approved_copy(entry_id) is not None for entry_id in QUIET_COPY_IDS)
