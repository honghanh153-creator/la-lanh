import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { getCurrentMood, type MoodCheckIn, type MoodValue, type ReadingContent } from "../api/client";
import { clearChartDerivedData } from "../storage/clearChartDerivedData";
import { acknowledgePendingMood, captureMoodIntent, clearPendingMood, keepPendingMood, PENDING_MOOD_KEY, PENDING_MOOD_TTL_MS } from "../storage/pendingMood";
import { applySavedMood, DAILY_ACTION_VIEW_KEY, dailyActionViewKey, dailyMoodKey, dailyPendingMoodKey, dailyQuietOpenKey, dailyReadOnlyKey, newerMoodRow, quietKind, readDailyMood, readPendingMoodPick, resetDailyActionChoice, restorePendingMoodPick, settlePendingMoodPick, showPendingMoodPick, useDailyActionView, usePendingMoodPick, useReadOnlyToday } from "./useDailyActionView";

vi.mock("../api/client", async (original) => ({
  ...(await original<typeof import("../api/client")>()),
  getCurrentMood: vi.fn(),
}));

const NOTE_ID = "00000000-0000-4000-8000-000000000001";
const reading = {
  lighter_action: { action: "Uống một ly nước rồi ngồi yên hai phút.", weight: "light", experiment: null },
} as unknown as ReadingContent;

function setup(confirmedMood: MoodValue | null, content: ReadingContent | null = reading) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(({ mood }: { mood: MoodValue | null }) => useDailyActionView(NOTE_ID, content, mood), { wrapper, initialProps: { mood: confirmedMood } });
  return { client, ...hook };
}

describe("the ordering rule for mood answers (#627)", () => {
  const at = (mood: MoodValue, time: string, noteId = NOTE_ID): MoodCheckIn => ({ id: `row-${time}`, daily_note_id: noteId, mood, checked_in_at: time });
  const older = at("Đuối", "2026-09-07T10:00:00Z");
  const newer = at("Chill", "2026-09-07T10:00:05Z");

  it("applies an answer only if it is not older than the row already applied", () => {
    expect(newerMoodRow(undefined, older)).toBe(older);
    expect(newerMoodRow(null, older)).toBe(older);
    expect(newerMoodRow(older, newer)).toBe(newer);
    expect(newerMoodRow(newer, older)).toBe(newer);
    // The same time is not older: the incoming row is taken (the same save read back).
    const sameTime = { ...older, id: "row-again" };
    expect(newerMoodRow(older, sameTime)).toBe(sameTime);
    // Times are compared as instants, not as text.
    expect(newerMoodRow(at("Đuối", "2026-09-07T17:00:05+07:00"), at("Chill", "2026-09-07T10:00:04Z"))?.mood).toBe("Đuối");
  });

  it("always applies 'no mood', and never compares rows of different notes", () => {
    expect(newerMoodRow(newer, null)).toBeNull();
    const otherNote = at("Đuối", "2026-09-06T10:00:00Z", "00000000-0000-4000-8000-000000000002");
    expect(newerMoodRow(newer, otherNote)).toBe(otherNote);
  });

  it("holds the answer to a save to the rule, whichever order answers arrive in", () => {
    const client = new QueryClient();
    // It says whether the answer was accepted, so the caller can leave everything else alone
    // when an older answer is rejected.
    expect(applySavedMood(client, newer)).toBe(true);
    expect(applySavedMood(client, older)).toBe(false);
    expect(client.getQueryData(dailyMoodKey(NOTE_ID))).toEqual(newer);
    const client2 = new QueryClient();
    expect(applySavedMood(client2, older)).toBe(true);
    expect(applySavedMood(client2, newer)).toBe(true);
    expect(client2.getQueryData(dailyMoodKey(NOTE_ID))).toEqual(newer);
  });

  it("holds a read to the same rule: an older row read from the server does not replace a newer applied one", async () => {
    const client = new QueryClient();
    applySavedMood(client, newer);
    vi.mocked(getCurrentMood).mockResolvedValueOnce(older);
    expect(await readDailyMood(client, NOTE_ID)).toEqual(newer);
    const newest = at("Đuối", "2026-09-07T10:00:09Z");
    vi.mocked(getCurrentMood).mockResolvedValueOnce(newest);
    expect(await readDailyMood(client, NOTE_ID)).toBe(newest);
    vi.mocked(getCurrentMood).mockResolvedValueOnce(null);
    expect(await readDailyMood(client, NOTE_ID)).toBeNull();
  });
});

