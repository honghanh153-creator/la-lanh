import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { ApiProblem, getWeekNote } from "../../shared/api/client";
import { currentWeekStart } from "./weekDates";

export const WEEK_NOTE_KEY = ["week-note"] as const;
/** US-26 AC-W10: past this, the screen stops showing "loading" and offers a retry. */
export const WEEK_SLOW_MS = 4_000;

/** The week note lives only in the page's query memory: no storage, URL or analytics of its own (AC-W21). */
export function useWeekNote() {
  const query = useQuery({
    queryKey: WEEK_NOTE_KEY,
    queryFn: ({ signal }) => getWeekNote(signal),
    retry: false,
    staleTime: 60_000,
  });
  const stale = Boolean(query.data && query.data.week_start !== currentWeekStart());
  const { isFetching, refetch } = query;
  // An answer for an earlier week is never current: ask again instead of showing it.
  useEffect(() => {
    if (stale && !isFetching) void refetch();
  }, [stale, isFetching, refetch]);
  return { query, note: stale ? undefined : query.data };
}

/**
 * The week the reader's clock is in. It is read again only when the reader comes back to the page
 * (focus, tab visible, network back), never on a timer, so a week that ends while someone is reading
 * does not move anything by itself (US-26 AC-W07).
 */
export function useCurrentWeekStart(): string {
  const [week, setWeek] = useState(() => currentWeekStart());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "hidden") setWeek(currentWeekStart());
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return week;
}

/** The server said the week note is switched off (the default): nothing about it may be visible. */
export function isWeekNoteOff(error: unknown): boolean {
  return error instanceof ApiProblem && error.status === 404 && error.code === "WEEK_NOTE_NOT_AVAILABLE";
}

export function isProfileMissing(error: unknown): boolean {
  return error instanceof ApiProblem && error.status === 404 && error.code === "BIRTH_PROFILE_NOT_FOUND";
}

/** A request that never got an answer from the server (no network, timeout), as opposed to a refusal. */
export function isConnectivityFailure(error: unknown): boolean {
  return !(error instanceof ApiProblem) || (typeof navigator !== "undefined" && !navigator.onLine);
}
