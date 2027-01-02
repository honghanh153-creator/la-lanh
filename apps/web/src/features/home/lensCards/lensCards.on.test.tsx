import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as renderBare, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lensBridge } from "./lensBridge";

// The flag and the copy are forced on here only to prove the wiring; they are off in the shipped code.
vi.mock("./flag", () => ({ LENS_CARDS_ON: true }));
vi.mock("./lensCardsCopy", async (importOriginal) => {
  const original = await importOriginal<typeof import("./lensCardsCopy")>();
  const approved = Object.fromEntries(
    Object.entries(original.LENS_CARDS_COPY).map(([key, entry]) => [key, { ...entry, approved: true }]),
  ) as unknown as typeof original.LENS_CARDS_COPY;
  return { ...original, LENS_CARDS_COPY: approved };
});

import { LensCards } from "./LensCards";

const render = (ui: ReactElement) => {
  const client = new QueryClient();
  return renderBare(ui, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
};

afterEach(() => lensBridge.reset());

describe("LensCards with flag and copy on (AC-LC-03, 04, 08)", () => {
  it("renders nothing until Trang chủ is ready", () => {
    const { container } = render(<LensCards />);
    expect(container).toBeEmptyDOMElement();
  });

  it("goes through the handler Trang chủ registered, and follows its published state", () => {
    const handler = vi.fn();
    lensBridge.setHandler(handler);
    lensBridge.publish({ selected: "auto", pending: null, failed: false, ready: true });
    render(<LensCards />);
    fireEvent.click(screen.getByRole("button", { name: "Việc" }));
    expect(handler).toHaveBeenCalledExactlyOnceWith("work");
  });

  it("disappears when Trang chủ resets it (another chart, session or note)", async () => {
    lensBridge.setHandler(vi.fn());
    lensBridge.publish({ selected: "work", pending: null, failed: false, ready: true });
    const { container } = render(<LensCards />);
    expect(screen.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "true");
    const { act } = await import("@testing-library/react");
    act(() => lensBridge.reset());
    expect(container).toBeEmptyDOMElement();
  });
});
