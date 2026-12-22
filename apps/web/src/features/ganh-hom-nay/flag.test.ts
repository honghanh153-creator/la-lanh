import { describe, expect, it } from "vitest";

import { GANH_HOM_NAY_ON, GHIM_BA_LO_ON } from "./flag";

describe("US-29 switches (AC-B01, AC-P01)", () => {
  it("are off: built and kept off until the owner decides", () => {
    expect(GANH_HOM_NAY_ON).toBe(false);
    expect(GHIM_BA_LO_ON).toBe(false);
  });
});
