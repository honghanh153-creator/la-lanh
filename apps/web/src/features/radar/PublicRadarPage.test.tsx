import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { acceptRadarInviteWithDate, ApiProblem, getPublicRadarInvite, getRadarConsentOptions } from "../../shared/api/client";
import { PublicRadarPage } from "./PublicRadarPage";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, getPublicRadarInvite: vi.fn(), getRadarConsentOptions: vi.fn(), acceptRadarInviteWithDate: vi.fn() };
});

const invite = {
  request_id: "request-1",
  context: "coworker",
  voice: "straight_warm",
  expires_at: "2026-09-27T00:00:00Z",
  consent_version: "radar-pair-v1",
  requires_exact_birth_profile: false,
  privacy_note: "private",
} as const;

const WEEKLY_OPTIN = "Giữ ngày sinh của tôi, đã mã hoá, tối đa 90 ngày để hai bạn xem phần mỗi tuần. Tôi xoá được bất cứ lúc nào.";

// Test stand-ins: the real sentences are owner-only and come from the server once approved.
const ONE_FIELD = {
  invite_first: true,
  sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
  authorized_input_version: "radar-authorized-input-v2",
  date_consent_version: "radar-pair-date-v1",
};

function renderInvite(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={["/radar/i/token"]}>
      <Routes><Route element={<PublicRadarPage />} path="/radar/i/:token" /><Route element={<p>receipt page</p>} path="/radar/receipt" /></Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

describe("PublicRadarPage", () => {
  beforeEach(() => {
    vi.mocked(getRadarConsentOptions).mockResolvedValue({ invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1" });
  });

  // AL1: the one-field invite shows only with the server switch on and every sentence owner-approved.
  it("asks only for the recipient's own birth date when the one-field invite is live", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue(invite);
    vi.mocked(getRadarConsentOptions).mockResolvedValue({
      invite_first: true,
      // Test stand-ins: the real sentences are owner-only and come from the server once approved.
      sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
      authorized_input_version: "radar-authorized-input-v2",
      date_consent_version: "radar-pair-date-v1",
    });
    vi.mocked(acceptRadarInviteWithDate).mockResolvedValue({} as Awaited<ReturnType<typeof acceptRadarInviteWithDate>>);
    const user = userEvent.setup();
    renderInvite();

    expect(await screen.findByRole("heading", { name: "Tiêu đề." })).toBeInTheDocument();
    expect(screen.getByText("Câu từ chối.")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(3);
    const submit = screen.getByRole("button", { name: /Đồng ý & bật Radar/ });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText("Ngày sinh của bạn — ngày"), "21");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — tháng"), "07");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — năm"), "1996");
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Câu đồng ý." }));
    await user.click(submit);

    await waitFor(() => expect(acceptRadarInviteWithDate).toHaveBeenCalledWith("request-1", expect.stringMatching(/^1996-07-\d{2}$/), "radar-pair-date-v1", false));
    expect(await screen.findByText("receipt page")).toBeInTheDocument();
    // No weekly offer from the server: no second box, nothing kept.
    expect(screen.queryByRole("checkbox", { name: WEEKLY_OPTIN })).not.toBeInTheDocument();
  });

  // Item AV (default AV3): with the weekly switch off the AR1 box stays hidden, even if a stale preview offers it.
  it("hides the weekly box while the weekly switch is off", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue({ ...invite, weekly_offer: true });
    vi.mocked(getRadarConsentOptions).mockResolvedValue({
      invite_first: true,
      sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
      authorized_input_version: "radar-authorized-input-v2",
      date_consent_version: "radar-pair-date-v1",
      weekly: false,
      weekly_sentences: {},
    });
    renderInvite();

    expect(await screen.findByRole("checkbox", { name: "Câu đồng ý." })).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  });

  // Codex auto-1 on #830: the AV1 line ("Thân bài." here) points at the weekly box, so it never shows without that box.
  // Without the box the page shows AP2's "not stored" line once approved under its own id ("Không lưu." here), else no line.
  it.each([
    ["the weekly switch is off", { weekly: false, weekly_sentences: {} }, true],
    ["the sender has no room left", { weekly: true, weekly_sentences: { "recipient-optin": WEEKLY_OPTIN } }, false],
    ["the box sentence is missing", { weekly: true, weekly_sentences: {} }, true],
    ["the server has no weekly fields", {}, true],
  ])("never shows the line about the box when %s", async (_, weekly, offer) => {
    for (const noBox of [undefined, "Không lưu."]) {
      vi.mocked(getPublicRadarInvite).mockResolvedValue({ ...invite, weekly_offer: offer });
      const sentences = noBox ? { ...ONE_FIELD.sentences, "recipient-body-no-box": noBox } : ONE_FIELD.sentences;
      vi.mocked(getRadarConsentOptions).mockResolvedValue({ ...ONE_FIELD, sentences, ...weekly });
      const view = renderInvite();

      expect(await screen.findByRole("heading", { name: "Tiêu đề." })).toBeInTheDocument();
      expect(screen.queryByText("Thân bài.")).not.toBeInTheDocument();
      if (noBox) expect(screen.getByText(noBox)).toBeInTheDocument();
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);
      view.unmount();
    }
  });

  // Owner AR1 (21.11.2026): the recipient's own weekly box, word for word, separate and unticked; only a tick keeps the date.
  it.each([
    [false, false],
    [true, true],
  ])("offers the separate weekly box unticked and sends keep_weekly only when ticked (tick=%s)", async (tick, kept) => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue({ ...invite, weekly_offer: true });
    vi.mocked(getRadarConsentOptions).mockResolvedValue({
      invite_first: true,
      sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-body-no-box": "Không lưu.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
      authorized_input_version: "radar-authorized-input-v2",
      date_consent_version: "radar-pair-date-v1",
      weekly: true,
      weekly_sentences: { "recipient-optin": WEEKLY_OPTIN },
    });
    vi.mocked(acceptRadarInviteWithDate).mockResolvedValue({} as Awaited<ReturnType<typeof acceptRadarInviteWithDate>>);
    const user = userEvent.setup();
    renderInvite();

    const box = await screen.findByRole("checkbox", { name: WEEKLY_OPTIN });
    // With the box on the page, the AV1 line that points at it shows, and the "not stored" line does not.
    expect(screen.getByText("Thân bài.")).toBeInTheDocument();
    expect(screen.queryByText("Không lưu.")).not.toBeInTheDocument();
    expect(box).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Câu đồng ý." })).not.toBeChecked();
    await user.type(screen.getByLabelText("Ngày sinh của bạn — ngày"), "21");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — tháng"), "07");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — năm"), "1996");
    await user.click(screen.getByRole("checkbox", { name: "Câu đồng ý." }));
    // The weekly box alone never enables the result, and the consent tick never ticks it.
    expect(box).not.toBeChecked();
    if (tick) await user.click(box);
    await user.click(screen.getByRole("button", { name: /Đồng ý & bật Radar/ }));

    await waitFor(() => expect(acceptRadarInviteWithDate).toHaveBeenCalledWith("request-1", expect.stringMatching(/^1996-07-\d{2}$/), "radar-pair-date-v1", kept));
  });

  it("clears the typed date and the consent tick when the link turns out to be another request", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue(invite);
    vi.mocked(getRadarConsentOptions).mockResolvedValue(ONE_FIELD);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    renderInvite(queryClient);

    await user.type(await screen.findByLabelText("Ngày sinh của bạn — ngày"), "21");
    await user.click(screen.getByRole("checkbox", { name: "Câu đồng ý." }));
    expect(screen.getByRole("checkbox", { name: "Câu đồng ý." })).toBeChecked();

    act(() => { queryClient.setQueryData(["public-radar", "token"], { ...invite, request_id: "request-2" }); });

    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Câu đồng ý." })).not.toBeChecked());
    expect(screen.getByLabelText("Ngày sinh của bạn — ngày")).toHaveValue("");
  });

  async function submitOneField(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText("Ngày sinh của bạn — ngày"), "21");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — tháng"), "07");
    await user.type(screen.getByLabelText("Ngày sinh của bạn — năm"), "1996");
    await user.click(screen.getByRole("checkbox", { name: "Câu đồng ý." }));
    await user.click(screen.getByRole("button", { name: /Đồng ý & bật Radar/ }));
  }

  it("does not claim nothing was recorded when the outcome of accepting is unknown", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue(invite);
    vi.mocked(getRadarConsentOptions).mockResolvedValue(ONE_FIELD);
    vi.mocked(acceptRadarInviteWithDate).mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    renderInvite();
    await submitOneField(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Có thể lời đồng ý của bạn đã được ghi lại");
    expect(alert).not.toHaveTextContent(/consent|chưa được ghi/i);

    // Checking again reloads the link: a used link shows the page where the result can be withdrawn.
    vi.mocked(getPublicRadarInvite).mockRejectedValue(new ApiProblem(404, "RADAR_NOT_FOUND", "gone"));
    await user.click(screen.getByRole("button", { name: "Kiểm tra lại" }));
    expect(await screen.findByRole("button", { name: "Rút chart khỏi kết quả" })).toBeInTheDocument();
  });

  it("says nothing was recorded only when the server refused the request", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue(invite);
    vi.mocked(getRadarConsentOptions).mockResolvedValue(ONE_FIELD);
    vi.mocked(acceptRadarInviteWithDate).mockRejectedValue(new ApiProblem(404, "RADAR_NOT_FOUND", "gone"));
    const user = userEvent.setup();
    renderInvite();
    await submitOneField(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Lời đồng ý của bạn chưa được ghi lại");
    expect(alert).not.toHaveTextContent(/consent/i);
  });

  it("keeps the current invite page while the one-field invite is off", async () => {
    vi.mocked(getPublicRadarInvite).mockResolvedValue(invite);
    renderInvite();
    expect(await screen.findByRole("link", { name: /Xem mình cần làm gì/ })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("shows purpose and privacy before collecting any recipient data", async () => {
    // An older API may still send the sender's private label; the page must never show it (issue #95).
    const staleInvite = {
      request_id: "request-1",
      recipient_label: "CanaryNhanRieng7f3a",
      context: "crush",
      voice: "straight_warm",
      expires_at: "2026-09-27T00:00:00Z",
      consent_version: "radar-pair-v1",
      requires_exact_birth_profile: true,
      privacy_note: "private",
    } as const;
    vi.mocked(getPublicRadarInvite).mockResolvedValue(staleInvite);
    const { container } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/radar/i/token"]}>
        <Routes><Route element={<PublicRadarPage />} path="/radar/i/:token" /></Routes>
      </MemoryRouter>
    </QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: "Hai bạn hợp nhau ở điểm nào? Mở ra xem cùng nhau nhé." })).toBeInTheDocument();
    expect(container).not.toHaveTextContent("CanaryNhanRieng7f3a");
    expect(screen.getByText("Dữ liệu sinh không được trao đổi")).toBeInTheDocument();
    expect(screen.getByText("Bạn quyết định riêng cho lần này")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Tiến độ Radar" })).toBeInTheDocument();
    expect(screen.getByText("Bắt đầu").closest('[aria-current="step"]')).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
