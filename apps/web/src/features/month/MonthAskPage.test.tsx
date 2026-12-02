import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiProblem,
  askMonth,
  deleteSavedMonthAnswer,
  getMonthOverview,
  getMonthStatus,
  getMonthWindow,
  listSavedMonthAnswers,
  saveMonthAnswer,
  type MonthAnswer,
  type MonthPreset,
  type MonthStatus,
} from "../../shared/api/client";
import { MonthAskPage } from "./MonthAskPage";
import { MonthOverviewCard } from "./MonthOverviewCard";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    askMonth: vi.fn(),
    deleteSavedMonthAnswer: vi.fn(),
    getMonthOverview: vi.fn(),
    getMonthStatus: vi.fn(),
    getMonthWindow: vi.fn(),
    listSavedMonthAnswers: vi.fn(),
    saveMonthAnswer: vi.fn(),
  };
});

const ANSWER: MonthAnswer = {
  month: "2026-11",
  topic: "work",
  topic_label: "Công việc",
  preset: null,
  question: null,
  tip: null,
  theme: "Tháng này công việc cần sắp lại cho gọn.",
  act: "Ghi ra các việc bạn đang ôm.",
  say: "Mình đang có ba việc cùng hạn, bạn muốn mình làm việc nào trước?",
  basis: { line: "Dựa vào: Sao Thổ đi qua nhà công việc của bạn.", detail: "Tháng này Sao Thổ ở cung Bạch Dương." },
  disclaimer: "Đây là một góc nhìn để bạn tự quyết, không phải điều chắc chắn sẽ xảy ra.",
  answer_key: "0123456789abcdef0123456789abcdef",
};

const PRESETS: MonthPreset[] = [
  { id: "work.hard_talk", topic: "work", text: "Làm sao nói chuyện khó với sếp?" },
  { id: "work.too_much", topic: "work", text: "Việc dồn nhiều quá, nên làm việc nào trước?" },
  { id: "work.shifts", topic: "work", text: "Tăng ca, đổi ca liên tục, giữ sức thế nào?" },
  { id: "mind.sleep", topic: "mind", text: "Thức khuya hoài, làm sao ngủ sớm hơn?" },
];
const PRESET_ANSWER: MonthAnswer = {
  ...ANSWER,
  preset: "work.hard_talk",
  question: "Làm sao nói chuyện khó với sếp?",
  tip: "Hẹn sếp một lúc riêng, nói một chuyện chính và nói rõ bạn cần sếp giúp gì.",
  answer_key: "fedcba9876543210fedcba9876543210",
};

function status(overrides: Partial<MonthStatus> = {}): MonthStatus {
  return { available: true, month: "2026-11", presets: PRESETS, ...overrides };
}

