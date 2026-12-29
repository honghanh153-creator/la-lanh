import { useCallback, useEffect, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { addPin, pinsAvailable, pinsEraseGeneration, readPins, removePin, type PinResult } from "./pin";
import type { ItemCode } from "./items";

export type PinsState = {
  /** False while pins are off or no storage is chosen: show no pin control at all (AC-P01). */
  available: boolean;
  pins: ItemCode[];
  pin: (code: ItemCode) => Promise<PinResult>;
  unpin: (code: ItemCode) => Promise<PinResult>;
};

/**
 * Reads the pinned codes once and keeps them in step. Unavailable means nothing is read or written.
 *
 * Erasing the pins is not this hook's job: `clearPersonalDataOnDevice` and the history clear erase
 * them (AC-P08), whether or not a screen is mounted, and report a refusal. When the device says
 * personal data was cleared this hook only reads the store again, so the screen shows what is
 * really there (a refused erase keeps the pins on screen). An answer that was on its way when the
 * pins were erased is dropped, so it can never paint pins the person just erased.
 * Che nhanh does not touch pins (AC-P03), so this hook does not listen to it.
 */
export function usePins(): PinsState {
  const available = pinsAvailable();
  const [pins, setPins] = useState<ItemCode[]>([]);

  useEffect(() => {
    if (!available) return;
    let alive = true;
    const refresh = () => {
      const asked = pinsEraseGeneration();
      void readPins().then((found) => {
        if (alive && asked === pinsEraseGeneration()) setPins(found);
      });
    };
    refresh();
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, refresh);
    return () => {
      alive = false;
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, refresh);
    };
  }, [available]);

  const pin = useCallback(async (code: ItemCode) => {
    const asked = pinsEraseGeneration();
    const result = await addPin(code);
    if (result.ok && asked === pinsEraseGeneration()) setPins(result.pins);
    return result;
  }, []);
  const unpin = useCallback(async (code: ItemCode) => {
    const asked = pinsEraseGeneration();
    const result = await removePin(code);
    if (result.ok && asked === pinsEraseGeneration()) setPins(result.pins);
    return result;
  }, []);

  return { available, pins, pin, unpin };
}
