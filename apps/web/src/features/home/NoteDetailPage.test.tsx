import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import userEvent from "@testing-library/user-event";

import {
  activateReadingProjection,
  chooseDailyExperiment,
  ApiProblem,
  getDailyNote,
  getContextualReading,
  getCurrentDailyExperiment,
  getCurrentMood,
  listSavedNotes,
  undoDailyExperiment,
  type DailyExperiment,
  type DailyNote,
  type ReadingProjection,
} from "../../shared/api/client";
import { dailyAngleHandoff, dailyNoteIdentity } from "../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../shared/astro/dailyContext";
import { dailyReadOnlyKey, settlePendingMoodPick, showPendingMoodPick } from "../../shared/hooks/useDailyActionView";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { captureMoodIntent, clearPendingMood, keepPendingMood, PENDING_MOOD_KEY } from "../../shared/storage/pendingMood";
import { FOLDED_ACTION_LABEL, OPEN_QUIET_ACTION, QUIET_DAY_LINE, READ_ONLY_TODAY, SHOW_ACTION_AGAIN, SHOW_LIGHTER_ACTION } from "../../shared/ui/ReadingContent";
import { NoteDetailPage } from "./NoteDetailPage";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return {
    ...actual,
    activateReadingProjection: vi.fn(),
    chooseDailyExperiment: vi.fn(),
    getCurrentDailyExperiment: vi.fn(),
    getCurrentMood: vi.fn(),
    getDailyNote: vi.fn(),
    getContextualReading: vi.fn(),
    listSavedNotes: vi.fn(),
    undoDailyExperiment: vi.fn(),
  };
});

