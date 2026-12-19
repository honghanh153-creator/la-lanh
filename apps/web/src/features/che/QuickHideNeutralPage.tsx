import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";

import { QUICK_HIDE_COPY } from "../../shared/privacy/copy";
import { quickHideOn } from "../../shared/privacy/quickHideFlag";

/** The neutral page Che nhanh leaves you on (US-28 AC-CN10): nothing of yours is on it. */
export function QuickHideNeutralPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (!quickHideOn()) return <Navigate replace to="/home" />;
  return (
    <main className="app-page quick-hide-page">
      <h1 ref={heading} tabIndex={-1}>{QUICK_HIDE_COPY.doneTitle}</h1>
      <p role="status">{QUICK_HIDE_COPY.doneLine}</p>
      <Link className="primary-link" to="/home">{QUICK_HIDE_COPY.reopen}</Link>
    </main>
  );
}
