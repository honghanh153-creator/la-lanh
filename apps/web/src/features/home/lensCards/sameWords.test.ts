import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import type { DailyNote } from "../../../shared/api/client";
import { dailyAngleHandoff, dailyNoteIdentity } from "../../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../../shared/astro/dailyContext";
import { dailyMoodKey } from "../../../shared/hooks/useDailyActionView";
import type { Situation } from "../situation/situations";
import { lensWordsUnchanged } from "./sameWords";

const note = (lighter: string, id = "note-1") => ({
  id,
  note_date: "2026-09-07",
  reading_projection: {
    active: {
      sections: { hook: "Một dòng.", micro_action: "Một việc nhỏ." },
      lighter_action: { action: lighter },
    },
  },
}) as unknown as DailyNote;

function held(angleNote: DailyNote, plain = note("Việc nhẹ A.")) {
  const client = new QueryClient();
  client.setQueryData(dailyContextQueryKey("auto"), plain);
  dailyAngleHandoff.hold(client, { context: "work", note: angleNote, noteIdentity: dailyNoteIdentity(angleNote)!, vibe: "direct" });
  return client;
}

afterEach(() => dailyAngleHandoff.clear());

describe("lensWordsUnchanged (#1275)", () => {
  it("counts the other action of the day only when today's mood offers it", () => {
    const client = held(note("Việc nhẹ B."));
    expect(lensWordsUnchanged(client, "work", "direct", null)).toBe(true);
    client.setQueryData(dailyMoodKey("note-1"), { mood: "Đuối" });
    expect(lensWordsUnchanged(client, "work", "direct", null)).toBe(false);
  });

  it("stays quiet for another card, the plain note, another note or a missing plain note", () => {
    const client = held(note("Việc nhẹ A."));
    expect(lensWordsUnchanged(client, "work", "direct", null)).toBe(true);
    expect(lensWordsUnchanged(client, "self_care", "direct", null)).toBe(false);
    expect(lensWordsUnchanged(client, "auto", "direct", null)).toBe(false);
    expect(lensWordsUnchanged(client, "work", "roast", null)).toBe(false);
    expect(lensWordsUnchanged(held(note("Việc nhẹ A."), note("Việc nhẹ A.", "note-2")), "work", "direct", null)).toBe(false);
    expect(lensWordsUnchanged(new QueryClient(), "work", "direct", null)).toBe(false);
  });

  // Codex on #1574: whatever the reader can see counts, not only the sections and the actions.
  const FULL = {
    revision_id: "r-plain",
    created_at: "2026-09-07T00:00:00Z",
    source: "deterministic",
    mode: "full_synthesis",
    tradition: "western",
    sections: { hook: "Một dòng.", thesis: "Ý chính.", manifestation: "Một cảnh.", transit: null, micro_action: "Một việc nhỏ.", companion: "Lá ở đây." },
    evidence: { title: "Vì sao", claims: ["Căn cứ A."], framework_disclosure: "Khung đọc." },
    disclaimer: "Chỉ để tham khảo.",
    common_line: "Nhiều bạn cũng vậy.",
    experiment: { action_key: "k-plain", action: "Một việc nhỏ.", observation: "Để ý A.", permission: "Bỏ qua cũng được." },
    lighter_action: { action: "Việc nhẹ.", weight: "light", experiment: { action_key: "k-light", action: "Việc nhẹ.", observation: "Để ý nhẹ.", permission: "Dừng cũng được." } },
    alone_action: { action: "Việc một mình.", replaces: ["card"], experiment: null },
    situation_variants: {
      job_search: { hook: "Tìm việc.", manifestation: "Cảnh tìm việc.", micro_action: "Mở một tin." },
      money_tight: { hook: "Tiền.", manifestation: "Cảnh tiền.", micro_action: "Ghi một khoản." },
    },
    la_line: { issue: "work", pair: "p1" },
  };
  type Full = typeof FULL;
  const full = (change: object = {}) => ({
    id: "note-1", note_date: "2026-09-07", reading_projection: { active: { ...FULL, ...change } },
  }) as unknown as DailyNote;
  const same = (change: object, { mood, situation = null }: { mood?: string; situation?: Situation | null } = {}) => {
    const client = held(full(change), full());
    if (mood) client.setQueryData(dailyMoodKey("note-1"), { mood });
    return lensWordsUnchanged(client, "work", "direct", situation);
  };
  const cue = (from: Full["experiment"], change: object) => ({ ...from, ...change });

  it("ignores what only the app sees: ids, keys, times and the voice memory", () => {
    expect(same({
      revision_id: "r-work", created_at: "2026-09-07T09:00:00Z", source: "generated",
      experiment: cue(FULL.experiment, { action_key: "k-work" }), la_line: { issue: "work", pair: "p2" },
    }, { mood: "Đuối" })).toBe(true);
  });

  it.each([
    ["the 'nhiều bạn cũng vậy' line", { common_line: "Không chỉ mình bạn." }],
    ["that line missing", { common_line: null }],
    ["the evidence", { evidence: { ...FULL.evidence, claims: ["Căn cứ B."] } }],
    ["the disclaimer", { disclaimer: "Câu khác." }],
    ["the kind of reading named above it", { mode: "vibe_fallback" }],
    ["the cue under the action", { experiment: cue(FULL.experiment, { observation: "Để ý B." }) }],
    ["the way out under the action", { experiment: cue(FULL.experiment, { permission: "Để mai cũng được." }) }],
    ["an action that can no longer be kept", { experiment: null }],
    ["the action for being alone", { alone_action: { ...FULL.alone_action, action: "Việc khác." } }],
    ["the action for being alone no longer offered", { alone_action: { ...FULL.alone_action, replaces: ["slow"] } }],
    ["a quiet day", { quiet_day: true }],
  ])("answers false when only this differs: %s", (_name, change) => {
    expect(same({})).toBe(true);
    expect(same(change)).toBe(false);
  });

  it("compares the cue of the mood's action, and where the alone action stands, only with that mood", () => {
    const lighter = { lighter_action: { ...FULL.lighter_action, experiment: cue(FULL.lighter_action.experiment, { observation: "Khác." }) } };
    expect(same(lighter)).toBe(true);
    expect(same(lighter, { mood: "Đuối" })).toBe(false);
    const alone = { alone_action: { ...FULL.alone_action, replaces: ["card", "light"] } };
    expect(same(alone)).toBe(true);
    expect(same(alone, { mood: "Đuối" })).toBe(false);
  });

  it("compares the words of the chosen situation, which replace the card's own", () => {
    const changed = { situation_variants: { ...FULL.situation_variants, job_search: { ...FULL.situation_variants.job_search, hook: "Khác." } } };
    expect(same(changed)).toBe(true);
    expect(same(changed, { situation: "money_tight" })).toBe(true);
    expect(same(changed, { situation: "job_search" })).toBe(false);
    // The card's own headline is not on screen while the situation's one stands in for it.
    const own = { sections: { ...FULL.sections, hook: "Dòng khác." } };
    expect(same(own)).toBe(false);
    expect(same(own, { situation: "job_search" })).toBe(true);
    expect(same(own, { situation: "study_and_work" })).toBe(false);
  });
});
