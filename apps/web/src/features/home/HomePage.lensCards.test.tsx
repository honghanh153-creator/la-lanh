import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { HomePage } from "./HomePage";
import { lensBridge } from "./lensCards/lensBridge";

// US-30 AC-LC-05 and AC-LC-06 on Trang chủ. The real flag is off and the copy is pending; this file
// forces both on only here, to check what the cards change on the page, and off to check nothing does.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./lensCards/flag", () => ({
  get LENS_CARDS_ON() {
    return flag.on;
  },
}));
vi.mock("./lensCards/lensCardsCopy", async (importOriginal) => {
  const original = await importOriginal<typeof import("./lensCards/lensCardsCopy")>();
  const approved = Object.fromEntries(
    Object.entries(original.LENS_CARDS_COPY).map(([key, entry]) => [key, { ...entry, approved: true }]),
  ) as unknown as typeof original.LENS_CARDS_COPY;
  return { ...original, LENS_CARDS_COPY: approved };
});

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem };
});

const noteId = "00000000-0000-4000-8000-000000000001";
const BASE_ACTION = "Chọn một câu cần nói rõ hôm nay.";
const REST_ACTION = "Gạch một việc chưa cần làm hôm nay.";
const PEOPLE_ACTION = "Nhắn một người để hẹn lại lịch.";
const ACTION_LABEL = "Việc có thể thử hôm nay";
const NOTE_LINE = "Bạn chọn góc, Lá không đoán tương lai.";

function reading(revision: string, hook: string, microAction: string, transit: string | null) {
  return {
    revision_id: `00000000-0000-4000-8000-0000000000${revision}`, source: "deterministic" as const, mode: "vibe_fallback" as const,
    purpose: "daily_note" as const, tradition: "western" as const, precision: "unknown" as const,
    sections: {
      hook,
      thesis: "Đây là một lớp đọc nhẹ từ ngày sinh.",
      manifestation: "Ngoài đời có thể trông như một khoảng dừng trước khi trả lời.",
      transit,
      micro_action: microAction,
    },
    // A keepable offer, so a kept action is read at all (``offersKeepableAction``).
    experiment: { action_key: revision.repeat(32).slice(0, 64), action: microAction, observation: "Bạn thấy nhẹ hơn chưa?", permission: "Không hợp thì bỏ qua." },
    evidence: { title: "Căn cứ trong lá số", claims: ["Một dữ kiện đã duyệt"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
    disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.",
    created_at: "2026-09-07T00:00:00Z",
  };
}

const base = reading("10", "Chậm lại một nhịp.", BASE_ACTION, null);
const projectionOf = (active: ReturnType<typeof reading> & { common_line?: string }) => ({
  scope_key: "a".repeat(64), active, available_update: null,
  aura_transition: { profile_readiness: "vibe" as const, transition_id: null, acknowledged: false, unlock_layers: [] },
});
const note: api.DailyNote = {
  id: noteId, note_date: "2026-09-07",
  title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
  context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe",
  persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
  astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
  created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
  reading_projection: projectionOf(base),
};

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>) };
}

const cards = () => screen.getByRole("group", { name: "Hôm nay bạn muốn đọc về gì?" });

