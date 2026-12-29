import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearResonance,
  getBirthProfile,
  getBirthSupplement,
  getDailyNote,
  getResonanceStatus,
  getContentRewriteStatus,
  setContentRewriteConsent,
  removeBirthSupplement,
  getAccountStatus,
  getHistoryRetention,
  clearReadingHistory,
  logoutAccount,
  deleteGuest,
  exportMyData,
  ApiProblem,
  type DailyNote,
  type DataExport,
} from "../../shared/api/client";
import { dailyActionViewKey, dailyMoodKey } from "../../shared/hooks/useDailyActionView";
import { beginLaLineMemoryWrite, lastLaLine, rememberLaLine } from "../../shared/storage/laLineMemory";
import { SESSION_EPOCH_KEY } from "../../shared/session/sessionIdentity";
import { readCachedDailyNote, writeCachedDailyNote } from "../../shared/storage/noteCache";
import { setPinBackend, type PinBackend } from "../ganh-hom-nay/pin";
import { saveDataExport } from "./downloadMyData";
import { ProfilePage } from "./ProfilePage";
import { LOCAL_ERASE_FAILED } from "./historyClearCopy";
import { OPENAI_ABUSE_RETENTION_NOTICE, OPENAI_REWRITE_SCOPE_NOTICE } from "../../shared/config/externalRewriteDisclosure";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    clearResonance: vi.fn(),
    getBirthProfile: vi.fn(),
    getBirthSupplement: vi.fn(),
    getDailyNote: vi.fn(),
    getResonanceStatus: vi.fn(),
    getContentRewriteStatus: vi.fn(),
    setContentRewriteConsent: vi.fn(),
    removeBirthSupplement: vi.fn(),
    getAccountStatus: vi.fn(),
    getHistoryRetention: vi.fn(),
    clearReadingHistory: vi.fn(),
    logoutAccount: vi.fn(),
    deleteGuest: vi.fn(),
    exportMyData: vi.fn(),
  };
});

vi.mock("./downloadMyData", () => ({ saveDataExport: vi.fn() }));

vi.mock("../../shared/theme/useTheme", () => ({
  useTheme: () => ({ theme: "dark", setTheme: vi.fn() }),
}));

