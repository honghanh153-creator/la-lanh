import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactElement } from "react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuickHideButton } from "../../shared/privacy/QuickHideButton";
import { QuickHideHost } from "../../shared/privacy/QuickHideHost";
import { useQuickHideClearer } from "../../shared/privacy/quickHide";
import { TarotPage } from "../tarot/TarotPage";
import { QuickHideNeutralPage } from "./QuickHideNeutralPage";

vi.mock("../../shared/privacy/quickHideFlag", () => ({ quickHideOn: () => true, QUICK_HIDE_ON: false }));
vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, createTarotGuest: vi.fn(), getSession: vi.fn(), getTarotSession: vi.fn(), startTarotSession: vi.fn() };
});

const CANARY = "canary-che-nhanh-7731";

function PrivateScreen() {
  const [typed, setTyped] = useState("");
  useQuickHideClearer(() => setTyped(""));
  return (
    <main>
      <QuickHideButton />
      <textarea aria-label="chữ riêng" onChange={(event) => setTyped(event.target.value)} value={typed} />
    </main>
  );
}

function Layout() {
  return <><QuickHideHost /><Outlet /></>;
}

function setup(screen: ReactElement, entries = ["/home", "/rieng"]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [{
      element: <Layout />,
      children: [
        { path: "/home", element: <p>Trang chủ thật</p> },
        { path: "/rieng", element: screen },
        { path: "/tarot", element: screen },
        { path: "/che", element: <QuickHideNeutralPage /> },
      ],
    }],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  );
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { client, router };
}

function trace() {
  return JSON.stringify({ storage: { ...localStorage, ...sessionStorage }, cookie: document.cookie, windowName: window.name, state: window.history.state ?? null });
}

// US-28 AC-CN03, CN05–CN07, CN10, CN11.
describe("Che nhanh", () => {
  afterEach(() => { localStorage.clear(); sessionStorage.clear(); vi.restoreAllMocks(); });

  it("goes to the neutral page at once and leaves no canary anywhere it can be found", async () => {
    const user = userEvent.setup();
    const { client, router } = setup(<PrivateScreen />);
    client.setQueryData(["tarot", "session"], { question: CANARY });
    await user.type(screen.getByLabelText("chữ riêng"), CANARY);
    const before = trace();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));

    await user.click(screen.getByRole("button", { name: "Che nhanh" }));

    expect(await screen.findByRole("heading", { name: "Đã che" })).toHaveFocus();
    expect(router.state.location.pathname).toBe("/che");
    expect(document.body.textContent).not.toContain(CANARY);
    expect(document.title).not.toContain(CANARY);
    expect(router.state.location.search + router.state.location.hash).not.toContain(CANARY);
    await waitFor(() => expect(client.getQueryData(["tarot", "session"])).toBeUndefined());
    expect(trace()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Back does not bring the private screen (and its words) back: the entry was replaced.
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/home");
    expect(document.body.textContent).not.toContain(CANARY);
  });

  it("opens Trang chủ again from the neutral page, with the private screen empty when revisited", async () => {
    const user = userEvent.setup();
    const { router } = setup(<PrivateScreen />);
    await user.type(screen.getByLabelText("chữ riêng"), CANARY);
    await user.click(screen.getByRole("button", { name: "Che nhanh" }));
    await user.click(await screen.findByRole("link", { name: "Mở lại" }));
    expect(router.state.location.pathname).toBe("/home");
    await act(() => router.navigate("/rieng"));
    expect(screen.getByLabelText("chữ riêng")).toHaveValue("");
  });

  it("has a button that is at least 44px and named, and the neutral page tells a screen reader", async () => {
    const user = userEvent.setup();
    setup(<PrivateScreen />);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/shared/privacy/quick-hide.css", "utf8"));
    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/min-width:\s*44px/);
    await user.click(screen.getByRole("button", { name: "Che nhanh" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Chữ đang chọn đã được xóa.");
  });

  it("clears the Tarot question, the real private screen with free text", async () => {
    const user = userEvent.setup();
    const { router } = setup(<TarotPage />, ["/home", "/tarot"]);
    await user.type(screen.getByRole("textbox", { name: /Câu hỏi của bạn/ }), CANARY);
    expect(screen.getByRole("textbox", { name: /Câu hỏi của bạn/ })).toHaveValue(CANARY);
    await user.click(screen.getByRole("button", { name: "Che nhanh" }));
    expect(await screen.findByRole("heading", { name: "Đã che" })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(CANARY);
    await act(() => router.navigate("/tarot"));
    expect(screen.getByRole("textbox", { name: /Câu hỏi của bạn/ })).toHaveValue("");
  });
});
