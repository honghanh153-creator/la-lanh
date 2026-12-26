import { useState } from "react";

import {
  FAMILY_SAFETY_EXIT_LINE,
  getOpenersForSituation,
  NO_ONE_TO_MESSAGE_LINE,
  OPENER_SITUATIONS,
  SUPPORT_BY_SITUATION,
  type OpenerSituation,
} from "./moneyAndOpeners";
import "./choi.css";

export function OpenersWithExit() {
  const [situation, setSituation] = useState<OpenerSituation>("sinh-vien");
  const [hideFamily, setHideFamily] = useState<boolean>(false);
  const [showNoOneSupport, setShowNoOneSupport] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string>("");
  const [copyFeedback, setCopyFeedback] = useState<string>("");

  const templates = getOpenersForSituation(situation, hideFamily);
  const supportItems = SUPPORT_BY_SITUATION[situation];

  async function handleCopy(id: string, text: string): Promise<void> {
    setCopiedId(id);
    if (
      typeof navigator !== "undefined"
      && navigator.clipboard
      && typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(text);
        setCopyFeedback("Đã chép lời mở. Bạn tự dán vào ứng dụng nhắn tin nhé.");
        return;
      } catch {
        setCopyFeedback("Chưa chép tự động được. Bạn giữ chọn đoạn chữ để chép nhé.");
        return;
      }
    }
    setCopyFeedback("Chưa chép tự động được. Bạn giữ chọn đoạn chữ để chép nhé.");
  }

  return (
    <section className="choi-card" aria-labelledby="openers-title">
      <header className="choi-card__header">
        <span className="choi-card__eyebrow">Lời mở có lối lui</span>
        <h2 id="openers-title" className="choi-card__title">
          Câu mẫu để chép gửi khi thấy tiện
        </h2>
      </header>

      <div className="choi-segmented" role="group" aria-label="Hoàn cảnh">
        {OPENER_SITUATIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`choi-chip ${situation === item.id ? "is-active" : ""}`}
            aria-pressed={situation === item.id}
            onClick={() => {
              setSituation(item.id);
              setCopyFeedback("");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="choi-safety-banner">
        <p>{FAMILY_SAFETY_EXIT_LINE}</p>
        <button
          type="button"
          className="choi-btn choi-btn--ghost"
          aria-pressed={hideFamily}
          onClick={() => setHideFamily((prev) => !prev)}
        >
          {hideFamily ? "Hiện lại mục nói với nhà" : "Bỏ qua mục nói với nhà"}
        </button>
      </div>

      <ul className="choi-template-list">
        {templates.map((template) => (
          <li key={template.id} className="choi-template">
            <div className="choi-template__head">
              <strong>{template.category}</strong>
              <button
                type="button"
                className="choi-btn choi-btn--small"
                onClick={() => void handleCopy(template.id, template.text)}
              >
                {copiedId === template.id && copyFeedback.startsWith("Đã chép") ? "Đã chép" : "Chép"}
              </button>
            </div>
            <p className="choi-template__text">{template.text}</p>
            {copiedId === template.id && copyFeedback && (
              <p className="choi-feedback" role="status" aria-live="polite">
                {copyFeedback}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="choi-no-one">
        <button
          type="button"
          className="choi-btn choi-btn--ghost"
          aria-expanded={showNoOneSupport}
          onClick={() => setShowNoOneSupport((prev) => !prev)}
        >
          Không có ai để gửi lúc này
        </button>

        {showNoOneSupport && (
          <div className="choi-support-panel" role="status">
            <p className="choi-support-panel__lead">{NO_ONE_TO_MESSAGE_LINE}</p>
            <ul className="choi-support-list">
              {supportItems.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
