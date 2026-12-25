import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { SESSION_EPOCH_KEY } from "../../shared/session/sessionIdentity";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { SITUATION_MEMORY_KEY } from "../../shared/storage/situationMemory";
import { HomePage } from "./HomePage";
import { SITUATION_CLEAR, SITUATION_LEGEND, SITUATIONS } from "./situation/situations";

// #706: the real flag is off (situations.test.ts). This file turns it on only here, to check the
// chip inside Home: what the page sends, stores, logs or changes when a reader uses it.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./situation/flag", () => ({
  get SITUATION_CHIP_ON() {
    return flag.on;
  },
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

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>) };
}

/** Every call the page made to the API, in one comparable value. */
function apiCalls() {
  // Pure helpers (is…, crisis…, current…) run on every render; only the rest can reach a server.
  return Object.entries(api)
    .filter(([name, value]) => vi.isMockFunction(value) && !/^(is|crisis|current)/.test(name))
    .map(([name, value]) => `${name}:${vi.mocked(value as () => unknown).mock.calls.length}`)
    .join(",");
}

/** What a page can leave behind in the browser (#690). */
function trace() {
  return JSON.stringify({
    storage: { ...localStorage, ...sessionStorage },
    cookie: document.cookie,
    url: window.location.href,
    history: window.history.length,
    title: document.title,
    windowName: window.name,
    historyState: window.history.state ?? null,
  });
}

describe("#706 chip on Home", () => {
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
    vi.restoreAllMocks();
  });

  it("is not on Home while the flag is off (AC2)", async () => {
    flag.on = false;
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(screen.queryByRole("region", { name: SITUATION_LEGEND })).not.toBeInTheDocument();
    for (const option of SITUATIONS) expect(screen.queryByRole("button", { name: option.label })).not.toBeInTheDocument();
  });

  it("changes nothing outside the page when a reader uses it: no request, storage, cache, link, title or log (AC1, #690)", async () => {
    const user = userEvent.setup();
    const { client } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    // Let Home finish its own first requests, then measure only what the chip adds.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const callsBefore = apiCalls();
    const traceBefore = trace();
    const queriesBefore = client.getQueryCache().getAll().map((query) => JSON.stringify(query.queryKey)).sort();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));

    for (const option of SITUATIONS) {
      await user.click(within(chip).getByRole("button", { name: option.label }));
      expect(within(chip).getByRole("heading", { level: 3 })).toBeInTheDocument();
      // Inspected after EVERY selection, not only after the choice is cleared (#1171).
      expect(trace(), `kept surfaces while "${option.value}" is chosen`).toBe(traceBefore);
    }
    await user.click(within(chip).getByRole("button", { name: SITUATION_CLEAR }));

    expect(apiCalls()).toBe(callsBefore);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(trace()).toBe(traceBefore);
    // Nothing of the choice went into the shared query cache either.
    const queriesAfter = client.getQueryCache().getAll().map((query) => JSON.stringify(query.queryKey)).sort();
    expect(queriesAfter).toEqual(queriesBefore);
    const cached = JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data));
    for (const option of SITUATIONS) {
      expect(cached).not.toContain(option.value);
      expect(cached).not.toContain(option.label);
    }
    for (const spy of logs) {
      for (const call of spy.mock.calls) {
        const text = JSON.stringify(call);
        for (const option of SITUATIONS) expect(text).not.toContain(option.value);
      }
    }
  });

  // #707: with a session the choice is remembered on the device. The one local key is the only
  // thing that changes; the API, the query cache, the logs and every other surface do not.
  it("with a session, remembers the choice on the device and shows it again on the next open (#707, AC3)", async () => {
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    const user = userEvent.setup();
    const first = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const callsBefore = apiCalls();
    const traceBefore = JSON.parse(trace()) as Record<string, Record<string, string>>;
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));

    await user.click(within(chip).getByRole("button", { name: SITUATIONS[2].label }));
    await waitFor(() => expect(localStorage.getItem(SITUATION_MEMORY_KEY)).not.toBeNull());

    expect(apiCalls()).toBe(callsBefore);
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
    const after = JSON.parse(trace()) as Record<string, Record<string, string>>;
    expect({ ...after, storage: undefined }).toEqual({ ...traceBefore, storage: undefined });
    expect(Object.keys(after.storage).filter((key) => !(key in traceBefore.storage))).toEqual([SITUATION_MEMORY_KEY]);
    expect(JSON.stringify(first.client.getQueryCache().getAll().map((query) => query.state.data))).not.toContain(SITUATIONS[2].value);

    first.unmount();
    renderHome();
    const again = await screen.findByRole("region", { name: SITUATION_LEGEND });
    expect(within(again).getByRole("button", { name: SITUATIONS[2].label })).toHaveAttribute("aria-pressed", "true");
  });

  it("with the flag off, a stored choice is not shown and nothing is written (#707)", async () => {
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    localStorage.setItem(SITUATION_MEMORY_KEY, JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight" }));
    flag.on = false;
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    expect(screen.queryByRole("region", { name: SITUATION_LEGEND })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SITUATION_MEMORY_KEY) ?? "null")).toEqual({ v: 1, scope: "epoch-a", situation: "money_tight" });
  });
});

