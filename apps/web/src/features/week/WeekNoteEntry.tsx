import { CalendarBlank } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

import "./week.css";
import { WEEK_COPY } from "./copy";
import { isDefiniteRefusal, useWeekNote } from "./useWeekNote";

/**
 * Entry to the week note from the daily note. It shows only after the server has really answered
 * with this week's note: while the flag is off (404), while loading, and after any failure it renders nothing,
 * so there is no locked button and no way to force the tab on (the open rate must not be raised by showing it).
 */
export function WeekNoteEntry() {
  const { query, note } = useWeekNote();
  // A refusal after an earlier good read (switched off since) outranks the data React Query still holds.
  if (!note || isDefiniteRefusal(query.error)) return null;
  return (
    <Link className="week-entry" to="/week">
      <CalendarBlank aria-hidden="true" size={22} />
      <span>{WEEK_COPY.entry}</span>
    </Link>
  );
}
