import { renderCaptionSceneArt, type CaptionScene } from "./captionScenes";

export const CAPTION_RESULT_FILENAME = "la-lanh-phu-de.svg";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Tạo ảnh kết quả S6 thuần SVG (chỉ gồm cảnh pixel + hai phụ đề cạnh nhau).
 * Không tên người chơi, không điểm hiểu nhau, không URL.
 */
export function buildCaptionResultSvg(
  scene: CaptionScene,
  playerOneCaption: string,
  playerTwoCaption: string,
): string {
  const p1Lines = wrapLines(playerOneCaption, 18)
    .map(
      (line, index) =>
        `<text x="196" y="${540 + index * 28}" text-anchor="middle" fill="#fff5df" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="20" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join("");

  const p2Lines = wrapLines(playerTwoCaption, 18)
    .map(
      (line, index) =>
        `<text x="524" y="${540 + index * 28}" text-anchor="middle" fill="#fff5df" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="20" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720" role="img" aria-label="Ảnh Phụ đề khác nhau">`,
    `  <rect width="720" height="720" fill="#1d0829"/>`,
    `  <rect x="28" y="28" width="664" height="664" fill="#2a103b" stroke="#c693ed" stroke-width="5"/>`,
    `  <text x="360" y="76" text-anchor="middle" fill="#d8fa19" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="26" font-weight="900">PHỤ ĐỀ KHÁC NHAU</text>`,
    `  <text x="360" y="106" text-anchor="middle" fill="#d2c1d8" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="16" font-weight="600">${escapeXml(scene.title)}</text>`,
    `  <g transform="translate(80, 128) scale(1.75)" shape-rendering="crispEdges">`,
    renderCaptionSceneArt(scene.id),
    `  </g>`,
    `  <rect x="64" y="472" width="264" height="148" fill="#180722" stroke="#c693ed" stroke-width="3"/>`,
    `  <text x="196" y="504" text-anchor="middle" fill="#c693ed" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="16" font-weight="800">NGƯỜI 1</text>`,
    p1Lines,
    `  <rect x="392" y="472" width="264" height="148" fill="#180722" stroke="#5fd3a4" stroke-width="3"/>`,
    `  <text x="524" y="504" text-anchor="middle" fill="#5fd3a4" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="16" font-weight="800">NGƯỜI 2</text>`,
    p2Lines,
    `  <text x="360" y="660" text-anchor="middle" fill="#d2c1d8" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="15" font-weight="600">Lá Lành · Hai góc nhìn cho cùng một cảnh</text>`,
    `</svg>`,
  ].join("\n");
}

export function downloadCaptionSvg(svgContent: string, filename = CAPTION_RESULT_FILENAME): void {
  if (typeof window === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return;
  }
  const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
