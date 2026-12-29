import { describe, expect, it } from "vitest";

import { BACKPACK_COPY } from "./copy";
import { composeReply, itemSets, WANTS, WEIGHTS } from "./composeReply";
import { hasStep, isSensitive, ITEM_CODES, itemIds, templateOf, type ItemCode } from "./items";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const shortOf = (code: ItemCode) => BACKPACK_COPY[itemIds(code).short];

// Sentences the reply may never contain: forecast, pressure, diagnosis, fate, the dropped "Lá vẫn ở đây" (AC-B20, R3-4).
const FORBIDDEN =
  /(sẽ ổn|sắp qua|rồi sẽ|nhất định|chắc chắn|bạn nên|nên làm|cần phải|bạn phải|hãy phải|chẩn đoán|trầm cảm|lo âu|thuốc|bệnh|định mệnh|Lá vẫn ở đây|đừng lo)/i;

function everything() {
  const out: { items: ItemCode[]; weight: (typeof WEIGHTS)[number]; want: (typeof WANTS)[number]; variant: number }[] = [];
  for (const items of itemSets()) {
    for (const weight of WEIGHTS) {
      for (const want of WANTS) {
        for (let variant = 0; variant < items.length; variant += 1) out.push({ items, weight, want, variant });
      }
    }
  }
  return out;
}

