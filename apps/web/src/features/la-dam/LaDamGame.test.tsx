import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LA_DAM_CARDS, LA_DAM_O1_OPENING, LA_DAM_UNDERAGE_MESSAGE } from "./cards";
import { LaDamGame } from "./LaDamGame";
import { buildLaDamSummarySvg, LA_DAM_SUMMARY_FILENAME } from "./summaryCardSvg";

async function advanceThroughAgeAndFence(
  user: ReturnType<typeof userEvent.setup>,
  playerCount = 2,
): Promise<void> {
  await user.click(screen.getByRole("button", { name: "Đúng" }));
  await user.click(screen.getByRole("button", { name: "Bắt đầu rào chủ đề" }));
  for (let index = 0; index < playerCount; index += 1) {
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    const nextButtonName =
      index + 1 < playerCount ? "Xong, che màn hình" : "Xong, vào ván chơi";
    await user.click(screen.getByRole("button", { name: nextButtonName }));
  }
}

describe("LaDamGame (S8)", () => {
  it("shows verbatim O1 line and exits politely when under 18", async () => {
    const user = userEvent.setup();
    render(<LaDamGame initialPlayerCount={2} />);

    expect(screen.getByText(LA_DAM_O1_OPENING)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Không" }));

    expect(screen.getByText(LA_DAM_UNDERAGE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bắt đầu rào chủ đề" })).not.toBeInTheDocument();
  });

  it("shows private cover screen before each player fence turn and keeps Ngoại hình OFF by default", async () => {
    const user = userEvent.setup();
    render(<LaDamGame initialPlayerCount={2} />);

    await user.click(screen.getByRole("button", { name: "Đúng" }));
    await user.click(screen.getByRole("button", { name: "Bắt đầu rào chủ đề" }));

    expect(screen.getByText("Chuyền máy cho người tiếp theo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));

    const appearanceBtn = screen.getByRole("button", { name: /Ngoại hình/i });
    expect(appearanceBtn).toHaveAttribute("aria-pressed", "true");
    expect(appearanceBtn).toBeDisabled();
    expect(appearanceBtn).toHaveTextContent("Đang tắt (mặc định)");

    // Player 1 toggles Tiền off
    const moneyBtn = screen.getByRole("button", { name: /^Tiền/i });
    await user.click(moneyBtn);
    expect(moneyBtn).toHaveAttribute("aria-pressed", "true");

    // Passing to Player 2 shows cover screen and hides Player 1's selection
    await user.click(screen.getByRole("button", { name: "Xong, che màn hình" }));
    expect(screen.getByText("Chuyền máy cho người tiếp theo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));

    expect(screen.getByRole("button", { name: /^Tiền/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("produces identical post-turn DOM and text for [Miễn] and [Xong] with zero Miễn counter", async () => {
    const user = userEvent.setup();

    const first = render(<LaDamGame initialPlayerCount={2} />);
    await advanceThroughAgeAndFence(user, 2);
    expect(screen.getByText(LA_DAM_CARDS[0].text)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xong" }));
    const afterDoneHtml = first.container.innerHTML;
    const afterDoneText = first.container.textContent ?? "";
    first.unmount();

    const second = render(<LaDamGame initialPlayerCount={2} />);
    await advanceThroughAgeAndFence(user, 2);
    expect(screen.getByText(LA_DAM_CARDS[0].text)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Miễn" }));
    const afterExemptHtml = second.container.innerHTML;
    const afterExemptText = second.container.textContent ?? "";

    expect(afterExemptHtml).toBe(afterDoneHtml);
    expect(afterExemptText).toBe(afterDoneText);
    expect(afterExemptText).not.toMatch(/đã miễn|lượt miễn|số lần miễn|\bmiễn:\s*\d/i);
  });

  it("supports deck switching and Đổi thẻ without counting as a completed turn", async () => {
    const user = userEvent.setup();
    render(<LaDamGame initialPlayerCount={2} />);
    await advanceThroughAgeAndFence(user, 2);

    await user.click(screen.getByRole("tab", { name: "Hài" }));
    const firstFunny = LA_DAM_CARDS.find((card) => card.id === "hai-01")!;
    const secondFunny = LA_DAM_CARDS.find((card) => card.id === "hai-02")!;
    expect(screen.getByText(firstFunny.text)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Đổi thẻ" }));
    expect(screen.getByText(secondFunny.text)).toBeInTheDocument();

    // Finish immediately without clicking Xong/Miễn -> 0 turns completed
    await user.click(screen.getByRole("button", { name: "Kết thúc ván" }));
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    expect(screen.getByText("Tối nay hội mình đã lật 0 lá.")).toBeInTheDocument();
  });

  it("blocks summary card without revealing who declined when even 1 player declines", async () => {
    const user = userEvent.setup();
    render(<LaDamGame initialPlayerCount={3} />);
    await advanceThroughAgeAndFence(user, 3);
    await user.click(screen.getByRole("button", { name: "Xong" }));
    await user.click(screen.getByRole("button", { name: "Kết thúc ván" }));

    // Player 1 declines privately
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Không đồng ý" }));

    // Still prompts Player 2 & 3 behind cover screens so nobody infers who declined
    expect(screen.getByText("Chuyền máy cho người tiếp theo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    expect(screen.getByText("Chuyền máy cho người tiếp theo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    expect(screen.getByText("Chưa tạo ảnh lần này")).toBeInTheDocument();
    const bodyText = screen.getByRole("status").textContent ?? "";
    expect(bodyText).not.toMatch(/người\s*\d|bạn thứ|người đầu/i);
    expect(screen.queryByRole("button", { name: "Lưu ảnh 9:16" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Xem trước ảnh tóm tắt Lá Dám")).not.toBeInTheDocument();
  });

  it("generates clean 9:16 SVG with zero personal data or Miễn count when all players consent", async () => {
    const user = userEvent.setup();
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");

    render(<LaDamGame initialPlayerCount={2} />);
    await advanceThroughAgeAndFence(user, 2);
    await user.click(screen.getByRole("button", { name: "Xong" }));
    await user.click(screen.getByRole("button", { name: "Miễn" }));
    await user.click(screen.getByRole("button", { name: "Kết thúc ván" }));

    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));
    await user.click(screen.getByRole("button", { name: "Mình đã cầm máy" }));
    await user.click(screen.getByRole("button", { name: "Đồng ý" }));

    expect(screen.getByText("Ảnh tóm tắt 9:16 đã sẵn sàng")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu ảnh 9:16" })).toBeInTheDocument();
    expect(LA_DAM_SUMMARY_FILENAME).toBe("la-lanh-la-dam.svg");

    const svg = buildLaDamSummarySvg(2);
    expect(svg).toContain('width="1080" height="1920"');
    expect(svg).toContain("LÁ DÁM");
    expect(svg).toContain("Tối nay hội mình đã lật 2 lá.");
    expect(svg).not.toMatch(/miễn/i);
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:\/\//i);
    expect(svg).not.toMatch(/người chơi|người\s*\d/i);

    expect(setItemSpy).not.toHaveBeenCalled();
    expect(getItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
    getItemSpy.mockRestore();
  });
});
