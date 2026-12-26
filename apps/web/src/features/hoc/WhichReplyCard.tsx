import { useMemo, useState } from "react";

import { HOC_UI_COPY } from "./copy";
import {
  buildWhichReplyBundle,
  WHICH_REPLY_SCENARIOS,
} from "./whichReplySvg";

function downloadSvg(svg: string, filename: string): void {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Pure pixel SVG preview & download component for "Bạn đáp câu nào?" (2 cards).
 * Never reveals which course the sender is studying and uses neutral filenames.
 */
export function WhichReplyCard() {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const scenario = WHICH_REPLY_SCENARIOS[scenarioIndex] ?? WHICH_REPLY_SCENARIOS[0];

  const bundle = useMemo(() => buildWhichReplyBundle(scenario), [scenario]);

  const card1Src = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(bundle.card1Svg)}`,
    [bundle.card1Svg],
  );
  const card2Src = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(bundle.card2Svg)}`,
    [bundle.card2Svg],
  );

  return (
    <section className="hoc-card hoc-share-section" aria-labelledby="hoc-share-heading">
      <div className="hoc-share-header">
        <div>
          <span className="hoc-pill">2 ảnh chia sẻ trung tính</span>
          <h2 id="hoc-share-heading" className="hoc-section-title">
            {HOC_UI_COPY.shareCardHeading}
          </h2>
          <p className="hoc-muted">{HOC_UI_COPY.shareCardIntro}</p>
        </div>
        <button
          type="button"
          className="hoc-btn hoc-btn-secondary hoc-btn-compact"
          onClick={() =>
            setScenarioIndex((current) => (current + 1) % WHICH_REPLY_SCENARIOS.length)
          }
        >
          Đổi tình huống
        </button>
      </div>

      <div className="hoc-share-grid">
        <figure className="hoc-share-figure">
          <img
            src={card1Src}
            alt="Thẻ 1: tình huống trò chuyện với hai câu đáp A và B"
            className="hoc-share-img"
            width={360}
            height={450}
          />
          <figcaption className="hoc-share-caption">
            <span>Thẻ 1 · {bundle.card1Filename}</span>
            <button
              type="button"
              className="hoc-btn hoc-btn-secondary hoc-btn-full"
              onClick={() => downloadSvg(bundle.card1Svg, bundle.card1Filename)}
            >
              {HOC_UI_COPY.downloadCard1Btn}
            </button>
          </figcaption>
        </figure>

        <figure className="hoc-share-figure">
          <img
            src={card2Src}
            alt="Thẻ 2: lời giải gợi ý và hình Lá pixel"
            className="hoc-share-img"
            width={360}
            height={450}
          />
          <figcaption className="hoc-share-caption">
            <span>Thẻ 2 · {bundle.card2Filename}</span>
            <button
              type="button"
              className="hoc-btn hoc-btn-primary hoc-btn-full"
              onClick={() => downloadSvg(bundle.card2Svg, bundle.card2Filename)}
            >
              {HOC_UI_COPY.downloadCard2Btn}
            </button>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
