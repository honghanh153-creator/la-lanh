import { describe, expect, it } from "vitest";

import { composeReply } from "./composeReply";
import { BACKPACK_COPY } from "./copy";
import { ITEM_CODES, itemIds, type ItemCode } from "./items";

// US-29 AC-B10 (Codex on #1588): the line that answers a picked item may only speak of the item the reader
// pressed. It may not say what the reader has or has not done, what they wait for, what it does to their sleep,
// meals or work, or why. The check is on the form of the sentence, since a test cannot read minds: the line
// must name the item, state no cause or condition, and carry none of the circumstance words the first draft used.
const STEM: Record<Exclude<ItemCode, "unnamed">, RegExp> = {
  coursework: /đồ án/i,
  exam: /thi/i,
  job_search: /tìm việc/i,
  shift_work: /ca làm/i,
  boss_pressure: /chỗ làm/i,
  side_job: /làm thêm/i,
  tuition: /học phí/i,
  month_end: /cuối tháng/i,
  family_money: /gửi về nhà/i,
  parents_expect: /bố mẹ/i,
  stay_or_leave: /về quê/i,
  tense_home: /trong nhà/i,
  unsaid: /chưa dám nói/i,
  someone: /một người/i,
  roommates: /phòng trọ/i,
  compare: /so mình/i,
  tired_body: /cơ thể/i,
};

// Words that put a circumstance, a state or a cause on the reader. "thì/nếu/khi/vì/nên" make a sentence
// that is true only for some readers; the rest are the details Codex found in the first draft.
const CONDITION = /(^|\s)(thì|nếu|khi|vì|bởi|nên|mà|càng|hễ)(\s|,|$)/i;
const GUESSED = /dở|chưa ôn|ôn |ngợp|chờ|trả lời|nản|ăn |ngủ|xáo trộn|giục|giao dồn|hạn|đóng|từng khoản|có tiền|đắn đo|chưa đủ|mong nhiều|tiếc|lâu|lơ đãng|đi nhanh|chậm|khó yên|khó thả|thoải mái|mỏi|việc nhỏ|giấu|một mình|mất công|ít/i;

const items = ITEM_CODES.filter((code): code is Exclude<ItemCode, "unnamed"> => code !== "unnamed");
const ackOf = (code: Exclude<ItemCode, "unnamed">) => BACKPACK_COPY[itemIds(code).ack!];

describe("the line that answers a picked item does not guess (AC-B10)", () => {
  it("has a rule for every item", () => {
    expect(Object.keys(STEM).sort()).toEqual([...items].sort());
  });

  it.each(items)("%s: names the item and nothing more than the pick", (code) => {
    const line = ackOf(code);
    expect(line, "names the picked item").toMatch(STEM[code]);
    expect(line, "states no condition or cause").not.toMatch(CONDITION);
    expect(line, "carries no circumstance of its own").not.toMatch(GUESSED);
    expect(line.split(/\s+/).length, "short").toBeLessThanOrEqual(14);
  });

  it("the small things new in this change do not assume a stuck spot or a state either", () => {
    expect(BACKPACK_COPY["web.backpack.item.coursework.light"]).not.toMatch(/bí|đang/);
  });

  it("every reply shows the line of the item whose small thing is shown, and no other item's line", () => {
    for (const code of items) {
      const reply = composeReply({ items: [code], weight: "heavy", want: "listen" });
      expect(reply.lines).toContain(ackOf(code));
      expect(reply.lines.filter((line) => items.some((other) => other !== code && line === ackOf(other)))).toEqual([]);
    }
  });
});
