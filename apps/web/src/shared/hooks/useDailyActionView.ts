import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { getCurrentMood, type MoodCheckIn, type MoodValue, type ReadingContent } from "../api/client";
import { currentSessionEpoch, sessionGeneration } from "../session/sessionIdentity";
import { peekPendingMood, PENDING_MOOD_TTL_MS, type MoodIntent } from "../storage/pendingMood";

/**
 * Which of the day's two actions the reader sees (#627).
 *
 * The note and its own action never change (US-04 AC14). When the mood of the day is "Đuối" and
 * the reading carries a lighter action, this device shows the lighter one first and the reader can
 * switch back.
 *
 * The mood of the day is the reader's waiting pick for this note if there is one (#674, see
 * `PendingMoodPick`), otherwise the saved mood: the newest row the server has given this device
 * (see `newerMoodRow`). The only other thing kept here is the reader's press on the switch. Both
 * live in memory (the query cache): never in storage, never sent anywhere.
 */
export const LIGHTER_MOOD: MoodValue = "Đuối";

/** One of the day's offers that can stand in for the card's own action. */
export type AlternativeAction = NonNullable<ReadingContent["lighter_action"]>;

type AlternativeField = "lighter_action" | "slow_action" | "clear_action";

/**
 * Which offer a saved mood shows first, and the switch label that brings it back (#627, #701):
 * Đuối a lighter action, Căng a slow one (pause before reacting), Lạc trôi one clear step.
 * Rực and Chill keep the card's action. The server offers them all; only this device chooses.
 */
export const MOOD_ALTERNATIVES: Partial<Record<MoodValue, { field: AlternativeField; label: string }>> = {
  "Đuối": { field: "lighter_action", label: "Xem việc nhẹ hơn" },
  "Căng": { field: "slow_action", label: "Xem việc chậm lại" },
  "Lạc trôi": { field: "clear_action", label: "Xem một bước rõ" },
};

/** True when the reading offers any mood alternative, so the saved mood is worth reading. */
export function offersMoodAlternative(reading: ReadingContent | null | undefined): boolean {
  return Boolean(reading?.lighter_action || reading?.slow_action || reading?.clear_action);
}

/** True when the card's action or any alternative can be kept today. */
export function offersKeepableAction(reading: ReadingContent | null | undefined): boolean {
  return Boolean(
    reading?.experiment
      || reading?.lighter_action?.experiment
      || reading?.slow_action?.experiment
      || reading?.clear_action?.experiment
      || reading?.alone_action?.experiment,
  );
}

/** Removed with the mood on every erase path (history clear, chart-derived wipe). */
export const DAILY_ACTION_VIEW_KEY = "daily-action-view";

export const dailyActionViewKey = (noteId: string | undefined) => [DAILY_ACTION_VIEW_KEY, noteId] as const;

/** The saved mood of a note, as the server last confirmed it. Home and the note page share it. */
export const dailyMoodKey = (noteId: string | undefined) => ["daily-note-mood", noteId] as const;

/**
 * The one ordering rule for every answer about a note's mood: the first read, a refetch, and the
 * answer to a save. An answer is applied only if it is not older than the row already applied for
 * that note. "Older" is decided by the server's own `checked_in_at`, never by the order answers
 * happen to arrive in or by this device's clock. The server makes that time follow the order in
 * which saves are written to a row: each written save is at least a millisecond newer than the one
 * before it (`apps/api/app/domains/mood/postgres.py`), whatever order the requests arrived in.
 *
 * The marker is the applied row itself, in the shared mood query: it outlives any screen, so an
 * answer that arrives after its screen was closed is held to the same rule, and it is erased with
 * the mood on every erase path.
 *
 * "No mood" (null) carries no time and is always applied: the server saying there is nothing must
 * win, or an erased mood could stay on screen. A read that could carry a stale null (started
 * before a save) is cancelled when a mood is picked and again before a save's answer is applied.
 */
