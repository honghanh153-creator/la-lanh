import { useEffect, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../../shared/storage/clearPersonalData";
import {
  readSituation,
  SITUATION_MEMORY_CLEARS_KEY,
  SITUATION_MEMORY_KEY,
  subscribeSituation,
} from "../../../shared/storage/situationMemory";
import type { Situation } from "./situations";

/**
 * The "Mình đang…" choice this device remembers (#707), for a page that has no chip of its own
 * (the full note, US-21 AC15). Read-only: it reads `situationMemory` and writes nothing, sends
 * nothing. `null` with the chip off, with no choice, or after "Bỏ chọn", clearing history, deleting
 * the profile, signing out or a session change (it follows the same signals the chip follows).
 */
export function useRememberedSituation(): Situation | null {
  const [situation, setSituation] = useState<Situation | null>(() => readSituation());

  useEffect(() => {
    const cleared = () => setSituation(null);
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SITUATION_MEMORY_KEY && event.key !== SITUATION_MEMORY_CLEARS_KEY) return;
      setSituation(readSituation());
    };
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
    window.addEventListener("storage", sync);
    // This tab's own choice, write, "Bỏ chọn" or erase fires no `storage` event and may finish after
    // this page opened (US-21 AC15): read again when it does, and once now for one that just did.
    const follow = () => setSituation(readSituation());
    const unsubscribe = subscribeSituation(follow);
    follow();
    return () => {
      unsubscribe();
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return situation;
}
