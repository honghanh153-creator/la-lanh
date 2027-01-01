import { describe, expect, it } from "vitest";

import { QUICK_HIDE_ON, quickHideOn } from "./flag";

describe("Che nhanh is off (US-28 AC-CN16)", () => {
  it("keeps the flag false", () => {
    expect(QUICK_HIDE_ON).toBe(false);
    expect(quickHideOn()).toBe(false);
  });
});
