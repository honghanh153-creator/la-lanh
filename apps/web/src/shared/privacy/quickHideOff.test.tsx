import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { QuickHideNeutralPage } from "../../features/che/QuickHideNeutralPage";
import { QuickHideButton } from "./QuickHideButton";
import { QUICK_HIDE_ON } from "./quickHideFlag";

// US-28 AC-CN16: built and kept off until the owner approves the wording.
describe("Che nhanh is off", () => {
  it("keeps the flag false", () => {
    expect(QUICK_HIDE_ON).toBe(false);
  });

  it("shows no button", () => {
    render(<QuickHideButton />);
    expect(screen.queryByRole("button", { name: "Che nhanh" })).not.toBeInTheDocument();
  });

  it("sends the neutral address straight back to Trang chủ", async () => {
    const router = createMemoryRouter(
      [{ path: "/home", element: <p>Trang chủ thật</p> }, { path: "/che", element: <QuickHideNeutralPage /> }],
      { initialEntries: ["/che"] },
    );
    render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
    expect(await screen.findByText("Trang chủ thật")).toBeInTheDocument();
  });
});
