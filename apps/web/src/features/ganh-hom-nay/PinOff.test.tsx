import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BackpackEntryCard } from "./BackpackEntryCard";
import { BackpackPage } from "./BackpackPage";
import { BACKPACK_COPY } from "./copy";
import { setPinBackend } from "./pin";

// US-29 AC-P01 (#1276 AC3): the backpack is on, the pin lock is off and a storage is plugged in.
// The second lock alone must keep the screens without a pin and the storage untouched.
vi.mock("./flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: false }));

afterEach(() => setPinBackend(null));

describe("pin lock off with a storage plugged in (AC-P01)", () => {
  it("shows no pin button and no home count, and never touches the storage", async () => {
    const calls = { load: 0, save: 0, clear: 0 };
    setPinBackend({
      load: () => (calls.load++, Promise.resolve(["exam"])),
      save: () => (calls.save++, Promise.resolve()),
      clear: () => (calls.clear++, Promise.resolve()),
    });
    const user = userEvent.setup();

    const card = render(<MemoryRouter><BackpackEntryCard /></MemoryRouter>);
    await act(async () => {});
    expect(screen.getByRole("link", { name: BACKPACK_COPY["web.backpack.ui.card.open"] })).toBeTruthy();
    expect(screen.queryByText(BACKPACK_COPY["web.backpack.pin.home_line.one"])).toBeNull();
    card.unmount();

    render(<MemoryRouter><BackpackPage /></MemoryRouter>);
    for (const name of ["Thi", "Tiếp", "Nặng", "Một bước đầu"]) {
      await user.click(screen.getByRole("button", { name }));
    }
    await act(async () => {});
    expect(screen.getByText(BACKPACK_COPY["web.backpack.reply.truth"])).toBeTruthy();
    expect(screen.queryByRole("button", { name: BACKPACK_COPY["web.backpack.pin.button"] })).toBeNull();
    expect(calls).toEqual({ load: 0, save: 0, clear: 0 });
  });
});
