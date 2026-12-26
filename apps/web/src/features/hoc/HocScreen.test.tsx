import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  M1_BTN_ACCEPT,
  M1_BTN_GENERAL,
  M1_CONSENT_PROMPT,
  N1_CHECK_KIN_LINE,
  O1_TAN_CRUSH_GATE,
  P2_HEAVY_SUPPORT,
} from "./copy";
import { CheckKinHocLink } from "./HocEntryAdapters";
import { HocScreen } from "./HocScreen";

describe("HocScreen (B9 privacy & M1/O1/P2 UI)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("shows M1 consent first and keeps zero free-text inputs or storage writes", async () => {
    const user = userEvent.setup();
    const initialHref = window.location.href;
    const setLocalSpy = vi.spyOn(Storage.prototype, "setItem");

    const { container } = render(<HocScreen mood={4} backpackTopic="tim-viec" />);

    expect(screen.getByText(M1_CONSENT_PROMPT)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: M1_BTN_ACCEPT })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: M1_BTN_GENERAL })).toBeInTheDocument();
    expect(container.querySelectorAll("input, textarea")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: M1_BTN_ACCEPT }));
    expect(container.querySelectorAll("input, textarea")).toHaveLength(0);
    expect(setLocalSpy).not.toHaveBeenCalled();
    expect(window.location.href).toBe(initialHref);
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");

    setLocalSpy.mockRestore();
  });

  it("enforces O1 gate: locks Tán crush lessons 2–7 until Lesson 1 is marked read", async () => {
    const user = userEvent.setup();
    render(<HocScreen initialConsent="general" initialCourseId="tan-crush" />);

    expect(screen.getByText(O1_TAN_CRUSH_GATE)).toBeInTheDocument();
    expect(screen.getByText(P2_HEAVY_SUPPORT)).toBeInTheDocument();

    const lesson2Btn = screen.getByRole("button", {
      name: /2\. Không ai soi bạn kỹ như bạn nghĩ/i,
    });
    expect(lesson2Btn).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Mình đã đọc bài ranh giới/i }));
    expect(lesson2Btn).toBeEnabled();

    await user.click(lesson2Btn);
    expect(
      screen.getByRole("heading", { level: 2, name: "Không ai soi bạn kỹ như bạn nghĩ" }),
    ).toBeInTheDocument();
  });

  it("hides trial section when consented and mood <= 2", () => {
    render(
      <HocScreen
        initialConsent="accepted"
        mood={2}
        backpackTopic="do-an-thi"
        initialCourseId="backpack-8"
      />,
    );

    expect(
      screen.getByText(/Hôm nay tâm trạng hơi thấp nên Lá chỉ mở phần đọc/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Một việc thử nhỏ/i }),
    ).not.toBeInTheDocument();
  });

  it("switches trial actions and records session-only self-check", async () => {
    const user = userEvent.setup();
    render(
      <HocScreen
        initialConsent="general"
        initialCourseId="tu-tin"
        initialLessonOrder={1}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Đổi việc khác" }));
    expect(
      screen.getByText(/Nhớ lại một lần người khác nói vấp tuần trước/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Làm rồi" }));
    expect(
      screen.getByText(/Ghi nhận trong lần mở này thôi/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Chưa sẵn sàng, để sau" }));
    expect(
      screen.getByText(/Không sao cả, bài này vẫn đủ mà không cần thử ngay/i),
    ).toBeInTheDocument();
  });

  it("shows rejection redirect button on Tán crush lesson 7", async () => {
    const user = userEvent.setup();
    const onOpenListenOnly = vi.fn();
    render(
      <HocScreen
        initialConsent="general"
        initialCourseId="tan-crush"
        onOpenListenOnly={onOpenListenOnly}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Mình đã đọc bài ranh giới/i }));
    await user.click(screen.getByRole("button", { name: /7\. Rủ một việc cụ thể/i }));

    await user.click(screen.getByRole("button", { name: "Chỉ cần được nghe" }));
    expect(onOpenListenOnly).toHaveBeenCalledTimes(1);
    expect(screen.getByText(P2_HEAVY_SUPPORT)).toBeInTheDocument();
  });

  it("renders generic N1 Check kín link", async () => {
    const user = userEvent.setup();
    const onOpenTanCrush = vi.fn();
    render(<CheckKinHocLink onOpenTanCrush={onOpenTanCrush} />);

    await user.click(screen.getByRole("button", { name: N1_CHECK_KIN_LINE }));
    expect(onOpenTanCrush).toHaveBeenCalledTimes(1);
  });
});
