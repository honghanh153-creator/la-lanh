import { WHICH_REPLY_FILENAMES } from "./copy";

/**
 * Pure pixel-art SVG generator for the 2 "Bạn đáp câu nào?" share cards (B8, B9).
 *
 * Strictly privacy-preserving:
 * - Never mentions which course the sender is studying (no "Tán crush", etc.).
 * - Never includes mood, zodiac, lesson IDs, personal data, or URLs.
 * - Export filenames are neutral: la-lanh-the-hoc-1.svg / la-lanh-the-hoc-2.svg.
 */

export interface WhichReplyScenario {
  /** Neutral internal selector key, never emitted in SVG or filename. */
  key: string;
  situationLines: readonly string[];
  optionALines: readonly string[];
  optionBLines: readonly string[];
  recommendedOption: "A" | "B";
  explanationLines: readonly string[];
  mascotLines: readonly string[];
}

export const WHICH_REPLY_SCENARIOS: readonly WhichReplyScenario[] = [
  {
    key: "r-01",
    situationLines: [
      "Bạn rủ một người bạn mới đi ăn trưa.",
      "Họ nhắn lại: \"Tuần này mình hơi bận rồi.\"",
    ],
    optionALines: ["Hỏi dồn: \"Bận gì thế? Cuối tuần", "rảnh không? Khi nào mới đi được?\""],
    optionBLines: ["\"Ừ không sao, lúc nào tiện", "thì tụi mình rủ sau nhé.\""],
    recommendedOption: "B",
    explanationLines: [
      "Câu B giữ không gian thoải mái và tôn trọng",
      "lịch riêng của người kia, không gây áp lực.",
    ],
    mascotLines: [
      "Nói rõ ý mình rồi để người kia",
      "tự chọn nhịp của họ nhé.",
    ],
  },
  {
    key: "r-02",
    situationLines: [
      "Bạn nói vấp một câu lúc thuyết trình.",
      "Xong buổi, bạn vẫn thấy hơi ngại.",
    ],
    optionALines: ["\"Mình nói dở quá, chắc cả lớp", "ai cũng nhớ mãi câu đó.\""],
    optionBLines: ["\"Mình vấp một chút thôi, phần ý", "chính vẫn nói xong rồi.\""],
    recommendedOption: "B",
    explanationLines: [
      "Mình thường để ý lỗi của chính mình",
      "kỹ hơn người nghe rất nhiều.",
    ],
    mascotLines: [
      "Nói với mình dịu như cách",
      "bạn nói với bạn thân nhé.",
    ],
  },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderLines(
  lines: readonly string[],
  x: number,
  startY: number,
  lineHeight: number,
  attrs: string,
): string {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${startY + index * lineHeight}" ${attrs}>${escapeXml(line)}</text>`,
    )
    .join("");
}

/**
 * Draws Lá as a tiny crisp pixel-art mascot using pure <rect> blocks.
 */
function renderPixelLaMascot(x: number, y: number, px = 6): string {
  // 10x10 leaf pixel matrix: '.' empty, 'd' dark edge, 'g' leaf light, 'm' mid green, 'e' eye, 'c' cheek
  const rows = [
    "....dd....",
    "...dggd...",
    "..dggggd..",
    ".dggmgggd.",
    ".dggegegd.",
    ".dgcggcgd.",
    "..dgmmgd..",
    "...dggd...",
    "....dd....",
    "....d.....",
  ];
  const palette: Readonly<Record<string, string>> = {
    d: "#274011",
    g: "#cde77f",
    m: "#9cc24d",
    e: "#1f1838",
    c: "#ffb4a6",
  };
  const rects: string[] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      const fill = palette[ch];
      if (fill) {
        rects.push(
          `<rect x="${x + c * px}" y="${y + r * px}" width="${px}" height="${px}" fill="${fill}" shape-rendering="crispEdges" />`,
        );
      }
    }
  });
  return `<g aria-label="Lá">${rects.join("")}</g>`;
}

/**
 * Generates Card 1 (Situation + Option A / Option B).
 * Dimensions: 360x450 (4:5 mobile share ratio).
 */
