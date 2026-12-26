import { PIXEL_MOVES } from "../../shared/ui/companion/pixel/moves";
import type { PixelMove } from "../../shared/ui/companion/pixel/pixelMove";
import { GRID, PALETTE, PALETTE_OPACITY, drawPose, pixelPaths, type Pose } from "../../shared/ui/companion/pixel/pixelSprite";
import type { PixelSticker } from "./stickers";

const MOVE_BY_ID = new Map<string, PixelMove>(PIXEL_MOVES.map((move) => [move.id, move]));

export const STICKER_CARD_PATH = "M24 0h192a24 24 0 0 1 24 24v232a24 24 0 0 1-24 24H24a24 24 0 0 1-24-24V24A24 24 0 0 1 24 0z";

export const STICKER_FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /<image\b/i,
  /<img\b/i,
  /<foreignObject\b/i,
  /https?:\/\//i,
  /www\./i,
  /birth[_-]?date|ngày sinh|dob/i,
  /\b(mood|cung hoàng đạo|bạch dương|kim ngưu|song tử|cự giải|sư tử|xử nữ|thiên bình|bọ cạp|nhân mã|ma kết|bảo bình|song ngư)\b/i,
  /\b(zodiac|user[_-]?name|tên người dùng|email|phone)\b/i,
];

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function findStickerMove(sticker: PixelSticker): PixelMove {
  const move = MOVE_BY_ID.get(sticker.moveId);
  if (!move) throw new Error(`Unknown sticker move: ${sticker.moveId}`);
  return move;
}

export function getStickerPose(sticker: PixelSticker): Pose {
  const move = findStickerMove(sticker);
  const clamped = Math.max(0, Math.min(move.frames.length - 1, sticker.frameIndex));
  return move.frames[clamped] ?? {};
}

/**
 * Exports a self-contained SVG string using `<path>` elements only (no `<image>`, no URLs,
 * no mood, no zodiac, no birth date, no user name, and no personal data).
 */
export function renderStickerSvg(sticker: PixelSticker): string {
  const pose = getStickerPose(sticker);
  const parts = pixelPaths(drawPose(pose));
  const paths = parts
    .map(({ colour, d }) => {
      const opacity = PALETTE_OPACITY[colour];
      const opacityAttr = opacity !== undefined ? ` fill-opacity="${opacity}"` : "";
      return `<path d="${d}" fill="${PALETTE[colour]}"${opacityAttr}/>`;
    })
    .join("");
  const caption = escapeXml(sticker.text);
  const safeBg = escapeXml(sticker.bg);
  const safeAccent = escapeXml(sticker.accent);
  const fontSize = sticker.text.length > 20 ? 13 : 16;

  return [
    `<svg viewBox="0 0 240 280" width="240" height="280" role="img" aria-label="${caption}">`,
    `<path d="${STICKER_CARD_PATH}" fill="${safeBg}"/>`,
    `<g transform="translate(36 24) scale(3.5)" shape-rendering="crispEdges" data-grid="${GRID}">${paths}</g>`,
    `<text x="120" y="236" text-anchor="middle" fill="${safeAccent}" font-family="system-ui, sans-serif" font-size="${fontSize}" font-weight="700">${caption}</text>`,
    `</svg>`,
  ].join("");
}