describe("useDailyActionView (#627)", () => {
  it("shows the lighter action first only for a saved Đuối mood with a lighter action", () => {
    expect(setup("Đuối").result.current).toMatchObject({ lighterShown: true, canSwitch: true });
    expect(setup("Chill").result.current).toMatchObject({ lighterShown: false, canSwitch: false });
    expect(setup(null).result.current).toMatchObject({ lighterShown: false, canSwitch: false });
    expect(setup("Đuối", {} as ReadingContent).result.current).toMatchObject({ lighterShown: false, canSwitch: false });
  });

  it("follows the saved mood in every order, with nothing remembered from an earlier mood", () => {
    // The hook keeps no mood of its own, so any sequence of saved moods gives the same answer as
    // the last one alone: two tabs, a slow read, a failed save all reduce to this.
    const { result, rerender } = setup("Chill");
    for (const mood of ["Đuối", "Chill", "Đuối", null, "Rực", "Đuối"] as const) {
      rerender({ mood });
      expect(result.current, String(mood)).toMatchObject({ lighterShown: mood === "Đuối", canSwitch: mood === "Đuối" });
    }
  });

  it("lets the reader switch back and forth, and offers no switch for another mood", async () => {
    const { result, rerender } = setup("Đuối");
    // The query cache notifies on the next tick, so each step waits for the hook to settle.
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current).toMatchObject({ lighterShown: false, canSwitch: true }));
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current).toMatchObject({ lighterShown: true, canSwitch: true }));
    rerender({ mood: "Chill" });
    act(() => result.current.switchAction());
    expect(result.current).toMatchObject({ lighterShown: false, canSwitch: false });
  });

  it("starts a newly confirmed mood from the lighter action again", async () => {
    const { client, result } = setup("Đuối");
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current.lighterShown).toBe(false));
    act(() => resetDailyActionChoice(client, NOTE_ID));
    await waitFor(() => expect(result.current.lighterShown).toBe(true));
  });

  it("keeps only the switch press in memory, and drops it when chart-derived data is cleared", async () => {
    const { client, result } = setup("Đuối");
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current.lighterShown).toBe(false));
    // No mood is copied into this cache or into device storage.
    expect(client.getQueryData(dailyActionViewKey(NOTE_ID))).toEqual({ choice: "original" });
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("Đuối");
    await act(async () => { await clearChartDerivedData(client); });
    await waitFor(() => expect(result.current.lighterShown).toBe(true));
  });
});

