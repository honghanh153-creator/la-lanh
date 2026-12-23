import { describe, expect, it } from "vitest";
import { dailyContextQueryKey } from "./dailyContext";

describe("Daily context cache keys", () => {
  it("keeps the plain note on its own key and gives contextual reads a distinct one", () => {
    expect(dailyContextQueryKey("auto")).toEqual(["daily-note"]);
    expect(dailyContextQueryKey("work")).toEqual(["daily-note-context", "work"]);
  });
});
