import { act, render, screen, waitFor } from "@testing-library/react";
import { Profiler } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PERSONAL_DATA_CLEARED_EVENT, clearPersonalDataOnDevice } from "../../../shared/storage/clearPersonalData";
import { SESSION_EPOCH_KEY } from "../../../shared/session/sessionIdentity";
import { testLocks } from "../../../shared/session/testLocks";
import { clearSituationMemory, readSituation, SITUATION_MEMORY_CLEARS_KEY, SITUATION_MEMORY_KEY } from "../../../shared/storage/situationMemory";
import { SituationChip } from "./SituationChip";
import { localEraseFailedText } from "../../profile/historyClearCopy";
import { dayNumberOf, SITUATION_CLEAR, SITUATIONS } from "./situations";

// #707: remembering the choice on this device. The real flag is off (situations.test.ts); it is on
// only in this file, to drive the real chip. With it off the chip writes nothing (second test).
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./flag", () => ({
  get SITUATION_CHIP_ON() {
    return flag.on;
  },
}));

const day = dayNumberOf("2026-12-06");
const stored = () => localStorage.getItem(SITUATION_MEMORY_KEY);
const money = SITUATIONS.find((option) => option.value === "money_tight")!;
const pressed = (label: string) => screen.getByRole("button", { name: label }).getAttribute("aria-pressed");

// Everything the page could leave behind besides the one device-local key (#690 surfaces).
function elsewhere() {
  return JSON.stringify({
    session: { ...sessionStorage },
    cookie: document.cookie,
    url: window.location.href,
    title: document.title,
    windowName: window.name,
    historyState: window.history.state ?? null,
  });
}

