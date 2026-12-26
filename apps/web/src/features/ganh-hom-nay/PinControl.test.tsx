import { act, render, screen, waitFor } from "@testing-library/react";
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
const backend: PinBackend = {
  load: () => Promise.resolve([...stored]),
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

  it("clearing personal data on the device clears the pins (AC-P08)", async () => {
    stored = ["exam"];
    const { BackpackEntryCard } = await setup();
    render(<MemoryRouter><BackpackEntryCard noteDate="2026-12-20" /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(text("web.backpack.pin.home_line.one"))).toBeTruthy());
    act(() => {
      window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
    });
    await waitFor(() => expect(stored).toEqual([]));
    await waitFor(() => expect(screen.queryByText(/món đang ghim/)).toBeNull());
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
