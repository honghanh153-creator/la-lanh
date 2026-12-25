import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getBirthSupplement, getInsightOverview, getPrivateReading } from "../../shared/api/client";
import { ReadingDetailPage } from "./ReadingDetailPage";
import { PRECISION_REASONS } from "./precisionReasonCopy";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, getBirthSupplement: vi.fn(), getInsightOverview: vi.fn(), getPrivateReading: vi.fn() };
});

function renderPage(entry = "/insights/moon-sign?tradition=western") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes><Route path="/insights/:claimId" element={<ReadingDetailPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ReadingDetailPage", () => {
  beforeEach(() => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "ready", required_fields: [], houses_available: true, time_precision: "exact", bodies: [],
      reading: {
        tradition: "western", config_hash: "abc123456789", observed_at: "2026-09-06T00:00:00Z",
        disclaimer: "Nội dung tham khảo.",
        provenance: { engine: "swiss_ephemeris", version: "2.10.03", release_commit: "x", ephemeris_set: "se1", profile: "v2", tradition: "western", zodiac: "tropical", ayanamsa: null, config_hash: "abc123456789" },
        claims: [{
          id: "moon-sign", domain: "emotions", title: "Nhịp cảm xúc", summary: "Mặt Trăng ở Bọ Cạp · Nhà 8.", confidence: "high",
          hook: "Bạn không lạnh, bạn chỉ cần đúng tần số.",
          meaning: "Mặt Trăng mô tả cách bạn xử lý cảm xúc. Ở Bọ Cạp, phần này cần chiều sâu và niềm tin.",
          manifestation: "Trong đời thường, bạn có thể im một nhịp trước khi nói thật.",
          watch_for: "Giữ kín quá lâu có thể khiến áp lực nói thay mình.",
          micro_action: "Viết một câu mình cảm thấy và một câu mình cần.",
          evidence: ["Mặt Trăng ở Bọ Cạp", "Mặt Trăng ở Nhà 8"],
          factor_refs: [
            "natal:moon:longitude:213.408725", "natal:moon:sign:scorpio", "natal:moon:house:8",
            "natal:aspect:moon:square:mars:orb:1.240",
          ],
        }],
      },
    });
    vi.mocked(getPrivateReading).mockResolvedValue({
      scope_key: "a".repeat(64),
      available_update: null,
      aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
      active: {
        revision_id: "00000000-0000-4000-8000-000000000010",
        source: "deterministic",
        mode: "full_synthesis",
        purpose: "reading_detail",
        tradition: "western",
        precision: "exact",
        sections: {
          hook: "Bạn không lạnh, bạn chỉ cần đúng tần số.",
          thesis: "Bạn thường xử lý cảm xúc bằng cách tìm một cấu trúc đủ an toàn.",
          manifestation: "Trong đời thường, điều này có thể trông như việc bạn im một nhịp trước khi nói thật.",
          transit: null,
          micro_action: "Viết một câu bạn muốn nói, rồi đọc lại trước khi gửi.",
        },
        evidence: {
          title: "Căn cứ trong lá số",
          claims: ["Mặt Trăng ở Bọ Cạp", "Mặt Trăng ở Nhà 8"],
          framework_disclosure: "Chiêm tinh là một khung diễn giải, không phải bằng chứng khoa học hay phán quyết thực tế về bạn.",
        },
        disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.",
        created_at: "2026-09-07T00:00:00Z",
      },
    });
  });

  it("renders the selected server-owned claim instead of a generic synthesis", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Bạn không lạnh, bạn chỉ cần đúng tần số." })).toBeInTheDocument();
    expect(screen.getByText(/bạn có thể im một nhịp/)).toBeInTheDocument();
    const evidence = screen.getByText("Mặt Trăng ở Nhà 8").closest("details");
    expect(evidence).not.toHaveAttribute("open");
    expect(screen.queryByText("Nhịp trời hôm nay")).not.toBeInTheDocument();

    await user.click(screen.getByText("Căn cứ trong lá số"));
    expect(evidence).toHaveAttribute("open");
    expect(screen.getByText("Mặt Trăng ở Nhà 8")).toBeInTheDocument();
    expect(screen.getByText(/khung để tự đối chiếu/)).toBeInTheDocument();
    expect(screen.getByText("Nội dung tham khảo.")).toBeInTheDocument();
    expect(getPrivateReading).not.toHaveBeenCalled();
  });

  it("does not promise houses and aspects when the birth time is approximate (#143 E4)", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "ready", required_fields: [], houses_available: false, time_precision: "approximate", bodies: [],
      reading: {
        tradition: "western", config_hash: "abc123456789", observed_at: "2026-11-04T00:00:00Z",
        disclaimer: "Nội dung tham khảo.",
        provenance: { engine: "swiss_ephemeris", version: "2.10.03", release_commit: "x", ephemeris_set: "se1", profile: "v2", tradition: "western", zodiac: "tropical", ayanamsa: null, config_hash: "abc123456789" },
        claims: [{
          id: "sun-sign", domain: "core", title: "Lõi sáng", summary: "Mặt Trời ở Ma Kết.", confidence: "high",
          hook: "Một tín hiệu riêng.", meaning: "Một lớp nghĩa.", manifestation: "Một biểu hiện đời thường.",
          watch_for: "Một điểm cần quan sát.", micro_action: "Một việc nhỏ để thử.",
          evidence: ["Mặt Trời ở Ma Kết"], factor_refs: ["natal:sun:sign:capricorn"],
        }],
      },
    });
    renderPage("/insights/sun-sign?tradition=western");

    expect(await screen.findByText("Mặt Trời ở Ma Kết")).toBeInTheDocument();
    expect(screen.queryByText(/nhà và góc chiếu/)).not.toBeInTheDocument();
  });

  it("opens the full overview with every natal claim section", async () => {
    const user = userEvent.setup();
    const western = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
    const moon = western!.reading!.claims[0];
    vi.mocked(getInsightOverview).mockResolvedValue({
      ...western!,
      reading: {
        ...western!.reading!,
        tradition: "jyotish",
        claims: [
          moon,
          {
            id: "sun-sign", domain: "core", title: "Lõi sáng", summary: "Mặt Trời ở Ma Kết.", confidence: "high",
            hook: "Bạn hay nhận việc khó về mình trước.",
            meaning: "Mặt Trời mô tả điều bạn muốn làm cho tốt.",
            manifestation: "Bạn thường lập danh sách trước khi bắt đầu một việc mới.",
            watch_for: "Nhận quá nhiều việc cùng lúc dễ làm bạn mệt.",
            micro_action: "Chọn một việc trong danh sách để nhờ người khác.",
            evidence: ["Mặt Trời ở Ma Kết"], factor_refs: ["natal:sun:sign:capricorn"],
          },
        ],
      },
    } as never);
    renderPage("/insights/overview?tradition=jyotish");

    expect(await screen.findByText(/Mặt Trăng mô tả cách bạn xử lý cảm xúc/)).toBeInTheDocument();
    expect(screen.getByText("Bản đọc tổng quan · Jyotish")).toBeInTheDocument();
    // Every claim renders its own sections, not only the first one.
    expect(screen.getByRole("heading", { level: 2, name: "Bạn không lạnh, bạn chỉ cần đúng tần số." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Bạn hay nhận việc khó về mình trước." })).toBeInTheDocument();
    expect(screen.getByText("Giữ kín quá lâu có thể khiến áp lực nói thay mình.")).toBeInTheDocument();
    expect(screen.getByText("Nhận quá nhiều việc cùng lúc dễ làm bạn mệt.")).toBeInTheDocument();
    expect(screen.getByText("Viết một câu mình cảm thấy và một câu mình cần.")).toBeInTheDocument();
    expect(screen.getByText("Chọn một việc trong danh sách để nhờ người khác.")).toBeInTheDocument();
    expect(screen.getAllByText("Căn cứ trong lá số")).toHaveLength(2);
    for (const summary of screen.getAllByText("Căn cứ trong lá số")) await user.click(summary);
    expect(screen.getByText("Mặt Trăng ở Nhà 8")).toBeVisible();
    expect(screen.getByText("Mặt Trời ở Ma Kết")).toBeVisible();
    expect(vi.mocked(getInsightOverview).mock.lastCall?.[0]).toMatchObject({ tradition: "jyotish" });
  });

  it("leaves out an everyday line an earlier card already showed and names the watch section plainly", async () => {
    const western = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
    const moon = western!.reading!.claims[0];
    vi.mocked(getInsightOverview).mockResolvedValue({
      ...western!,
      reading: {
        ...western!.reading!,
        claims: [
          moon,
          {
            id: "mercury-sign", domain: "mind", title: "Mạch suy nghĩ", summary: "Sao Thủy ở Bọ Cạp.", confidence: "high",
            hook: "Đầu óc bạn làm việc nhanh hơn khi có chiều sâu.", meaning: "Sao Thủy mô tả cách bạn nói điều mình nghĩ.",
            manifestation: "", watch_for: "", micro_action: "Viết ý chính trong một câu.",
            evidence: ["Sao Thủy ở Bọ Cạp"], factor_refs: ["natal:mercury:sign:scorpio"],
          },
        ],
      },
    } as never);
    renderPage("/insights/overview?tradition=western");

    expect(await screen.findByText("Viết ý chính trong một câu.")).toBeInTheDocument();
    expect(screen.getAllByText("Ngoài đời có thể trông như…")).toHaveLength(1);
    expect(screen.getAllByText("Điều cần để ý")).toHaveLength(1);
    expect(screen.queryByText("Chỗ dễ lệch nhịp")).not.toBeInTheDocument();
    expect(screen.queryByText("Sao Thủy ở Bọ Cạp.")).not.toBeInTheDocument();
  });

  it("keeps Lá đọc sâu and links to the overview", async () => {
    renderPage("/insights/synthesis?tradition=western");
    expect(await screen.findByRole("link", { name: "Xem bản đọc tổng quan" })).toHaveAttribute("href", "/insights/overview?tradition=western");
    expect(screen.getByText("Lá đọc sâu · Tây phương")).toBeInTheDocument();
  });

  it("gives the overview a page heading and a retry when the chart fails", async () => {
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
    vi.mocked(getInsightOverview).mockRejectedValue(new Error("offline"));
    renderPage("/insights/overview?tradition=western");

    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Bản đọc tổng quan · Tây phương" })).toBeInTheDocument();
  });

  it("shows the birth-time line and no house note for an approximate time", async () => {
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
    const ready = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
    // #1201: the API only returns a ready overview for an exact or approximate time.
    vi.mocked(getInsightOverview).mockResolvedValue({ ...ready, time_precision: "approximate", houses_available: false } as never);
    renderPage("/insights/overview?tradition=western");

    expect(await screen.findByText(/Bạn biết giờ sinh chính xác/)).toBeInTheDocument();
    expect(screen.queryByText(/nhà và góc chiếu/)).not.toBeInTheDocument();
  });

  // #1117 AC1/AC3: the precision label may change the framing line, never the facts, the evidence or the claim text.
  // #1201: only these two profiles reach a ready overview (exact or approximate time, with a birthplace:
  // birth/service.py `chart_for_config`). An unknown time or a missing birthplace gets `locked`; see below.
  it.each([
    ["exact", true],
    ["approximate", false],
  ])("keeps claim text and evidence identical for %s time precision (#1117 AC3)", async (precision, houses) => {
    const base = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
    const claim = { ...base!.reading!.claims[0], evidence: ["Mặt Trăng ở Bọ Cạp"], factor_refs: ["natal:moon:sign:scorpio"] };
    vi.mocked(getInsightOverview).mockResolvedValue({
      ...base!, time_precision: precision, houses_available: houses, reading: { ...base!.reading!, claims: [claim] },
    });
    renderPage("/insights/overview?tradition=western");

    expect(await screen.findByText(claim.meaning)).toBeInTheDocument();
    for (const text of [claim.manifestation, claim.watch_for, claim.micro_action]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText("Mặt Trăng ở Bọ Cạp")).toBeInTheDocument();
    expect(screen.getByText("Nội dung tham khảo.")).toBeInTheDocument();

    const page = document.body.textContent ?? "";
    // No house or rising-sign claim unless the time is exact and the chart has houses.
    expect(/nhà và góc chiếu/.test(page)).toBe(precision === "exact" && houses);
    // The precision framing adds no prediction or false certainty.
    expect(page).not.toMatch(/chắc chắn|nhất định|sẽ xảy ra|phải nhập/i);
    // Adding the birth time is an optional link, never a gate: the reading stays readable.
    const addTime = screen.queryByRole("link", { name: "Thêm vào nhé" });
    if (precision === "exact") expect(addTime).not.toBeInTheDocument();
    else expect(addTime).toHaveAttribute("href", "/birth-time");
    expect(screen.queryByRole("button", { name: /bắt buộc|tiếp tục/i })).not.toBeInTheDocument();
  });

  // #1117 AC3 negative control: a non-exact time must never show house/aspect claims, even if the API says houses are available.
  it.each([
    ["approximate", "/insights/overview?tradition=western"],
    ["approximate", "/insights/moon-sign?tradition=western"],
  ])("never shows house and aspect lines for %s time even when houses_available is true (%s, #1117 AC3)", async (precision, path) => {
    const base = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
    vi.mocked(getInsightOverview).mockResolvedValue({ ...base!, time_precision: precision, houses_available: true });
    renderPage(path);

    expect(await screen.findByText(base!.reading!.claims[0].meaning)).toBeInTheDocument();
    expect(screen.queryByText(/nhà và góc chiếu/)).not.toBeInTheDocument();
  });

  // #1117 AC1: the reason sentences (calculation vs. reading) show only once the registry approves them.
  describe("precision reason sentences on the ready overview (#1117 AC1)", () => {
    const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
    const noPlace = { place_display_name: null, timezone_id: null };
    // Only a ready overview is a real chart reading. An approximate time with a saved place is one: it rests on
    // the facts that hold across the whole window, not on the birth date alone, so it must never get the
    // date-only sentences. An exact time needs no reason. The date-only sentences belong to the locked screen
    // (block below). Exact time without a place is `locked` (#1201), so its ready case is only a defensive control.
    const cases = [
      { name: "exact time with a place", precision: "exact", supplement: place, expected: null },
      { name: "approximate time with a place", precision: "approximate", supplement: place, expected: "approxTime" },
      { name: "approximate time, place lookup fails", precision: "approximate", supplement: null, expected: "approxTime" },
      { name: "exact time, no place saved (defensive)", precision: "exact", supplement: noPlace, expected: null },
    ] as const;

    const open = async (precision: string, supplement: object | null) => {
      const base = await vi.mocked(getInsightOverview).getMockImplementation()?.({ tradition: "western" } as never);
      vi.mocked(getInsightOverview).mockResolvedValue({ ...base!, time_precision: precision, houses_available: precision === "exact" });
      if (supplement) vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, ...supplement } as never);
      else vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
      renderPage("/insights/overview?tradition=western");
      expect(await screen.findByText(base!.reading!.claims[0].meaning)).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 20));
    };
    const seen = (key: keyof typeof PRECISION_REASONS) => screen.queryByText(PRECISION_REASONS[key].text) !== null;

    afterEach(() => {
      for (const reason of Object.values(PRECISION_REASONS)) reason.approved = false;
    });

    it.each(cases)("shows no reason sentence while they are pending ($name)", async ({ precision, supplement }) => {
      await open(precision, supplement);
      for (const key of Object.keys(PRECISION_REASONS) as (keyof typeof PRECISION_REASONS)[]) expect(seen(key)).toBe(false);
      // The current approved wording stays.
      expect(screen.queryByText(/Bạn biết giờ sinh chính xác/) !== null).toBe(precision !== "exact");
      expect(document.querySelectorAll(".insight-precision-note").length).toBe(precision !== "exact" ? 1 : 0);
    });

    it.each(cases)("shows only the matching sentence once approved ($name)", async ({ precision, supplement, expected }) => {
      for (const reason of Object.values(PRECISION_REASONS)) reason.approved = true;
      await open(precision, supplement);
      expect(seen("approxTime")).toBe(expected === "approxTime");
      // The date-only sentences are never true for a ready reading.
      expect(seen("notExact")).toBe(false);
      expect(seen("noPlace")).toBe(false);
      const page = document.body.textContent ?? "";
      expect(page).not.toMatch(/chỉ đọc từ ngày sinh|chắc chắn|nhất định|sẽ xảy ra|phải nhập/i);
      expect(screen.queryByRole("button", { name: /bắt buộc|tiếp tục/i })).not.toBeInTheDocument();
    });
  });

  // #1201: what the API really returns for a profile without a stored exact-or-approximate time AND a birthplace
  // (birth/service.py `chart_for_config` returns no chart; routes/insights.py answers `locked` with both fields).
  // These readers never reach a ready overview. #1117 AC1: the reason sentence shows on the locked screen instead,
  // once the registry approves it; while pending the screen is unchanged.
  describe("locked overview for an unknown time or a missing birthplace (#1201, #1117 AC1)", () => {
    const locked = { status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" } as never;
    const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
    const noPlace = { place_display_name: null, timezone_id: null };
    const profiles = [
      { name: "unknown time", supplement: { birth_time_mode: "unknown", time_precision: null, approx_window: null, ...noPlace }, cta: "Thêm giờ & nơi sinh", reason: "notExact" },
      { name: "unknown time, place saved", supplement: { birth_time_mode: "unknown", time_precision: null, approx_window: null, ...place }, cta: "Thêm giờ sinh", reason: "notExact" },
      { name: "exact time, no birthplace", supplement: { birth_time_mode: "exact", time_precision: "exact", approx_window: null, ...noPlace }, cta: "Thêm nơi sinh", reason: "noPlace" },
      { name: "approximate time, no birthplace", supplement: { birth_time_mode: "approx_window", time_precision: "approximate", approx_window: "morning", ...noPlace }, cta: "Làm rõ giờ sinh", reason: "notExact" },
    ] as const;
    const openLocked = async (supplement: object, cta: string) => {
      vi.mocked(getInsightOverview).mockResolvedValue(locked);
      vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, ...supplement } as never);
      renderPage("/insights/overview?tradition=western");
      expect(await screen.findByRole("heading", { name: "Hiểu mình rõ hơn, từ lá số của bạn." })).toBeInTheDocument();
      expect(await screen.findByRole("link", { name: cta })).toHaveAttribute("href", "/birth-time");
    };
    const expectOptional = () => {
      // No claim or precision framing: there is no reading. Nothing implies a time must be entered.
      expect(screen.queryByText("Nội dung tham khảo.")).not.toBeInTheDocument();
      expect(screen.queryByText(/Bạn biết giờ sinh chính xác/)).not.toBeInTheDocument();
      expect(document.body.textContent ?? "").not.toMatch(/chắc chắn|nhất định|sẽ xảy ra|phải nhập|bắt buộc|bạn phải/i);
      expect(screen.queryByRole("button", { name: /bắt buộc|tiếp tục/i })).not.toBeInTheDocument();
    };

    afterEach(() => {
      for (const reason of Object.values(PRECISION_REASONS)) reason.approved = false;
    });

    it.each(profiles)("shows the recovery and no reason sentence while pending for $name", async ({ supplement, cta }) => {
      await openLocked(supplement, cta);
      expect(screen.queryByText(PRECISION_REASONS.notExact.text)).not.toBeInTheDocument();
      expect(screen.queryByText(PRECISION_REASONS.noPlace.text)).not.toBeInTheDocument();
      expect(document.querySelector(".insight-precision-note")).toBeNull();
      expectOptional();
    });

    it.each(profiles)("shows exactly one matching reason once approved for $name", async ({ supplement, cta, reason }) => {
      for (const item of Object.values(PRECISION_REASONS)) item.approved = true;
      await openLocked(supplement, cta);
      const other = reason === "noPlace" ? "notExact" : "noPlace";
      expect(screen.getByText(PRECISION_REASONS[reason].text)).toBeInTheDocument();
      expect(screen.queryByText(PRECISION_REASONS[other].text)).not.toBeInTheDocument();
      expect(document.querySelectorAll(".insight-precision-note")).toHaveLength(1);
      // The way forward stays an optional link.
      expect(screen.getByRole("link", { name: cta })).toHaveAttribute("href", "/birth-time");
      expectOptional();
    });

    it("says nothing when the saved birth details cannot be read, even once approved", async () => {
      for (const item of Object.values(PRECISION_REASONS)) item.approved = true;
      vi.mocked(getInsightOverview).mockResolvedValue(locked);
      vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
      renderPage("/insights/overview?tradition=western");
      expect(await screen.findByRole("button", { name: "Thử tải lại bản đọc" })).toBeInTheDocument();
      expect(document.querySelector(".insight-precision-note")).toBeNull();
    });

    it("says nothing for a reader who has both an exact time and a place", async () => {
      for (const item of Object.values(PRECISION_REASONS)) item.approved = true;
      vi.mocked(getInsightOverview).mockResolvedValue(locked);
      vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, birth_time_mode: "exact", time_precision: "exact", approx_window: null, ...place } as never);
      renderPage("/insights/overview?tradition=western");
      expect(await screen.findByText("Đang kiểm tra thông tin bản đọc.")).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(document.querySelector(".insight-precision-note")).toBeNull();
    });
  });

  it("keeps the retry on a single claim page when the chart fails", async () => {
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
    vi.mocked(getInsightOverview).mockRejectedValue(new Error("offline"));
    renderPage("/insights/moon-sign?tradition=western");

    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.queryByText("Lớp này chưa có trong chart.")).not.toBeInTheDocument();
  });

  it("shows the locked recovery on a single claim page", async () => {
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
    vi.mocked(getInsightOverview).mockResolvedValue({ status: "locked", required_fields: ["birth_time"], houses_available: false, time_precision: "unknown", bodies: [], reading: null } as never);
    renderPage("/insights/moon-sign?tradition=western");

    expect(await screen.findByRole("button", { name: "Thử tải lại bản đọc" })).toBeInTheDocument();
    expect(screen.queryByText("Lớp này chưa có trong chart.")).not.toBeInTheDocument();
  });
});
