import { useId, useRef, useState } from "react";

import { SITUATION_CLEAR, SITUATION_LEGEND, SITUATIONS, storyFor, type Situation } from "./situations";
import "./situation-chip.css";

/**
 * #706: pick "Mình đang…" to see a story closer to you. The choice lives only in this component's
 * state while the page is open (AC1): no request, no storage, no URL, no log, no cache, no image.
 * Leaving the page or reloading forgets it.
 */
export function SituationChip({ dayNumber }: { dayNumber: number }) {
  const [situation, setSituation] = useState<Situation | null>(null);
  const legendId = useId();
  const storyId = useId();
  const buttons = useRef(new Map<Situation, HTMLButtonElement>());
  const story = situation ? storyFor(situation, dayNumber) : null;

  const clear = () => {
    const last = situation;
    setSituation(null);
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
            onClick={() => setSituation(situation === option.value ? null : option.value)}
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
