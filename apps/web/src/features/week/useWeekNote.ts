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
  const { isFetching, refetch, data, dataUpdatedAt } = query;
  // The server decides the week (contract: a wrong device clock changes nothing). So an answer is out
  // of date only when it is an earlier copy: one already in memory when this screen opened, or one
  // fetched in a device week that has since ended. An answer the server gave during this device week
  // is shown as it is, even if the clock disagrees with it.
  const [openedWith] = useState(dataUpdatedAt);
  const mismatch = Boolean(data && data.week_start !== currentWeekStart());
  const fresh = dataUpdatedAt > openedWith && currentWeekStart(new Date(dataUpdatedAt)) === currentWeekStart();
  const stale = mismatch && !fresh;
  // One revalidation per out-of-date answer: a failed or unhelpful reply never starts a loop;
  // the reader's retry button is the way to ask again.
  const [askedFor, setAskedFor] = useState<number | null>(null);
  useEffect(() => {
    if (!stale || askedFor === dataUpdatedAt) return;
    setAskedFor(dataUpdatedAt);
    // A request already on its way is that revalidation; otherwise start exactly one.
    if (!isFetching) void refetch();
  }, [stale, askedFor, dataUpdatedAt, isFetching, refetch]);
  return { query, note: stale ? undefined : data };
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

/** A request that never got an answer from the server (no network, timeout), as opposed to any answer it gave. */
export function isConnectivityFailure(error: unknown): boolean {
  return !(error instanceof ApiProblem);
}

/**
 * The server answered "no" for this reader (4xx, not a timeout or rate limit): switched off, no profile, snapshot changed.
 * Whatever was cached before must not stay on screen, whatever the clock or the network indicator says.
 */
export function isDefiniteRefusal(error: unknown): boolean {
  return error instanceof ApiProblem && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429;
}
