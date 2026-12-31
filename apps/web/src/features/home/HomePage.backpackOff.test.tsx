import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { copy } from "../ganh-hom-nay/copy";
import { HomePage } from "./HomePage";
import { homeSlotBlocks } from "./homeSlotBlocks";

// US-29 AC-B01 (#1276): the real switches, no flag mock. Trang chủ is what it was before the card was
// plugged in: the slot is empty, so no wrapper, no card and no link. Synthetic data only.
vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem };
});

const note: api.DailyNote = {
  id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07",
  title: "Đừng biến mình thành deadline.", body: "Bạn được phép nghỉ.", full_body: "Bạn được phép nghỉ.",
  context_label: "Bản cũ", content_version: "legacy-v1", persona_mode: "vibe",
  persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
  astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
  created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
};

describe("Trang chủ with the backpack switch off (AC-B01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearCachedDailyNote();
    vi.mocked(api.getDailyNote).mockResolvedValue(note);
    vi.mocked(api.getCurrentMood).mockResolvedValue(null);
    vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(null);
    vi.mocked(api.listSavedNotes).mockResolvedValue([]);
    vi.mocked(api.getBirthSupplement).mockRejectedValue(new Error("not found"));
    vi.mocked(api.getMonthStatus).mockResolvedValue({ available: false, month: "2026-09", presets: [] });
    vi.mocked(api.getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
  });

  it("has an empty pack slot, no wrapper, no card and no way into the backpack", async () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><HomePage /></MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("heading", { name: note.title });
    expect(homeSlotBlocks.pack).toBeNull();
    expect(container.querySelector("[data-home-block='pack']")).toBeNull();
    expect(container.querySelector(".backpack-card")).toBeNull();
    expect(screen.queryByText(copy("web.backpack.ui.card.title"))).not.toBeInTheDocument();
    expect(container.querySelector("a[href='/ganh-hom-nay']")).toBeNull();
  });

  it.each([
    ["while the Note loads", () => new Promise<api.DailyNote>(() => {})],
    ["when the Note fails", () => Promise.reject(new Error("network"))],
  ])("adds no wrapper, card or link %s", async (_state, answer) => {
    vi.mocked(api.getDailyNote).mockImplementation(answer);
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><HomePage /></MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("heading", { level: 1 });
    expect(container.querySelector("[data-home-block='pack']")).toBeNull();
    expect(container.querySelector(".backpack-card")).toBeNull();
    expect(container.querySelector("a[href='/ganh-hom-nay']")).toBeNull();
  });
});
