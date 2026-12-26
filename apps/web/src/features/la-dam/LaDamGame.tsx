import { useState } from "react";

import {
  filterCardsForFence,
  getDefaultBlockedTopics,
  LA_DAM_CARDS,
  LA_DAM_DECKS,
  LA_DAM_O1_OPENING,
  LA_DAM_TOPICS,
  LA_DAM_UNDERAGE_MESSAGE,
  type LaDamDeck,
  type LaDamTopicTag,
} from "./cards";
import {
  buildLaDamSummarySvg,
  downloadLaDamSvg,
  LA_DAM_SUMMARY_FILENAME,
} from "./summaryCardSvg";
import "./la-dam.css";

type GameStep =
  | "age-gate"
  | "blocked-underage"
  | "fence-setup"
  | "fence-cover"
  | "fence-pick"
  | "playing"
  | "summary-cover"
  | "summary-consent"
  | "summary-ready"
  | "summary-declined";

export interface LaDamGameProps {
  readonly initialPlayerCount?: number;
  readonly onExit?: () => void;
}

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;

function clampPlayerCount(value: number): number {
  return Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.trunc(value)));
}

function createInitialDeckCursor(): Record<LaDamDeck, number> {
  return { nhe: 0, "that-long": 0, hai: 0 };
}

function createDefaultTopicSet(): Set<LaDamTopicTag> {
  return new Set(getDefaultBlockedTopics());
}

