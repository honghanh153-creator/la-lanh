// The "Mình đang…" choice (#706), kept on this device between opens (owner decision "ab2",
// 18.11.2026, https://github.com/honghanh153-creator/la-lanh/issues/707#issuecomment-6967133587).
// Plan: https://github.com/honghanh153-creator/la-lanh/issues/707#issuecomment-7722809416
//
// - Device only. Nothing here sends, logs, reports or puts the value in a URL or an image. The
//   one stored value is the closed id of the choice (`job_search`, …), never a label, time or id.
// - Off with the chip: while `SITUATION_CHIP_ON` is false nothing is read or written here, no
//   matter who calls. Clearing always works, so a flag turned back off leaves nothing behind.
// - The record is scoped to the session that wrote it (like la-line memory): another person
//   signing in on a shared device never sees it; a record of another session is ignored.
// - Anything that is not exactly `{ v: 1, scope, situation }` with a known situation is ignored
//   and removed.
// - A write belongs to the owner captured when that choice was made (one capture per explicit
//   choice, never once per mounted chip). It is dropped when the session changed or the memory was
//   cleared after it began (history clear, delete profile, sign-out), checked
//   under a Web Lock shared by all tabs, right before writing. Every erase advances a counter
//   (a count only) under the same lock, so a tab opened before the erase cannot write it back.
// - The choice a person just made is also held in this tab's memory (`chosen`), set the moment
//   they choose and before any write: the write is asynchronous (Web Lock) and storage may refuse
//   it, but the screens that read the choice (the chip, the full note) must agree with what the
//   person just saw. It is never stored or sent; it is dropped on "Bỏ chọn", on every erase, when
//   the session changes, and when another tab writes or erases the record.
// - Writes, "Bỏ chọn" and erases finish later, possibly after the screen that started them is
//   gone (the reader opened the full note, or went back Home). `storage` events never reach the
//   tab that wrote, so every operation tells this tab's readers when it finishes
//   (`subscribeSituation`); each reader then reads `readSituation()` again.
import { SITUATION_CHIP_ON } from "../../features/home/situation/flag";
import { SITUATIONS, type Situation } from "../../features/home/situation/situations";
import { currentSessionEpoch, sessionGeneration } from "../session/sessionIdentity";

export const SITUATION_MEMORY_KEY = "la-lanh-situation-chip-v1";
export const SITUATION_MEMORY_CLEARS_KEY = "la-lanh-situation-chip-clears-v1";
const LOCK = "la-lanh-situation-chip-v1";

/** Who may write, captured when the choice is made. */
export type SituationWriteOwner = { sessionEpoch: string; generation: number; clears: number };

const isSituation = (value: unknown): value is Situation =>
  typeof value === "string" && SITUATIONS.some((option) => option.value === value);

// Blocked storage (private mode, policy) must never break the screen: no epoch means no memory.
function epoch(): string | null {
  try {
    return currentSessionEpoch();
  } catch {
    return null;
  }
}

function clearCount(): number {
  try {
    const count = Number(localStorage.getItem(SITUATION_MEMORY_CLEARS_KEY) ?? "0");
    return Number.isSafeInteger(count) && count >= 0 ? count : 0;
  } catch {
    return 0;
  }
}

function withLock<T>(work: () => T): Promise<T> {
  if (typeof navigator !== "undefined" && typeof navigator.locks?.request === "function") {
    return navigator.locks.request(LOCK, () => work());
  }
  return Promise.resolve(work());
}

// Scope of a well-formed stored record, or `null` (none, malformed, blocked).
function recordScope(): string | null {
  try {
    const raw = localStorage.getItem(SITUATION_MEMORY_KEY);
    if (raw === null) return null;
    const record = JSON.parse(raw) as Record<string, unknown> | null;
    return record && typeof record === "object" && !Array.isArray(record)
      && Object.keys(record).sort().join(",") === "scope,situation,v"
      && record.v === 1 && typeof record.scope === "string" && isSituation(record.situation)
      ? record.scope
      : null;
  } catch {
    return null;
  }
}

// The choice made in this tab, with who made it (US-21 AC15). `sessionEpoch` is `null` when
// session storage is blocked: then the choice lives only as long as this page does.
type ChosenHere = {
  sessionEpoch: string | null;
  generation: number;
  clears: number;
  situation: Situation;
};
let chosen: ChosenHere | null = null;

const chosenHereStillHolds = (here: ChosenHere) =>
  sessionGeneration() === here.generation && epoch() === here.sessionEpoch && clearCount() === here.clears;

// The screens of this tab that show the choice (the chip, the full note).
const listeners = new Set<() => void>();

/** `listener` runs after every choice, write, "Bỏ chọn" and erase of this tab finishes; read again then. */
export function subscribeSituation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// A reader that throws must not break the operation that finished (they never throw or reject).
const publish = () => {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // The other readers still hear it.
    }
  }
};

// Another tab chose, forgot or erased: follow the device again, not this tab's older choice.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === SITUATION_MEMORY_KEY || event.key === SITUATION_MEMORY_CLEARS_KEY) {
      chosen = null;
    }
  });
}

