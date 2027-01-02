import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  CAPTION_SCENES,
  DIFFERENT_CAPTIONS_REVEAL_LINE,
  renderCaptionSceneArt,
} from "./captionScenes";
import { buildCaptionResultSvg, CAPTION_RESULT_FILENAME } from "./captionSvg";
import { DifferentCaptions } from "./DifferentCaptions";

describe("DifferentCaptions (S6)", () => {
  it("has 5 fictional pixel SVG scenes using zero <image> elements", () => {
    expect(CAPTION_SCENES).toHaveLength(5);
    for (const scene of CAPTION_SCENES) {
      expect(scene.options).toHaveLength(3);
      const art = renderCaptionSceneArt(scene.id);
      expect(art).toContain("<rect");
      expect(art).not.toContain("<image");
    }
  });

  it("shows cover screen before each player turn and when pressing Quay lại", async () => {
    const user = userEvent.setup();
    render(<DifferentCaptions />);

    expect(screen.getByText("Chuyền máy cho Người 1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình là Người 1" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[0] }));

    expect(screen.getByText("Chuyền máy cho Người 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình là Người 2" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[1] }));

    expect(screen.getByText(DIFFERENT_CAPTIONS_REVEAL_LINE)).toBeInTheDocument();
    expect(screen.queryByText(/điểm hiểu nhau|\d+%/i)).not.toBeInTheDocument();

    // Quay lại immediately returns to cover screen
    await user.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.getByText("Chuyền máy cho Người 1")).toBeInTheDocument();
  });

  it("blocks result image without revealing who declined when 1 player declines", async () => {
    const user = userEvent.setup();
    render(<DifferentCaptions />);

    await user.click(screen.getByRole("button", { name: "Mình là Người 1" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[0] }));
    await user.click(screen.getByRole("button", { name: "Mình là Người 2" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[2] }));

    await user.click(screen.getByRole("button", { name: "Lưu ảnh kết quả" }));
    // Player 1 declines
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Không đồng ý" }));

    // Still asks Player 2 behind cover screen
    expect(screen.getByText("Chuyền máy cho Người 2 xác nhận")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    const status = screen.getByRole("status").textContent ?? "";
    expect(status).toContain("Không tạo ảnh lần này vì chưa có đủ sự đồng ý của cả hai.");
    expect(status).not.toMatch(/người 1|người 2/i);
    expect(screen.queryByRole("button", { name: "Tải ảnh" })).not.toBeInTheDocument();
  });

  it("generates clean SVG without scores or storage when both players consent", async () => {
    const user = userEvent.setup();
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    render(<DifferentCaptions />);
    await user.click(screen.getByRole("button", { name: "Mình là Người 1" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[0] }));
    await user.click(screen.getByRole("button", { name: "Mình là Người 2" }));
    await user.click(screen.getByRole("button", { name: CAPTION_SCENES[0].options[1] }));

    await user.click(screen.getByRole("button", { name: "Lưu ảnh kết quả" }));
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    expect(screen.getByRole("button", { name: "Tải ảnh" })).toBeInTheDocument();
    expect(CAPTION_RESULT_FILENAME).toBe("la-lanh-phu-de.svg");

    const svg = buildCaptionResultSvg(
      CAPTION_SCENES[0],
      CAPTION_SCENES[0].options[0],
      CAPTION_SCENES[0].options[1],
    );
    expect(svg).not.toContain("<image");
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:\/\//i);
    expect(svg).not.toMatch(/điểm hiểu nhau/i);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });
});
