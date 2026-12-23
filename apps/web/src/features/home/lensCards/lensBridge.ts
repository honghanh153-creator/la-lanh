import type { SignalContext } from "../../../shared/api/client";

/**
 * US-30: the narrow line between Trang chủ (which owns the angle of the note, its request and its
 * errors) and the three cards (which only show it and ask for a change). In memory only: no
 * storage, URL or query cache (AC-LC-07). Trang chủ publishes its state and registers the one
 * handler the cards call, so a tap goes the same way as a choice in "Đổi góc đọc" (AC-LC-03).
 */
export type LensBridgeState = {
  /** The angle the note on screen came from. "auto" when none, or when another reading (money) is shown. */
  selected: SignalContext;
  /** The angle being asked for right now. */
  pending: SignalContext | null;
  failed: boolean;
  /** A note is on screen and Trang chủ can take a request. */
  ready: boolean;
};

const empty: LensBridgeState = { selected: "auto", pending: null, failed: false, ready: false };

let state: LensBridgeState = empty;
let handler: ((lens: SignalContext) => void) | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export const lensBridge = {
  getState: (): LensBridgeState => state,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  /** Trang chủ: show the current state. Identical states do not wake the cards. */
  publish: (next: LensBridgeState): void => {
    if (next.selected === state.selected && next.pending === state.pending && next.failed === state.failed && next.ready === state.ready) return;
    state = next;
    notify();
  },
  /** Trang chủ: take requests from the cards. Returns the way to stop. */
  setHandler: (next: (lens: SignalContext) => void): (() => void) => {
    handler = next;
    return () => { if (handler === next) handler = null; };
  },
  /** The cards: ask for an angle. Refused while nothing is ready or a request is already on its way (a fast second tap sends nothing). */
  request: (lens: SignalContext): boolean => {
    if (!state.ready || state.pending !== null || !handler) return false;
    handler(lens);
    return true;
  },
  /** A different chart, session or note: forget everything (AC-LC-08). */
  reset: (): void => {
    handler = null;
    if (state === empty) return;
    state = empty;
    notify();
  },
};
