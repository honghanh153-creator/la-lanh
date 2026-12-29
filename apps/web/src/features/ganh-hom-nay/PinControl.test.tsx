import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { LOCAL_ERASE_FAILED } from "../profile/historyClearCopy";
import { BACKPACK_COPY } from "./copy";
import { QUICK_HIDE_EVENT } from "../../shared/privacy/quickHide";
import type { PinBackend } from "./pin";

vi.mock("./flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: true }));

const text = (id: keyof typeof BACKPACK_COPY) => BACKPACK_COPY[id];

let stored: string[] = [];
let failClear = false;
let failLoad = false;
let loads = 0;
const backend: PinBackend = {
  load: () => (loads++, failLoad ? Promise.reject(new Error("offline")) : Promise.resolve([...stored])),
  save: (codes) => {
    stored = [...codes];
    return Promise.resolve();
  },
  clear: () => {
    if (failClear) return Promise.reject(new Error("no"));
    stored = [];
    return Promise.resolve();
  },
};

async function setup(withBackend = true) {
  const { setPinBackend } = await import("./pin");
  setPinBackend(withBackend ? backend : null);
  const { BackpackPage } = await import("./BackpackPage");
  const { BackpackEntryCard } = await import("./BackpackEntryCard");
  return { BackpackPage, BackpackEntryCard };
}

async function reach(user: ReturnType<typeof userEvent.setup>) {
  // A pinned item comes pre-selected (AC-P07); otherwise pick it.
  if (stored.includes("exam")) {
    await screen.findByRole("button", { name: "Thi", pressed: true });
  } else {
    await user.click(screen.getByRole("button", { name: "Thi" }));
  }
  await user.click(screen.getByRole("button", { name: "Tiếp" }));
  await user.click(screen.getByRole("button", { name: "Nặng" }));
  await user.click(screen.getByRole("button", { name: "Một bước đầu" }));
}

beforeEach(() => {
  stored = [];
  failClear = false;
  failLoad = false;
  loads = 0;
});
afterEach(async () => {
  const { setPinBackend } = await import("./pin");
  setPinBackend(null);
});

describe("pin UI (flags mocked on; the real ones stay false)", () => {
  it("shows no pin control and no home line when no storage is chosen", async () => {
    const { BackpackPage, BackpackEntryCard } = await setup(false);
    const user = userEvent.setup();
    render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
    expect(screen.queryByText(/món đang ghim/)).toBeNull();
    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    await reach(user);
    expect(screen.queryByRole("button", { name: text("web.backpack.pin.button") })).toBeNull();
    expect(screen.getByText(text("web.backpack.reply.truth"))).toBeTruthy();
  });

  it("asks first: shows the consent sentence, saves only after [Ghim], [Thôi] saves nothing", async () => {
    const { BackpackPage } = await setup();
    const user = userEvent.setup();
    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    await reach(user);
    await user.click(screen.getByRole("button", { name: text("web.backpack.pin.button") }));
    expect(screen.getByText(text("web.backpack.pin.consent.device"))).toBeTruthy();
    expect(stored).toEqual([]);
    await user.click(screen.getByRole("button", { name: text("web.backpack.pin.cancel") }));
    expect(stored).toEqual([]);
    await user.click(screen.getByRole("button", { name: text("web.backpack.pin.button") }));
    await user.click(screen.getByRole("button", { name: text("web.backpack.pin.confirm") }));
    await waitFor(() => expect(stored).toEqual(["exam"]));
    // The truth line now says the pin stays (AC-B19, AC-P05).
    expect(screen.getByText(text("web.backpack.reply.truth_pinned"))).toBeTruthy();
    expect(screen.queryByText(text("web.backpack.reply.truth"))).toBeNull();
  });

  it("Che nhanh clears the pick but not the pin (AC-P03)", async () => {
    stored = ["exam"];
    const { BackpackPage } = await setup();
    const user = userEvent.setup();
    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Thi", pressed: true })).toBeTruthy());
    act(() => {
      window.dispatchEvent(new Event(QUICK_HIDE_EVENT));
    });
    expect(screen.queryByRole("button", { name: "Thi", pressed: true })).toBeNull();
    expect(stored).toEqual(["exam"]);
    expect(user).toBeTruthy();
  });

  it("clearing personal data on the device clears the pins, with the card on screen (AC-P08)", async () => {
    stored = ["exam"];
    const { BackpackEntryCard } = await setup();
    const { clearPersonalDataOnDevice } = await import("../../shared/storage/clearPersonalData");
    render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy());
    await act(async () => {
      await clearPersonalDataOnDevice();
    });
    expect(stored).toEqual([]);
    await waitFor(() => expect(screen.queryByText(/món đang ghim/)).toBeNull());
  });

  it("the event alone does not clear the store: the shared erase does, and the screen follows the store", async () => {
    stored = ["exam"];
    failClear = true;
    const { BackpackEntryCard } = await setup();
    const { clearPersonalDataOnDevice } = await import("../../shared/storage/clearPersonalData");
    render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy());
    // The erase is refused: the store still holds the pin, so the screen must still show it.
    await act(async () => {
      await expect(clearPersonalDataOnDevice()).rejects.toThrow();
    });
    expect(stored).toEqual(["exam"]);
    expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy();
  });

  it("a read that was still on its way when the pins were erased does not bring them back (AC-P08)", async () => {
    stored = ["exam"];
    const { setPinBackend, clearPins } = await import("./pin");
    const { usePins } = await import("./usePins");
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    setPinBackend({ ...backend, load: async () => { const snapshot = [...stored]; await held; return snapshot; } });
    const { result } = renderHook(() => usePins());
    await act(async () => {
      await clearPins();
      window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
    });
    await act(async () => {
      release();
      await held;
    });
    expect(stored).toEqual([]);
    expect(result.current.pins).toEqual([]);
  });

  it("a pin that was still being saved when the pins were erased does not show up afterwards (AC-P08)", async () => {
    const { setPinBackend, clearPins } = await import("./pin");
    const { usePins } = await import("./usePins");
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let saving = false;
    setPinBackend({ ...backend, save: async (codes) => { saving = true; await held; return backend.save(codes); } });
    const { result } = renderHook(() => usePins());
    let adding!: Promise<unknown>;
    await act(async () => {
      adding = result.current.pin("exam");
      await waitFor(() => expect(saving).toBe(true));
    });
    await act(async () => {
      const erasing = clearPins();
      release();
      await Promise.all([adding, erasing]);
    });
    expect(stored).toEqual([]);
    expect(result.current.pins).toEqual([]);
  });

  // Codex P1 round 2 on #1543: a first read that is still on its way must not undo a reset of the
  // page (AC-B27) or a pin that was saved after it began. Each case holds the first read open.
  describe("a first read held open (AC-B27, AC-P07)", () => {
    let release!: () => void;
    let held: Promise<void>;
    let firstSnapshot: string[];
    let calls: number;
    const holdFirstLoad = async (snapshot: string[]) => {
      const { setPinBackend } = await import("./pin");
      held = new Promise<void>((resolve) => { release = resolve; });
      firstSnapshot = snapshot;
      calls = 0;
      setPinBackend({
        ...backend,
        load: async () => {
          calls += 1;
          if (calls > 1) return [...stored];
          await held;
          return [...firstSnapshot];
        },
      });
    };
    afterEach(() => {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    });

    const leave: Record<string, () => void> = {
      "the tab is hidden": () => {
        Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      },
      "the page is left (pagehide)": () => { window.dispatchEvent(new Event("pagehide")); },
      "Che nhanh fires": () => { window.dispatchEvent(new Event(QUICK_HIDE_EVENT)); },
    };
    it.each(Object.keys(leave))("does not pick the pinned item again when %s before the read ends", async (when) => {
      stored = ["exam"];
      await setup();
      await holdFirstLoad(["exam"]);
      const { BackpackPage } = await import("./BackpackPage");
      render(<MemoryRouter><BackpackPage /></MemoryRouter>);
      act(() => leave[when]());
      await act(async () => {
        release();
        await held;
      });
      await screen.findByRole("button", { name: "Thi", pressed: false });
      expect(screen.queryByRole("button", { name: "Thi", pressed: true })).toBeNull();
    });

    it("still picks the pinned item for a page that was not left (AC-P07)", async () => {
      stored = ["exam"];
      await setup();
      await holdFirstLoad(["exam"]);
      const { BackpackPage } = await import("./BackpackPage");
      render(<MemoryRouter><BackpackPage /></MemoryRouter>);
      await act(async () => {
        release();
        await held;
      });
      await screen.findByRole("button", { name: "Thi", pressed: true });
    });

    it("a late empty read does not hide a pin that was saved after it began", async () => {
      stored = [];
      await setup();
      await holdFirstLoad([]);
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      await act(async () => {
        await result.current.pin("exam");
      });
      expect(result.current.pins).toEqual(["exam"]);
      await act(async () => {
        release();
        await held;
      });
      expect(result.current.pins).toEqual(["exam"]);
    });

    it("a late read that still lists a pin does not bring back one that was removed after it began", async () => {
      stored = ["exam"];
      await setup();
      await holdFirstLoad(["exam"]);
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      await act(async () => {
        await result.current.unpin("exam");
      });
      expect(result.current.pins).toEqual([]);
      await act(async () => {
        release();
        await held;
      });
      expect(result.current.pins).toEqual([]);
    });

    it("fence drops the read that began before it and reads again", async () => {
      stored = ["job_search"];
      await setup();
      await holdFirstLoad(["exam"]);
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      act(() => {
        result.current.fence();
      });
      await waitFor(() => expect(result.current.pins).toEqual(["job_search"]));
      await act(async () => {
        release();
        await held;
      });
      expect(result.current.pins).toEqual(["job_search"]);
    });
  });

  // Codex P1 round 3 on #1543: a read that failed is "unknown", never "no pins". Nothing on screen may
  // claim that nothing is kept, hide a stored pin or its count because the store could not be read.
  describe("a read that fails is not an empty store (AC-B19, AC-P05)", () => {
    const pickJobSearchAndReply = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(screen.getByRole("button", { name: /Tìm việc/ }));
      await user.click(screen.getByRole("button", { name: "Tiếp" }));
      await user.click(screen.getByRole("button", { name: "Nặng" }));
      await user.click(screen.getByRole("button", { name: "Một bước đầu" }));
    };

    it("does not say that nothing is kept when the pins could not be read", async () => {
      stored = ["exam"];
      failLoad = true;
      const { BackpackPage } = await setup();
      const user = userEvent.setup();
      render(<MemoryRouter><BackpackPage /></MemoryRouter>);
      await pickJobSearchAndReply(user);
      await screen.findByRole("heading", { name: text("web.backpack.ui.reply.title") });
      expect(screen.queryByText(text("web.backpack.reply.truth"))).toBeNull();
      expect(screen.queryByText(text("web.backpack.reply.truth_pinned"))).toBeNull();
    });

    it("does not say it while the first read is still on its way", async () => {
      stored = [];
      const { setPinBackend } = await import("./pin");
      const { BackpackPage } = await setup();
      let release!: () => void;
      const held = new Promise<void>((resolve) => { release = resolve; });
      setPinBackend({ ...backend, load: async () => { await held; return [...stored]; } });
      const user = userEvent.setup();
      render(<MemoryRouter><BackpackPage /></MemoryRouter>);
      await pickJobSearchAndReply(user);
      await screen.findByRole("heading", { name: text("web.backpack.ui.reply.title") });
      expect(screen.queryByText(text("web.backpack.reply.truth"))).toBeNull();
      await act(async () => {
        release();
        await held;
      });
      expect(await screen.findByText(text("web.backpack.reply.truth"))).toBeTruthy();
    });

    it("says it after a read that worked and found nothing", async () => {
      stored = [];
      const { BackpackPage } = await setup();
      const user = userEvent.setup();
      render(<MemoryRouter><BackpackPage /></MemoryRouter>);
      await pickJobSearchAndReply(user);
      expect(await screen.findByText(text("web.backpack.reply.truth"))).toBeTruthy();
    });

    it("keeps the pins it already knew when reading again fails (hook)", async () => {
      stored = ["exam"];
      await setup();
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      await waitFor(() => expect(result.current.status).toBe("ready"));
      expect(result.current.pins).toEqual(["exam"]);
      failLoad = true;
      act(() => {
        window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
      });
      await waitFor(() => expect(result.current.status).toBe("error"));
      expect(result.current.pins).toEqual(["exam"]);
      failLoad = false;
      act(() => result.current.fence());
      await waitFor(() => expect(result.current.status).toBe("ready"));
    });

    it("reports loading, then error when the first read fails, with no pins invented (hook)", async () => {
      stored = ["exam"];
      failLoad = true;
      await setup();
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      expect(result.current.status).toBe("loading");
      await waitFor(() => expect(result.current.status).toBe("error"));
      expect(result.current.pins).toEqual([]);
    });

    it("a failed pin because the store cannot be read reads the store again", async () => {
      stored = ["exam"];
      failLoad = true;
      await setup();
      const { usePins } = await import("./usePins");
      const { result } = renderHook(() => usePins());
      await waitFor(() => expect(result.current.status).toBe("error"));
      failLoad = false;
      await act(async () => {
        await result.current.pin("job_search");
      });
      await waitFor(() => expect(result.current.status).toBe("ready"));
      expect(result.current.pins).toEqual(["exam", "job_search"]);
    });

    it("keeps the count on the home card when reading again fails", async () => {
      stored = ["exam"];
      const { BackpackEntryCard } = await setup();
      render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
      await waitFor(() => expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy());
      failLoad = true;
      const before = loads;
      act(() => {
        window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
      });
      await waitFor(() => expect(loads).toBeGreaterThan(before));
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy();
    });

    it("keeps the unpin button of a stored pin when reading again fails", async () => {
      stored = ["exam"];
      const { PinControl } = await import("./PinControl");
      const { usePins } = await import("./usePins");
      await setup();
      const Probe = () => <PinControl items={["exam"]} pins={usePins()} />;
      render(<Probe />);
      await screen.findByRole("button", { name: text("web.backpack.pin.unpin") });
      failLoad = true;
      const before = loads;
      act(() => {
        window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
      });
      await waitFor(() => expect(loads).toBeGreaterThan(before));
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByRole("button", { name: text("web.backpack.pin.unpin") })).toBeTruthy();
    });
  });

  it("home shows only the count, never a name (AC-P04)", async () => {
    stored = ["exam", "job_search"];
    const { BackpackEntryCard } = await setup();
    const { container } = render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(text("web.backpack.pin.home_line.two"))).toBeTruthy());
    expect(container.textContent).not.toMatch(/Thi|tìm việc|Tìm việc/);
  });

  it("a failed unpin keeps the item and shows the erase-failed sentence (AC-P03)", async () => {
    stored = ["exam"];
    failClear = true;
    const { BackpackPage } = await setup();
    const user = userEvent.setup();
    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    await reach(user);
    await user.click(await screen.findByRole("button", { name: text("web.backpack.pin.unpin") }));
    await waitFor(() => expect(screen.getByText(LOCAL_ERASE_FAILED.text)).toBeTruthy());
    expect(screen.getByRole("button", { name: text("web.backpack.pin.unpin") })).toBeTruthy();
    expect(stored).toEqual(["exam"]);
  });

  it("unpin removes at once", async () => {
    stored = ["exam"];
    const { BackpackPage } = await setup();
    const user = userEvent.setup();
    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    await reach(user);
    await user.click(await screen.findByRole("button", { name: text("web.backpack.pin.unpin") }));
    await waitFor(() => expect(stored).toEqual([]));
  });
});
