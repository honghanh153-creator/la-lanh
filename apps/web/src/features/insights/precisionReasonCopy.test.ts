import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PRECISION_REASONS, precisionReasonText } from "./precisionReasonCopy";

type Entry = { id: string; text: string; category: string; status: string; digest?: string };
const registry = JSON.parse(
  readFileSync(resolve(__dirname, "../../../../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };

describe("precision reason copy mirrors the registry (#1117 AC1)", () => {
  it.each(Object.entries(PRECISION_REASONS))("%s has the registry text and is shown only once approved", (_key, reason) => {
    const entry = registry.entries.find((item) => item.id === reason.id);
    expect(entry, reason.id).toBeDefined();
    expect(entry?.text).toBe(reason.text);
    // Plain reading copy: not a privacy, consent, crisis or safety sentence.
    expect(entry?.category).toBe("reading");
    const approved = entry?.status === "approved"
      && entry.digest === createHash("sha256").update(reason.text.normalize("NFC")).digest("hex");
    expect(reason.approved).toBe(approved);
  });

  it("returns nothing for an entry that is not approved", () => {
    for (const key of Object.keys(PRECISION_REASONS) as (keyof typeof PRECISION_REASONS)[]) {
      expect(precisionReasonText(key)).toBe(PRECISION_REASONS[key].approved ? PRECISION_REASONS[key].text : null);
    }
  });
});
