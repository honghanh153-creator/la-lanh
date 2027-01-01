import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { dailyContextQueryKey } from "../../shared/astro/dailyContext";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { HOME_COMPACT_COPY } from "./compact/copy";
import { RestPage } from "./compact/RestPage";
import { HomePage } from "./HomePage";
import { homeSlotBlocks } from "./homeSlotBlocks";

// US-27: the real flag is off (compact.test.tsx). This file turns it on only here.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./compact/flag", () => ({
  HOME_COMPACT_ON: false,
  homeCompactOn: () => flag.on,
}));

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem };
});

const noteId = "00000000-0000-4000-8000-000000000001";
const reading = {
  revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic" as const, mode: "vibe_fallback" as const,
  purpose: "daily_note" as const, tradition: "western" as const, precision: "unknown" as const,
  sections: {
    hook: "Chậm lại một nhịp.",
    thesis: "Đây là một lớp đọc nhẹ từ ngày sinh.",
    manifestation: "Ngoài đời có thể trông như một khoảng dừng trước khi trả lời.",
    transit: null,
    micro_action: "Chọn một câu cần nói rõ hôm nay.",
  },
  evidence: { title: "Căn cứ trong lá số", claims: ["Một dữ kiện đã duyệt"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
  disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.",
  created_at: "2026-09-07T00:00:00Z",
};
const note: api.DailyNote = {
  id: noteId, note_date: "2026-09-07",
  title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
  context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe",
  persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
  astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
  created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
  reading_projection: {
    scope_key: "a".repeat(64), active: reading, available_update: null,
    aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
  },
};

function renderHome(path = "/home", client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/nghi" element={<RestPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function trace() {
  return JSON.stringify({ storage: { ...localStorage, ...sessionStorage }, cookie: document.cookie, title: document.title });
}

// US-27 AC-HG01…HG10, HG15.
describe("Trang chủ gọn (flag on)", () => {
  beforeEach(() => {
    flag.on = true;
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearCachedDailyNote();
    vi.mocked(api.getDailyNote).mockResolvedValue(note);
    vi.mocked(api.getCurrentMood).mockResolvedValue(null);
    vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(null);
    vi.mocked(api.listSavedNotes).mockResolvedValue([]);
    vi.mocked(api.getBirthSupplement).mockRejectedValue(new Error("not found"));
    vi.mocked(api.getMonthStatus).mockResolvedValue({ available: false, month: "2026-09", presets: [] });
    vi.mocked(api.getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
  });

  afterEach(() => {
    homeSlotBlocks.pack = null;
    homeSlotBlocks.angles = null;
    vi.restoreAllMocks();
  });

  it("is the old Home while the flag is off (HG01)", async () => {
    flag.on = false;
    const { container } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(container.querySelector("[data-home-block]")).toBeNull();
    expect(screen.queryByRole("link", { name: HOME_COMPACT_COPY.restButton })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Muốn hỏi chuyện khác?" })).toBeInTheDocument();
  });

  it("shows at most the blocks lead, pack, note in that order, and no explore list (HG02, HG03)", async () => {
    homeSlotBlocks.pack = () => <p>khối ba lô</p>;
    homeSlotBlocks.angles = () => <p>ba lá</p>;
    const { container } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const blocks = [...container.querySelectorAll("[data-home-block]")].map((element) => element.getAttribute("data-home-block"));
    expect(blocks).toEqual(["lead", "pack", "note"]);
    expect(container.querySelector("[data-home-block='note'] [data-home-slot='angles']")).not.toBeNull();
    expect(screen.queryByRole("heading", { name: "Muốn hỏi chuyện khác?" })).not.toBeInTheDocument();
    expect(screen.queryByText("Rút Tarot")).not.toBeInTheDocument();
  });

  it("leaves no empty gap when no line has filled the pack slot (HG02)", async () => {
    const { container } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect([...container.querySelectorAll("[data-home-block]")].map((element) => element.getAttribute("data-home-block"))).toEqual(["lead", "note"]);
  });

  // AC-HG14: the first screen read as crowded, and the Note's words sat under the bottom bar.
  it("puts the angle picker after the Note's title and line, so the words come first (HG14)", async () => {
    renderHome();
    const title = await screen.findByRole("heading", { name: reading.sections.hook });
    const line = screen.getByText(reading.sections.manifestation);
    const angle = screen.getByRole("button", { name: /Góc đang đọc/ });
    expect(title.compareDocumentPosition(angle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(angle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("leaves the angle picker above the title while the flag is off (HG01)", async () => {
    flag.on = false;
    renderHome();
    const title = await screen.findByRole("heading", { name: reading.sections.hook });
    const angle = screen.getByRole("button", { name: /Góc đang đọc/ });
    expect(title.compareDocumentPosition(angle) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it("keeps choosing a mood and reading the note (HG05, HG06)", async () => {
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(screen.getByRole("heading", { name: /hôm nay/i, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đọc đầy đủ/ })).toHaveAttribute("href", "/note/today");
  });

  it("shows the note collapsed: a date, the title and one line, no task panel, one way to the full note (HG06)", async () => {
    renderHome();
    const region = await screen.findByRole("region", { name: "Note hôm nay" });
    expect(within(region).getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    expect(within(region).getByText(`${new Intl.DateTimeFormat("vi-VN", { weekday: "long" }).format(new Date(2026, 8, 7, 12))}, 07.09`)).toBeInTheDocument();
    expect(region.querySelectorAll(".home-daily-signal__body")).toHaveLength(1);
    expect(within(region).queryByRole("complementary")).not.toBeInTheDocument();
    expect(within(region).queryByText("Thử một việc nhỏ")).not.toBeInTheDocument();
    expect(within(region).queryByText(reading.sections.micro_action)).not.toBeInTheDocument();
    expect(within(region).getByRole("link", { name: /Đọc đầy đủ/ })).toHaveAttribute("href", "/note/today");
  });

  it("shows the old-style note collapsed too, with its date (HG06)", async () => {
    vi.mocked(api.getDailyNote).mockResolvedValue({ ...note, reading_projection: null });
    renderHome();
    const region = await screen.findByRole("region", { name: "Note hôm nay" });
    expect(within(region).getByRole("heading", { name: note.title })).toBeInTheDocument();
    expect(region.querySelector("time")).toHaveAttribute("datetime", note.note_date);
    expect(region.querySelectorAll(".home-daily-signal__body")).toHaveLength(1);
    expect(region.classList.contains("home-daily-signal--compact")).toBe(true);
    expect(within(region).getByRole("link", { name: /Đọc đầy đủ/ })).toHaveAttribute("href", "/note/today");
  });

  it.each([
    ["with a reading", note],
    ["of the old style", { ...note, reading_projection: null }],
  ])("keeps the date of yesterday's cached note when the refresh fails, with the line that says so (HG06, US-03 S14O) %s", async (_label, cached) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = { ...cached, id: "00000000-0000-4000-8000-000000000099", note_date: "2026-09-06" };
    client.setQueryData(dailyContextQueryKey("auto", "direct"), yesterday, { updatedAt: 0 });
    vi.mocked(api.getDailyNote).mockRejectedValue(new Error("offline"));
    renderHome("/home", client);
    await waitFor(() => expect(client.getQueryState(dailyContextQueryKey("auto", "direct"))?.status).toBe("error"));
    const region = await screen.findByRole("region", { name: "Note hôm nay" });
    // The day of the note on screen is written next to it, so yesterday's note never stands as today's.
    expect(region.querySelector("time")).toHaveAttribute("datetime", "2026-09-06");
    expect(within(region).getByText(/06\.09$/)).toBeInTheDocument();
    expect(screen.getByText("Đang xem đúng bản đã mở gần nhất trên máy")).toBeInTheDocument();
  });

  it("opens the rest page with one tap (HG07, HG08)", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const rest = screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton });
    expect(rest).toHaveAttribute("href", "/nghi");
    await user.click(rest);
    expect(await screen.findByRole("heading", { name: HOME_COMPACT_COPY.restTitle })).toHaveFocus();
  });

  it("makes no request, writes nothing and has no input on the rest page itself (HG09, HG10, HG12)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));
    const before = trace();
    renderHome("/nghi");
    expect(await screen.findByRole("heading", { name: HOME_COMPACT_COPY.restTitle })).toBeInTheDocument();
    expect(document.querySelectorAll("input, textarea, select")).toHaveLength(0);
    const calls = Object.values(api).filter((value) => vi.isMockFunction(value)).reduce((sum, value) => sum + vi.mocked(value as () => unknown).mock.calls.length, 0);
    expect(calls).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(trace()).toBe(before);
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restBack })).toHaveAttribute("href", "/home");
  });

  it("offers the rest button while the note is loading and when it failed (HG08)", async () => {
    let fail: (reason: Error) => void = () => {};
    vi.mocked(api.getDailyNote).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    renderHome();
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton })).toHaveAttribute("href", "/nghi");
    act(() => { fail(new Error("offline")); });
    expect(await screen.findByRole("heading", { name: "Note chưa về kịp." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton })).toHaveAttribute("href", "/nghi");
  });

  it("offers the rest button before any mood is picked and after Đuối is picked (HG08)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.checkInMood).mockResolvedValue({ daily_note_id: noteId, mood: "Đuối" } as unknown as Awaited<ReturnType<typeof api.checkInMood>>);
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton })).toHaveAttribute("href", "/nghi");
    await user.click(await screen.findByRole("button", { name: "Chọn cảm giác hôm nay" }));
    await user.click(await screen.findByRole("button", { name: /Đuối/ }));
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton })).toHaveAttribute("href", "/nghi");
  });

  it("keeps a failing slot from taking Trang chủ down (HG15)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    homeSlotBlocks.pack = () => { throw new Error("boom"); };
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(screen.getByRole("link", { name: HOME_COMPACT_COPY.restButton })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đọc đầy đủ/ })).toBeInTheDocument();
  });
});
