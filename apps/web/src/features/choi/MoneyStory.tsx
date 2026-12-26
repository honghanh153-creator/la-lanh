import { useState } from "react";

import { LAU_STORY } from "./moneyAndOpeners";
import "./choi.css";

export function MoneyStory() {
  const [selectedId, setSelectedId] = useState<string>(LAU_STORY.endings[0].id);
  const selectedEnding =
    LAU_STORY.endings.find((ending) => ending.id === selectedId) ?? LAU_STORY.endings[0];

  return (
    <section className="choi-card" aria-labelledby="money-story-title">
      <header className="choi-card__header">
        <span className="choi-card__eyebrow">Chuyện vui về tiền</span>
        <h2 id="money-story-title" className="choi-card__title">
          {LAU_STORY.title}
        </h2>
      </header>

      <p className="choi-card__sub">{LAU_STORY.setup}</p>

      <div className="choi-options" role="group" aria-label="Chọn kết thúc">
        {LAU_STORY.endings.map((ending) => (
          <button
            key={ending.id}
            type="button"
            className={`choi-btn choi-btn--option ${selectedId === ending.id ? "is-selected" : ""}`}
            aria-pressed={selectedId === ending.id}
            onClick={() => setSelectedId(ending.id)}
          >
            {ending.label}
          </button>
        ))}
      </div>

      <article className="choi-ending-box" aria-live="polite">
        <p className="choi-ending-box__summary">{selectedEnding.summary}</p>
        <p className="choi-ending-box__dialogue">{selectedEnding.dialogue}</p>
        <p className="choi-ending-box__note">{LAU_STORY.gentleNote}</p>
      </article>
    </section>
  );
}
