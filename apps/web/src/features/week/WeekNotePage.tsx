import { ArrowLeft } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import "../../shared/styles/signal-note.css";
import { LaLoading } from "../../shared/ui/la/LaLoading";
import "./week.css";
import { WEEK_COPY, WEEK_PRECISION_COPY } from "./copy";
import type { WeekNote } from "../../shared/api/client";
import { isConnectivityFailure, isDefiniteRefusal, isProfileMissing, isWeekNoteOff, useCurrentWeekStart, useWeekNote, WEEK_NOTE_KEY, WEEK_SLOW_MS } from "./useWeekNote";
import { formatWeekRange } from "./weekDates";

/**
 * Note Tuần (US-26, #1115): reads this week's note, never another week or snapshot.
 * Switched off (the default) it sends the visitor home; no state of this page is kept anywhere but query memory.
 */
export function WeekNotePage() {
  const { query, note: current, held } = useWeekNote();
  const weekNow = useCurrentWeekStart();
  // The week being read stays as opened, even when the week ends meanwhile (AC-W07); a new week shows only on request.
  // It stays only while it is still backed by what memory holds and by the same chart snapshot (AC-W08):
  // data withdrawn or replaced by an answer for another snapshot takes the opened copy with it.
  // A new week is a change of the reader's own week since this copy was opened, never a disagreement between
  // the device clock and the server's week (the server decides the week; a skewed clock is not a rollover).
  const [openedState, setOpenedState] = useState<{ note: WeekNote; deviceWeek: string } | undefined>();
  const snapshotChanged = Boolean(openedState && current && current.chart_snapshot_id !== openedState.note.chart_snapshot_id);
  const opened = held && !snapshotChanged ? openedState?.note : undefined;
  const rolledOver = Boolean(opened && openedState && openedState.deviceWeek !== weekNow);
  const setOpened = useCallback((value: WeekNote | undefined) => setOpenedState(value ? { note: value, deviceWeek: weekNow } : undefined), [weekNow]);
  const refused = isDefiniteRefusal(query.error);
  const note = rolledOver && !refused ? opened : current;
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const client = useQueryClient();
  const waiting = query.isFetching && !note;

  useEffect(() => {
    if (current && !rolledOver) setOpened(current);
  }, [current, rolledOver, setOpened]);
  // The opened copy is dropped for good once its data was withdrawn or its snapshot replaced, so a later
  // answer, or a transport failure, can only start from the server's, never from older content.
  useEffect(() => {
    if (refused || !held || snapshotChanged) setOpened(current && snapshotChanged ? current : undefined);
  }, [refused, held, snapshotChanged, current, setOpened]);

  useEffect(() => {
    if (!waiting) { setSlow(false); return; }
    const timer = window.setTimeout(() => setSlow(true), WEEK_SLOW_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, attempt]);

  if (isWeekNoteOff(query.error)) return <Navigate replace to="/home" />;
  if (isProfileMissing(query.error)) return <Navigate replace to="/birth" />;

  // A refused answer (server said no, snapshot changed) never leaves older content on screen.
  // Only a request that got no answer at all may keep this week's earlier copy, labelled as such.
  const failed = query.isError && !waiting && (!rolledOver || refused);
  const connectivity = failed && isConnectivityFailure(query.error);
  const shown = note && (!failed || connectivity) ? note : undefined;
  const stored = Boolean(shown && failed);
  const notice = rolledOver ? (
    <div className="week-note-rollover">
      <p className="cache-status">{WEEK_COPY.rolloverNotice}</p>
      <button className="text-link week-note-back" onClick={() => setOpened(undefined)} type="button">{WEEK_COPY.rolloverAction}</button>
    </div>
  ) : null;
  // A first load that hangs is still "in flight": a plain refetch would only wait on it again, so it is
  // given up first and the 4 seconds start over for the new request.
  const retry = async () => {
    setSlow(false);
    setAttempt((value) => value + 1);
    await client.cancelQueries({ queryKey: WEEK_NOTE_KEY });
    await query.refetch();
  };

  let announcement = "";
  let body: React.ReactNode;
  if (shown && shown.state === "ready" && shown.content) {
    announcement = shown.content.headline;
    body = (
      <article aria-labelledby="week-note-title" className="week-note-body">
        <p className="eyebrow">{WEEK_COPY.weekLabel} {formatWeekRange(shown.week_start, shown.week_end)}</p>
        <h1 id="week-note-title">{shown.content.headline}</h1>
        <p className="week-note-precision">{WEEK_PRECISION_COPY[shown.precision]}</p>
        <p>{shown.content.summary}</p>
        {shown.content.claims.length > 0 ? (
          <ul className="week-note-claims">
            {shown.content.claims.map((claim) => <li key={claim.factor_ref}>{claim.text}</li>)}
          </ul>
        ) : null}
        {stored ? <p className="cache-status">{WEEK_COPY.stored}</p> : null}
        {notice}
      </article>
    );
  } else if (shown && shown.state === "insufficient") {
    announcement = WEEK_COPY.insufficientTitle;
    body = (
      <section className="week-note-body">
        <p className="eyebrow">{WEEK_COPY.weekLabel} {formatWeekRange(shown.week_start, shown.week_end)}</p>
        <h1>{WEEK_COPY.insufficientTitle}</h1>
        <p className="week-note-precision">{WEEK_PRECISION_COPY[shown.precision]}</p>
        <p>{WEEK_COPY.insufficientBody}</p>
        {stored ? <p className="cache-status">{WEEK_COPY.stored}</p> : null}
        {notice}
      </section>
    );
  } else if (waiting && !slow) {
    announcement = WEEK_COPY.loading;
    body = <LaLoading delayMs={0} text={WEEK_COPY.loading} variant="reading" />;
  } else if (failed && connectivity) {
    body = (
      <section className="week-note-state" role="alert">
        <h1>{WEEK_COPY.offlineTitle}</h1>
        <p>{WEEK_COPY.offlineBody}</p>
        <button className="electric-button" onClick={() => void retry()} type="button">{WEEK_COPY.retry}</button>
      </section>
    );
  } else {
    // Server error, a "ready" answer without content, or no answer within WEEK_SLOW_MS: never an empty page.
    body = (
      <section className="week-note-state" role="alert">
        <h1>{WEEK_COPY.errorTitle}</h1>
        <p>{WEEK_COPY.errorBody}</p>
        <button className="electric-button" onClick={() => void retry()} type="button">{WEEK_COPY.retry}</button>
      </section>
    );
  }

  return (
    <main className="flow-page week-note-page">
      <header className="flow-header uv-topbar">
        <Link aria-label={WEEK_COPY.backIcon} className="icon-button uv-topbar__icon" to="/note/today"><ArrowLeft aria-hidden="true" /></Link>
        <span className="flow-header__step uv-topbar__title">{WEEK_COPY.title}</span>
        <span aria-hidden="true" className="uv-topbar__spacer" />
      </header>
      {body}
      <p aria-live="polite" className="sr-only" role="status">{announcement}</p>
      <Link className="text-link week-note-back" to="/note/today">{WEEK_COPY.back}</Link>
    </main>
  );
}
