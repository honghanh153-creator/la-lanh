import type { ShortStoryItem, StoryFrame, StorySceneKey } from "./stories";

export const STORY_FRAME_FILENAME = "la-lanh-truyen-khung.svg";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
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
 * Minh họa pixel thuần SVG (chỉ dùng rect/path), không <image>.
 */
export function renderStorySceneArt(sceneKey: StorySceneKey): string {
  const commonRoom = [
    `<rect x="0" y="0" width="320" height="180" fill="#210d30"/>`,
    `<rect x="0" y="132" width="320" height="48" fill="#160721"/>`,
  ];

  switch (sceneKey) {
    case "desk-phone":
      return [
        ...commonRoom,
        `<rect x="28" y="24" width="76" height="58" fill="#0f0517" stroke="#c693ed" stroke-width="4"/>`,
        `<rect x="78" y="34" width="12" height="12" fill="#fff5df"/>`,
        `<rect x="128" y="96" width="160" height="12" fill="#6b4b3e"/>`,
        `<rect x="148" y="108" width="12" height="36" fill="#4f352b"/>`,
        `<rect x="256" y="108" width="12" height="36" fill="#4f352b"/>`,
        `<rect x="176" y="64" width="52" height="32" fill="#432864"/>`,
        `<rect x="180" y="68" width="44" height="24" fill="#7be0b8"/>`,
        `<rect x="242" y="82" width="18" height="14" fill="#d8fa19"/>`,
        `<rect x="116" y="62" width="24" height="24" fill="#ffcf9e"/>`,
        `<rect x="112" y="86" width="32" height="38" fill="#5b4b9c"/>`,
      ].join("");
    case "message-friend":
    case "two-replies":
      return [
        ...commonRoom,
        `<rect x="44" y="42" width="108" height="44" fill="#5b4b9c"/>`,
        `<rect x="56" y="56" width="84" height="8" fill="#fff5df"/>`,
        `<rect x="56" y="70" width="52" height="6" fill="#d2c1d8"/>`,
        `<rect x="168" y="68" width="108" height="44" fill="#2f7d5b"/>`,
        `<rect x="180" y="82" width="76" height="8" fill="#fff5df"/>`,
        `<rect x="180" y="96" width="44" height="6" fill="#d8fa19"/>`,
        `<rect x="74" y="114" width="20" height="20" fill="#ffcf9e"/>`,
        `<rect x="226" y="114" width="20" height="20" fill="#f3c194"/>`,
      ].join("");
    case "split-notes":
      return [
        ...commonRoom,
        `<rect x="64" y="34" width="192" height="106" fill="#fff5df"/>`,
        `<rect x="84" y="54" width="152" height="8" fill="#2f7d5b"/>`,
        `<rect x="84" y="74" width="120" height="8" fill="#5b4b9c"/>`,
        `<rect x="84" y="94" width="96" height="8" fill="#ff705f"/>`,
        `<rect x="84" y="114" width="132" height="8" fill="#d2c1d8"/>`,
        `<rect x="218" y="110" width="20" height="20" fill="#d8fa19"/>`,
      ].join("");
    case "night-rest":
      return [
        ...commonRoom,
        `<rect x="206" y="24" width="72" height="58" fill="#0f0517" stroke="#c693ed" stroke-width="4"/>`,
        `<rect x="248" y="34" width="14" height="14" fill="#fff5df"/>`,
        `<rect x="222" y="46" width="6" height="6" fill="#d8fa19"/>`,
        `<rect x="44" y="96" width="142" height="36" fill="#5b4b9c"/>`,
        `<rect x="44" y="88" width="44" height="16" fill="#fff5df"/>`,
        `<rect x="52" y="78" width="26" height="16" fill="#ffcf9e"/>`,
        `<rect x="88" y="92" width="94" height="28" fill="#2f7d5b"/>`,
      ].join("");
    case "office-door":
    case "union-desk":
      return [
        ...commonRoom,
        `<rect x="92" y="24" width="136" height="108" fill="#3b2054" stroke="#fff5df" stroke-width="4"/>`,
        `<rect x="116" y="40" width="88" height="24" fill="#d8fa19"/>`,
        `<rect x="130" y="48" width="60" height="8" fill="#180722"/>`,
        `<rect x="128" y="80" width="64" height="52" fill="#2f7d5b"/>`,
        `<rect x="176" y="102" width="8" height="8" fill="#d8fa19"/>`,
        `<rect x="54" y="78" width="22" height="22" fill="#ffcf9e"/>`,
        `<rect x="48" y="100" width="34" height="38" fill="#5b4b9c"/>`,
      ].join("");
    case "next-step-sheet":
      return [
        ...commonRoom,
        `<rect x="98" y="26" width="124" height="114" fill="#fff5df"/>`,
        `<rect x="116" y="44" width="88" height="10" fill="#1d0829"/>`,
        `<rect x="116" y="68" width="16" height="16" fill="#2f7d5b"/>`,
        `<rect x="140" y="72" width="64" height="8" fill="#5b4b9c"/>`,
        `<rect x="116" y="94" width="16" height="16" fill="#d2c1d8"/>`,
        `<rect x="140" y="98" width="56" height="8" fill="#8e79a6"/>`,
        `<rect x="116" y="118" width="16" height="12" fill="#d8fa19"/>`,
      ].join("");
    case "factory-break":
    case "locker-note":
    case "shift-swap":
      return [
        ...commonRoom,
        `<rect x="28" y="30" width="84" height="102" fill="#3b2054" stroke="#8e79a6" stroke-width="3"/>`,
        `<rect x="40" y="44" width="24" height="8" fill="#d2c1d8"/>`,
        `<rect x="78" y="44" width="24" height="8" fill="#d2c1d8"/>`,
        `<rect x="150" y="98" width="112" height="14" fill="#6b4b3e"/>`,
        `<rect x="190" y="60" width="24" height="24" fill="#f3c194"/>`,
        `<rect x="182" y="84" width="40" height="36" fill="#2f7d5b"/>`,
        `<rect x="234" y="74" width="18" height="24" fill="#d8fa19"/>`,
      ].join("");
    case "quiet-walk":
    default:
      return [
        ...commonRoom,
        `<rect x="34" y="24" width="20" height="20" fill="#fff5df"/>`,
        `<rect x="108" y="38" width="6" height="6" fill="#d8fa19"/>`,
        `<rect x="232" y="28" width="6" height="6" fill="#d8fa19"/>`,
        `<rect x="260" y="54" width="10" height="78" fill="#5b4b9c"/>`,
        `<rect x="246" y="48" width="38" height="14" fill="#d8fa19"/>`,
        `<rect x="128" y="72" width="22" height="22" fill="#f3c194"/>`,
        `<rect x="122" y="94" width="34" height="38" fill="#2f7d5b"/>`,
        `<rect x="0" y="132" width="320" height="10" fill="#432864"/>`,
      ].join("");
  }
}

