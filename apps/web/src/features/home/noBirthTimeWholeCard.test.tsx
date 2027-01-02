// #1117 AC3, full-card comparison: every word on each reading card must come from the API payload or
// from the fixed frame of that precision state. A label that adds a fact, drops an evidence item or
// claims more certainty than the served precision changes the list and fails. Synthetic data only.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiProblem,
  getBirthSupplement,
  getCurrentDailyExperiment,
  getCurrentMood,
  getDailyNote,
  getInsightOverview,
  getMonthStatus,
  getPrivateReading,
  getResonanceStatus,
  listSavedNotes,
  type DailyNote,
  type ReadingContent,
} from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { SKIP_ACTION_LINE } from "../../shared/ui/ReadingContent";
import { InsightsPage } from "../insights/InsightsPage";
import { ReadingDetailPage } from "../insights/ReadingDetailPage";
import { HomePage } from "./HomePage";
import { NoteDetailPage } from "./NoteDetailPage";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    getBirthSupplement: vi.fn(),
    getCurrentDailyExperiment: vi.fn(),
    getCurrentMood: vi.fn(),
    getDailyNote: vi.fn(),
    getInsightOverview: vi.fn(),
    getMonthStatus: vi.fn(),
    getPrivateReading: vi.fn(),
    getResonanceStatus: vi.fn(),
    listSavedNotes: vi.fn(),
  };
});

type Precision = "exact" | "approximate" | "unknown";
// What the API serves per profile (see noBirthTimeCards.test.tsx): an exact or approximate time WITH a
// birthplace reads a chart; an unknown time, or no birthplace, reads the birth date alone.
type State = { name: string; precision: Precision; chart: boolean; transit: string | null; supplement: Record<string, unknown> };

const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
const states: State[] = [
  { name: "exact time and place", precision: "exact", chart: true, transit: "Trời hôm nay chạm điểm thử A.", supplement: { birth_time_mode: "exact", time_precision: "exact", ...place } },
  { name: "approximate time", precision: "approximate", chart: true, transit: null, supplement: { birth_time_mode: "approx_window", time_precision: "approximate", ...place } },
  { name: "unknown time", precision: "unknown", chart: false, transit: null, supplement: { birth_time_mode: "unknown", time_precision: null, place_display_name: null, timezone_id: null } },
  { name: "exact time, no birthplace", precision: "unknown", chart: false, transit: null, supplement: { birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null } },
];

const BASIS = "Note này dựa trên lá số gốc của bạn.";
const APPROX_NOTE = [
  "Bạn biết giờ sinh chính xác?",
  "Thêm vào nhé",
  ", Lá sẽ đọc thêm được cách người khác nhìn thấy bạn lúc mới gặp, và những chuyện bạn hay gặp trong cuộc sống thường xoay quanh điều gì.",
];

function reading(state: State, purpose: ReadingContent["purpose"]): ReadingContent {
  const tag = state.precision;
  return {
    revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
    mode: state.chart ? "full_synthesis" : "vibe_fallback", purpose, tradition: "western", precision: state.precision,
    sections: {
      hook: `Câu mở ${tag}.`, thesis: `Ý chính ${tag}.`, manifestation: `Biểu hiện ${tag}.`,
      transit: purpose === "daily_note" ? state.transit : null, micro_action: `Việc nhỏ ${tag}.`,
    },
    evidence: { title: `Căn cứ ${tag}`, claims: [`Dữ kiện một ${tag}`, `Dữ kiện hai ${tag}`], framework_disclosure: `Khung ${tag}.` },
    disclaimer: `Giới hạn ${tag}.`, created_at: "2026-09-07T00:00:00Z",
  };
}

