import { useEffect, useRef, useState } from "react";

import "./mam-xanh.css";

type Props = {
  /** Optional current speech line shown next to the quiet toggle. */
  line?: string;
  /** Controlled quiet state; omit for purely in-memory component state. */
  quiet?: boolean;
  /** Called whenever the user toggles quiet mode via tap, keyboard, or long-press. */
  onQuietChange?: (quiet: boolean) => void;
};

const LONG_PRESS_MS = 600;

/**
 * Compact bar next to Lá's speech bubble with the "Lá yên chút" button (plus pointer-hold fallback).
 * Strictly in-memory only: zero localStorage, sessionStorage, or network writes.
 */
export function LaYenChutBar({ line, quiet, onQuietChange }: Props) {
  const [internalQuiet, setInternalQuiet] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const heldRef = useRef(false);

  const isQuiet = quiet ?? internalQuiet;

  const clearHold = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const setQuietState = (next: boolean) => {
    if (quiet === undefined) setInternalQuiet(next);
    onQuietChange?.(next);
  };

  const handleToggle = () => {
    if (heldRef.current) {
      heldRef.current = false;
      return;
    }
    setQuietState(!isQuiet);
  };

  const handlePointerDown = () => {
    clearHold();
    heldRef.current = false;
    holdTimer.current = window.setTimeout(() => {
      heldRef.current = true;
      setQuietState(true);
      holdTimer.current = null;
    }, LONG_PRESS_MS);
  };

  useEffect(() => clearHold, []);

  return (
    <div className="mx-yen-bar" data-quiet={isQuiet ? "true" : "false"}>
      {line ? <p className="mx-yen-bar__line">{line}</p> : null}
      <button
        type="button"
        className="mx-yen-bar__btn"
        aria-pressed={isQuiet}
        aria-label={isQuiet ? "Lá đang yên, bấm để bật lại dáng vui" : "Lá yên chút tới hết ngày"}
        onClick={handleToggle}
        onPointerDown={handlePointerDown}
        onPointerUp={clearHold}
        onPointerLeave={clearHold}
        onPointerCancel={clearHold}
      >
        {isQuiet ? "Lá đang yên" : "Lá yên chút"}
      </button>
    </div>
  );
}
