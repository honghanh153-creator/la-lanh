import { describe, expect, it } from "vitest";

import {
  buildWhichReplyBundle,
  WHICH_REPLY_SCENARIOS,
} from "./whichReplySvg";

describe("whichReplySvg ('Bạn đáp câu nào?' 2 cards)", () => {
  it("produces 2 valid pixel SVG cards with neutral filenames", () => {
    for (const scenario of WHICH_REPLY_SCENARIOS) {
      const bundle = buildWhichReplyBundle(scenario);
      expect(bundle.card1Filename).toBe("la-lanh-the-hoc-1.svg");
      expect(bundle.card2Filename).toBe("la-lanh-the-hoc-2.svg");
      expect(bundle.card1Svg.startsWith("<svg")).toBe(true);
      expect(bundle.card1Svg.endsWith("</svg>")).toBe(true);
      expect(bundle.card2Svg.startsWith("<svg")).toBe(true);
      expect(bundle.card2Svg.endsWith("</svg>")).toBe(true);
      expect(bundle.card2Svg).toContain('shape-rendering="crispEdges"');
    }
  });

  it("never discloses course name, personal data, mood, zodiac, or URL", () => {
    const forbidden = [
      /tán crush/i,
      /tự tin hơn/i,
      /kết bạn ở chỗ mới/i,
      /mình đang học/i,
      /learn\./i,
      /https?:\/\//i,
      /cung hoàng đạo/i,
      /sao thủy/i,
      /tâm trạng/i,
      /r-0[12]/i,
    ];

    for (const scenario of WHICH_REPLY_SCENARIOS) {
      const bundle = buildWhichReplyBundle(scenario);
      const card1Body = bundle.card1Svg.replace('xmlns="http://www.w3.org/2000/svg"', "");
      const card2Body = bundle.card2Svg.replace('xmlns="http://www.w3.org/2000/svg"', "");
      for (const pattern of forbidden) {
        expect(card1Body).not.toMatch(pattern);
        expect(card2Body).not.toMatch(pattern);
      }
    }
  });
});