export function newerMoodRow(applied: MoodCheckIn | null | undefined, incoming: MoodCheckIn | null): MoodCheckIn | null {
  if (!incoming || !applied || applied.daily_note_id !== incoming.daily_note_id) return incoming;
  return Date.parse(applied.checked_in_at) > Date.parse(incoming.checked_in_at) ? applied : incoming;
}

/** Reads the saved mood from the server; the result goes through the ordering rule. */
export async function readDailyMood(client: QueryClient, noteId: string, signal?: AbortSignal): Promise<MoodCheckIn | null> {
  const incoming = await getCurrentMood(noteId, signal);
  return newerMoodRow(client.getQueryData<MoodCheckIn | null>(dailyMoodKey(noteId)), incoming);
}

/**
 * Applies the answer to a save; it goes through the same ordering rule as a read. Returns whether
 * the answer was accepted: false means a newer row was already applied and nothing changed.
 */
export function applySavedMood(client: QueryClient, row: MoodCheckIn): boolean {
  const key = dailyMoodKey(row.daily_note_id);
  const accepted = newerMoodRow(client.getQueryData<MoodCheckIn | null>(key), row) === row;
  if (accepted) client.setQueryData<MoodCheckIn | null>(key, row);
  return accepted;
}

/**
 * "Hôm nay chỉ muốn đọc" (#700): the reader folded the small-action box of this note away.
 *
 * Kept only in memory (the query cache), under the same family as the action view, so Home and the
 * note page agree and every erase path that drops the action view drops it too. Never in storage,
 * never sent anywhere, and not a statement about a kept action: nothing is kept or stopped by it.
 * It is keyed by note, so the next day's note starts open again (US-04 AC12).
 */
/**
 * The two choices below live only in the query cache and have nothing to refetch, so they keep
 * their entry for the whole app session. React Query would otherwise drop an unused entry five
 * minutes after the last screen using it closes, and the choice would come back undone the same
 * day (#833 review). A data wipe still removes them (their key family is cleared with the rest).
 */
const SESSION_LIFETIME = Infinity;

export const dailyReadOnlyKey = (noteId: string | undefined) => [DAILY_ACTION_VIEW_KEY, "read-only", noteId] as const;

/**
 * Why the small-action box starts folded today (US-03 section 26), or null when it starts open:
 * "day" on a quiet day (Wednesday and Sunday, the server says so in `quiet_day`), "tired" when the
 * server has the feature on, the mood of the day is "Đuối" and a lighter action exists to open
 * (AC-QUIET-05). The reader can always open it with one
 * press. A reading without the `quiet_day` field means the feature is off: nothing changes.
 */
export type QuietKind = "day" | "tired";

export function quietKind(
  quietDay: boolean | null | undefined,
  shownMood: MoodValue | null | undefined,
  lighterOffered: boolean,
): QuietKind | null {
  if (quietDay === true) return "day";
  // "Đuối" folds only when there is a lighter action to open: the button promises it (AC-QUIET-05).
  // Without one the box stays open as it is today, so nothing promised is missing.
  if (quietDay === false && shownMood === LIGHTER_MOOD && lighterOffered) return "tired";
  return null;
}

/** The reader asked for the action on a day that starts folded. Memory only, same family as the fold. */
export const dailyQuietOpenKey = (noteId: string | undefined) => [DAILY_ACTION_VIEW_KEY, "quiet-open", noteId] as const;

export type ReadOnlyToday = {
  readOnly: boolean;
  toggle: () => void;
  /** Why the day starts folded, as asked for by the caller; null on an ordinary day. */
  quiet: QuietKind | null;
  /** True while the box is folded only because the day starts folded (not because the reader folded it). */
  quietFolded: boolean;
};

