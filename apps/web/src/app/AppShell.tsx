import { useEffect, useState } from "react";
import { matchPath, Outlet, useLocation } from "react-router-dom";

import { BACKPACK_PATH } from "../features/ganh-hom-nay/BackpackEntryCard";
import { GANH_HOM_NAY_ON } from "../features/ganh-hom-nay/flag";
import { OnboardingMotionContext } from "../shared/ui/onboardingMotion";
import { SessionBoundary } from "./SessionBoundary";

const PUBLIC_PATHS = new Set([
  "/", "/welcome", "/consent", "/privacy", "/demo", "/companion-lab", "/radar", "/vong-la",
  "/tarot", "/existing-user", "/auth/callback", "/nghi",
]);

export function AppShell() {
  const { pathname } = useLocation();
  const [motionPaused, setMotionPaused] = useState(false);
  const retiredLaChung = pathname.startsWith("/la-chung")
    && !["/la-chung/history", "/la-chung/manage-response"].includes(pathname)
    && !pathname.startsWith("/la-chung/result/");
  // US-29 AC-B04/B35: the backpack runs on the device only, so it needs no session. Matched the way the
  // router matches it (letter case, trailing slash), so no spelling of the address brings the gate back.
  const backpack = GANH_HOM_NAY_ON && matchPath(BACKPACK_PATH, pathname) !== null;
  const privatePage = !PUBLIC_PATHS.has(pathname) && !pathname.startsWith("/share/") && !retiredLaChung && !backpack;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <div className="app-shell ultraviolet-app" data-motion={motionPaused ? "paused" : "running"}>
      <OnboardingMotionContext.Provider value={{
        paused: motionPaused,
        toggle: () => setMotionPaused((value) => !value),
      }}>
        {privatePage ? <SessionBoundary><Outlet /></SessionBoundary> : <Outlet />}
      </OnboardingMotionContext.Provider>
    </div>
  );
}
