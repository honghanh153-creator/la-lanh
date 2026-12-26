import { afterEach, describe, expect, it, vi } from "vitest";

import type { PinBackend } from "./pin";

function fake(initial: string[] = [], opts: { failClear?: boolean } = {}) {
  let stored = [...initial];
  const calls = { load: 0, save: 0, clear: 0 };
  const backend: PinBackend = {
    load: () => {
      calls.load += 1;
      return Promise.resolve([...stored]);
    },
    save: (codes) => {
      calls.save += 1;
      stored = [...codes];
      return Promise.resolve();
    },
    clear: () => {
      calls.clear += 1;
      if (opts.failClear) return Promise.reject(new Error("no"));
      stored = [];
      return Promise.resolve();
    },
  };
  return { backend, calls, get: () => stored };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("./flag");
});

async function load(flag: boolean) {
  vi.resetModules();
  vi.doMock("./flag", () => ({ GANH_HOM_NAY_ON: false, GHIM_BA_LO_ON: flag }));
  return import("./pin");
}

describe("pinStore: off and unset store nothing (AC-P01)", () => {
  it("does nothing when the second lock is off, even with a backend", async () => {
    const pin = await load(false);
    const f = fake(["exam"]);
    pin.setPinBackend(f.backend);
    expect(pin.pinsAvailable()).toBe(false);
    expect(await pin.readPins()).toEqual([]);
    expect(await pin.addPin("exam")).toEqual({ ok: false, reason: "unavailable" });
    expect(f.calls).toEqual({ load: 0, save: 0, clear: 0 });
  });

  it("does nothing when the lock is on but no storage was chosen", async () => {
    const pin = await load(true);
    expect(pin.pinsAvailable()).toBe(false);
    expect(await pin.readPins()).toEqual([]);
    expect(await pin.addPin("exam")).toEqual({ ok: false, reason: "unavailable" });
    expect(await pin.removePin("exam")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("the real flag file keeps both locks false", async () => {
    vi.doUnmock("./flag");
    vi.resetModules();
    const flags = await import("./flag");
    expect(flags.GHIM_BA_LO_ON).toBe(false);
  });
});

describe("pinStore: rules when on (AC-P02, P03, P05)", () => {
  it("pins up to 2, refuses a third, and ignores a duplicate (0, 1, 2, 3)", async () => {
    const pin = await load(true);
    const f = fake();
    pin.setPinBackend(f.backend);
    expect(await pin.readPins()).toEqual([]);
    expect(await pin.addPin("exam")).toEqual({ ok: true, pins: ["exam"] });
    expect(await pin.addPin("exam")).toEqual({ ok: true, pins: ["exam"] });
    expect(f.calls.save).toBe(1);
    expect(await pin.addPin("job_search")).toEqual({ ok: true, pins: ["exam", "job_search"] });
    expect(await pin.addPin("coursework")).toEqual({ ok: false, reason: "full" });
    expect(f.get()).toEqual(["exam", "job_search"]);
  });

  it("stores item codes only: unknown, tender and 'unnamed' items are refused", async () => {
    const pin = await load(true);
    const f = fake();
    pin.setPinBackend(f.backend);
    for (const bad of ["Mình sợ thi trượt", "tense_home", "unsaid", "tired_body", "unnamed", ""]) {
      expect(await pin.addPin(bad)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(f.calls.save).toBe(0);
  });

  it("drops junk and extra entries when reading what is stored", async () => {
    const pin = await load(true);
    pin.setPinBackend(fake(["exam", "exam", "x", "unnamed", "job_search", "coursework"]).backend);
    expect(await pin.readPins()).toEqual(["exam", "job_search"]);
  });

  it("unpin clears at once and reads back empty", async () => {
    const pin = await load(true);
    const f = fake(["exam"]);
    pin.setPinBackend(f.backend);
    expect(await pin.removePin("exam")).toEqual({ ok: true, pins: [] });
    expect(await pin.readPins()).toEqual([]);
    expect(f.calls.clear).toBe(1);
  });

  it("unpin of one of two keeps the other", async () => {
    const pin = await load(true);
    const f = fake(["exam", "job_search"]);
    pin.setPinBackend(f.backend);
    expect(await pin.removePin("exam")).toEqual({ ok: true, pins: ["job_search"] });
  });

  it("a failed clear reports failed and the item is still stored", async () => {
    const pin = await load(true);
    const f = fake(["exam"], { failClear: true });
    pin.setPinBackend(f.backend);
    expect(await pin.removePin("exam")).toEqual({ ok: false, reason: "failed" });
    expect(f.get()).toEqual(["exam"]);
  });

  it("a backend that throws on load reads as empty", async () => {
    const pin = await load(true);
    pin.setPinBackend({ load: () => Promise.reject(new Error("x")), save: () => Promise.resolve(), clear: () => Promise.resolve() });
    expect(await pin.readPins()).toEqual([]);
  });
});