export function buildWhichReplyCard1Svg(scenario: WhichReplyScenario): string {
  const situationSvg = renderLines(
    scenario.situationLines,
    32,
    134,
    24,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="15" font-weight="600" fill="#1f1838"',
  );
  const optASvg = renderLines(
    scenario.optionALines,
    66,
    228,
    20,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="13.5" fill="#1f1838"',
  );
  const optBSvg = renderLines(
    scenario.optionBLines,
    66,
    316,
    20,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="13.5" fill="#1f1838"',
  );

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 450" width="360" height="450" role="img" aria-label="Bạn đáp câu nào - thẻ tình huống">',
    '<rect width="360" height="450" rx="24" fill="#f5f2f8" />',
    '<rect x="16" y="16" width="328" height="418" rx="20" fill="#ffffff" stroke="#ece6f3" stroke-width="2" />',
    '<rect x="32" y="34" width="142" height="28" rx="14" fill="#eee9fb" />',
    '<text x="48" y="53" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12" font-weight="700" fill="#4a3a8c">BẠN ĐÁP CÂU NÀO?</text>',
    '<text x="32" y="96" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="22" font-weight="700" fill="#1f1838">Thẻ 1 · Tình huống</text>',
    situationSvg,
    '<rect x="32" y="196" width="296" height="72" rx="16" fill="#f5f2f8" stroke="#dcd3ee" stroke-width="1.5" />',
    '<rect x="44" y="216" width="16" height="16" rx="4" fill="#3f3478" shape-rendering="crispEdges" />',
    '<text x="52" y="229" text-anchor="middle" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="11" font-weight="700" fill="#ffffff">A</text>',
    optASvg,
    '<rect x="32" y="284" width="296" height="72" rx="16" fill="#f5f2f8" stroke="#dcd3ee" stroke-width="1.5" />',
    '<rect x="44" y="304" width="16" height="16" rx="4" fill="#3f3478" shape-rendering="crispEdges" />',
    '<text x="52" y="317" text-anchor="middle" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="11" font-weight="700" fill="#ffffff">B</text>',
    optBSvg,
    '<rect x="32" y="378" width="296" height="36" rx="12" fill="#eaf4cf" />',
    '<text x="180" y="401" text-anchor="middle" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12.5" font-weight="600" fill="#4e6b1a">Lá Lành · Mẹo trò chuyện chung · Xem thẻ 2</text>',
    "</svg>",
  ].join("");
}

/**
 * Generates Card 2 (Answer + Lá pixel mascot + sample dialogue).
 * Dimensions: 360x450 (4:5 mobile share ratio).
 */
export function buildWhichReplyCard2Svg(scenario: WhichReplyScenario): string {
  const answerLines =
    scenario.recommendedOption === "A" ? scenario.optionALines : scenario.optionBLines;
  const answerSvg = renderLines(
    answerLines,
    46,
    170,
    22,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="14" font-weight="600" fill="#274011"',
  );
  const explanationSvg = renderLines(
    scenario.explanationLines,
    32,
    244,
    22,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="14" fill="#e2dcf5"',
  );
  const mascotSvg = renderLines(
    scenario.mascotLines,
    108,
    330,
    20,
    'font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="13.5" font-weight="500" fill="#1f1838"',
  );

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 450" width="360" height="450" role="img" aria-label="Bạn đáp câu nào - thẻ lời giải">',
    '<rect width="360" height="450" rx="24" fill="#221a4c" />',
    '<rect x="16" y="16" width="328" height="418" rx="20" fill="#3f3478" stroke="#6153ae" stroke-width="2" />',
    '<rect x="32" y="34" width="128" height="28" rx="14" fill="#cde77f" />',
    '<text x="48" y="53" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12" font-weight="700" fill="#274011">GỢI Ý CÁCH ĐÁP</text>',
    `<text x="32" y="96" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="22" font-weight="700" fill="#ffffff">Thẻ 2 · Nên chọn ${escapeXml(scenario.recommendedOption)}</text>`,
    '<rect x="32" y="122" width="296" height="84" rx="16" fill="#eaf4cf" stroke="#cde77f" stroke-width="2" />',
    '<text x="46" y="146" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12" font-weight="700" fill="#4e6b1a">CÂU GỢI Ý</text>',
    answerSvg,
    explanationSvg,
    '<rect x="32" y="294" width="296" height="84" rx="16" fill="#ffffff" />',
    renderPixelLaMascot(40, 306, 5),
    '<text x="108" y="312" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#6750b8">LÁ DIỄN</text>',
    mascotSvg,
    '<text x="180" y="408" text-anchor="middle" font-family="Be Vietnam Pro, system-ui, sans-serif" font-size="12" font-weight="600" fill="#cfc7f0">Lá Lành · Mẹo chung, không lưu dữ liệu</text>',
    "</svg>",
  ].join("");
}

export interface WhichReplyExportBundle {
  card1Filename: typeof WHICH_REPLY_FILENAMES.card1;
  card2Filename: typeof WHICH_REPLY_FILENAMES.card2;
  card1Svg: string;
  card2Svg: string;
}

export function buildWhichReplyBundle(
  scenario: WhichReplyScenario = WHICH_REPLY_SCENARIOS[0],
): WhichReplyExportBundle {
  return {
    card1Filename: WHICH_REPLY_FILENAMES.card1,
    card2Filename: WHICH_REPLY_FILENAMES.card2,
    card1Svg: buildWhichReplyCard1Svg(scenario),
    card2Svg: buildWhichReplyCard2Svg(scenario),
  };
}
