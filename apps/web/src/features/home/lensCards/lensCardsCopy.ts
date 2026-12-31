/**
 * US-30: every sentence the three cards show. `approved` here and the registry status change
 * together; lensCards.test.ts pins them to apps/api/app/domains/content/copy_registry.json, so a
 * copy batch that approves an entry makes that test fail until the flag is set here. The cards are
 * offered only when EVERY entry is approved (lensCardsCopyReady); until then the slot stays empty.
 *
 * Plain everyday Vietnamese (R15): the cards name the angle, they never promise to guess the future.
 */
export type LensCardsCopyEntry = { id: string; text: string; approved: boolean };

export type LensCardId = "rest" | "people" | "work";

export const LENS_CARDS_COPY = {
  heading: { id: "web.lens-cards.heading", text: "Hôm nay bạn muốn đọc về gì?", approved: true },
  rest: { id: "web.lens-cards.rest", text: "Nghỉ", approved: false },
  people: { id: "web.lens-cards.people", text: "Người", approved: false },
  work: { id: "web.lens-cards.work", text: "Việc", approved: false },
  note: { id: "web.lens-cards.note", text: "Bạn chọn góc, Lá không đoán tương lai.", approved: false },
  other: { id: "web.lens-cards.other", text: "Đang đọc theo một góc khác.", approved: false },
  same: { id: "web.lens-cards.same", text: "Note hôm nay vốn đã theo góc này, nên lời vẫn vậy.", approved: false },
} satisfies Record<string, LensCardsCopyEntry>;

export type LensCardsCopy = typeof LENS_CARDS_COPY;

export function lensCardsCopyEntries(copy: LensCardsCopy): LensCardsCopyEntry[] {
  return [copy.heading, copy.rest, copy.people, copy.work, copy.note, copy.other, copy.same];
}

/** True only when every sentence is approved and not empty. Otherwise fail closed. */
export function lensCardsCopyReady(copy: LensCardsCopy): boolean {
  return lensCardsCopyEntries(copy).every((entry) => entry.approved && entry.text.length > 0);
}