describe("US-29 composeReply (AC-B10 to AC-B20)", () => {
  it("covers every set of 1 to 3 items, by weight and want, and none fails a check (AC-B11)", () => {
    const all = everything();
    expect(new Set(all.map((c) => c.items.join("+"))).size).toBe(17 + 136 + 680 + 1);
    for (const c of all) {
      const reply = composeReply(c);
      const label = `${c.items.join("+")}|${c.weight}|${c.want}|${c.variant}`;
      const text = [...reply.lines, ...reply.offers.map((o) => o.text), reply.template?.text ?? "", reply.truth];
      for (const line of text.filter(Boolean)) {
        expect(line.trim(), label).not.toBe("");
        expect(FORBIDDEN.test(line), `${label}: ${line}`).toBe(false);
      }
      expect(words(reply.lines.join(" ")), label).toBeLessThanOrEqual(60);
      for (const offer of reply.offers) expect(words(offer.text), label).toBeLessThanOrEqual(25);
      for (const id of reply.ids) expect(BACKPACK_COPY, label).toHaveProperty(id);
    }
  });

  it("names exactly the picked items and no other (AC-B10)", () => {
    for (const c of everything().filter((x) => x.variant === 0)) {
      const reply = composeReply(c);
      const spoken = reply.lines.join(" ");
      for (const code of ITEM_CODES) {
        if (c.items.includes(code)) expect(spoken, c.items.join("+")).toContain(shortOf(code));
        else expect(spoken, `${c.items.join("+")} must not name ${code}`).not.toContain(shortOf(code));
      }
    }
  });

  it("answers the shown item with its own line, and no two items share a line (AC-B10)", () => {
    const codes = ITEM_CODES.filter((code) => code !== "unnamed");
    const lines: string[] = codes.map((code) => BACKPACK_COPY[itemIds(code).ack!]);
    expect(new Set(lines).size).toBe(codes.length);
    for (const c of everything().filter((x) => x.items[0] !== "unnamed")) {
      const reply = composeReply(c);
      const own = BACKPACK_COPY[itemIds(c.items[c.variant % c.items.length]).ack!];
      expect(reply.lines.filter((line) => lines.includes(line)), c.items.join("+")).toEqual([own]);
    }
    // No line may carry another item's name inside it (AC-B10). Its own name is the point of the line
    // (ackNoGuess.test.ts requires it), so only the other items' names are refused, in any letter case.
    codes.forEach((own, i) => {
      for (const other of ITEM_CODES.filter((code) => code !== own)) {
        expect(lines[i].toLowerCase(), `${own} line names ${other}`).not.toContain(shortOf(other).toLowerCase());
      }
    });
  });

  it("same selection, same words (pure)", () => {
    for (const c of everything().filter((x, i) => i % 97 === 0)) {
      expect(composeReply(c)).toEqual(composeReply({ ...c, items: [...c.items] }));
    }
  });

  it("'Một bước đầu' gives a real step and a light one, or only the light one when it cannot be asked (AC-B12, B13, B16)", () => {
    for (const c of everything().filter((x) => x.want === "first_step")) {
      const reply = composeReply(c);
      const primary = c.items[c.variant % c.items.length];
      expect(reply.kind).toBe("offer");
      const kinds = reply.offers.map((o) => o.kind);
      const lightOnly = c.weight === "too_heavy" || !hasStep(primary) || c.items.some(isSensitive);
      expect(kinds, `${c.items.join("+")}|${c.weight}`).toEqual(lightOnly ? ["light"] : ["step", "light"]);
      expect(reply.offerHeading !== null).toBe(!lightOnly);
    }
  });

  // Written from AC-B16 alone, not from the code: a sensitive item anywhere in the pick means no real step
  // and no ready-made sentence, whichever item is first and whichever "Đổi việc khác" variant is shown.
  it("no real step and no ready-made sentence whenever ANY picked item is sensitive (AC-B16)", () => {
    const tender = ["tense_home", "unsaid", "tired_body"] as const;
    let checked = 0;
    for (const c of everything()) {
      if (!c.items.some((code) => (tender as readonly string[]).includes(code))) continue;
      const reply = composeReply(c);
      checked += 1;
      expect(reply.offers.map((o) => o.kind), JSON.stringify(c)).not.toContain("step");
      expect(reply.template, JSON.stringify(c)).toBeNull();
      expect(reply.ids.filter((id) => id.endsWith(".step") || id.endsWith(".template")), JSON.stringify(c)).toEqual([]);
    }
    expect(checked).toBeGreaterThan(1000);
  });

  // AC-B16, last sentence: "Không câu nào gợi nên nói với người nhà". Written from the AC, not from the code:
  // whichever item is first, a sensitive pick never offers a sentence to say to anyone at home, now or later.
  it("no offer in a sensitive pick suggests saying anything to family, now or later (AC-B16)", () => {
    const tender = ["tense_home", "unsaid", "tired_body"] as const;
    const suggestsSpeech = /câu[^.]*\bnói\b|gia đình|bố mẹ|cha mẹ|người nhà/i;
    let checked = 0;
    for (const c of everything()) {
      if (!c.items.some((code) => (tender as readonly string[]).includes(code))) continue;
      const reply = composeReply(c);
      checked += 1;
      for (const offer of reply.offers) {
        expect(offer.text, JSON.stringify(c)).not.toMatch(suggestsSpeech);
      }
      if (reply.kind === "offer") expect(reply.offers.length, JSON.stringify(c)).toBeGreaterThan(0);
    }
    expect(checked).toBeGreaterThan(1000);
    // The exact case the review found.
    const found = composeReply({ items: ["parents_expect", "tense_home"], weight: "heavy", want: "first_step", variant: 0 });
    expect(found.offers.map((o) => o.text).join(" ")).not.toMatch(suggestsSpeech);
  });

  it("a ready-made sentence appears only when it is allowed, and always with its way out (AC-B16, B17)", () => {
    for (const c of everything().filter((x) => x.want === "first_step")) {
      const reply = composeReply(c);
      const owner = c.items.find((code) => templateOf(code));
      const allowed = Boolean(owner) && !c.items.some(isSensitive) && c.weight !== "too_heavy";
      expect(reply.template !== null, `${c.items.join("+")}|${c.weight}`).toBe(allowed);
      if (reply.template && owner) {
        const spec = templateOf([c.items[c.variant % c.items.length], ...c.items].find((code) => templateOf(code))!);
        expect(Boolean(reply.template.exit)).toBe(Boolean(spec?.exit));
      }
    }
  });

  it("'Chỉ cần được nghe' gives no task, no question, no offer, and the listener sentence holds no item (AC-B14)", () => {
    for (const c of everything().filter((x) => x.want === "listen" && x.variant === 0)) {
      const reply = composeReply(c);
      expect(reply.kind).toBe("listen");
      expect(reply.offers).toEqual([]);
      expect(reply.template).toBeNull();
      expect(reply.lines.join(" ")).not.toContain("?");
      const listener = reply.listener!;
      for (const code of ITEM_CODES) {
        expect(listener.sentence).not.toContain(shortOf(code));
        expect(listener.sentence).not.toContain(BACKPACK_COPY[itemIds(code).label]);
      }
    }
  });

  it("'Được phép nghỉ' gives no task and no offer (AC-B15)", () => {
    for (const c of everything().filter((x) => x.want === "rest" && x.variant === 0)) {
      const reply = composeReply(c);
      expect(reply.kind).toBe("rest");
      expect([reply.offers, reply.template, reply.listener]).toEqual([[], null, null]);
    }
  });

  it("'Đổi việc khác' has somewhere to go only with more than one item (AC-B18)", () => {
    expect(composeReply({ items: ["exam"], weight: "light", want: "first_step" }).canChange).toBe(false);
    expect(composeReply({ items: ["exam", "month_end"], weight: "light", want: "first_step" }).canChange).toBe(true);
    const a = composeReply({ items: ["exam", "month_end"], weight: "light", want: "first_step", variant: 0 });
    const b = composeReply({ items: ["exam", "month_end"], weight: "light", want: "first_step", variant: 1 });
    expect(a.offers[0].text).not.toBe(b.offers[0].text);
  });

  it("the closing line says the reply follows the buttons and keeps nothing (AC-B19)", () => {
    expect(composeReply({ items: ["exam"], weight: "light", want: "listen" }).truth).toBe(
      BACKPACK_COPY["web.backpack.reply.truth"],
    );
  });

  it("refuses a selection that is not 1 to 3 different known items (AC-B06)", () => {
    const base = { weight: "light", want: "listen" } as const;
    expect(() => composeReply({ ...base, items: [] })).toThrow();
    expect(() => composeReply({ ...base, items: ["exam", "exam"] })).toThrow();
    expect(() => composeReply({ ...base, items: ["exam", "month_end", "shift_work", "compare"] })).toThrow();
    expect(() => composeReply({ ...base, items: ["exam", "nope" as ItemCode] })).toThrow();
    expect(() => composeReply({ ...base, items: ["unnamed", "exam"] })).toThrow();
  });

  it("does not send a job holder to a teacher or speak of school marks (AC-M01 report)", () => {
    expect(BACKPACK_COPY["web.backpack.item.coursework.light"]).not.toMatch(/thầy cô/);
    expect(BACKPACK_COPY["web.backpack.item.parents_expect.template"]).not.toMatch(/điểm số/);
  });

  it("a sample matches the plan's example in plain words", () => {
    const reply = composeReply({ items: ["coursework", "month_end"], weight: "heavy", want: "first_step" });
    expect(reply.lines[0]).toBe("Hôm nay bạn đang gánh: đồ án, tiền cuối tháng.");
    expect(reply.lines).toContain("Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu.");
    expect(reply.offers.map((o) => o.label)).toEqual(["Bước đầu thật", "Bản nhẹ"]);
  });
});
