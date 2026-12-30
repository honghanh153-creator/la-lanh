import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUICK_HIDE_EVENT } from "../../shared/privacy/quickHide";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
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

  describe("a save still being drawn when the backpack is cleared (AC-B27–B29)", () => {
    const deferred = () => {
      let resolve!: (file: File) => void;
      const promise = new Promise<File>((r) => {
        resolve = r;
      });
      return { promise, resolve };
    };
    const start = async (items: Parameters<typeof ReceiptSection>[0]["items"] = ["exam"]) => {
      const user = userEvent.setup();
      const pending = deferred();
      raster.svgToPngFile.mockReturnValueOnce(pending.promise);
      const createUrl = vi.fn(() => "blob:x");
      URL.createObjectURL = createUrl;
      URL.revokeObjectURL = vi.fn();
      const clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
      const view = render(<ReceiptSection items={items} weight="light" />);
      await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
      await user.click(screen.getByRole("button", { name: /^Kỳ thi/ }));
      await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.save"] }));
      expect(raster.svgToPngFile).toHaveBeenCalledTimes(1);
      return { ...view, pending, createUrl, clicks, user };
    };
    const finish = async (pending: ReturnType<typeof deferred>) => {
      await act(async () => {
        pending.resolve(new File(["x"], "la-lanh-hoa-don.png", { type: "image/png" }));
        await pending.promise;
      });
    };

    it.each([
      ["Che nhanh", () => window.dispatchEvent(new CustomEvent(QUICK_HIDE_EVENT))],
      ["personal data cleared", () => window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT))],
      ["page left (pagehide)", () => window.dispatchEvent(new Event("pagehide"))],
      ["back or forward (popstate)", () => window.dispatchEvent(new Event("popstate"))],
    ])("delivers nothing after %s", async (_name, trigger) => {
      const { pending, createUrl, clicks } = await start();
      act(() => {
        trigger();
      });
      await finish(pending);
      expect(createUrl).not.toHaveBeenCalled();
      expect(clicks).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("delivers nothing after the section is removed", async () => {
      const { pending, createUrl, clicks, unmount } = await start();
      unmount();
      await finish(pending);
      expect(createUrl).not.toHaveBeenCalled();
      expect(clicks).not.toHaveBeenCalled();
    });

    it("delivers nothing when the picture changed while it was being drawn", async () => {
      const { pending, createUrl, clicks, user } = await start();
      await user.click(screen.getByRole("button", { name: /^Kỳ thi/ }));
      await finish(pending);
      expect(createUrl).not.toHaveBeenCalled();
      expect(clicks).not.toHaveBeenCalled();
    });

    it("does not show a failure for a save that no longer counts", async () => {
      raster.svgToPngFile.mockReset();
      const user = userEvent.setup();
      let fail!: (error: Error) => void;
      raster.svgToPngFile.mockReturnValueOnce(new Promise<File>((_, reject) => (fail = reject)));
      render(<ReceiptSection items={["exam"]} weight="light" />);
      await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.open"] }));
      await user.click(screen.getByRole("button", { name: BACKPACK_COPY["web.backpack.ui.receipt.save"] }));
      act(() => {
        window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
      });
      await act(async () => {
        fail(new Error("late"));
        await Promise.resolve();
      });
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("still delivers a save nothing interrupted", async () => {
      const { pending, createUrl, clicks } = await start();
      await finish(pending);
      expect(createUrl).toHaveBeenCalledTimes(1);
      expect(clicks).toHaveBeenCalledTimes(1);
    });
  });
});
