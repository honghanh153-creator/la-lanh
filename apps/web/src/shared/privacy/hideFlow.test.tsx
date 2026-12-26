import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import { appRoutes } from "../../app/router";
import { NeutralPage } from "./NeutralPage";
import { NEUTRAL_PATH } from "./paths";
import { useQuickHideClearer } from "./quickHide";
import { QuickHideButton } from "./QuickHideButton";

const state = vi.hoisted(() => ({ on: true }));
vi.mock("./flag", () => ({ QUICK_HIDE_ON: false, quickHideOn: () => state.on }));
const reopen = vi.hoisted(() => vi.fn());
vi.mock("./reopenHome", () => ({ reopenHome: reopen }));

const CANARY = "canary-7f3a9c";
const cleared = vi.fn();

/** A stand-in private screen; the real ones are in privateScreensHide.test.tsx. */
function StandInScreen() {
  const [typed, setTyped] = useState("");
  useQuickHideClearer(() => {
    cleared();
    setTyped("");
  });
  useEffect(() => {
    document.title = typed || "Lá Lành";
  }, [typed]);
  return (
    <main>
      <QuickHideButton />
      <form>
        <input aria-label="ô riêng" onChange={(event) => setTyped(event.target.value)} value={typed} />
      </form>
      <p>{typed}</p>
    </main>
  );
}

function open(start = "/truoc") {
  const router = createMemoryRouter(
    [
      { path: "/truoc", element: <Link to="/rieng">vào</Link> },
      { path: "/rieng", element: <StandInScreen /> },
      { path: NEUTRAL_PATH, element: <NeutralPage /> },
      { path: "/home", element: <p>trang chủ</p> },
    ],
    { initialEntries: [start] },
  );
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}

async function typeCanary() {
  const router = open();
  await userEvent.click(screen.getByRole("link", { name: "vào" }));
  await userEvent.type(screen.getByLabelText("ô riêng"), CANARY);
  expect(document.title).toBe(CANARY);
  return router;
}

const hideButton = () => screen.getByRole("button", { name: "Che nhanh" });
const heading = () => screen.findByRole("heading", { level: 1, name: "Đã che màn hình." });

function stored() {
  return JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie });
}

describe("Che nhanh on a stand-in screen (flag forced on)", () => {
  let fetchSpy: MockInstance<typeof fetch>;

  beforeEach(() => {
    state.on = true;
    cleared.mockClear();
    reopen.mockClear();
    fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));
    localStorage.setItem("giu-lai", "1");
  });
  afterEach(() => {
    fetchSpy.mockRestore();
    localStorage.clear();
  });

  it("one press clears once and shows the neutral page within 300 ms, with no dialog (AC-CN03)", async () => {
    await typeCanary();
    // Timed from the press to the neutral heading entering the page. Finding elements by role is
    // left out: that is the test tool's own cost, and it alone passes 300 ms on a busy machine.
    const button = hideButton();
    const shown = new Promise<number>((resolve) => {
      new MutationObserver((_, observer) => {
        if (document.querySelector("h1")?.textContent !== "Đã che màn hình.") return;
        observer.disconnect();
        resolve(performance.now());
      }).observe(document.body, { childList: true, subtree: true });
    });
    const pressed = performance.now();
    act(() => button.click());
    expect((await shown) - pressed).toBeLessThan(300);
    await heading();
    expect(cleared).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it.each(["{Enter}", " "])("is reached by Tab and pressed with %j, then focus and one announcement (AC-CN04)", async (key) => {
    open("/rieng");
    await userEvent.tab();
    expect(hideButton()).toHaveFocus();
    await userEvent.keyboard(key);
    expect(await heading()).toHaveFocus();
    expect(cleared).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/^Đã che$/));
  });

  it("leaves the canary nowhere, and Back does not bring it back (AC-CN05, CN07, stand-in only)", async () => {
    const router = await typeCanary();
    await userEvent.click(hideButton());
    await heading();
    const everywhere = () => [
      document.documentElement.innerHTML,
      document.title,
      JSON.stringify(router.state.location),
      JSON.stringify(window.history.state),
    ].join(" ");
    expect(everywhere()).not.toContain(CANARY);
    await act(() => router.navigate(-1));
    // The private entry was replaced: Back lands on the screen before it.
    expect(await screen.findByRole("link", { name: "vào" })).toBeInTheDocument();
    expect(everywhere()).not.toContain(CANARY);
    await userEvent.click(screen.getByRole("link", { name: "vào" }));
    expect(screen.getByLabelText("ô riêng")).toHaveValue("");
  });

  it("stores nothing, deletes nothing saved, sends no request and logs nothing (AC-CN06, CN12, CN14)", async () => {
    await typeCanary();
    const before = stored();
    const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));
    await userEvent.click(hideButton());
    await heading();
    expect(stored()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });

  it("the neutral page has one sentence and [Mở lại] only, under the app name (AC-CN10, CN11)", async () => {
    document.title = "tên tính năng riêng";
    open(NEUTRAL_PATH);
    await heading();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Đã che"));
    expect(document.title).toBe("Lá Lành");
    expect(screen.getByRole("main").textContent).toBe("Đã che màn hình.Đã cheMở lại");
    expect(screen.queryAllByRole("link")).toEqual([]);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Mở lại"]);
    await userEvent.click(screen.getByRole("button", { name: "Mở lại" }));
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it("is in the app route table, outside the session check and the bottom bar", async () => {
    const router = createMemoryRouter(appRoutes, { initialEntries: [NEUTRAL_PATH] });
    render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
    await heading();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("flag off: no button, and the neutral path sends the reader to Trang chủ (AC-CN16)", async () => {
    state.on = false;
    const router = open("/rieng");
    expect(screen.queryByRole("button", { name: "Che nhanh" })).toBeNull();
    await act(() => router.navigate(NEUTRAL_PATH));
    expect(await screen.findByText("trang chủ")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/home");
    expect(screen.queryByRole("heading", { name: "Đã che màn hình." })).toBeNull();
  });
});
