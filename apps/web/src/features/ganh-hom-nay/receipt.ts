import { escapeXml, sanitize, wrapText } from "../card/shareArt";
import { copy, type CopyId } from "./copy";
import { itemIds, type ItemCode } from "./items";
import type { Weight } from "./composeReply";

/** The saved picture's file name. Fixed: it never carries an item, a weight or a date (AC-B31). */
export const RECEIPT_FILE_NAME = "la-lanh-hoa-don.png";
export const RECEIPT_SIZE = { width: 1080, height: 1350 } as const;

export type ReceiptChoice = {
  /** Items whose line the reader switched on, one by one. Default: none. */
  shownItems: readonly ItemCode[];
  /** The "đã làm" line shows only after the reader presses [Mình đã làm]. */
  done: boolean;
};

export const EMPTY_RECEIPT: ReceiptChoice = { shownItems: [], done: false };

const capital = (text: string) => text.charAt(0).toLocaleUpperCase("vi-VN") + text.slice(1);

/** "Đồ án ..... nặng": the item's short name, dots, the weight the reader chose. */
export function itemLine(code: ItemCode, weight: Weight): string {
  const weightWord = copy(`web.backpack.weight.${weight}.label` as CopyId).toLocaleLowerCase("vi-VN");
  return `${capital(copy(itemIds(code).short))} ..... ${weightWord}`;
}

/**
 * The lines of the picture. By default exactly three general lines (title, "vài thứ", the note): no
 * item, no weight, no want, no date. A line about the reader's own situation is added only when the
 * reader switched that line on (AC-B31).
 */
export function receiptLines(items: readonly ItemCode[], weight: Weight, choice: ReceiptChoice): string[] {
  const lines = [copy("web.backpack.receipt.title"), copy("web.backpack.receipt.carried")];
  for (const code of items) if (choice.shownItems.includes(code)) lines.push(itemLine(code, weight));
  if (choice.done) lines.push(copy("web.backpack.receipt.done"));
  lines.push(copy("web.backpack.receipt.note"));
  return lines;
}

export function receiptAlt(lines: readonly string[]): string {
  return `${copy("web.backpack.ui.receipt.alt")}: ${lines.join(". ")}`;
}

/** A plain receipt-paper picture, built on the device from the lines above. Sends nothing. */
export function buildReceiptSvg(lines: readonly string[], fontCss = ""): string {
  const { width, height } = RECEIPT_SIZE;
  const margin = 96;
  const size = 46;
  const lead = 68;
  let y = 220;
  const rows: string[] = [];
  lines.forEach((raw, index) => {
    const text = sanitize(raw);
    const isTitle = index === 0;
    const fontSize = isTitle ? 64 : size;
    for (const row of wrapText(text, fontSize, isTitle ? 800 : 500, width - margin * 2)) {
      rows.push(
        `<text x="${isTitle ? width / 2 : margin}" y="${y}" font-size="${fontSize}" font-weight="${isTitle ? 800 : 500}"${isTitle ? ' text-anchor="middle"' : ""} fill="#2b2338">${escapeXml(row)}</text>`,
      );
      y += isTitle ? 96 : lead;
    }
    if (isTitle) {
      rows.push(`<line x1="${margin}" y1="${y - 40}" x2="${width - margin}" y2="${y - 40}" stroke="#2b2338" stroke-width="3" stroke-dasharray="14 12"/>`);
      y += 24;
    }
  });
  const ruleY = y + 12;
  rows.push(`<line x1="${margin}" y1="${ruleY}" x2="${width - margin}" y2="${ruleY}" stroke="#2b2338" stroke-width="3" stroke-dasharray="14 12"/>`);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
    fontCss ? `<style>${fontCss}</style>` : "",
    `<rect width="${width}" height="${height}" fill="#f6f0e4"/>`,
    `<g font-family="'Be Vietnam Pro', 'Menlo', monospace">`,
    ...rows,
    `</g>`,
    `</svg>`,
  ].join("");
}
