import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { SESSION_EPOCH_KEY } from "../../shared/session/sessionIdentity";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { SITUATION_MEMORY_KEY } from "../../shared/storage/situationMemory";
import { CardPage } from "../card/CardPage";
import { HomePage } from "./HomePage";
import { NoteDetailPage } from "./NoteDetailPage";
import { SITUATION_CLEAR, SITUATION_LEGEND, SITUATIONS } from "./situation/situations";

// US-21 AC15 and AC18, across screens: the choice made on Home shows on the full note too, while
// the save and the share card keep the plain reading. The real flag is off (situations.test.ts);
// it is turned on only here.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./situation/flag", () => ({
  get SITUATION_CHIP_ON() {
    return flag.on;
  },
}));

// The card page loads fonts and rasters an image; neither matters here.
vi.mock("../card/shareFonts", () => ({ cachedShareFontCss: () => "", loadShareFontCss: () => Promise.resolve("") }));

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem };
});

const noteId = "00000000-0000-4000-8000-000000000001";
const revisionId = "00000000-0000-4000-8000-000000000010";
const pack = {
  job_search: {
    hook: "Khi hồ sơ gửi đi chưa có hồi âm.",
    manifestation: "Bạn đã gửi vài nơi và chưa ai trả lời.",
    micro_action: "Chọn một chỗ sửa lại hồ sơ.",
  },
};
const reading = {
  revision_id: revisionId, source: "deterministic" as const, mode: "full_synthesis" as const,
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
  experiment: null,
  situation_variants: pack,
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

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/home"]}>
        <Routes>
          <Route element={<HomePage />} path="/home" />
          <Route element={<NoteDetailPage />} path="/note/today" />
          <Route element={<CardPage />} path="/card" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function chooseJobSearchOnHome(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { name: reading.sections.hook });
  const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
  await user.click(within(chip).getByRole("button", { name: SITUATIONS[0].label }));
  await screen.findByRole("heading", { name: pack.job_search.hook });
}