describe("#707 SituationChip remembers on this device", () => {
  beforeEach(() => {
    flag.on = true;
    // A choice held in this tab outlives a test; another tab's change lets it go.
    window.dispatchEvent(new StorageEvent("storage"));
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    window.name = "";
    vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the same choice the next time the page opens, and the stored value is only the closed id", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    expect(JSON.parse(stored() ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: "money_tight" });
    unmount();

    render(<SituationChip dayNumber={day} />);
    expect(pressed(money.label)).toBe("true");
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
  });

  it("flag off: choosing writes nothing and a stored value is not shown", async () => {
    flag.on = false;
    localStorage.setItem(SITUATION_MEMORY_KEY, JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight" }));
    const before = JSON.stringify({ ...localStorage });
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    expect(pressed(money.label)).toBe("false");
    await user.click(screen.getByRole("button", { name: SITUATIONS[0].label }));
    await act(async () => { await Promise.resolve(); });
    expect(JSON.stringify({ ...localStorage })).toBe(before);
  });

  it("an unknown or foreign stored value shows nothing chosen, and an unknown one is removed", () => {
    localStorage.setItem(SITUATION_MEMORY_KEY, JSON.stringify({ v: 1, scope: "epoch-a", situation: "in_school" }));
    const first = render(<SituationChip dayNumber={day} />);
    for (const option of SITUATIONS) expect(pressed(option.label)).toBe("false");
    expect(stored()).toBeNull();
    first.unmount();

    localStorage.setItem(SITUATION_MEMORY_KEY, JSON.stringify({ v: 1, scope: "epoch-of-someone-else", situation: "money_tight" }));
    render(<SituationChip dayNumber={day} />);
    for (const option of SITUATIONS) expect(pressed(option.label)).toBe("false");
  });

  it('"Bỏ chọn" deletes it at once; pressing the chosen option again deletes it too', async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
    await waitFor(() => expect(stored()).toBeNull());
    expect(pressed(money.label)).toBe("false");

    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).toBeNull());

    // The chip that is still open can remember again after "Bỏ chọn".
    await user.click(screen.getByRole("button", { name: SITUATIONS[0].label }));
    await waitFor(() => expect(JSON.parse(stored() ?? "null")?.situation).toBe(SITUATIONS[0].value));
  });

  it("delete profile, sign-out and session change (central erase) empty the open chip and the device", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    await act(async () => { await clearPersonalDataOnDevice(); });
    expect(stored()).toBeNull();
    expect(pressed(money.label)).toBe("false");
    // The erase also ends the session identity of this tab, so a click after it has no owner and
    // writes nothing (session fence, unchanged by r2).
    await user.click(screen.getByRole("button", { name: money.label }));
    await act(async () => { await Promise.resolve(); });
    expect(stored()).toBeNull();
  });

  // #707 review r2 (P1): the write owner is captured for each explicit choice, not once at mount.
  it("choosing again after another tab cleared history is remembered and comes back after a reload", async () => {
    const user = userEvent.setup();
    const first = render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    // Tab B clears history: record removed and the fence counter advanced (same storage, same lock).
    expect(await clearSituationMemory()).toBe(true);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_CLEARS_KEY, newValue: "1" })); });
    expect(pressed(money.label)).toBe("false");

    const other = SITUATIONS[1];
    await user.click(screen.getByRole("button", { name: other.label }));
    await waitFor(() => expect(JSON.parse(stored() ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: other.value }));
    first.unmount();

    render(<SituationChip dayNumber={day} />);
    expect(pressed(other.label)).toBe("true");
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
  });

  // Negative control: a write that began before the clear is still rejected even though a chip
  // that chooses afterwards is not. The clear lands while the write waits for the shared lock.
  it("a choice made before another tab's clear is still dropped, a later one is kept", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const held = navigator.locks.request("la-lanh-situation-chip-v1", () => gate);
    await act(async () => { await Promise.resolve(); });
    await user.click(screen.getByRole("button", { name: money.label })); // owner captured here, write waits
    localStorage.setItem(SITUATION_MEMORY_CLEARS_KEY, "1"); // the other tab's clear completes
    release();
    await held;
    await act(async () => { await Promise.resolve(); });
    expect(stored()).toBeNull();

    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_CLEARS_KEY, newValue: "1" })); });
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(JSON.parse(stored() ?? "null")?.situation).toBe("money_tight"));
  });

  // #707 review r1 (P1 privacy): a refused removal must not look like a successful one.
  it("a refused removal keeps the choice visible with the approved sentence, and pressing again retries", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    const remove = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("refused"); });
    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
    expect(await screen.findByRole("alert")).toHaveTextContent(localEraseFailedText());
    expect(pressed(money.label)).toBe("true");
    expect(stored()).not.toBeNull();
    remove.mockRestore();
    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
    await waitFor(() => expect(stored()).toBeNull());
    expect(pressed(money.label)).toBe("false");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a refused removal by pressing the chosen option again also keeps it visible", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("refused"); });
    await user.click(screen.getByRole("button", { name: money.label }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(pressed(money.label)).toBe("true");
  });

  // #707 review r1 (P1 privacy): another open tab learns about a clear through storage events.
  it("another tab clearing history (fence bump + removal) empties this open tab", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    localStorage.removeItem(SITUATION_MEMORY_KEY);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_CLEARS_KEY, newValue: "1" })); });
    expect(pressed(money.label)).toBe("false");
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });

  it("a storage event for an unrelated key leaves the choice alone", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "something-else", newValue: "1" })); });
    expect(pressed(money.label)).toBe("true");
  });

  it("the cleared event alone empties an open chip", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));
    act(() => { window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT)); });
    expect(pressed(money.label)).toBe("false");
  });

  it("the value reaches no request, log, URL, title, session store, cookie or window.name (AC3)", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const beacon = vi.fn();
    vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true }, sendBeacon: { value: beacon, configurable: true } }));
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));
    const before = elsewhere();
    const { unmount } = render(<SituationChip dayNumber={day} />);
    for (const option of SITUATIONS) {
      await user.click(screen.getByRole("button", { name: option.label }));
      await waitFor(() => expect(stored()).toContain(option.value));
      expect(elsewhere(), `non-local surfaces while "${option.value}" is chosen`).toBe(before);
    }
    unmount();
    render(<SituationChip dayNumber={day} />);
    expect(elsewhere()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
    expect(Object.keys(localStorage)).toEqual([SITUATION_MEMORY_KEY]);
  });

  // Negative control: the same per-selection check must catch a copy of the value in a URL.
  it("negative control: a planted copy of the choice in the URL is caught", async () => {
    const user = userEvent.setup();
    const before = elsewhere();
    render(<SituationChip dayNumber={day} />);
    const leak = () => window.history.replaceState(null, "", `?s=${money.value}`);
    document.addEventListener("click", leak);
    try {
      await user.click(screen.getByRole("button", { name: money.label }));
      expect(elsewhere()).not.toBe(before);
    } finally {
      document.removeEventListener("click", leak);
      window.history.replaceState(null, "", "/");
    }
  });

  // Codex P1 on #1347 round 2: the choice is held in the tab before the write. No button may be
  // locked, hidden or move while that write is still waiting for the lock.
  it("while the write is still waiting for the lock, every button stays enabled and Bỏ chọn is shown", async () => {
    vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: { request: () => new Promise(() => {}) }, configurable: true } }));
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.click(screen.getByRole("button", { name: money.label }));

    expect(stored()).toBeNull();
    expect(pressed(money.label)).toBe("true");
    for (const option of SITUATIONS) expect(screen.getByRole("button", { name: option.label })).toBeEnabled();
    expect(screen.getByRole("button", { name: SITUATION_CLEAR })).toBeEnabled();
    // Choosing another one while the first write waits works at once.
    await user.click(screen.getByRole("button", { name: SITUATIONS[0].label }));
    expect(pressed(SITUATIONS[0].label)).toBe("true");
    expect(pressed(money.label)).toBe("false");
  });

  // CI run 51577929389 had a red "Bỏ chọn" click; the cause was test time, not a loop (the mobile case
  // took 24-31 s of 30 s). This keeps the loop theory closed: one press is a few renders and reads.
  it("pressing Bỏ chọn removes the record once and renders and reads a bounded number of times", async () => {
    const user = userEvent.setup();
    let renders = 0;
    render(
      <Profiler id="chip" onRender={() => { renders += 1; }}>
        <SituationChip dayNumber={day} />
      </Profiler>,
    );
    await user.click(screen.getByRole("button", { name: money.label }));
    await waitFor(() => expect(stored()).not.toBeNull());

    const reads = vi.spyOn(Storage.prototype, "getItem");
    const removals = vi.spyOn(Storage.prototype, "removeItem");
    renders = 0;
    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
    await waitFor(() => expect(pressed(money.label)).toBe("false"));
    await new Promise((done) => setTimeout(done, 200));

    expect(stored()).toBeNull();
    expect(removals.mock.calls.filter(([key]) => key === SITUATION_MEMORY_KEY)).toHaveLength(1);
    expect(renders, "renders after one press").toBeLessThanOrEqual(3);
    expect(reads.mock.calls.length, "storage reads after one press").toBeLessThanOrEqual(10);
    reads.mockRestore();
    removals.mockRestore();
  });

  // Codex P1 on #1347 round 3: an older "Bỏ chọn" that finishes late must not undo a newer choice.
  // The chip and what the full note reads (`readSituation()`) must name the same choice afterwards.
  describe("an older Bỏ chọn finishing late (Codex round 3)", () => {
    const LOCK_NAME = "la-lanh-situation-chip-v1";
    const job = SITUATIONS.find((option) => option.value === "job_search")!;
    // Holds the storage lock until `release()`, like another tab that is busy writing.
    async function holdLock() {
      let release = () => {};
      let held = () => {};
      const taken = new Promise<void>((done) => { held = done; });
      void navigator.locks.request(LOCK_NAME, () => new Promise<void>((done) => { release = done; held(); }));
      await taken;
      return () => release();
    }

    it("choose, hold the lock, Bỏ chọn, choose another, release: the chip, the device and the full note agree", async () => {
      const user = userEvent.setup();
      render(<SituationChip dayNumber={day} />);
      await user.click(screen.getByRole("button", { name: money.label }));
      await waitFor(() => expect(stored()).not.toBeNull());

      const release = await holdLock();
      await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
      await user.click(screen.getByRole("button", { name: job.label }));
      expect(pressed(job.label)).toBe("true");
      release();

      await waitFor(() => expect(JSON.parse(stored() ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: "job_search" }));
      await new Promise((done) => setTimeout(done, 50));
      expect(pressed(job.label), "the chip keeps the newer choice").toBe("true");
      expect(screen.getByRole("button", { name: SITUATION_CLEAR })).toBeInTheDocument();
      expect(readSituation(), "the full note reads the same choice").toBe("job_search");
    });

    it("the same, when the first Bỏ chọn is refused by storage: no erase sentence over the newer choice", async () => {
      const user = userEvent.setup();
      render(<SituationChip dayNumber={day} />);
      await user.click(screen.getByRole("button", { name: money.label }));
      await waitFor(() => expect(stored()).not.toBeNull());

      const release = await holdLock();
      const real = (Storage.prototype as { removeItem: (this: Storage, key: string) => void }).removeItem;
      vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (this: Storage, key: string) {
        if (key === SITUATION_MEMORY_KEY) throw new Error("refused");
        real.call(this, key);
      });
      await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
      await user.click(screen.getByRole("button", { name: job.label }));
      release();

      await waitFor(() => expect(JSON.parse(stored() ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: "job_search" }));
      await new Promise((done) => setTimeout(done, 50));
      expect(pressed(job.label)).toBe("true");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(readSituation()).toBe("job_search");
    });

    it("another tab choosing while an older Bỏ chọn waits: the chip follows the device afterwards", async () => {
      const user = userEvent.setup();
      render(<SituationChip dayNumber={day} />);
      await user.click(screen.getByRole("button", { name: money.label }));
      await waitFor(() => expect(stored()).not.toBeNull());

      const release = await holdLock();
      await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
      // Another tab's write is queued behind this tab's removal and lands right after it; its storage
      // event reaches this tab while the older removal is still waiting.
      const otherTab = JSON.stringify({ v: 1, scope: "epoch-a", situation: "job_search" });
      localStorage.setItem(SITUATION_MEMORY_KEY, otherTab);
      act(() => { window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_KEY })); });
      expect(pressed(job.label)).toBe("true");
      release();
      await waitFor(() => expect(stored()).toBeNull());
      // The other tab's write lands right behind the removal, and a real write always fires `storage`
      // in this tab (the old simulation set the value with no event, which cannot happen).
      localStorage.setItem(SITUATION_MEMORY_KEY, otherTab);
      act(() => { window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_KEY })); });
      await new Promise((done) => setTimeout(done, 50));
      expect(pressed(job.label), "the older removal does not undo what the device now holds").toBe("true");
      expect(readSituation()).toBe("job_search");
    });
  });
});
