import "./home-compact.css";
import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";

import { HOME_COMPACT_COPY as copy, REST_SUPPORT_LINE } from "./copy";
import { GANH_HOM_NAY_ON } from "../../ganh-hom-nay/flag";
import { homeCompactOn } from "./flag";

/**
 * Nghỉ (US-27 AC-HG09, HG10, HG12): read and breathe only. No input, no task, no request, nothing
 * stored, nothing that depends on the mood or the chart. It works with no session and offline.
 * Also the way to rest from the backpack (US-29 AC-B15, B18, B35), so it opens when either switch is
 * on: the backpack runs with no session and its "Ngồi cùng Lá" must not end at a session gate.
 */
export function RestPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (!homeCompactOn() && !GANH_HOM_NAY_ON) return <Navigate replace to="/home" />;
  return (
    <main className="app-page rest-page">
      <h1 ref={heading} tabIndex={-1}>{copy.restTitle}</h1>
      <p>{copy.restLine1}</p>
      <div aria-hidden="true" className="rest-page__breath" />
      <p>{copy.restBreath}</p>
      {REST_SUPPORT_LINE ? <p className="rest-page__support" role="note">{REST_SUPPORT_LINE}</p> : null}
      <Link className="primary-link rest-page__back" to="/home">{copy.restBack}</Link>
    </main>
  );
}
