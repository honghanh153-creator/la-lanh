import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { fenceChartDataWriters } from "../../shared/storage/clearChartDerivedData";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { HomePage } from "./HomePage";
import type { MoneyCopySet } from "./money/moneyCopy";

// #712: the money lens inside "Đổi góc đọc". The real flag and the real copy are off (moneyCopy.test.ts);
// this file turns them on only here, with SYNTHETIC wording that is not approved text and never ships.
const gate = vi.hoisted((): { on: boolean; copy: "fixture" | "real" } => ({ on: true, copy: "fixture" }));
vi.mock("./money/flag", () => ({
  get MONEY_LENS_ON() {
    return gate.on;
  },
}));

const entry = (id: string, text: string) => ({ id, text, approved: true });
const FIXTURE: MoneyCopySet = {
  lensName: entry("t.name", "Tiền bạc (thử)"),
  lensDetail: entry("t.detail", "Chữ thử, không phải chữ đã duyệt."),
  back: entry("t.back", "Quay lại (thử)"),
  situations: {
    tuition_or_rent_shortfall: entry("t.s1", "Chuyện thử một"),
    month_end_shortfall: entry("t.s2", "Chuyện thử hai"),
    family_remittance: entry("t.s3", "Chuyện thử ba"),
    costly_social_invitation: entry("t.s4", "Chuyện thử bốn"),
  },
  consent: {
    version: "test-consent-v0",
    text: entry("t.consent", "[THỬ NGHIỆM] Đây không phải chữ đồng ý đã duyệt."),
    accept: entry("t.accept", "Đồng ý (thử)"),
    decline: entry("t.decline", "Không đồng ý (thử)"),
  },
};
vi.mock("./money/moneyCopy", async (original) => {
  const actual = await original<typeof import("./money/moneyCopy")>();
  return {
    ...actual,
    get MONEY_COPY() {
      return gate.copy === "fixture" ? FIXTURE : actual.MONEY_COPY;
    },
  };
});

// Keeps the options Home hands the hook, so a test can deliver an answer by hand at a chosen moment.
const lens = vi.hoisted(() => ({ options: null as null | { stamp: () => unknown; onReading: (projection: unknown, stamp: unknown) => void } }));
vi.mock("./money/useMoneyLens", async (original) => {
  const actual = await original<typeof import("./money/useMoneyLens")>();
  return {
    ...actual,
    useMoneyLens: (options: Parameters<typeof actual.useMoneyLens>[0]) => {
      lens.options = options as never;
      return actual.useMoneyLens(options);
    },
  };
});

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
const MONEY_HOOK = "Dòng đầu của note thử về tiền.";
const MONEY_ACTION = "Việc nhỏ thử của note tiền.";
const moneyProjection = {
  scope_key: "m".repeat(64), active: {
    ...reading,
    revision_id: "00000000-0000-4000-8000-0000000000aa",
    sections: { ...reading.sections, hook: MONEY_HOOK, micro_action: MONEY_ACTION },
  }, available_update: null,
  aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
} as unknown as api.ReadingProjection;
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

const SIX_OPTIONS = ["Để Lá chọn", "Việc cần chốt", "Một mối quan hệ", "Điều cần nói", "Nhịp cơ thể", "Điều mình cần"];
const SITUATION_TEXTS = Object.values(FIXTURE.situations).map((item) => item.text);

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>) };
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

async function openPicker(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { name: reading.sections.hook });
  await user.click(await screen.findByRole("button", { name: "Góc đang đọc Lá chọn" }));
  return screen.findByRole("group", { name: "Chọn góc đọc" });
}
const optionNames = (group: HTMLElement) => within(group).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
const problem = (status: number) => new api.ApiProblem(status, "X", "x", {});
const statusReady = { version: FIXTURE.consent!.version, consented: false };

