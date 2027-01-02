import { useState } from "react";

import {
  CAPTION_SCENES,
  DIFFERENT_CAPTIONS_REVEAL_LINE,
  renderCaptionSceneArt,
} from "./captionScenes";
import {
  buildCaptionResultSvg,
  CAPTION_RESULT_FILENAME,
  downloadCaptionSvg,
} from "./captionSvg";
import "./choi.css";

type CaptionStep =
  | "cover-p1"
  | "pick-p1"
  | "cover-p2"
  | "pick-p2"
  | "reveal"
  | "consent-cover-p1"
  | "consent-p1"
  | "consent-cover-p2"
  | "consent-p2"
  | "consent-ready"
  | "consent-declined"
  | "stopped";

export interface DifferentCaptionsProps {
  readonly onExit?: () => void;
}

export function DifferentCaptions({ onExit }: DifferentCaptionsProps) {
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [step, setStep] = useState<CaptionStep>("cover-p1");
  const [p1Caption, setP1Caption] = useState<string>("");
  const [p2Caption, setP2Caption] = useState<string>("");
  // Chỉ giữ một cờ chung cho cả hai người, không lưu ai đã từ chối.
  const [anyDeclined, setAnyDeclined] = useState<boolean>(false);

  const scene = CAPTION_SCENES[sceneIndex] ?? CAPTION_SCENES[0];
  const sceneSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" shape-rendering="crispEdges" role="img" aria-label="${scene.altText}">${renderCaptionSceneArt(scene.id)}</svg>`;
  const resultSvg =
    step === "consent-ready" ? buildCaptionResultSvg(scene, p1Caption, p2Caption) : "";

  function resetRound(): void {
    setSceneIndex(0);
    setP1Caption("");
    setP2Caption("");
    setAnyDeclined(false);
    setStep("cover-p1");
  }

  function handlePickP1(option: string): void {
    setP1Caption(option);
    setStep("cover-p2");
  }

  function handlePickP2(option: string): void {
    setP2Caption(option);
    setStep("reveal");
  }

  function handleNextScene(): void {
    if (sceneIndex + 1 >= CAPTION_SCENES.length) {
      setStep("stopped");
      return;
    }
    setSceneIndex((prev) => prev + 1);
    setP1Caption("");
    setP2Caption("");
    setAnyDeclined(false);
    setStep("cover-p1");
  }

  // Quay lại luôn tự động che màn hình để người kia không vô tình nhìn thấy lựa chọn.
  function handleBackWithCover(): void {
    setStep("cover-p1");
  }

  function handleStop(): void {
    setP1Caption("");
    setP2Caption("");
    setAnyDeclined(false);
    setStep("stopped");
  }

  function handleStartConsent(): void {
    setAnyDeclined(false);
    setStep("consent-cover-p1");
  }

  function handleConsentP1(agreed: boolean): void {
    setAnyDeclined(!agreed);
    setStep("consent-cover-p2");
  }

  function handleConsentP2(agreed: boolean): void {
    const declined = anyDeclined || !agreed;
    setAnyDeclined(declined);
    setStep(declined ? "consent-declined" : "consent-ready");
  }

  function handleDownloadResult(): void {
    if (step !== "consent-ready" || !resultSvg) return;
    downloadCaptionSvg(resultSvg, CAPTION_RESULT_FILENAME);
  }

  return (
    <section className="choi-card" aria-labelledby="captions-title">
      <header className="choi-card__header">
        <span className="choi-card__eyebrow">Hai người · Một máy · 3 phút</span>
        <h2 id="captions-title" className="choi-card__title">
          Phụ đề khác nhau
        </h2>
        <p className="choi-card__sub">
          Cảnh {sceneIndex + 1} / {CAPTION_SCENES.length} · Không điểm “hiểu nhau”, không lưu đáp án.
        </p>
      </header>

      {(step === "cover-p1" || step === "cover-p2") && (
        <div className="choi-cover" role="region" aria-label="Màn hình che trước khi chuyền máy">
          <span className="choi-cover__badge" aria-hidden="true">
            Che màn hình
          </span>
          <h3 className="choi-cover__title">
            {step === "cover-p1"
              ? "Chuyền máy cho Người 1"
              : "Chuyền máy cho Người 2"}
          </h3>
          <p className="choi-cover__hint">
            Màn hình tự che để hai bạn chọn riêng, không ảnh hưởng nhau.
          </p>
          <button
            type="button"
            className="choi-btn choi-btn--primary"
            onClick={() => setStep(step === "cover-p1" ? "pick-p1" : "pick-p2")}
          >
            {step === "cover-p1" ? "Mình là Người 1" : "Mình là Người 2"}
          </button>
        </div>
      )}

      {(step === "pick-p1" || step === "pick-p2") && (
        <div className="choi-scene-block">
          <p className="choi-scene-label">
            {step === "pick-p1" ? "Người 1 chọn phụ đề" : "Người 2 chọn phụ đề"} · {scene.title}
          </p>
          <div
            className="choi-scene-art"
            // SVG được tạo hoàn toàn nội bộ bởi renderCaptionSceneArt, không <image>.
            dangerouslySetInnerHTML={{ __html: sceneSvg }}
          />
          <div className="choi-options">
            {scene.options.map((option) => (
              <button
                key={option}
                type="button"
                className="choi-btn choi-btn--option"
                onClick={() => (step === "pick-p1" ? handlePickP1(option) : handlePickP2(option))}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="choi-action-row">
            <button type="button" className="choi-btn choi-btn--ghost" onClick={handleBackWithCover}>
              Quay lại
            </button>
            <button type="button" className="choi-btn choi-btn--link" onClick={handleStop}>
              Dừng
            </button>
          </div>
        </div>
      )}

      {step === "reveal" && (
        <div className="choi-scene-block">
          <p className="choi-scene-label">{scene.title}</p>
          <div
            className="choi-scene-art"
            dangerouslySetInnerHTML={{ __html: sceneSvg }}
          />
          <div className="choi-caption-pair">
            <div className="choi-caption-box">
              <span className="choi-caption-box__who">Người 1</span>
              <p className="choi-caption-box__text">{p1Caption}</p>
            </div>
            <div className="choi-caption-box choi-caption-box--two">
              <span className="choi-caption-box__who">Người 2</span>
              <p className="choi-caption-box__text">{p2Caption}</p>
            </div>
          </div>
          <p className="choi-reveal-line">{DIFFERENT_CAPTIONS_REVEAL_LINE}</p>

          <div className="choi-action-row">
            <button type="button" className="choi-btn choi-btn--primary" onClick={handleNextScene}>
              {sceneIndex + 1 < CAPTION_SCENES.length ? "Cảnh tiếp theo" : "Kết thúc ván"}
            </button>
            <button type="button" className="choi-btn choi-btn--ghost" onClick={handleStartConsent}>
              Lưu ảnh kết quả
            </button>
          </div>
          <div className="choi-action-row">
            <button type="button" className="choi-btn choi-btn--ghost" onClick={handleBackWithCover}>
              Quay lại
            </button>
            <button type="button" className="choi-btn choi-btn--link" onClick={handleStop}>
              Dừng
            </button>
          </div>
        </div>
      )}

      {(step === "consent-cover-p1" || step === "consent-cover-p2") && (
        <div className="choi-cover" role="region" aria-label="Màn hình che trước khi xác nhận ảnh">
          <span className="choi-cover__badge" aria-hidden="true">
            Che màn hình
          </span>
          <h3 className="choi-cover__title">
            {step === "consent-cover-p1"
              ? "Chuyền máy cho Người 1 xác nhận"
              : "Chuyền máy cho Người 2 xác nhận"}
          </h3>
          <p className="choi-cover__hint">
            Mỗi người tự bấm đồng ý khi cầm máy. Chỉ cần một người không đồng ý, sẽ không tạo ảnh.
          </p>
          <button
            type="button"
            className="choi-btn choi-btn--primary"
            onClick={() => setStep(step === "consent-cover-p1" ? "consent-p1" : "consent-p2")}
          >
            Mình đã cầm máy
          </button>
        </div>
      )}

      {(step === "consent-p1" || step === "consent-p2") && (
        <div className="choi-scene-block">
          <h3 className="choi-cover__title">
            Bạn có đồng ý tạo ảnh kết quả cảnh này không?
          </h3>
          <p className="choi-cover__hint">
            Ảnh chỉ gồm hình pixel và hai dòng phụ đề. Không lưu tên, không điểm số, không đường dẫn.
          </p>
          <div className="choi-action-row">
            <button
              type="button"
              className="choi-btn choi-btn--primary"
              onClick={() =>
                step === "consent-p1" ? handleConsentP1(true) : handleConsentP2(true)
              }
            >
              Đồng ý
            </button>
            <button
              type="button"
              className="choi-btn choi-btn--ghost"
              onClick={() =>
                step === "consent-p1" ? handleConsentP1(false) : handleConsentP2(false)
              }
            >
              Không đồng ý
            </button>
          </div>
        </div>
      )}

      {step === "consent-declined" && (
        <div className="choi-empty" role="status">
          <p>Không tạo ảnh lần này vì chưa có đủ sự đồng ý của cả hai.</p>
          <button type="button" className="choi-btn choi-btn--primary" onClick={handleNextScene}>
            {sceneIndex + 1 < CAPTION_SCENES.length ? "Sang cảnh tiếp" : "Chơi lại từ đầu"}
          </button>
        </div>
      )}

      {step === "consent-ready" && (
        <div className="choi-scene-block">
          <div
            className="choi-svg-preview"
            aria-label="Xem trước ảnh Phụ đề khác nhau"
            dangerouslySetInnerHTML={{ __html: resultSvg }}
          />
          <div className="choi-action-row">
            <button type="button" className="choi-btn choi-btn--primary" onClick={handleDownloadResult}>
              Tải ảnh
            </button>
            <button type="button" className="choi-btn choi-btn--ghost" onClick={handleNextScene}>
              Cảnh tiếp theo
            </button>
          </div>
        </div>
      )}

      {step === "stopped" && (
        <div className="choi-empty" role="status">
          <p>Đã dừng ván. Không có đáp án nào được lưu lại.</p>
          <div className="choi-action-row">
            <button type="button" className="choi-btn choi-btn--primary" onClick={resetRound}>
              Chơi lại
            </button>
            {onExit && (
              <button type="button" className="choi-btn choi-btn--ghost" onClick={onExit}>
                Đóng
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
