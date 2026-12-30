import type { QueryClient } from "@tanstack/react-query";

import type { DailyNote } from "../../../shared/api/client";
import { dailyAngleHandoff } from "../../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../../shared/astro/dailyContext";
import { dailyMoodKey, MOOD_ALTERNATIVES, readPendingMoodPick } from "../../../shared/hooks/useDailyActionView";
import type { AppVibe } from "../../../shared/vibe/vibe";
import { type Situation, withSituationVariant } from "../situation/situations";
import { LENS_CARD_ANGLES } from "./lensCardAngles";

type Reading = NonNullable<DailyNote["reading_projection"]>["active"];

/** Parts of a reading no screen shows: ids, times, keys, and packs compared by what is shown of them. */
const NOT_SHOWN = new Set([
  "revision_id", "created_at", "source", "action_key", "la_line", "situation_variants",
  "lighter_action", "slow_action", "clear_action", "alone_action",
]);

/** One text for the same words: keys in order, absent and null alike, the parts above left out. */
function asText(value: unknown): string {
  return JSON.stringify(value, (_key, part: unknown) => (part && typeof part === "object" && !Array.isArray(part)
    ? Object.fromEntries(Object.entries(part)
      .filter(([key, inner]) => !NOT_SHOWN.has(key) && inner !== null && inner !== undefined)
      .sort(([left], [right]) => left.localeCompare(right)))
    : part));
}

/**
 * Everything the reader can see of this reading now, on Trang chủ or in the full note: the card in
 * the chosen situation's words, the action today's mood offers, and the one for being alone where
 * it is offered. A part added to the reading later counts as seen until it is listed above.
 */
function shownWords(reading: Reading, mood: keyof typeof MOOD_ALTERNATIVES | undefined, situation: Situation | null): string {
  const mapping = mood ? MOOD_ALTERNATIVES[mood] : undefined;
  const offer = mapping ? reading[mapping.field] : null;
  const alone = reading.alone_action;
  const besideCard = alone?.replaces.includes("card") ?? false;
  const besideOffer = Boolean(offer && alone?.replaces.includes(offer.weight));
  return asText([
    withSituationVariant(reading, situation),
    offer ? [offer.action, offer.experiment] : null,
    alone && (besideCard || besideOffer) ? [besideCard, besideOffer, alone.action, alone.experiment] : null,
  ]);
}

/**
 * US-30 AC-LC-04, #1275: the angle on screen can read word for word like the plain note (the plain
 * note was already about it). True only when the held angle is the selected card, belongs to today's
 * note and nothing shown differs (`situation`: the "Mình đang…" choice this device remembers).
 * Anything unknown answers false, so the cards say nothing.
 * Reads memory only; writes nothing (AC-LC-07).
 */
export function lensWordsUnchanged(client: QueryClient, selected: string, vibe: AppVibe, situation: Situation | null): boolean {
  // Nghỉ hands out no small task (AC-LC-05): the task leaves the screen, so something did change.
  if (selected === "auto" || selected === LENS_CARD_ANGLES.rest) return false;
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
  return shownWords(plain, mood, situation) === shownWords(angle, mood, situation);
}
