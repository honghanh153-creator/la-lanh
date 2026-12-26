import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReceiptSection } from "./ReceiptSection";
import { BACKPACK_COPY } from "./copy";

const raster = vi.hoisted(() => ({
  svgToPngFile: vi.fn((_svg: string, _w: number, _h: number, name: string) => Promise.resolve(new File(["x"], name, { type: "image/png" }))),
  clearShareRasterCache: vi.fn(),
}));
vi.mock("../card/shareRaster", () => ({
  svgDataUrl: (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`,
  svgToPngFile: raster.svgToPngFile,
  clearShareRasterCache: raster.clearShareRasterCache,
}));
vi.mock("../card/shareFonts", () => ({ cachedShareFontCss: () => "", loadShareFontCss: () => Promise.resolve("") }));

afterEach(() => vi.clearAllMocks());

describe("US-29 ReceiptSection (AC-B31)", () => {
  it("is closed until the reader asks, then previews the general lines with a warning", async () => {
    const user = userEvent.setup();
    const { container } = render(<ReceiptSection items={["coursework"]} weight="heavy" />);
    expect(container.querySelector("img")).toBeNull();
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toContain("HÓA ĐƠN HÔM NAY");
    expect(img.getAttribute("alt")?.toLocaleLowerCase("vi-VN")).not.toContain("đồ án");
    expect(screen.getByText(BACKPACK_COPY["web.backpack.ui.receipt.warning"])).toBeTruthy();
  });

  it("adds the item line only when switched on, and removes it when switched off", async () => {
    const user = userEvent.setup();
    const { container } = render(<ReceiptSection items={["coursework"]} weight="heavy" />);
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
    const toggle = screen.getByRole("button", { name: "Đồ án ..... nặng" });
    await user.click(toggle);
    expect(container.querySelector("img")?.getAttribute("alt")).toContain("Đồ án ..... nặng");
    await user.click(toggle);
    expect(container.querySelector("img")?.getAttribute("alt")).not.toContain("Đồ án");
  });

  it("saves under the fixed name, on the device, and clears the picture cache when it goes away", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const { unmount } = render(<ReceiptSection items={["exam"]} weight="light" />);
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.save"] }));
    expect(raster.svgToPngFile).toHaveBeenCalledWith(expect.any(String), 1080, 1350, "la-lanh-hoa-don.png");
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    unmount();
    expect(raster.clearShareRasterCache).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("says so when the picture cannot be made", async () => {
    const user = userEvent.setup();
    raster.svgToPngFile.mockRejectedValueOnce(new Error("no canvas"));
    render(<ReceiptSection items={["exam"]} weight="light" />);
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
    await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.save"] }));
    expect((await screen.findByRole("status")).textContent).toBe(BACKPACK_COPY["web.backpack.ui.receipt.failed"]);
  });
});
