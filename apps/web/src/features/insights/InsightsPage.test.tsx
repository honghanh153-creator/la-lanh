import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiProblem, getInsightOverview, getBirthSupplement } from "../../shared/api/client";
import { InsightsPage } from "./InsightsPage";

const claimDetail = {
  hook: "Một tín hiệu riêng.",
  meaning: "Một lớp nghĩa có căn cứ.",
  manifestation: "Một biểu hiện đời thường.",
  watch_for: "Một điểm cần quan sát.",
  micro_action: "Một việc nhỏ để thử.",
  evidence: ["Một vị trí trong chart"],
};

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, getInsightOverview: vi.fn(), getBirthSupplement: vi.fn() };
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><InsightsPage /></MemoryRouter></QueryClientProvider>);
}

describe("InsightsPage", () => {
  beforeEach(() => {
    vi.mocked(getInsightOverview).mockReset();
    vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 1, birth_time_mode: "unknown", time_precision: "unknown", place_display_name: null, timezone_id: null, approx_window: null });
  });

  it("shows a privacy-safe precision gate", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "locked", required_fields: ["birth_time", "birth_place"], reading: null,
      bodies: [], houses_available: false, time_precision: "unknown",
    });
    renderPage();
    expect(screen.getByRole("heading", { name: "Bạn có muốn hiểu mình hơn?" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Thêm giờ & nơi sinh" })).toHaveAttribute("href", "/birth-time");
  });

  it("renders the returned synthesis instead of hard-coded Sun/Moon", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "ready", required_fields: [], houses_available: true, time_precision: "exact", bodies: [],
      reading: {
        tradition: "western", config_hash: "abc123456789", observed_at: "2026-09-04T00:00:00Z",
        disclaimer: "Nội dung tham khảo.",
        provenance: { engine: "swiss_ephemeris", version: "2.10.03", release_commit: "x", ephemeris_set: "se1", profile: "v2", tradition: "western", zodiac: "tropical", ayanamsa: null, config_hash: "abc123456789" },
        claims: [
          { ...claimDetail, id: "mercury-sign", domain: "mind", title: "Mạch suy nghĩ", summary: "Một lớp đọc thật.", factor_refs: ["natal:mercury"], confidence: "high" },
          { ...claimDetail, id: "venus-sign", domain: "relating", title: "Cách kết nối", summary: "Một lớp đọc thật.", factor_refs: ["natal:venus"], confidence: "high" },
          { ...claimDetail, id: "mars-sign", domain: "drive", title: "Động lực", summary: "Một lớp đọc thật.", factor_refs: ["natal:mars"], confidence: "high" },
          { ...claimDetail, id: "jupiter-sign", domain: "core", title: "Vùng nở rộng", summary: "Một lớp đọc thật.", factor_refs: ["natal:jupiter"], confidence: "high" },
        ],
      },
      reading_projection: {
        scope_key: "a".repeat(64), available_update: null,
        aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
        active: {
          revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
          mode: "full_synthesis", purpose: "aura", tradition: "western", precision: "exact",
          sections: {
            hook: "Nhiều lớp trong bạn đang nói cùng lúc.",
            thesis: "Bạn vừa cần tự do, vừa cần một nơi đủ chắc để quay về.",
            manifestation: "Ngoài đời có thể trông như việc bạn đổi nhịp rất nhanh.",
            transit: null, micro_action: "Chọn một việc cần rõ trước tối nay.",
          },
          evidence: { title: "Căn cứ trong lá số", claims: ["Sao Thủy ở Song Tử"], framework_disclosure: "Khung diễn giải." },
          disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-07T00:00:00Z",
        },
      },
    });
    renderPage();
    expect(await screen.findByRole("heading", { name: "Nhiều lớp trong bạn đang nói cùng lúc." })).toBeInTheDocument();
    expect(screen.getByText("Aura · Tổng hòa lá số")).toBeInTheDocument();
    expect(await screen.findByText("Mạch suy nghĩ")).toBeInTheDocument();
    expect(screen.getByText("Vùng nở rộng")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Thêm.*sinh/ })).not.toBeInTheDocument();
    // #143 E4: engine version and config hash stay folded under "Chi tiết kỹ thuật".
    const tech = screen.getByText("Chi tiết kỹ thuật").closest("details");
    expect(tech).not.toBeNull();
    expect(tech).not.toHaveAttribute("open");
    expect(tech).toContainElement(screen.getByText(/Engine 2\.10\.03 · abc12345/));
  });

  it("asks only for the missing place, not an already supplied birth time", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({ status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" }); // production shape (#1201): routes/insights.py always names both fields
    vi.mocked(getBirthSupplement).mockResolvedValue({ profile_id: "test", profile_level: 2, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null });
    renderPage();
    expect(await screen.findByRole("link", { name: "Thêm nơi sinh" })).toHaveAttribute("href", "/birth-time");
    expect(screen.queryByRole("link", { name: "Thêm giờ sinh" })).not.toBeInTheDocument();
  });

  it("tells a reading the gates could not produce apart from a dropped connection (#143 E2)", async () => {
    vi.mocked(getInsightOverview).mockRejectedValue(new ApiProblem(422, "READING_CONTENT_REJECTED", "Insight reading is temporarily unavailable"));
    renderPage();
    expect(await screen.findByRole("heading", { name: "Chưa mở được bản đọc." })).toBeInTheDocument();
    expect(screen.getByText("Không cần điền lại khi thông tin đã đủ.")).toBeInTheDocument();
    expect(screen.queryByText(/kết nối/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
  });

  it("still asks for a retry when the connection drops", async () => {
    vi.mocked(getInsightOverview).mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();
    expect(await screen.findByRole("heading", { name: "Chart chưa về kịp." })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Chưa mở được bản đọc." })).not.toBeInTheDocument();
  });

  it("offers a recovery path when the private chart session is gone", async () => {
    vi.mocked(getInsightOverview).mockRejectedValue(
      { status: 401, code: "GUEST_SESSION_MISSING" },
    );
    renderPage();

    expect(await screen.findByRole("heading", { name: "Phiên đọc đã khép lại." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở lại Trạm Bắt Sóng" })).toHaveAttribute("href", "/welcome");
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
  });
  it("tells an approximate-time reader, in everyday words, what an exact time adds (#143 E1)", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "ready", required_fields: [], houses_available: false, time_precision: "approximate", bodies: [],
      reading: null,
      reading_projection: {
        scope_key: "a".repeat(64), available_update: null,
        aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
        active: {
          revision_id: "00000000-0000-4000-8000-000000000011", source: "deterministic",
          mode: "full_synthesis", purpose: "reading_detail", tradition: "western", precision: "approximate",
          sections: { hook: "Một lớp đọc từ ngày sinh.", thesis: "Một ý chính.", manifestation: "Một cảnh.", transit: null, micro_action: "Một việc nhỏ." },
          evidence: { title: "Căn cứ trong lá số", claims: ["Sao Kim ở Song Tử"], framework_disclosure: "Khung diễn giải." },
          disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-10-31T00:00:00Z",
        },
      },
    });
    renderPage();
    expect(await screen.findByText(/Bạn biết giờ sinh chính xác\?/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm vào nhé" })).toHaveAttribute("href", "/birth-time");
    expect(screen.getByText(/cách người khác nhìn thấy bạn lúc mới gặp/)).not.toHaveTextContent(/nhà|cung mọc|vận hạn/);
  });

  it("hides the technical layers block when an approximate time leaves no stable planet (#143 E4)", async () => {
    vi.mocked(getInsightOverview).mockResolvedValue({
      status: "ready", required_fields: [], houses_available: false, time_precision: "approximate", bodies: [],
      reading: {
        tradition: "western", config_hash: "def456789012", observed_at: "2026-11-10T00:00:00Z",
        disclaimer: "Nội dung tham khảo.",
        provenance: { engine: "swiss_ephemeris", version: "2.10.03", release_commit: "x", ephemeris_set: "se1", profile: "v2", tradition: "western", zodiac: "tropical", ayanamsa: null, config_hash: "def456789012" },
        claims: [],
      },
    });
    renderPage();
    expect(await screen.findByText("Chi tiết kỹ thuật")).toBeInTheDocument();
    expect(screen.queryByText("Các lớp kỹ thuật")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Điều gì đang ảnh hưởng tới cách bạn phản ứng?" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Xem bối cảnh chung của hôm nay/ })).toBeInTheDocument();
  });
});
