import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SESSION_EPOCH_KEY, SESSION_CHANGE_NOTICE_KEY, SESSION_RESTART_REQUIRED_KEY } from "../shared/session/sessionIdentity";
import { SessionBoundary } from "./SessionBoundary";
import { AppSheet } from "../shared/ui/AppSheet";
import { testLocks, testRequestUrl } from "../shared/session/testLocks";

function response(epoch: string) {
  return new Response(JSON.stringify({ state: "active", onboarding_status: "completed",
    expires_at: "2026-11-09T00:00:00Z", session_epoch: epoch }), { status: 200 });
}

function renderPrivate() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["daily-note"], { title: "cached private A" });
  const router = createMemoryRouter([
    { path: "/home", element: <SessionBoundary><p>Private reading</p></SessionBoundary> },
    { path: "/welcome", element: <p>Start safely</p> },
  ], { initialEntries: ["/home"] });
  const view = render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { client, router, unmount: view.unmount };
}

beforeEach(() => {
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  localStorage.clear(); sessionStorage.clear();
  document.cookie = "la_lanh_csrf=; Max-Age=0; path=/";
  // Memory-router Request uses undici while jsdom owns AbortSignal. Only the
  // router's synthetic Request needs this adapter; API abort signals stay real.
  const NativeRequest = globalThis.Request;
  vi.stubGlobal("Request", class extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(input, { ...init, signal: undefined });
    }
  });
});
afterEach(() => {
  document.cookie = "la_lanh_csrf=; Max-Age=0; path=/";
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

it("polls a changed cookie without focus or storage events and hides until verified", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  document.cookie = "la_lanh_csrf=owner-a; path=/";
  let finish: (value: Response) => void = () => { throw new Error("Poll not started"); };
  const requests = vi.spyOn(globalThis, "fetch")
    .mockImplementation((url) => {
      if (testRequestUrl(url).endsWith("/session/renew")) return Promise.resolve(response("epoch-a"));
      if (requests.mock.calls.filter(([path]) => testRequestUrl(path).endsWith("/session")).length === 1) return Promise.resolve(response("epoch-a"));
      return new Promise((resolve) => { finish = resolve; });
    });
  const { client } = renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  document.cookie = "la_lanh_csrf=owner-b; path=/";
  await waitFor(() => expect(requests.mock.calls.filter(([path]) => testRequestUrl(path).endsWith("/session"))).toHaveLength(2));
  expect(screen.getByText("Private reading")).not.toBeVisible();
  await act(async () => { finish(response("epoch-b")); await Promise.resolve(); });
  expect(await screen.findByText("Start safely")).toBeVisible();
  expect(client.getQueryData(["daily-note"])).toBeUndefined();
});

it("removes its cookie polling timer when the private boundary unmounts", async () => {
  const interval = vi.spyOn(window, "setInterval");
  const clear = vi.spyOn(window, "clearInterval");
  vi.spyOn(globalThis, "fetch").mockResolvedValue(response("epoch-a"));
  const { unmount } = renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  const poll = interval.mock.results[0]?.value;
  expect(poll).toBeDefined();
  unmount();
  expect(clear).toHaveBeenCalledWith(poll);
});

it("does not mount private content before session verification", async () => {
  let finish: (value: Response) => void = () => { throw new Error("Session check not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  renderPrivate();
  expect(screen.queryByText("Private reading")).not.toBeInTheDocument();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  await act(async () => { finish(response("epoch-a")); await Promise.resolve(); });
  expect(await screen.findByText("Private reading")).toBeVisible();
});

it("does not silently render B when A's stored epoch no longer matches the server", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockResolvedValue(response("epoch-b"));
  const { client, router } = renderPrivate();
  expect(await screen.findByText("Start safely")).toBeVisible();
  expect(screen.queryByText("Private reading")).not.toBeInTheDocument();
  expect(router.state.location.state).toMatchObject({ sessionChanged: true });
  expect(client.getQueryData(["daily-note"])).toBeUndefined();
});

it("revalidates on tab focus and clears private queries when a sibling tab has changed guest", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockResolvedValueOnce(response("epoch-b"));
  const { client } = renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => { window.dispatchEvent(new Event("focus")); });
  expect(screen.getByText("Private reading")).not.toBeVisible();
  expect(await screen.findByText("Start safely")).toBeVisible();
  expect(client.getQueryData(["daily-note"])).toBeUndefined();
});

it("checks a sibling-tab notification without trusting its payload as an identity", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(response("epoch-a")));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => { window.dispatchEvent(new StorageEvent("storage", {
    key: SESSION_CHANGE_NOTICE_KEY, newValue: "not an epoch",
  })); });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByText("Private reading")).toBeVisible());
  expect(sessionStorage.getItem(SESSION_EPOCH_KEY)).toBe("epoch-a");
});