export function useReadOnlyToday(noteId: string | undefined, quiet: QuietKind | null = null): ReadOnlyToday {
  const client = useQueryClient();
  const key = dailyReadOnlyKey(noteId);
  const openKey = dailyQuietOpenKey(noteId);
  const { data: opened } = useQuery({
    queryKey: openKey,
    // Nothing to fetch; after a data wipe the day simply starts folded again.
    queryFn: () => client.getQueryData<boolean>(openKey) ?? false,
    initialData: false,
    staleTime: Infinity,
    gcTime: SESSION_LIFETIME,
    enabled: Boolean(noteId) && quiet !== null,
  });
  const { data } = useQuery({
    queryKey: key,
    // Nothing to fetch. A refetch (a blanket invalidate) keeps what the reader chose; after a data
    // wipe the entry is gone and the box simply starts open again.
    queryFn: () => client.getQueryData<boolean>(key) ?? false,
    initialData: false,
    staleTime: Infinity,
    gcTime: SESSION_LIFETIME,
    enabled: Boolean(noteId),
  });
  const folded = Boolean(noteId) && data === true;
  const quietFolded = Boolean(noteId) && quiet !== null && opened !== true && !folded;
  const readOnly = folded || quietFolded;
  return {
    readOnly,
    quiet,
    quietFolded,
    toggle: () => {
      if (!noteId) return;
      if (!readOnly) {
        client.setQueryData<boolean>(key, true);
        return;
      }
      client.setQueryData<boolean>(key, false);
      if (quiet !== null) client.setQueryData<boolean>(openKey, true);
    },
  };
}

/**
 * The waiting pick (#674): a mood the reader picked for this note whose save has not been answered
 * yet, or failed and waits to be sent again.
 *
 * What a screen shows is the waiting pick of the note if there is one, otherwise the saved mood.
 * The mood control and the suggested action read that one value, so they never disagree, and the
 * lighter action shows the moment "Đuối" is picked, also with no connection.
 *
 * It is kept only in memory (the query cache), in the action view's key family, so Home and the
 * note page agree and every erase path that drops the action view drops it too. It adds no field to
 * device storage and no request: the copy that survives a reload is the existing `pendingMood`
 * entry, and a screen puts it back from there (`restorePendingMoodPick`). It is never written into the saved-mood query, so `newerMoodRow` keeps comparing server
 * rows with server times only. It is emptied at its 24-hour deadline (`keepPickUntilDeadline`).
 *
 * Order between picks made on this device: the later pick (`savedAt`, the time it was first made)
 * wins. An older pick answering late, failing late or being sent again never takes the screen back.
 */
export type PendingMoodPick = { mood: MoodValue; savedAt: number; sessionEpoch: string | null; generation: number };

export const dailyPendingMoodKey = (noteId: string | undefined) => [DAILY_ACTION_VIEW_KEY, "pending-mood", noteId] as const;

/** A pick counts only for the session that made it and for as long as it may still be sent. */
function livePick(pick: PendingMoodPick | null | undefined, now = Date.now()): PendingMoodPick | null {
  if (!pick) return null;
  const age = now - pick.savedAt;
  return pick.sessionEpoch === currentSessionEpoch() && pick.generation === sessionGeneration()
    && age >= 0 && age < PENDING_MOOD_TTL_MS ? pick : null;
}

export function readPendingMoodPick(client: QueryClient, noteId: string): PendingMoodPick | null {
  return livePick(client.getQueryData<PendingMoodPick | null>(dailyPendingMoodKey(noteId)));
}

/**
 * The pick leaves memory at its deadline (US-04 AC14): 24 hours from the time it was first made,
 * the same deadline as the stored `pendingMood` entry. `livePick` only hides an old pick from a
 * reader; the entry itself would stay for the whole app session (`SESSION_LIFETIME`), with its
 * mood, time and session, on a device that keeps the app open (#1058 review).
 *
 * One timer per cache and note empties the entry at that deadline, whether or not a screen is
 * open; a screen that is open shows the saved mood again at that moment. A pick whose time is not
 * inside the 24 hours (already past, or stamped in the future) is not kept at all. The timer holds
 * only the note id.
 */
