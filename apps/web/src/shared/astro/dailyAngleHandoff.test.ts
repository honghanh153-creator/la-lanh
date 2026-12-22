import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { DailyNote } from "../api/client";
import { SESSION_EPOCH_KEY, invalidateSessionRequests } from "../session/sessionIdentity";
import { fenceChartDataWriters } from "../storage/clearChartDerivedData";
import { dailyAngleHandoff, dailyNoteIdentity } from "./dailyAngleHandoff";

const note = { id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07" } as DailyNote;
const identity = dailyNoteIdentity(note)!;

describe("dailyAngleHandoff (US-03 AC23, issue #1367)", () => {
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient();
    sessionStorage.clear();
    dailyAngleHandoff.clear();
  });
  afterEach(() => dailyAngleHandoff.clear());

  const hold = () => dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: identity, vibe: "direct" });

  it("hands the angle and its note to the next page", () => {
    hold();
    expect(dailyAngleHandoff.read(client, identity, "direct")?.context).toBe("work");
  });

  it("is empty after clear, and for another note", () => {
    hold();
    expect(dailyAngleHandoff.read(client, "other:2026-09-08", "direct")).toBeNull();
    // A page for another note also ended it: the first note's angle does not come back.
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
    hold();
    dailyAngleHandoff.clear();
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
  });

  it("is forgotten when chart data is cleared", () => {
    hold();
    fenceChartDataWriters(client);
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
  });

  it("is forgotten when the session changes", () => {
    hold();
    invalidateSessionRequests();
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
    hold();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "another-person");
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
  });

  it("is not used by a page that reads another wording, and is kept for the right one", () => {
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: identity, vibe: "roast" });
    expect(dailyAngleHandoff.read(client, identity, "direct")).toBeNull();
    expect(dailyAngleHandoff.read(client, identity, "roast")?.context).toBe("work");
  });

  it("never touches storage", () => {
    hold();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});

describe("dailyAngleHandoff before the page's note has loaded", () => {
  it("keeps the held angle until the page can compare", () => {
    const client = new QueryClient();
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: identity, vibe: "direct" });
    expect(dailyAngleHandoff.read(client, null, "direct")).toBeNull();
    expect(dailyAngleHandoff.read(client, identity, "direct")?.context).toBe("work");
    dailyAngleHandoff.clear();
  });
});
