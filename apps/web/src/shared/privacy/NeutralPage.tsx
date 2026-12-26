import "./quick-hide.css";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";

import { APP_NAME, QUICK_HIDE_COPY as copy } from "./copy";
import { quickHideOn } from "./flag";
import { forgetHiddenData } from "./forgetHiddenData";
import { reopenHome } from "./reopenHome";

/**
 * The neutral page after Che nhanh (AC-CN10, CN11): one sentence and [Mở lại]. It reads no
 * session, profile, mood or chart and makes no request. It empties what the closed screen left in memory.
 */
export function NeutralPage() {
  const on = quickHideOn();
  const queryClient = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (!on) return undefined;
    forgetHiddenData(queryClient);
    document.title = APP_NAME;
    heading.current?.focus();
    // A live region is only read when its text changes after it is on the page (AC-CN04).
    const timer = window.setTimeout(() => setAnnouncement(copy["web.quickhide.announce"]), 0);
    return () => window.clearTimeout(timer);
  }, [on, queryClient]);

  if (!on) return <Navigate replace to="/home" />;
  return (
    <main className="app-page quick-hide-page">
      <h1 ref={heading} tabIndex={-1}>{copy["web.quickhide.page.confirm"]}</h1>
      <p className="sr-only" role="status">{announcement}</p>
      <button className="quick-hide__button" onClick={reopenHome} type="button">
        {copy["web.quickhide.page.reopen"]}
      </button>
    </main>
  );
}
