import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { NO_WINDOW_REASON, NO_WINDOW_REASON_CODE, noWindowReasonText } from "./noWindowReasonCopy";

type Entry = { id: string; text: string; category: string; status: string; digest?: string };
const registry = JSON.parse(
  readFileSync(resolve(__dirname, "../../../../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };

describe("no-window reason copy mirrors the registry (#1117 AC2)", () => {
  const entry = registry.entries.find((item) => item.id === NO_WINDOW_REASON.id);

  it("has the registry text, as plain reading copy, and is approved here only once the registry approves it", () => {
    expect(entry, NO_WINDOW_REASON.id).toBeDefined();
    expect(entry?.text).toBe(NO_WINDOW_REASON.text);
    expect(entry?.category).toBe("reading");
    const approved = entry?.status === "approved"
      && entry.digest === createHash("sha256").update(NO_WINDOW_REASON.text.normalize("NFC")).digest("hex");
    expect(NO_WINDOW_REASON.approved).toBe(approved);
  });

  it("names the code the API contract sends", () => {
    const contract = readFileSync(resolve(__dirname, "../../../../../packages/contracts/src/v1.ts"), "utf8");
    expect(contract).toContain(`"${NO_WINDOW_REASON_CODE}"`);
  });

  it("returns the sentence only for this reason and only while approved", () => {
    const expected = NO_WINDOW_REASON.approved ? NO_WINDOW_REASON.text : null;
    expect(noWindowReasonText(NO_WINDOW_REASON_CODE)).toBe(expected);
    for (const other of ["ambiguous_sun", "incomplete_natal_chart", "missing_sun", "legacy_row", null, undefined]) {
      expect(noWindowReasonText(other)).toBeNull();
    }
  });

  it("states no certainty, no demand for a birth time and no technical cause", () => {
    expect(NO_WINDOW_REASON.text).not.toMatch(/chắc chắn|nhất định|sẽ xảy ra|phải nhập|bắt buộc|bạn phải|múi giờ|khoảng giờ/i);
  });
});