describe("the waiting pick (#674)", () => {
  const NEXT_NOTE_ID = "00000000-0000-4000-8000-000000000002";
  const EPOCH_KEY = "la-lanh-session-epoch";
  const at = (savedAt: number) => captureMoodIntent(savedAt);

  function setupPick(noteId = NOTE_ID) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(({ id }: { id: string }) => usePendingMoodPick(id), { wrapper, initialProps: { id: noteId } });
    return { client, wrapper, ...hook };
  }

  it("is on screen from the moment it is picked, and is shared by every screen of the same note", async () => {
    const { client, wrapper, result } = setupPick();
    expect(result.current).toBeNull();
    const now = Date.now();
    act(() => { expect(showPendingMoodPick(client, NOTE_ID, "Đuối", at(now))).toBe("new"); });
    await waitFor(() => expect(result.current?.mood).toBe("Đuối"));
    const otherScreen = renderHook(() => usePendingMoodPick(NOTE_ID), { wrapper });
    expect(otherScreen.result.current?.mood).toBe("Đuối");
    expect(readPendingMoodPick(client, NOTE_ID)?.mood).toBe("Đuối");
  });

  it("orders picks by the time they were made: a later pick wins, an older one never comes back", async () => {
    const { client, result } = setupPick();
    const now = Date.now();
    act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(now - 20)); });
    act(() => { expect(showPendingMoodPick(client, NOTE_ID, "Rực", at(now - 10))).toBe("new"); });
    await waitFor(() => expect(result.current?.mood).toBe("Rực"));
    // The older pick is sent again, answers late or fails late: nothing changes.
    act(() => { expect(showPendingMoodPick(client, NOTE_ID, "Đuối", at(now - 20))).toBe("older"); });
    act(() => { settlePendingMoodPick(client, NOTE_ID, at(now - 20)); });
    await act(async () => { await Promise.resolve(); });
    expect(result.current?.mood).toBe("Rực");
    // The same pick being sent again is not a new pick.
    act(() => { expect(showPendingMoodPick(client, NOTE_ID, "Rực", at(now - 10))).toBe("same"); });
  });

  it("stops waiting when its own save, or a later one, is answered", async () => {
    const { client, result } = setupPick();
    const now = Date.now();
    act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(now - 20)); });
    await waitFor(() => expect(result.current?.mood).toBe("Đuối"));
    act(() => { settlePendingMoodPick(client, NOTE_ID, at(now - 20)); });
    await waitFor(() => expect(result.current).toBeNull());
    act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(now - 10)); });
    await waitFor(() => expect(result.current?.mood).toBe("Đuối"));
    act(() => { settlePendingMoodPick(client, NOTE_ID, at(now)); });
    await waitFor(() => expect(result.current).toBeNull());
  });

  it("belongs to one note: yesterday's pick does not follow the next day's note (US-04 AC12)", async () => {
    const { client, result, rerender } = setupPick();
    act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now())); });
    await waitFor(() => expect(result.current?.mood).toBe("Đuối"));
    rerender({ id: NEXT_NOTE_ID });
    expect(result.current).toBeNull();
    expect(readPendingMoodPick(client, NEXT_NOTE_ID)).toBeNull();
  });

  it("counts only for the session that made it and only for 24 hours from the pick", () => {
    sessionStorage.setItem(EPOCH_KEY, "epoch-a");
    onTestFinished(() => sessionStorage.removeItem(EPOCH_KEY));
    const client = new QueryClient();
    const now = Date.now();
    showPendingMoodPick(client, NOTE_ID, "Đuối", at(now));
    expect(readPendingMoodPick(client, NOTE_ID)?.mood).toBe("Đuối");
    // Another session on this device never sees it.
    sessionStorage.setItem(EPOCH_KEY, "epoch-b");
    expect(readPendingMoodPick(client, NOTE_ID)).toBeNull();
    sessionStorage.setItem(EPOCH_KEY, "epoch-a");
    expect(readPendingMoodPick(client, NOTE_ID)?.mood).toBe("Đuối");

    // A pick first made 24 hours ago is no longer sent, so it is no longer shown; a pick stamped
    // in the future is not trusted either.
    const old = new QueryClient();
    showPendingMoodPick(old, NOTE_ID, "Đuối", at(now - PENDING_MOOD_TTL_MS));
    expect(readPendingMoodPick(old, NOTE_ID)).toBeNull();
    showPendingMoodPick(old, NOTE_ID, "Đuối", at(now + 60_000));
    expect(readPendingMoodPick(old, NOTE_ID)).toBeNull();
    // Neither of them is kept in memory at all.
    expect(old.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
  });

  describe("is removed from memory at its 24-hour deadline (#1058 review, US-04 AC14)", () => {
    const held = (client: QueryClient) => JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data));
    // The cache itself never drops the entry (as under the screens' own `gcTime`), so only the
    // deadline can remove it.
    const keepForever = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

    it("with no screen open: the mood, its time and its session leave the cache", () => {
      vi.useFakeTimers();
      sessionStorage.setItem(EPOCH_KEY, "epoch-kept");
      onTestFinished(() => { sessionStorage.removeItem(EPOCH_KEY); vi.useRealTimers(); });
      // A failed save, then the app stays open on another route: nothing reads the pick.
      const client = keepForever();
      showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now()));
      vi.advanceTimersByTime(PENDING_MOOD_TTL_MS - 1);
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toMatchObject({ mood: "Đuối" });
      vi.advanceTimersByTime(1);
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
      expect(held(client)).not.toContain("Đuối");
      expect(held(client)).not.toContain("epoch-kept");
    });

    it("on a screen that stays open: the pick leaves the screen at the deadline, without a reload", () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      const { client, result } = setupPick();
      act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now())); });
      act(() => { vi.advanceTimersByTime(1); }); // React Query hands updates over on a timer.
      expect(result.current?.mood).toBe("Đuối");
      act(() => { vi.advanceTimersByTime(PENDING_MOOD_TTL_MS); });
      expect(result.current).toBeNull();
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
    });

    it("counts from the first pick: sending it again does not renew the deadline", () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      const HOUR = 60 * 60 * 1000;
      const client = keepForever();
      const first = at(Date.now());
      showPendingMoodPick(client, NOTE_ID, "Đuối", first);
      vi.advanceTimersByTime(23 * HOUR);
      expect(showPendingMoodPick(client, NOTE_ID, "Đuối", first)).toBe("same");
      vi.advanceTimersByTime(HOUR);
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
      // A pick restored after a reload (a new cache) keeps the time it was first made, too.
      const reloaded = keepForever();
      showPendingMoodPick(reloaded, NOTE_ID, "Đuối", at(Date.now() - 23 * HOUR));
      vi.advanceTimersByTime(HOUR - 1);
      expect(reloaded.getQueryData(dailyPendingMoodKey(NOTE_ID))).toMatchObject({ mood: "Đuối" });
      vi.advanceTimersByTime(1);
      expect(reloaded.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
    });

    it("leaves a later pick alone when an earlier one reaches its deadline", () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      const HOUR = 60 * 60 * 1000;
      const client = keepForever();
      showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now()));
      vi.advanceTimersByTime(HOUR);
      showPendingMoodPick(client, NOTE_ID, "Căng", at(Date.now()));
      vi.advanceTimersByTime(23 * HOUR);
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toMatchObject({ mood: "Căng" });
      vi.advanceTimersByTime(HOUR);
      expect(client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeNull();
    });
  });

  it("lives in memory only: no storage, no request, kept across a blanket refetch, gone when chart-derived data is cleared", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const stored = () => JSON.stringify({ ...localStorage, ...sessionStorage });
    const before = stored();
    const { client, result } = setupPick();
    act(() => { showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now())); });
    await waitFor(() => expect(result.current?.mood).toBe("Đuối"));

    expect(stored()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();
    // It is never written into the saved-mood query, which holds server rows only.
    expect(client.getQueryData(dailyMoodKey(NOTE_ID))).toBeUndefined();
    await act(async () => { await client.invalidateQueries(); });
    expect(result.current?.mood).toBe("Đuối");

    await act(async () => { await clearChartDerivedData(client); });
    await waitFor(() => expect(result.current).toBeNull());
    expect(readPendingMoodPick(client, NOTE_ID)).toBeNull();
    fetchSpy.mockRestore();
  });

  describe("after a reload (#674 part 2)", () => {
    const stored = () => JSON.stringify({ ...localStorage, ...sessionStorage });
    function failedSaveThenReload(mood: MoodValue, savedAt: number, noteId = NOTE_ID) {
      sessionStorage.setItem(EPOCH_KEY, "epoch-reload");
      onTestFinished(() => { sessionStorage.removeItem(EPOCH_KEY); clearPendingMood(); });
      // What a failed or offline save leaves on the device (US-04 AC07). The memory is gone.
      keepPendingMood(noteId, mood, at(savedAt));
    }

    it("puts the stored waiting pick back on screen, with the time it was first made", async () => {
      const savedAt = Date.now() - 60_000;
      failedSaveThenReload("Đuối", savedAt);
      const before = stored();
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const { client, result } = setupPick();
      await waitFor(() => expect(result.current).toMatchObject({ mood: "Đuối", savedAt }));
      // Read only: the stored entry is untouched (Home still sends it once), nothing is requested.
      expect(stored()).toBe(before);
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
      // Home sending that same pick again is not a new pick.
      expect(showPendingMoodPick(client, NOTE_ID, "Đuối", at(savedAt))).toBe("same");
    });

    it("drives the action view on a screen that never sends the pick (the note page)", async () => {
      failedSaveThenReload("Đuối", Date.now() - 60_000);
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
      const { result } = renderHook(() => useDailyActionView(NOTE_ID, reading, usePendingMoodPick(NOTE_ID)?.mood ?? null), { wrapper });
      await waitFor(() => expect(result.current).toMatchObject({ lighterShown: true, canSwitch: true }));
    });

    it("restores nothing for another note, another session, an expired entry or one already replaced", async () => {
      const now = Date.now();
      failedSaveThenReload("Đuối", now - 60_000);
      const idle = async () => { await act(async () => { await Promise.resolve(); }); };

      const otherNote = setupPick(NEXT_NOTE_ID);
      await idle();
      expect(otherNote.result.current).toBeNull();

      sessionStorage.setItem(EPOCH_KEY, "epoch-other");
      const otherSession = setupPick();
      await idle();
      expect(otherSession.result.current).toBeNull();
      expect(otherSession.client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeFalsy();
      sessionStorage.setItem(EPOCH_KEY, "epoch-reload");

      // A later pick was accepted (this tab before the reload, or another tab).
      acknowledgePendingMood(NOTE_ID, at(now));
      const replaced = setupPick();
      await idle();
      expect(replaced.result.current).toBeNull();

      clearPendingMood();
      localStorage.setItem(PENDING_MOOD_KEY, JSON.stringify({ session_epoch: "epoch-reload", note_id: NOTE_ID, mood: "Đuối", saved_at: now - PENDING_MOOD_TTL_MS }));
      const expired = setupPick();
      await idle();
      expect(expired.result.current).toBeNull();
      expect(expired.client.getQueryData(dailyPendingMoodKey(NOTE_ID))).toBeFalsy();

      localStorage.setItem(PENDING_MOOD_KEY, JSON.stringify({ session_epoch: "epoch-reload", note_id: NOTE_ID, mood: "Vui", saved_at: now }));
      const unknownMood = setupPick();
      await idle();
      expect(unknownMood.result.current).toBeNull();
    });

    it("never takes the screen back from a later pick made in this session", async () => {
      const now = Date.now();
      failedSaveThenReload("Đuối", now - 60_000);
      const { client, result } = setupPick();
      await waitFor(() => expect(result.current?.mood).toBe("Đuối"));
      act(() => { showPendingMoodPick(client, NOTE_ID, "Rực", at(now)); });
      await waitFor(() => expect(result.current?.mood).toBe("Rực"));
      act(() => { restorePendingMoodPick(client, NOTE_ID); });
      await act(async () => { await Promise.resolve(); });
      expect(result.current?.mood).toBe("Rực");
    });

    it("is not restored once the device's stored copy is cleared", async () => {
      failedSaveThenReload("Đuối", Date.now() - 60_000);
      clearPendingMood();
      const { result } = setupPick();
      await act(async () => { await Promise.resolve(); });
      expect(result.current).toBeNull();
    });
  });

  it("goes with the action view on a history clear (same key family)", () => {
    const client = new QueryClient();
    showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now()));
    expect(dailyPendingMoodKey(NOTE_ID)[0]).toBe(DAILY_ACTION_VIEW_KEY);
    // The profile page's history clear removes every query of this family.
    client.removeQueries({ queryKey: [DAILY_ACTION_VIEW_KEY] });
    expect(readPendingMoodPick(client, NOTE_ID)).toBeNull();
  });

  it("drives the action view: the lighter action shows for a waiting Đuối pick over an older saved mood", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    applySavedMood(client, { id: "row-saved", daily_note_id: NOTE_ID, mood: "Chill", checked_in_at: "2026-09-07T10:00:00Z" });
    showPendingMoodPick(client, NOTE_ID, "Đuối", at(Date.now()));
    const { result } = renderHook(() => {
      const pick = usePendingMoodPick(NOTE_ID);
      const saved = client.getQueryData<MoodCheckIn | null>(dailyMoodKey(NOTE_ID))?.mood ?? null;
      return useDailyActionView(NOTE_ID, reading, pick?.mood ?? saved);
    }, { wrapper });
    expect(result.current).toMatchObject({ lighterShown: true, canSwitch: true });
  });
});

