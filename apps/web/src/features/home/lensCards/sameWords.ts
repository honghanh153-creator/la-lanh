import type { QueryClient } from "@tanstack/react-query";

import type { DailyNote } from "../../../shared/api/client";
import { dailyAngleHandoff } from "../../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../../shared/astro/dailyContext";
import { dailyMoodKey, MOOD_ALTERNATIVES, readPendingMoodPick } from "../../../shared/hooks/useDailyActionView";
import type { AppVibe } from "../../../shared/vibe/vibe";

type Reading = NonNullable<DailyNote["reading_projection"]>["active"];

/** Every sentence the reader can see now: the note, plus the other action today's mood offers. */
function shownWords(reading: Reading, mood: keyof typeof MOOD_ALTERNATIVES | undefined): string {
  const offer = mood ? MOOD_ALTERNATIVES[mood] : undefined;
  return JSON.stringify([
    Object.entries(reading.sections).sort(([a], [b]) => a.localeCompare(b)),
    reading.experiment?.action ?? null,
    reading.alone_action?.action ?? null,
    offer ? reading[offer.field]?.action ?? null : null,
  ]);
}

/**
 * US-30 AC-LC-04, #1275: the angle on screen can read word for word like the plain note (the plain
 * note was already about it). True only when the held angle is the selected card, belongs to today's
 * note and nothing shown differs. Anything unknown answers false, so the cards say nothing.
 * Reads memory only; writes nothing (AC-LC-07).
 */
export function lensWordsUnchanged(client: QueryClient, selected: string, vibe: AppVibe): boolean {
  if (selected === "auto") return false;
  const key = dailyContextQueryKey("auto", vibe);
  const state = client.getQueryState<DailyNote>(key);
  const base = state?.data;
  const identity = dailyAngleHandoff.noteIdentityOf({
    data: base,
    isFetching: state?.fetchStatus === "fetching",
    isError: state?.status === "error",
  });
  const held = dailyAngleHandoff.read(client, identity, vibe);
  const plain = base?.reading_projection?.active;
  const angle = held?.note.reading_projection?.active;
  if (!base || !held || held.context !== selected || !plain || !angle) return false;
  const mood = readPendingMoodPick(client, base.id)?.mood
    ?? client.getQueryData<{ mood?: keyof typeof MOOD_ALTERNATIVES } | null>(dailyMoodKey(base.id))?.mood;
  return shownWords(plain, mood) === shownWords(angle, mood);
}
