import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiProblem } from "../../shared/api/client";
import { testLocks } from "../../shared/session/testLocks";
import { PublicRadarPage } from "./PublicRadarPage";
import { RadarContinuePage } from "./RadarContinuePage";
import { useRadarAcceptOutcome } from "./radarAcceptOutcome";
import { RADAR_PENDING_REQUEST_KEY } from "./radarOptions";

// These tests run the real API client and stub only `fetch`: the unknown outcome comes from what the
// client does with a response (lost connection, or a session change noticed after the answer was read).

const invite = {
  request_id: "request-1", context: "coworker", voice: "straight_warm", expires_at: "2026-09-27T00:00:00Z",
  consent_version: "radar-pair-v1", requires_exact_birth_profile: false, privacy_note: "private",
};
// Test stand-ins: the real sentences are owner-only and come from the server once approved.
const oneField = {
  invite_first: true,
  sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
  authorized_input_version: "radar-authorized-input-v2", date_consent_version: "radar-pair-date-v1",
};
const guest = { csrf_token: "csrf", expires_at: "2100-01-01T00:00:00Z", onboarding_status: "complete", resumed: true, state: "active" };

type Answer = () => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number, code: string) => json({ code, title: code }, status);
const lost: Answer = () => Promise.reject(new TypeError("Failed to fetch"));
// The answer arrives and is read, but the browser's session cookie changed meanwhile (another tab signed in).
const answeredAfterSessionChange: Answer = () => { document.cookie = "la_lanh_csrf=other-tab; path=/"; return json({ status: "completed" }); };

let consentOptions: unknown = oneField;
let acceptAnswers: Answer[] = [];
const acceptCalls: string[] = [];

function stubApi() {
  // The client orders requests across tabs with Web Locks, which jsdom does not have.
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: testLocks(), configurable: true } }));
  vi.stubGlobal("fetch", vi.fn((input: string, init?: RequestInit) => {
    const path = new URL(input, "http://localhost").pathname.replace(/^.*?(?=\/(public|session))/, "");
    const method = init?.method ?? "GET";    if (method === "POST" && (path === "/public/radar/current/accept-date" || path === "/public/radar/current/accept")) {
      acceptCalls.push(path);
      const answer = acceptAnswers.shift();
      if (!answer) return Promise.reject(new Error("unexpected accept"));
      return Promise.resolve().then(answer);
    }
    if (path === "/public/radar/consent-options") return Promise.resolve(json(consentOptions));
    if (path === "/public/radar/current" || path === "/public/radar/token") return Promise.resolve(json(invite));
    if (path === "/session" || path === "/session/renew") return Promise.resolve(json(guest));
    return Promise.resolve(problem(404, "NOT_FOUND"));
  }));
}

function renderPublic(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={["/radar/i/token"]}><Routes>
    <Route element={<PublicRadarPage />} path="/radar/i/:token" />
    <Route element={<p>receipt page</p>} path="/radar/receipt" />
  </Routes></MemoryRouter></QueryClientProvider>);
  return queryClient;
}

function renderContinue() {
  sessionStorage.setItem(RADAR_PENDING_REQUEST_KEY, "request-1");
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/radar/continue"]}><Routes>
    <Route element={<RadarContinuePage />} path="/radar/continue" />
    <Route element={<p>receipt page</p>} path="/radar/receipt" />
  </Routes></MemoryRouter></QueryClientProvider>);
}

const acceptButton = () => screen.getByRole("button", { name: /Đồng ý & bật Radar|Thử bật Radar lại/ });

async function submitPublic(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Ngày sinh của bạn — ngày"), "21");
  await user.type(screen.getByLabelText("Ngày sinh của bạn — tháng"), "07");
  await user.type(screen.getByLabelText("Ngày sinh của bạn — năm"), "1996");
  await user.click(screen.getByRole("checkbox", { name: "Câu đồng ý." }));
  await user.click(acceptButton());
}

async function submitContinue(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("checkbox"));
  await user.click(acceptButton());
}

const UNKNOWN = "Có thể lời đồng ý của bạn đã được ghi lại";
const NOT_RECORDED = /chưa được ghi lại/;