describe("mood alternatives for Căng and Lạc trôi (#701)", () => {
  const all = {
    lighter_action: { action: "Uống một ly nước rồi ngồi yên hai phút.", weight: "light", experiment: null },
    slow_action: { action: "Đợi năm phút rồi mới gửi câu trả lời.", weight: "slow", experiment: null },
    clear_action: { action: "Viết ra một việc duy nhất cần xong trước trưa.", weight: "clear", experiment: null },
  } as unknown as ReadingContent;

  it("shows the slow action for Căng and the clear one for Lạc trôi, each with its own switch label", () => {
    const tense = setup("Căng", all).result.current;
    expect(tense).toMatchObject({ lighterShown: true, canSwitch: true, alternativeLabel: "Xem việc chậm lại" });
    expect(tense.alternative?.action).toBe("Đợi năm phút rồi mới gửi câu trả lời.");
    const floating = setup("Lạc trôi", all).result.current;
    expect(floating).toMatchObject({ lighterShown: true, alternativeLabel: "Xem một bước rõ" });
    expect(floating.alternative?.action).toBe("Viết ra một việc duy nhất cần xong trước trưa.");
    const drained = setup("Đuối", all).result.current;
    expect(drained.alternative?.action).toBe("Uống một ly nước rồi ngồi yên hai phút.");
    expect(drained.alternativeLabel).toBe("Xem việc nhẹ hơn");
  });

  it("keeps the card's action for Rực, Chill, an unsaved mood, or a reading without that offer", () => {
    for (const mood of ["Rực", "Chill", null] as const) {
      expect(setup(mood, all).result.current).toMatchObject({ lighterShown: false, canSwitch: false, alternative: null });
    }
    const onlyLighter = { lighter_action: all.lighter_action } as unknown as ReadingContent;
    expect(setup("Căng", onlyLighter).result.current).toMatchObject({ lighterShown: false, canSwitch: false, alternative: null });
  });

  it("lets the reader switch back to the card's action and forward again", async () => {
    const { result } = setup("Căng", all);
    // The query cache notifies on the next tick, so each step waits for the hook to settle.
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current).toMatchObject({ lighterShown: false, canSwitch: true }));
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current.lighterShown).toBe(true));
  });
});

