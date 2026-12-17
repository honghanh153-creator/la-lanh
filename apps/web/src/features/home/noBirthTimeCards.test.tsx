// #1117 AC3, whole-card review: the cards a reader without an exact birth time sees (Home, Hôm nay,
// the insights card) keep the same reading, never claim false certainty, never show house or aspect
// wording, and treat adding a birth time as optional. Synthetic profiles only.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getBirthSupplement,
  getCurrentDailyExperiment,
  getCurrentMood,
  getDailyNote,
  getInsightOverview,
  getMonthStatus,
  getResonanceStatus,
  listSavedNotes,
  type DailyNote,
  type ReadingContent,
} from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { InsightsPage } from "../insights/InsightsPage";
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
    getResonanceStatus: vi.fn(),
    listSavedNotes: vi.fn(),
  };
});

type Precision = "exact" | "approximate" | "unknown";
// #1201: `precision` is the precision of the Home / Hôm nay reading the API really serves; `overview` is what
// /v1/insights/overview returns. Without a stored time AND a birthplace there is no chart
// (birth/service.py `chart_for_config` returns none; routes/insights.py answers `locked`), and the daily
// reading comes from the date-only snapshot (mode `vibe_fallback`, precision `unknown`:
// readings/application.py `_public_mode_and_precision`). So an exact time without a birthplace reads as unknown.
type Profile = { name: string; precision: Precision; overview: "ready" | "locked"; supplement: Record<string, unknown>; cta: string };

const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
const profiles: Profile[] = [
  { name: "exact time and place", precision: "exact", overview: "ready", supplement: { birth_time_mode: "exact", time_precision: "exact", ...place }, cta: "" },
  { name: "approximate time", precision: "approximate", overview: "ready", supplement: { birth_time_mode: "approx_window", time_precision: "approximate", ...place }, cta: "Làm rõ giờ sinh" },
  { name: "unknown time", precision: "unknown", overview: "locked", supplement: { birth_time_mode: "unknown", time_precision: null, place_display_name: null, timezone_id: null }, cta: "Thêm giờ & nơi sinh" },
  { name: "exact time, no birthplace", precision: "unknown", overview: "locked", supplement: { birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null }, cta: "Thêm nơi sinh" },
];

const falseCertainty = /chắc chắn|nhất định|sẽ xảy ra|phải nhập|bắt buộc|bạn phải/i;
const houseOrAspect = /cung mọc|góc chiếu|nhà số|nhà \d|ascendant/i;

function reading(precision: Precision, purpose: ReadingContent["purpose"]): ReadingContent {
  return {
    revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
    mode: precision === "unknown" ? "vibe_fallback" : "full_synthesis", purpose, tradition: "western", precision,
    sections: {
      hook: "Một câu mở của bản đọc.", thesis: "Một ý chính của bản đọc.",
      manifestation: "Ngoài đời có thể trông như một nhịp dừng.", transit: null, micro_action: "Chọn một việc nhỏ.",
    },
    evidence: { title: "Căn cứ trong lá số", claims: ["Sao Kim ở Song Tử"], framework_disclosure: "Khung diễn giải." },
    disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-07T00:00:00Z",
  };
}

function noteFor(precision: Precision): DailyNote {
  return {
    id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07",
    title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
    context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe",
    persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
    astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
    created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
    reading_projection: {
      scope_key: "a".repeat(64), available_update: null,
      aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
      active: reading(precision, "daily_note"),
    },
  };
}

