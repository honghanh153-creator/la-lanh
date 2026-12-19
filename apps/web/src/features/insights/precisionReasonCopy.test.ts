import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PRECISION_REASONS, lockedReasonKey, precisionReasonText } from "./precisionReasonCopy";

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

  it("never describes a ready approximate-time reading as date-only (#1117 AC1, Codex round 2)", () => {
    // approxTime is chosen by the ready overview, which is a chart reading kept to what holds across the window.
    expect(PRECISION_REASONS.approxTime.text).not.toMatch(/ngày sinh/);
    expect(PRECISION_REASONS.approxTime.text).not.toMatch(/chỉ nói điều đúng|những gì không đổi|chúng/);
    // The two date-only sentences are only for the locked screen, which has no reading.
    expect(PRECISION_REASONS.notExact.text).toMatch(/chỉ đọc từ ngày sinh/);
    expect(PRECISION_REASONS.noPlace.text).toMatch(/chỉ đọc từ ngày sinh/);
  });

  it("picks the locked-screen sentence from the saved birth details only", () => {
    const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
    const none = { place_display_name: null, timezone_id: null };
    expect(lockedReasonKey(undefined)).toBeNull();
    expect(lockedReasonKey({ birth_time_mode: "exact", time_precision: "exact", ...none })).toBe("noPlace");
    expect(lockedReasonKey({ birth_time_mode: "exact", time_precision: "exact", ...place })).toBeNull();
    expect(lockedReasonKey({ birth_time_mode: "unknown", time_precision: null, ...none })).toBe("notExact");
    expect(lockedReasonKey({ birth_time_mode: "unknown", time_precision: null, ...place })).toBe("notExact");
    expect(lockedReasonKey({ birth_time_mode: "approx_window", time_precision: "approximate", ...none })).toBe("notExact");
  });
});