describe("the alone action (#703)", () => {
  const alone = (replaces: string[]) => ({
    lighter_action: { action: "Uống một ly nước rồi ngồi yên hai phút.", weight: "light", experiment: null },
    alone_action: { action: "Ghi ra giấy một câu bạn muốn nói, giữ cho riêng mình.", replaces, experiment: null },
  }) as unknown as ReadingContent;

  it("is offered only next to an action the server says it can replace", () => {
    // No mood: the card's own action is on screen.
    expect(setup(null, alone(["card"])).result.current.aloneAction?.action).toContain("Ghi ra giấy");
    expect(setup(null, alone(["light"])).result.current.aloneAction).toBeNull();
    // Đuối: the lighter action is on screen.
    expect(setup("Đuối", alone(["light"])).result.current.aloneAction).not.toBeNull();
    expect(setup("Đuối", alone(["card"])).result.current.aloneAction).toBeNull();
    expect(setup(null, reading).result.current).toMatchObject({ aloneAction: null, aloneShown: false });
  });

  it("switches to the alone action and back, in memory only", async () => {
    const { client, result } = setup(null, alone(["card"]));
    expect(result.current.aloneShown).toBe(false);
    act(() => result.current.switchAlone());
    await waitFor(() => expect(result.current.aloneShown).toBe(true));
    expect(client.getQueryData(dailyActionViewKey(NOTE_ID))).toEqual({ alone: true });
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("Ghi ra giấy");
    act(() => result.current.switchAlone());
    await waitFor(() => expect(result.current.aloneShown).toBe(false));
  });

  it("does nothing when there is no alone action to show", async () => {
    const { client, result } = setup(null, alone(["light"]));
    act(() => result.current.switchAlone());
    await act(async () => { await Promise.resolve(); });
    expect(result.current.aloneShown).toBe(false);
    expect(client.getQueryData(dailyActionViewKey(NOTE_ID))).toEqual({});
  });

  it("stops showing it when the action on screen changes to one it cannot replace", async () => {
    const { result } = setup("Đuối", alone(["light"]));
    act(() => result.current.switchAlone());
    await waitFor(() => expect(result.current.aloneShown).toBe(true));
    // Back to the card's own action: the alone action is not for that one.
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current).toMatchObject({ lighterShown: false, aloneAction: null, aloneShown: false }));
    // And forward again: the mood switch started over without the alone action.
    act(() => result.current.switchAction());
    await waitFor(() => expect(result.current).toMatchObject({ lighterShown: true, aloneShown: false }));
  });

  it("starts a newly confirmed mood without it, and drops it with chart-derived data", async () => {
    const { client, result } = setup(null, alone(["card"]));
    act(() => result.current.switchAlone());
    await waitFor(() => expect(result.current.aloneShown).toBe(true));
    act(() => resetDailyActionChoice(client, NOTE_ID));
    await waitFor(() => expect(result.current.aloneShown).toBe(false));
    act(() => result.current.switchAlone());
    await waitFor(() => expect(result.current.aloneShown).toBe(true));
    await act(async () => { await clearChartDerivedData(client); });
    await waitFor(() => expect(result.current.aloneShown).toBe(false));
  });
});

