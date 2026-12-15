import { useEffect, useId, useRef, useState } from "react";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../../shared/storage/clearPersonalData";
import {
  beginSituationWrite,
  forgetSituation,
  readSituation,
  rememberSituation,
} from "../../../shared/storage/situationMemory";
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
  const owner = useRef(beginSituationWrite());
  const legendId = useId();
  const storyId = useId();
  const buttons = useRef(new Map<Situation, HTMLButtonElement>());
  const story = situation ? storyFor(situation, dayNumber) : null;

  // Clearing history, deleting the profile, signing out or a session change empties the page too.
  useEffect(() => {
    const cleared = () => setSituation(null);
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
    return () => window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, cleared);
  }, []);

  const choose = (next: Situation | null) => {
    setSituation(next);
    if (next) void rememberSituation(owner.current, next);
    else void forgetSituation();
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
          </>
        ) : null}
      </div>
    </section>
  );
}
