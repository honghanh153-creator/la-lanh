import { useEffect, useRef } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";

/** The window event the shared "Che nhanh" fires (L6, #1278). It carries no data. */
export const QUICK_HIDE_EVENT = "la-lanh-quick-hide";

/**
 * US-29 AC-B27, AC-B28, AC-B29: the pick lives only while the page is open and in front. `reset` runs
 * when the page is hidden or leaves (tab hidden, `pagehide`, restored from the back/forward cache),
 * when personal data is cleared on the device, and when the shared Che nhanh fires.
 *
 * The Che nhanh part is a stand-in for L6's `useQuickHideClearer(fn)` (module
 * `shared/privacy/quickHide.ts`, not merged yet): it listens to the same event and only listens;
 * it never fires it and adds no button. Swap this one listener for L6's hook once it is in.
 */
export function useBackpackLifetime(reset: () => void): void {
  const latest = useRef(reset);
  useEffect(() => {
    latest.current = reset;
  });

  useEffect(() => {
    const run = () => latest.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") run();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) run();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", run);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, run);
    window.addEventListener(QUICK_HIDE_EVENT, run);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", run);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, run);
      window.removeEventListener(QUICK_HIDE_EVENT, run);
    };
  }, []);
}
