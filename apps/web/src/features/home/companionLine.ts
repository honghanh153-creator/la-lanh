import type { MoodValue } from "../../shared/api/client";
import { laGreeting, laMoodReaction, laNoteLine } from "../../shared/ui/la/laVoice";
import type { AppVibe } from "../../shared/vibe/vibe";
import { MOOD_KEEPS_DAY_LINE } from "./moodReplyFlag";

export type HomeCompanionState = "idle" | "loading" | "error";

/** Home loading copy, unchanged from the earlier Home waiting state. */
export const HOME_LOADING_LINE = "Lá đang mở note hôm nay…";
/** Shown beside a note that has not arrived (HomeError artboard). */
export const HOME_ERROR_LINE = "Trong lúc chờ, bạn vẫn rút Tarot được.";

const STRAIN_WORDS: ReadonlySet<string> = new Set(["mệt", "đuối", "bực", "kiệt", "cạn"]);
const CALM_MOODS: readonly MoodValue[] = ["Rực", "Chill"];

/** Whether a card line may stand next to this mood: no word of strain beside "Rực" or "Chill". */
function fitsMood(line: string, mood: MoodValue): boolean {
  const words = line.normalize("NFC").toLocaleLowerCase("vi").split(/[^\p{L}]+/u);
  return !(CALM_MOODS.includes(mood) && words.some((word) => STRAIN_WORDS.has(word)));
}

/**
 * The one short line Lá says in the Home bubble when no ritual notice needs
 * the slot. With today's card it is the card's own line (`sections.companion`,
 * already voiced by the API and written by Luna for generated cards; content
 * matrix in readings/companion.py). Without a card (legacy note) Lá greets by
 * time of day.
 *
 * Once the reader picks a mood, Lá answers that mood instead: a card line such
 * as "Thu hẹp lựa chọn khi đang mệt." must never sit next to a "Chill" or
 * "Rực" choice (Wave 1, #479 P2).
 *
 * There is one answer per mood, so a reader who checks in daily reads it again within days. With
 * `keepDayLine` the card's own line stays, and a line that names another state than the one picked
 * is left out: Lá then says nothing (`null`) rather than the same answer again.
 */
export function homeCompanionLine({
  state = "idle",
  vibe = "direct",
  now = new Date(),
  companion,
  mood = null,
  keepDayLine = MOOD_KEEPS_DAY_LINE,
}: {
  state?: HomeCompanionState;
  vibe?: AppVibe;
  now?: Date;
  companion?: string | null;
  mood?: MoodValue | null;
  keepDayLine?: boolean;
} = {}): { text: string | null } {
  if (state === "loading") return { text: HOME_LOADING_LINE };
  if (state === "error") return { text: HOME_ERROR_LINE };
  if (mood && !(keepDayLine && companion?.trim())) return { text: laMoodReaction(mood, vibe) };
  if (mood && companion && !fitsMood(companion, mood)) return { text: null };
  if (companion?.trim()) return { text: laNoteLine(companion, vibe) };
  return { text: laGreeting(now, vibe).line };
}