const projection = (state: State, purpose: ReadingContent["purpose"]) => ({
  scope_key: "a".repeat(64), available_update: null,
  aura_transition: { profile_readiness: "aura_ready" as const, transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor" as const] },
  active: reading(state, purpose),
});

function note(state: State): DailyNote {
  return {
    id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07",
    title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
    context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe",
    persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
    astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
    created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
    reading_projection: projection(state, "daily_note"),
  };
}

const claim = (state: State, id: string) => ({
  id, domain: "relationships", title: `Tựa ${id} ${state.precision}`, summary: `Tóm ${id} ${state.precision}.`, confidence: "high",
  hook: `Mở ${id} ${state.precision}.`, meaning: `Nghĩa ${id} ${state.precision}.`, manifestation: `Đời thường ${id} ${state.precision}.`,
  watch_for: `Để ý ${id} ${state.precision}.`, micro_action: `Thử ${id} ${state.precision}.`,
  evidence: [`Căn cứ 1 ${id} ${state.precision}`, `Căn cứ 2 ${id} ${state.precision}`], factor_refs: [`natal:${id}`],
});

function overview(state: State): Awaited<ReturnType<typeof getInsightOverview>> {
  if (!state.chart) {
    return { status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" };
  }
  return {
    status: "ready", required_fields: [], houses_available: state.precision === "exact", time_precision: state.precision, bodies: [],
    reading: { tradition: "western", config_hash: "abc123456789", observed_at: "2026-09-07T00:00:00Z", disclaimer: "Giới hạn tổng quan.", provenance: { zodiac: "tropical", version: "thu" }, claims: [claim(state, "mot"), claim(state, "hai")] },
    reading_projection: projection(state, "reading_detail"),
  } as unknown as Awaited<ReturnType<typeof getInsightOverview>>;
}

function mount(ui: React.ReactNode, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></QueryClientProvider>);
}
const detail = (claimId: string) => mount(<Routes><Route element={<ReadingDetailPage />} path="/insights/:claimId" /></Routes>, `/insights/${claimId}`);

/** Every piece of text on the card, folded panels included, in reading order. */
function words(element: Element): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    if (text) found.push(text);
  }
  return found;
}
const card = (selector: string) => document.querySelector(selector)!;

/** What the synthesis route shows when the API has no reading to give: the fixed recovery card only. */
const NO_READING = [
  "Bản đọc sâu chưa về kịp.",
  "Dữ liệu hiện tại vẫn được giữ nguyên. Bạn có thể thử lại mà không cần nhập lại thông tin sinh.",
  "Thử lại",
];
const synthesisCards = () => Array.from(document.querySelectorAll("article, li, .cosmic-state")).flatMap(words);

/** The frame a reading served with this precision may wear, around the served words and nothing else. */
function readingCard(state: State, content: ReadingContent): string[] {
  const daily = content.purpose === "daily_note";
  const transit = content.sections.transit;
  return [
    state.chart ? "Aura · Tổng hòa lá số" : "Một lớp từ ngày sinh",
    content.sections.hook,
    content.sections.thesis,
    ...(state.chart ? ["Ngoài đời có thể trông như…", content.sections.manifestation] : []),
    // The released "skip" line under the small action is not a fact about the chart: every daily note
    // carries it, with or without a kept experiment (#1118 AC2, same words the server sends).
    ...(daily ? ["Thử một việc nhỏ", content.sections.micro_action, SKIP_ACTION_LINE, "Hôm nay chỉ muốn đọc"] : []),
    !daily ? "Bản đọc này dựa vào đâu?" : transit ? "Vì sao hôm nay?" : "Note này dựa vào đâu?",
    ...(transit ? [transit] : []),
    // A date-only reading has no chart, so it may not say it rests on one.
    ...(daily && !transit && state.chart ? [BASIS] : []),
    "Chi tiết lá số",
    content.evidence.title,
    ...content.evidence.claims,
    content.evidence.framework_disclosure,
    "Lưu ý.",
    content.disclaimer,
  ];
}

function claimCard(state: State, item: ReturnType<typeof claim>): string[] {
  return [
    item.title, item.hook, item.meaning,
    "Ngoài đời có thể trông như…", item.manifestation,
    "Điều cần để ý", item.watch_for,
    "Thử một việc nhỏ", item.micro_action,
    "Căn cứ trong lá số", ...item.evidence,
    ...(state.precision === "exact" ? ["Vị trí, nhà và góc chiếu được tính từ chart; phần diễn giải là một khung để tự đối chiếu."] : []),
  ];
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  clearCachedDailyNote();
  vi.mocked(getMonthStatus).mockResolvedValue({ available: false, month: "2026-11", presets: [] });
  vi.mocked(listSavedNotes).mockResolvedValue([]);
  vi.mocked(getCurrentMood).mockResolvedValue(null);
  vi.mocked(getCurrentDailyExperiment).mockResolvedValue(null);
  vi.mocked(getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
});

function serve(state: State) {
  vi.mocked(getDailyNote).mockResolvedValue(note(state));
  vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, ...state.supplement } as never);
  vi.mocked(getInsightOverview).mockResolvedValue(overview(state));
  // Without a chart the API answers 409 for this reading (routes/insights.py), never a projection.
  if (state.chart) vi.mocked(getPrivateReading).mockResolvedValue(projection(state, "reading_detail"));
  else vi.mocked(getPrivateReading).mockRejectedValue(new ApiProblem(409, "READING_INPUT_INCOMPLETE", "test"));
}

