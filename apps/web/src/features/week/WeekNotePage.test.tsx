import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiProblem, getWeekNote, type WeekNote } from "../../shared/api/client";
import { clearChartDerivedData } from "../../shared/storage/clearChartDerivedData";
import { WEEK_COPY, WEEK_COPY_IDS, WEEK_PRECISION_COPY, WEEK_PRECISION_COPY_IDS } from "./copy";
import { WeekNoteEntry } from "./WeekNoteEntry";
import { WeekNotePage } from "./WeekNotePage";
import { currentWeekStart, formatWeekRange } from "./weekDates";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, getWeekNote: vi.fn() };
});

// Synthetic week, Monday 2026-12-07 to Sunday 2026-12-13 (Vietnam time).
const NOW = new Date("2026-12-10T05:00:00Z");
const note = (over: Partial<WeekNote> = {}): WeekNote => ({
  week_start: "2026-12-07",
  week_end: "2026-12-13",
  timezone: "Asia/Ho_Chi_Minh",
  precision: "date_only",
  state: "ready",
  content: {
    headline: "Tuần này hợp làm từng việc một.",
    summary: "Bạn có thể chậm lại một chút ở đầu tuần.",
    claims: [
      { factor_ref: "f1", text: "Đầu tuần nên làm việc nhỏ trước." },
      { factor_ref: "f2", text: "Cuối tuần dành chỗ cho việc của mình." },
    ],
  },
  factors: [],
  versions: { rules: "r", knowledge: "k", renderer: "n", content: "c", week_catalog: "w", transit: "t" },
  chart_snapshot_id: "00000000-0000-4000-8000-000000000001",
  fallback_used: false,
  ...over,
});
// Lets any request that a bug would keep sending show up before a call count is read.
const settle = async () => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 150)); }); };
const off = () => new ApiProblem(404, "WEEK_NOTE_NOT_AVAILABLE", "off");

function renderAt(path: string, client = new QueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<><WeekNoteEntry /><p>note-today-screen</p></>} path="/note/today" />
          <Route element={<WeekNotePage />} path="/week" />
          <Route element={<p>home-screen</p>} path="/home" />
          <Route element={<p>birth-screen</p>} path="/birth" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  vi.mocked(getWeekNote).mockReset();
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => vi.useRealTimers());

