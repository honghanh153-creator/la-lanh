import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  claimOwner,
  getBirthSupplement,
  getSession,
  listRadarInvites,
  OWNER_SESSION_EPOCH_KEY,
  SESSION_EPOCH_KEY,
} from "../../shared/api/client";
import { requestQuickHide } from "../../shared/privacy/quickHide";
import { BirthDatePage } from "../birth/BirthDatePage";
import { RadarStartPage } from "../radar/RadarStartPage";

vi.mock("../../shared/privacy/quickHideFlag", () => ({ quickHideOn: () => true, QUICK_HIDE_ON: false }));
vi.mock("../../shared/api/client", async (loadOriginal) => {
  const actual = await loadOriginal<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    claimOwner: vi.fn(),
    getBirthSupplement: vi.fn(),
    getSession: vi.fn(),
    listRadarInvites: vi.fn(),
  };
});

function inRouter(page: React.ReactElement) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

// US-28 AC-CN05 for the screens beyond Tarot: what is typed is gone after Che nhanh (the clearer
// alone, without leaving the page, so the test sees the emptied state itself).
describe("Che nhanh empties the other screens with typed words", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    sessionStorage.setItem(SESSION_EPOCH_KEY, "session-a");
    sessionStorage.setItem(OWNER_SESSION_EPOCH_KEY, "session-a");
    sessionStorage.setItem("la-lanh-owner-session-until-v1", "2100-01-01T00:00:00Z");
    vi.mocked(getSession).mockResolvedValue({
      csrf_token: "csrf", expires_at: "2026-10-01T00:00:00Z", onboarding_status: "birth_pending",
      resumed: true, session_epoch: "session-a", state: "active",
    });
    vi.mocked(claimOwner).mockResolvedValue({
      expires_at: "2026-10-01T00:00:00Z", principal_id: "00000000-0000-4000-8000-000000000001", resumed: true,
    });
    vi.mocked(listRadarInvites).mockResolvedValue([]);
    vi.mocked(getBirthSupplement).mockResolvedValue({
      profile_id: "00000000-0000-4000-8000-0000000000aa", profile_level: 1, time_precision: "unknown",
      birth_time_mode: "unknown", approx_window: null, place_display_name: null, timezone_id: null,
    });
  });

  it("birth date page: day, month and year", async () => {
    const user = userEvent.setup();
    inRouter(<BirthDatePage />);
    const day = await screen.findByRole("textbox", { name: "Ngày" });
    await user.type(day, "17");
    await user.type(screen.getByRole("textbox", { name: "Tháng" }), "05");
    expect(day).toHaveValue("17");
    act(() => requestQuickHide());
    expect(screen.getByRole("textbox", { name: "Ngày" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Tháng" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Che nhanh" })).toBeInTheDocument();
  });

  it("radar invite page: the name typed for the other person", async () => {
    const user = userEvent.setup();
    inRouter(<RadarStartPage />);
    const name = await screen.findByLabelText("Tên gọi của người ấy");
    await user.type(name, "canary-ten-7731");
    expect(name).toHaveValue("canary-ten-7731");
    act(() => requestQuickHide());
    expect(screen.getByLabelText("Tên gọi của người ấy")).toHaveValue("");
    expect(document.body.textContent).not.toContain("canary-ten-7731");
  });
});
