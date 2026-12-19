import { useCallback, useEffect, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { addPin, clearPins, pinsAvailable, readPins, removePin, type PinResult } from "./pin";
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
 * When personal data is cleared on the device the pins go too (AC-P08). Che nhanh does not touch
 * pins (AC-P03), so this hook does not listen to it.
 */
export function usePins(): PinsState {
  const available = pinsAvailable();
  const [pins, setPins] = useState<ItemCode[]>([]);

  useEffect(() => {
    if (!available) return;
    let alive = true;
    void readPins().then((found) => {
      if (alive) setPins(found);
    });
    const onCleared = () => {
      void clearPins().then(() => {
        if (alive) setPins([]);
      });
    };
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, onCleared);
    return () => {
      alive = false;
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, onCleared);
    };
  }, [available]);

  const pin = useCallback(async (code: ItemCode) => {
    const result = await addPin(code);
    if (result.ok) setPins(result.pins);
    return result;
  }, []);
  const unpin = useCallback(async (code: ItemCode) => {
    const result = await removePin(code);
    if (result.ok) setPins(result.pins);
    return result;
  }, []);

  return { available, pins, pin, unpin };
}
