import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { BACKPACK_COPY, CATEGORY_OVERRIDE, type CopyId } from "./copy";
import { hasStep, ITEM_CODES, itemIds, templateOf } from "./items";

type Entry = { id: string; text: string; category: string; status: string; approver?: string; date?: string; digest?: string };

const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));

// Pending, or approved for exactly this sentence (digest = SHA-256 of the text). Anything else is refused.
function approvalProblem(entry: Entry | undefined, text: string): string | null {
  if (!entry) return "missing";
  if (entry.status === "pending") return entry.approver || entry.date || entry.digest ? "pending entry carries a record" : null;
  if (entry.status !== "approved") return `unknown status ${entry.status}`;
  if (!entry.approver || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? "")) return "approved without approver or date";
  return entry.digest === createHash("sha256").update(text).digest("hex") ? null : "approval is not for this sentence";
}

// The feature's own files, read as text: what the code can do, not only what one run did (AC-B25, AC-B26).
const sources = import.meta.glob<string>("./*.ts", { query: "?raw", import: "default", eager: true });

describe("US-29 sentences", () => {
  it("every sentence equals its registry entry, in the right category, pending or approved for that sentence", () => {
    for (const [id, text] of Object.entries(BACKPACK_COPY)) {
      const entry = byId.get(id);
      expect(entry?.text, id).toBe(text);
      expect(entry?.category, id).toBe(CATEGORY_OVERRIDE[id as CopyId] ?? "reading");
      expect(approvalProblem(entry, text), id).toBeNull();
    }
  });

  // The test above takes each category from CATEGORY_OVERRIDE, so it alone stays green if a sentence
  // is moved to "reading" in both places. These categories are what keeps a release waiting for the
  // owner (#1276 AC5): changing this list is a decision, not a refactor.
  it("keeps every release-holding sentence in its owner-only category", () => {
    expect(CATEGORY_OVERRIDE).toEqual({
      "web.backpack.exit.parents": "safety",
      "web.backpack.reply.truth": "privacy",
      "web.backpack.reply.truth_pinned": "privacy",
      "web.backpack.ui.support.line": "crisis",
      "web.backpack.ui.support.link": "crisis",
      "web.backpack.ui.support.body": "crisis",
      "web.backpack.ui.receipt.warning": "privacy",
      "web.backpack.pin.consent.device": "consent",
    });
  });

  it("the registry holds no web.backpack sentence the code does not know", () => {
    const strays = registry.entries.filter((e) => e.id.startsWith("web.backpack.") && !(e.id in BACKPACK_COPY));
    expect(strays.map((e) => e.id)).toEqual([]);
  });

  it("every item has its sentences, and a step only where the item allows one", () => {
    for (const code of ITEM_CODES) {
      const ids = itemIds(code);
      for (const id of [ids.label, ids.short, ids.light]) expect(BACKPACK_COPY, id).toHaveProperty(id);
      expect(Boolean(ids.step), `${code} step`).toBe(hasStep(code));
      if (ids.step) expect(BACKPACK_COPY).toHaveProperty(ids.step);
      expect(Boolean(ids.template), `${code} template`).toBe(Boolean(templateOf(code)));
      if (ids.template) expect(BACKPACK_COPY).toHaveProperty(ids.template);
    }
    const ownIds = new Set(ITEM_CODES.flatMap((code) => Object.values(itemIds(code)).filter(Boolean)));
    const itemKeys = Object.keys(BACKPACK_COPY).filter((k) => k.startsWith("web.backpack.item."));
    expect(itemKeys.filter((k) => !ownIds.has(k as never))).toEqual([]);
  });

  it("a ready-made sentence that points to a person always has its way out (AC-B17)", () => {
    expect(templateOf("parents_expect")?.exit).toBe("parents");
    expect(templateOf("boss_pressure")?.exit).toBe("boss");
  });

  it("sensitive and unnamed items carry no 'bước đầu thật' and no ready-made sentence (AC-B16)", () => {
    for (const code of ["tense_home", "unsaid", "tired_body", "unnamed"] as const) {
      expect(hasStep(code), code).toBe(false);
      expect(templateOf(code), code).toBeUndefined();
    }
  });

  it("touches no storage, request, URL, cookie or history (AC-B25, AC-B26)", () => {
    const forbidden = /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|navigator\.storage|caches\.|history\.|location\.|console\./;
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.endsWith(".test.ts"))
      .filter(([, text]) => forbidden.test(text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