function renderAt(element: React.ReactElement, path = "/hoi-thang") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/hoi-thang" element={element} />
          <Route path="/insights" element={element} />
          <Route path="/home" element={<p>Trang chủ</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Hỏi về tháng này (US-25)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(getMonthStatus).mockResolvedValue(status());
    vi.mocked(askMonth).mockResolvedValue({ status: "answered", answer: ANSWER });
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([]);
  });

  it("goes back to Home while the copy is not approved", async () => {
    vi.mocked(getMonthStatus).mockResolvedValue(status({ available: false }));
    renderAt(<MonthAskPage />);
    expect(await screen.findByText("Trang chủ")).toBeInTheDocument();
  });

  it("answers a topic in three parts with the basis and the disclaimer, and no date", async () => {
    const user = userEvent.setup();
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));

    expect(askMonth).toHaveBeenCalledWith({ topic: "work" }, expect.any(AbortSignal));
    expect(await screen.findByRole("heading", { name: "Tháng này của bạn ở chuyện này" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Có thể làm ngay" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Có thể nói" })).toBeInTheDocument();
    expect(screen.getByText(ANSWER.basis.line)).toBeInTheDocument();
    expect(screen.getByText(ANSWER.disclaimer)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d{2}\.\d{2}/);
    expect(screen.queryByText(/[Đđ]ếm|còn \d+ câu/)).toBeNull();
  });

  it("shows the easier window only after the tap", async () => {
    const user = userEvent.setup();
    vi.mocked(getMonthWindow).mockResolvedValue({
      found: true,
      start: "2026-11-24",
      end: "2026-11-26",
      basis: "Dựa vào: Mặt Trăng đi qua nhà công việc của bạn.",
      line: "Làm lúc nào cũng được; khoảng này chỉ dễ hơn một chút.",
    });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);

    expect(getMonthWindow).not.toHaveBeenCalled();
    expect(screen.queryByText(/24\.11/)).toBeNull();
    await user.click(screen.getByRole("button", { name: /Xem lúc nào dễ hơn/ }));
    expect(getMonthWindow).toHaveBeenCalledWith("work", expect.any(AbortSignal));
    expect(await screen.findByText(/24\.11 – 26\.11/)).toBeInTheDocument();
    expect(screen.getByText("Làm lúc nào cũng được; khoảng này chỉ dễ hơn một chút.")).toBeInTheDocument();
  });

  it("never saves on its own; Lưu saves once", async () => {
    const user = userEvent.setup();
    vi.mocked(saveMonthAnswer).mockResolvedValue({
      id: "11111111-1111-1111-1111-111111111111",
      month: "2026-11",
      saved_at: "2026-11-20T05:00:00Z",
      answer: { ...ANSWER, answer_key: "" },
    });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);
    expect(saveMonthAnswer).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(saveMonthAnswer).toHaveBeenCalledWith("work", ANSWER.answer_key);
    expect(await screen.findByRole("button", { name: /Đã lưu/ })).toBeDisabled();
  });

  // Saved state belongs to one answer (its server answer_key), not to the card on screen. Both
  // tests go through the real page: it keeps the card in place while the next question loads.
  it("keeps saved state with the answer when another preset is opened", async () => {
    const user = userEvent.setup();
    vi.mocked(askMonth)
      .mockResolvedValueOnce({ status: "answered", answer: ANSWER })
      .mockResolvedValueOnce({ status: "answered", answer: PRESET_ANSWER });
    vi.mocked(saveMonthAnswer).mockResolvedValue({
      id: "11111111-1111-1111-1111-111111111111",
      month: "2026-11",
      saved_at: "2026-11-20T05:00:00Z",
      answer: { ...ANSWER, answer_key: "" },
    });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("button", { name: /Đã lưu/ })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Làm sao nói chuyện khó với sếp?" }));
    await screen.findByRole("heading", { name: PRESET_ANSWER.question! });
    expect(askMonth).toHaveBeenLastCalledWith({ topic: "work", preset: "work.hard_talk" }, expect.any(AbortSignal));
    expect(screen.queryByRole("button", { name: /Đã lưu/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
    expect(saveMonthAnswer).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(saveMonthAnswer).toHaveBeenLastCalledWith("work", PRESET_ANSWER.answer_key);
  });

  it("does not mark the new preset saved when the previous save finishes late", async () => {
    const user = userEvent.setup();
    vi.mocked(askMonth)
      .mockResolvedValueOnce({ status: "answered", answer: ANSWER })
      .mockResolvedValueOnce({ status: "answered", answer: PRESET_ANSWER });
    const savedResult: Awaited<ReturnType<typeof saveMonthAnswer>> = {
      id: "11111111-1111-1111-1111-111111111111",
      month: "2026-11",
      saved_at: "2026-11-20T05:00:00Z",
      answer: { ...ANSWER, answer_key: "" },
    };
    let finishSave: () => void = () => {
      throw new Error("save promise not started");
    };
    const pendingSave = new Promise<typeof savedResult>((resolve) => {
      finishSave = () => resolve(savedResult);
    });
    vi.mocked(saveMonthAnswer).mockReturnValueOnce(pendingSave);
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(saveMonthAnswer).toHaveBeenCalledWith("work", ANSWER.answer_key);
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Làm sao nói chuyện khó với sếp?" }));
    await screen.findByRole("heading", { name: PRESET_ANSWER.question! });
    await act(async () => {
      finishSave();
      await pendingSave;
    });
    expect(screen.queryByRole("button", { name: /Đã lưu/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
    expect(saveMonthAnswer).toHaveBeenCalledTimes(1);
  });

  it("lists saved answers only when opened, and deletes one", async () => {
    const user = userEvent.setup();
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([
      { id: "22222222-2222-2222-2222-222222222222", month: "2026-11", saved_at: "2026-11-20T05:00:00Z", answer: { ...ANSWER, answer_key: "" } },
    ]);
    vi.mocked(deleteSavedMonthAnswer).mockResolvedValue();
    renderAt(<MonthAskPage />);
    await screen.findByRole("button", { name: "Công việc" });
    expect(listSavedMonthAnswers).not.toHaveBeenCalled();

    await user.click(screen.getByText("Câu đã lưu"));
    await user.click(await screen.findByRole("button", { name: /Xóa/ }));
    expect(deleteSavedMonthAnswer).toHaveBeenCalledWith("22222222-2222-2222-2222-222222222222");
  });

  // Codex auto-2 on PR #797: a failed request must show, with a way to try again.
  it("refreshes the answer when the server says it changed, and saves the new one on the next tap", async () => {
    const user = userEvent.setup();
    const fresh: MonthAnswer = { ...ANSWER, theme: "Câu mới của tháng.", answer_key: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" };
    vi.mocked(askMonth)
      .mockResolvedValueOnce({ status: "answered", answer: ANSWER })
      .mockResolvedValueOnce({ status: "answered", answer: fresh });
    vi.mocked(saveMonthAnswer)
      .mockRejectedValueOnce(new ApiProblem(409, "MONTH_ANSWER_CHANGED", "changed"))
      .mockResolvedValueOnce({ id: "11111111-1111-1111-1111-111111111111", month: "2026-11", saved_at: "2026-11-20T05:00:00Z", answer: { ...fresh, answer_key: "" } });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);
    await user.click(screen.getByRole("button", { name: "Lưu" }));

    expect(await screen.findByText("Câu trả lời vừa đổi. Bạn đọc lại rồi bấm Lưu nếu vẫn muốn giữ.")).toBeInTheDocument();
    expect(await screen.findByText(fresh.theme)).toBeInTheDocument();
    expect(askMonth).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(saveMonthAnswer).toHaveBeenLastCalledWith("work", fresh.answer_key);
    expect(await screen.findByRole("button", { name: /Đã lưu/ })).toBeDisabled();
    expect(screen.queryByText(/Câu trả lời vừa đổi/)).toBeNull();
  });

  it("says so when the easier window cannot load, and loads it on the next tap", async () => {
    const user = userEvent.setup();
    vi.mocked(getMonthWindow)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ found: false, start: null, end: null, basis: null, line: null });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Công việc" }));
    await screen.findByText(ANSWER.theme);
    await user.click(screen.getByRole("button", { name: /Xem lúc nào dễ hơn/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được. Bạn thử lại nhé.");
    await user.click(screen.getByRole("button", { name: /Xem lúc nào dễ hơn/ }));
    expect(await screen.findByText(/Tháng này Lá chưa thấy khoảng nào dễ hơn hẳn/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the saved answers cannot load, with a retry", async () => {
    const user = userEvent.setup();
    vi.mocked(listSavedMonthAnswers).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([]);
    renderAt(<MonthAskPage />);
    await screen.findByRole("button", { name: "Công việc" });
    await user.click(screen.getByText("Câu đã lưu"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được. Bạn thử lại nhé.");
    expect(screen.queryByText("Bạn chưa lưu câu nào.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Bạn chưa lưu câu nào.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when a saved answer cannot be deleted, and keeps it listed", async () => {
    const user = userEvent.setup();
    vi.mocked(listSavedMonthAnswers).mockResolvedValue([
      { id: "22222222-2222-2222-2222-222222222222", month: "2026-11", saved_at: "2026-11-20T05:00:00Z", answer: { ...ANSWER, answer_key: "" } },
    ]);
    vi.mocked(deleteSavedMonthAnswer).mockRejectedValueOnce(new Error("offline"));
    renderAt(<MonthAskPage />);
    await screen.findByRole("button", { name: "Công việc" });
    await user.click(screen.getByText("Câu đã lưu"));
    await user.click(await screen.findByRole("button", { name: /Xóa/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa xóa được. Bạn thử lại nhé.");
    expect(screen.getByText(ANSWER.theme)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Xóa/ })).toBeEnabled();
  });

  it("has no typed box: preset questions are listed under their topic instead", async () => {
    renderAt(<MonthAskPage />);
    await screen.findByRole("button", { name: "Công việc" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("heading", { name: "Hoặc chọn một câu hỏi có sẵn" })).toBeInTheDocument();
    for (const preset of PRESETS) {
      expect(screen.getByRole("button", { name: preset.text })).toBeInTheDocument();
    }
  });

  it("answers a preset question with its tip and the month parts", async () => {
    const user = userEvent.setup();
    vi.mocked(askMonth).mockResolvedValue({ status: "answered", answer: PRESET_ANSWER });
    renderAt(<MonthAskPage />);
    await user.click(await screen.findByRole("button", { name: "Làm sao nói chuyện khó với sếp?" }));

    expect(askMonth).toHaveBeenCalledWith({ topic: "work", preset: "work.hard_talk" }, expect.any(AbortSignal));
    expect(await screen.findByRole("heading", { name: PRESET_ANSWER.question! })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Với câu này" })).toBeInTheDocument();
    expect(screen.getByText(PRESET_ANSWER.tip!)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Có thể làm ngay" })).toBeInTheDocument();
    // The other questions about the same topic are one tap away; the one just asked is not repeated.
    const more = screen.getByRole("region", { name: "Câu hỏi khác về chuyện này" });
    expect(more).toHaveTextContent("Việc dồn nhiều quá, nên làm việc nào trước?");
    expect(more).not.toHaveTextContent("Làm sao nói chuyện khó với sếp?");
    expect(more).not.toHaveTextContent("Thức khuya hoài");
  });

  it("hides the preset list while presets are not served", async () => {
    vi.mocked(getMonthStatus).mockResolvedValue(status({ presets: [] }));
    renderAt(<MonthAskPage />);
    await screen.findByRole("button", { name: "Công việc" });
    expect(screen.queryByRole("heading", { name: "Hoặc chọn một câu hỏi có sẵn" })).toBeNull();
  });
});

describe("Tháng này của bạn in Khám phá", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getMonthStatus).mockResolvedValue(status());
    vi.mocked(getMonthOverview).mockResolvedValue({
      month: "2026-11",
      items: [
        { area: "work", label: "Công việc", line: "Dòng công việc.", try_text: "Việc thử 1." },
        { area: "love", label: "Tình cảm", line: "Dòng tình cảm.", try_text: "Việc thử 2." },
        { area: "money", label: "Tiền", line: "Dòng tiền.", try_text: "Việc thử 3." },
        { area: "self", label: "Bản thân", line: "Dòng bản thân.", try_text: "Việc thử 4." },
      ],
    });
  });

  it("shows four areas with one thing to try each, no dates, reminder off by default", async () => {
    const user = userEvent.setup();
    renderAt(<MonthOverviewCard />, "/insights");
    expect(await screen.findByRole("heading", { name: "Tháng 11 của bạn" })).toBeInTheDocument();
    expect(screen.getAllByText(/Việc thử \d/)).toHaveLength(4);
    expect(document.body.textContent).not.toMatch(/\d{2}\.\d{2}/);
    const reminder = screen.getByRole("checkbox", { name: "Nhắc mình đầu tuần trên Trang chủ" });
    expect(reminder).not.toBeChecked();
    await user.click(reminder);
    await waitFor(() => expect(localStorage.getItem("la_lanh_month_weekly_reminder")).toBe("on"));
  });

  it("says so when the overview cannot load, with a retry", async () => {
    const user = userEvent.setup();
    vi.mocked(getMonthOverview).mockRejectedValueOnce(new Error("offline"));
    renderAt(<MonthOverviewCard />, "/insights");

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được. Bạn thử lại nhé.");
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Tháng 11 của bạn" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders nothing while the feature is not available", async () => {
    vi.mocked(getMonthStatus).mockResolvedValue(status({ available: false }));
    const { container } = renderAt(<MonthOverviewCard />, "/insights");
    await waitFor(() => expect(getMonthStatus).toHaveBeenCalled());
    expect(getMonthOverview).not.toHaveBeenCalled();
    expect(container.querySelector(".month-overview")).toBeNull();
  });
});
