import {
  clearActiveDailyReading,
  OWNER_SESSION_EPOCH_KEY,
  SESSION_EPOCH_KEY,
} from "../api/client";
import { setPendingChartQuarantine } from "./chartQuarantineGate";
import { clearMatchingIntroExposure } from "./matchingIntroExposure";
import { clearLaLineMemory } from "./laLineMemory";
import { clearSituationMemory } from "./situationMemory";
import { clearCachedDailyNote } from "./noteCache";
import { clearLocalSavedNotes } from "./savedNoteCache";
import { PENDING_MOOD_ACK_KEY, PENDING_MOOD_KEY } from "./pendingMood";
import { clearSavedNoteMutationQueue, fenceSavedNoteCallbacks } from "./savedNoteMutationQueue";
import { clearPins } from "../../features/ganh-hom-nay/pin";
import { removeOrphanedNativeExport } from "../../features/profile/downloadMyData";
import { RADAR_PENDING_REQUEST_KEY } from "../../features/radar/radarOptions";
import { invalidateSessionRequests, SESSION_RESTART_REQUIRED_KEY } from "../session/sessionIdentity";

export const PERSONAL_DATA_CLEARED_EVENT = "la-lanh-personal-data-cleared";

const PERSONAL_LOCAL_KEYS = [
  PENDING_MOOD_KEY,
  PENDING_MOOD_ACK_KEY,
  "la-lanh-daily-ritual-v1",
  "la-lanh-night-nudge-dismissed-v1",
  "la-lanh-companion-growth-v1",
  "la-lanh-birth-supplement-snooze-until",
  "la-lanh-native-csrf-v1",
] as const;

const PERSONAL_LOCAL_KEY_PREFIXES = [
  "la-lanh-aura-transition-ack-v1:",
] as const;

// CacheStorage currently contains only public app-shell resources. Add an
// exact cache name here if a future feature persists personal responses.
const PERSONAL_CACHE_NAMES: readonly string[] = [];

/**
 * `keepSituationScope`: only for a cold start of a tab (no epoch remembered in this tab yet) whose
 * server-confirmed session epoch is that value; the "Mình đang…" record of exactly that session is
 * kept. Every real session change, sign-out and history clear leaves it unset.
 */
export async function clearPersonalDataOnDevice(options: { keepSituationScope?: string } = {}): Promise<void> {
  invalidateSessionRequests();
  const failures: unknown[] = [];
  const attempt = (operation: () => void) => {
    try {
      operation();
    } catch (error) {
      failures.push(error);
    }
  };

  attempt(clearActiveDailyReading);
  attempt(clearCachedDailyNote);
  attempt(clearLocalSavedNotes);
  attempt(fenceSavedNoteCallbacks);
  attempt(clearSavedNoteMutationQueue);
  attempt(() => {
    if (!clearMatchingIntroExposure()) {
      throw new Error("Matching intro storage could not be cleared");
    }
  });
  for (const key of PERSONAL_LOCAL_KEYS) {
    attempt(() => localStorage.removeItem(key));
  }
  attempt(() => {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key && PERSONAL_LOCAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        localStorage.removeItem(key);
      }
    }
  });
  attempt(() => sessionStorage.removeItem("la-lanh-guest-create-key"));
  attempt(() => sessionStorage.removeItem(SESSION_EPOCH_KEY));
  attempt(() => sessionStorage.removeItem(OWNER_SESSION_EPOCH_KEY));
  attempt(() => sessionStorage.removeItem("la-lanh-owner-session-until-v1"));
  attempt(() => sessionStorage.removeItem(SESSION_RESTART_REQUIRED_KEY));
  attempt(() => setPendingChartQuarantine(null));
  attempt(() => sessionStorage.removeItem("la-lanh-radar-pending"));
  attempt(() => sessionStorage.removeItem(RADAR_PENDING_REQUEST_KEY));
  attempt(() => sessionStorage.removeItem("la-lanh-radar-owner-start"));
  attempt(() => sessionStorage.removeItem("la-lanh-tarot-start"));
  attempt(() => sessionStorage.removeItem("la-lanh-tarot-guest-key"));

  // Which line Lá said last per Daily issue (W1): goes with delete profile, sign-out and any
  // session change, through the one erase that also fences writers in other tabs (Codex P1, #734).
  try {
    if (!(await clearLaLineMemory())) failures.push(new Error("Lá's line memory could not be cleared"));
  } catch (error) {
    failures.push(error);
  }

  // The "Mình đang…" choice (#707) goes the same way, even when the chip is off.
  try {
    if (!(await clearSituationMemory({ keepScope: options.keepSituationScope }))) failures.push(new Error("The chosen situation could not be cleared"));
  } catch (error) {
    failures.push(error);
  }

  // Pinned backpack items (US-29 AC-P08): erased here, so they go with delete profile, sign-out and
  // any session change even when the backpack was never opened. A refusal is reported like the rest.
  try {
    if (!(await clearPins())) failures.push(new Error("The pinned backpack items could not be cleared"));
  } catch (error) {
    failures.push(error);
  }

  try {
    await removeOrphanedNativeExport();
  } catch (error) {
    failures.push(error);
  }

  if ("caches" in window) {
    const results = await Promise.allSettled(
      PERSONAL_CACHE_NAMES.map((name) => window.caches.delete(name)),
    );
    for (const result of results) {
      if (result.status === "rejected") failures.push(result.reason);
    }
  }

  window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
  if (failures.length > 0) {
    const first = failures[0];
    throw first instanceof Error ? first : new Error("Some personal data could not be cleared");
  }
}