const pickDeadlines = new WeakMap<QueryClient, Map<string, ReturnType<typeof setTimeout>>>();

function keepPickUntilDeadline(client: QueryClient, noteId: string): void {
  const timers = pickDeadlines.get(client) ?? new Map<string, ReturnType<typeof setTimeout>>();
  pickDeadlines.set(client, timers);
  clearTimeout(timers.get(noteId));
  timers.delete(noteId);
  const key = dailyPendingMoodKey(noteId);
  const pick = client.getQueryData<PendingMoodPick | null>(key);
  if (!pick) return;
  const left = pick.savedAt + PENDING_MOOD_TTL_MS - Date.now();
  if (left > 0 && left <= PENDING_MOOD_TTL_MS) {
    // Checked again when it fires: a later pick, or a device clock that moved, gets its own wait.
    timers.set(noteId, setTimeout(() => keepPickUntilDeadline(client, noteId), left));
    return;
  }
  client.setQueryData<PendingMoodPick | null>(key, null);
}

/**
 * Puts a pick on screen for its note. "older": a later pick is already waiting, nothing changed.
 * "same": this very pick is already waiting (it is being sent again). "new": it is now the pick.
 */
export function showPendingMoodPick(client: QueryClient, noteId: string, mood: MoodValue, intent: MoodIntent): "new" | "same" | "older" {
  const current = readPendingMoodPick(client, noteId);
  if (current && current.savedAt > intent.savedAt) return "older";
  if (current && current.savedAt === intent.savedAt && current.mood === mood) return "same";
  const pick: PendingMoodPick = { mood, savedAt: intent.savedAt, sessionEpoch: intent.sessionEpoch, generation: intent.generation };
  client.setQueryData<PendingMoodPick | null>(dailyPendingMoodKey(noteId), pick);
  keepPickUntilDeadline(client, noteId);
  return "new";
}

/**
 * The server answered the save made at `intent`: that pick, and any older one, stops waiting. The
 * saved mood (whatever the ordering rule kept) is what shows next. A later pick keeps waiting.
 */
export function settlePendingMoodPick(client: QueryClient, noteId: string, intent: MoodIntent): void {
  const key = dailyPendingMoodKey(noteId);
  const current = client.getQueryData<PendingMoodPick | null>(key);
  if (current && current.savedAt <= intent.savedAt) {
    client.setQueryData<PendingMoodPick | null>(key, null);
    keepPickUntilDeadline(client, noteId); // Nothing waits any more: its timer stops.
  }
}

const MOOD_VALUES = { "Rực": true, "Chill": true, "Đuối": true, "Căng": true, "Lạc trôi": true } satisfies Record<MoodValue, true>;
const isMoodValue = (value: unknown): value is MoodValue => typeof value === "string" && Object.hasOwn(MOOD_VALUES, value);

/**
 * After a reload the memory is empty, but a pick that was not saved yet is still in the stored
 * `pendingMood` entry (US-04 AC07). This puts it back on screen for its note, under the entry's own
 * conditions: same session, same note, inside its 24 hours, not replaced by a later accepted pick.
 * It only reads that entry: nothing is written to storage, nothing is sent, and the entry stays for
 * Home to send again. The pick keeps the time it was first made, so the ordering between picks and
 * the 24-hour deadline are unchanged.
 */
export function restorePendingMoodPick(client: QueryClient, noteId: string): void {
  const waiting = peekPendingMood(noteId, isMoodValue);
  if (waiting) showPendingMoodPick(client, noteId, waiting.mood, waiting.intent);
}

