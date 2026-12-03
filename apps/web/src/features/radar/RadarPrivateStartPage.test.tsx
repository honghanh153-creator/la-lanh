import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiProblem,
  claimOwner,
  createPrivateRadarCheck,
  getBirthSupplement,
  getRadarConsentOptions,
  getSession,
  listRadarInvites,
  OWNER_SESSION_EPOCH_KEY,
  searchBirthPlaces,
  SESSION_EPOCH_KEY,
} from "../../shared/api/client";
import { RadarPrivateStartPage } from "./RadarPrivateStartPage";

vi.mock("../../shared/api/client", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    claimOwner: vi.fn(),
    getSession: vi.fn(),
    createPrivateRadarCheck: vi.fn(),
    deleteRadarResult: vi.fn(),
    getBirthSupplement: vi.fn(),
    getRadarConsentOptions: vi.fn(),
    listRadarInvites: vi.fn(),
    searchBirthPlaces: vi.fn(),
  };
});

function supplement(profileLevel: 1 | 2 | 3) {
  const full = profileLevel === 3;
  return {
    profile_id: "00000000-0000-4000-8000-0000000000aa",
    profile_level: profileLevel,
    time_precision: full ? "exact" : "unknown",
    birth_time_mode: full ? "exact" : "unknown",
    approx_window: null,
    place_display_name: full ? "Thành phố mẫu" : null,
    timezone_id: full ? "Asia/Ho_Chi_Minh" : null,
  } as Awaited<ReturnType<typeof getBirthSupplement>>;
}

