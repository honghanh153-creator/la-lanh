import { useEffect, useRef } from "react";

import { useQuickHideClearer } from "../../shared/privacy/quickHide";
import { SESSION_CHANGE_NOTICE_KEY } from "../../shared/session/sessionIdentity";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";

/**
 * US-29 AC-B27, AC-B28, AC-B29: the pick lives only while the page is open and in front. `reset` runs
 * when the page is hidden or leaves (tab hidden, `pagehide`, restored from the back/forward cache),
 * when personal data is cleared on the device, and when the shared Che nhanh fires (US-28; this
 * feature only listens).
 *
 * Unmounting is not enough for "leaves the route": the address changes before React draws the next
 * screen, and going back in that gap keeps this page mounted. The steps add no history entry, so any
 * `popstate` while the page is up is a departure or a return, and drops the pick too.
 *
 * The route has no SessionBoundary (AC-B04), so a session change made in another window is heard here:
 * only the shared notice key is watched, nothing is read from storage and no session is checked.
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
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_CHANGE_NOTICE_KEY) run();
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", run);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", run);
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, run);
    return () => {
      window.removeEventListener("popstate", run);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", run);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, run);
    };
  }, []);
}
