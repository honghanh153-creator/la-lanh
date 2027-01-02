import { describe, expect, it } from "vitest";

import compactCss from "./home-compact.css?raw";
import vitalityCss from "../home-vitality.css?raw";

// US-27 AC-HG19: with motion off (the system setting or the app's own button) the first screen and the rest page
// have no animation. The breathing circle moves only when the system allows it and the app button has not paused it;
// the day's reveal on the note card stops for either.
const inside = (css: string, header: string) => {
  const start = css.indexOf(header);
  if (start < 0) return "";
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}" && (depth -= 1) === 0) return css.slice(start, i + 1);
  }
  return "";
};

describe("Trang chủ gọn: chuyển động (HG19)", () => {
  it("the breathing circle animates only when the system allows motion", () => {
    const allowed = inside(compactCss, "@media (prefers-reduced-motion: no-preference)");
    expect(allowed).toContain("animation: rest-breath");
    const outside = compactCss.replace(allowed, "");
    expect(outside.replace(/@keyframes[\s\S]*?\n\}\n/g, "")).not.toMatch(/animation\s*:\s*(?!\s|none)/);
    expect(outside).not.toMatch(/transition\s*:/);
  });

  it("the app's motion button stops the breathing circle too", () => {
    expect(compactCss).toMatch(/\.app-shell\[data-motion="paused"\]\s+\.rest-page__breath\s*\{\s*animation:\s*none;?\s*\}/);
  });

  it("the note card reveal on the first screen stops for the system setting and for the app's button", () => {
    expect(vitalityCss).toMatch(/\.home-page\[data-home-motion="paused"\][^{]*\{\s*animation:\s*none;?\s*\}/);
    expect(inside(vitalityCss, "@media (prefers-reduced-motion: reduce)")).toMatch(/animation:\s*none\s*!important/);
  });
});