describe("useReadOnlyToday (#700)", () => {
  const NEXT_NOTE_ID = "00000000-0000-4000-8000-000000000002";

  function setupReadOnly(noteId: string | null = NOTE_ID) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(({ id }: { id: string | undefined }) => useReadOnlyToday(id), { wrapper, initialProps: { id: noteId ?? undefined } });
    return { client, ...hook };
  }

  it("starts open, folds on a press and opens on the next", async () => {
    const { result } = setupReadOnly();
    expect(result.current.readOnly).toBe(false);
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(true));
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(false));
  });

  it("is shared by every screen of the same note, and does nothing without a note", async () => {
    const { client, result } = setupReadOnly();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const otherScreen = renderHook(() => useReadOnlyToday(NOTE_ID), { wrapper });
    act(() => result.current.toggle());
    await waitFor(() => expect(otherScreen.result.current.readOnly).toBe(true));

    const noNote = setupReadOnly(null);
    act(() => noNote.result.current.toggle());
    await act(async () => { await Promise.resolve(); });
    expect(noNote.result.current.readOnly).toBe(false);
    expect(noNote.client.getQueryCache().getAll().every((query) => query.state.data !== true)).toBe(true);
  });

  it("belongs to one note: the next day's note starts open again (US-04 AC12)", async () => {
    const { result, rerender } = setupReadOnly();
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(true));
    rerender({ id: NEXT_NOTE_ID });
    expect(result.current.readOnly).toBe(false);
    // Yesterday's fold is not moved or copied to the new note.
    rerender({ id: NOTE_ID });
    expect(result.current.readOnly).toBe(true);
  });

  it("lives in memory only: no storage, no request, and it goes when chart-derived data is cleared", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const stored = () => JSON.stringify({ ...localStorage, ...sessionStorage });
    const before = stored();
    const { client, result } = setupReadOnly();
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(true));

    expect(client.getQueryData(dailyReadOnlyKey(NOTE_ID))).toBe(true);
    expect(stored()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();
    // It does not touch the lighter-action choice kept next to it.
    expect(client.getQueryData(dailyActionViewKey(NOTE_ID))).toBeUndefined();
    // A blanket refetch (Home does one when the day's note changes) does not open the box.
    await act(async () => { await client.invalidateQueries(); });
    expect(result.current.readOnly).toBe(true);

    await act(async () => { await clearChartDerivedData(client); });
    await waitFor(() => expect(result.current.readOnly).toBe(false));
    fetchSpy.mockRestore();
  });
});

