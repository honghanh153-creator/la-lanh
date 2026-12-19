import { GHIM_BA_LO_ON } from "./flag";
import { isItemCode, isSensitive, type ItemCode } from "./items";

/**
 * US-29 part 2, "Ghim chuyện đang lo" (AC-P01 to AC-P09). Off, and with no storage chosen.
 *
 * `pinStore` is the one door to wherever pins live. It has two sockets for the owner's choice
 * (AC-P09): "on this device" or "on the server". Neither is set, so with nothing chosen it reads
 * nothing, writes nothing and calls nothing. A socket is plugged in by a later PR after the owner has
 * chosen and approved the consent sentence (R2 kind 4); this file never picks one itself.
 *
 * What is stored is the item code only (AC-P05): no weight, no "want", no mood, no Tarot, no text.
 */
export const MAX_PINS = 2;

export type PinBackend = {
  load: () => Promise<readonly string[]>;
  save: (codes: readonly ItemCode[]) => Promise<void>;
  clear: () => Promise<void>;
};

let backend: PinBackend | null = null;

/** The socket. Only the owner's storage choice may call this with a backend (AC-P09). */
export function setPinBackend(next: PinBackend | null): void {
  backend = next;
}

/** True only when the second lock is on AND a storage was chosen (AC-P01). */
export function pinsAvailable(): boolean {
  return GHIM_BA_LO_ON && backend !== null;
}

/** Items that may be pinned: a real item that is not a tender one, and not "unnamed" (nothing to pin). */
export function canPin(code: ItemCode): boolean {
  return code !== "unnamed" && !isSensitive(code);
}

const clean = (raw: readonly string[]): ItemCode[] => {
  const out: ItemCode[] = [];
  for (const value of raw) {
    if (isItemCode(value) && canPin(value) && !out.includes(value)) out.push(value);
  }
  return out.slice(0, MAX_PINS);
};

/** The pinned item codes. Empty (and no read) when pins are not available. */
export async function readPins(): Promise<ItemCode[]> {
  if (!pinsAvailable() || !backend) return [];
  try {
    return clean(await backend.load());
  } catch {
    return [];
  }
}

export type PinResult = { ok: true; pins: ItemCode[] } | { ok: false; reason: "unavailable" | "full" | "invalid" | "failed" };

/** Pin one item. A duplicate is a no-op; a third item is refused (AC-P02). */
export async function addPin(code: string): Promise<PinResult> {
  if (!pinsAvailable() || !backend) return { ok: false, reason: "unavailable" };
  if (!isItemCode(code) || !canPin(code)) return { ok: false, reason: "invalid" };
  const current = await readPins();
  if (current.includes(code)) return { ok: true, pins: current };
  if (current.length >= MAX_PINS) return { ok: false, reason: "full" };
  const next = [...current, code];
  try {
    await backend.save(next);
  } catch {
    return { ok: false, reason: "failed" };
  }
  return { ok: true, pins: next };
}

/**
 * Unpin one item. Removes it at once (AC-P03). If the store cannot be changed the result is `failed`
 * and the caller keeps showing the item with the erase-failed sentence.
 */
export async function removePin(code: ItemCode): Promise<PinResult> {
  if (!pinsAvailable() || !backend) return { ok: false, reason: "unavailable" };
  const rest = (await readPins()).filter((c) => c !== code);
  try {
    if (rest.length === 0) await backend.clear();
    else await backend.save(rest);
  } catch {
    return { ok: false, reason: "failed" };
  }
  return { ok: true, pins: rest };
}

/** Clear every pin: the shared erase path (AC-P08). Safe to call when nothing is available. */
export async function clearPins(): Promise<boolean> {
  if (!backend) return true;
  try {
    await backend.clear();
    return true;
  } catch {
    return false;
  }
}