describe("NoteDetailPage rich reading", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCachedDailyNote();
    dailyAngleHandoff.clear();
    vi.mocked(listSavedNotes).mockResolvedValue([]);
    vi.mocked(getCurrentDailyExperiment).mockResolvedValue(null);
  });

  it("uses the same active projection as Home instead of legacy note prose", async () => {
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: "Hook từ active revision" })).toBeInTheDocument();
    expect(screen.queryByText("Legacy title")).not.toBeInTheDocument();
    expect(screen.getByText("Căn cứ trong lá số").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByRole("link", { name: /Chuyện này cần nhìn từ góc nào/ })).toHaveAttribute(
      "href",
      "/tarot?origin=daily&context=general&prompt=daily-clarity",
    );
  });

  it("keeps the selected Home context, taken from memory and not from the address (US-03 AC23, #1367)", async () => {
    const selected: ReadingProjection = {
      ...note.reading_projection,
      active: {
        ...note.reading_projection.active,
        experiment: {
          action_key: "c".repeat(64),
          action: "Chọn một việc làm trước.",
          observation: "Bạn đã chọn được việc nào để làm trước chưa?",
          permission: "Không hợp thì bỏ qua.",
        },
        sections: {
          ...note.reading_projection.active.sections,
          hook: "Bạn bận cả buổi, việc vẫn chưa xong.",
          thesis: "Chuyển việc liên tục khiến nhiều việc cùng dang dở.",
        },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(note);
    vi.mocked(chooseDailyExperiment).mockRejectedValue(new ApiProblem(503, "UNAVAILABLE", "Test rejection"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    dailyAngleHandoff.hold(client, { context: "work", note: { ...note, reading_projection: selected }, noteIdentity: dailyNoteIdentity(note)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/note/today"]}><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: selected.active.sections.hook })).toBeInTheDocument();
    expect(getContextualReading).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: note.reading_projection.active.sections.hook })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chia sẻ" })).toHaveAttribute("href", "/card");
    expect(client.getQueryCache().getAll().map((query) => JSON.stringify(query.queryKey)).filter((key) => /work|context/.test(key))).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenCalledWith(note.id, expect.objectContaining({
      background_lens: "work",
      revision_id: selected.active.revision_id,
      action_key: selected.active.experiment?.action_key,
    })));
  });

  it("ignores an old ?context= in the address and opens the plain note (#1367)", async () => {
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/note/today?context=work"]}><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: note.reading_projection.active.sections.hook })).toBeInTheDocument();
    expect(getContextualReading).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Chia sẻ" })).toHaveAttribute("href", "/card");
  });

  it("does not show the angle of another note, and forgets it once a page has seen it is stale (#1367)", async () => {
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const other = { ...note, id: "00000000-0000-4000-8000-0000000000bb", note_date: "2026-09-08" };
    dailyAngleHandoff.hold(client, { context: "work", note: { ...other, reading_projection: { ...note.reading_projection, active: { ...note.reading_projection.active, sections: { ...note.reading_projection.active.sections, hook: "Góc của note khác" } } } }, noteIdentity: dailyNoteIdentity(other)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: note.reading_projection.active.sections.hook })).toBeInTheDocument();
    expect(screen.queryByText("Góc của note khác")).not.toBeInTheDocument();
    expect(dailyAngleHandoff.read(client, dailyNoteIdentity(other), "direct")).toBeNull();
  });

  it("keeps the held angle while a cached note of another day is still being checked (#1367)", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = { ...note, id: "00000000-0000-4000-8000-000000000099", note_date: "2026-09-01" };
    client.setQueryData(dailyContextQueryKey("auto", "direct"), yesterday, { updatedAt: 0 });
    const selected: ReadingProjection = {
      ...note.reading_projection,
      active: { ...note.reading_projection.active, sections: { ...note.reading_projection.active.sections, hook: "Góc việc của hôm nay" } },
    };
    let release: (value: DailyNote) => void = () => undefined;
    vi.mocked(getDailyNote).mockImplementation(() => new Promise<DailyNote>((resolve) => { release = resolve; }));
    dailyAngleHandoff.hold(client, { context: "work", note: { ...note, reading_projection: selected }, noteIdentity: dailyNoteIdentity(note)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
    // Yesterday's note is on screen while today's is fetched; the angle must survive until today's arrives.
    release(note);
    expect(await screen.findByRole("heading", { name: "Góc việc của hôm nay" })).toBeInTheDocument();
  });

  it("keeps the held angle when the check of a cached note of another day fails (#1367)", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = { ...note, id: "00000000-0000-4000-8000-000000000099", note_date: "2026-09-01" };
    client.setQueryData(dailyContextQueryKey("auto", "direct"), yesterday, { updatedAt: 0 });
    vi.mocked(getDailyNote).mockRejectedValue(new Error("503"));
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: dailyNoteIdentity(note)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(getDailyNote).toHaveBeenCalled());
    await waitFor(() => expect(client.getQueryState(dailyContextQueryKey("auto", "direct"))?.status).toBe("error"));
    // The check failed: yesterday's data says nothing about today's note, so today's angle stays held.
    expect(dailyAngleHandoff.holds()).toBe(true);
    expect(dailyAngleHandoff.read(client, dailyNoteIdentity(note), "direct")).not.toBeNull();
  });

  it("does not show or save yesterday's reading in place of the chosen angle when the check fails, and offers a retry (#1367)", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = {
      ...note,
      id: "00000000-0000-4000-8000-000000000099",
      note_date: "2026-09-01",
      reading_projection: { ...note.reading_projection, active: { ...note.reading_projection.active, sections: { ...note.reading_projection.active.sections, hook: "Bài của hôm qua" } } },
    };
    client.setQueryData(dailyContextQueryKey("auto", "direct"), yesterday, { updatedAt: 0 });
    const selected: ReadingProjection = {
      ...note.reading_projection,
      active: { ...note.reading_projection.active, sections: { ...note.reading_projection.active.sections, hook: "Góc việc của hôm nay" } },
    };
    vi.mocked(getDailyNote).mockRejectedValueOnce(new Error("503")).mockResolvedValue(note);
    dailyAngleHandoff.hold(client, { context: "work", note: { ...note, reading_projection: selected }, noteIdentity: dailyNoteIdentity(note)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa mở được note.");
    expect(screen.queryByText("Bài của hôm qua")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lưu note" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Chia sẻ" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Góc việc của hôm nay" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu note" })).toBeEnabled();
  });

  it("keeps the chosen angle on screen when the cached note is today's own, stale, and the check fails (#1367)", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // Today's own note, in the cache since before the 30-second stale time.
    client.setQueryData(dailyContextQueryKey("auto", "direct"), note, { updatedAt: 0 });
    const selected: ReadingProjection = {
      ...note.reading_projection,
      active: { ...note.reading_projection.active, sections: { ...note.reading_projection.active.sections, hook: "Góc việc của hôm nay" } },
    };
    vi.mocked(getDailyNote).mockRejectedValue(new Error("503"));
    dailyAngleHandoff.hold(client, { context: "work", note: { ...note, reading_projection: selected }, noteIdentity: dailyNoteIdentity(note)!, vibe: "direct" });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(getDailyNote).toHaveBeenCalled());
    await waitFor(() => expect(client.getQueryState(dailyContextQueryKey("auto", "direct"))?.status).toBe("error"));

    expect(await screen.findByRole("heading", { name: "Góc việc của hôm nay" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: note.reading_projection.active.sections.hook })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu note" })).toBeEnabled();
  });

  it("offers the lighter action on a Đuối day and keeps whichever action is on screen (#627)", async () => {
    const own = { action_key: "d".repeat(64), action: "Nhắn một người để hẹn lại lịch.", observation: "Bạn đã nhắn chưa?", permission: "Không hợp thì bỏ qua." };
    const light = { action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const withLighter: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, experiment: own, lighter_action: { action: light.action, weight: "light", experiment: light } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withLighter);
    vi.mocked(getCurrentMood).mockResolvedValue({ id: "00000000-0000-4000-8000-000000000095", daily_note_id: note.id, mood: "Đuối", checked_in_at: "2026-09-07T00:00:00Z" });
    vi.mocked(chooseDailyExperiment).mockRejectedValue(new ApiProblem(503, "UNAVAILABLE", "Test rejection"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(light.action)).toBeInTheDocument();
    expect(screen.queryByText(own.action)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenLastCalledWith(note.id, expect.objectContaining({ action_key: light.action_key })));

    await userEvent.click(screen.getByRole("button", { name: "Xem việc ban đầu" }));
    expect(screen.getByText(own.action)).toBeInTheDocument();
    expect(screen.queryByText(light.action)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenLastCalledWith(note.id, expect.objectContaining({ action_key: own.action_key })));
    expect(screen.getByRole("button", { name: "Xem việc nhẹ hơn" })).toBeInTheDocument();
  });

  it("offers the alone action next to a contact action and keeps whichever is on screen (#703)", async () => {
    const own = { action_key: "d".repeat(64), action: "Nhắn một người để hẹn lại lịch.", observation: "Bạn đã nhắn chưa?", permission: "Không hợp thì bỏ qua." };
    const solo = { action_key: "a".repeat(64), action: "Ghi ra giấy một câu bạn muốn nói, giữ cho riêng mình.", observation: "Bạn đã ghi chưa?", permission: "Không hợp thì bỏ qua." };
    const line = "Nhiều bạn cũng chần chừ trước khi nhắn lại.";
    const withAlone: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, experiment: own, alone_action: { action: solo.action, replaces: ["card"], experiment: solo }, common_line: line },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withAlone);
    vi.mocked(chooseDailyExperiment).mockRejectedValue(new ApiProblem(503, "UNAVAILABLE", "Test rejection"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(own.action)).toBeInTheDocument();
    expect(screen.getByText(line)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xem việc làm một mình" }));
    expect(screen.getByText(solo.action)).toBeInTheDocument();
    expect(screen.queryByText(own.action)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenLastCalledWith(note.id, expect.objectContaining({ action_key: solo.action_key })));

    await userEvent.click(screen.getByRole("button", { name: "Quay lại việc trước" }));
    expect(screen.getByText(own.action)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenLastCalledWith(note.id, expect.objectContaining({ action_key: own.action_key })));
  });

  it("offers the slow action on a Căng day and keeps it from the note page (#701)", async () => {
    const own = { action_key: "d".repeat(64), action: "Nhắn một người để hẹn lại lịch.", observation: "Bạn đã nhắn chưa?", permission: "Không hợp thì bỏ qua." };
    const slow = { action_key: "f".repeat(64), action: "Đợi năm phút rồi mới gửi câu trả lời.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const withSlow: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, experiment: own, slow_action: { action: slow.action, weight: "slow", experiment: slow } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withSlow);
    vi.mocked(getCurrentMood).mockResolvedValue({ id: "00000000-0000-4000-8000-000000000096", daily_note_id: note.id, mood: "Căng", checked_in_at: "2026-09-07T00:00:00Z" });
    vi.mocked(chooseDailyExperiment).mockRejectedValue(new ApiProblem(503, "UNAVAILABLE", "Test rejection"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(slow.action)).toBeInTheDocument();
    expect(screen.queryByText(own.action)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Giữ để thử hôm nay/ }));
    await waitFor(() => expect(chooseDailyExperiment).toHaveBeenLastCalledWith(note.id, expect.objectContaining({ action_key: slow.action_key })));
    await userEvent.click(screen.getByRole("button", { name: "Xem việc ban đầu" }));
    expect(screen.getByText(own.action)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem việc chậm lại" })).toBeInTheDocument();
  });

  it("keeps the card's own action for another mood and does not read the mood without a lighter action (#627)", async () => {
    const light = { action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const withLighter: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, lighter_action: { action: light.action, weight: "light", experiment: light } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withLighter);
    vi.mocked(getCurrentMood).mockResolvedValue({ id: "00000000-0000-4000-8000-000000000094", daily_note_id: note.id, mood: "Chill", checked_in_at: "2026-09-07T00:00:00Z" });
    const first = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(note.reading_projection.active.sections.micro_action)).toBeInTheDocument();
    await waitFor(() => expect(getCurrentMood).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(light.action)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem việc nhẹ hơn" })).not.toBeInTheDocument();
    first.unmount();

    clearCachedDailyNote();
    vi.mocked(getCurrentMood).mockClear();
    vi.mocked(getDailyNote).mockResolvedValue(note);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText(note.reading_projection.active.sections.micro_action)).toBeInTheDocument();
    expect(getCurrentMood).not.toHaveBeenCalled();
  });

  it("shows the lighter action for a Đuối pick still waiting to be saved, over an older saved mood (#674)", async () => {
    const light = { action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const withLighter: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, lighter_action: { action: light.action, weight: "light", experiment: light } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withLighter);
    // The server still has the older mood; the pick made on Home has not been saved yet.
    vi.mocked(getCurrentMood).mockResolvedValue({ id: "00000000-0000-4000-8000-000000000094", daily_note_id: note.id, mood: "Chill", checked_in_at: "2026-09-07T00:00:00Z" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    showPendingMoodPick(client, note.id, "Đuối", captureMoodIntent());
    const before = JSON.stringify({ ...localStorage, ...sessionStorage });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(light.action)).toBeInTheDocument();
    await waitFor(() => expect(getCurrentMood).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(client.getQueryData<{ mood: string }>(["daily-note-mood", note.id])?.mood).toBe("Chill"));
    expect(screen.getByText(light.action)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem việc ban đầu" })).toBeInTheDocument();
    // Reading the pick here stores nothing on the device.
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).toBe(before);

    // Once the pick is answered it stops waiting and the page follows the saved mood again.
    settlePendingMoodPick(client, note.id, captureMoodIntent());
    expect(await screen.findByText(note.reading_projection.active.sections.micro_action)).toBeInTheDocument();
    expect(screen.queryByText(light.action)).not.toBeInTheDocument();
  });

  it.each([
    ["Căng", "slow_action", "slow", "Đợi năm phút rồi mới gửi câu trả lời.", "Xem việc chậm lại"],
    ["Lạc trôi", "clear_action", "clear", "Viết ra một việc duy nhất cần xong trước trưa.", "Xem một bước rõ"],
  ] as const)("shows the %s action for a pick still waiting to be saved, over an older saved mood (#701, US-04 AC14)", async (mood, field, weight, text, label) => {
    const offer = { action_key: "f".repeat(64), action: text, observation: "Bạn thấy thế nào?", permission: "Không hợp thì bỏ qua." };
    const withOffer: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, [field]: { action: text, weight, experiment: offer } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withOffer);
    vi.mocked(getCurrentMood).mockResolvedValue({ id: "00000000-0000-4000-8000-000000000094", daily_note_id: note.id, mood: "Chill", checked_in_at: "2026-09-07T00:00:00Z" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    showPendingMoodPick(client, note.id, mood, captureMoodIntent());
    const before = JSON.stringify({ ...localStorage, ...sessionStorage });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(text)).toBeInTheDocument();
    await waitFor(() => expect(client.getQueryData<{ mood: string }>(["daily-note-mood", note.id])?.mood).toBe("Chill"));
    expect(screen.getByText(text)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xem việc ban đầu" }));
    expect(screen.getByText(note.reading_projection.active.sections.micro_action)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).toBe(before);
  });

  it("shows the lighter action after a reload, from the pick still waiting on the device (#674)", async () => {
    const light = { action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const withLighter: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: { ...note.reading_projection.active, lighter_action: { action: light.action, weight: "light", experiment: light } },
      },
    };
    vi.mocked(getDailyNote).mockResolvedValue(withLighter);
    // The save failed before the reload: the server has no mood, the device kept the pick (AC07).
    vi.mocked(getCurrentMood).mockResolvedValue(null);
    sessionStorage.setItem("la-lanh-session-epoch", "epoch-note-reload");
    onTestFinished(() => { sessionStorage.removeItem("la-lanh-session-epoch"); clearPendingMood(); });
    keepPendingMood(note.id, "Đuối", captureMoodIntent(Date.now() - 60_000));
    const before = localStorage.getItem(PENDING_MOOD_KEY);
    // A fresh client: nothing is in memory, as after a reload straight onto this page.
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText(light.action)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem việc ban đầu" })).toBeInTheDocument();
    await waitFor(() => expect(getCurrentMood).toHaveBeenCalledTimes(1));
    expect(screen.getByText(light.action)).toBeInTheDocument();
    // This page only reads the stored pick: Home is still the one that sends it, once.
    expect(localStorage.getItem(PENDING_MOOD_KEY)).toBe(before);
  });

  it("shows the action box folded when it was folded on Home, and opens it again here (#700)", async () => {
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // What Home leaves in memory after "Hôm nay chỉ muốn đọc".
    client.setQueryData(dailyReadOnlyKey(note.id), true);
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    await screen.findByRole("heading", { name: "Hook từ active revision" });
    const folded = screen.getByRole("region", { name: FOLDED_ACTION_LABEL });
    expect(folded.children).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Thử một việc nhỏ" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: SHOW_ACTION_AGAIN }));
    expect(await screen.findByRole("heading", { name: "Thử một việc nhỏ" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: READ_ONLY_TODAY })).toBeInTheDocument();
    expect(client.getQueryData(dailyReadOnlyKey(note.id))).toBe(false);
    expect(chooseDailyExperiment).not.toHaveBeenCalled();
  });

  // US-03 section 26 (AC-QUIET-04, 05, 11). Synthetic notes only.
  describe("quiet days", () => {
    const own = { action_key: "d".repeat(64), action: "Nhắn một người để hẹn lại lịch.", observation: "Bạn đã nhắn chưa?", permission: "Không hợp thì bỏ qua." };
    const light = { action_key: "e".repeat(64), action: "Uống một ly nước rồi ngồi yên hai phút.", observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
    const held: DailyExperiment = {
      id: "10000000-0000-4000-8000-000000000001", version: 1, daily_note_id: note.id, revision_id: note.reading_projection.active.revision_id,
      state: "chosen", background_lens: "auto", ...light, outcome: null, created_at: "2026-09-07T12:00:00Z",
      updated_at: "2026-09-07T12:00:00Z", expires_at: "2026-10-07T12:00:00Z", reflected_at: null,
    };
    // `lighterAction: false` is a reading whose lighter action is not approved yet (the server sends none).
    const withQuiet = (quiet_day: boolean | undefined, lighterAction = true): DailyNote => ({
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: {
          ...note.reading_projection.active,
          experiment: own,
          ...(lighterAction ? { lighter_action: { action: light.action, weight: "light" as const, experiment: light } } : {}),
          ...(quiet_day === undefined ? {} : { quiet_day }),
        },
      },
    });
    const renderPage = (client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => {
      render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
      return client;
    };

    it("a quiet day starts with one line and one button; the button opens the action and sends nothing", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(true));
      const client = renderPage();
      await screen.findByRole("heading", { name: "Hook từ active revision" });
      expect(screen.getByRole("region", { name: QUIET_DAY_LINE })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Thử một việc nhỏ" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Giữ để thử hôm nay" })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: OPEN_QUIET_ACTION }));
      expect(await screen.findByRole("heading", { name: "Thử một việc nhỏ" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: READ_ONLY_TODAY })).toBeInTheDocument();
      expect(chooseDailyExperiment).not.toHaveBeenCalled();
      expect(client.getQueryData(dailyReadOnlyKey(note.id))).toBe(false);
    });

    it("an ordinary day with the feature on stays open for every mood but Đuối, which starts folded", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(false));
      vi.mocked(getCurrentMood).mockResolvedValue({ id: "row-1", daily_note_id: note.id, mood: "Đuối", checked_in_at: "2026-09-07T10:00:00Z" });
      renderPage();
      await screen.findByRole("heading", { name: "Hook từ active revision" });
      expect(await screen.findByRole("button", { name: SHOW_LIGHTER_ACTION })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: QUIET_DAY_LINE })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Thử một việc nhỏ" })).not.toBeInTheDocument();
    });

    it("an ordinary day with the feature on and another mood starts open", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(false));
      vi.mocked(getCurrentMood).mockResolvedValue({ id: "row-1", daily_note_id: note.id, mood: "Căng", checked_in_at: "2026-09-07T10:00:00Z" });
      renderPage();
      await screen.findByRole("heading", { name: "Hook từ active revision" });
      await waitFor(() => expect(getCurrentMood).toHaveBeenCalled());
      expect(screen.getByRole("heading", { name: "Thử một việc nhỏ" })).toBeInTheDocument();
      expect(screen.queryByText(QUIET_DAY_LINE)).not.toBeInTheDocument();
    });

    it("AC-QUIET-06: an action kept earlier stays on screen, and can be stopped, while the day's offer is folded", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(true));
      vi.mocked(getCurrentDailyExperiment).mockResolvedValue(held);
      vi.mocked(undoDailyExperiment).mockImplementation(() => {
        vi.mocked(getCurrentDailyExperiment).mockResolvedValue(null);
        return Promise.resolve();
      });
      renderPage();
      const folded = await screen.findByRole("region", { name: QUIET_DAY_LINE });
      expect(await screen.findByText("Việc đang giữ")).toBeInTheDocument();
      expect(screen.getByText(held.action)).toBeInTheDocument();
      expect(screen.queryByText(own.action)).not.toBeInTheDocument();
      expect(within(folded).getByRole("button", { name: OPEN_QUIET_ACTION })).toBeInTheDocument();

      // Folding never counts as stopping: nothing was sent, and the held action is still held.
      expect(undoDailyExperiment).not.toHaveBeenCalled();
      await userEvent.click(within(folded).getByRole("button", { name: "Bỏ giữ việc này" }));
      await waitFor(() => expect(undoDailyExperiment).toHaveBeenCalledTimes(1));
      expect(vi.mocked(undoDailyExperiment).mock.calls[0][0]).toEqual({ experiment_id: held.id, expected_version: 1 });
    });

    it("AC-QUIET-06: when stopping the kept action fails, the folded box says so and the action stays held (US-03 section 22)", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(true));
      vi.mocked(getCurrentDailyExperiment).mockResolvedValue(held);
      vi.mocked(undoDailyExperiment).mockRejectedValue(new Error("offline"));
      renderPage();
      const folded = await screen.findByRole("region", { name: QUIET_DAY_LINE });
      expect(within(folded).queryByRole("alert")).not.toBeInTheDocument();
      await userEvent.click(await within(folded).findByRole("button", { name: "Bỏ giữ việc này" }));
      expect(await within(folded).findByRole("alert")).toHaveTextContent("Chưa đồng bộ được việc nhỏ này");
      expect(within(folded).getByText(held.action)).toBeInTheDocument();
      expect(within(folded).getByRole("button", { name: "Bỏ giữ việc này" })).toBeEnabled();
    });

    it("AC-QUIET-06: the mood Đuối folds the offer too and keeps the kept action on screen", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(false));
      vi.mocked(getCurrentMood).mockResolvedValue({ id: "row-1", daily_note_id: note.id, mood: "Đuối", checked_in_at: "2026-09-07T10:00:00Z" });
      vi.mocked(getCurrentDailyExperiment).mockResolvedValue(held);
      renderPage();
      expect(await screen.findByRole("button", { name: SHOW_LIGHTER_ACTION })).toBeInTheDocument();
      expect(await screen.findByText("Việc đang giữ")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Thử một việc nhỏ" })).not.toBeInTheDocument();
    });

    it("AC-QUIET-05: Đuối with no lighter action approved yet promises nothing: the day starts open", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(false, false));
      vi.mocked(getCurrentMood).mockResolvedValue({ id: "row-1", daily_note_id: note.id, mood: "Đuối", checked_in_at: "2026-09-07T10:00:00Z" });
      renderPage();
      await screen.findByRole("heading", { name: "Hook từ active revision" });
      expect(screen.getByRole("heading", { name: "Thử một việc nhỏ" })).toBeInTheDocument();
      expect(screen.getByText(own.action)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: SHOW_LIGHTER_ACTION })).not.toBeInTheDocument();
      expect(screen.queryByText(QUIET_DAY_LINE)).not.toBeInTheDocument();
    });

    it("without the server's flag the note is as before, even on a day that would be quiet", async () => {
      vi.mocked(getDailyNote).mockResolvedValue(withQuiet(undefined, false));
      vi.mocked(getCurrentMood).mockResolvedValue({ id: "row-1", daily_note_id: note.id, mood: "Đuối", checked_in_at: "2026-09-07T10:00:00Z" });
      renderPage();
      await screen.findByRole("heading", { name: "Hook từ active revision" });
      expect(screen.getByRole("heading", { name: "Thử một việc nhỏ" })).toBeInTheDocument();
      expect(screen.queryByText(QUIET_DAY_LINE)).not.toBeInTheDocument();
      // The mood is not even read for this: the page asks for it only when something uses it.
      expect(getCurrentMood).not.toHaveBeenCalled();
    });
  });

  it("lets a user open the full-chart update from the note they are reading", async () => {
    const user = userEvent.setup();
    const update = {
      ...note.reading_projection.active,
      revision_id: "00000000-0000-4000-8000-000000000011",
      mode: "full_synthesis" as const,
      precision: "exact" as const,
      sections: {
        ...note.reading_projection.active.sections,
        hook: "Bản đủ lớp đã thật sự khác",
      },
    };
    const withUpdate: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: {
          ...note.reading_projection.active,
          mode: "vibe_fallback" as const,
          precision: "unknown" as const,
        },
        available_update: {
          revision_id: update.revision_id,
          message: "Có một bản đọc mới đang chờ bạn",
          content: update,
        },
      },
    };
    const activated: ReadingProjection = {
      scope_key: note.reading_projection.scope_key,
      active: update,
      available_update: null,
      aura_transition: note.reading_projection.aura_transition,
    };
    vi.mocked(getDailyNote).mockResolvedValue(withUpdate);
    vi.mocked(activateReadingProjection).mockResolvedValue(activated);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    await user.click(await screen.findByRole("button", { name: /Mở bản đủ lớp/ }));

    expect(await screen.findByRole("heading", { name: "Bản đủ lớp đã thật sự khác" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Note này có một bản đủ lớp" })).not.toBeInTheDocument();
  });

  it("refetches after an activation conflict so a stale gift is removed", async () => {
    const user = userEvent.setup();
    const update = {
      ...note.reading_projection.active,
      revision_id: "00000000-0000-4000-8000-000000000011",
      mode: "full_synthesis" as const,
      precision: "exact" as const,
    };
    const withUpdate: DailyNote = {
      ...note,
      reading_projection: {
        ...note.reading_projection,
        active: {
          ...note.reading_projection.active,
          mode: "vibe_fallback" as const,
          precision: "unknown" as const,
        },
        available_update: {
          revision_id: update.revision_id,
          message: "Có một bản đọc mới đang chờ bạn",
          content: update,
        },
      },
    };
    vi.mocked(getDailyNote)
      .mockResolvedValueOnce(withUpdate)
      .mockResolvedValueOnce(note);
    vi.mocked(activateReadingProjection).mockRejectedValue(
      new ApiProblem(409, "READING_UPDATE_CONFLICT", "Reading update changed"),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);

    await user.click(await screen.findByRole("button", { name: /Mở bản đủ lớp/ }));

    await waitFor(() => expect(getDailyNote).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("heading", { name: "Note này có một bản đủ lớp" })).not.toBeInTheDocument();
  });
});

const note = {
  id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07",
  title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
  context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe",
  persona_label: "Mềm", persona_version: "v1", source_level: "date_only_sun",
  astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
  created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "exact",
      sections: {
        hook: "Hook từ active revision", thesis: "Thesis từ active revision.",
        manifestation: "Ngoài đời có thể trông như một nhịp dừng.", transit: null,
        micro_action: "Chọn một việc nhỏ.",
      },
      evidence: { title: "Căn cứ trong lá số", claims: ["Dữ kiện đã duyệt"], framework_disclosure: "Khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-07T00:00:00Z",
    },
  },
} satisfies DailyNote;
