import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getBirthSupplement,
  getCurrentDailyExperiment,
  getCurrentMood,
  getDailyNote,
  getMonthStatus,
  getResonanceStatus,
  listSavedNotes,
  type DailyNote,
} from "../../shared/api/client";
import { SESSION_EPOCH_KEY } from "../../shared/session/sessionIdentity";
import { testLocks } from "../../shared/session/testLocks";
import { clearLaLineMemory, lastLaLine } from "../../shared/storage/laLineMemory";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { ThemeContext } from "../../shared/theme/themeContext";
import { HomePage } from "./HomePage";

// W1 (#626): the device remembers a line of Lá only once Home has shown it. Only API I/O is mocked.
vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    getBirthSupplement: vi.fn(),
    getCurrentDailyExperiment: vi.fn(),
    getCurrentMood: vi.fn(),
    getDailyNote: vi.fn(),
    getMonthStatus: vi.fn(),
    getResonanceStatus: vi.fn(),
    listSavedNotes: vi.fn(),
  };
});

const NOTE_ID = "00000000-0000-4000-8000-000000000001";
const REVISION = "00000000-0000-4000-8000-000000000010";
const LINE = "Câu thử của Lá cho kiểm thử.";
const remembered = { pair: "la.issue.changed-plan.02", day: "2026-12-25", appearance: REVISION };

function note(laLine: { issue: string; pair: string } | null = { issue: "changed-plan", pair: remembered.pair }): DailyNote {
  return {
    id: NOTE_ID, note_date: remembered.day,
    title: "Tên cũ", body: "Nội dung cũ", full_body: "Nội dung cũ đầy đủ",
    context_label: "Góc cũ", content_version: "legacy-v1", persona_mode: "vibe",
    persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
    astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
    created_at: "2026-12-25T00:00:00Z", awakening: null, sky_chapter: null,
    reading_projection: {
      scope_key: "a".repeat(64),
      active: {
        revision_id: REVISION, source: "deterministic", mode: "vibe_fallback",
        purpose: "daily_note", tradition: "western", precision: "unknown",
        sections: {
          hook: "Chậm lại một nhịp.", thesis: "Một lớp đọc nhẹ.", manifestation: "Một khoảng dừng.",
          transit: null, micro_action: "Chọn một câu cần nói rõ.", companion: LINE,
        },
        evidence: { title: "Căn cứ", claims: ["Một dữ kiện"], framework_disclosure: "Một khung diễn giải." },
        disclaimer: "Quyền quyết định vẫn ở bạn.",
        created_at: "2026-12-25T00:00:00Z",
        la_line: laLine,
      },
      available_update: null,
      aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
    },
  };
}

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeContext.Provider value={{ theme: "light", setTheme: vi.fn() }}>
        <MemoryRouter><HomePage /></MemoryRouter>
      </ThemeContext.Provider>
    </QueryClientProvider>,
  );
}

/** Longer than a write needs, so "not remembered" is not just "not yet". */
const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 20)); });

describe("Home remembers the line Lá showed (W1, #626)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearCachedDailyNote();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    Object.defineProperty(navigator, "locks", { value: testLocks(), configurable: true });
    // A weekday noon: neither the Sunday recap nor the night nudge takes Lá's bubble.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 25, 12));
    vi.mocked(getDailyNote).mockResolvedValue(note());
    vi.mocked(getCurrentDailyExperiment).mockResolvedValue(null);
    vi.mocked(getCurrentMood).mockResolvedValue(null);
    vi.mocked(listSavedNotes).mockResolvedValue([]);
    vi.mocked(getMonthStatus).mockResolvedValue({ available: false, month: "2026-12", presets: [] });
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("none"));
    vi.mocked(getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "locks");
  });

  it("writes the pair, the note's date and the revision once the line is on screen", async () => {
    renderHome();
    await screen.findByText(LINE);
    await waitFor(() => expect(lastLaLine("changed-plan")).toEqual(remembered));
  });

  it("writes nothing when the API names no line, as it does while the setting is off", async () => {
    vi.mocked(getDailyNote).mockResolvedValue(note(null));
    renderHome();
    await screen.findByText(LINE);
    await settle();
    expect(localStorage.getItem("la-lanh-la-line-memory-v2")).toBeNull();
  });

  it("writes nothing on a card whose mood was already picked: Lá answers the mood, the line was not shown", async () => {
    vi.mocked(getCurrentMood).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000099", daily_note_id: NOTE_ID, mood: "Chill", checked_in_at: "2026-12-25T01:00:00Z",
    });
    renderHome();
    await screen.findByRole("button", { name: "Cảm giác hôm nay: Chill" });
    await settle();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    expect(lastLaLine("changed-plan")).toBeNull();
  });

  it("writes nothing while a notice holds the bubble", async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 23));
    renderHome();
    await screen.findByText(/Khuya rồi/);
    await settle();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    expect(lastLaLine("changed-plan")).toBeNull();
  });

  it("does not bring the line back when the history was cleared while the Daily was on its way", async () => {
    let answer!: (value: DailyNote) => void;
    vi.mocked(getDailyNote).mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    renderHome();
    await waitFor(() => expect(getDailyNote).toHaveBeenCalled());
    await clearLaLineMemory();
    act(() => answer(note()));
    await screen.findByText(LINE);
    await settle();
    expect(lastLaLine("changed-plan")).toBeNull();
  });

  it("keeps what it remembered after the reader closes the line", async () => {
    renderHome();
    await screen.findByText(LINE);
    await waitFor(() => expect(lastLaLine("changed-plan")).toEqual(remembered));
    await userEvent.click(screen.getByRole("button", { name: "Ẩn câu của Lá" }));
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
    expect(lastLaLine("changed-plan")).toEqual(remembered);
  });
});
