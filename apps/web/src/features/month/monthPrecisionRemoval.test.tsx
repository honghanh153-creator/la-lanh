import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearReadingHistory,
  clearResonance,
  exportMyData,
  getAccountStatus,
  getBirthProfile,
  getBirthSupplement,
  getContentRewriteStatus,
  getDailyNote,
  getHistoryRetention,
  getMonthOverview,
  getMonthStatus,
  getResonanceStatus,
  listSavedMonthAnswers,
  logoutAccount,
  removeBirthSupplement,
  setContentRewriteConsent,
  type MonthAnswer,
  type MonthOverview,
} from "../../shared/api/client";
import { ProfilePage } from "../profile/ProfilePage";
import { MonthAskPage } from "./MonthAskPage";
import { MonthOverviewCard } from "./MonthOverviewCard";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    clearReadingHistory: vi.fn(),
    clearResonance: vi.fn(),
    exportMyData: vi.fn(),
    getAccountStatus: vi.fn(),
    getBirthProfile: vi.fn(),
    getBirthSupplement: vi.fn(),
    getContentRewriteStatus: vi.fn(),
    getDailyNote: vi.fn(),
    getHistoryRetention: vi.fn(),
    getMonthOverview: vi.fn(),
    getMonthStatus: vi.fn(),
    getResonanceStatus: vi.fn(),
    listSavedMonthAnswers: vi.fn(),
    logoutAccount: vi.fn(),
    removeBirthSupplement: vi.fn(),
    setContentRewriteConsent: vi.fn(),
  };
});

vi.mock("../../shared/theme/useTheme", () => ({
  useTheme: () => ({ theme: "dark", setTheme: vi.fn() }),
}));

// Made-up sentences standing for what the server builds from an exact birth time and place, and
// for what it builds once only the date is left.
const EXACT_LINE = "Câu mẫu dựng từ giờ sinh chính xác.";
const EXACT_TRY = "Việc nhỏ mẫu dựng từ giờ sinh chính xác.";
const EXACT_SAVED = "Câu đã lưu mẫu dựng từ giờ sinh chính xác.";
const DATE_ONLY_LINE = "Câu mẫu chỉ dựng từ ngày sinh.";

function overview(line: string, tryText: string): MonthOverview {
  return { month: "2026-11", items: [{ area: "work", label: "Công việc", line, try_text: tryText }] };
}

const SAVED_ANSWER: MonthAnswer = {
  month: "2026-11",
  topic: "work",
  topic_label: "Công việc",
  preset: null,
  question: null,
  tip: null,
  theme: EXACT_SAVED,
  act: "Việc mẫu.",
  say: "Câu nói mẫu.",
  basis: { line: "Dòng mẫu.", detail: "Chi tiết mẫu." },
  disclaimer: "Ghi chú mẫu.",
  answer_key: "",
};

