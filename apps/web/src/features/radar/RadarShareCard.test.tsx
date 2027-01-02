import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiProblem, createRadarCard, getPublicRadarCard, getRadarConsentOptions, listRadarCards, type RadarResult } from "../../shared/api/client";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { INTERRUPTIONS, pendingPng, watchDelivery } from "../card/saveGuardTestKit";
import { RadarCardPage } from "./RadarCardPage";
import { RadarShareCard } from "./RadarShareCard";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, createRadarCard: vi.fn(), getPublicRadarCard: vi.fn(), getRadarConsentOptions: vi.fn(), listRadarCards: vi.fn(), revokeRadarCard: vi.fn() };
});
const raster = vi.hoisted(() => ({ svgToPngFile: vi.fn() }));
// jsdom cannot fetch bundled fonts or rasterize; render with the system-font fallback.
vi.mock("../card/shareFonts", () => ({ cachedShareFontCss: () => "", loadShareFontCss: () => Promise.resolve("") }));
vi.mock("../card/shareRaster", async (original) => ({
  ...(await original<typeof import("../card/shareRaster")>()),
  rasterizeSvg: vi.fn(() => Promise.resolve(new Blob(["png"], { type: "image/png" }))),
  svgToPngFile: raster.svgToPngFile,
}));

const result = {
  request_id: "r-1",
  recipient_label: "Mèo Hoang",
  context: "crush",
  headline: "Hai bạn dễ bắt chuyện.",
  summary: "",
  pair_signature: { kicker: "Dễ bắt chuyện", headline: "Hai bạn dễ bắt chuyện.", summary: "", tier: { key: "easy", label: "Dễ bắt chuyện" }, areas: [], themes: [] },
  sections: [],
  disclaimer: "",
} as unknown as RadarResult;

function withClient(ui: React.ReactNode) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);
}

const off = { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false };

describe("RadarShareCard (Hợp gu C)", () => {
  it("draws the card without a name unless the owner asks for the first letter", async () => {
    vi.mocked(getRadarConsentOptions).mockResolvedValue(off);
    const user = userEvent.setup();
    withClient(<RadarShareCard result={result} />);

    await user.click(screen.getByRole("button", { name: /Tạo thẻ/ }));
    const image = await screen.findByRole("img");
    expect(image.getAttribute("alt")).toContain("Dễ bắt chuyện");
    expect(image.getAttribute("alt")).toContain("Không kèm ngày / giờ / nơi sinh");
    expect(image.getAttribute("alt")).not.toMatch(/Mèo|Hoang|M\./);
    expect(screen.getByRole("checkbox", { name: "Hiện chữ cái đầu của tên" })).not.toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: "Hiện chữ cái đầu của tên" }));
    expect((await screen.findByRole("img")).getAttribute("alt")).toContain("Bạn × M.");
    expect(screen.getByRole("img").getAttribute("alt")).not.toMatch(/Mèo|Hoang/);
    expect(screen.getByRole("button", { name: /Lưu ảnh/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gửi link xem thẻ/ })).not.toBeInTheDocument();
  });

  it("offers a revocable link only when the server has card links on", async () => {
    vi.mocked(getRadarConsentOptions).mockResolvedValue({ ...off, card_links: true });
    vi.mocked(listRadarCards).mockResolvedValue([]);
    vi.mocked(createRadarCard).mockResolvedValue({ id: "c-1", status: "active", created_at: "2026-11-20T08:00:00Z", expires_at: "2026-11-21T08:00:00Z", share_url: "/radar/the/token" });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn(() => Promise.resolve()) } });
    const user = userEvent.setup();
    withClient(<RadarShareCard result={result} />);

    await user.click(screen.getByRole("button", { name: /Tạo thẻ/ }));
    await user.click(await screen.findByRole("button", { name: /Gửi link xem thẻ/ }));
    expect(createRadarCard).toHaveBeenCalledWith("r-1", false);
    expect(await screen.findByText("Đã chép link xem thẻ. Bạn thu hồi được bất cứ lúc nào.")).toBeInTheDocument();
  });
});

