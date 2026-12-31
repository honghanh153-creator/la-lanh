import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { composeReply, itemSets, WANTS, WEIGHTS, type ComposedReply } from "./composeReply";
import { BACKPACK_COPY } from "./copy";

/**
 * US-29 AC-B11: every sentence a reply can show is checked against the red-line list
 * (docs/content/learn-red-lines.md) and the banned words, including the ones composeReply.test.ts
 * does not read: the offer heading and labels, the template's way out and the "be heard" path.
 *
 * The red-line check knows only the listed wordings (ignoring case, spacing and punctuation), as
 * the Học guard in apps/api/app/domains/content/learn_red_lines.py does. Whether a new sentence
 * crosses a line in meaning stays with the Codex review of the copy.
 */
const redLines = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/learn_red_lines.json"), "utf8"),
) as { version: string; lines: { line: number; blocked: string[] }[] };

const fold = (text: string): string =>
  ` ${text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

const BLOCKED = redLines.lines.flatMap(({ line, blocked }) => blocked.map((sentence) => ({ line, sentence: fold(sentence) })));

const redLineHits = (text: string): number[] => {
  const folded = fold(text);
  return BLOCKED.filter(({ sentence }) => folded.includes(sentence)).map(({ line }) => line);
};

/** Same list as composeReply.test.ts: forecasts, pushing, blaming, medical and fate words. */
const FORBIDDEN =
  /(sẽ ổn|sắp qua|rồi sẽ|nhất định|chắc chắn|bạn nên|nên làm|cần phải|bạn phải|hãy phải|chẩn đoán|trầm cảm|lo âu|thuốc|bệnh|định mệnh|Lá vẫn ở đây|đừng lo)/i;

const sentences = (reply: ComposedReply): string[] => [
  ...reply.lines,
  ...(reply.offerHeading ? [reply.offerHeading] : []),
  ...reply.offers.flatMap((offer) => [offer.label, offer.text]),
  ...(reply.template ? [reply.template.text] : []),
  ...(reply.template?.exit ? [reply.template.exit] : []),
  ...(reply.listener ? [reply.listener.button, reply.listener.sentence, reply.listener.nobody] : []),
  reply.truth,
];

/** Every distinct sentence any pick, weight, want and "Đổi việc khác" turn can produce. */
function everySentence(): Set<string> {
  const all = new Set<string>();
  for (const items of itemSets()) {
    for (const weight of WEIGHTS) {
      for (const want of WANTS) {
        for (let variant = 0; variant < items.length; variant += 1) {
          for (const text of sentences(composeReply({ items, weight, want, variant }))) all.add(text);
        }
      }
    }
  }
  return all;
}

describe("US-29 replies against the red lines (AC-B11)", () => {
  it("reads the thirteen listed lines and catches each one however it is typed", () => {
    expect(redLines.version).toBe("learn-red-lines/v1");
    expect(redLines.lines.map((l) => l.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    for (const { line, blocked } of redLines.lines) {
      expect(blocked.length).toBeGreaterThan(0);
      for (const sentence of blocked) {
        expect(redLineHits(`Lá nói:  ${sentence.toUpperCase().replace(/[.,]/g, " …")}`)).toContain(line);
      }
    }
  });

  it("no sentence of any reply has a blocked wording or a banned word", () => {
    const all = everySentence();
    expect(all.size).toBeGreaterThan(100);
    for (const text of all) {
      expect(text.trim()).not.toBe("");
      expect(redLineHits(text), text).toEqual([]);
      expect(FORBIDDEN.test(text), text).toBe(false);
    }
  });

  it("no backpack sentence in the copy table has a blocked wording, buttons included", () => {
    for (const [id, entry] of Object.entries(BACKPACK_COPY)) {
      expect(redLineHits(entry), id).toEqual([]);
    }
  });
});
