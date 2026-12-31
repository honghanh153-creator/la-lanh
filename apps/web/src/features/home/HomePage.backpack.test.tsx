import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { copy } from "../ganh-hom-nay/copy";
import { HomePage } from "./HomePage";

// US-29 (#1276) through the real Trang chủ. The real switch is off (ganh-hom-nay/flag.test.ts and
// HomePage.backpackOff.test.tsx); this file turns it on only here. Synthetic data only.
vi.mock("../ganh-hom-nay/flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: false }));
const compact = vi.hoisted(() => ({ on: false }));
vi.mock("./compact/flag", () => ({ HOME_COMPACT_ON: false, homeCompactOn: () => compact.on }));

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem, isGuestSessionUnavailable: actual.isGuestSessionUnavailable };
});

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
  id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07",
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

const title = copy("web.backpack.ui.card.title");

function renderHome() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/home"]}>
        <Routes>
          <Route path="/home" element={<><HomePage /><Link to="/elsewhere">đi chỗ khác</Link></>} />
          <Route path="/elsewhere" element={<Link to="/home">về nhà</Link>} />
          <Route path="/ganh-hom-nay" element={<p>màn ba lô</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const noteShown = () => screen.findByRole("heading", { name: reading.sections.hook });

function mockHome() {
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
}

describe("thẻ ba lô trên Trang chủ (switch on)", () => {
  beforeEach(mockHome);
  afterEach(() => vi.restoreAllMocks());

  it.each([["Trang chủ", false], ["Trang chủ gọn", true]])("%s: exactly one card, one tap opens the backpack (AC-B02, AC-B03)", async (_name, isCompact) => {
    compact.on = isCompact;
    const user = userEvent.setup();
    const { container } = renderHome();
    await noteShown();

    const cards = screen.getAllByRole("region", { name: title });
    expect(cards).toHaveLength(1);
    expect(container.querySelectorAll("[data-home-block='pack']")).toHaveLength(1);
    expect(within(cards[0]).getAllByRole("link")).toHaveLength(1);
    expect(within(cards[0]).getAllByRole("button")).toHaveLength(1);

    await user.click(within(cards[0]).getByRole("link", { name: copy("web.backpack.ui.card.open") }));
    expect(screen.getByText("màn ba lô")).toBeInTheDocument();
  });

  // AC-B02: the backpack runs on the device, so its entry never waits for a Note.
  const loading = () => screen.findByLabelText("Đang mở tín hiệu hôm nay");
  const heading = (name: string) => () => screen.findByRole("heading", { name });
  const states: [string, () => void, () => Promise<HTMLElement>][] = [
    ["đang tải note", () => vi.mocked(api.getDailyNote).mockReturnValue(new Promise(() => {})), loading],
    ["chưa gọi được vì mất mạng", () => onlineManager.setOnline(false), heading("Chưa có Lá để nhắc bạn.")],
    ["note lỗi", () => vi.mocked(api.getDailyNote).mockRejectedValue(new Error("network")), heading("Note chưa về kịp.")],
    ["hết phiên", () => vi.mocked(api.getDailyNote).mockRejectedValue(new api.ApiProblem(401, "GUEST_EXPIRED", "expired")), heading("Phiên riêng đã khép lại.")],
  ];

  describe.each([["Trang chủ", false], ["Trang chủ gọn", true]])("%s without a Note", (_name, isCompact) => {
    afterEach(() => onlineManager.setOnline(true));

    it.each(states)("%s: exactly one card, one tap opens the backpack (AC-B02, AC-B03)", async (_state, arrange, shown) => {
      compact.on = isCompact;
      arrange();
      const user = userEvent.setup();
      const { container } = renderHome();
      await shown();

      const cards = screen.getAllByRole("region", { name: title });
      expect(cards).toHaveLength(1);
      expect(container.querySelectorAll("[data-home-block='pack']")).toHaveLength(1);
      await user.click(within(cards[0]).getByRole("link", { name: copy("web.backpack.ui.card.open") }));
      expect(screen.getByText("màn ba lô")).toBeInTheDocument();
    });

    it("lỗi, [Thử lại], note về: always exactly one card (AC-B02)", async () => {
      compact.on = isCompact;
      let arrive: (value: api.DailyNote) => void = () => {};
      vi.mocked(api.getDailyNote)
        .mockRejectedValueOnce(new Error("network"))
        .mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
      const user = userEvent.setup();
      renderHome();
      await user.click(await screen.findByRole("button", { name: "Thử lại" }));
      await loading();
      expect(screen.getAllByRole("region", { name: title })).toHaveLength(1);
      arrive(note);
      await noteShown();
      expect(screen.getAllByRole("region", { name: title })).toHaveLength(1);
    });
  });

  // One test below folds the card: folding lasts for the rest of this app open, here the rest of this file.
  it("[Để sau] stays folded after leaving Trang chủ and coming back, and keeps nothing (AC-B05)", async () => {
    compact.on = false;
    const user = userEvent.setup();
    const { container } = renderHome();
    await noteShown();
    const stored = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]);
    const before = stored();

    await user.click(screen.getByRole("button", { name: copy("web.backpack.ui.card.later") }));
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    expect(container.querySelector("[data-home-block='pack']")?.childElementCount).toBe(0);
    expect(stored()).toBe(before);

    await user.click(screen.getByRole("link", { name: "đi chỗ khác" }));
    await user.click(screen.getByRole("link", { name: "về nhà" }));
    await noteShown();
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
  });

  // Runs after the test above, so the card is already folded for this app open.
  it("stays folded when Trang chủ has no Note (AC-B05)", async () => {
    compact.on = false;
    vi.mocked(api.getDailyNote).mockRejectedValue(new Error("network"));
    renderHome();
    await screen.findByRole("heading", { name: "Note chưa về kịp." });
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
  });
});
