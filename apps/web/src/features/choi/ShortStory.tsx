import { useState } from "react";

import {
  filterStoriesByHeavyTopic,
  SHORT_STORIES,
  STORY_BRANCHES,
  STORY_CHARACTERS,
  type StoryBranch,
  type StoryCharacter,
} from "./stories";
import {
  buildStoryFrameSvg,
  downloadStorySvg,
  renderStorySceneArt,
  STORY_FRAME_FILENAME,
} from "./storySvg";
import "./choi.css";

export interface ShortStoryProps {
  readonly activeHeavyTopic?: string;
  readonly onSkip?: () => void;
}

export function ShortStory({ activeHeavyTopic, onSkip }: ShortStoryProps) {
  const [branch, setBranch] = useState<StoryBranch>("co-nguoi-de-nho");
  const [character, setCharacter] = useState<StoryCharacter>("vy");
  const [leafLit, setLeafLit] = useState<boolean>(false);
  const [selectedFrameIndex, setSelectedFrameIndex] = useState<0 | 1 | 2>(0);
  const [savedFeedback, setSavedFeedback] = useState<string>("");

  const availableStories = filterStoriesByHeavyTopic(SHORT_STORIES, activeHeavyTopic);
  const exactStory = availableStories.find(
    (item) => item.branch === branch && item.character === character,
  );
  const branchFallbackStory = availableStories.find((item) => item.branch === branch);
  const story = exactStory ?? branchFallbackStory ?? availableStories[0];

  function handleSelectBranch(nextBranch: StoryBranch): void {
    setBranch(nextBranch);
    setLeafLit(false);
    setSelectedFrameIndex(0);
    setSavedFeedback("");
  }

  function handleSelectCharacter(nextCharacter: StoryCharacter): void {
    setCharacter(nextCharacter);
    setLeafLit(false);
    setSelectedFrameIndex(0);
    setSavedFeedback("");
  }

  function handleSaveFrame(): void {
    if (!story) return;
    const frame = story.frames[selectedFrameIndex];
    const svg = buildStoryFrameSvg(story, frame);
    downloadStorySvg(svg, STORY_FRAME_FILENAME);
    setSavedFeedback(`Đã chuẩn bị khung ${frame.index} (${STORY_FRAME_FILENAME}) — không chứa dữ liệu của bạn.`);
  }

  return (
    <section className="choi-card" aria-labelledby="short-story-title">
      <header className="choi-card__header">
        <span className="choi-card__eyebrow">Truyện ngắn hư cấu · 3 khung</span>
        <h2 id="short-story-title" className="choi-card__title">
          Một đoạn ngắn để thấy bớt lẻ loi
        </h2>
      </header>

      <div className="choi-segmented" role="group" aria-label="Chọn nhân vật">
        {STORY_CHARACTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`choi-chip ${character === item.id ? "is-active" : ""}`}
            aria-pressed={character === item.id}
            onClick={() => handleSelectCharacter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="choi-branch-list" role="group" aria-label="Chọn nhánh truyện">
        {STORY_BRANCHES.map((item) => {
          const hasStoryInBranch = availableStories.some((candidate) => candidate.branch === item.id);
          if (!hasStoryInBranch) {
            return null;
          }
          return (
            <button
              key={item.id}
              type="button"
              className={`choi-chip ${branch === item.id ? "is-active" : ""}`}
              aria-pressed={branch === item.id}
              onClick={() => handleSelectBranch(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {!story ? (
        <div className="choi-empty" role="status">
          <p>
            Hôm nay Lá tạm cất các truyện chạm vào chủ đề bạn đang thấy nặng. Bạn có thể bỏ qua và
            nghỉ một chút nhé.
          </p>
        </div>
      ) : (
        <>
          <div className="choi-story-meta">
            <strong>{story.title}</strong>
            <span>{story.characterLabel}</span>
          </div>

          <ol className="choi-frames">
            {story.frames.map((frame, index) => {
              const isSelected = selectedFrameIndex === index;
              const frameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" shape-rendering="crispEdges" aria-hidden="true">${renderStorySceneArt(frame.sceneKey)}</svg>`;
              return (
                <li
                  key={frame.index}
                  className={`choi-frame ${isSelected ? "is-selected" : ""}`}
                >
                  <button
                    type="button"
                    className="choi-frame__select"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedFrameIndex(index as 0 | 1 | 2);
                      setSavedFeedback("");
                    }}
                  >
                    <span
                      className="choi-frame__art"
                      // SVG được sinh tĩnh nội bộ trong storySvg.ts, không chứa dữ liệu người dùng.
                      dangerouslySetInnerHTML={{ __html: frameSvg }}
                    />
                    <span className="choi-frame__title">{frame.title}</span>
                    <span className="choi-frame__caption">{frame.caption}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="choi-story-closing">
            <p className="choi-story-closing__line">{story.closingLine}</p>
            <p className="choi-story-closing__step">{story.smallStep}</p>
          </div>

          <div className="choi-action-row">
            <button
              type="button"
              className={`choi-btn choi-btn--leaf ${leafLit ? "is-lit" : ""}`}
              aria-pressed={leafLit}
              onClick={() => setLeafLit((prev) => !prev)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="choi-leaf-icon"
              >
                <path
                  d="M12 3c5 1 8 5 8 10 0 4-3 7-8 8-5-1-8-4-8-8 0-5 3-9 8-10z"
                  fill={leafLit ? "#d8fa19" : "#6c5b80"}
                />
                <path d="M12 7v11" stroke="#180722" strokeWidth="2" />
              </svg>
              <span>Mình cũng vậy</span>
            </button>

            <button type="button" className="choi-btn choi-btn--ghost" onClick={handleSaveFrame}>
              Lưu một khung
            </button>
          </div>

          {savedFeedback && (
            <p className="choi-feedback" role="status" aria-live="polite">
              {savedFeedback}
            </p>
          )}
        </>
      )}

      {onSkip && (
        <button type="button" className="choi-btn choi-btn--link" onClick={onSkip}>
          Bỏ qua
        </button>
      )}
    </section>
  );
}