function renderPage(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><ProfilePage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ProfilePage resonance privacy controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBirthProfile).mockRejectedValue(new Error("not available"));
    vi.mocked(getBirthSupplement).mockRejectedValue(new Error("not available"));
    vi.mocked(getDailyNote).mockRejectedValue(new Error("not available"));
    vi.mocked(getResonanceStatus).mockResolvedValue({
      consented: true,
      feedback_count: 2,
      last_choice: "hit",
    });
    vi.mocked(clearResonance).mockResolvedValue(undefined);
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: true, consented: false, pilot_eligible: true });
    vi.mocked(setContentRewriteConsent).mockResolvedValue(undefined);
    vi.mocked(getAccountStatus).mockResolvedValue({ login_enabled: false, google_login_enabled: false, signed_in: false, masked_email: null, profile_expires_at: null, guest_inactivity_days: 30, history_days: 30, daily_note_hours: 24, account_inactivity_days: 365 });
    vi.mocked(getHistoryRetention).mockResolvedValue({ enabled: true, history_days: 30, daily_note_hours: 24, activated_at: "2026-10-10T00:00:00Z", saved_notes_kept: true });
    vi.mocked(clearReadingHistory).mockResolvedValue(undefined);
    vi.mocked(logoutAccount).mockResolvedValue(undefined);
  });

  it("keeps profile and saved notes when a history clear is cancelled, and acknowledges successful clear", async () => {
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Hồ sơ sinh, bản đọc hiện tại và note đã lưu vẫn được giữ");
    await user.click(screen.getByRole("button", { name: "Giữ lịch sử" }));
    expect(clearReadingHistory).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    await waitFor(() => expect(clearReadingHistory).toHaveBeenCalledOnce());
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    expect(screen.getByRole("heading", { name: "Mình" })).toBeInTheDocument();
  });

  it("drops yesterday's and today's Daily note text from memory after a history clear (PV-21)", async () => {
    // A tab left open past midnight: the date-less keys still hold yesterday's note, and the
    // reload after the clear fails (offline), so nothing may fall back to the old text.
    const yesterday = { id: "synthetic-note-yesterday", local_date: "2026-01-01", title: "synthetic yesterday text" };
    const today = { id: "synthetic-note-today", local_date: "2026-01-02", title: "synthetic today text" };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["daily-note"], yesterday);
    client.setQueryData(["daily-note", "roast", "auto"], yesterday);
    client.setQueryData(["daily-note-context", "work"], today);
    writeCachedDailyNote(yesterday as unknown as DailyNote);
    const user = userEvent.setup(); renderPage(client);
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    await waitFor(() => {
      const held = JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data));
      expect(held).not.toContain("synthetic yesterday text");
      expect(held).not.toContain("synthetic today text");
    });
    expect(readCachedDailyNote()).toBeNull();
  });

  it("forgets the saved mood and the action choice after a history clear, so the lighter action is not kept (#627)", async () => {
    const noteId = "synthetic-note-today";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(dailyMoodKey(noteId), { id: "synthetic-mood", daily_note_id: noteId, mood: "Đuối" });
    client.setQueryData(dailyActionViewKey(noteId), { choice: "lighter" });
    const user = userEvent.setup(); renderPage(client);
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    expect(client.getQueryData(dailyActionViewKey(noteId))).toBeUndefined();
    expect(client.getQueryData(["daily-note-mood", noteId])).toBeUndefined();
    expect(JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data))).not.toContain("Đuối");
  });

  it("forgets which line Lá said last after a history clear, and keeps it when the clear is cancelled (W1, #626)", async () => {
    localStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    await rememberLaLine(beginLaLineMemoryWrite(), "changed-plan", { pair: "la.issue.changed-plan.02", day: "2026-11-18", appearance: "00000000-0000-4000-8000-0000000000a1" });
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Giữ lịch sử" }));
    expect(lastLaLine("changed-plan")?.pair).toBe("la.issue.changed-plan.02");
    await user.click(screen.getByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    expect(lastLaLine("changed-plan")).toBeNull();
  });

  it("forgets the remembered Mình đang… choice after a history clear, and keeps it when the clear is cancelled (#707)", async () => {
    localStorage.clear();
    // Written straight to the device key: the history clear removes it whether or not the chip is on.
    localStorage.setItem("la-lanh-situation-chip-v1", JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight" }));
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Giữ lịch sử" }));
    expect(localStorage.getItem("la-lanh-situation-chip-v1")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    expect(localStorage.getItem("la-lanh-situation-chip-v1")).toBeNull();
  });

  it("does not report the history clear as done when this device refuses to erase the remembered Mình đang… choice (#707)", async () => {
    localStorage.clear();
    localStorage.setItem("la-lanh-situation-chip-v1", JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight" }));
    const setItem = localStorage.setItem.bind(localStorage);
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation((key: string, value: string) => {
      if (key === "la-lanh-situation-chip-clears-v1") throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    });
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(LOCAL_ERASE_FAILED.text);
    expect(screen.queryByText(/Đã xoá lịch sử/)).not.toBeInTheDocument();
    refuse.mockRestore();
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
    expect(localStorage.getItem("la-lanh-situation-chip-v1")).toBeNull();
  });

  it("forgets the remembered Mình đang… choice after the profile is deleted (#707)", async () => {
    localStorage.clear();
    vi.mocked(deleteGuest).mockResolvedValue(undefined);
    localStorage.setItem("la-lanh-situation-chip-v1", JSON.stringify({ v: 1, scope: "epoch-a", situation: "money_tight" }));
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: "/profile", state: { confirmDelete: true } }]}>
          <ProfilePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Xóa vĩnh viễn" }));
    await waitFor(() => expect(deleteGuest).toHaveBeenCalledOnce());
    await waitFor(() => expect(localStorage.getItem("la-lanh-situation-chip-v1")).toBeNull());
  });

  // US-29 AC-P08, Codex P1 on #1543: the pins go through the same erase paths as the other
  // remembered choices, with no backpack screen open. The store is plugged in here the way a
  // later PR will plug the owner's choice.
  describe("pinned backpack items (US-29 AC-P08)", () => {
    let stored: string[];
    let refuseClear: boolean;
    const pinStore: PinBackend = {
      load: () => Promise.resolve([...stored]),
      save: (codes) => { stored = [...codes]; return Promise.resolve(); },
      clear: () => {
        if (refuseClear) return Promise.reject(new Error("refused"));
        stored = [];
        return Promise.resolve();
      },
    };
    beforeEach(() => { stored = ["exam"]; refuseClear = false; setPinBackend(pinStore); });
    afterEach(() => setPinBackend(null));

    it("forgets the pins after a history clear, and keeps them when the clear is cancelled", async () => {
      const user = userEvent.setup(); renderPage();
      await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
      await user.click(screen.getByRole("button", { name: "Giữ lịch sử" }));
      expect(stored).toEqual(["exam"]);
      await user.click(screen.getByRole("button", { name: /Xoá lịch sử đã xem/ }));
      await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
      expect(stored).toEqual([]);
    });

    it("does not report the history clear as done when the pins cannot be erased, and works on retry", async () => {
      refuseClear = true;
      const user = userEvent.setup(); renderPage();
      await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
      await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(LOCAL_ERASE_FAILED.text);
      expect(screen.queryByText(/Đã xoá lịch sử/)).not.toBeInTheDocument();
      expect(stored).toEqual(["exam"]);
      refuseClear = false;
      await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
      expect(stored).toEqual([]);
    });

    it("forgets the pins after the profile is deleted", async () => {
      vi.mocked(deleteGuest).mockResolvedValue(undefined);
      const user = userEvent.setup();
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter initialEntries={[{ pathname: "/profile", state: { confirmDelete: true } }]}>
            <ProfilePage />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Xóa vĩnh viễn" }));
      await waitFor(() => expect(deleteGuest).toHaveBeenCalledOnce());
      await waitFor(() => expect(stored).toEqual([]));
    });
  });

  it("does not report the history clear as done when this device refuses to erase Lá's line memory (Codex P1 on #734)", async () => {
    localStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    await rememberLaLine(beginLaLineMemoryWrite(), "changed-plan", { pair: "la.issue.changed-plan.02", day: "2026-11-18", appearance: "00000000-0000-4000-8000-0000000000a1" });
    const setItem = localStorage.setItem.bind(localStorage);
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation((key: string, value: string) => {
      if (key === "la-lanh-la-line-memory-clears-v1") throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    });
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    // The owner wrote and approved this wording on 19.11.2026 (item AF, AF2), so the screen shows
    // her sentence, not the generic history-clear error.
    expect(LOCAL_ERASE_FAILED.approved).toBe(true);
    expect(await screen.findByRole("alert")).toHaveTextContent(LOCAL_ERASE_FAILED.text);
    expect(screen.queryByText(/Chưa xác nhận được việc xoá lịch sử/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Đã xoá lịch sử/)).not.toBeInTheDocument();
    expect(lastLaLine("changed-plan")).toBeNull();
    refuse.mockRestore();
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá lịch sử");
  });

  it("forgets which line Lá said last after the profile is deleted (W1, #626)", async () => {
    localStorage.clear();
    vi.mocked(deleteGuest).mockResolvedValue(undefined);
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    await rememberLaLine(beginLaLineMemoryWrite(), "changed-plan", { pair: "la.issue.changed-plan.02", day: "2026-11-18", appearance: "00000000-0000-4000-8000-0000000000a1" });
    expect(lastLaLine("changed-plan")).not.toBeNull();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: "/profile", state: { confirmDelete: true } }]}>
          <ProfilePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Xóa vĩnh viễn" }));
    await waitFor(() => expect(deleteGuest).toHaveBeenCalledOnce());
    await waitFor(() => expect(lastLaLine("changed-plan")).toBeNull());
  });

  it("offers no sign-in and no Supabase wording to a guest while Google sign-in is off (Wave 1)", async () => {
    const user = userEvent.setup(); renderPage();
    expect(await screen.findByRole("heading", { name: "Hồ sơ khách" })).toBeInTheDocument();
    expect(screen.getByText("Đăng nhập Google chưa bật trên bản này; chế độ khách vẫn dùng bình thường.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Đăng nhập để giữ hồ sơ" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Xóa Lá và dữ liệu/ }));
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Supabase");
  });

  it("states the 24-hour Daily-note window and the 30-day window for other history", async () => {
    renderPage();
    expect(await screen.findByText("Note ngày tự động hiện tối đa 24 giờ (có thể được dọn sớm hơn); lịch sử khác tối đa 30 ngày, tính từ lúc tạo; mở lại không kéo dài thời hạn.")).toBeInTheDocument();
  });

  it("does not claim logout or history clear succeeded on a network failure", async () => {
    vi.mocked(getAccountStatus).mockResolvedValue({ login_enabled: true, google_login_enabled: true, signed_in: true, masked_email: "a***@example.org", profile_expires_at: "2027-10-10T00:00:00Z", guest_inactivity_days: 30, history_days: 30, daily_note_hours: 24, account_inactivity_days: 365 });
    vi.mocked(logoutAccount).mockRejectedValue(new TypeError("offline"));
    vi.mocked(clearReadingHistory).mockRejectedValue(new TypeError("offline"));
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: "Đăng xuất trên máy này" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa đăng xuất được");
    expect(screen.getByRole("heading", { name: "Mình" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Xoá lịch sử đã xem/ }));
    await user.click(screen.getByRole("button", { name: "Xoá lịch sử" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa xác nhận được việc xoá lịch sử");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByText(/Đã xoá lịch sử/)).not.toBeInTheDocument();
  });

  it("shows status and can reset feedback without revoking consent", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("Đang bật · 2 phản hồi trong 30 ngày gần nhất")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xóa phản hồi" }));

    await waitFor(() => expect(clearResonance).toHaveBeenCalledWith(false));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xóa phản hồi; quyền đồng ý vẫn được giữ");
  });

  it("requires confirmation before revoking consent and deleting feedback", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Tắt và xóa" }));

    await waitFor(() => expect(clearResonance).toHaveBeenCalledWith(true));
  });

  it("requires a separate explicit opt-in before requesting AI rewriting", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Thử AI viết lại" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("OpenAI");
    // M1: only Lá's shared catalog wording for the Daily note; never direct chart facts.
    expect(screen.getByRole("dialog")).toHaveTextContent(OPENAI_REWRITE_SCOPE_NOTICE);
    expect(screen.getByRole("dialog")).not.toHaveTextContent("nhãn chiêm tinh liên quan");
    // Tarot is refused server-side under M1; the sheet says it is not part of this consent.
    expect(screen.getByRole("dialog")).toHaveTextContent("Các mục khác, như Tarot, chưa dùng AI");
    expect(screen.getByRole("dialog")).toHaveTextContent("xử lý ngoài Việt Nam");
    expect(screen.getByRole("dialog")).toHaveTextContent("huỷ các yêu cầu chưa gửi");
    // Full OpenAI exception set, shared with the onboarding privacy page.
    expect(screen.getByRole("dialog")).toHaveTextContent(OPENAI_ABUSE_RETENTION_NOTICE);
    expect(screen.getByRole("dialog")).toHaveTextContent("bảo vệ dịch vụ hay bên thứ ba khỏi tổn hại");
    expect(setContentRewriteConsent).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Đồng ý và thử" }));
    await waitFor(() => expect(setContentRewriteConsent).toHaveBeenCalledWith(true));
  });

  it("does not opt in when the user closes the disclosure", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Thử AI viết lại" }));
    await user.click(screen.getByRole("button", { name: "Dùng bản thường" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(setContentRewriteConsent).not.toHaveBeenCalled();
  });

  it("keeps the product usable and hides opt-in when the rollout is disabled", async () => {
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: false, consented: false, pilot_eligible: true });
    renderPage();
    await waitFor(() => expect(getContentRewriteStatus).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Thử AI viết lại" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mình" })).toBeInTheDocument();
  });

  it("disables enrollment when the pilot is full but still permits withdrawal", async () => {
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: true, consented: false, pilot_eligible: false });
    const first = renderPage();
    expect(await screen.findByRole("button", { name: "Nhóm test đã đủ người" })).toBeDisabled();
    first.unmount();
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: true, consented: true, pilot_eligible: false });
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tắt AI viết lại" }));
    await waitFor(() => expect(setContentRewriteConsent).toHaveBeenCalledWith(false));
  });

  it("clears cached private readings and both Radar directions after removing birth time", async () => {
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
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const keys = [
      ["private-reading", "natal"],
      ["radar-result", "owner", "test-result"],
      ["radar-receipt"],
      ["saved-notes"],
      ["daily-note-context", "work"],
      ["daily-experiment"],
    ];
    for (const key of keys) client.setQueryData(key, { erased: "old precise birth data" });
    renderPage(client);
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await user.click(await screen.findByRole("button", { name: /^Xóa giờ sinh/ }));
    await waitFor(() => expect(removeBirthSupplement).toHaveBeenCalled());
    await waitFor(() => {
      for (const key of keys) expect(client.getQueryData(key)).toBeUndefined();
    });
  });

  it("downloads the owner's own data only after explaining what the private file holds", async () => {
    const file = { format: "la-lanh-data-export-v1" } as DataExport;
    vi.mocked(exportMyData).mockResolvedValue(file);
    vi.mocked(saveDataExport).mockResolvedValue("downloaded");
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Tải dữ liệu của tôi/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("không có mã đăng nhập, link chia sẻ hay dữ liệu sinh của người khác");
    expect(dialog).toHaveTextContent("Hãy cất ở nơi chỉ bạn mở được");
    await user.click(screen.getByRole("button", { name: "Để sau" }));
    expect(exportMyData).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Tải dữ liệu của tôi/ }));
    await user.click(screen.getByRole("button", { name: "Tải về" }));
    await waitFor(() => expect(saveDataExport).toHaveBeenCalledWith(file));
    expect(exportMyData).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("Đã tạo tệp dữ liệu của bạn");
  });

  it("explains a rate limit and a failed export without claiming a file was saved", async () => {
    vi.mocked(exportMyData).mockRejectedValueOnce(new ApiProblem(429, "ADMISSION_LIMITED", "limited"));
    vi.mocked(exportMyData).mockRejectedValueOnce(new TypeError("offline"));
    const user = userEvent.setup(); renderPage();
    await user.click(await screen.findByRole("button", { name: /Tải dữ liệu của tôi/ }));
    await user.click(screen.getByRole("button", { name: "Tải về" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Đợi khoảng một phút");
    await user.click(screen.getByRole("button", { name: "Tải về" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được dữ liệu");
    expect(saveDataExport).not.toHaveBeenCalled();
    expect(screen.queryByText(/Đã tạo tệp dữ liệu/)).not.toBeInTheDocument();
  });

  it("links an invited person to their received Radar results", async () => {
    renderPage();
    expect(await screen.findByRole("link", { name: /Khi bạn là người được mời Hợp gu/ })).toHaveAttribute("href", "/radar/received");
  });
});

describe("ProfilePage birth-data rows (US-23)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBirthProfile).mockResolvedValue({
      profile_id: "p", snapshot_id: "s", birth_date: "2001-03-12", calculation_kind: "date_only_sun",
      calculation: { status: "certain", sign: "pisces", candidates: [] }, created_at: "2026-10-01T00:00:00Z",
      resumed: true, profile_revision: "2026-10-29T08:00:00Z",
    } as unknown as Awaited<ReturnType<typeof getBirthProfile>>);
    vi.mocked(getBirthSupplement).mockResolvedValue({
      profile_id: "p", profile_level: 1, time_precision: "unknown", birth_time_mode: "unknown",
      approx_window: null, place_display_name: null, timezone_id: null,
    });
    vi.mocked(getDailyNote).mockRejectedValue(new Error("not available"));
    vi.mocked(getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
    vi.mocked(getContentRewriteStatus).mockResolvedValue({ enabled: false, consented: false, pilot_eligible: false });
    vi.mocked(getAccountStatus).mockResolvedValue({ login_enabled: false, google_login_enabled: false, signed_in: false, masked_email: null, profile_expires_at: null, guest_inactivity_days: 30, history_days: 30, daily_note_hours: 24, account_inactivity_days: 365 });
    vi.mocked(getHistoryRetention).mockResolvedValue({ enabled: true, history_days: 30, daily_note_hours: 24, activated_at: "2026-10-10T00:00:00Z", saved_notes_kept: true });
  });

  it("shows the saved date with Sửa, 'Chưa thêm' for time and place, and a confirm sheet before editing", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/profile"]}>
          <Routes>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/birth" element={<h1>Trang sửa ngày</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const row = await screen.findByRole("button", { name: /Ngày sinh: 12\/03\/2001 · Sửa/ });
    expect(screen.getByRole("link", { name: /Giờ và nơi sinh: Chưa thêm · Thêm/ })).toHaveAttribute("href", "/birth-time");

    await user.click(row);
    const sheet = screen.getByRole("dialog");
    expect(sheet).toHaveTextContent("Đổi ngày sinh sẽ tạo lại Lá của bạn.");
    expect(sheet).toHaveTextContent("giờ và nơi sinh bị xoá");
    expect(sheet).toHaveTextContent("kết quả Hợp gu tạo từ ngày cũ bị xoá");
    // AC14 (Codex r54 P3): invites not yet accepted stop working, even if the link was opened.
    expect(sheet).toHaveTextContent("lời mời Hợp gu bạn đã gửi mà chưa được chấp nhận sẽ ngừng hoạt động");
    expect(sheet).toHaveTextContent("note đã lưu và link đã chia sẻ");
    await user.click(within(sheet).getByRole("button", { name: "Giữ như cũ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(row);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Đổi ngày sinh" }));
    expect(await screen.findByRole("heading", { name: "Trang sửa ngày" })).toBeInTheDocument();
  });

  it("opens the full-deletion sheet when the date editor sends a minor here", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[{ pathname: "/profile", state: { confirmDelete: true } }]}>
          <ProfilePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("dialog")).toHaveTextContent("Xoá hồ sơ sinh, mọi bản đọc");
  });
});
