import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  FAMILY_SAFETY_EXIT_LINE,
  LAU_STORY,
  NO_ONE_TO_MESSAGE_LINE,
} from "./moneyAndOpeners";
import { MoneyStory } from "./MoneyStory";
import { OpenersWithExit } from "./OpenersWithExit";

describe("MoneyStory & OpenersWithExit (S9)", () => {
  it("renders 'Cả nhóm rủ đi lẩu' with 3 non-shaming selectable endings", async () => {
    const user = userEvent.setup();
    render(<MoneyStory />);

    expect(screen.getByText("Cả nhóm rủ đi lẩu")).toBeInTheDocument();
    expect(LAU_STORY.endings).toHaveLength(3);

    for (const ending of LAU_STORY.endings) {
      expect(`${ending.label} ${ending.summary} ${ending.dialogue}`).not.toMatch(
        /keo kiệt|bủn xỉn|lạc quẻ|không hòa đồng/i,
      );
      await user.click(screen.getByRole("button", { name: ending.label }));
      expect(screen.getByText(ending.summary)).toBeInTheDocument();
    }
  });

  it("shows exact family safety exit line and hides family templates when skipped", async () => {
    const user = userEvent.setup();
    render(<OpenersWithExit />);

    expect(screen.getByText(FAMILY_SAFETY_EXIT_LINE)).toBeInTheDocument();
    expect(screen.getByText("Nói với bố mẹ về áp lực điểm")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Bỏ qua mục nói với nhà" }));
    expect(screen.queryByText("Nói với bố mẹ về áp lực điểm")).not.toBeInTheDocument();
  });

  it("shows exact 'Không có ai để nhắn lúc này' line with situation-specific support", async () => {
    const user = userEvent.setup();
    render(<OpenersWithExit />);

    await user.click(screen.getByRole("button", { name: "Không có ai để gửi lúc này" }));
    expect(screen.getByText(NO_ONE_TO_MESSAGE_LINE)).toBeInTheDocument();
    expect(screen.getByText(/Phòng công tác sinh viên/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Người đi làm" }));
    expect(screen.getByText(/Bộ phận nhân sự/i)).toBeInTheDocument();
  });

  it("copies opener template via navigator.clipboard with inline feedback", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<OpenersWithExit />);
    const copyButtons = screen.getAllByRole("button", { name: "Chép" });
    await user.click(copyButtons[0]);

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("Đã chép lời mở. Bạn tự dán vào ứng dụng nhắn tin nhé."),
    ).toBeInTheDocument();
  });

  it("falls back gracefully when clipboard write fails", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });

    render(<OpenersWithExit />);
    const copyButtons = screen.getAllByRole("button", { name: "Chép" });
    await user.click(copyButtons[0]);

    expect(
      screen.getByText("Chưa chép tự động được. Bạn giữ chọn đoạn chữ để chép nhé."),
    ).toBeInTheDocument();
  });
});
