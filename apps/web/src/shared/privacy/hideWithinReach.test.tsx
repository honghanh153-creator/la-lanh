import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppSheet } from "../ui/AppSheet";
import { ResonanceFeedback } from "../ui/ResonanceFeedback";
import { NEUTRAL_PATH } from "./paths";
import { QuickHideButton } from "./QuickHideButton";

const state = vi.hoisted(() => ({ on: true }));
vi.mock("./flag", () => ({ QUICK_HIDE_ON: false, quickHideOn: () => state.on }));

function Screen({ wired = true }: { wired?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <main>
      {wired ? <QuickHideButton /> : null}
      <button onClick={() => setOpen(true)} type="button">Mở bảng</button>
      <AppSheet onClose={() => setOpen(false)} open={open} title="Bảng thử">
        <button type="button">Cuối</button>
      </AppSheet>
      <ResonanceFeedback consented={false} onSubmit={vi.fn()} pending={false} selected={null} />
    </main>
  );
}

function show(wired = true) {
  const router = createMemoryRouter(
    [{ path: "/", element: <Screen wired={wired} /> }, { path: NEUTRAL_PATH, element: <p>Trang trung tính</p> }],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return userEvent.setup();
}

const hide = () => screen.getByRole("button", { name: "Che nhanh" });
const scrollRowTo = (top: number) => {
  vi.spyOn(HTMLDivElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 300, 44));
  act(() => { window.dispatchEvent(new Event("scroll")); });
};

beforeEach(() => { state.on = true; });
afterEach(() => { vi.restoreAllMocks(); });

describe("Che nhanh stays within reach (AC-CN01, AC-CN04)", () => {
  it("moves into an open sheet, inside its focus loop, and back to the page when the sheet closes", async () => {
    const user = show();
    expect(screen.getByRole("main")).toContainElement(hide());

    await user.click(screen.getByRole("button", { name: "Mở bảng" }));
    const sheet = screen.getByRole("dialog", { name: "Bảng thử" });
    expect(sheet).toContainElement(hide());
    expect(screen.getByRole("button", { name: "Đóng" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(hide()).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Cuối" })).toHaveFocus();
    await user.tab();
    expect(hide()).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("main")).toContainElement(hide());
  });

  it("hides in one press from a sheet and from the resonance consent", async () => {
    const user = show();
    await user.click(screen.getByRole("button", { name: "Trúng" }));
    expect(screen.getByRole("dialog", { name: "Giữ phản hồi này?" })).toContainElement(hide());
    await user.click(hide());
    expect(await screen.findByText("Trang trung tính")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is pinned once its row is above the screen, keeps the focus and the row's height, and goes back", () => {
    show();
    const button = hide();
    button.focus();
    scrollRowTo(-1);
    expect(hide()).toBe(button);
    expect(button).toHaveFocus();
    expect(button).toHaveClass("quick-hide__button--pinned");
    expect(button.parentElement).toHaveStyle({ minHeight: "44px" });
    scrollRowTo(0);
    expect(button).not.toHaveClass("quick-hide__button--pinned");
    expect(button.parentElement?.style.minHeight).toBe("");
  });

  it("adds nothing to a sheet over a screen without the button", async () => {
    const user = show(false);
    await user.click(screen.getByRole("button", { name: "Mở bảng" }));
    expect(screen.queryByRole("button", { name: "Che nhanh" })).toBeNull();
  });

  it("renders nothing while the flag is off", async () => {
    state.on = false;
    const user = show();
    await user.click(screen.getByRole("button", { name: "Mở bảng" }));
    expect(screen.queryByRole("button", { name: "Che nhanh" })).toBeNull();
    expect(document.querySelector("[class*=quick-hide]")).toBeNull();
  });
});
