export const LA_DAM_SUMMARY_FILENAME = "la-lanh-la-dam.svg";

const GROUP_TITLES: readonly string[] = [
  "Hội phát thanh viên mèo",
  "Hội kể chuyện nhỏ",
  "Hội lật thẻ nhẹ nhàng",
  "Hội bàn trà cuối tuần",
];

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function pickNeutralGroupTitle(turnsCompleted: number): string {
  const safeIndex = Math.abs(Math.trunc(turnsCompleted)) % GROUP_TITLES.length;
  return GROUP_TITLES[safeIndex] ?? GROUP_TITLES[0] ?? "Hội kể chuyện nhỏ";
}

/**
 * Tạo ảnh tóm tắt 9:16 thuần SVG (1080×1920):
 * Không tên người chơi, không số lượt Miễn, không URL, không dữ liệu cá nhân.
 */
export function buildLaDamSummarySvg(turnsCompleted: number, customTitle?: string): string {
  const count = Math.max(0, Math.trunc(turnsCompleted));
  const title = escapeXml(customTitle ?? pickNeutralGroupTitle(count));
  const countLine = `Tối nay hội mình đã lật ${count} lá.`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920" role="img" aria-label="Ảnh tóm tắt Lá Dám">`,
    `  <rect width="1080" height="1920" fill="#1d0829"/>`,
    `  <rect x="64" y="88" width="952" height="1744" fill="#2a103b" stroke="#c693ed" stroke-width="8"/>`,
    `  <rect x="88" y="112" width="904" height="1696" fill="none" stroke="#d8fa19" stroke-width="4"/>`,
    `  <!-- Pixel deck emblem -->`,
    `  <g shape-rendering="crispEdges">`,
    `    <rect x="340" y="340" width="240" height="320" fill="#5b4b9c"/>`,
    `    <rect x="356" y="356" width="208" height="288" fill="#3a2359"/>`,
    `    <rect x="440" y="300" width="260" height="340" fill="#fff5df"/>`,
    `    <rect x="460" y="320" width="220" height="300" fill="#2f7d5b"/>`,
    `    <rect x="520" y="400" width="100" height="100" fill="#d8fa19"/>`,
    `    <rect x="540" y="420" width="20" height="20" fill="#1d0829"/>`,
    `    <rect x="580" y="420" width="20" height="20" fill="#1d0829"/>`,
    `    <rect x="540" y="460" width="60" height="16" fill="#1d0829"/>`,
    `    <rect x="520" y="376" width="24" height="24" fill="#d8fa19"/>`,
    `    <rect x="596" y="376" width="24" height="24" fill="#d8fa19"/>`,
    `    <rect x="480" y="540" width="180" height="20" fill="#fff5df"/>`,
    `    <rect x="510" y="576" width="120" height="14" fill="#d8fa19"/>`,
    `  </g>`,
    `  <text x="540" y="840" text-anchor="middle" fill="#d8fa19" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="96" font-weight="900">LÁ DÁM</text>`,
    `  <text x="540" y="930" text-anchor="middle" fill="#d2c1d8" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="38" font-weight="600">Chơi cùng hội · Một máy · 18+</text>`,
    `  <rect x="148" y="1030" width="784" height="300" fill="#180722" stroke="#d8fa19" stroke-width="4"/>`,
    `  <text x="540" y="1148" text-anchor="middle" fill="#fff5df" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="48" font-weight="700">${escapeXml(countLine)}</text>`,
    `  <text x="540" y="1238" text-anchor="middle" fill="#c693ed" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="42" font-weight="700">Danh hiệu: ${title}</text>`,
    `  <text x="540" y="1560" text-anchor="middle" fill="#d2c1d8" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="32" font-weight="500">Không lưu câu trả lời · Không lưu tên ai</text>`,
    `  <text x="540" y="1680" text-anchor="middle" fill="#fff5df" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="36" font-weight="800">LÁ LÀNH</text>`,
    `</svg>`,
  ].join("\n");
}

export function downloadLaDamSvg(svgContent: string, filename = LA_DAM_SUMMARY_FILENAME): void {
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
