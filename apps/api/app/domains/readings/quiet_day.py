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