describe.each(states)("#1117 AC3 whole card: $name", (state) => {
  beforeEach(() => serve(state));

  it("Hôm nay shows the served facts, evidence and precision and nothing more", async () => {
    mount(<NoteDetailPage />);
    await screen.findByRole("heading", { name: `Câu mở ${state.precision}.` });
    expect(words(card("article.reading-content"))).toEqual(readingCard(state, reading(state, "daily_note")));
  });

  it("Home shows only served sentences on the note card", async () => {
    mount(<HomePage />);
    await screen.findByRole("heading", { name: `Câu mở ${state.precision}.` });
    const served = reading(state, "daily_note").sections;
    const shown = words(card('section[aria-label="Note hôm nay"]'));
    expect(shown.filter((text) => text.includes(state.precision))).toEqual([served.hook, served.manifestation, served.micro_action]);
    expect(shown.join(" ")).not.toMatch(/lá số|cung mọc|nhà \d|chính xác/i);
  });

  it("Bản đồ and the deep reading keep the served values", async () => {
    mount(<InsightsPage />);
    if (!state.chart) {
      await screen.findByRole("heading", { name: "Hiểu mình rõ hơn, từ lá số của bạn." });
      expect(screen.queryByRole("link", { name: /Mở Lá đọc sâu/ })).not.toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(/Câu mở|Dữ kiện|Căn cứ 1/);
      return;
    }
    const link = await screen.findByRole("link", { name: /Mở Lá đọc sâu/ });
    const served = reading(state, "reading_detail").sections;
    expect(words(link)).toEqual(["Aura · Tổng hòa lá số", served.hook, served.thesis, "Mở Lá đọc sâu"]);
    const notes = Array.from(document.querySelectorAll(".insight-precision-note")).flatMap(words);
    expect(notes).toEqual(state.precision === "approximate" ? APPROX_NOTE : []);
  });

  it("the synthesis page shows the served reading, or no reading at all without a chart", async () => {
    detail("synthesis");
    if (!state.chart) {
      // No screen links here, but the address can still be opened: no reading card, and a way on.
      await screen.findByRole("heading", { name: "Bản đọc sâu chưa về kịp." });
      expect(synthesisCards()).toEqual(NO_READING);
      expect(screen.getByRole("link", { name: "Quay lại Bản đồ Lá" })).toHaveAttribute("href", "/insights");
      screen.getByRole("button", { name: "Thử lại" }).click();
      await waitFor(() => expect(getPrivateReading).toHaveBeenCalledTimes(2));
      return;
    }
    await screen.findByRole("heading", { name: `Câu mở ${state.precision}.` });
    expect(words(card("article.reading-content"))).toEqual(readingCard(state, reading(state, "reading_detail")));
  });

  it("the overview page shows each claim and its evidence as served", async () => {
    detail("overview");
    if (!state.chart) {
      await screen.findByRole("heading", { name: "Hiểu mình rõ hơn, từ lá số của bạn." });
      expect(document.querySelector("article")).toBeNull();
      expect(document.querySelector("li")).toBeNull();
      return;
    }
    await waitFor(() => expect(document.querySelectorAll("article")).toHaveLength(2));
    const served = [claim(state, "mot"), claim(state, "hai")];
    expect(Array.from(document.querySelectorAll("article")).map(words)).toEqual(served.map((item) => claimCard(state, item)));
    expect(words(card(".overview-claims")).slice(0, state.precision === "exact" ? 1 : APPROX_NOTE.length))
      .toEqual(state.precision === "exact" ? [served[0].title] : APPROX_NOTE);
  });
});

// The comparison above must notice a changed frame; otherwise a green run proves nothing.
describe("#1117 AC3 whole card: negative controls", () => {
  const dateOnly = states[2];
  async function dateOnlyCard() {
    serve(dateOnly);
    mount(<NoteDetailPage />);
    await screen.findByRole("heading", { name: "Câu mở unknown." });
    return card("article.reading-content");
  }

  it("notices a reading card on a synthesis page that should have none", async () => {
    serve(dateOnly);
    vi.mocked(getPrivateReading).mockResolvedValue(projection(dateOnly, "reading_detail"));
    detail("synthesis");
    await screen.findByRole("heading", { name: "Câu mở unknown." });
    expect(synthesisCards()).not.toEqual(NO_READING);
  });

  it("notices a label that upgrades a date-only reading", async () => {
    const element = await dateOnlyCard();
    element.querySelector(".reading-mode")!.lastChild!.textContent = " Aura · Tổng hòa lá số";
    expect(words(element)).not.toEqual(readingCard(dateOnly, reading(dateOnly, "daily_note")));
  });

  it("notices an added or altered fact in the evidence", async () => {
    const element = await dateOnlyCard();
    const item = element.querySelector("li")!;
    item.textContent = `${item.textContent} ở Nhà 7`;
    expect(words(element)).not.toEqual(readingCard(dateOnly, reading(dateOnly, "daily_note")));
  });
});
