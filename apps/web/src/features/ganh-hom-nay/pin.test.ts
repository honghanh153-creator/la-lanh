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

  it("a backend that throws on load reads as unknown (null), never as empty (Codex P1 round 3 on #1543)", async () => {
    const pin = await load(true);
    pin.setPinBackend({ load: () => Promise.reject(new Error("x")), save: () => Promise.resolve(), clear: () => Promise.resolve() });
    expect(await pin.readPins()).toBeNull();
  });

  it("an empty store that was read fine is an empty list, not unknown", async () => {
    const pin = await load(true);
    pin.setPinBackend(fake().backend);
    expect(await pin.readPins()).toEqual([]);
  });
});

// Codex P1 on #1543: a pin operation that was already running must not bring pins back after they
// were erased (AC-P08). Each case holds one backend call open on purpose, erases, then lets it go.
function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

describe("pinStore: erasure wins over a pending pin operation (AC-P08)", () => {
  it("addPin held at load, then erased: the late add saves nothing", async () => {
    const pin = await load(true);
    const f = fake();
    const hold = gate();
    const slow: PinBackend = { ...f.backend, load: async () => { await hold.opened; return f.backend.load(); } };
    pin.setPinBackend(slow);
    const adding = pin.addPin("exam");
    const erasing = pin.clearPins();
    hold.open();
    expect(await adding).toEqual({ ok: false, reason: "erased" });
    expect(await erasing).toBe(true);
    expect(f.calls.save).toBe(0);
    expect(f.get()).toEqual([]);
  });

  it("removePin held at load, then erased: it does not write back an older snapshot", async () => {
    const pin = await load(true);
    const f = fake(["exam", "job_search"]);
    const hold = gate();
    pin.setPinBackend({ ...f.backend, load: async () => { await hold.opened; return f.backend.load(); } });
    const removing = pin.removePin("exam");
    const erasing = pin.clearPins();
    hold.open();
    expect(await removing).toEqual({ ok: false, reason: "erased" });
    expect(await erasing).toBe(true);
    expect(f.calls.save).toBe(0);
    expect(f.get()).toEqual([]);
  });

  it("an add started after the erase began, but queued behind it, is also dropped", async () => {
    const pin = await load(true);
    const f = fake();
    const hold = gate();
    pin.setPinBackend({ ...f.backend, load: async () => { await hold.opened; return f.backend.load(); } });
    const first = pin.addPin("exam");
    const erasing = pin.clearPins();
    const later = pin.addPin("job_search");
    hold.open();
    await Promise.all([first, erasing, later]);
    // `later` began after the erase, so it is a new choice: it may save, but only after the erase.
    expect(f.get()).toEqual(["job_search"]);
    expect(await first).toEqual({ ok: false, reason: "erased" });
  });

  it("a save already running when the erase begins finishes first, then the erase empties the store", async () => {
    const pin = await load(true);
    const f = fake();
    const hold = gate();
    let saving = false;
    pin.setPinBackend({
      ...f.backend,
      save: async (codes) => { saving = true; await hold.opened; return f.backend.save(codes); },
    });
    const adding = pin.addPin("exam");
    await vi.waitFor(() => expect(saving).toBe(true));
    const erasing = pin.clearPins();
    hold.open();
    await Promise.all([adding, erasing]);
    expect(f.get()).toEqual([]);
  });

  it("the erase generation moves when pins are erased, so a screen can drop late answers", async () => {
    const pin = await load(true);
    pin.setPinBackend(fake().backend);
    const before = pin.pinsEraseGeneration();
    await pin.clearPins();
    expect(pin.pinsEraseGeneration()).toBeGreaterThan(before);
  });

  it("two pins added at the same moment both stay (writes are one after another)", async () => {
    const pin = await load(true);
    const f = fake();
    pin.setPinBackend(f.backend);
    const [a, b] = await Promise.all([pin.addPin("exam"), pin.addPin("job_search")]);
    expect(a.ok && b.ok).toBe(true);
    expect(f.get().sort()).toEqual(["exam", "job_search"]);
  });

  it("clearPins reports false when the store refuses, and true when nothing is plugged in", async () => {
    const pin = await load(true);
    expect(await pin.clearPins()).toBe(true);
    pin.setPinBackend(fake(["exam"], { failClear: true }).backend);
    expect(await pin.clearPins()).toBe(false);
  });
});

describe("pinStore: a failed read is not an empty store (Codex P2 on #1543)", () => {
  const broken = (stored: string[]) => {
    const f = fake(stored);
    return { f, backend: { ...f.backend, load: () => Promise.reject(new Error("offline")) } };
  };

  it("addPin refuses and never overwrites the two pins it could not read", async () => {
    const pin = await load(true);
    const { f, backend } = broken(["exam", "job_search"]);
    pin.setPinBackend(backend);
    expect(await pin.addPin("coursework")).toEqual({ ok: false, reason: "failed" });
    expect(f.calls.save).toBe(0);
    expect(f.get()).toEqual(["exam", "job_search"]);
  });

  it("removePin refuses and never clears what it could not read", async () => {
    const pin = await load(true);
    const { f, backend } = broken(["exam", "job_search"]);
    pin.setPinBackend(backend);
    expect(await pin.removePin("exam")).toEqual({ ok: false, reason: "failed" });
    expect(f.calls.clear + f.calls.save).toBe(0);
    expect(f.get()).toEqual(["exam", "job_search"]);
  });
});
