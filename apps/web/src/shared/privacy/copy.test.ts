// Reads the registry with Node APIs.
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { QUICK_HIDE_COPY } from "./copy";

type Entry = { id: string; text: string; category: string; status: string; approver?: string };

const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };

describe("US-28 sentences", () => {
  it("each equals its registry entry, owner-only privacy copy, pending or approved by the owner", () => {
    for (const [id, text] of Object.entries(QUICK_HIDE_COPY)) {
      const entry = registry.entries.find((e) => e.id === id);
      expect(entry?.text, id).toBe(text);
      expect(entry?.category, id).toBe("privacy");
      if (entry?.status !== "pending") expect(entry?.approver, id).toBe("owner");
    }
  });

  it("the registry holds no web.quickhide sentence the code does not know", () => {
    const strays = registry.entries.filter((e) => e.id.startsWith("web.quickhide.") && !(e.id in QUICK_HIDE_COPY));
    expect(strays.map((e) => e.id)).toEqual([]);
  });
});
