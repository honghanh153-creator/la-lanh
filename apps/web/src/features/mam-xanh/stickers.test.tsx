import { fireEvent, render, screen, within } from "@testing-library/react";

import { PIXEL_MOVES } from "../../shared/ui/companion/pixel/moves";
import { StickerPicker } from "./StickerPicker";
import { STICKER_FORBIDDEN_PATTERNS, renderStickerSvg } from "./stickerExport";
import { PIXEL_STICKERS, stickersForSlot } from "./stickers";

const MOVE_BY_ID = new Map(PIXEL_MOVES.map((move) => [move.id, move]));
const ALLOWED_GROUPS = new Set(["vui", "nhay", "ngoi-cung", "tu-hong-viec"]);

describe("24 Pixel stickers & SVG export safety", () => {
  it("contains exactly 24 stickers with unique IDs and safe moves (no luom)", () => {
    expect(PIXEL_STICKERS).toHaveLength(24);
    expect(new Set(PIXEL_STICKERS.map((sticker) => sticker.id)).size).toBe(24);
    expect(PIXEL_STICKERS.some((sticker) => sticker.moveId === "luom")).toBe(false);

    for (const sticker of PIXEL_STICKERS) {
      const move = MOVE_BY_ID.get(sticker.moveId);
      expect(move, `${sticker.id} references missing move ${sticker.moveId}`).toBeDefined();
      expect(ALLOWED_GROUPS.has(move!.group), `${sticker.id} uses disallowed group ${move!.group}`).toBe(true);
      expect(sticker.frameIndex).toBeGreaterThanOrEqual(0);
      expect(sticker.frameIndex).toBeLessThan(move!.frames.length);
      expect(sticker.slots.length).toBeGreaterThan(0);
    }
  });

  it("exports pure <path>-only SVGs with zero <image>, URLs, mood, zodiac, birth date, or personal data", () => {
    for (const sticker of PIXEL_STICKERS) {
      const svg = renderStickerSvg(sticker);
      expect(svg).toContain("<svg ");
      expect(svg).toContain("<path ");
      expect(svg).not.toMatch(/<rect\b|<circle\b|<ellipse\b|<polygon\b/i);
      for (const pattern of STICKER_FORBIDDEN_PATTERNS) {
        expect(svg, `${sticker.id} leaked ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("leak scanner catches forbidden content (negative controls)", () => {
    const leaks = [
      '<svg><image href="x.png"/></svg>',
      '<svg><text>https://example.com</text></svg>',
      '<svg><text>mood: 2</text></svg>',
      '<svg><text>Bạch Dương hôm nay</text></svg>',
      '<svg><text>birthDate 2001-01-01</text></svg>',
      '<svg><text>userName: Minh</text></svg>',
    ];
    for (const leaked of leaks) {
      expect(STICKER_FORBIDDEN_PATTERNS.some((pattern) => pattern.test(leaked)), leaked).toBe(true);
    }
  });

  it("populates all three ready-to-wire slots", () => {
    expect(stickersForSlot("task-done").length).toBeGreaterThan(0);
    expect(stickersForSlot("play").length).toBeGreaterThan(0);
    expect(stickersForSlot("tap-la").length).toBeGreaterThan(0);
  });
});

describe("StickerPicker", () => {
  it("filters by slot, previews selection, and exports pure SVG on confirm", () => {
    const onExport = vi.fn();
    render(<StickerPicker slot="task-done" onExport={onExport} />);

    const group = screen.getByRole("group", { name: "Danh sách sticker" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons).toHaveLength(stickersForSlot("task-done").length);

    fireEvent.click(buttons[1]);
    expect(buttons[1]).toHaveAttribute("aria-pressed", "true");

    const expected = stickersForSlot("task-done")[1];
    const saveBtn = screen.getByRole("button", { name: `Lưu sticker ${expected.text}` });
    fireEvent.click(saveBtn);

    expect(onExport).toHaveBeenCalledTimes(1);
    const [svg, sticker] = onExport.mock.calls[0] as [string, typeof expected];
    expect(sticker.id).toBe(expected.id);
    expect(svg).toContain(expected.text);
    expect(svg).not.toMatch(/<image\b|https?:\/\//i);
  });
});
