import { useEffect, useId, useRef, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../../shared/storage/clearPersonalData";
import {
  beginSituationWrite,
  forgetSituation,
  readSituation,
  rememberSituation,
  SITUATION_MEMORY_CLEARS_KEY,
  SITUATION_MEMORY_KEY,
} from "../../../shared/storage/situationMemory";
import { localEraseFailedText } from "../../profile/historyClearCopy";
import { SITUATION_CLEAR, SITUATION_LEGEND, SITUATIONS, storyFor, type Situation } from "./situations";
import "./situation-chip.css";

/**
 * #706: pick "Mình đang…" to see a story closer to you. #707: the choice is remembered on this
 * device between opens through `shared/storage/situationMemory` (the only storage this chip
 * touches, and only while the chip is on). Never a request, URL, log, cache, share or image.
 * "Bỏ chọn" (or pressing the chosen option again) forgets it at once; so do clearing history,
 * deleting the profile, signing out and any session change.
 */
export function SituationChip({ dayNumber }: { dayNumber: number }) {
  const [situation, setSituation] = useState<Situation | null>(() => readSituation());
  const legendId = useId();
  const storyId = useId();
  const [removeFailed, setRemoveFailed] = useState(false);
  const buttons = useRef(new Map<Situation, HTMLButtonElement>());
  const story = situation ? storyFor(situation, dayNumber) : null;

  // Clearing history, deleting the profile, signing out or a session change empties the page too.
  useEffect(() => {
    const cleared = () => {
      setSituation(null);
      setRemoveFailed(false);
    };
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
    return () => window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
  }, []);

  // Another tab forgot (history clear, delete, sign-out, "Bỏ chọn") or chose: follow the device.
  // Storage events never fire in the tab that wrote, so this only reacts to other tabs.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SITUATION_MEMORY_KEY && event.key !== SITUATION_MEMORY_CLEARS_KEY) return;
      setSituation(readSituation());
      setRemoveFailed(false);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // A private choice is only hidden once the device has really forgotten it; if removal is refused
  // it stays visible with the approved device-erase sentence, and pressing again retries.
  const choose = (next: Situation | null) => {
    setRemoveFailed(false);
    if (next) {
      setSituation(next);
      // The write owner is captured for this explicit choice, right now. One captured when the chip
      // mounted would keep an older clear count and be refused for good after another tab cleared
      // history (#707 review r2). A write that began before a clear keeps the count it captured,
      // so it is still dropped.
      void rememberSituation(beginSituationWrite(), next);
      return;
    }
    void forgetSituation().then((forgotten) => {
      if (forgotten) setSituation(null);
      else setRemoveFailed(true);
    });
  };

  const clear = () => {
    const last = situation;
    choose(null);
    if (last) buttons.current.get(last)?.focus();
  };

  return (
    <section aria-labelledby={legendId} className="situation-chip">
      <h2 className="situation-chip__legend" id={legendId}>{SITUATION_LEGEND}</h2>
      <div aria-labelledby={legendId} className="situation-chip__options" role="group">
        {SITUATIONS.map((option) => (
          <button
            aria-controls={storyId}
            aria-pressed={situation === option.value}
            key={option.value}
            onClick={() => choose(situation === option.value ? null : option.value)}
            ref={(node) => {
              if (node) buttons.current.set(option.value, node);
              else buttons.current.delete(option.value);
            }}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="situation-chip__story" id={storyId}>
        {story ? (
          <>
            <h3>{story.headline}</h3>
            <p>{story.scene}</p>
            <p className="situation-chip__action">{story.action}</p>
            <button className="situation-chip__clear" onClick={clear} type="button">{SITUATION_CLEAR}</button>
            {removeFailed ? <p role="alert">{localEraseFailedText()}</p> : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