it("keeps private content hidden if resume fails offline", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockRejectedValueOnce(new TypeError("offline"));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => { window.dispatchEvent(new Event("focus")); });
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeVisible();
  expect(screen.getByText("Private reading")).not.toBeVisible();
});

it("cannot use Back or a direct private URL to adopt B after a session-change warning", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-b");
  sessionStorage.setItem(SESSION_RESTART_REQUIRED_KEY, "1");
  const fetchMock = vi.spyOn(globalThis, "fetch");
  const { client, router } = renderPrivate();
  expect(await screen.findByText("Start safely")).toBeVisible();
  expect(router.state.location.state).toMatchObject({ sessionChanged: true });
  expect(screen.queryByText("Private reading")).not.toBeInTheDocument();
  expect(client.getQueryData(["daily-note"])).toBeUndefined();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("does not reveal a check that completes in the background; visible requires a fresh check", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let finish: (value: Response) => void = () => { throw new Error("check not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
    .mockResolvedValueOnce(response("epoch-a"));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  await act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(() => document.dispatchEvent(new Event("visibilitychange")));
  await act(async () => { finish(response("epoch-a")); await Promise.resolve(); });
  expect(screen.getByText("Private reading")).not.toBeVisible();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(() => document.dispatchEvent(new Event("visibilitychange")));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(screen.getByText("Private reading")).toBeVisible();
});

it.each(["epoch-a", "epoch-b"])("pagehide/BFCache stays hidden until fresh verification of %s", async (epoch) => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let finish: (value: Response) => void = () => { throw new Error("resume not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const { client, router } = renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => { window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })); });
  expect(screen.getByText("Private reading")).not.toBeVisible();
  act(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByText("Private reading")).not.toBeVisible();
  await act(async () => { finish(response(epoch)); await vi.dynamicImportSettled(); });
  if (epoch === "epoch-a") {
    expect(screen.getByText("Private reading")).toBeVisible();
    expect(client.getQueryData(["daily-note"])).toEqual({ title: "cached private A" });
  } else {
    expect(await screen.findByText("Start safely")).toBeVisible();
    expect(router.state.location.state).toMatchObject({ sessionChanged: true });
    expect(client.getQueryData(["daily-note"])).toBeUndefined();
  }
});

it.each(["GUEST_EXPIRED", "SESSION_CHANGED"])("clears private data and routes safely on %s", async (code) => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  sessionStorage.setItem("la-lanh-radar-pending", "old draft");
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ code }), { status: 401 }));
  const { client, router } = renderPrivate();
  expect(await screen.findByText("Start safely")).toBeVisible();
  expect(router.state.location.state).toMatchObject(code === "GUEST_EXPIRED" ? { expired: true } : { sessionChanged: true });
  expect(client.getQueryData(["daily-note"])).toBeUndefined();
  expect(sessionStorage.getItem("la-lanh-radar-pending")).toBeNull();
  expect(screen.queryByText("Private reading")).not.toBeInTheDocument();
});

