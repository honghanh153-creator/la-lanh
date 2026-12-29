import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import type { DailyNote } from "../../../shared/api/client";
import { dailyAngleHandoff, dailyNoteIdentity } from "../../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../../shared/astro/dailyContext";
import { dailyMoodKey } from "../../../shared/hooks/useDailyActionView";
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
    expect(lensWordsUnchanged(client, "work", "direct")).toBe(true);
    client.setQueryData(dailyMoodKey("note-1"), { mood: "Đuối" });
    expect(lensWordsUnchanged(client, "work", "direct")).toBe(false);
  });

  it("stays quiet for another card, the plain note, another note or a missing plain note", () => {
    const client = held(note("Việc nhẹ A."));
    expect(lensWordsUnchanged(client, "work", "direct")).toBe(true);
    expect(lensWordsUnchanged(client, "self_care", "direct")).toBe(false);
    expect(lensWordsUnchanged(client, "auto", "direct")).toBe(false);
    expect(lensWordsUnchanged(client, "work", "roast")).toBe(false);
    expect(lensWordsUnchanged(held(note("Việc nhẹ A."), note("Việc nhẹ A.", "note-2")), "work", "direct")).toBe(false);
    expect(lensWordsUnchanged(new QueryClient(), "work", "direct")).toBe(false);
  });
});