describe("RadarCardPage", () => {
  function renderPage() {
    return withClient(<MemoryRouter initialEntries={["/radar/the/token"]}><Routes><Route element={<RadarCardPage />} path="/radar/the/:token" /></Routes></MemoryRouter>);
  }

  it("shows the shared card", async () => {
    vi.mocked(getPublicRadarCard).mockResolvedValue({ version: "radar-card-v1", context: "coworker", tier: "Dễ làm chung", line: "Hai bạn dễ chia việc.", initial: null });
    renderPage();
    expect((await screen.findByRole("img")).getAttribute("alt")).toContain("Dễ làm chung");
    expect(screen.getByRole("img").getAttribute("alt")).toContain("Đồng nghiệp");
  });

  it("says plainly when the link no longer opens", async () => {
    vi.mocked(getPublicRadarCard).mockRejectedValue(new Error("404"));
    renderPage();
    expect(await screen.findByRole("heading", { name: "Link này không còn mở được." })).toBeInTheDocument();
  });

  it("hides and drops a card it already showed once the server refuses the link", async () => {
    vi.mocked(getPublicRadarCard).mockReset();
    vi.mocked(getPublicRadarCard)
      .mockResolvedValueOnce({ version: "radar-card-v1", context: "coworker", tier: "Dễ làm chung", line: "Hai bạn dễ chia việc.", initial: null })
      .mockRejectedValue(new ApiProblem(404, "NOT_FOUND", "not found"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/radar/the/token"]}><Routes><Route element={<RadarCardPage />} path="/radar/the/:token" /></Routes></MemoryRouter></QueryClientProvider>);
    expect((await screen.findByRole("img")).getAttribute("alt")).toContain("Dễ làm chung");

    // The owner revokes the link elsewhere; the open page asks again and gets the not-found.
    await act(() => client.refetchQueries({ queryKey: ["public-radar-card", "token"] }));
    expect(await screen.findByRole("heading", { name: "Link này không còn mở được." })).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await waitFor(() => expect(client.getQueryData(["public-radar-card", "token"])).toBeUndefined());

    // It stays closed and does not ask again.
    const calls = vi.mocked(getPublicRadarCard).mock.calls.length;
    await act(() => client.refetchQueries({ queryKey: ["public-radar-card", "token"] }));
    expect(vi.mocked(getPublicRadarCard).mock.calls.length).toBe(calls);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe.each(["Lưu ảnh"])("a \"%s\" still being drawn (#1575)", (label) => {
  let delivery: ReturnType<typeof watchDelivery> | undefined;
  afterEach(() => delivery?.restore());

  async function start() {
    const user = userEvent.setup();
    delivery = watchDelivery();
    const pending = pendingPng();
    raster.svgToPngFile.mockReset();
    raster.svgToPngFile.mockReturnValue(pending.promise);
    vi.mocked(getRadarConsentOptions).mockResolvedValue(off);
    const view = withClient(<RadarShareCard result={result} />);
    await user.click(screen.getByRole("button", { name: /Tạo thẻ/ }));
    const button = await screen.findByRole("button", { name: new RegExp(label) });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(raster.svgToPngFile).toHaveBeenCalledTimes(1);
    return { user, pending, unmount: view.unmount, ...delivery };
  }
  const nothingDelivered = (d: ReturnType<typeof watchDelivery>) => {
    expect(d.createUrl).not.toHaveBeenCalled();
    expect(d.clicks).not.toHaveBeenCalled();
    expect(d.share).not.toHaveBeenCalled();
    expect(document.querySelector(".matching-message")).toBeNull();
  };

  it.each(INTERRUPTIONS)("delivers nothing and says nothing after %s", async (_name, interrupt) => {
    const save = await start();
    act(() => interrupt(save.unmount));
    await save.pending.finish();
    nothingDelivered(save);
  });

  it("shows no error when a void save fails", async () => {
    const save = await start();
    act(() => {
      window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
    });
    await save.pending.fail();
    nothingDelivered(save);
  });

  it("delivers nothing when the picture changed while it was being drawn", async () => {
    const save = await start();
    await save.user.click(screen.getByRole("checkbox", { name: "Hiện chữ cái đầu của tên" }));
    await save.pending.finish();
    nothingDelivered(save);
  });

  it("still delivers when nothing interrupts", async () => {
    const save = await start();
    await save.pending.finish();
    expect(save.share.mock.calls.length + save.clicks.mock.calls.length).toBe(1);
  });
});