describe("#712 money lens in Đổi góc đọc", () => {
  beforeEach(() => {
    gate.on = true;
    gate.copy = "fixture";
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
    vi.mocked(api.getMoneyConsentStatus).mockResolvedValue(statusReady);
    vi.mocked(api.acceptMoneyConsent).mockResolvedValue(undefined);
    vi.mocked(api.getMoneyReading).mockResolvedValue(moneyProjection);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("negative controls: nothing changes unless every gate agrees", () => {
    it("flag off: the picker keeps its six angles and no money request is made", async () => {
      gate.on = false;
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      expect(optionNames(group)).toEqual(SIX_OPTIONS);
      expect(screen.queryByText(FIXTURE.lensName.text)).not.toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(api.getMoneyConsentStatus).not.toHaveBeenCalled();
      expect(api.acceptMoneyConsent).not.toHaveBeenCalled();
      expect(api.getMoneyReading).not.toHaveBeenCalled();
    });

    it("flag on but copy not approved (the real set today): not offered and not even asked of the server", async () => {
      gate.copy = "real";
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      expect(optionNames(group)).toEqual(SIX_OPTIONS);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(api.getMoneyConsentStatus).not.toHaveBeenCalled();
    });

    it.each([
      ["the server switch is off (404)", () => vi.mocked(api.getMoneyConsentStatus).mockRejectedValue(problem(404))],
      ["the session is missing (401)", () => vi.mocked(api.getMoneyConsentStatus).mockRejectedValue(problem(401))],
      ["the connection fails", () => vi.mocked(api.getMoneyConsentStatus).mockRejectedValue(new TypeError("offline"))],
      ["the server holds another consent version", () => vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ version: "someone-elses-v9", consented: true })],
    ])("hidden when %s", async (_name, arrange) => {
      arrange();
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      await waitFor(() => expect(api.getMoneyConsentStatus).toHaveBeenCalledTimes(1));
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(optionNames(group)).toEqual(SIX_OPTIONS);
      expect(api.acceptMoneyConsent).not.toHaveBeenCalled();
      expect(api.getMoneyReading).not.toHaveBeenCalled();
    });

    it("does not ask the server before the sheet is opened", async () => {
      renderHome();
      await screen.findByRole("heading", { name: reading.sections.hook });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(api.getMoneyConsentStatus).not.toHaveBeenCalled();
    });
  });

  describe("consent step", () => {
    it("shows the consent first, nothing pre-selected; declining sends nothing and keeps the plain note (AC1)", async () => {
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));

      const consent = await screen.findByRole("group", { name: FIXTURE.lensName.text });
      expect(screen.getByText(FIXTURE.consent!.text.text)).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: FIXTURE.lensName.text })).toHaveFocus();
      expect(within(consent).getAllByRole("button").map((button) => button.textContent)).toEqual([
        FIXTURE.consent!.accept.text, FIXTURE.consent!.decline.text,
      ]);
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(consent.querySelector('[aria-pressed="true"], [aria-checked="true"]')).toBeNull();

      await user.click(within(consent).getByRole("button", { name: FIXTURE.consent!.decline.text }));
      expect(await screen.findByRole("group", { name: "Chọn góc đọc" })).toBeInTheDocument();
      expect(api.acceptMoneyConsent).not.toHaveBeenCalled();
      expect(api.getMoneyReading).not.toHaveBeenCalled();
      expect(screen.getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    });

    it("accepting sends only the version the reader was shown, then offers the four buttons", async () => {
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
      await user.click(await screen.findByRole("button", { name: FIXTURE.consent!.accept.text }));

      await waitFor(() => expect(api.acceptMoneyConsent).toHaveBeenCalledTimes(1));
      expect(vi.mocked(api.acceptMoneyConsent).mock.calls[0][0]).toBe("test-consent-v0");
      const topics = await screen.findByRole("group", { name: FIXTURE.lensName.text });
      expect(within(topics).getAllByRole("button").map((button) => button.textContent)).toEqual([...SITUATION_TEXTS, FIXTURE.back.text]);
      expect(api.getMoneyReading).not.toHaveBeenCalled();
    });

    it("a refused consent keeps the reader on the consent step with the plain note", async () => {
      vi.mocked(api.acceptMoneyConsent).mockRejectedValue(problem(403));
      const user = userEvent.setup();
      renderHome();
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
      await user.click(await screen.findByRole("button", { name: FIXTURE.consent!.accept.text }));
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(screen.getByText(FIXTURE.consent!.text.text)).toBeInTheDocument();
      expect(api.getMoneyReading).not.toHaveBeenCalled();
    });
  });

  describe("choosing a sub-topic", () => {
    async function toTopics(user: ReturnType<typeof userEvent.setup>, consented = false) {
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented });
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
      if (!consented) await user.click(await screen.findByRole("button", { name: FIXTURE.consent!.accept.text }));
      return screen.findByRole("group", { name: FIXTURE.lensName.text });
    }

    it("four buttons and no text box; a button sends exactly the money contract and the note changes (AC1)", async () => {
      const user = userEvent.setup();
      renderHome();
      const topics = await toTopics(user);
      expect(document.querySelector("input, textarea, [contenteditable='true'], select")).toBeNull();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[1] }));
      await waitFor(() => expect(api.getMoneyReading).toHaveBeenCalledTimes(1));
      expect(vi.mocked(api.getMoneyReading).mock.calls[0][0]).toBe("month_end_shortfall");
      expect(await screen.findByRole("heading", { name: MONEY_HOOK })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: reading.sections.hook })).not.toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.getContextualReading).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: `Góc đang đọc ${FIXTURE.lensName.text}` })).toBeInTheDocument();
    });

    it("already consented: goes straight to the four buttons without a second consent", async () => {
      const user = userEvent.setup();
      renderHome();
      await toTopics(user, true);
      expect(api.acceptMoneyConsent).not.toHaveBeenCalled();
    });

    it("a money note has no link to the full note, no share, no feedback and no keep controls (US-03 section 25)", async () => {
      const user = userEvent.setup();
      renderHome();
      const base = await (async () => { await screen.findByRole("heading", { name: reading.sections.hook }); return screen.queryAllByRole("link").map((link) => link.getAttribute("href")); })();
      expect(base).toContain("/note/today");
      const topics = await toTopics(user);
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[0] }));
      await screen.findByRole("heading", { name: MONEY_HOOK });
      const hrefs = screen.queryAllByRole("link").map((link) => link.getAttribute("href") ?? "");
      expect(hrefs.filter((href) => href.startsWith("/note/today") || href.startsWith("/card"))).toEqual([]);
      expect(screen.queryByRole("button", { name: /Giữ việc này|Trúng|Chưa trúng/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("region", { name: /phản hồi|Phản hồi/ })).not.toBeInTheDocument();
    });

    it("another angle brings the plain note and its controls back", async () => {
      const user = userEvent.setup();
      renderHome();
      const topics = await toTopics(user);
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[2] }));
      await screen.findByRole("heading", { name: MONEY_HOOK });
      // The consent was accepted above, so the server now reports it.
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented: true });
      await user.click(screen.getByRole("button", { name: `Góc đang đọc ${FIXTURE.lensName.text}` }));
      const group = await screen.findByRole("group", { name: "Chọn góc đọc" });
      expect(within(group).getByRole("button", { name: FIXTURE.lensName.text })).toHaveAttribute("aria-pressed", "true");
      expect(within(group).getByRole("button", { name: "Để Lá chọn" })).toHaveAttribute("aria-pressed", "false");
      await user.click(within(group).getByRole("button", { name: "Để Lá chọn" }));
      expect(await screen.findByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
      expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toContain("/note/today");
    });

    it("works from the keyboard and moves focus to each step's heading (AC3, US-03 AC30)", async () => {
      const user = userEvent.setup();
      renderHome();
      await screen.findByRole("heading", { name: reading.sections.hook });
      screen.getByRole("button", { name: "Góc đang đọc Lá chọn" }).focus();
      await user.keyboard("{Enter}");
      const group = await screen.findByRole("group", { name: "Chọn góc đọc" });
      const lens = await within(group).findByRole("button", { name: FIXTURE.lensName.text });
      lens.focus();
      await user.keyboard("{Enter}");
      expect(await screen.findByRole("heading", { name: FIXTURE.lensName.text })).toHaveFocus();
      const accept = screen.getByRole("button", { name: FIXTURE.consent!.accept.text });
      accept.focus();
      await user.keyboard(" ");
      await screen.findByRole("group", { name: FIXTURE.lensName.text });
      expect(screen.getByRole("heading", { name: FIXTURE.lensName.text })).toHaveFocus();
      screen.getByRole("button", { name: SITUATION_TEXTS[3] }).focus();
      await user.keyboard("{Enter}");
      expect(await screen.findByRole("heading", { name: MONEY_HOOK })).toBeInTheDocument();
      expect(vi.mocked(api.getMoneyReading).mock.calls[0][0]).toBe("costly_social_invitation");
    });

    it("a consent that was withdrawn elsewhere (403) asks again and keeps the plain note", async () => {
      vi.mocked(api.getMoneyReading).mockRejectedValue(problem(403));
      const user = userEvent.setup();
      renderHome();
      const topics = await toTopics(user, true);
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[0] }));
      expect(await screen.findByText(FIXTURE.consent!.text.text)).toBeInTheDocument();
      expect(api.acceptMoneyConsent).not.toHaveBeenCalled();
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
    });

    it("a failed reading shows one calm message and the plain note stays", async () => {
      vi.mocked(api.getMoneyReading).mockRejectedValue(problem(503));
      const user = userEvent.setup();
      renderHome();
      const topics = await toTopics(user, true);
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[0] }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Note hiện tại vẫn được giữ nguyên");
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
    });

    it("an answer that arrives after the chart data changed is dropped", async () => {
      let release: (value: api.ReadingProjection) => void = () => undefined;
      vi.mocked(api.getMoneyReading).mockImplementation(() => new Promise((resolve) => { release = resolve; }));
      const user = userEvent.setup();
      const { client } = renderHome();
      const topics = await toTopics(user, true);
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[0] }));
      await waitFor(() => expect(api.getMoneyReading).toHaveBeenCalledTimes(1));
      fenceChartDataWriters(client);
      await act(() => { release(moneyProjection); return Promise.resolve(); });
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
    });

    it("closing the sheet forgets the step: reopening starts from the list, nothing is pre-filled", async () => {
      const user = userEvent.setup();
      renderHome();
      await toTopics(user, true);
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("group", { name: FIXTURE.lensName.text })).not.toBeInTheDocument());
      await user.click(screen.getByRole("button", { name: "Góc đang đọc Lá chọn" }));
      const group = await screen.findByRole("group", { name: "Chọn góc đọc" });
      expect(within(group).getByRole("button", { name: FIXTURE.lensName.text })).toHaveAttribute("aria-pressed", "false");
      expect(api.getMoneyReading).not.toHaveBeenCalled();
    });
  });

  describe("consent withdrawn elsewhere while a money note is shown (US-03 §25 AC-MONEY-03, #709)", () => {
    async function showMoneyNote(user: ReturnType<typeof userEvent.setup>) {
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented: true });
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
      const topics = await screen.findByRole("group", { name: FIXTURE.lensName.text });
      await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[2] }));
      await screen.findByRole("heading", { name: MONEY_HOOK });
    }
    const reopen = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole("button", { name: `Góc đang đọc ${FIXTURE.lensName.text}` }));

    it("a status answer with consented=false erases the money note and the plain note is back", async () => {
      const user = userEvent.setup();
      renderHome();
      await showMoneyNote(user);
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented: false });
      await reopen(user);
      expect(await screen.findByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("group", { name: "Chọn góc đọc" })).not.toBeInTheDocument());
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
      expect(screen.queryByText(MONEY_ACTION)).not.toBeInTheDocument();
    });

    it("an answer asked for before the withdrawal is dropped when it arrives late", async () => {
      const user = userEvent.setup();
      renderHome();
      await showMoneyNote(user);
      const askedBefore = lens.options!.stamp();
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented: false });
      await reopen(user);
      await screen.findByRole("heading", { name: reading.sections.hook });
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("group", { name: "Chọn góc đọc" })).not.toBeInTheDocument());
      await act(() => { lens.options!.onReading(moneyProjection, askedBefore); return Promise.resolve(); });
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    });
  });

  describe("a money note belongs to the Daily note it was asked for", () => {
    const nextDay: api.DailyNote = { ...note, id: "00000000-0000-4000-8000-000000000002", note_date: "2026-09-08" };

    it("when the Daily note moves on, the earlier money note does not cover the new note", async () => {
      vi.mocked(api.getMoneyConsentStatus).mockResolvedValue({ ...statusReady, consented: true });
      const user = userEvent.setup();
      const { client } = renderHome();
      const group = await openPicker(user);
      await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
      await user.click(within(await screen.findByRole("group", { name: FIXTURE.lensName.text })).getByRole("button", { name: SITUATION_TEXTS[2] }));
      await screen.findByRole("heading", { name: MONEY_HOOK });
      vi.mocked(api.getDailyNote).mockResolvedValue(nextDay);
      await act(() => client.invalidateQueries({ queryKey: ["daily-note"] }));
      await waitFor(() => expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument());
      expect(screen.getByRole("heading", { name: reading.sections.hook })).toBeInTheDocument();
    });

    it("an answer asked for under the earlier note is not merged into the next day's note", async () => {
      const { client } = renderHome();
      await screen.findByRole("heading", { name: reading.sections.hook });
      const askedEarlier = lens.options!.stamp();
      vi.mocked(api.getDailyNote).mockResolvedValue(nextDay);
      await act(() => client.invalidateQueries({ queryKey: ["daily-note"] }));
      await waitFor(() => expect(api.getDailyNote).toHaveBeenCalledTimes(2));
      await act(() => { lens.options!.onReading(moneyProjection, askedEarlier); return Promise.resolve(); });
      expect(screen.queryByRole("heading", { name: MONEY_HOOK })).not.toBeInTheDocument();
    });
  });

  it("leaves nothing behind: no storage, link, title, cache entry or log carries the choice or the note (AC2, #690)", async () => {
    const user = userEvent.setup();
    const { client } = renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const traceBefore = trace();
    const queriesBefore = client.getQueryCache().getAll().map((query) => JSON.stringify(query.queryKey)).sort();
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));

    const group = await openPicker(user);
    await user.click(await within(group).findByRole("button", { name: FIXTURE.lensName.text }));
    expect(trace(), "while the consent step is open").toBe(traceBefore);
    await user.click(await screen.findByRole("button", { name: FIXTURE.consent!.accept.text }));
    const topics = await screen.findByRole("group", { name: FIXTURE.lensName.text });
    expect(trace(), "while the four buttons are open").toBe(traceBefore);
    await user.click(within(topics).getByRole("button", { name: SITUATION_TEXTS[2] }));
    await screen.findByRole("heading", { name: MONEY_HOOK });

    expect(trace(), "with the money note on screen").toBe(traceBefore);
    const queriesAfter = client.getQueryCache().getAll().map((query) => JSON.stringify(query.queryKey)).sort();
    expect(queriesAfter).toEqual(queriesBefore);
    const cached = JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data));
    for (const mark of [MONEY_HOOK, MONEY_ACTION, "family_remittance", "money", SITUATION_TEXTS[2]]) expect(cached).not.toContain(mark);
    expect(window.location.href).not.toMatch(/money|family|context/);
    for (const spy of logs) {
      for (const call of spy.mock.calls) {
        const text = JSON.stringify(call);
        for (const mark of [MONEY_HOOK, "family_remittance", ...SITUATION_TEXTS]) expect(text).not.toContain(mark);
      }
    }
  });
});