beforeEach(() => {
  consentOptions = oneField;
  acceptAnswers = [];
  acceptCalls.length = 0;
  sessionStorage.clear();
  document.cookie = "la_lanh_csrf=first; path=/";
  stubApi();
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "la_lanh_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

describe("one-field invite: what is known about accepting", () => {
  it("keeps the outcome unknown when the session changed after the answer was read", async () => {
    acceptAnswers = [answeredAfterSessionChange];
    const user = userEvent.setup();
    renderPublic();
    await submitPublic(user);

    expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kiểm tra lại" })).toBeInTheDocument();
    expect(screen.queryByText(NOT_RECORDED)).not.toBeInTheDocument();
    expect(screen.queryByText("receipt page")).not.toBeInTheDocument();
  });

  it("keeps the way to check and withdraw when a retry after a lost answer is refused with 422", async () => {
    acceptAnswers = [lost, () => problem(422, "RADAR_BIRTH_DATE_INVALID")];
    const user = userEvent.setup();
    renderPublic();
    await submitPublic(user);
    expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();

    await user.click(acceptButton());
    await waitFor(() => expect(acceptCalls).toHaveLength(2));
    await waitFor(() => expect(acceptButton()).toBeEnabled());
    expect(screen.getByText(new RegExp(UNKNOWN))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kiểm tra lại" })).toBeInTheDocument();
    expect(screen.queryByText("Kiểm tra lại ngày sinh rồi thử lại nhé.")).not.toBeInTheDocument();
    expect(screen.queryByText(NOT_RECORDED)).not.toBeInTheDocument();
  });

  it("treats a first 422 the server answered as a date error", async () => {
    acceptAnswers = [() => problem(422, "RADAR_BIRTH_DATE_INVALID")];
    const user = userEvent.setup();
    renderPublic();
    await submitPublic(user);

    expect(await screen.findByText("Kiểm tra lại ngày sinh rồi thử lại nhé.")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(UNKNOWN))).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kiểm tra lại" })).not.toBeInTheDocument();
  });

  it.each([404, 403])("says nothing was recorded when the server refused first with %i", async (status) => {
    acceptAnswers = [() => problem(status, "RADAR_REFUSED")];
    const user = userEvent.setup();
    renderPublic();
    await submitPublic(user);

    expect(await screen.findByText(NOT_RECORDED)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(UNKNOWN))).not.toBeInTheDocument();
  });

  it("opens the receipt after an accepted answer", async () => {
    acceptAnswers = [() => json({ status: "completed" })];
    const user = userEvent.setup();
    renderPublic();
    await submitPublic(user);

    expect(await screen.findByText("receipt page")).toBeInTheDocument();
    expect(acceptCalls).toEqual(["/public/radar/current/accept-date"]);
  });

  it("clears the date, the tick and the unknown outcome when the link turns out to be another request", async () => {
    acceptAnswers = [lost];
    const user = userEvent.setup();
    const queryClient = renderPublic();
    await submitPublic(user);
    expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();

    act(() => { queryClient.setQueryData(["public-radar", "token"], { ...invite, request_id: "request-2" }); });

    await waitFor(() => expect(screen.queryByText(new RegExp(UNKNOWN))).not.toBeInTheDocument());
    expect(screen.getByRole("checkbox", { name: "Câu đồng ý." })).not.toBeChecked();
    expect(screen.getByLabelText("Ngày sinh của bạn — ngày")).toHaveValue("");
  });

  it("keeps the current invite page, with no date field, while the one-field invite is off", async () => {
    consentOptions = { ...oneField, invite_first: false, sentences: {} };
    renderPublic();

    expect(await screen.findByRole("link", { name: /Xem mình cần làm gì/ })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(acceptCalls).toEqual([]);
  });
});

describe("continue page: what is known about accepting", () => {
  it("keeps the outcome unknown when the session changed after the answer was read", async () => {
    acceptAnswers = [answeredAfterSessionChange];
    const user = userEvent.setup();
    renderContinue();
    await submitContinue(user);

    expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kết quả bạn đã nhận" })).toBeInTheDocument();
    expect(screen.queryByText(NOT_RECORDED)).not.toBeInTheDocument();
    expect(screen.queryByText("receipt page")).not.toBeInTheDocument();
  });

  it("keeps the way to the received results when a retry after a lost answer is refused with 422", async () => {
    acceptAnswers = [lost, () => problem(422, "RADAR_REQUEST_MISMATCH")];
    const user = userEvent.setup();
    renderContinue();
    await submitContinue(user);
    expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();

    await user.click(acceptButton());
    await waitFor(() => expect(acceptCalls).toHaveLength(2));
    await waitFor(() => expect(screen.getByRole("button", { name: /Đồng ý & bật Radar/ })).toBeDisabled());
    expect(screen.getByText(new RegExp(UNKNOWN))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kết quả bạn đã nhận" })).toBeInTheDocument();
    expect(screen.queryByText(/Lời mời đã thay đổi hoặc hết hạn/)).not.toBeInTheDocument();
    expect(screen.queryByText(NOT_RECORDED)).not.toBeInTheDocument();
  });

  it("treats a first 422 the server answered as a changed invite", async () => {
    acceptAnswers = [() => problem(422, "RADAR_REQUEST_MISMATCH")];
    const user = userEvent.setup();
    renderContinue();
    await submitContinue(user);

    expect(await screen.findByText(/Lời mời đã thay đổi hoặc hết hạn/)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(UNKNOWN))).not.toBeInTheDocument();
  });

  it.each([404, 403])("says nothing was recorded when the server refused first with %i", async (status) => {
    acceptAnswers = [() => problem(status, "RADAR_REFUSED")];
    const user = userEvent.setup();
    renderContinue();
    await submitContinue(user);

    expect(await screen.findByText(NOT_RECORDED)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(UNKNOWN))).not.toBeInTheDocument();
  });

  it("opens the receipt after an accepted answer", async () => {
    acceptAnswers = [() => json({ status: "completed" })];
    const user = userEvent.setup();
    renderContinue();
    await submitContinue(user);

    expect(await screen.findByText("receipt page")).toBeInTheDocument();
    expect(acceptCalls).toEqual(["/public/radar/current/accept"]);
  });
});

describe("useRadarAcceptOutcome", () => {

  it("keeps unknown for the request it happened on only", async () => {
    const { result, rerender } = renderHook(({ id }: { id: string }) => useRadarAcceptOutcome(id), { initialProps: { id: "request-1" } });

    await act(async () => { await result.current.send(() => Promise.reject(new ApiProblem(404, "GONE", "gone"))).catch(() => undefined); });
    expect(result.current.unknown).toBe(false);
    await act(async () => { await result.current.send(() => Promise.reject(new ApiProblem(401, "SESSION_CHANGED", "changed"))).catch(() => undefined); });
    expect(result.current.unknown).toBe(true);
    await act(async () => { await result.current.send(() => Promise.reject(new ApiProblem(422, "INVALID", "invalid"))).catch(() => undefined); });
    expect(result.current.unknown).toBe(true);

    rerender({ id: "request-2" });
    expect(result.current.unknown).toBe(false);
  });
});
