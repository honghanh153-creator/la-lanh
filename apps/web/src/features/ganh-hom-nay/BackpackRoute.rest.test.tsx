import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../app/AppShell";
import { testLocks } from "../../shared/session/testLocks";
import { HOME_COMPACT_COPY } from "../home/compact/copy";
import { RestPage } from "../home/compact/RestPage";
import { BackpackRoute } from "./BackpackRoute";
import { REST_PATH } from "./paths";

// The flag stays false in the app (flag.test.ts); here the page is read as if it were switched on.
vi.mock("./flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: false }));

// US-29 AC-B35 (#1276, Codex on #1550): when the flow's code does not arrive, "Ngồi cùng Lá" must reach
// the rest page whatever the session is. The route is mounted behind the real AppShell, so the real
// session gate decides what happens to every address the link could point at.
const missing = () => Promise.resolve(new Response(JSON.stringify({ code: "GUEST_SESSION_MISSING" }), { status: 401 }));
const offline = () => Promise.reject(new TypeError("network down"));

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderBackpack(session: () => Promise<Response>) {
  vi.spyOn(globalThis, "fetch").mockImplementation(session);
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/ganh-hom-nay"]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/ganh-hom-nay" element={<BackpackRoute load={() => Promise.reject(new Error("chunk"))} />} />
            <Route path="/nghi" element={<RestPage />} />
            <Route path="/home" element={<p>Hôm nay của bạn</p>} />
            <Route path="/welcome" element={<p>Bắt đầu</p>} />
          </Route>
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the way to rest from the load-failed screen (AC-B35)", () => {
  it("points at an address that needs no session", () => {
    expect(REST_PATH).toBe("/nghi");
  });

  it.each([
    ["there is no session", missing],
    ["the device is offline", offline],
  ])("opens the real rest page when %s", async (_name, session) => {
    renderBackpack(session);
    await userEvent.click(await screen.findByRole("link", { name: "Ngồi cùng Lá" }));
    expect(await screen.findByRole("heading", { level: 1, name: HOME_COMPACT_COPY.restTitle })).toBeInTheDocument();
    expect(screen.getByText(HOME_COMPACT_COPY.restBreath)).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/nghi");
    expect(screen.queryByText("Bắt đầu")).not.toBeInTheDocument();
  });
});