/** The remembered choice for this session, or `null` (flag off, none, foreign, malformed, blocked). */
export function readSituation(): Situation | null {
  if (!SITUATION_CHIP_ON) return null;
  if (chosen) {
    if (chosenHereStillHolds(chosen)) return chosen.situation;
    chosen = null;
  }
  const scope = epoch();
  if (!scope) return null;
  try {
    const raw = localStorage.getItem(SITUATION_MEMORY_KEY);
    if (raw === null) return null;
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    const record = parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
    const wellFormed = record !== null
      && Object.keys(record).sort().join(",") === "scope,situation,v"
      && record.v === 1
      && typeof record.scope === "string"
      && isSituation(record.situation);
    if (!wellFormed) {
      localStorage.removeItem(SITUATION_MEMORY_KEY);
      return null;
    }
    return record.scope === scope ? record.situation as Situation : null;
  } catch {
    return null;
  }
}

/** Capture the writer for one explicit choice, at the moment it is made; `null` without a session or with the chip off. */
export function beginSituationWrite(): SituationWriteOwner | null {
  if (!SITUATION_CHIP_ON) return null;
  const sessionEpoch = epoch();
  return sessionEpoch ? { sessionEpoch, generation: sessionGeneration(), clears: clearCount() } : null;
}

const stillOwned = (owner: SituationWriteOwner) =>
  sessionGeneration() === owner.generation
  && epoch() === owner.sessionEpoch
  && clearCount() === owner.clears;

/**
 * Remember `situation` for the owner's session. Resolves `true` when stored; `false` when the chip
 * is off, the value is unknown, the caller no longer owns the session, the memory was cleared
 * since the owner was captured, or storage refused. It never throws.
 */
export function rememberSituation(owner: SituationWriteOwner | null, situation: Situation): Promise<boolean> {
  if (!SITUATION_CHIP_ON || !owner || !isSituation(situation)) return Promise.resolve(false);
  return withLock(() => {
    if (!stillOwned(owner)) return false;
    try {
      localStorage.setItem(
        SITUATION_MEMORY_KEY,
        JSON.stringify({ v: 1, scope: owner.sessionEpoch, situation }),
      );
      return true;
    } catch {
      return false;
    }
  }).catch(() => false).finally(publish);
}

/**
 * One explicit choice: hold it in this tab right now, then try to remember it on the device.
 * `readSituation()` returns it from the moment this is called, whether the write is slow, refused
 * or done, so the full note opened a moment after the tap shows what the chip shows. The returned
 * promise is the write only (`true` when stored). With the chip off nothing is held or written.
 */
export function chooseSituation(situation: Situation): Promise<boolean> {
  if (!SITUATION_CHIP_ON || !isSituation(situation)) return Promise.resolve(false);
  chosen = { sessionEpoch: epoch(), generation: sessionGeneration(), clears: clearCount(), situation };
  publish();
  return rememberSituation(beginSituationWrite(), situation);
}

/**
 * "Bỏ chọn": forget the choice on this device now. Does not move the erase counter, so the chip
 * that is still open can remember a new choice afterwards. Resolves `false` when storage refused;
 * the choice held in this tab is let go only when the device really forgot it.
 */
export function forgetSituation(): Promise<boolean> {
  const held = chosen;
  return withLock(() => {
    try {
      localStorage.removeItem(SITUATION_MEMORY_KEY);
      // Only the choice that was held when "Bỏ chọn" was pressed; one made since stays.
      if (chosen === held) chosen = null;
      return true;
    } catch {
      return false;
    }
  }).catch(() => false).finally(publish);
}

/**
 * Che nhanh (US-28): let go of the choice held in this tab's memory only. The record on the device
 * is saved data that Che nhanh never writes to or deletes (AC-CN06, AC-CN12), so a choice that was
 * remembered there shows again when the screen is opened later.
 */
export function letGoOfHeldSituation(): void {
  chosen = null;
  publish();
}

/**
 * Forget the choice and fence writes that began before, in every tab ("xoá lịch sử",
 * delete profile, sign-out, session change). Works with the chip off too. The fence and the
 * removal are tried independently, so a refused fence never leaves the record behind. Resolves
 * `false` when either was refused: the caller must not report the erase as done.
 * `keepScope` is only for a tab that has just opened and learned from the server that its session
 * is the one that wrote the record: that record is kept (a different session erases it).
 */
export function clearSituationMemory(options: { keepScope?: string } = {}): Promise<boolean> {
  chosen = null;
  publish();
  return withLock(() => {
    // Cold start of a tab (no epoch in sessionStorage yet) that the server confirms is the same
    // session: the record written under exactly that session stays. Anything else is erased.
    if (options.keepScope && recordScope() === options.keepScope) return true;
    let fenced = true;
    let removed = true;
    try {
      localStorage.setItem(SITUATION_MEMORY_CLEARS_KEY, String(clearCount() + 1));
    } catch {
      fenced = false;
    }
    try {
      localStorage.removeItem(SITUATION_MEMORY_KEY);
    } catch {
      removed = false;
    }
    return fenced && removed;
  }).catch(() => false).finally(publish);
}