/**
 * Tạo ảnh một khung truyện ngắn thuần SVG — chỉ có hình pixel hư cấu và lời dẫn truyện,
 * không có thông tin người dùng hay URL.
 */
export function buildStoryFrameSvg(story: ShortStoryItem, frame: StoryFrame): string {
  const captionLines = wrapText(frame.caption, 38);
  const lineNodes = captionLines
    .map(
      (line, index) =>
        `<text x="360" y="${472 + index * 32}" text-anchor="middle" fill="#fff5df" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="22" font-weight="600">${escapeXml(line)}</text>`,
    )
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720" role="img" aria-label="${escapeXml(frame.title)}">`,
    `  <rect width="720" height="720" fill="#1d0829"/>`,
    `  <rect x="32" y="32" width="656" height="656" fill="#2a103b" stroke="#c693ed" stroke-width="5"/>`,
    `  <text x="64" y="84" fill="#d8fa19" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="20" font-weight="800">${escapeXml(story.characterLabel)}</text>`,
    `  <text x="64" y="118" fill="#d2c1d8" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="18" font-weight="600">${escapeXml(frame.title)}</text>`,
    `  <g transform="translate(80, 148) scale(1.75)" shape-rendering="crispEdges">`,
    renderStorySceneArt(frame.sceneKey),
    `  </g>`,
    lineNodes,
    `  <text x="360" y="652" text-anchor="middle" fill="#c693ed" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="17" font-weight="700">Lá Lành · Truyện hư cấu 3 khung</text>`,
    `</svg>`,
  ].join("\n");
}

export function downloadStorySvg(svgContent: string, filename = STORY_FRAME_FILENAME): void {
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