describe("US-21 AC15 the choice made on Home follows to the full note", () => {
  beforeEach(() => {
    flag.on = true;
    vi.clearAllMocks();
    // The choice held in this tab outlives a test; another tab's change lets it go.
    window.dispatchEvent(new StorageEvent("storage"));
    localStorage.clear();
    sessionStorage.clear();
    // A signed-in device: the chip remembers its choice only under a session.
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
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
    vi.restoreAllMocks();
    // jsdom has no Web Locks of its own: the tests above that add one remove it again.
    Reflect.deleteProperty(navigator, "locks");
  });

  it("opening 'Đọc đầy đủ' after choosing keeps the variant's headline, scene and action", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);

    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));

    expect(await screen.findByRole("heading", { level: 1, name: pack.job_search.hook })).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.manifestation)).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.micro_action)).toBeInTheDocument();
    expect(screen.queryByText(reading.sections.hook)).not.toBeInTheDocument();
    expect(screen.queryByText(reading.sections.micro_action)).not.toBeInTheDocument();
  });

  it("with no choice, or a choice the pack does not cover, the full note is the plain one", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    await user.click(within(chip).getByRole("button", { name: SITUATIONS[2].label }));
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));

    expect(await screen.findByRole("heading", { level: 1, name: reading.sections.hook })).toBeInTheDocument();
    expect(screen.queryByText(pack.job_search.manifestation)).not.toBeInTheDocument();
  });

  it("after Bỏ chọn on Home, the full note is the plain one again", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(within(screen.getByRole("region", { name: SITUATION_LEGEND })).getByRole("button", { name: SITUATION_CLEAR }));
    await screen.findByRole("heading", { name: reading.sections.hook });

    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    expect(await screen.findByRole("heading", { level: 1, name: reading.sections.hook })).toBeInTheDocument();
  });

  it("with the flag off, a stored choice and the pack change nothing on the full note", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    flag.on = false;
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));

    expect(await screen.findByRole("heading", { level: 1, name: reading.sections.hook })).toBeInTheDocument();
    expect(screen.queryByText(pack.job_search.manifestation)).not.toBeInTheDocument();
  });

  it("clearing the device's data while the full note is open drops the variant at once", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    await screen.findByRole("heading", { level: 1, name: pack.job_search.hook });

    act(() => {
      localStorage.clear();
      window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
    });
    expect(await screen.findByRole("heading", { level: 1, name: reading.sections.hook })).toBeInTheDocument();
  });

  it("saving from the full note keeps the plain reading: the server is asked for the card's own revision, nothing of the choice is stored (AC18)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.saveDailyNote).mockResolvedValue({} as never);
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    await screen.findByRole("heading", { level: 1, name: pack.job_search.hook });

    await user.click(screen.getByRole("button", { name: "Lưu note" }));

    await waitFor(() => expect(api.saveDailyNote).toHaveBeenCalledWith(noteId, revisionId));
    const sent = JSON.stringify(vi.mocked(api.saveDailyNote).mock.calls);
    for (const text of [pack.job_search.hook, pack.job_search.manifestation, pack.job_search.micro_action]) expect(sent).not.toContain(text);
    // What this device keeps about the save is ids and a time, never the words on screen.
    const kept = JSON.stringify({ ...localStorage });
    for (const text of [pack.job_search.hook, pack.job_search.manifestation, pack.job_search.micro_action]) expect(kept).not.toContain(text);
  });

  it("the share card, reached from the full note, shows the plain headline (AC18)", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    await screen.findByRole("heading", { level: 1, name: pack.job_search.hook });

    await user.click(screen.getByRole("link", { name: "Chia sẻ" }));

    expect(await screen.findByRole("img", { name: new RegExp(reading.sections.hook) })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: new RegExp(pack.job_search.hook) })).not.toBeInTheDocument();
  });

  // The device's write is asynchronous (a Web Lock) and the browser may refuse it. The screens must
  // still agree with what the person just saw (Codex P1 on #1347, round 2).
  it("opening 'Đọc đầy đủ' before the device has finished remembering the choice still shows the variant", async () => {
    const waiting: Array<() => void> = [];
    Object.defineProperty(navigator, "locks", {
      value: { request: (_name: string, work: () => unknown) => new Promise((resolve) => { waiting.push(() => resolve(work())); }) },
      configurable: true,
    });
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    // The write is still queued behind the lock: nothing is stored yet.
    expect(localStorage.getItem(SITUATION_MEMORY_KEY)).toBeNull();

    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    expect(await screen.findByRole("heading", { level: 1, name: pack.job_search.hook })).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.manifestation)).toBeInTheDocument();

    // Letting the write finish changes nothing on screen, and the device now holds the choice.
    await act(() => { waiting.splice(0).forEach((run) => run()); return Promise.resolve(); });
    expect(localStorage.getItem(SITUATION_MEMORY_KEY)).toContain("job_search");
    expect(screen.getByRole("heading", { level: 1, name: pack.job_search.hook })).toBeInTheDocument();
  });

  it("going back to Home before the device has finished remembering still shows the choice in the chip", async () => {
    Object.defineProperty(navigator, "locks", { value: { request: () => new Promise(() => {}) }, configurable: true });
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    await screen.findByRole("heading", { level: 1, name: pack.job_search.hook });

    await user.click(screen.getByRole("button", { name: "Quay lại" }));

    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    expect(within(chip).getByRole("button", { name: SITUATIONS[0].label })).toHaveAttribute("aria-pressed", "true");
  });

  it("when the device refuses to store the choice, the full note still matches what Home showed", async () => {
    const realSetItem = (Storage.prototype as { setItem: (this: Storage, key: string, value: string) => void }).setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === SITUATION_MEMORY_KEY) throw new DOMException("refused", "QuotaExceededError");
      return realSetItem.call(this, key, value);
    });
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    expect(localStorage.getItem(SITUATION_MEMORY_KEY)).toBeNull();

    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));

    expect(await screen.findByRole("heading", { level: 1, name: pack.job_search.hook })).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.micro_action)).toBeInTheDocument();
  });

  it("another tab choosing something else makes the open full note follow the device, not this tab's older choice", async () => {
    const user = userEvent.setup();
    renderApp();
    await chooseJobSearchOnHome(user);
    await user.click(screen.getByRole("link", { name: /Đọc đầy đủ/ }));
    await screen.findByRole("heading", { level: 1, name: pack.job_search.hook });

    act(() => {
      localStorage.removeItem(SITUATION_MEMORY_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: SITUATION_MEMORY_KEY }));
    });
    expect(await screen.findByRole("heading", { level: 1, name: reading.sections.hook })).toBeInTheDocument();
  });
});
