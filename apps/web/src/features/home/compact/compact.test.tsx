import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AppNav } from "../../../shared/ui/AppNav";
import { REST_SUPPORT_LINE } from "./copy";
import { HOME_COMPACT_ON } from "./flag";

// US-27 AC-HG01: built and kept off until the owner releases it.
describe("compact Trang chủ is off", () => {
  it("keeps the flag false", () => {
    expect(HOME_COMPACT_ON).toBe(false);
  });

  it("refuses to be on while the rest page has no approved support line (owner-release-check)", () => {
    if (HOME_COMPACT_ON) expect(REST_SUPPORT_LINE).not.toBeNull();
  });

  it("keeps the bottom bar as it was", () => {
    render(<MemoryRouter><AppNav /></MemoryRouter>);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Hôm nay", "Khám phá", "Hợp gu", "Mình"]);
  });
});