it("offline Retry keeps content hidden until a successful same-owner verification", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let finish: (value: Response) => void = () => { throw new Error("retry not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => { window.dispatchEvent(new Event("focus")); });
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  act(() => { retry.click(); });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(screen.getByText("Private reading")).not.toBeVisible();
  await act(async () => { finish(response("epoch-a")); await Promise.resolve(); });
  expect(screen.getByText("Private reading")).toBeVisible();
});

it("unmount ignores late responses and lifecycle events without navigation or adoption", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let finish: (value: Response) => void = () => { throw new Error("check not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const { unmount, router } = renderPrivate();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  unmount();
  act(() => {
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    window.dispatchEvent(new Event("pagehide"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await act(async () => { finish(response("epoch-b")); await vi.dynamicImportSettled(); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(router.state.location.pathname).toBe("/home");
  expect(sessionStorage.getItem(SESSION_EPOCH_KEY)).toBe("epoch-a");
  expect(screen.queryByText("Private reading")).not.toBeInTheDocument();
});

it("hides an open private sheet together with the route while the session is re-verified", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let releaseSecondCheck: (value: Response) => void = () => {};
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => { releaseSecondCheck = resolve; }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/home", element: <SessionBoundary><AppSheet onClose={() => {}} open title="Xoá lần Radar với Mèo?"><p>Tên riêng của A</p></AppSheet></SessionBoundary> },
    { path: "/welcome", element: <p>Start safely</p> },
  ], { initialEntries: ["/home"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  expect(await screen.findByText("Tên riêng của A")).toBeVisible();
  act(() => { window.dispatchEvent(new Event("focus")); });
  // Deferred verification: the sheet portals inside the private region, so it hides too.
  expect(screen.getByText("Tên riêng của A")).not.toBeVisible();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await act(async () => { releaseSecondCheck(response("epoch-a")); await Promise.resolve(); });
  await waitFor(() => expect(screen.getByText("Tên riêng của A")).toBeVisible());
});

function ToggleSheet() {
  const [open, setOpen] = useState(true);
  return <AppSheet onClose={() => setOpen(false)} open={open} title="Xoá lần Radar với Mèo?">
    <button type="button">Giữ lại</button>
  </AppSheet>;
}

it("gives focus back to the open sheet when the same owner is verified again", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let releaseSecondCheck: (value: Response) => void = () => {};
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => { releaseSecondCheck = resolve; }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/home", element: <SessionBoundary><ToggleSheet /></SessionBoundary> },
    { path: "/welcome", element: <p>Start safely</p> },
  ], { initialEntries: ["/home"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  const keep = await screen.findByRole("button", { name: "Giữ lại" });
  // findBy* can resolve right after the commit, before the sheet's mount effects focus its close
  // button (the scheduler yields between them when rendering is slow). Let that settle first, or
  // the next act() flushes it and moves focus off `keep`.
  await waitFor(() => expect(screen.getByRole("button", { name: "Đóng" })).toHaveFocus());
  act(() => { keep.focus(); });
  act(() => { window.dispatchEvent(new Event("focus")); });
  expect(keep).not.toBeVisible();
  // A browser drops focus to <body> when an ancestor is hidden; nothing private gets it back yet.
  act(() => { keep.blur(); });
  expect(document.activeElement).toBe(document.body);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(document.activeElement).toBe(document.body);

  await act(async () => { releaseSecondCheck(response("epoch-a")); await Promise.resolve(); });
  await waitFor(() => expect(keep).toBeVisible());
  // Focus returns in a passive effect after the region is shown, which can land a task later.
  await waitFor(() => expect(keep).toHaveFocus());
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

// #1149: hide() sets the DOM `hidden` attribute by hand before React commits "checking". These
// tests pin both directions of that gate: it must be released when the session is verified
// again, and it must never be released while a check is running or has failed.
const privateRegion = () => screen.getByText(/Private reading/).parentElement as HTMLElement;

it("#1149 shows private content again when a pageshow check answers within one render batch", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(response("epoch-a")));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  await act(async () => {
    window.dispatchEvent(new Event("pageshow"));
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(screen.getByText("Private reading")).toBeVisible();
  expect(privateRegion().hidden).toBe(false);
  expect(document.querySelector("main.session-check")).toBeNull();
});

it("#1149 hides private content synchronously when a check starts and keeps it hidden until it answers", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let finish: (value: Response) => void = () => { throw new Error("check not started"); };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  act(() => {
    window.dispatchEvent(new Event("pageshow"));
    expect(privateRegion().hidden).toBe(true); // before React commits anything
  });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByText("Private reading")).not.toBeVisible();
  await act(async () => { finish(response("epoch-a")); await Promise.resolve(); });
  await waitFor(() => expect(screen.getByText("Private reading")).toBeVisible());
});

it("#1149 a higher-priority re-render between hide() and the committed 'checking' state does not reveal content", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  let bump: () => void = () => { throw new Error("not rendered"); };
  function Parent() {
    const [n, setN] = useState(0);
    bump = () => setN((value) => value + 1);
    return <SessionBoundary><p>Private reading {n}</p></SessionBoundary>;
  }
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockImplementationOnce(() => new Promise(() => undefined));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/home", element: <Parent /> }], { initialEntries: ["/home"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  expect(await screen.findByText("Private reading 0")).toBeVisible();
  act(() => {
    window.dispatchEvent(new Event("pageshow"));
    // A sync-lane commit skips the pending default-lane "checking" update, so SessionBoundary
    // renders once more with the stale ready=true.
    flushSync(() => bump());
    expect(screen.getByText("Private reading 1")).toBeTruthy();
    expect(privateRegion().hidden).toBe(true);
  });
  expect(screen.getByText("Private reading 1")).not.toBeVisible();
});

it("#1149 a failed re-check keeps private content hidden and a later success reveals it", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(response("epoch-a"));
  renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  await act(async () => {
    window.dispatchEvent(new Event("pageshow"));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeVisible();
  expect(privateRegion().hidden).toBe(true);
  expect(screen.getByText("Private reading")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  await waitFor(() => expect(screen.getByText("Private reading")).toBeVisible());
  expect(privateRegion().hidden).toBe(false);
});

it("#1149 an expired session (401) never reveals private content", async () => {
  sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response("epoch-a"))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: "GUEST_EXPIRED" }), { status: 401 }));
  const { router } = renderPrivate();
  expect(await screen.findByText("Private reading")).toBeVisible();
  await act(async () => {
    window.dispatchEvent(new Event("pageshow"));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await waitFor(() => expect(router.state.location.pathname).toBe("/welcome"));
  expect(screen.queryByText("Private reading")).toBeNull();
});
