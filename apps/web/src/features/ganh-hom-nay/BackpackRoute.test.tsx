import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BackpackRoute } from "./BackpackRoute";

const FAILED = "Chưa mở được ba lô. Bạn thử lại nhé.";
const Page = () => <p>the flow</p>;
const show = (props: Parameters<typeof BackpackRoute>[0]) => render(<MemoryRouter><BackpackRoute {...props} /></MemoryRouter>);

afterEach(() => vi.restoreAllMocks());

describe("US-29 AC-B35 BackpackRoute", () => {
  it("shows only the support line while the file is on its way: no loading words", () => {
    show({ load: () => new Promise<never>(() => {}) });
    expect(screen.getByRole("note")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("shows the flow when the file arrives", async () => {
    show({ load: () => Promise.resolve({ BackpackPage: Page }) });
    expect(await screen.findByText("the flow")).toBeInTheDocument();
  });

  it("on failure: the sentence, Thử lại, the support line and the way to rest (AC-B21)", async () => {
    show({ load: () => Promise.reject(new Error("offline")) });
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILED);
    expect(screen.getByRole("note")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ngồi cùng Lá" })).toHaveAttribute("href", "/nghi");
    // Focus is set in an effect, which may run after the alert is already in the DOM: wait for it.
    const heading = screen.getByRole("heading", { level: 1 });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("online, Thử lại reloads the app", async () => {
    const reload = vi.fn();
    show({ load: () => Promise.reject(new Error("gone")), reload });
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("offline, Thử lại asks for the file again and does not reload", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const reload = vi.fn();
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ BackpackPage: Page });
    show({ load, reload });
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("the flow")).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });
});
