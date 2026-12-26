import { useEffect, useRef } from "react";

import { useQuickHideClearer } from "../../shared/privacy/quickHide";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";

/**
 * US-29 AC-B27, AC-B28, AC-B29: the pick lives only while the page is open and in front. `reset` runs
 * when the page is hidden or leaves (tab hidden, `pagehide`, restored from the back/forward cache),
 * when personal data is cleared on the device, and when the shared Che nhanh fires (US-28; this
 * feature only listens).
 */
export function useBackpackLifetime(reset: () => void): void {
  const latest = useRef(reset);
  useEffect(() => {
    latest.current = reset;
  });
  useQuickHideClearer(reset);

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
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", run);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, run);
    };
  }, []);
}