const SWITCHED_OFF = { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1" };
// Test stand-ins only: the real sentences are owner-only and served by the server once approved.
const APPROVED = {
  invite_first: true,
  sentences: {
    "owner-invite-heading": "Câu mời A.", "owner-invite-body": "Câu mời B.", "owner-attest-label": "Câu tick.",
    "owner-attest-help": "Câu dưới tick.", "owner-date-only-storage": "Câu lưu trữ.",
  },
  authorized_input_version: "radar-authorized-input-v2",
  date_consent_version: "radar-pair-date-v1",
};

function renderPage(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("RadarPrivateStartPage", () => {
  const scrollIntoView = vi.fn();
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");

  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "session-a");
    sessionStorage.setItem(OWNER_SESSION_EPOCH_KEY, "session-a");
    sessionStorage.setItem("la-lanh-owner-session-until-v1", "2100-01-01T00:00:00Z");
    vi.mocked(getSession).mockResolvedValue({
      csrf_token: "csrf",
      expires_at: "2026-10-01T00:00:00Z",
      onboarding_status: "complete",
      resumed: true,
      session_epoch: "session-a",
      state: "active",
    });
    vi.mocked(claimOwner).mockResolvedValue({
      expires_at: "2026-10-01T00:00:00Z",
      principal_id: "00000000-0000-4000-8000-000000000001",
      resumed: true,
    });
    vi.mocked(listRadarInvites).mockResolvedValue([]);
    vi.mocked(searchBirthPlaces).mockResolvedValue([]);
    vi.mocked(getBirthSupplement).mockResolvedValue(supplement(3));
    vi.mocked(getRadarConsentOptions).mockResolvedValue(SWITCHED_OFF);
    scrollIntoView.mockReset();
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    if (originalScrollIntoView) {
      Object.defineProperty(Element.prototype, "scrollIntoView", originalScrollIntoView);
    } else {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    }
  });

  it("makes direct private input the primary flow and keeps invitation secondary", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Check kín một người bạn đã biết." })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Check kín ngay/ })).toBeDisabled();
    expect(screen.getByText(/Ngày, giờ và nơi sinh không được lưu/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mời họ tự nhập" })).toHaveAttribute("href", "/radar/invite");
    expect(screen.getByRole("navigation", { name: "Tiến độ Radar" })).toBeInTheDocument();
    expect(screen.getByText("Thông tin").closest('[aria-current="step"]')).toBeInTheDocument();
    expect(document.querySelector("#radar-history")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Không rõ giờ" })).toBeInTheDocument();
  });

  it("submits a privacy-limited Radar check when the other birth time is unknown", async () => {
    const user = userEvent.setup();
    vi.mocked(searchBirthPlaces).mockResolvedValue([{
      place_id: "vn-hanoi",
      display_name: "Hà Nội",
      timezone_id: "Asia/Ho_Chi_Minh",
      country_code: "VN",
      confidence: "current-province-centroid",
    }]);
    vi.mocked(createPrivateRadarCheck).mockResolvedValue({
      version: "radar-result-v2",
      headline: "Một kết nối",
      summary: "Một bản đọc giới hạn.",
      dimensions: [],
      strongest_contacts: [],
      disclaimer: "Không dùng lớp phụ thuộc giờ.",
      request_id: "00000000-0000-4000-8000-000000000099",
      mode: "private_check",
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    await user.type(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/), "An");
    await user.type(screen.getByLabelText("Ngày sinh — ngày"), "15");
    await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
    await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
    await user.click(screen.getByRole("button", { name: "Không rõ giờ" }));
    await user.type(screen.getByLabelText("Thành phố / tỉnh nơi sinh"), "Hà");
    await user.click(await screen.findByRole("button", { name: /Hà Nội/ }));
    await user.click(screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh"));
    await user.click(screen.getByRole("button", { name: /Check kín ngay/ }));

    await waitFor(() => expect(createPrivateRadarCheck).toHaveBeenCalledWith(expect.objectContaining({
      birth_time_mode: "unknown",
      birth_time_local: null,
    }), expect.any(String), undefined));
  });

  it("moves returning users to their Radar history from the result CTA", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/radar/start#radar-history"]}><RadarPrivateStartPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });

  it("requires both hour and minute for an exact-time check", async () => {
    const user = userEvent.setup();
    vi.mocked(searchBirthPlaces).mockResolvedValue([{
      place_id: "vn-hanoi", display_name: "Hà Nội", timezone_id: "Asia/Ho_Chi_Minh",
      country_code: "VN", confidence: "current-province-centroid",
    }]);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
    </QueryClientProvider>);
    await user.type(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/), "QA");
    await user.type(screen.getByLabelText("Ngày sinh — ngày"), "15");
    await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
    await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
    await user.type(screen.getByLabelText("Thành phố / tỉnh nơi sinh"), "Hà");
    await user.click(await screen.findByRole("button", { name: /Hà Nội/ }));
    await user.click(screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh"));
    await user.selectOptions(screen.getByLabelText("Giờ (0–23)"), "07");
    expect(screen.getByRole("button", { name: /Check kín ngay/ })).toBeDisabled();
    await user.selectOptions(screen.getByLabelText("Phút (0–59)"), "30");
    expect(screen.getByRole("button", { name: /Check kín ngay/ })).toBeEnabled();
  });

  it("opens all 34 current birthplace units without calling an external geocoder", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Xem đủ 34 tỉnh/thành" }));

    await waitFor(() => expect(searchBirthPlaces).toHaveBeenCalledWith("", expect.any(AbortSignal)));
    expect(screen.getByRole("button", { name: "Thu gọn danh mục" })).toBeVisible();
  });

  it("never renders cached Radar history while binding a different guest session", () => {
    sessionStorage.setItem(SESSION_EPOCH_KEY, "new-session");
    sessionStorage.setItem(OWNER_SESSION_EPOCH_KEY, "old-session");
    vi.mocked(claimOwner).mockImplementation(() => new Promise(() => undefined));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["radar-invites"], [{
      id: "old-private-result",
      recipient_label: "Old private result",
      context: "crush",
      mode: "private_check",
      status: "completed",
    }]);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter><RadarPrivateStartPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.queryByText("Old private result")).not.toBeInTheDocument();
    expect(screen.getByText("Đang nối Radar với phiên chart hiện tại…")).toBeInTheDocument();
  });
  it("shows the add-birth-time gate instead of the form to a date-only user", async () => {
    const user = userEvent.setup();
    vi.mocked(getBirthSupplement).mockResolvedValue(supplement(1));
    renderPage();

    const cta = await screen.findByRole("link", { name: "Thêm giờ & nơi sinh của mình" });
    expect(cta).toHaveAttribute("href", "/birth-time");
    expect(screen.getByRole("heading", { name: "Radar cần chart đủ giờ và nơi sinh của bạn trước." })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Tên gọi để bạn dễ nhớ/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Ngày sinh — ngày")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Check kín ngay/ })).not.toBeInTheDocument();
    await user.click(cta);
    expect(sessionStorage.getItem("la-lanh-radar-owner-start")).toBe("private");
  });

  it("shows the form to a user whose own chart has birth time and place", async () => {
    vi.mocked(getBirthSupplement).mockResolvedValue(supplement(3));
    renderPage();

    expect(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thêm giờ & nơi sinh của mình" })).not.toBeInTheDocument();
  });

  it("waits for the precision check without showing the form, then shows it", async () => {
    let resolve: ((value: Awaited<ReturnType<typeof getBirthSupplement>>) => void) | null = null;
    vi.mocked(getBirthSupplement).mockImplementation(() => new Promise((done) => { resolve = done; }));
    renderPage();

    await waitFor(() => expect(resolve).not.toBeNull());
    expect(screen.getByText("Đang nối Radar với phiên chart hiện tại…")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Tên gọi để bạn dễ nhớ/)).not.toBeInTheDocument();
    resolve!(supplement(3));
    expect(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/)).toBeInTheDocument();
    expect(screen.queryByText("Đang nối Radar với phiên chart hiện tại…")).not.toBeInTheDocument();
  });

  it("falls back to the form when the precision check fails or times out", async () => {
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("Request timed out"));
    renderPage();

    expect(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/)).toBeInTheDocument();
    expect(screen.queryByText("Đang nối Radar với phiên chart hiện tại…")).not.toBeInTheDocument();
  });

  it("keeps the server 409 as a fallback and stores no draft of the other person", async () => {
    const user = userEvent.setup();
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("offline"));
    vi.mocked(searchBirthPlaces).mockResolvedValue([{
      place_id: "vn-hanoi", display_name: "Hà Nội", timezone_id: "Asia/Ho_Chi_Minh",
      country_code: "VN", confidence: "current-province-centroid",
    }]);
    vi.mocked(createPrivateRadarCheck).mockRejectedValue(new ApiProblem(409, "RADAR_CHART_REQUIRED", "chart"));
    renderPage();

    await user.type(await screen.findByLabelText(/^Tên gọi để bạn dễ nhớ/), "QA");
    await user.type(screen.getByLabelText("Ngày sinh — ngày"), "15");
    await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
    await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
    await user.click(screen.getByRole("button", { name: "Không rõ giờ" }));
    await user.type(screen.getByLabelText("Thành phố / tỉnh nơi sinh"), "Hà");
    await user.click(await screen.findByRole("button", { name: /Hà Nội/ }));
    await user.click(screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh"));
    await user.click(screen.getByRole("button", { name: /Check kín ngay/ }));

    expect(await screen.findByRole("link", { name: "Thêm giờ & nơi sinh của mình" })).toHaveAttribute("href", "/birth-time");
    expect(screen.getByRole("alert")).toHaveTextContent("Chart của bạn còn thiếu giờ hoặc nơi sinh.");
    const stored = JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage });
    expect(stored).not.toContain("1990");
    expect(stored).not.toContain("vn-hanoi");
  });

  describe("invite-first consent (AL1, switched off by default)", () => {
    it("keeps today's form while the server has the invite-first screens off", async () => {
      renderPage();
      expect(await screen.findByLabelText("Thành phố / tỉnh nơi sinh")).toBeInTheDocument();
      expect(screen.queryByText("Câu mời A.")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh")).toBeInTheDocument();
    });

    it("leads with the invite and sends only the date when the server serves approved sentences", async () => {
      vi.mocked(getRadarConsentOptions).mockResolvedValue(APPROVED);
      vi.mocked(createPrivateRadarCheck).mockResolvedValue({ request_id: "r-1" } as Awaited<ReturnType<typeof createPrivateRadarCheck>>);
      const user = userEvent.setup();
      renderPage();

      expect(await screen.findByRole("heading", { name: "Câu mời A." })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Gửi link mời/ })).toHaveAttribute("href", "/radar/invite");
      expect(screen.getByText("Câu lưu trữ.")).toBeInTheDocument();
      expect(screen.getByText("Thêm giờ và nơi sinh (không bắt buộc)")).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Mời họ tự nhập" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Đồng nghiệp" }));
      await user.type(screen.getByLabelText("Ngày sinh — ngày"), "15");
      await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
      await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
      await user.click(screen.getByLabelText("Câu tick."));
      await user.click(screen.getByRole("button", { name: /Check kín ngay/ }));

      await waitFor(() => expect(createPrivateRadarCheck).toHaveBeenCalledWith(expect.objectContaining({
        recipient_label: "Đồng nghiệp",
        context: "coworker",
        birth_date: expect.stringMatching(/^1990-03-\d{2}$/),
        birth_time_mode: "date_only",
        birth_time_local: null,
        place_id: null,
      }), expect.any(String), "radar-authorized-input-v2"));
    });

    it("asks for the fuller confirmation again once time or place is added", async () => {
      vi.mocked(getRadarConsentOptions).mockResolvedValue(APPROVED);
      vi.mocked(searchBirthPlaces).mockResolvedValue([{
        place_id: "vn-hanoi", display_name: "Hà Nội", timezone_id: "Asia/Ho_Chi_Minh", country_code: "VN", confidence: "current-province-centroid",
      }]);
      vi.mocked(createPrivateRadarCheck).mockResolvedValue({ request_id: "r-2" } as Awaited<ReturnType<typeof createPrivateRadarCheck>>);
      const user = userEvent.setup();
      renderPage();

      await user.type(await screen.findByLabelText("Ngày sinh — ngày"), "15");
      await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
      await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
      // The date-only tick covers the birth date alone.
      await user.click(screen.getByLabelText("Câu tick."));
      await user.click(screen.getByText("Thêm giờ và nơi sinh (không bắt buộc)"));
      await user.click(screen.getByRole("button", { name: "Không rõ giờ" }));
      await user.type(screen.getByLabelText("Thành phố / tỉnh nơi sinh"), "Hà");
      await user.click(await screen.findByRole("button", { name: /Hà Nội/ }));

      expect(screen.queryByLabelText("Câu tick.")).not.toBeInTheDocument();
      const fuller = screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh");
      expect(fuller).not.toBeChecked();
      expect(screen.getByRole("button", { name: /Check kín ngay/ })).toBeDisabled();
      await user.click(fuller);
      await user.click(screen.getByRole("button", { name: /Check kín ngay/ }));

      await waitFor(() => expect(createPrivateRadarCheck).toHaveBeenCalledWith(expect.objectContaining({
        birth_time_mode: "unknown",
        place_id: "vn-hanoi",
      }), expect.any(String), undefined));
    });

    it("lets a date-only owner in without asking for the other person's time or place", async () => {
      vi.mocked(getRadarConsentOptions).mockResolvedValue(APPROVED);
      vi.mocked(getBirthSupplement).mockResolvedValue(supplement(1));
      renderPage();

      expect(await screen.findByLabelText("Ngày sinh — ngày")).toBeInTheDocument();
      expect(screen.queryByText("Thêm giờ và nơi sinh (không bắt buộc)")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Thành phố / tỉnh nơi sinh")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Thêm giờ & nơi sinh của mình" })).not.toBeInTheDocument();
    });

    it("sends a date-only owner to the invite while the screens are off", async () => {
      vi.mocked(getBirthSupplement).mockResolvedValue(supplement(1));
      renderPage();

      expect(await screen.findByRole("link", { name: "Mời họ tự nhập" })).toHaveAttribute("href", "/radar/invite");
      expect(screen.queryByLabelText("Ngày sinh — ngày")).not.toBeInTheDocument();
    });
  });
  // AL1 direction C (off by default): keeping a pair for "Hai bạn tuần này" is an opt-in, default No.
  it("offers keeping the pair weekly only when the server serves the approved sentences, unticked", async () => {
    vi.mocked(getRadarConsentOptions).mockResolvedValue({ ...SWITCHED_OFF, weekly: true, weekly_sentences: { "optin-label": "Câu giữ cặp.", "optin-help": "Câu giải thích." } });
    vi.mocked(searchBirthPlaces).mockResolvedValue([{ place_id: "vn-hanoi", display_name: "Hà Nội", timezone_id: "Asia/Ho_Chi_Minh", country_code: "VN", confidence: "current-province-centroid" }]);
    vi.mocked(createPrivateRadarCheck).mockResolvedValue({ request_id: "r-1" } as Awaited<ReturnType<typeof createPrivateRadarCheck>>);
    const user = userEvent.setup();
    renderPage();

    const keep = await screen.findByLabelText("Câu giữ cặp.");
    expect(keep).not.toBeChecked();
    await user.type(screen.getByLabelText("Ngày sinh — ngày"), "15");
    await user.type(screen.getByLabelText("Ngày sinh — tháng"), "03");
    await user.type(screen.getByLabelText("Ngày sinh — năm"), "1990");
    await user.click(screen.getByRole("button", { name: "Không rõ giờ" }));
    await user.type(screen.getByLabelText("Thành phố / tỉnh nơi sinh"), "Hà");
    await user.click(await screen.findByRole("button", { name: /Hà Nội/ }));
    await user.click(screen.getByLabelText("Xác nhận đã được phép dùng thông tin sinh"));
    await user.click(keep);
    await user.click(screen.getByRole("button", { name: /Check kín ngay/ }));
    await waitFor(() => expect(createPrivateRadarCheck).toHaveBeenCalledWith(expect.objectContaining({ keep_weekly: true }), expect.any(String), undefined));
  });
});