function mount(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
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

describe("#1117 Home card without an exact birth time", () => {
  it.each(profiles)("keeps the same reading and honest wording for $name", async ({ precision, supplement, cta }) => {
    vi.mocked(getDailyNote).mockResolvedValue(noteFor(precision));
    vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, ...supplement } as never);
    mount(<HomePage />);

    expect(await screen.findByRole("heading", { name: "Một câu mở của bản đọc." })).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main).not.toHaveTextContent(falseCertainty);
    expect(main).not.toHaveTextContent(houseOrAspect);

    if (!cta) {
      expect(screen.queryByRole("link", { name: /Thêm|Làm rõ giờ sinh/ })).not.toBeInTheDocument();
      return;
    }
    const notice = await screen.findByRole("complementary", { name: "Còn lá ẩn chờ bạn mở" });
    const link = within(notice).getByRole("link", { name: new RegExp(cta) });
    expect(link).toHaveAttribute("href", "/birth-time");
    expect(notice).not.toHaveTextContent(falseCertainty);
    if (cta === "Thêm nơi sinh") expect(within(notice).queryByRole("link", { name: /giờ sinh/ })).not.toBeInTheDocument();

    // Optional: the reader can put it off and the reading stays.
    await userEvent.click(within(notice).getByRole("button", { name: "Để 3 ngày sau" }));
    expect(screen.queryByRole("complementary", { name: "Còn lá ẩn chờ bạn mở" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Một câu mở của bản đọc." })).toBeInTheDocument();
  });
});

describe("#1117 Hôm nay card without an exact birth time", () => {
  it.each(profiles)("shows the same note content for $name", async ({ precision }) => {
    vi.mocked(getDailyNote).mockResolvedValue(noteFor(precision));
    mount(<NoteDetailPage />);

    expect(await screen.findByRole("heading", { name: "Một câu mở của bản đọc." })).toBeInTheDocument();
    expect(screen.getByText("Một ý chính của bản đọc.")).toBeInTheDocument();
    expect(screen.getByText("Căn cứ trong lá số").closest("details")).not.toHaveAttribute("open");
    const main = screen.getByRole("main");
    expect(main).not.toHaveTextContent(falseCertainty);
    expect(main).not.toHaveTextContent(houseOrAspect);
    expect(screen.queryByRole("link", { name: /Thêm giờ|Thêm.*sinh/ })).not.toBeInTheDocument();
  });
});

describe("#1117 insights card without an exact birth time", () => {
  function overview(precision: Precision) {
    return {
      status: "ready", required_fields: [], houses_available: precision === "exact", time_precision: precision, bodies: [], reading: null,
      reading_projection: {
        scope_key: "a".repeat(64), available_update: null,
        aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
        active: reading(precision, "reading_detail"),
      },
    } as Awaited<ReturnType<typeof getInsightOverview>>;
  }

  // Production shape of a profile without a chart (#1201): both fields named, no reading, no projection.
  const lockedOverview = { status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" } as Awaited<ReturnType<typeof getInsightOverview>>;

  it.each(profiles.filter((p) => p.overview === "locked"))("shows the locked recovery, not a reading, for $name, with the birth data only as a link", async ({ supplement, cta }) => {
    vi.mocked(getInsightOverview).mockResolvedValue(lockedOverview);
    vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, ...supplement } as never);
    mount(<InsightsPage />);

    expect(await screen.findByRole("heading", { name: "Hiểu mình rõ hơn, từ lá số của bạn." })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Một câu mở của bản đọc." })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Mở Lá đọc sâu/ })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: cta })).toHaveAttribute("href", "/birth-time");
    // The locked card itself (the fixed tradition-switch label "nhà · góc chiếu" describes a method, as below).
    const locked = screen.getByRole("heading", { name: "Hiểu mình rõ hơn, từ lá số của bạn." }).closest("section")!;
    expect(locked).not.toHaveTextContent(falseCertainty);
    expect(locked).not.toHaveTextContent(houseOrAspect);
    expect(screen.getByRole("main")).not.toHaveTextContent(falseCertainty);
    expect(screen.queryByRole("button", { name: /Thêm giờ|Nhập giờ/ })).not.toBeInTheDocument();
  });

  it.each(profiles.filter((p) => p.overview === "ready"))("keeps the same synthesis for $name and offers the birth time only as a link", async ({ precision, supplement }) => {
    vi.mocked(getInsightOverview).mockResolvedValue(overview(precision));
    vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 3, ...supplement } as never);
    mount(<InsightsPage />);

    expect(await screen.findByRole("heading", { name: "Một câu mở của bản đọc." })).toBeInTheDocument();
    expect(screen.getByText("Một ý chính của bản đọc.")).toBeInTheDocument();
    // The tradition switch carries a fixed method label shown to everyone; it describes the method,
    // not this reader's chart, so the reading card itself is what is checked for house wording.
    const card = screen.getByRole("link", { name: /Mở Lá đọc sâu/ });
    expect(card).not.toHaveTextContent(falseCertainty);
    expect(card).not.toHaveTextContent(houseOrAspect);
    expect(screen.getByRole("main")).not.toHaveTextContent(falseCertainty);

    const note = screen.queryByText(/Bạn biết giờ sinh chính xác\?/);
    if (precision === "approximate") {
      expect(note).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Thêm vào nhé" })).toHaveAttribute("href", "/birth-time");
    } else {
      expect(note).not.toBeInTheDocument();
    }
    if (note) expect(note).not.toHaveTextContent(houseOrAspect);
    expect(screen.queryByRole("button", { name: /Thêm giờ|Nhập giờ/ })).not.toBeInTheDocument();
  });
});
