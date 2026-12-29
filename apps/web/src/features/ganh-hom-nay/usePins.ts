import { useCallback, useEffect, useRef, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { addPin, pinsAvailable, pinsEraseGeneration, readPins, removePin, type PinResult } from "./pin";
import type { ItemCode } from "./items";

export type PinsState = {
  /** False while pins are off or no storage is chosen: show no pin control at all (AC-P01). */
  available: boolean;
  /** The pins last read or written successfully. Kept when reading again fails. */
  pins: ItemCode[];
  /**
   * `loading`: no read has finished. `error`: the last read failed, so `pins` may be out of date and
   * nothing may be said about what is kept. `ready`: `pins` is what the store held at the last read
   * or write; only then does "nothing is kept" (AC-B19, AC-P05) rest on something.
   */
  status: "loading" | "ready" | "error";
  pin: (code: ItemCode) => Promise<PinResult>;
  unpin: (code: ItemCode) => Promise<PinResult>;
  /**
   * Drop any read that is still on its way and read again. A page calls this when it resets (AC-B27),
   * so a snapshot taken before the reset is never taken as the pins of the page after it.
   */
  fence: () => void;
};

/**
 * Reads the pinned codes once and keeps them in step. Unavailable means nothing is read or written.
 *
 * Erasing the pins is not this hook's job: `clearPersonalDataOnDevice` and the history clear erase
 * them (AC-P08), whether or not a screen is mounted, and report a refusal. When the device says
 * personal data was cleared this hook only reads the store again, so the screen shows what is
 * really there (a refused erase keeps the pins on screen).
 *
 * A read is a snapshot, and it can arrive late. It is shown only if nothing happened since it began:
 * no erase (`pinsEraseGeneration`), no pin or unpin that succeeded, no `fence()` from a page reset.
 * Otherwise it is dropped, so a late read can never hide a pin that was just saved, bring back one
 * that was just removed, or paint pins the person just erased.
 * Che nhanh does not touch pins (AC-P03), so this hook does not listen to it.
 */
export function usePins(): PinsState {
  const available = pinsAvailable();
  const [pins, setPins] = useState<ItemCode[]>([]);
  const [status, setStatus] = useState<PinsState["status"]>("loading");
  // Moves on every successful write and every fence: a read that began under another value is stale.
  const moved = useRef(0);
  const alive = useRef(false);

  const read = useCallback(() => {
    if (!pinsAvailable()) return;
    const erased = pinsEraseGeneration();
    const seen = moved.current;
    void readPins().then((found) => {
      if (!alive.current || erased !== pinsEraseGeneration() || seen !== moved.current) return;
      // A failed read says nothing about what is stored: keep what was known, and say so.
      if (found === null) {
        setStatus("error");
        return;
      }
      setPins(found);
      setStatus("ready");
    });
  }, []);

  useEffect(() => {
    if (!available) return;
    alive.current = true;
    read();
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, read);
    return () => {
      alive.current = false;
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, read);
    };
  }, [available, read]);

  const settle = useCallback((erased: number, result: PinResult) => {
    if (erased !== pinsEraseGeneration()) return;
    if (result.ok) {
      moved.current += 1;
      setPins(result.pins);
      setStatus("ready");
    } else if (result.reason === "failed") {
      // The store could not be read or written: read it again so the screen finds out what it holds.
      read();
    }
  }, [read]);
  const pin = useCallback(async (code: ItemCode) => {
    const erased = pinsEraseGeneration();
    const result = await addPin(code);
    settle(erased, result);
    return result;
  }, [settle]);
  const unpin = useCallback(async (code: ItemCode) => {
    const erased = pinsEraseGeneration();
    const result = await removePin(code);
    settle(erased, result);
    return result;
  }, [settle]);
  const fence = useCallback(() => {
    moved.current += 1;
    read();
  }, [read]);

  return { available, pins, status, pin, unpin, fence };
}
