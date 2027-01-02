import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getBirthProfile, getDailyNote, type BirthReveal, type DailyNote } from "../../shared/api/client";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { BirthCardPage } from "./BirthCardPage";
import { INTERRUPTIONS, pendingPng, watchDelivery } from "./saveGuardTestKit";

const raster = vi.hoisted(() => ({ svgToPngFile: vi.fn() }));

vi.mock("../../shared/api/client", async (original) => ({
  ...await original<typeof import("../../shared/api/client")>(),
  getBirthProfile: vi.fn(),
  getDailyNote: vi.fn(),
}));
vi.mock("./shareFonts", () => ({ cachedShareFontCss: () => "", loadShareFontCss: () => Promise.resolve("") }));
vi.mock("./shareRaster", async (original) => ({
  ...await original<typeof import("./shareRaster")>(),
  rasterizeSvg: vi.fn(() => Promise.resolve(new Blob(["png"], { type: "image/png" }))),
  svgToPngFile: raster.svgToPngFile,
}));

const profile = {
  birth_date: "1996-06-01",
  calculation: { status: "certain", sign: "gemini", candidates: ["gemini"] },
  calculation_kind: "date_only_sun",
  created_at: "2026-10-10T00:00:00Z",
  profile_id: "00000000-0000-4000-8000-0000000000aa",
  resumed: false,
  snapshot_id: "00000000-0000-4000-8000-0000000000bb",
} as unknown as BirthReveal;

const note = { persona_label: "Lanh", persona_mode: "vibe", title: "Note" } as unknown as DailyNote;

describe("BirthCardPage", () => {
  it("renders a sticker-style Lá Khai Sinh preview without any birth data", async () => {
    vi.mocked(getBirthProfile).mockResolvedValue(profile);
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const { container } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><BirthCardPage /></MemoryRouter>
    </QueryClientProvider>);

    expect(screen.getByRole("status")).toHaveTextContent("Lá đang vẽ thẻ của bạn…");
    const image = await screen.findByRole("img", { name: /Mặt Trời Song Tử · Khí/ });
    fireEvent.load(image);
    expect(screen.getByRole("heading", { name: "Lá Khai Sinh · Mặt Trời Song Tử" })).toBeInTheDocument();
    expect(image.getAttribute("alt")).toContain("Lanh");
    expect(screen.getByRole("button", { name: /Tải PNG/ })).toBeEnabled();

    const svg = decodeURIComponent(image.getAttribute("src") ?? "");
    for (const output of [container.innerHTML, svg]) {
      for (const secret of ["1996", "06-01", profile.profile_id, profile.snapshot_id, "Chất"]) expect(output).not.toContain(secret);
    }
  });
});

describe.each(["Chia sẻ", "Tải PNG"])("a \"%s\" still being drawn (#1575)", (label) => {
  let delivery: ReturnType<typeof watchDelivery> | undefined;
  afterEach(() => delivery?.restore());

  async function start() {
    const user = userEvent.setup();
    delivery = watchDelivery();
    const pending = pendingPng();
    raster.svgToPngFile.mockReset();
    raster.svgToPngFile.mockReturnValue(pending.promise);
    vi.mocked(getBirthProfile).mockResolvedValue(profile);
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><BirthCardPage /></MemoryRouter>
    </QueryClientProvider>);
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
    expect(document.querySelector(".success-message")).toBeNull();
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
    await save.user.click(screen.getByRole("button", { name: "Khung vuông" }));
    await save.pending.finish();
    nothingDelivered(save);
  });

  it("still delivers when nothing interrupts", async () => {
    const save = await start();
    await save.pending.finish();
    expect(save.share.mock.calls.length + save.clicks.mock.calls.length).toBe(1);
  });
});