// US-21 AC15: the server sends the same pack to every reader; this device picks by its own choice.
describe("US-21 AC15 variants of the note, chosen on the device", () => {
  const pack = {
    job_search: {
      hook: "Khi hồ sơ gửi đi chưa có hồi âm.",
      manifestation: "Bạn đã gửi vài nơi và chưa ai trả lời.",
      micro_action: "Chọn một chỗ sửa lại hồ sơ.",
    },
  };
  const noteWithPack: api.DailyNote = {
    ...note,
    reading_projection: {
      ...note.reading_projection!,
      active: { ...reading, experiment: null, situation_variants: pack },
    },
  };

  beforeEach(() => {
    flag.on = true;
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearCachedDailyNote();
    vi.mocked(api.getDailyNote).mockResolvedValue(noteWithPack);
    vi.mocked(api.getCurrentMood).mockResolvedValue(null);
    vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(null);
    vi.mocked(api.listSavedNotes).mockResolvedValue([]);
    vi.mocked(api.getBirthSupplement).mockRejectedValue(new Error("not found"));
    vi.mocked(api.getMonthStatus).mockResolvedValue({ available: false, month: "2026-09", presets: [] });
    vi.mocked(api.getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the plain card until a choice with a variant is made, and the plain card again after Bỏ chọn", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });

    await user.click(within(chip).getByRole("button", { name: SITUATIONS[0].label }));
    expect(await screen.findByRole("heading", { name: pack.job_search.hook })).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.manifestation)).toBeInTheDocument();
    expect(screen.getByText(pack.job_search.micro_action)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: reading.sections.hook })).not.toBeInTheDocument();
    // The words are in the note itself: the chip's own story card repeats nothing, but Bỏ chọn stays.
    expect(within(chip).queryByRole("heading", { level: 3 })).not.toBeInTheDocument();

    await user.click(within(chip).getByRole("button", { name: SITUATION_CLEAR }));
    expect(await screen.findByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    expect(screen.queryByText(pack.job_search.manifestation)).not.toBeInTheDocument();
  });

  it("keeps the plain card and the chip's own story for a choice the pack does not cover", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });

    await user.click(within(chip).getByRole("button", { name: SITUATIONS[2].label }));
    expect(screen.getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    expect(within(chip).getByRole("heading", { level: 3 })).toBeInTheDocument();
  });

  it("with the flag off, the pack is ignored and the card is exactly the plain one", async () => {
    flag.on = false;
    renderHome();
    expect(await screen.findByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    expect(screen.queryByText(pack.job_search.manifestation)).not.toBeInTheDocument();
  });

  it("the choice never leaves the device: no request, storage, cache or log carries it (AC15 canary)", async () => {
    const user = userEvent.setup();
    const { client } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const callsBefore = apiCalls();
    const traceBefore = trace();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));

    await user.click(within(chip).getByRole("button", { name: SITUATIONS[0].label }));
    await screen.findByRole("heading", { name: pack.job_search.hook });

    expect(apiCalls()).toBe(callsBefore);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(trace()).toBe(traceBefore);
    const sent = JSON.stringify(Object.values(api).filter((value) => vi.isMockFunction(value)).map((value) => vi.mocked(value as () => unknown).mock.calls));
    for (const option of SITUATIONS) expect(sent).not.toContain(option.value);
    expect(JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data))).not.toContain(SITUATIONS[0].label);
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
  });
});
