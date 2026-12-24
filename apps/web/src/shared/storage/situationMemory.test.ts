import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearPersonalDataOnDevice } from "./clearPersonalData";
import { SESSION_EPOCH_KEY, invalidateSessionRequests } from "../session/sessionIdentity";
import { testLocks } from "../session/testLocks";
import {
  SITUATION_MEMORY_CLEARS_KEY,
  SITUATION_MEMORY_KEY,
  beginSituationWrite,
  chooseSituation,
  clearSituationMemory,
  forgetSituation,
  readSituation,
  rememberSituation,
} from "./situationMemory";

// #707: the real flag is off (situations.test.ts keeps it false). Only here it is turned on, to test
// what the module does with the chip on; the "off" cases flip it back.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("../../features/home/situation/flag", () => ({
  get SITUATION_CHIP_ON() {
    return flag.on;
  },
}));

const stored = () => localStorage.getItem(SITUATION_MEMORY_KEY);
const record = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight", ...over });

describe("#707 situation memory (device only)", () => {
  beforeEach(() => {
    flag.on = true;
    // A choice held in this tab outlives a test; another tab's change lets it go.
    window.dispatchEvent(new StorageEvent("storage"));
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("stores only the closed choice id and the session scope, then reads it back", async () => {
    expect(await rememberSituation(beginSituationWrite(), "money_tight")).toBe(true);
    expect(JSON.parse(stored() ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: "money_tight" });
    expect(readSituation()).toBe("money_tight");
    // One key, no label, time, id or story. (The count-only clear key appears only after an erase.)
    expect(stored()).not.toMatch(/Tiền|eo hẹp|bundle|headline|\d{4}-\d{2}-\d{2}/);
    expect(Object.keys(localStorage).sort()).toEqual([SITUATION_MEMORY_KEY]);
    expect(Object.keys(sessionStorage)).toEqual([SESSION_EPOCH_KEY]);
  });

  it("flag off: nothing is written and nothing is read, whoever calls", async () => {
    flag.on = false;
    expect(beginSituationWrite()).toBeNull();
    expect(await rememberSituation({ sessionEpoch: "epoch-a", generation: 0, clears: 0 }, "money_tight")).toBe(false);
    expect(localStorage.length).toBe(0);
    localStorage.setItem(SITUATION_MEMORY_KEY, record());
    expect(readSituation()).toBeNull();
  });

  it.each([
    ["an unknown situation", record({ situation: "in_school" })],
    ["the label instead of the id", record({ situation: "Tiền đang eo hẹp" })],
    ["an extra field", record({ at: "2026-12-15" })],
    ["another version", record({ v: 2 })],
    ["a missing scope", JSON.stringify({ v: 1, situation: "money_tight" })],
    ["not JSON", "money_tight"],
    ["an array", "[1]"],
    ["null", "null"],
  ])("ignores and removes %s", (_name, raw) => {
    localStorage.setItem(SITUATION_MEMORY_KEY, raw);
    expect(readSituation()).toBeNull();
    expect(stored()).toBeNull();
  });

  it("another person on the same device never sees it: a record of another session is ignored", async () => {
    await rememberSituation(beginSituationWrite(), "family_pressure");
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-b");
    expect(readSituation()).toBeNull();
    sessionStorage.removeItem(SESSION_EPOCH_KEY);
    expect(readSituation()).toBeNull();
    expect(beginSituationWrite()).toBeNull();
    expect(await rememberSituation(null, "job_search")).toBe(false);
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    expect(readSituation()).toBe("family_pressure");
  });

  it("refuses a value that is not one of the four", async () => {
    expect(await rememberSituation(beginSituationWrite(), "in_school" as never)).toBe(false);
    expect(stored()).toBeNull();
  });

  it("a session change drops a write that began before it", async () => {
    const owner = beginSituationWrite();
    invalidateSessionRequests();
    expect(await rememberSituation(owner, "job_search")).toBe(false);
    const other = beginSituationWrite();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-b");
    expect(await rememberSituation(other, "job_search")).toBe(false);
    expect(stored()).toBeNull();
  });

  it("clearing removes it and fences a chip that was already open from writing it back", async () => {
    const owner = beginSituationWrite();
    await rememberSituation(owner, "study_and_work");
    expect(await clearSituationMemory()).toBe(true);
    expect(stored()).toBeNull();
    expect(localStorage.getItem(SITUATION_MEMORY_CLEARS_KEY)).toBe("1");
    expect(await rememberSituation(owner, "study_and_work")).toBe(false);
    expect(stored()).toBeNull();
    // A chip opened afterwards may remember again.
    expect(await rememberSituation(beginSituationWrite(), "study_and_work")).toBe(true);
  });

  it("clearing works with the chip off, so a flag turned back off leaves nothing behind", async () => {
    localStorage.setItem(SITUATION_MEMORY_KEY, record());
    flag.on = false;
    expect(await clearSituationMemory()).toBe(true);
    expect(stored()).toBeNull();
  });

  it('"Bỏ chọn" forgets it without fencing the chip that is still open', async () => {
    const owner = beginSituationWrite();
    await rememberSituation(owner, "job_search");
    expect(await forgetSituation()).toBe(true);
    expect(stored()).toBeNull();
    expect(await rememberSituation(owner, "money_tight")).toBe(true);
    expect(readSituation()).toBe("money_tight");
  });

  it("reports a refused erase as not done, and still tries the removal when the fence is refused", async () => {
    localStorage.setItem(SITUATION_MEMORY_KEY, record());
    const setItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation((key: string, value: string) => {
      if (key === SITUATION_MEMORY_CLEARS_KEY) throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    });
    expect(await clearSituationMemory()).toBe(false);
    expect(stored()).toBeNull();
  });

  it("blocked storage never breaks the screen", async () => {
    const owner = beginSituationWrite();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new DOMException("blocked", "SecurityError"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("blocked", "SecurityError"); });
    expect(readSituation()).toBeNull();
    expect(await rememberSituation(owner, "job_search")).toBe(false);
  });

  it("delete profile, sign-out and session change go through the central erase and remove it", async () => {
    await rememberSituation(beginSituationWrite(), "family_pressure");
    expect(stored()).not.toBeNull();
    await clearPersonalDataOnDevice();
    expect(stored()).toBeNull();
  });

  it("the central erase removes it even when the chip is off", async () => {
    localStorage.setItem(SITUATION_MEMORY_KEY, record());
    flag.on = false;
    await clearPersonalDataOnDevice();
    expect(stored()).toBeNull();
  });

  it("the central erase reports a failure to clear it", async () => {
    const setItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation((key: string, value: string) => {
      if (key === SITUATION_MEMORY_CLEARS_KEY) throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    });
    await expect(clearPersonalDataOnDevice()).rejects.toThrow("The chosen situation could not be cleared");
  });

  // US-21 AC15: what the person just chose is what every screen reads, whatever the write does.
  describe("the choice held in this tab", () => {
    const slowLock = () => {
      const waiting: Array<() => void> = [];
      vi.stubGlobal("navigator", Object.create(navigator, {
        locks: {
          value: { request: (_name: string, work: () => unknown) => new Promise((resolve) => { waiting.push(() => resolve(work())); }) },
          configurable: true,
        },
      }));
      return waiting;
    };

    it("is read at once, before the write has run, and stays the same after it", async () => {
      const waiting = slowLock();
      const write = chooseSituation("job_search");
      expect(stored()).toBeNull();
      expect(readSituation()).toBe("job_search");
      waiting.splice(0).forEach((run) => run());
      expect(await write).toBe(true);
      expect(stored()).toContain("job_search");
      expect(readSituation()).toBe("job_search");
    });

    it("is still read when the browser refuses to store it", async () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("refused"); });
      expect(await chooseSituation("job_search")).toBe(false);
      expect(stored()).toBeNull();
      expect(readSituation()).toBe("job_search");
    });

    it("is still read when session storage is blocked (no epoch, nothing stored)", async () => {
      sessionStorage.clear();
      expect(await chooseSituation("job_search")).toBe(false);
      expect(stored()).toBeNull();
      expect(readSituation()).toBe("job_search");
    });

    it("the latest choice wins over an older one still waiting to be written", async () => {
      const waiting = slowLock();
      const first = chooseSituation("job_search");
      const second = chooseSituation("money_tight");
      expect(readSituation()).toBe("money_tight");
      waiting.splice(0).forEach((run) => run());
      await Promise.all([first, second]);
      expect(readSituation()).toBe("money_tight");
    });

    it("is let go when the chip is off, and is never held with the chip off", async () => {
      flag.on = false;
      expect(await chooseSituation("job_search")).toBe(false);
      flag.on = true;
      expect(readSituation()).toBeNull();
      expect(await chooseSituation("job_search")).toBe(true);
      flag.on = false;
      expect(readSituation()).toBeNull();
    });

    it("an unknown value is not held", async () => {
      expect(await chooseSituation("in_school" as never)).toBe(false);
      expect(readSituation()).toBeNull();
    });

    it("a session change lets it go, even when it was never stored", async () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("refused"); });
      await chooseSituation("job_search");
      invalidateSessionRequests();
      expect(readSituation()).toBeNull();
    });

    it("another session on this tab (new epoch) never reads it", async () => {
      await chooseSituation("job_search");
      sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-b");
      expect(readSituation()).toBeNull();
    });

    it("an erase lets it go at once, even while the erase itself waits for the lock", async () => {
      const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new Error("refused"); });
      await chooseSituation("job_search");
      refuse.mockRestore();
      expect(readSituation()).toBe("job_search");
      const waiting = slowLock();
      const erase = clearSituationMemory();
      expect(readSituation()).toBeNull();
      waiting.splice(0).forEach((run) => run());
      expect(await erase).toBe(true);
      expect(readSituation()).toBeNull();
    });

    it("Bỏ chọn lets it go once the device has forgotten, and not while forgetting is refused", async () => {
      await chooseSituation("job_search");
      const spy = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("refused"); });
      expect(await forgetSituation()).toBe(false);
      expect(readSituation()).toBe("job_search");
      spy.mockRestore();
      expect(await forgetSituation()).toBe(true);
      expect(readSituation()).toBeNull();
    });

    it("a choice made while Bỏ chọn is still waiting is kept", async () => {
      await chooseSituation("job_search");
      const waiting = slowLock();
      const forget = forgetSituation();
      void chooseSituation("money_tight");
      waiting.splice(0).forEach((run) => run());
      await forget;
      expect(readSituation()).toBe("money_tight");
    });

    it("another tab writing, forgetting or erasing makes this tab follow the device again", async () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("refused"); });
      await chooseSituation("job_search");
      vi.restoreAllMocks();
      localStorage.setItem(SITUATION_MEMORY_KEY, record({ situation: "money_tight" }));
      window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_KEY }));
      expect(readSituation()).toBe("money_tight");
    });

    it("a storage event for an unrelated key leaves it alone", async () => {
      await chooseSituation("job_search");
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }));
      expect(readSituation()).toBe("job_search");
    });
  });
});
