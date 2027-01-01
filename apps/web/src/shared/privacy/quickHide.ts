import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Che nhanh (US-28, #1278): one event for "clear what is on screen now".
 *
 * Only the Che nhanh button calls `requestQuickHide()`. Every screen that holds private words or
 * choices in memory listens (`useQuickHideClearer`) and empties them. A listener must not write
 * storage, send a request or keep a copy, and must not touch what is saved for good (profile,
 * saved notes, a pin). The event carries no data.
 */
export const QUICK_HIDE_EVENT = "la-lanh-quick-hide";

/** How many times Che nhanh was pressed since the page loaded. In memory only: never sent or stored. */
let presses = 0;

export function requestQuickHide(): void {
  presses += 1;
  window.dispatchEvent(new CustomEvent(QUICK_HIDE_EVENT));
}

/** Run `clear` once each time Che nhanh is pressed while this component is mounted. */
export function useQuickHideClearer(clear: () => void): void {
  const latest = useRef(clear);
  useEffect(() => {
    latest.current = clear;
  });
  useEffect(() => {
    const onQuickHide = () => {
      // One clearer failing must not stop the others from emptying their screens (AC-CN08).
      try {
        latest.current();
      } catch {
        /* nothing to report: no log may carry what was on screen */
      }
    };
    window.addEventListener(QUICK_HIDE_EVENT, onQuickHide);
    return () => window.removeEventListener(QUICK_HIDE_EVENT, onQuickHide);
  }, []);
}

/**
 * `stillShown()` is false once Che nhanh was pressed after this component appeared.
 *
 * Emptying the screen is not enough while an answer is on its way: when it lands, its handler could
 * open another private screen, or put private words back in the query cache. Such a handler asks
 * `stillShown()` first and stops (AC-CN05, AC-CN07). It must not be used to skip saving something
 * the user already asked to save, or the bookkeeping of a correction in progress (AC-CN12).
 */
export function useStillShown(): () => boolean {
  const [shownAt] = useState(() => presses);
  return useCallback(() => presses === shownAt, [shownAt]);
}