describe("quiet days: the small-action box starts folded (US-03 section 26)", () => {
  const MOODS: MoodValue[] = ["Rực", "Chill", "Đuối", "Căng", "Lạc trôi"];

  it("AC-QUIET-04, 05: a quiet day folds for every mood; Đuối folds only when the server has the feature on and a lighter action exists", () => {
    for (const lighter of [true, false]) {
      for (const mood of [...MOODS, null, undefined]) {
        expect(quietKind(true, mood, lighter), String(mood)).toBe("day");
        expect(quietKind(false, mood, lighter), `${String(mood)} ${lighter}`).toBe(mood === "Đuối" && lighter ? "tired" : null);
        // AC-QUIET-11: no field from the server means the feature is off, whatever the mood.
        expect(quietKind(null, mood, lighter), String(mood)).toBeNull();
        expect(quietKind(undefined, mood, lighter), String(mood)).toBeNull();
      }
    }
  });

  function setupQuiet(initial: { id: string | undefined; quiet: "day" | "tired" | null }) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(({ id, quiet }: { id: string | undefined; quiet: "day" | "tired" | null }) => useReadOnlyToday(id, quiet), { wrapper, initialProps: initial });
    return { client, ...hook };
  }

  it("starts folded, opens on one press and folds again on the next", async () => {
    const { result } = setupQuiet({ id: NOTE_ID, quiet: "day" });
    expect(result.current).toMatchObject({ readOnly: true, quiet: "day", quietFolded: true });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current).toMatchObject({ readOnly: false, quietFolded: false }));
    act(() => result.current.toggle());
    // The reader folded it themself: the ordinary fold (#700), not the day's default.
    await waitFor(() => expect(result.current).toMatchObject({ readOnly: true, quietFolded: false }));
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current).toMatchObject({ readOnly: false, quietFolded: false }));
  });

  it("an ordinary day is unchanged: open, and no quiet state", () => {
    const { result } = setupQuiet({ id: NOTE_ID, quiet: null });
    expect(result.current).toMatchObject({ readOnly: false, quiet: null, quietFolded: false });
  });

  it("a mood that stops being Đuối opens the box again, unless the reader asked for it already", async () => {
    const { result, rerender } = setupQuiet({ id: NOTE_ID, quiet: "tired" });
    expect(result.current.readOnly).toBe(true);
    rerender({ id: NOTE_ID, quiet: null });
    expect(result.current.readOnly).toBe(false);
    rerender({ id: NOTE_ID, quiet: "tired" });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(false));
    rerender({ id: NOTE_ID, quiet: null });
    expect(result.current.readOnly).toBe(false);
  });

  it("belongs to one note: the next day starts folded again, and nothing is stored or sent", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const stored = () => JSON.stringify({ ...localStorage, ...sessionStorage });
    const before = stored();
    const { client, result, rerender } = setupQuiet({ id: NOTE_ID, quiet: "day" });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.readOnly).toBe(false));
    expect(client.getQueryData(dailyQuietOpenKey(NOTE_ID))).toBe(true);
    rerender({ id: "00000000-0000-4000-8000-000000000002", quiet: "day" });
    expect(result.current.readOnly).toBe(true);
    expect(stored()).toBe(before);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does nothing without a note", () => {
    const { result } = setupQuiet({ id: undefined, quiet: "day" });
    expect(result.current).toMatchObject({ readOnly: false, quietFolded: false });
  });
});

