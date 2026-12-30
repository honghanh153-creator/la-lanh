import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LENS_CARDS_COPY, lensCardsCopyEntries, lensCardsCopyReady } from "./lensCardsCopy";

type Entry = { id: string; category: string; text: string; status: string; approver?: string; digest?: string };
const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));

/** An entry here may say `approved` only when the registry holds an approval signed for exactly this sentence. */
function registryApproves(id: string, text: string): boolean {
  const entry = byId.get(id);
  return entry?.status === "approved" && Boolean(entry.approver) && entry.digest === createHash("sha256").update(text).digest("hex");
}

describe("US-30 lens cards copy (AC-LC-10)", () => {
  it("every sentence is in the registry with this exact text, and says approved only when the registry signed it", () => {
    expect(lensCardsCopyEntries(LENS_CARDS_COPY).map((item) => item.id)).toEqual([
      "web.lens-cards.heading", "web.lens-cards.rest", "web.lens-cards.people",
      "web.lens-cards.work", "web.lens-cards.note", "web.lens-cards.other",
      "web.lens-cards.same",
    ]);
    for (const item of lensCardsCopyEntries(LENS_CARDS_COPY)) {
      const registered = byId.get(item.id);
      expect(registered, `${item.id} is in the registry`).toBeDefined();
      expect(registered?.text, `${item.id} text`).toBe(item.text);
      expect(registered?.category, `${item.id} category`).toBe("reading");
      expect(item.approved, `${item.id} approved`).toBe(registryApproves(item.id, item.text));
    }
  });

  it("the cards are not offered while any sentence is pending", () => {
    expect(lensCardsCopyReady({ ...LENS_CARDS_COPY, note: { ...LENS_CARDS_COPY.note, approved: false } })).toBe(false);
    expect(lensCardsCopyReady(LENS_CARDS_COPY)).toBe(lensCardsCopyEntries(LENS_CARDS_COPY).every((entry) => entry.approved));
  });

  it("no sentence promises to guess the future (R15: plain, no poetry)", () => {
    for (const item of lensCardsCopyEntries(LENS_CARDS_COPY)) {
      expect(item.text).not.toMatch(/tương lai sẽ|định mệnh|số phận/i);
    }
  });
});
