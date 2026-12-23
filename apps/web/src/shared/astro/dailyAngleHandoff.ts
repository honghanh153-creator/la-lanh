import type { QueryClient } from "@tanstack/react-query";

import type { DailyNote, SignalContext } from "../api/client";
import { currentSessionEpoch, sessionGeneration } from "../session/sessionIdentity";
import { chartDataRevision } from "../storage/clearChartDerivedData";
import type { AppVibe } from "../vibe/vibe";

/**
 * The angle of today's note (work, people, rest, ...) goes from Trang chủ to the full note page and
 * to the share card through this one place in memory. It never goes in a link, in storage or in the
 * query cache (US-03 AC23, US-30 AC-LC-07, issue #1367). A page that finds it stale shows the plain
 * note: another note, another chart revision, another session or another wording ends it.
 */
export type AngleHandoff = {
  context: Exclude<SignalContext, "auto">;
  note: DailyNote;
  noteIdentity: string;
  vibe: AppVibe;
  revision: number;
  generation: number;
  epoch: string | null;
};

let held: AngleHandoff | null = null;

/** The key that tells one daily note from another: id and date. */
export function dailyNoteIdentity(note: Pick<DailyNote, "id" | "note_date"> | undefined): string | null {
  return note ? `${note.id}:${note.note_date}` : null;
}

export const dailyAngleHandoff = {
  /** Trang chủ: an angle other than "auto" is on screen. */
  hold(client: QueryClient, input: { context: Exclude<SignalContext, "auto">; note: DailyNote; noteIdentity: string; vibe: AppVibe }): void {
    held = { ...input, revision: chartDataRevision(client), generation: sessionGeneration(), epoch: currentSessionEpoch() };
  },
  /** Trang chủ: back to the automatic angle, or the angle no longer holds. */
  clear(): void {
    held = null;
  },
  /**
   * The identity a page may compare the held angle with. Data that was just fetched successfully tells
   * which note is today's. Old cached data that is being checked, or whose check failed, tells nothing
   * about that, so it must not end the angle (#1367); the one exception is data that is the very note
   * the angle was chosen on, which stays usable while a refresh runs or fails.
   */
  noteIdentityOf(query: { data: Pick<DailyNote, "id" | "note_date"> | undefined; isFetching: boolean; isError: boolean }): string | null {
    const identity = dailyNoteIdentity(query.data);
    if (!query.isFetching && !query.isError) return identity;
    return held !== null && identity !== null && held.noteIdentity === identity ? identity : null;
  },
  /**
   * An angle is held and the page cannot yet tell whether its note is today's (old data being checked,
   * or the check failed): the page must neither show nor share the automatic reading in its place.
   */
  unverified(query: { data: Pick<DailyNote, "id" | "note_date"> | undefined; isFetching: boolean; isError: boolean }): boolean {
    return held !== null && (query.isFetching || query.isError) && dailyAngleHandoff.noteIdentityOf(query) === null;
  },
  /** An angle is held (it may still turn out to belong to another note). */
  holds(): boolean {
    return held !== null;
  },
  /**
   * The angle that is held for this note, whatever the wording on Trang chủ was. The card page uses it:
   * it always shows the plain wording, so it takes the angle and fetches the plain reading itself.
   */
  readAngle(client: QueryClient, noteIdentity: string | null): AngleHandoff | null {
    // The page has no current note yet (nothing loaded, or old data still being checked): nothing to
    // compare with, nothing forgotten. Callers pass null while their note is revalidating.
    if (!held || noteIdentity === null) return null;
    const stale = held.noteIdentity !== noteIdentity
      || held.revision !== chartDataRevision(client)
      || held.generation !== sessionGeneration()
      || held.epoch !== currentSessionEpoch();
    if (stale) {
      held = null;
      return null;
    }
    return held;
  },
  /** The note page: the held angle if it still belongs to this note, session and wording. */
  read(client: QueryClient, noteIdentity: string | null, vibe: AppVibe): AngleHandoff | null {
    const handoff = dailyAngleHandoff.readAngle(client, noteIdentity);
    // Another wording simply does not use the note that was held for this one.
    return handoff && handoff.vibe === vibe ? handoff : null;
  },
};
