import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKPACK_COPY } from "../features/ganh-hom-nay/copy";
import { SESSION_CHANGE_NOTICE_KEY } from "../shared/session/sessionIdentity";
import { testLocks } from "../shared/session/testLocks";
import { appRoutes } from "./router";

// US-29 AC-B04, AC-B35 (#1276): with the switch on, the backpack needs no session and no network.
// The switch is read as true here only; flag.test.ts keeps the real one false.
vi.mock("../features/ganh-hom-nay/flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: false }));

const FIRST = BACKPACK_COPY["web.backpack.ui.items.title"];
const REPLY = BACKPACK_COPY["web.backpack.ui.reply.title"];
const SUPPORT = BACKPACK_COPY["web.backpack.ui.support.link"];

const noSession = () => Promise.resolve(new Response(JSON.stringify({ code: "GUEST_SESSION_MISSING" }), {
  status: 401, headers: { "Content-Type": "application/json" },
}));
const offline = () => Promise.reject(new TypeError("Failed to fetch"));

function open(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

async function reachReply() {
  const user = userEvent.setup();
  for (const name of ["Đồ án, bài tập lớn", "Tiếp", "Nặng", "Một bước đầu"]) {
    await user.click(await screen.findByRole("button", { name }));
  }
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(REPLY);
}

beforeEach(() => {
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  Object.defineProperty(window, "scrollTo", { value: vi.fn(), writable: true });
  localStorage.clear();
  sessionStorage.clear();
  const NativeRequest = globalThis.Request;
  vi.stubGlobal("Request", class extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(input, { ...init, signal: undefined });
    }
  });
});
afterEach(() => {
  Reflect.deleteProperty(document, "visibilityState");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each([["no valid session", noSession], ["offline", offline]] as const)("the backpack with %s", (_, answer) => {
  it.each(["/ganh-hom-nay", "/ganh-hom-nay/", "/Ganh-Hom-Nay"])("shows the flow and its support line at %s and asks for no session", async (path) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(answer);
    const router = open(path);
    expect(await screen.findByRole("heading", { level: 1, name: FIRST })).toBeVisible();
    expect(screen.getByRole("button", { name: SUPPORT })).toBeVisible();
    expect(router.state.location.pathname).toBe(path);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stays on screen, empty, after the tab is restored", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(answer);
    const router = open("/ganh-hom-nay");
    await reachReply();

    await act(async () => {
      setVisibility("hidden");
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      setVisibility("visible");
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });

    expect(screen.getByRole("heading", { level: 1, name: FIRST })).toBeVisible();
    expect(screen.getByRole("button", { name: SUPPORT })).toBeVisible();
    expect(router.state.location.pathname).toBe("/ganh-hom-nay");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

it("drops the pick when another window changes the session (AC-B28)", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(offline);
  open("/ganh-hom-nay");
  await reachReply();
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key: "another-key" }));
  });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(REPLY);
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_CHANGE_NOTICE_KEY }));
  });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(FIRST);
});

it("still sends a private route without a session to onboarding", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(noSession);
  const router = open("/saved");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/welcome"));
});
