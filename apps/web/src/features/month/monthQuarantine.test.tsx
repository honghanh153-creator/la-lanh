import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  askMonth,
  getMonthStatus,
  getMonthWindow,
  listSavedMonthAnswers,
  type MonthAnswer,
  type MonthAnswerResult,
} from "../../shared/api/client";
import { isChartDerivedRead } from "../../shared/storage/chartQuarantineGate";
import { clearChartDerivedData } from "../../shared/storage/clearChartDerivedData";
import { MonthAskPage } from "./MonthAskPage";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    askMonth: vi.fn(),
    getMonthStatus: vi.fn(),
    getMonthWindow: vi.fn(),
    listSavedMonthAnswers: vi.fn(),
  };
});

const OLD_ANSWER: MonthAnswer = {
  month: "2026-11",
  topic: "work",
  topic_label: "Công việc",
  preset: null,
  question: null,
  tip: null,
  theme: "Câu của lá số cũ.",
  act: "Việc của lá số cũ.",
  say: "Lời của lá số cũ.",
  basis: { line: "Dựa vào: lá số cũ.", detail: "Chi tiết lá số cũ." },
  disclaimer: "Đây là một góc nhìn để bạn tự quyết, không phải điều chắc chắn sẽ xảy ra.",
  answer_key: "0123456789abcdef0123456789abcdef",
};

const never = <T,>() => new Promise<T>(() => undefined);

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MonthAskPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

// Codex auto-2 on PR #797: the month answer and its date window are computed from the chart, so a
// chart change must hold the request, withdraw what is on screen and drop late results.
describe("Hỏi về tháng này while the chart changes (US-23 + US-25)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(getMonthStatus).mockResolvedValue({ available: true, month: "2026-11", presets: [] });
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([]);
  });

  it("holds the answer request behind the chart quarantine gate", () => {
    expect(isChartDerivedRead("/month/answers", "POST")).toBe(true);
    // Saving sends no chart content back; the server checks the key against the current chart.
    expect(isChartDerivedRead("/month/saved", "POST")).toBe(false);
    expect(isChartDerivedRead("/month/saved/abc", "DELETE")).toBe(false);
  });

  it("withdraws the shown answer and its date window when the chart data is cleared", async () => {
    const user = userEvent.setup();
    vi.mocked(askMonth).mockResolvedValueOnce({ status: "answered", answer: OLD_ANSWER }).mockReturnValue(never());
    vi.mocked(getMonthWindow).mockResolvedValue({
      found: true,
      start: "2026-11-24",
      end: "2026-11-26",
      basis: "Dựa vào: lá số cũ.",
      line: "Khoảng của lá số cũ.",
    });
    const client = renderPage();
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(OLD_ANSWER.theme);
    await user.click(screen.getByRole("button", { name: /Xem lúc nào dễ hơn/ }));
    await screen.findByText(/24\.11 – 26\.11/);

    await act(async () => {
      void clearChartDerivedData(client);
      await Promise.resolve();
    });

    await waitFor(() => expect(screen.queryByText(OLD_ANSWER.theme)).toBeNull());
    expect(screen.queryByText(/24\.11/)).toBeNull();
    expect(screen.queryByText("Khoảng của lá số cũ.")).toBeNull();
    expect(document.body.textContent).not.toContain("lá số cũ");
  });

  it("drops an answer that arrives after the chart data was cleared", async () => {
    const user = userEvent.setup();
    let finish: (result: MonthAnswerResult) => void = () => undefined;
    vi.mocked(askMonth)
      .mockReturnValueOnce(new Promise<MonthAnswerResult>((resolve) => { finish = resolve; }))
      .mockReturnValue(never());
    const client = renderPage();
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await waitFor(() => expect(askMonth).toHaveBeenCalledTimes(1));

    await act(async () => {
      void clearChartDerivedData(client);
      await Promise.resolve();
    });
    await act(async () => {
      finish({ status: "answered", answer: OLD_ANSWER });
      await Promise.resolve();
    });

    expect(screen.queryByText(OLD_ANSWER.theme)).toBeNull();
    expect(document.body.textContent).not.toContain("lá số cũ");
  });
});
