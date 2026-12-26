import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  chooseDailyExperiment,
  getCurrentDailyExperiment,
  recordResonance,
  reflectDailyExperiment,
} from "./client";

// US-30 AC-LC-07 (#1275): the angle being read travels only in the private POST of the reading.
// Feedback and "keep this action" name the revision; the server knows the angle from it.

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
const stubFetch = (body: unknown) => vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(json(body)));
const sentBody = (fetchMock: ReturnType<typeof stubFetch>) => {
  const call = fetchMock.mock.calls.find(([, init]) => typeof init?.body === "string");
  return call?.[1]?.body as string;
};
// What an earlier caller handed over. A spread keeps the extra field at run time.
const withAngle = <T extends object>(input: T) => ({ ...input, background_lens: "relationships" as const });

beforeEach(() => {
  // jsdom has no Web Locks; run the callback at once.
  const locks = { request: (_name: string, _options: unknown, run: () => unknown) => Promise.resolve(run()) };
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: locks, configurable: true } }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("requests that do not carry the reading angle", () => {
  it("sends hit/miss feedback without the angle", async () => {
    const fetchMock = stubFetch({ choice: "hit", background_lens: null, created_at: "2026-09-14T00:00:00Z" });
    await recordResonance("note", withAngle({ choice: "hit" as const, revision_id: "revision" }));
    expect(JSON.parse(sentBody(fetchMock))).toEqual({
      choice: "hit", revision_id: "revision", consent_version: "reading-resonance-v1",
    });
  });

  it("keeps an action without sending the angle and drops the one the server answers", async () => {
    const fetchMock = stubFetch({ id: "kept", background_lens: "relationships" });
    const kept = await chooseDailyExperiment("note", withAngle({
      revision_id: "revision", action_key: "a".repeat(64), consent_version: "action-experiment-v1",
      expected_experiment_id: null, expected_version: null,
    }));
    expect(sentBody(fetchMock)).not.toMatch(/background_lens|relationships/);
    expect(kept).toEqual({ id: "kept" });
  });

  it.each([
    ["the kept action", () => getCurrentDailyExperiment()],
    ["the look back", () => reflectDailyExperiment({ experiment_id: "kept", expected_version: 1, outcome: "helpful" })],
  ])("does not hand the angle of %s to the query cache", async (_name, call) => {
    stubFetch({ id: "kept", background_lens: "relationships" });
    await expect(call()).resolves.toEqual({ id: "kept" });
  });

  it("answers null when no action is kept", async () => {
    stubFetch(null);
    await expect(getCurrentDailyExperiment()).resolves.toBeNull();
  });
});
