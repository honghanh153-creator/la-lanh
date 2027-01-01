import "./quick-hide.css";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

import { QUICK_HIDE_COPY as copy } from "./copy";
import { quickHideOn } from "./flag";
import { useAsHideHost, useHideHosts } from "./hideHosts";
import { NEUTRAL_PATH } from "./paths";
import { requestQuickHide } from "./quickHide";

function HideButton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const navigate = useNavigate();
  return (
    <button
      className={`quick-hide__button ${className}`.trim()}
      onClick={() => {
        requestQuickHide();
        void navigate(NEUTRAL_PATH, { replace: true });
      }}
      style={style}
      type="button"
    >
      {copy["web.quickhide.button"]}
    </button>
  );
}

/** Set while the row is scrolled off the top: the height the row keeps, and its right edge. */
type Pinned = { height: number; right: number } | null;

function HideRow() {
  const row = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState<Pinned>(null);
  const { sheet } = useHideHosts();
  useAsHideHost("page");

  useEffect(() => {
    const place = () => {
      const box = row.current?.getBoundingClientRect();
      if (!box) return;
      const height = box.height;
      const right = Math.max(0, document.documentElement.clientWidth - box.right);
      setPinned((was) => {
        if (box.top >= 0) return null;
        return was && was.height === height && was.right === right ? was : { height, right };
      });
    };
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, []);

  return (
    <div className="quick-hide" ref={row} style={{ minHeight: pinned?.height, visibility: sheet > 0 ? "hidden" : undefined }}>
      <HideButton className={pinned ? "quick-hide__button--pinned" : ""} style={pinned ? { right: pinned.right } : undefined} />
    </div>
  );
}

/**
 * [Che nhanh] (US-28). One press, no question: every registered clearer empties its screen, then
 * the neutral page replaces this history entry. Nothing is stored, sent, logged or counted.
 * Renders its own right-aligned row, to sit right under a screen's header; once that row scrolls
 * off the top the button stays pinned to the same corner. Renders nothing while the flag is off.
 */
export function QuickHideButton() {
  return quickHideOn() ? <HideRow /> : null;
}

function SheetButton() {
  useAsHideHost("sheet");
  return <HideButton className="quick-hide__button--pinned" />;
}

/** First inside a sheet's dialog. Shows the button only over a page that has one of its own. */
export function QuickHideInSheet() {
  const { page } = useHideHosts();
  return quickHideOn() && page > 0 ? <SheetButton /> : null;
}
