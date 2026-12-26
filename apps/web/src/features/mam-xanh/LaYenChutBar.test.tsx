import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LaYenChutBar } from "./LaYenChutBar";

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
});

describe("LaYenChutBar", () => {
  it("renders the speech line and toggles quiet state via click and keyboard without storing anything", async () => {
    const onQuietChange = vi.fn();
    const user = userEvent.setup();
    render(<LaYenChutBar line="Chào bạn." onQuietChange={onQuietChange} />);

    expect(screen.getByText("Chào bạn.")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: /Lá yên chút/i });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveTextContent("Lá đang yên");
    expect(onQuietChange).toHaveBeenLastCalledWith(true);

    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(onQuietChange).toHaveBeenLastCalledWith(false);

    await user.keyboard(" ");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(onQuietChange).toHaveBeenLastCalledWith(true);

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("supports pointer-hold long-press fallback to turn on quiet mode", () => {
    vi.useFakeTimers();
    const onQuietChange = vi.fn();
    render(<LaYenChutBar onQuietChange={onQuietChange} />);
    const button = screen.getByRole("button", { name: /Lá yên chút/i });

    fireEvent.pointerDown(button);
    act(() => { vi.advanceTimersByTime(650); });
    fireEvent.pointerUp(button);

    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(onQuietChange).toHaveBeenCalledWith(true);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