describe("US-30 cards on Trang chủ (AC-LC-05, 06)", () => {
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
    vi.mocked(api.getContextualReading).mockImplementation((lens) => Promise.resolve(
      lens === "self_care"
        ? projectionOf(reading("11", "Hôm nay cho phép mình dừng.", REST_ACTION, "Mặt trăng đi chậm."))
        : projectionOf(reading("12", "Một câu nói thẳng hơn.", PEOPLE_ACTION, lens === "relationships" ? "Sao Kim đi qua nhà bạn." : null)),
    ));
  });

  afterEach(() => {
    lensBridge.reset();
    vi.restoreAllMocks();
  });

  it("the Nghỉ card hands out no small task, and another card brings it back (AC-LC-05)", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    expect(screen.getByRole("complementary", { name: ACTION_LABEL })).toHaveTextContent(BASE_ACTION);

    await user.click(within(cards()).getByRole("button", { name: "Nghỉ" }));
    expect(await screen.findByRole("heading", { name: "Hôm nay cho phép mình dừng." })).toBeInTheDocument();
    expect(api.getContextualReading).toHaveBeenCalledExactlyOnceWith("self_care");
    expect(screen.queryByRole("complementary", { name: ACTION_LABEL })).not.toBeInTheDocument();
    expect(screen.queryByText(REST_ACTION)).not.toBeInTheDocument();
    expect(screen.queryByText("Thử một việc nhỏ")).not.toBeInTheDocument();
    expect(within(cards()).getByRole("button", { name: "Nghỉ" })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(cards()).getByRole("button", { name: "Người" }));
    expect(await screen.findByRole("heading", { name: "Một câu nói thẳng hơn." })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: ACTION_LABEL })).toHaveTextContent(PEOPLE_ACTION);
  });

  // US-03 AC33 and AC-QUIET-06: not handing out today's task never hides an action kept earlier,
  // its stop button, or the error of a failed stop. Same class as the quiet day (#1344).
  const keptEarlier: api.DailyExperiment = {
    id: "10000000-0000-4000-8000-000000000001", version: 1, daily_note_id: noteId,
    revision_id: base.revision_id, state: "chosen", background_lens: "auto",
    action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.",
    observation: "Bạn thấy nhẹ hơn chưa?", permission: "Không hợp thì bỏ qua.", outcome: null,
    created_at: "2026-09-07T12:00:00Z", updated_at: "2026-09-07T12:00:00Z",
    expires_at: "2026-10-07T12:00:00Z", reflected_at: null,
  };

  it("on the Nghỉ card an action kept earlier stays on screen and can be stopped (AC-LC-05, US-03 AC33)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(keptEarlier);
    vi.mocked(api.undoDailyExperiment).mockImplementation(() => {
      vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(null);
      return Promise.resolve();
    });
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });

    await user.click(within(cards()).getByRole("button", { name: "Nghỉ" }));
    await screen.findByRole("heading", { name: "Hôm nay cho phép mình dừng." });
    // Today's task is not handed out ...
    expect(screen.queryByText(REST_ACTION)).not.toBeInTheDocument();
    expect(screen.queryByText("Thử một việc nhỏ")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Giữ để thử hôm nay" })).not.toBeInTheDocument();
    // ... but the one kept earlier is still there, with its stop button.
    const card = within(await screen.findByRole("complementary", { name: "Việc nhỏ hôm nay đang ẩn" }));
    expect(await card.findByText("Việc đang giữ")).toBeInTheDocument();
    expect(card.getByText(keptEarlier.action)).toBeInTheDocument();
    await user.click(card.getByRole("button", { name: "Bỏ giữ việc này" }));
    await waitFor(() => expect(api.undoDailyExperiment).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.undoDailyExperiment).mock.calls[0][0]).toEqual({ experiment_id: keptEarlier.id, expected_version: 1 });
  });

  it("on the Nghỉ card a failed stop says so and the kept action stays held (US-03 section 22)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(keptEarlier);
    vi.mocked(api.undoDailyExperiment).mockRejectedValue(new Error("offline"));
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Nghỉ" }));
    await screen.findByRole("heading", { name: "Hôm nay cho phép mình dừng." });

    const card = within(await screen.findByRole("complementary", { name: "Việc nhỏ hôm nay đang ẩn" }));
    expect(await card.findByText("Việc đang giữ")).toBeInTheDocument();
    expect(card.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(card.getByRole("button", { name: "Bỏ giữ việc này" }));
    expect(await card.findByRole("alert")).toHaveTextContent("Chưa đồng bộ được việc nhỏ này");
    expect(card.getByText(keptEarlier.action)).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Bỏ giữ việc này" })).toBeEnabled();
  });

  it("on the Nghỉ card with nothing kept there is no action box at all (AC-LC-05)", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Nghỉ" }));
    await screen.findByRole("heading", { name: "Hôm nay cho phép mình dừng." });
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("with the flag off the page is unchanged: asking for the rest angle still shows its task (AC-LC-02)", async () => {
    flag.on = false;
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    expect(screen.queryByRole("group", { name: "Hôm nay bạn muốn đọc về gì?" })).not.toBeInTheDocument();
    await waitFor(() => expect(lensBridge.getState().ready).toBe(true));
    lensBridge.request("self_care");
    expect(await screen.findByRole("heading", { name: "Hôm nay cho phép mình dừng." })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: ACTION_LABEL })).toHaveTextContent(REST_ACTION);
  });

  it("the reason link stays for a card angle, goes to the plain note page and carries no angle (AC-LC-06, #1367)", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    expect(screen.queryByRole("link", { name: "Vì sao hôm nay?" })).not.toBeInTheDocument();

    // "Người" and "Nghỉ" both come with a transit fact, so the link is drawn; "Việc" has none, so there is none.
    // The angle travels in memory, so the address is the same plain one whichever card was chosen.
    for (const [card, hook, hasReason] of [["Người", "Một câu nói thẳng hơn.", true], ["Nghỉ", "Hôm nay cho phép mình dừng.", true], ["Việc", "Một câu nói thẳng hơn.", false]] as const) {
      await user.click(within(cards()).getByRole("button", { name: card }));
      await screen.findByRole("heading", { name: hook });
      if (hasReason) expect(screen.getByRole("link", { name: "Vì sao hôm nay?" })).toHaveAttribute("href", "/note/today#vi-sao-hom-nay");
      else expect(screen.queryByRole("link", { name: "Vì sao hôm nay?" })).not.toBeInTheDocument();
      expect(document.querySelectorAll('a[href*="context="]')).toHaveLength(0);
    }
  });

  // AC-LC-07, the part a browser test cannot see: what the query cache holds. The angle, and the
  // reading that came with it, stay out of its keys and its data. The second half writes both into
  // the cache on purpose, so the empty result above it is not a blind one.
  it("choosing a card puts neither the angle nor its reading in the query cache (AC-LC-07)", async () => {
    const user = userEvent.setup();
    const { client } = renderHome();
    const held = () => {
      const text = JSON.stringify(client.getQueryCache().getAll().map((query) => [query.queryKey, query.state.data ?? null]));
      return ["relationships", PEOPLE_ACTION].filter((canary) => text.includes(canary));
    };
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Người" }));
    await screen.findByRole("heading", { name: "Một câu nói thẳng hơn." });
    expect(client.getQueryCache().getAll().length).toBeGreaterThan(0);
    expect(held()).toEqual([]);

    client.setQueryData(["leak", "relationships"], PEOPLE_ACTION);
    expect(held()).toEqual(["relationships", PEOPLE_ACTION]);
  });

  it("the sentence 'Lá không đoán tương lai' shows in one place only (AC-LC-06)", async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    expect(screen.getAllByText(NOTE_LINE)).toHaveLength(1);
    await user.click(within(cards()).getByRole("button", { name: "Người" }));
    await screen.findByRole("heading", { name: "Một câu nói thẳng hơn." });
    expect(screen.getAllByText(NOTE_LINE)).toHaveLength(1);
  });

  // #1275: the reading for the tapped angle can be word for word the one already on screen (the
  // default note was already about that angle). The card lights up, so the cards say why.
  const SAME_LINE = "Note hôm nay vốn đã theo góc này, nên lời vẫn vậy.";
  const sameWords = () => projectionOf({ ...base, revision_id: "00000000-0000-4000-8000-000000000013" });

  it("says so when the tapped angle reads word for word like the note already there", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getContextualReading).mockImplementation((lens) => Promise.resolve(
      lens === "work" ? sameWords() : projectionOf(reading("12", "Một câu nói thẳng hơn.", PEOPLE_ACTION, null)),
    ));
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    expect(screen.queryByText(SAME_LINE)).not.toBeInTheDocument();

    await user.click(within(cards()).getByRole("button", { name: "Việc" }));
    expect(await screen.findByText(SAME_LINE)).toHaveAttribute("role", "status");
    expect(within(cards()).getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "true");

    // Another angle with its own words: the sentence goes.
    await user.click(within(cards()).getByRole("button", { name: "Người" }));
    await screen.findByRole("heading", { name: "Một câu nói thẳng hơn." });
    expect(screen.queryByText(SAME_LINE)).not.toBeInTheDocument();
  });

  it("says nothing when the tapped angle changes even one part of the reading", async () => {
    const user = userEvent.setup();
    const changed = "Trong công việc, một khoảng dừng trước khi trả lời.";
    vi.mocked(api.getContextualReading).mockResolvedValue(projectionOf({
      ...base, revision_id: "00000000-0000-4000-8000-000000000014",
      sections: { ...base.sections, manifestation: changed },
    }));
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Việc" }));
    await screen.findByText(changed);
    expect(screen.queryByText(SAME_LINE)).not.toBeInTheDocument();
  });

  it("says nothing when only the 'nhiều bạn cũng vậy' line under the note differs", async () => {
    const user = userEvent.setup();
    const line = "Nhiều bạn cũng gặp chuyện này.";
    vi.mocked(api.getContextualReading).mockResolvedValue(projectionOf({
      ...base, revision_id: "00000000-0000-4000-8000-000000000015", common_line: line,
    }));
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Việc" }));
    await screen.findByText(line);
    expect(screen.queryByText(SAME_LINE)).not.toBeInTheDocument();
  });

  it("says nothing on the Nghỉ card: the same words, but the small task is gone from the screen", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getContextualReading).mockImplementation(() => Promise.resolve(sameWords()));
    renderHome();
    await screen.findByRole("heading", { name: base.sections.hook });
    await user.click(within(cards()).getByRole("button", { name: "Việc" }));
    await screen.findByText(SAME_LINE);
    await user.click(within(cards()).getByRole("button", { name: "Nghỉ" }));
    await waitFor(() => expect(within(cards()).getByRole("button", { name: "Nghỉ" })).toHaveAttribute("aria-pressed", "true"));
    expect(screen.queryByText(BASE_ACTION)).not.toBeInTheDocument();
    expect(screen.queryByText(SAME_LINE)).not.toBeInTheDocument();
  });
});