/** The waiting pick of this note, or null. Home and the note page share it. */
export function usePendingMoodPick(noteId: string | undefined): PendingMoodPick | null {
  const client = useQueryClient();
  const key = dailyPendingMoodKey(noteId);
  // Every screen that shows the pick restores it, so the note page agrees with Home after a reload
  // even though only Home sends the pick again.
  useEffect(() => {
    if (noteId) restorePendingMoodPick(client, noteId);
  }, [client, noteId]);
  const { data } = useQuery({
    queryKey: key,
    // Nothing to fetch. A refetch (a blanket invalidate) keeps the pick; after a data wipe the
    // entry is gone and there is simply no waiting pick.
    queryFn: () => client.getQueryData<PendingMoodPick | null>(key) ?? null,
    initialData: null,
    staleTime: Infinity,
    gcTime: SESSION_LIFETIME,
    enabled: Boolean(noteId),
  });
  return noteId ? livePick(data) : null;
}

type DailyActionView = {
  /** Set only when the reader pressed the switch. */
  choice?: "original" | "lighter";
  /** True when the reader asked for the action that needs no contact with anyone (#703). */
  alone?: boolean;
};

const EMPTY: DailyActionView = {};

/** A newly picked mood starts from its default action again. */
export function resetDailyActionChoice(client: QueryClient, noteId: string): void {
  const view = client.getQueryData<DailyActionView>(dailyActionViewKey(noteId));
  if (view?.choice || view?.alone) {
    client.setQueryData<DailyActionView>(dailyActionViewKey(noteId), EMPTY);
  }
}

/** The day's action that needs no contact with anyone (#703). */
export type AloneAction = NonNullable<ReadingContent["alone_action"]>;

export type DailyActionChoice = {
  /** True when the saved mood's alternative (lighter, slow or clear) is the one on screen. */
  lighterShown: boolean;
  /** The saved mood's alternative offer, or null when the mood has none or the reading lacks it. */
  alternative: AlternativeAction | null;
  /** Label of the switch that shows the alternative again. */
  alternativeLabel: string;
  /** True when the reader can switch between the two actions. */
  canSwitch: boolean;
  switchAction: () => void;
  /**
   * The action that needs no contact with anyone, only when the action on screen (the card's own
   * or the mood's alternative) is one the server says asks to contact someone (#703). Else null.
   */
  aloneAction: AloneAction | null;
  /** True when the alone action is the one on screen. */
  aloneShown: boolean;
  switchAlone: () => void;
};

/** `shownMood` is the mood on screen for this note: the waiting pick if any, else the saved mood. */
export function useDailyActionView(
  noteId: string | undefined,
  reading: ReadingContent | null | undefined,
  shownMood: MoodValue | null | undefined,
): DailyActionChoice {
  const client = useQueryClient();
  const key = dailyActionViewKey(noteId);
  const { data } = useQuery({
    queryKey: key,
    // Nothing to fetch: after a data wipe the view simply starts empty again.
    queryFn: () => EMPTY,
    initialData: EMPTY,
    staleTime: Infinity,
    gcTime: SESSION_LIFETIME,
    enabled: Boolean(noteId),
  });
  const view = data ?? EMPTY;
  const mapping = shownMood ? MOOD_ALTERNATIVES[shownMood] : undefined;
  const alternative = (mapping && reading?.[mapping.field]) || null;
  const canSwitch = Boolean(noteId && alternative);
  const lighterShown = canSwitch && view.choice !== "original";
  const onScreen = lighterShown && alternative ? alternative.weight : "card";
  const offered = noteId ? reading?.alone_action : null;
  const aloneAction = offered && offered.replaces.includes(onScreen) ? offered : null;
  const aloneShown = Boolean(aloneAction) && view.alone === true;
  return {
    aloneAction,
    aloneShown,
    switchAlone: () => {
      if (!aloneAction) return;
      client.setQueryData<DailyActionView>(key, { ...view, alone: !aloneShown });
    },
    lighterShown,
    alternative: canSwitch ? alternative : null,
    alternativeLabel: mapping?.label ?? MOOD_ALTERNATIVES["Đuối"]!.label,
    canSwitch,
    switchAction: () => {
      if (!canSwitch) return;
      // A switch between the card's action and the mood's one starts without the alone action.
      client.setQueryData<DailyActionView>(key, { choice: lighterShown ? "original" : "lighter" });
    },
  };
}