describe("memory-only choices outlive a visit to another screen (#833 review)", () => {
  // React Query drops an unused query after five minutes by default. These two choices have
  // nothing to refetch, so they must stay for the app session: fold or switch, leave Home and the
  // note page for a while, come back the same day, and the choice is still there.
  const SIX_MINUTES = 6 * 60 * 1000;

  it("keeps the folded box after unmount, six minutes away and a remount", () => {
    vi.useFakeTimers();
    try {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
      const first = renderHook(() => useReadOnlyToday(NOTE_ID), { wrapper });
      act(() => first.result.current.toggle());
      act(() => { vi.advanceTimersByTime(1); }); // React Query hands updates over on a timer.
      expect(first.result.current.readOnly).toBe(true);
      first.unmount();
      act(() => { vi.advanceTimersByTime(SIX_MINUTES); });
      expect(client.getQueryData(dailyReadOnlyKey(NOTE_ID))).toBe(true);
      const again = renderHook(() => useReadOnlyToday(NOTE_ID), { wrapper });
      expect(again.result.current.readOnly).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the switch press after unmount, six minutes away and a remount", () => {
    vi.useFakeTimers();
    try {
      const { client, result, unmount } = setup("Đuối");
      expect(result.current.lighterShown).toBe(true);
      act(() => result.current.switchAction());
      act(() => { vi.advanceTimersByTime(1); });
      expect(result.current.lighterShown).toBe(false);
      unmount();
      act(() => { vi.advanceTimersByTime(SIX_MINUTES); });
      expect(client.getQueryData(dailyActionViewKey(NOTE_ID))).toEqual({ choice: "original" });
      const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
      const again = renderHook(() => useDailyActionView(NOTE_ID, reading, "Đuối"), { wrapper });
      expect(again.result.current.lighterShown).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
