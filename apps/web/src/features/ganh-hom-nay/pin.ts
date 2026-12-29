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

// Erasure beats every pin operation that began before it (AC-P08, Codex P1 on #1543).
// - `eraseGeneration` goes up the moment an erase is asked for (and when the storage is swapped).
//   An operation remembers the number it began under and stops, writing nothing, if it moved.
// - Reads and writes of one store run one after another in `lane`, the erase included, so a save
//   that is already running finishes first and the erase then empties the store; a late save can
//   never land after the erase. (A store that never answers holds the lane; that is the store's
//   fault to fix, not a reason to let a write jump the erase.)
let eraseGeneration = 0;
let lane: Promise<unknown> = Promise.resolve();

function inLane<T>(work: () => Promise<T>): Promise<T> {
  const run = lane.then(work, work);
  lane = run.catch(() => undefined);
  return run;
}

/** Goes up whenever pins are erased: a screen compares it before showing a late answer. */
export function pinsEraseGeneration(): number {
  return eraseGeneration;
}

/** The socket. Only the owner's storage choice may call this with a backend (AC-P09). */
export function setPinBackend(next: PinBackend | null): void {
  eraseGeneration += 1;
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

/** The pinned item codes, or `null` when the store could not be read (not the same as no pins). */
async function loadPins(): Promise<ItemCode[] | null> {
  if (!backend) return null;
  try {
    return clean(await backend.load());
  } catch {
    return null;
  }
}

/**
 * The pinned item codes. `[]` means the store was read and holds none, or pins are not available
 * (nothing is read). `null` means the store could not be read: nobody may take that as "no pins"
 * (AC-B19, AC-P05), so a caller shows no claim either way.
 */
export async function readPins(): Promise<ItemCode[] | null> {
  if (!pinsAvailable()) return [];
  return loadPins();
}

export type PinResult = { ok: true; pins: ItemCode[] } | { ok: false; reason: "unavailable" | "full" | "invalid" | "failed" | "erased" };

/**
 * Pin one item. A duplicate is a no-op; a third item is refused (AC-P02). `erased`: the pins were
 * erased after this began, so nothing was written. A store that cannot be read is `failed`: it is
 * never treated as empty, so it is never overwritten.
 */
export function addPin(code: string): Promise<PinResult> {
  if (!pinsAvailable() || !backend) return Promise.resolve({ ok: false, reason: "unavailable" });
  if (!isItemCode(code) || !canPin(code)) return Promise.resolve({ ok: false, reason: "invalid" });
  const began = eraseGeneration;
  return inLane(async (): Promise<PinResult> => {
    if (began !== eraseGeneration) return { ok: false, reason: "erased" };
    if (!pinsAvailable() || !backend) return { ok: false, reason: "unavailable" };
    const current = await loadPins();
    if (began !== eraseGeneration) return { ok: false, reason: "erased" };
    if (current === null) return { ok: false, reason: "failed" };
    if (current.includes(code)) return { ok: true, pins: current };
    if (current.length >= MAX_PINS) return { ok: false, reason: "full" };
    const next = [...current, code];
    try {
      await backend.save(next);
    } catch {
      return { ok: false, reason: "failed" };
    }
    return { ok: true, pins: next };
  });
}

/**
 * Unpin one item. Removes it at once (AC-P03). If the store cannot be changed (or read) the result
 * is `failed` and the caller keeps showing the item with the erase-failed sentence.
 */
export function removePin(code: ItemCode): Promise<PinResult> {
  if (!pinsAvailable() || !backend) return Promise.resolve({ ok: false, reason: "unavailable" });
  const began = eraseGeneration;
  return inLane(async (): Promise<PinResult> => {
    if (began !== eraseGeneration) return { ok: false, reason: "erased" };
    if (!pinsAvailable() || !backend) return { ok: false, reason: "unavailable" };
    const current = await loadPins();
    if (began !== eraseGeneration) return { ok: false, reason: "erased" };
    if (current === null) return { ok: false, reason: "failed" };
    const rest = current.filter((c) => c !== code);
    try {
      if (rest.length === 0) await backend.clear();
      else await backend.save(rest);
    } catch {
      return { ok: false, reason: "failed" };
    }
    return { ok: true, pins: rest };
  });
}

/**
 * Clear every pin: the shared erase path (AC-P08), called by `clearPersonalDataOnDevice` and by the
 * history clear. Safe to call when nothing is available. Operations that began earlier stop without
 * writing; one already writing finishes first, then this empties the store. `false` = refused.
 */
export function clearPins(): Promise<boolean> {
  eraseGeneration += 1;
  return inLane(async () => {
    if (!backend) return true;
    try {
      await backend.clear();
      return true;
    } catch {
      return false;
    }
  });
}