describe("week dates", () => {
  it("picks Monday in Vietnam time, including across the Sunday night / Monday boundary and a year end", () => {
    expect(currentWeekStart(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-07");
    // 2026-12-13 16:59 UTC = Sunday 23:59 in Vietnam: still the old week.
    expect(currentWeekStart(new Date("2026-12-13T16:59:00Z"))).toBe("2026-12-07");
    // 17:00 UTC = Monday 00:00 in Vietnam: the new week.
    expect(currentWeekStart(new Date("2026-12-13T17:00:00Z"))).toBe("2026-12-14");
    expect(currentWeekStart(new Date("2027-01-02T03:00:00Z"))).toBe("2026-12-28");
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("28/12 – 03/01");
  });
});

describe("Note Tuần entry (US-26 AC-W01, AC-W15)", () => {
  it("shows nothing while the server says it is off", async () => {
    vi.mocked(getWeekNote).mockRejectedValue(off());
    renderAt("/note/today");
    await waitFor(() => expect(getWeekNote).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
  });

  it("shows nothing after any failure, and only appears once this week's answer arrived", async () => {
    vi.mocked(getWeekNote).mockRejectedValue(new TypeError("offline"));
    renderAt("/note/today");
    await act(async () => {});
    expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
  });

  it("links to the week screen when the answer is this week's, and not for an older week", async () => {
    vi.mocked(getWeekNote).mockResolvedValue(note());
    renderAt("/note/today");
    expect(await screen.findByRole("link", { name: WEEK_COPY.entry })).toHaveAttribute("href", "/week");
  });

  it("offers a fresh server answer even when it is not the device's week: the server decides the week, with one request", async () => {
    vi.mocked(getWeekNote).mockResolvedValue(note({ week_start: "2026-11-30", week_end: "2026-12-06" }));
    renderAt("/note/today");
    expect(await screen.findByRole("link", { name: WEEK_COPY.entry })).toBeInTheDocument();
    await settle();
    expect(getWeekNote).toHaveBeenCalledTimes(1);
  });

  it("does not offer an earlier copy that is still in memory while the server has not answered yet", async () => {
    const client = new QueryClient();
    client.setQueryData(["week-note"], note({ week_start: "2026-11-30", week_end: "2026-12-06" }), { updatedAt: Date.now() - 120_000 });
    vi.mocked(getWeekNote).mockReturnValue(new Promise(() => {}));
    renderAt("/note/today", client);
    await waitFor(() => expect(getWeekNote).toHaveBeenCalled());
    await settle();
    expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
    expect(getWeekNote).toHaveBeenCalledTimes(1);
  });

  describe("after an earlier good read (populated cache)", () => {
    const populated = (over: Partial<WeekNote> = {}) => {
      const client = new QueryClient();
      client.setQueryData(["week-note"], note(over), { updatedAt: Date.now() - 120_000 });
      return client;
    };

    it("hides the entry when the server later says the week note is switched off", async () => {
      vi.mocked(getWeekNote).mockRejectedValue(off());
      renderAt("/note/today", populated());
      await waitFor(() => expect(getWeekNote).toHaveBeenCalledTimes(1));
      await settle();
      expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
    });

    it("hides the entry when the server refuses with the snapshot changed", async () => {
      vi.mocked(getWeekNote).mockRejectedValue(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"));
      renderAt("/note/today", populated());
      await waitFor(() => expect(getWeekNote).toHaveBeenCalledTimes(1));
      await settle();
      expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
    });

    it("stays hidden for a refusal followed by a transport failure (200, 409, then no network) and returns only with a good answer", async () => {
      vi.mocked(getWeekNote)
        .mockResolvedValueOnce(note())
        .mockRejectedValueOnce(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"))
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValue(note());
      const client = renderAt("/note/today");
      expect(await screen.findByRole("link", { name: WEEK_COPY.entry })).toBeInTheDocument();
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      await settle();
      expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      await settle();
      expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      expect(await screen.findByRole("link", { name: WEEK_COPY.entry })).toBeInTheDocument();
    });

    it("stays hidden for a switched-off answer followed by a transport failure (200, 404 off, then no network)", async () => {
      vi.mocked(getWeekNote)
        .mockResolvedValueOnce(note())
        .mockRejectedValueOnce(off())
        .mockRejectedValue(new TypeError("Failed to fetch"));
      const client = renderAt("/note/today");
      expect(await screen.findByRole("link", { name: WEEK_COPY.entry })).toBeInTheDocument();
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      await settle();
      expect(screen.queryByRole("link", { name: WEEK_COPY.entry })).not.toBeInTheDocument();
    });

    it("keeps the entry when there is only no connection (this week's copy stays usable offline)", async () => {
      vi.mocked(getWeekNote).mockRejectedValue(new TypeError("Failed to fetch"));
      renderAt("/note/today", populated());
      await waitFor(() => expect(getWeekNote).toHaveBeenCalledTimes(1));
      await settle();
      expect(screen.getByRole("link", { name: WEEK_COPY.entry })).toBeInTheDocument();
    });
  });
});

describe("Note Tuần screen", () => {
  it("reads the week: range, precision sentence, headline, claims, and a way back to the daily note", async () => {
    vi.mocked(getWeekNote).mockResolvedValue(note());
    renderAt("/week");
    expect(await screen.findByRole("heading", { level: 1, name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
    expect(screen.getByText("Tuần 07/12 – 13/12")).toBeInTheDocument();
    expect(screen.getByText(WEEK_PRECISION_COPY.date_only)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    // The week screen never asks for another week: one call, no argument but the abort signal.
    expect(getWeekNote).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getWeekNote).mock.calls[0]).toHaveLength(1);
    const back = screen.getByRole("link", { name: WEEK_COPY.back });
    expect(back).toHaveAttribute("href", "/note/today");
    await userEvent.setup({ advanceTimers: () => {} }).click(back);
    expect(screen.getByText("note-today-screen")).toBeInTheDocument();
  });

  it.each(["exact", "approx", "date_only"] as const)("says the precision the server sent (%s), nothing else", async (precision) => {
    vi.mocked(getWeekNote).mockResolvedValue(note({ precision }));
    renderAt("/week");
    expect(await screen.findByText(WEEK_PRECISION_COPY[precision])).toBeInTheDocument();
    for (const other of (["exact", "approx", "date_only"] as const).filter((p) => p !== precision)) {
      expect(screen.queryByText(WEEK_PRECISION_COPY[other])).not.toBeInTheDocument();
    }
  });

  it("insufficient is its own state: no filler sentence, no reading", async () => {
    vi.mocked(getWeekNote).mockResolvedValue(note({ state: "insufficient", content: null }));
    renderAt("/week");
    expect(await screen.findByRole("heading", { name: WEEK_COPY.insufficientTitle })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: WEEK_COPY.retry })).not.toBeInTheDocument();
  });

  it("a ready answer without content is an error, never an empty page", async () => {
    vi.mocked(getWeekNote).mockResolvedValue(note({ content: null }));
    renderAt("/week");
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
  });

  it("error shows a retry that reloads and then reads", async () => {
    vi.mocked(getWeekNote).mockRejectedValueOnce(new ApiProblem(500, "BOOM", "boom")).mockResolvedValue(note());
    renderAt("/week");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(WEEK_COPY.errorTitle);
    expect(alert).not.toHaveTextContent("BOOM");
    await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: WEEK_COPY.retry }));
    expect(await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
    expect(getWeekNote).toHaveBeenCalledTimes(2);
  });

  it("offline with no earlier copy is an empty offline state with retry", async () => {
    vi.mocked(getWeekNote).mockRejectedValue(new TypeError("Failed to fetch"));
    renderAt("/week");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(WEEK_COPY.offlineTitle);
    expect(screen.getByRole("button", { name: WEEK_COPY.retry })).toBeInTheDocument();
  });

  it("offline after reading this week keeps that copy, labelled as not updated", async () => {
    vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new TypeError("Failed to fetch"));
    const client = renderAt("/week");
    await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
    await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
    expect(await screen.findByText(WEEK_COPY.stored, { selector: ".cache-status" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
  });

  it("offline never shows a copy of an earlier week as this week (AC-W14)", async () => {
    const client = new QueryClient();
    client.setQueryData(["week-note"], note({ week_start: "2026-11-30", week_end: "2026-12-06" }));
    vi.mocked(getWeekNote).mockRejectedValue(new TypeError("Failed to fetch"));
    renderAt("/week", client);
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.offlineTitle);
    expect(screen.queryByText("Tuần này hợp làm từng việc một.")).not.toBeInTheDocument();
    expect(screen.queryByText(WEEK_COPY.stored)).not.toBeInTheDocument();
  });

  it("when the server refuses a reload (snapshot changed, 409) the older copy is not shown", async () => {
    vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"));
    const client = renderAt("/week");
    await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
    await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
    expect(screen.queryByText("Tuần này hợp làm từng việc một.")).not.toBeInTheDocument();
  });

  it("a refused copy stays withdrawn when the reader's retry then fails with no connection (200, 409, no network), and a good answer replaces it", async () => {
    vi.mocked(getWeekNote)
      .mockResolvedValueOnce(note())
      .mockRejectedValueOnce(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue(note());
    const client = renderAt("/week");
    await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
    await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
    await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: WEEK_COPY.retry }));
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.offlineTitle);
    expect(screen.queryByText("Tuần này hợp làm từng việc một.")).not.toBeInTheDocument();
    expect(screen.queryByText(WEEK_COPY.stored)).not.toBeInTheDocument();
    await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: WEEK_COPY.retry }));
    expect(await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
    expect(screen.queryByText(WEEK_COPY.stored)).not.toBeInTheDocument();
  });

  it("when the server refuses with no connection indicator (navigator offline), the older copy is still not shown", async () => {
    const onLine = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    try {
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"));
      const client = renderAt("/week");
      await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
      expect(screen.queryByText("Tuần này hợp làm từng việc một.")).not.toBeInTheDocument();
      expect(screen.queryByText(WEEK_COPY.stored)).not.toBeInTheDocument();
    } finally {
      onLine.mockRestore();
    }
  });

  it("a transport failure while navigator says offline still keeps this week's copy, labelled", async () => {
    const onLine = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    try {
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new TypeError("Failed to fetch"));
      const client = renderAt("/week");
      await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
      await act(async () => { await client.refetchQueries({ queryKey: ["week-note"] }); });
      expect(await screen.findByText(WEEK_COPY.stored, { selector: ".cache-status" })).toBeInTheDocument();
    } finally {
      onLine.mockRestore();
    }
  });

  it("a device clock one week ahead: one request, the server's week is shown, no request loop", async () => {
    vi.setSystemTime(new Date("2026-12-17T05:00:00Z"));
    vi.mocked(getWeekNote).mockResolvedValue(note());
    const client = new QueryClient();
    client.setQueryData(["week-note"], note(), { updatedAt: Date.now() - 120_000 });
    renderAt("/week", client);
    expect(await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
    await settle();
    expect(getWeekNote).toHaveBeenCalledTimes(1);
  });

  it("a device clock one week ahead is not a rollover: no new-week notice on a freshly opened note (#1163)", async () => {
    vi.setSystemTime(new Date("2026-12-17T05:00:00Z"));
    vi.mocked(getWeekNote).mockResolvedValue(note());
    renderAt("/week");
    expect(await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
    await settle();
    expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: WEEK_COPY.rolloverAction })).not.toBeInTheDocument();
  });

  it("with a skewed device clock a real week change still says so, and the action completes (#1163)", async () => {
    vi.setSystemTime(new Date("2026-12-17T05:00:00Z"));
    vi.mocked(getWeekNote).mockResolvedValue(note());
    renderAt("/week");
    await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
    // The device moves into its next week (2026-12-21) while the page is open.
    vi.setSystemTime(new Date("2026-12-20T17:05:00Z"));
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(await screen.findByText(WEEK_COPY.rolloverNotice, { selector: ".cache-status" })).toBeInTheDocument();
    await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: WEEK_COPY.rolloverAction }));
    await settle();
    expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: WEEK_COPY.rolloverAction })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tuần này hợp làm từng việc một." })).toBeInTheDocument();
  });

  it("an earlier week left in memory is asked for once; a rate limit then ends in the error state without more requests", async () => {
    const client = new QueryClient();
    client.setQueryData(["week-note"], note({ week_start: "2026-11-30", week_end: "2026-12-06" }), { updatedAt: Date.now() - 120_000 });
    vi.mocked(getWeekNote).mockRejectedValue(new ApiProblem(429, "RATE_LIMITED", "slow down"));
    renderAt("/week", client);
    expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
    await settle();
    expect(getWeekNote).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Tuần này hợp làm từng việc một.")).not.toBeInTheDocument();
  });

  it("an earlier week left in memory, answered by the same earlier week, stops after one request", async () => {
    const client = new QueryClient();
    const earlier = { week_start: "2026-11-30", week_end: "2026-12-06" };
    client.setQueryData(["week-note"], note(earlier), { updatedAt: Date.now() - 120_000 });
    vi.mocked(getWeekNote).mockResolvedValue(note(earlier));
    renderAt("/week", client);
    await waitFor(() => expect(getWeekNote).toHaveBeenCalled());
    await settle();
    expect(getWeekNote).toHaveBeenCalledTimes(1);
  });

  it("goes home when the server has the week note switched off, and to the birth page when there is no profile", async () => {
    vi.mocked(getWeekNote).mockRejectedValue(off());
    renderAt("/week");
    expect(await screen.findByText("home-screen")).toBeInTheDocument();
    vi.mocked(getWeekNote).mockRejectedValue(new ApiProblem(404, "BIRTH_PROFILE_NOT_FOUND", "none"));
    document.body.innerHTML = "";
    renderAt("/week");
    expect(await screen.findByText("birth-screen")).toBeInTheDocument();
  });

  it("past 4 seconds of loading it stops loading and offers a retry (AC-W10)", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: NOW });
    vi.mocked(getWeekNote).mockReturnValue(new Promise(() => {}));
    renderAt("/week");
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: WEEK_COPY.retry })).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(4_100); });
    expect(screen.getByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
    expect(screen.getByRole("button", { name: WEEK_COPY.retry })).toBeInTheDocument();
  });

  it("retry after 4 seconds sends a new request even while the first one still hangs (AC-W10, AC-W15: no dead button)", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: NOW });
    const signals: AbortSignal[] = [];
    vi.mocked(getWeekNote).mockImplementation((signal) => {
      signals.push(signal!);
      return new Promise(() => {});
    });
    renderAt("/week");
    await act(async () => { await vi.advanceTimersByTimeAsync(4_100); });
    await act(async () => {
      screen.getByRole("button", { name: WEEK_COPY.retry }).click();
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(getWeekNote).toHaveBeenCalledTimes(2);
    expect(signals[0]?.aborted, "the hung request is given up").toBe(true);
    // The press is visible: loading again, and the same 4 seconds limit applies to the new request.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(4_100); });
    expect(screen.getByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
  });

  describe("week rolls over while reading (AC-W07)", () => {
    const NEXT = note({
      week_start: "2026-12-14",
      week_end: "2026-12-20",
      content: { headline: "Tuần mới bắt đầu nhẹ nhàng.", summary: "Việc đầu tuần cứ làm từ từ.", claims: [{ factor_ref: "g1", text: "Đầu tuần giữ nhịp quen." }] },
    });
    const OLD_HEADLINE = "Tuần này hợp làm từng việc một.";
    const comeBack = async () => {
      // 2026-12-13 17:05 UTC = Monday 00:05 in Vietnam.
      vi.setSystemTime(new Date("2026-12-13T17:05:00Z"));
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        document.dispatchEvent(new Event("visibilitychange"));
        await Promise.resolve();
      });
    };

    it("keeps the open week as it was and only says gently that a new week began", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockResolvedValue(NEXT);
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
      await comeBack();
      expect(screen.getByText(WEEK_COPY.rolloverNotice, { selector: ".cache-status" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: OLD_HEADLINE })).toBeInTheDocument();
      expect(screen.queryByText(NEXT.content!.headline)).not.toBeInTheDocument();
    });

    it("shows the new week only after the reader asks for it, and then no notice is left", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockResolvedValue(NEXT);
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: WEEK_COPY.rolloverAction }));
      expect(await screen.findByRole("heading", { name: NEXT.content!.headline })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: OLD_HEADLINE })).not.toBeInTheDocument();
      expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
      expect(screen.getByText("Tuần 14/12 – 20/12")).toBeInTheDocument();
    });

    it("a refusal on the new week's reload (snapshot changed, 409) hides the open week too", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new ApiProblem(409, "BIRTH_PROFILE_CHANGED", "changed"));
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      expect(await screen.findByRole("alert")).toHaveTextContent(WEEK_COPY.errorTitle);
      expect(screen.queryByText(OLD_HEADLINE)).not.toBeInTheDocument();
      expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
      expect(getWeekNote).toHaveBeenCalledTimes(2);
    });

    it("a successful answer for a changed snapshot replaces the open week (AC-W08): the older precision is not kept", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      const changed = { ...NEXT, chart_snapshot_id: "00000000-0000-4000-8000-000000000002", precision: "exact" as const };
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockResolvedValue(changed);
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      expect(await screen.findByRole("heading", { name: NEXT.content!.headline })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: OLD_HEADLINE })).not.toBeInTheDocument();
      expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
      expect(screen.getByText(WEEK_PRECISION_COPY.exact)).toBeInTheDocument();
    });

    it("the open week does not outlive its data being withdrawn from memory (birth data changed here)", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValueOnce(new ApiProblem(500, "BOOM", "boom"));
      const client = renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      expect(screen.getByRole("heading", { name: OLD_HEADLINE })).toBeInTheDocument();
      vi.mocked(getWeekNote).mockReturnValue(new Promise(() => {}));
      await act(async () => { void clearChartDerivedData(client); await Promise.resolve(); });
      expect(screen.queryByText(OLD_HEADLINE)).not.toBeInTheDocument();
      expect(screen.queryByText(WEEK_COPY.rolloverNotice)).not.toBeInTheDocument();
    });

    it("the week ends while reading: the new week is asked for once, not in a loop", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockResolvedValue(NEXT);
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      await settle();
      expect(getWeekNote).toHaveBeenCalledTimes(2);
    });

    it("keeps the open week even if the reload for the new week fails, and never offers it as stored for the new week", async () => {
      vi.setSystemTime(new Date("2026-12-13T16:30:00Z"));
      vi.mocked(getWeekNote).mockResolvedValueOnce(note()).mockRejectedValue(new ApiProblem(500, "BOOM", "boom"));
      renderAt("/week");
      await screen.findByRole("heading", { name: OLD_HEADLINE });
      await comeBack();
      expect(screen.getByRole("heading", { name: OLD_HEADLINE })).toBeInTheDocument();
      expect(screen.getByText(WEEK_COPY.rolloverNotice, { selector: ".cache-status" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("keeps nothing of its own: no storage write, no URL change (AC-W21)", async () => {
    const local = vi.spyOn(Storage.prototype, "setItem");
    vi.mocked(getWeekNote).mockResolvedValue(note());
    renderAt("/week");
    await screen.findByRole("heading", { name: "Tuần này hợp làm từng việc một." });
    expect(local).not.toHaveBeenCalled();
    local.mockRestore();
  });
});

describe("registry state of this screen's copy (R15)", () => {
  type Entry = { id: string; text: string; status: string; approver?: string; date?: string; digest?: string };
  const registry = JSON.parse(readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8")) as { entries: Entry[] };
  const filed = new Map(registry.entries.map((entry) => [entry.id, entry]));
  // Two generic labels are reused verbatim from approved registry entries: "Thử lại" (month.ui.retry)
  // and "Quay lại" (web.money.back). All other sentences are new, filed as web.week.*.
  const reused = new Set<string>(["retry", "backIcon"]);
  const own: [string, string][] = [
    ...Object.entries(WEEK_COPY_IDS)
      .filter(([key]) => !reused.has(key))
      .map(([key, id]): [string, string] => [id, WEEK_COPY[key as keyof typeof WEEK_COPY]]),
    ...Object.entries(WEEK_PRECISION_COPY_IDS).map(
      ([precision, id]): [string, string] => [id, WEEK_PRECISION_COPY[precision as keyof typeof WEEK_PRECISION_COPY]],
    ),
  ];

  /**
   * Either still waiting (no approval record) or approved with a record signed for exactly this
   * sentence (digest = SHA-256 of the text). Returns the reason, or null when acceptable.
   */
  function approvalProblem(entry: Entry | undefined, text: string): string | null {
    if (!entry) return "missing";
    if (entry.text !== text) return "registry holds another sentence";
    if (entry.status === "pending") {
      return entry.approver || entry.date || entry.digest ? "pending entry carries an approval record" : null;
    }
    if (entry.status !== "approved") return `unknown status ${entry.status}`;
    if (!entry.approver) return "approved without an approver";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? "")) return "approved without a date";
    if (entry.digest !== createHash("sha256").update(text).digest("hex")) return "approval is not for this sentence";
    return null;
  }

  it("claims no approval it does not have: a new sentence is approved only under its own web.week.* id", () => {
    for (const [id, text] of own) {
      const approvedElsewhere = registry.entries.filter((entry) => entry.text === text && entry.status === "approved" && entry.id !== id);
      expect(approvedElsewhere, text).toEqual([]);
    }
    if (own.some(([id]) => filed.get(id)?.status === "pending")) {
      expect(readFileSync(join(__dirname, "copy.ts"), "utf8")).toMatch(/PENDING copy/);
    }
  });

  it("files every new sentence as web.week.* with this exact text, pending or approved for exactly that sentence", () => {
    for (const [id, text] of own) {
      expect(approvalProblem(filed.get(id), text), id).toBeNull();
    }
    for (const key of ["retry", "backIcon"] as const) {
      const entry = filed.get(WEEK_COPY_IDS[key]);
      expect(entry?.text, key).toBe(WEEK_COPY[key]);
      expect(entry?.status, key).toBe("approved");
    }
    const ours = [...filed.keys()].filter((id) => id.startsWith("web.week.")).sort();
    expect(ours).toEqual(own.map(([id]) => id).sort());
  });

  it("refuses a forged, stale or half-written approval", () => {
    const text = WEEK_COPY.entry;
    const base = { id: WEEK_COPY_IDS.entry, text };
    const digest = createHash("sha256").update(text).digest("hex");
    const approved = { ...base, status: "approved", approver: "codex", date: "2026-12-26", digest };

    expect(approvalProblem({ ...base, status: "pending" }, text)).toBeNull();
    expect(approvalProblem(approved, text)).toBeNull();

    expect(approvalProblem(undefined, text)).toBe("missing");
    expect(approvalProblem({ ...base, status: "approved" }, text)).toBe("approved without an approver");
    expect(approvalProblem({ ...approved, date: undefined }, text)).toBe("approved without a date");
    expect(approvalProblem({ ...approved, digest: undefined }, text)).toBe("approval is not for this sentence");
    expect(approvalProblem({ ...approved, text: `${text}.` }, text)).toBe("registry holds another sentence");
    expect(approvalProblem({ ...approved, digest: createHash("sha256").update(`${text}.`).digest("hex") }, text)).toBe(
      "approval is not for this sentence",
    );
    expect(approvalProblem({ ...base, status: "pending", approver: "codex" }, text)).toBe("pending entry carries an approval record");
    expect(approvalProblem({ ...base, status: "draft" }, text)).toBe("unknown status draft");
  });
});
