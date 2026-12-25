import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import { listSavedNotes, type MoodValue, type SavedNote } from "../../shared/api/client";
import { ThemeContext } from "../../shared/theme/themeContext";
import { LA_MOOD_REACTIONS } from "../../shared/ui/la/laVoice";
import { NightNudge, WeekRecap } from "./HomeRituals";

vi.mock("../../shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../shared/api/client")>()),
  listSavedNotes: vi.fn(),
}));

function wrap(node: React.ReactNode, theme: "light" | "dark" = "light", setTheme = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeContext.Provider value={{ theme, setTheme }}>
        <MemoryRouter>{node}</MemoryRouter>
      </ThemeContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(listSavedNotes).mockReset();
});

describe("NightNudge", () => {
  it("offers dark mode late at night and remembers a dismissal", async () => {
    const setTheme = vi.fn();
    const late = new Date(2026, 9, 11, 22, 30);
    const { unmount } = wrap(<NightNudge now={late} />, "light", setTheme);
    await userEvent.click(screen.getByRole("button", { name: "Bật nền tối" }));
    expect(setTheme).toHaveBeenCalledWith("dark");
    unmount();
    wrap(<NightNudge now={late} />);
    expect(screen.queryByRole("button", { name: "Bật nền tối" })).not.toBeInTheDocument();
  });

  it("stays quiet during the day or when dark mode is already on", () => {
    wrap(<NightNudge now={new Date(2026, 9, 11, 15)} />);
    expect(screen.queryByText(/Khuya rồi/)).not.toBeInTheDocument();
    wrap(<NightNudge now={new Date(2026, 9, 11, 23)} />, "dark");
    expect(screen.queryByText(/Khuya rồi/)).not.toBeInTheDocument();
  });
});

describe("WeekRecap", () => {
  const sunday = new Date(2026, 9, 11, 10);
  const note = (savedAt: string) => ({ id: savedAt, daily_note_id: "n", note_snapshot: {}, saved_at: savedAt }) as unknown as SavedNote;

  it("counts only this week's saved notes on Sunday", async () => {
    vi.mocked(listSavedNotes).mockResolvedValue([note("2026-10-09T08:00:00Z"), note("2026-10-10T08:00:00Z"), note("2026-09-01T08:00:00Z")]);
    wrap(<WeekRecap now={sunday} />);
    expect(await screen.findByRole("heading", { name: "Tuần này bạn giữ lại 2 note." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Mở note đã lưu/ })).toHaveAttribute("href", "/saved");
  });

  it("does not fetch on other days", () => {
    wrap(<WeekRecap now={new Date(2026, 9, 12, 10)} />);
    expect(listSavedNotes).not.toHaveBeenCalled();
  });
});

describe("homeCompanionLine", () => {
  it("reuses Lá's day-part greeting when idle and keeps loading/error lines short", async () => {
    const { homeCompanionLine, HOME_LOADING_LINE, HOME_ERROR_LINE } = await import("./companionLine");
    const morning = new Date(2026, 9, 12, 7);
    expect(homeCompanionLine({ now: morning }).text).toContain("buổi sáng");
    expect(homeCompanionLine({ now: morning, vibe: "roast" }).text).not.toBe(homeCompanionLine({ now: morning }).text);
    expect(homeCompanionLine({ state: "loading" }).text).toBe(HOME_LOADING_LINE);
    expect(homeCompanionLine({ state: "error" }).text).toBe(HOME_ERROR_LINE);
    // Today's card brings its own (already voiced) line from the content matrix.
    expect(homeCompanionLine({ now: morning, companion: "Hỏi lại một câu thôi, đỡ hơn đoán cả buổi." }).text)
      .toBe("Hỏi lại một câu thôi, đỡ hơn đoán cả buổi.");
    expect(homeCompanionLine({ now: morning, companion: "  " }).text).toContain("buổi sáng");
  });

  it("keeps the card's line after a mood check-in only while the switch is on (US-04 AC15)", async () => {
    const { homeCompanionLine } = await import("./companionLine");
    const line = "Hỏi lại một câu thôi, đỡ hơn đoán cả buổi.";
    const strained = "Mệt thì nói là hôm nay bạn chỉ giúp được một phần.";
    const say = (companion: string | null, mood: MoodValue, keepDayLine?: boolean) =>
      homeCompanionLine({ companion, mood, keepDayLine }).text;

    expect(say(line, "Chill")).toBe(LA_MOOD_REACTIONS.Chill);
    for (const mood of ["Rực", "Chill", "Đuối", "Căng", "Lạc trôi"] as const) expect(say(line, mood, true)).toBe(line);
    // A line about being tired never stands next to "Rực" or "Chill", and no fixed answer returns.
    expect(say(strained, "Rực", true)).toBeNull();
    expect(say(strained, "Chill", true)).toBeNull();
    expect(say(strained, "Đuối", true)).toBe(strained);
    // A legacy note has no line of its own: Lá still answers the mood.
    expect(say(null, "Chill", true)).toBe(LA_MOOD_REACTIONS.Chill);
  });
});

describe("WeekRecapNotice", () => {
  it("offers a dismissal only when Home passes one", async () => {
    const { WeekRecapNotice } = await import("./HomeRituals");
    const onDismiss = vi.fn();
    wrap(<WeekRecapNotice count={3} onDismiss={onDismiss} />);
    expect(screen.getByRole("heading", { name: "Tuần này bạn giữ lại 3 note." })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Để sau" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