/** The app's own cache window (AppProviders): a screen reopened within 30 seconds reuses its data. */
function renderApp(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/insights"]}>
        <nav>
          <Link to="/insights">sang khám phá</Link>
          <Link to="/hoi-thang">sang hỏi tháng</Link>
          <Link to="/profile">sang hồ sơ</Link>
        </nav>
        <Routes>
          <Route path="/insights" element={<MonthOverviewCard />} />
          <Route path="/hoi-thang" element={<MonthAskPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/home" element={<p>Trang chủ</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Tháng này sau khi xóa giờ sinh (US-25)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(getBirthProfile).mockRejectedValue(new Error("not available"));
    vi.mocked(getDailyNote).mockRejectedValue(new Error("not available"));
    vi.mocked(getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
    vi.mocked(clearResonance).mockResolvedValue(undefined);
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: false, consented: false, pilot_eligible: false });
    vi.mocked(setContentRewriteConsent).mockResolvedValue(undefined);
    vi.mocked(getAccountStatus).mockResolvedValue({ login_enabled: false, google_login_enabled: false, signed_in: false, masked_email: null, profile_expires_at: null, guest_inactivity_days: 30, history_days: 30, daily_note_hours: 24, account_inactivity_days: 365 });
    vi.mocked(getHistoryRetention).mockResolvedValue({ enabled: true, history_days: 30, daily_note_hours: 24, activated_at: "2026-10-10T00:00:00Z", saved_notes_kept: true });
    vi.mocked(clearReadingHistory).mockResolvedValue(undefined);
    vi.mocked(logoutAccount).mockResolvedValue(undefined);
    vi.mocked(exportMyData).mockRejectedValue(new Error("not used"));
    vi.mocked(getBirthSupplement).mockResolvedValue({
      profile_level: 3,
      profile_id: "test-profile",
      time_precision: "exact",
      timezone_id: "Asia/Ho_Chi_Minh",
      birth_time_mode: "exact",
      approx_window: null,
      place_display_name: "Hà Nội",
    });
    vi.mocked(removeBirthSupplement).mockResolvedValue({
      profile_id: "test-profile", profile_level: 2, birth_time_mode: "unknown",
      approx_window: null, time_precision: "unknown", timezone_id: "Asia/Ho_Chi_Minh",
      place_display_name: "Hà Nội",
    });
    vi.mocked(getMonthStatus).mockResolvedValue({ available: true, month: "2026-11", presets: [] });
  });

  it("shows nothing built from the removed birth time when the month screens are opened again", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(getMonthOverview).mockResolvedValue(overview(EXACT_LINE, EXACT_TRY));
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([
      { id: "33333333-3333-3333-3333-333333333333", month: "2026-11", saved_at: "2026-11-20T05:00:00Z", answer: SAVED_ANSWER },
    ]);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } },
    });
    // A key the removal already clears: it tells the test when the clearing has run.
    client.setQueryData(["private-reading", "natal"], { erased: "old precise birth data" });
    renderApp(client);

    // Both month screens are opened with the exact birth time, so both are in the cache.
    expect(await screen.findByText(EXACT_LINE)).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "sang hỏi tháng" }));
    await user.click(await screen.findByText("Câu đã lưu"));
    expect(await screen.findByText(EXACT_SAVED)).toBeInTheDocument();

    // The person removes their birth time; from here the server answers from the date alone and
    // has deleted the saved month answers.
    vi.mocked(getMonthOverview).mockResolvedValue(overview(DATE_ONLY_LINE, "Việc nhỏ mẫu chỉ dựng từ ngày sinh."));
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([]);
    await user.click(screen.getByRole("link", { name: "sang hồ sơ" }));
    await user.click(await screen.findByRole("button", { name: /^Xóa giờ sinh/ }));
    await waitFor(() => expect(removeBirthSupplement).toHaveBeenCalledWith({ remove_time: true, remove_place: false }));
    await waitFor(() => expect(client.getQueryData(["private-reading", "natal"])).toBeUndefined());

    // Back on Khám phá right away: the old lines are gone at once and the card loads again.
    await user.click(screen.getByRole("link", { name: "sang khám phá" }));
    expect(screen.queryByText(EXACT_LINE)).toBeNull();
    expect(screen.queryByText(new RegExp(EXACT_TRY))).toBeNull();
    expect(await screen.findByText(DATE_ONLY_LINE)).toBeInTheDocument();
    expect(getMonthOverview).toHaveBeenCalledTimes(2);

    // Back on the saved list right away: the deleted answer is gone at once and the list loads again.
    await user.click(screen.getByRole("link", { name: "sang hỏi tháng" }));
    await user.click(await screen.findByText("Câu đã lưu"));
    expect(screen.queryByText(EXACT_SAVED)).toBeNull();
    expect(await screen.findByText("Bạn chưa lưu câu nào.")).toBeInTheDocument();
    expect(listSavedMonthAnswers).toHaveBeenCalledTimes(2);
  });
});