export function LaDamGame({ initialPlayerCount = 3, onExit }: LaDamGameProps) {
  const [step, setStep] = useState<GameStep>("age-gate");
  const [playerCount, setPlayerCount] = useState<number>(() =>
    clampPlayerCount(initialPlayerCount),
  );

  // Rào 5 chủ đề: chỉ giữ tập hợp chung ẩn danh, không lưu ai tắt chủ đề nào.
  const [fenceIndex, setFenceIndex] = useState<number>(0);
  const [blockedTopics, setBlockedTopics] = useState<Set<LaDamTopicTag>>(createDefaultTopicSet);
  const [currentTurnBlocked, setCurrentTurnBlocked] = useState<Set<LaDamTopicTag>>(
    createDefaultTopicSet,
  );

  // Trạng thái lượt chơi: không phân biệt Xong và Miễn ở state lẫn DOM.
  const [activeDeck, setActiveDeck] = useState<LaDamDeck>("nhe");
  const [cardCursor, setCardCursor] = useState<Record<LaDamDeck, number>>(createInitialDeckCursor);
  const [turnsCompleted, setTurnsCompleted] = useState<number>(0);
  const [turnNotice, setTurnNotice] = useState<string>("");

  // Đồng ý tạo ảnh cuối ván: chỉ giữ một cờ chung `anyDeclined`, không biết ai từ chối.
  const [consentIndex, setConsentIndex] = useState<number>(0);
  const [anyDeclined, setAnyDeclined] = useState<boolean>(false);

  const deckCards = filterCardsForFence(LA_DAM_CARDS, activeDeck, blockedTopics);
  const safeCursor = deckCards.length > 0 ? cardCursor[activeDeck] % deckCards.length : 0;
  const activeCard = deckCards[safeCursor];
  const activeDeckMeta = LA_DAM_DECKS.find((deck) => deck.id === activeDeck) ?? LA_DAM_DECKS[0];
  const summarySvg = step === "summary-ready" ? buildLaDamSummarySvg(turnsCompleted) : "";

  function resetWholeGame(): void {
    setStep("age-gate");
    setFenceIndex(0);
    setBlockedTopics(createDefaultTopicSet());
    setCurrentTurnBlocked(createDefaultTopicSet());
    setActiveDeck("nhe");
    setCardCursor(createInitialDeckCursor());
    setTurnsCompleted(0);
    setTurnNotice("");
    setConsentIndex(0);
    setAnyDeclined(false);
  }

  function handleAgeYes(): void {
    setStep("fence-setup");
  }

  function handleAgeNo(): void {
    setStep("blocked-underage");
  }

  function handleStartFence(): void {
    setFenceIndex(0);
    setBlockedTopics(createDefaultTopicSet());
    setCurrentTurnBlocked(createDefaultTopicSet());
    setStep("fence-cover");
  }

  function handleToggleTopic(topicId: LaDamTopicTag, lockedOff: boolean): void {
    if (lockedOff) return;
    setCurrentTurnBlocked((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  }

  function handleFinishPlayerFence(): void {
    setBlockedTopics((prev) => {
      const merged = new Set(prev);
      currentTurnBlocked.forEach((topic) => merged.add(topic));
      return merged;
    });
    // Xóa lựa chọn riêng của người vừa cầm máy ngay lập tức để không lộ khi chuyền máy.
    setCurrentTurnBlocked(createDefaultTopicSet());

    if (fenceIndex + 1 < playerCount) {
      setFenceIndex((prev) => prev + 1);
      setStep("fence-cover");
      return;
    }

    setStep("playing");
  }

  function advanceActiveDeck(): void {
    setCardCursor((prev) => ({
      ...prev,
      [activeDeck]: prev[activeDeck] + 1,
    }));
  }

  // Miễn và Xong dùng chung đúng một hàm cập nhật để không thể phân biệt trên UI hay state.
  function completeTurn(): void {
    setTurnsCompleted((prev) => prev + 1);
    advanceActiveDeck();
    setTurnNotice("Đã qua lượt. Chuyền máy cho người tiếp theo.");
  }

  function handleSwapCard(): void {
    advanceActiveDeck();
    setTurnNotice("Đã đổi sang thẻ khác.");
  }

  function handleSelectDeck(deck: LaDamDeck): void {
    setActiveDeck(deck);
    setTurnNotice("");
  }

  function handleStartSummaryConsent(): void {
    setConsentIndex(0);
    setAnyDeclined(false);
    setStep("summary-cover");
  }

  function handleConsentDecision(agreed: boolean): void {
    const nextDeclined = anyDeclined || !agreed;
    setAnyDeclined(nextDeclined);

    if (consentIndex + 1 < playerCount) {
      setConsentIndex((prev) => prev + 1);
      setStep("summary-cover");
      return;
    }

    setStep(nextDeclined ? "summary-declined" : "summary-ready");
  }

  function handleDownloadSummary(): void {
    if (step !== "summary-ready" || !summarySvg) return;
    downloadLaDamSvg(summarySvg, LA_DAM_SUMMARY_FILENAME);
  }

  return (
    <section className="la-dam" aria-labelledby="la-dam-title">
      <header className="la-dam__header">
        <span className="la-dam__eyebrow">Chơi cùng hội · Một máy · 18+</span>
        <h1 id="la-dam-title" className="la-dam__title">
          Lá Dám
        </h1>
      </header>

      {step === "age-gate" && (
        <div className="la-dam__panel">
          <p className="la-dam__o1">{LA_DAM_O1_OPENING}</p>
          <p className="la-dam__hint">
            Lá không lưu câu trả lời hay tên ai. Mọi lượt chơi chỉ diễn ra ngay trên màn hình này.
          </p>
          <div className="la-dam__btn-row">
            <button type="button" className="la-dam__btn la-dam__btn--primary" onClick={handleAgeYes}>
              Đúng
            </button>
            <button type="button" className="la-dam__btn la-dam__btn--ghost" onClick={handleAgeNo}>
              Không
            </button>
          </div>
        </div>
      )}

      {step === "blocked-underage" && (
        <div className="la-dam__panel" role="status">
          <p className="la-dam__notice">{LA_DAM_UNDERAGE_MESSAGE}</p>
          <p className="la-dam__hint">Không có dữ liệu nào được ghi nhận.</p>
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--ghost"
              onClick={onExit ?? resetWholeGame}
            >
              Quay lại
            </button>
          </div>
        </div>
      )}

      {step === "fence-setup" && (
        <div className="la-dam__panel">
          <h2 className="la-dam__subtitle">Rào chủ đề trước ván</h2>
          <p className="la-dam__hint">
            Mỗi người lần lượt cầm máy để tắt riêng chủ đề không muốn gặp. Không cần nhập tên.
          </p>
          <div className="la-dam__stepper" aria-label="Số người chơi">
            <span className="la-dam__stepper-label">Số người trong hội</span>
            <div className="la-dam__stepper-controls">
              <button
                type="button"
                className="la-dam__btn la-dam__btn--ghost la-dam__btn--square"
                aria-label="Giảm số người"
                disabled={playerCount <= MIN_PLAYERS}
                onClick={() => setPlayerCount((prev) => clampPlayerCount(prev - 1))}
              >
                -
              </button>
              <span className="la-dam__stepper-value" data-testid="player-count">
                {playerCount}
              </span>
              <button
                type="button"
                className="la-dam__btn la-dam__btn--ghost la-dam__btn--square"
                aria-label="Tăng số người"
                disabled={playerCount >= MAX_PLAYERS}
                onClick={() => setPlayerCount((prev) => clampPlayerCount(prev + 1))}
              >
                +
              </button>
            </div>
          </div>
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={handleStartFence}
            >
              Bắt đầu rào chủ đề
            </button>
          </div>
        </div>
      )}

      {step === "fence-cover" && (
        <div className="la-dam__cover" role="region" aria-label="Màn hình che trước khi chuyền máy">
          <span className="la-dam__cover-badge" aria-hidden="true">
            Che màn hình
          </span>
          <h2 className="la-dam__cover-title">Chuyền máy cho người tiếp theo</h2>
          <p className="la-dam__hint">
            Lượt rào chủ đề {fenceIndex + 1} / {playerCount}. Không hiện lựa chọn của người trước.
          </p>
          <button
            type="button"
            className="la-dam__btn la-dam__btn--primary"
            onClick={() => setStep("fence-pick")}
          >
            Mình đã cầm máy
          </button>
        </div>
      )}

      {step === "fence-pick" && (
        <div className="la-dam__panel">
          <h2 className="la-dam__subtitle">Chọn chủ đề bạn muốn tắt</h2>
          <p className="la-dam__hint">
            Chạm vào chủ đề bạn không muốn gặp. Không ai thấy bạn đã tắt mục nào.
          </p>
          <ul className="la-dam__topics">
            {LA_DAM_TOPICS.map((topic) => {
              const isBlocked = currentTurnBlocked.has(topic.id);
              const lockedOff = topic.defaultBlocked;
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    className={`la-dam__topic ${isBlocked ? "la-dam__topic--off" : ""}`}
                    aria-pressed={isBlocked}
                    disabled={lockedOff}
                    onClick={() => handleToggleTopic(topic.id, lockedOff)}
                  >
                    <span>{topic.label}</span>
                    <span className="la-dam__topic-state">
                      {lockedOff ? "Đang tắt (mặc định)" : isBlocked ? "Đang tắt" : "Đang mở"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={handleFinishPlayerFence}
            >
              {fenceIndex + 1 < playerCount ? "Xong, che màn hình" : "Xong, vào ván chơi"}
            </button>
          </div>
        </div>
      )}

      {step === "playing" && (
        <div className="la-dam__play">
          <div className="la-dam__decks" role="tablist" aria-label="Chọn bộ thẻ">
            {LA_DAM_DECKS.map((deck) => (
              <button
                key={deck.id}
                type="button"
                role="tab"
                aria-selected={activeDeck === deck.id}
                className={`la-dam__deck-tab la-dam__deck-tab--${deck.id} ${
                  activeDeck === deck.id ? "is-active" : ""
                }`}
                onClick={() => handleSelectDeck(deck.id)}
              >
                {deck.label}
              </button>
            ))}
          </div>

          {activeCard ? (
            <article className={`la-dam__card la-dam__card--${activeDeck}`}>
              <div className="la-dam__card-top">
                <span>{activeDeckMeta.label}</span>
                <span className="la-dam__kind-badge">
                  {activeCard.kind === "that" ? "Thật" : "Dám"}
                </span>
              </div>
              <p className="la-dam__card-text">{activeCard.text}</p>
              <p className="la-dam__card-foot">{activeDeckMeta.description}</p>
            </article>
          ) : (
            <div className="la-dam__panel">
              <p className="la-dam__hint">
                Không còn thẻ phù hợp trong bộ này sau khi rào chủ đề. Hãy chọn bộ khác nhé.
              </p>
            </div>
          )}

          {turnNotice && (
            <p className="la-dam__turn-notice" role="status" aria-live="polite">
              {turnNotice}
            </p>
          )}

          <div className="la-dam__actions">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={completeTurn}
            >
              Xong
            </button>
            <button
              type="button"
              className="la-dam__btn la-dam__btn--neutral"
              onClick={completeTurn}
            >
              Miễn
            </button>
            <button
              type="button"
              className="la-dam__btn la-dam__btn--ghost"
              onClick={handleSwapCard}
            >
              Đổi thẻ
            </button>
          </div>

          <div className="la-dam__footer-actions">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--link"
              onClick={handleStartSummaryConsent}
            >
              Kết thúc ván
            </button>
          </div>
        </div>
      )}

      {step === "summary-cover" && (
        <div className="la-dam__cover" role="region" aria-label="Màn hình che trước khi xác nhận ảnh">
          <span className="la-dam__cover-badge" aria-hidden="true">
            Che màn hình
          </span>
          <h2 className="la-dam__cover-title">Chuyền máy cho người tiếp theo</h2>
          <p className="la-dam__hint">
            Xác nhận riêng việc tạo ảnh tóm tắt ({consentIndex + 1} / {playerCount}). Chỉ cần một
            người không đồng ý, sẽ không có ảnh.
          </p>
          <button
            type="button"
            className="la-dam__btn la-dam__btn--primary"
            onClick={() => setStep("summary-consent")}
          >
            Mình đã cầm máy
          </button>
        </div>
      )}

      {step === "summary-consent" && (
        <div className="la-dam__panel">
          <h2 className="la-dam__subtitle">Bạn có đồng ý tạo ảnh tóm tắt 9:16 không?</h2>
          <p className="la-dam__hint">
            Ảnh chỉ ghi số lá đã lật và một danh hiệu vui. Không có tên ai, không có số lần bỏ
            lượt, không có đường dẫn.
          </p>
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={() => handleConsentDecision(true)}
            >
              Đồng ý
            </button>
            <button
              type="button"
              className="la-dam__btn la-dam__btn--ghost"
              onClick={() => handleConsentDecision(false)}
            >
              Không đồng ý
            </button>
          </div>
        </div>
      )}

      {step === "summary-declined" && (
        <div className="la-dam__panel" role="status">
          <h2 className="la-dam__subtitle">Chưa tạo ảnh lần này</h2>
          <p className="la-dam__hint">
            Không tạo ảnh vì chưa có đủ sự đồng ý của cả nhóm. Cảm ơn cả hội đã chơi cùng nhau.
          </p>
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={resetWholeGame}
            >
              Chơi ván mới
            </button>
          </div>
        </div>
      )}

      {step === "summary-ready" && (
        <div className="la-dam__panel">
          <h2 className="la-dam__subtitle">Ảnh tóm tắt 9:16 đã sẵn sàng</h2>
          <div
            className="la-dam__svg-preview"
            aria-label="Xem trước ảnh tóm tắt Lá Dám"
            // SVG được tạo hoàn toàn nội bộ bởi buildLaDamSummarySvg, không chứa dữ liệu người dùng.
            dangerouslySetInnerHTML={{ __html: summarySvg }}
          />
          <div className="la-dam__btn-row">
            <button
              type="button"
              className="la-dam__btn la-dam__btn--primary"
              onClick={handleDownloadSummary}
            >
              Lưu ảnh 9:16
            </button>
            <button
              type="button"
              className="la-dam__btn la-dam__btn--ghost"
              onClick={resetWholeGame}
            >
              Chơi ván mới
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
