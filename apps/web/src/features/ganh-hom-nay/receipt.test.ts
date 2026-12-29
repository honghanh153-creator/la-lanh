import { describe, expect, it } from "vitest";

import { BACKPACK_COPY } from "./copy";
import { ITEM_CODES, itemIds } from "./items";
import { buildReceiptSvg, EMPTY_RECEIPT, itemLine, RECEIPT_FILE_NAME, receiptAlt, receiptLines } from "./receipt";

const shortOf = (code: (typeof ITEM_CODES)[number]) => BACKPACK_COPY[itemIds(code).short];
const textNodes = (svg: string) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

describe("US-29 'Hóa đơn hôm nay' picture (AC-B31, AC-B32)", () => {
  it("by default holds only the three general lines: no item, no weight, no want, no date", () => {
    for (const items of [["coursework", "month_end"], ["tense_home"], ["unnamed"]] as const) {
      const lines = receiptLines(items, "heavy", EMPTY_RECEIPT);
      expect(lines).toEqual([
        BACKPACK_COPY["web.backpack.receipt.title"],
        BACKPACK_COPY["web.backpack.receipt.carried"],
        BACKPACK_COPY["web.backpack.receipt.note"],
      ]);
      const everything = [...lines, receiptAlt(lines), ...textNodes(buildReceiptSvg(lines))].join(" ").toLocaleLowerCase("vi-VN");
      for (const code of ITEM_CODES) expect(everything).not.toContain(shortOf(code));
      expect(everything).not.toMatch(/nặng|nhẹ|\d/);
    }
  });

  it("adds a line about the reader's own situation only for the item they switched on", () => {
    const lines = receiptLines(["coursework", "month_end"], "heavy", { shownItems: ["coursework"], done: false });
    expect(lines).toContain("Đồ án ..... nặng");
    expect(lines.join(" ")).not.toContain("tiền cuối tháng");
    expect(itemLine("month_end", "too_heavy")).toBe("Tiền cuối tháng ..... nặng quá");
  });

  it("shows 'đã làm' only after the reader presses it, and never a made-up one", () => {
    expect(receiptLines(["exam"], "light", EMPTY_RECEIPT).join(" ")).not.toContain("Đã làm");
    expect(receiptLines(["exam"], "light", { shownItems: [], done: true })).toContain(BACKPACK_COPY["web.backpack.receipt.done"]);
  });

  it("has a fixed file name that says nothing about the reader", () => {
    expect(RECEIPT_FILE_NAME).toBe("la-lanh-hoa-don.png");
  });

  it("escapes markup and keeps every line inside the picture", () => {
    const svg = buildReceiptSvg(["HÓA ĐƠN", "<script>x</script> & \"y\""]);
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toMatch(/^<svg [^>]*width="1080" height="1350"/);
  });
});
