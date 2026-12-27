import { useEffect, useRef } from "react";

/**
 * Che nhanh (US-28, #1278): one event for "clear what is on screen now".
 *
 * Only the Che nhanh button calls `requestQuickHide()`. Every screen that holds private words or
 * choices in memory listens (`useQuickHideClearer`) and empties them. A listener must not write
 * storage, send a request or keep a copy, and must not touch what is saved for good (profile,
 * saved notes, a pin). The event carries no data.
 */
export const QUICK_HIDE_EVENT = "la-lanh-quick-hide";

export function requestQuickHide(): void {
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
