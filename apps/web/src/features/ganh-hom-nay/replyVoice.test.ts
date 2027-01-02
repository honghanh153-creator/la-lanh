import { describe, expect, it } from "vitest";

import { composeReply, WANTS, WEIGHTS } from "./composeReply";
import { BACKPACK_COPY } from "./copy";
import { ITEM_CODES, itemIds, type ItemCode } from "./items";

// US-29 AC-M01 (#1586, #1623): readers said the replies all sound the same and only repeat the button they
// just pressed. These checks read the replies composeReply really returns; ackNoGuess.test.ts still holds AC-B10.
const items = ITEM_CODES.filter((code): code is Exclude<ItemCode, "unnamed"> => code !== "unnamed");
const ackOf = (code: ItemCode) => BACKPACK_COPY[itemIds(code).ack!];
// Approved copy (30.12) kept as is: rewording these two needs a new content approval, not a test.
const APPROVED_AS_IS: readonly ItemCode[] = ["someone", "compare"];
const STOCK = /cũng dễ hiểu|không riêng bạn|đáng được ghi nhận|là chuyện lớn|là chuyện thật|nhiều người/i;

describe("the reply does not sound the same for every item and does not echo the button (AC-M01)", () => {
  it("no item line uses a stock phrase shared with other items", () => {
    for (const code of items.filter((c) => !APPROVED_AS_IS.includes(c))) expect(ackOf(code), code).not.toMatch(STOCK);
  });

  it("no two item lines end the same way", () => {
    const tails = items.map((code) => ackOf(code).toLowerCase().split(/\s+/).slice(-3).join(" "));
    expect(tails.filter((tail, i) => tails.indexOf(tail) !== i)).toEqual([]);
  });

  it("the weight and closing lines do not read back the pressed button", () => {
    for (const weight of WEIGHTS) {
      for (const want of WANTS) {
        const spoken = composeReply({ items: ["exam"], weight, want }).lines.slice(1).join(" ");
        expect(spoken, `${weight}|${want}`).not.toMatch(/bạn chọn|bạn muốn|chỉ cần được nghe/i);
      }
    }
  });
});
