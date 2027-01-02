import {
  ArrowClockwise,
  ArrowRight,
  CaretRight,
  Pause,
  Play,
  Smiley,
  Sparkle,
  User,
  X,
} from "@phosphor-icons/react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  checkInMood,
  getBirthSupplement,
  getContextualReading,
  getDailyNote,
  getMonthStatus,
  getResonanceStatus,
  isGuestSessionUnavailable,
  isReadingContentRejected,
  recordResonance,
  type DailyNote,
  type MoodValue,
  type ResonanceChoice,
  type SignalContext,
} from "../../shared/api/client";
import { MONTH_STATUS_KEY } from "../month/monthQueries";
import { monthCopy } from "../month/monthCopy";
import { isMondayInVietnam, monthReminderOn } from "../month/monthReminder";
import { applySavedMood, dailyMoodKey, offersKeepableAction, readDailyMood, quietKind, readPendingMoodPick, resetDailyActionChoice, settlePendingMoodPick, showPendingMoodPick, useDailyActionView, usePendingMoodPick, useReadOnlyToday, type DailyActionChoice, type ReadOnlyToday } from "../../shared/hooks/useDailyActionView";
import { useDailyExperiment } from "../../shared/hooks/useDailyExperiment";
import { currentSessionEpoch, sessionGeneration } from "../../shared/session/sessionIdentity";
import { useQuickHideClearer } from "../../shared/privacy/quickHide";
import { QuickHideButton } from "../../shared/privacy/QuickHideButton";
import { useReadingUpdateActivation } from "../../shared/hooks/useReadingUpdateActivation";
import { chartDataRevision } from "../../shared/storage/clearChartDerivedData";
import {
  acknowledgePendingMood,
  captureMoodIntent,
  keepPendingMood,
  prunePendingMood,
  retireOlderPendingMood,
  takePendingMood,
  type MoodIntent,
} from "../../shared/storage/pendingMood";
import { birthCompletionPrompt } from "../../shared/astro/birthReadiness";
import { dailyAngleHandoff } from "../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../shared/astro/dailyContext";
import { beginLaLineMemoryWrite, type LaLineWriteOwner } from "../../shared/storage/laLineMemory";
import {
  dismissReadingUpdate,
  isReadingUpdateDismissed,
  readCachedDailyNote,
  writeCachedDailyNote,
} from "../../shared/storage/noteCache";
import { letGoOfHeldSituation } from "../../shared/storage/situationMemory";
import "../../shared/styles/signal-note.css";
import { useOnboardingMotion } from "../../shared/ui/onboardingMotion";
import { AppNav } from "../../shared/ui/AppNav";
import { AppSheet } from "../../shared/ui/AppSheet";
import { BrandMark } from "../../shared/ui/BrandMark";
import { AloneToggle, ExperimentControls, ExperimentError, FOLDED_ACTION_LABEL, HeldExperiment, QUIET_DAY_LINE, ReadOnlyToggle, SHOW_ORIGINAL_ACTION } from "../../shared/ui/ReadingContent";
import { ReadingUpdateGift } from "../../shared/ui/ReadingUpdateGift";
import { WHY_TODAY_ID } from "../../shared/ui/readingLabels";
import { ResonanceFeedback } from "../../shared/ui/ResonanceFeedback";
import { SignalContextPicker } from "../../shared/ui/SignalContextPicker";
import { laMoodReaction } from "../../shared/ui/la/laVoice";
import { moonPhase } from "../../shared/ui/la/moonPhase";
import { useVibe } from "../../shared/vibe/useVibe";
import { tapFeedback } from "../../shared/ui/la/haptics";
import { NightSky } from "../../shared/ui/NightSky";
import { homeCompanionLine, type HomeCompanionState } from "./companionLine";
import { MOOD_KEEPS_DAY_LINE } from "./moodReplyFlag";
import { useRememberLaLine, type LaLineShown } from "./useRememberLaLine";
import { NightNudgeNotice, WeekRecapNotice } from "./HomeRituals";
import { useNightNudge, useWeekRecap } from "./homeRitualState";
import { RadarWeeklyCard } from "../radar/RadarWeeklyCard";
import "./home-vitality.css";
import "./compact/home-compact.css";
import { HOME_COMPACT_COPY } from "./compact/copy";
import { homeCompactOn } from "./compact/flag";
import { HomeAnglesSlot, HomePackSlot } from "./homeSlots";
import { LENS_CARD_ANGLES } from "./lensCards/lensCardAngles";
import { lensBridge } from "./lensCards/lensBridge";
import { lensCardsOffered } from "./lensCards/offered";
import { MoneyLensPanel } from "./money/MoneyLensPanel";
import { useMoneyLens } from "./money/useMoneyLens";
import { SITUATION_CHIP_ON } from "./situation/flag";
import { SituationChip } from "./situation/SituationChip";
import { dayNumberOf, variantFor, withSituationVariant, type Situation } from "./situation/situations";

const RITUAL_KEY = "la-lanh-daily-ritual-v1";
const UNLOCK_SNOOZE_KEY = "la-lanh-birth-supplement-snooze-until";
const MOOD_MUTATION_KEY = ["mood-checkin"] as const;

/** True once per note date: the first open of the day plays the unfold ritual. */
function useDailyRitual(noteDate: string | undefined): boolean {
  const [ritual] = useState(() => {
    if (!noteDate) return false;
    try { return localStorage.getItem(RITUAL_KEY) !== noteDate; } catch { return false; }
  });
  useEffect(() => {
    if (!noteDate) return;
    // Stores only the calendar date of the note, never note content or mood.
    try { localStorage.setItem(RITUAL_KEY, noteDate); } catch { /* Storage may be unavailable. */ }
  }, [noteDate]);
  return ritual;
}

const moods: readonly { value: MoodValue; emoji: string; hint: string }[] = [
  { value: "Rực", emoji: "🤩", hint: "Nhiều năng lượng, muốn bật mode hết mình" },
  { value: "Chill", emoji: "😌", hint: "Ổn áp, cứ thong thả mà đi" },
  { value: "Đuối", emoji: "🫠", hint: "Pin yếu, cần bớt việc một chút" },
  { value: "Căng", emoji: "😵‍💫", hint: "Đầu đang quay, người đang gồng" },
  { value: "Lạc trôi", emoji: "🥴", hint: "Chưa biết mình đang ở nhịp nào" },
];
/** Verbatim from US-04 AC-GWT-01. */
const MOOD_QUESTION = "Hôm nay bạn thấy sao?";
const isMoodValue = (value: unknown): value is MoodValue => moods.some((item) => item.value === value);

/** A stored money reading: bound to the session, the chart data and the Daily note it was asked for. */
type MoneyStored = { note: DailyNote; revision: number; generation: number; epoch: string | null; noteId: string };

export function HomePage() {
  const queryClient = useQueryClient();
  const cachedAtStart = useMemo(() => readCachedDailyNote(), []);
  const { vibe } = useVibe();
  const direct = vibe === "direct";
  // W1 (#626): who may remember Lá's line, captured when each request starts and kept with the
  // reading it brought (by revision id), so an erase or a new session in between drops the write.
  // Never one shared owner: a request that starts after an erase must not lend its owner to an
  // answer asked for before it. A reading already here when the screen opens uses the owner of then.
  const [laLineOwnerAtStart] = useState(beginLaLineMemoryWrite);
  const laLineOwners = useRef(new Map<string, LaLineWriteOwner | null>());
  const noteQuery = useQuery({
    queryKey: dailyContextQueryKey("auto", vibe),
    queryFn: async ({ signal }) => {
      const laLineOwner = beginLaLineMemoryWrite();
      const freshNote = direct ? await getDailyNote(signal) : await getDailyNote(signal, vibe);
      const freshRevision = freshNote.reading_projection?.active.revision_id;
      if (freshRevision) laLineOwners.current.set(freshRevision, laLineOwner);
      // The offline cache keeps the direct wording only.
      if (direct) writeCachedDailyNote(freshNote);
      return freshNote;
    },
    initialData: direct ? cachedAtStart?.note : undefined,
    initialDataUpdatedAt: direct && cachedAtStart ? 0 : undefined,
  });
  const baseNote = noteQuery.data;
  // Which note the Home is showing: the angle and its answer belong to this note only (US-30 AC-LC-08).
  const noteIdentity = baseNote ? `${baseNote.id}:${baseNote.note_date}` : null;
  const noteIdentityNow = useRef(noteIdentity);
  noteIdentityNow.current = noteIdentity;
  const [contextualNote, setContextualNote] = useState<{ note: DailyNote; revision: number; noteIdentity: string | null }>();
  // An angle, from a card (US-30) or from "Đổi góc đọc", stays in memory: never in a link, never in
  // the query cache (US-03 AC23, AC-LC-07, #1367). The note page and the card page get it through
  // `dailyAngleHandoff`.
  const [contextChoice, setContextChoice] = useState<{ value: SignalContext; revision: number; noteIdentity: string | null }>({ value: "auto", revision: chartDataRevision(queryClient), noteIdentity: null });
  const currentRevision = chartDataRevision(queryClient);
  const choiceHolds = contextChoice.revision === currentRevision && contextChoice.noteIdentity === noteIdentity;
  const context = choiceHolds ? contextChoice.value : "auto";
  const [contextSheetOpen, setContextSheetOpen] = useState(false);
  // #712: the money note lives only here, in memory. Never in the query cache, a store or a link;
  // it is dropped when the chart data or the session changes, and when any other angle is chosen.
  const [moneyNote, setMoneyNote] = useState<MoneyStored>();
  // Bumped when the server says the consent is gone: an answer asked for before that is dropped.
  const moneyWithdrawals = useRef(0);
  const moneyShown = moneyNote !== undefined
    && baseNote !== undefined
    && moneyNote.noteId === baseNote.id
    && moneyNote.revision === currentRevision
    && moneyNote.generation === sessionGeneration()
    && moneyNote.epoch === currentSessionEpoch();
  useEffect(() => {
    if (moneyNote && !moneyShown) setMoneyNote(undefined);
  }, [moneyNote, moneyShown]);
  // One pause state for the whole app: a pause set during onboarding carries into Home,
  // and resuming here resumes the app shell's decoration too.
  const motion = useOnboardingMotion();
  const motionPaused = motion.paused;
  const note = moneyShown && moneyNote
    ? moneyNote.note
    : contextualNote?.revision === currentRevision && contextualNote.noteIdentity === noteIdentity ? contextualNote.note : baseNote;
  // The note page and the card page read the angle on screen from here, not from the address (#1367).
  const heldContext = !moneyShown && context !== "auto" && note && noteIdentity ? context : null;
  useEffect(() => {
    if (heldContext && note && noteIdentity) dailyAngleHandoff.hold(queryClient, { context: heldContext, note, noteIdentity, vibe });
    else dailyAngleHandoff.clear();
  }, [heldContext, note, noteIdentity, queryClient, vibe]);
  const activeReading = note?.reading_projection?.active;
  // US-21 AC15: the chip choice lives on this device; the words for it come in the reading itself.
  const [situation, setSituation] = useState<Situation | null>(null);
  const shownReading = activeReading && SITUATION_CHIP_ON ? withSituationVariant(activeReading, situation) : activeReading;
  const availableUpdate = note?.reading_projection?.available_update;
  const moodQuery = useQuery({
    queryKey: dailyMoodKey(note?.id),
    queryFn: ({ signal }) => readDailyMood(queryClient, note!.id, signal),
    enabled: Boolean(note?.id),
  });
  const supplementQuery = useQuery({
    queryKey: ["birth-supplement"],
    queryFn: ({ signal }) => getBirthSupplement(signal),
    retry: false,
  });
  const resonanceQuery = useQuery({
    queryKey: ["daily-note-resonance"],
    queryFn: ({ signal }) => getResonanceStatus(signal),
    enabled: Boolean(note?.id),
    retry: false,
  });
  // Two separate things, never copied into each other:
  // - the saved mood: the newest row the server has given this device for this note (the mood
  //   query, keyed by note id). Every answer about the mood (first read, refetch, the answer to a
  //   save) goes through one ordering rule, `newerMoodRow`: it is applied only if it is not older,
  //   by the server's own time, than the row already applied. Answers arriving out of order (a
  //   slow save from before Home was reopened, a slow read) therefore cannot put an older mood back.
  // - the waiting pick: a mood picked for this note whose save is pending or failed. It is shared
  //   in memory with the note page and outlives this screen (#674, `PendingMoodPick`).
  // The control and the suggested action both show the waiting pick while there is one, otherwise
  // the saved mood, so picking "Đuối" shows the lighter action at once, also with no connection.
  // A Home left open past midnight gets the next day's note; both are keyed by note, so
  // yesterday's mood does not follow it (US-04 AC12).
  const waitingPick = usePendingMoodPick(note?.id);
  const savedMood = moodQuery.data?.mood ?? null;
  const mood = waitingPick?.mood ?? savedMood;
  const actionView = useDailyActionView(note?.id, activeReading, mood);
  // "Hôm nay chỉ muốn đọc" (#700): shared with the note page, in memory only.
  const readOnlyToday = useReadOnlyToday(note?.id, quietKind(activeReading?.quiet_day, mood, Boolean(activeReading?.lighter_action)));
  const moonLabel = useMemo(() => moonPhase().label, []);
  const ritual = useDailyRitual(note?.note_date);
  const [moodSheetOpen, setMoodSheetOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // The kept action is the same server state the note page uses (US-03 AC33). It is read only
  // when today's reading offers an action that can be kept.
  // A money note never offers to keep an action (US-03 §25, AC-MONEY-02).
  const shownExperiment = moneyShown ? null : (actionView.aloneShown
    ? actionView.aloneAction?.experiment
    : actionView.lighterShown
      ? actionView.alternative?.experiment
      : shownReading?.experiment) ?? null;
  const dailyExperiment = useDailyExperiment({
    enabled: Boolean(note?.id && !moneyShown && offersKeepableAction(activeReading)),
    onChosen: () => setMessage("Đã giữ một việc nhỏ để thử hôm nay. Bạn có thể dừng bất cứ lúc nào."),
    onUndone: () => setMessage("Đã bỏ giữ việc nhỏ. Không có streak hay đánh dấu hoàn thành nào được tạo."),
    onReflected: () => setMessage("Đã lưu phần nhìn lại riêng cho thử nghiệm này."),
  });
  const [resonance, setResonance] = useState<ResonanceChoice | null>(null);
  const [, refreshGift] = useState(0);
  const [, refreshUnlock] = useState(0);
  const [recapDismissed, setRecapDismissed] = useState(false);
  const [lineDismissed, setLineDismissed] = useState(false);
  useQuickHideClearer(() => {
    dailyAngleHandoff.clear();
    setContextualNote(undefined);
    setContextChoice({ value: "auto", revision: chartDataRevision(queryClient), noteIdentity: null });
    setContextSheetOpen(false);
    setMoneyNote(undefined);
    letGoOfHeldSituation();
    setSituation(null);
    setMoodSheetOpen(false);
    setMessage(null);
    setResonance(null);
  });
  // W1 (#626): the card's own line, to remember once the bubble shows it. With a mood picked Lá
  // answers the mood instead, so that card's line was not said.
  const shownLaLineOwner = activeReading ? laLineOwners.current.get(activeReading.revision_id) : undefined;
  const laLine = !moneyShown && !mood && !moodQuery.isPending && note && activeReading?.la_line && activeReading.sections.companion?.trim()
    ? { ...activeReading.la_line, day: note.note_date, appearance: activeReading.revision_id, owner: shownLaLineOwner === undefined ? laLineOwnerAtStart : shownLaLineOwner }
    : null;
  const nightNudge = useNightNudge();
  const recapCount = useWeekRecap();
  const showGift = Boolean(
    context === "auto"
    && !moneyShown
    && note?.reading_projection
    && availableUpdate
    && !isReadingUpdateDismissed(note.reading_projection.scope_key, availableUpdate.revision_id)
  );
  const snoozedUntil = Number(localStorage.getItem(UNLOCK_SNOOZE_KEY) ?? 0);
  const completionPrompt = birthCompletionPrompt(supplementQuery.data);
  const showUnlock = Boolean(completionPrompt) && snoozedUntil <= Date.now();

  const contextMutation = useMutation({
    onMutate: () => ({ revision: chartDataRevision(queryClient), noteIdentity: noteIdentityNow.current }),
    mutationFn: async (nextContext: SignalContext) => {
      if (nextContext === "auto") {
        if (!baseNote) throw new Error("Missing daily note");
        return baseNote;
      }
      // The angle is not read from, nor written to, the query cache (#1367).
      if (!baseNote) throw new Error("Missing daily note");
      const laLineOwner = beginLaLineMemoryWrite();
      const projection = direct
        ? await getContextualReading(nextContext)
        : await getContextualReading(nextContext, undefined, vibe);
      laLineOwners.current.set(projection.active.revision_id, laLineOwner);
      return { ...baseNote, reading_projection: projection };
    },
    onSuccess: (nextNote, nextContext, requestContext) => {
      if (requestContext.revision !== chartDataRevision(queryClient)) return;
      // The note changed while this was on its way: the answer belongs to the old note.
      if (requestContext.noteIdentity !== noteIdentityNow.current) return;
      if (nextContext !== "auto") {
        setContextualNote({ note: nextNote, revision: requestContext.revision, noteIdentity: requestContext.noteIdentity });
      } else {
        setContextualNote(undefined);
      }
      setContextChoice({ value: nextContext, revision: requestContext.revision, noteIdentity: requestContext.noteIdentity });
      setMoneyNote(undefined);
      setContextSheetOpen(false);
      setResonance(null);
      setMessage(nextContext === "auto" ? "Đã trở về góc tự động." : "Đã đổi góc nhìn cho note này.");
    },
    onError: (error, _input, requestContext) => {
      if (!requestContext || requestContext.revision !== chartDataRevision(queryClient)) return;
      // #143 E2: a content rejection is not a dropped connection; reuses approved Insights sentences.
      setMessage(isReadingContentRejected(error)
        ? "Chưa mở được bản đọc. Không cần điền lại khi thông tin đã đủ."
        : "Chưa bắt được góc mới. Note đang thấy vẫn được giữ nguyên, không có nội dung mới nào được nhận.");
    },
  });

  const handleContextSelect = (nextContext: SignalContext) => {
    // On a money note the angle underneath is still "auto": choosing it must leave the money note.
    if (nextContext === context && !moneyShown) return;
    contextMutation.mutate(nextContext);
  };

  // A new note (another id or date) while this screen stays mounted: the old angle, a pending ask
  // and an old error go (US-30 AC-LC-08).
  const resetContextRequest = contextMutation.reset;
  useEffect(() => { resetContextRequest(); }, [noteIdentity, resetContextRequest]);

  // US-30: the three cards in the angles slot read this state and ask through this handler. In memory
  // only; forgotten when this screen goes (another chart, session or note mounts a fresh one).
  const lensRequest = useRef(handleContextSelect);
  lensRequest.current = handleContextSelect;
  useEffect(() => {
    lensBridge.setHandler((lens) => lensRequest.current(lens));
    return () => lensBridge.reset();
  }, []);
  useEffect(() => {
    lensBridge.publish({
      selected: moneyShown ? "auto" : context,
      pending: contextMutation.isPending ? contextMutation.variables : null,
      failed: contextMutation.isError,
      ready: Boolean(baseNote),
    });
  }, [baseNote, context, contextMutation.isError, contextMutation.isPending, contextMutation.variables, moneyShown]);

  // #712: absent unless the flag, the approved copy and the server all agree (useMoneyLens).
  const money = useMoneyLens({
    sheetOpen: contextSheetOpen,
    stamp: () => ({
      revision: chartDataRevision(queryClient),
      generation: sessionGeneration(),
      epoch: currentSessionEpoch(),
      noteId: baseNote?.id ?? null,
      withdrawals: moneyWithdrawals.current,
    }),
    onWithdrawn: () => {
      moneyWithdrawals.current += 1;
      setMoneyNote(undefined);
    },
    onReading: (projection, asked) => {
      // A reading for another session or another chart must never reach this screen.
      if (
        asked.revision !== chartDataRevision(queryClient)
        || asked.generation !== sessionGeneration()
        || asked.epoch !== currentSessionEpoch()
        || asked.withdrawals !== moneyWithdrawals.current
        || !baseNote
        || asked.noteId !== baseNote.id
      ) return;
      setMoneyNote({ note: { ...baseNote, reading_projection: projection }, ...asked, noteId: baseNote.id });
      setContextSheetOpen(false);
      setResonance(null);
      setMessage("Đã đổi góc nhìn cho note này.");
    },
  });

  const resonanceMutation = useMutation({
    mutationFn: (choice: ResonanceChoice) => {
      if (!note) throw new Error("Missing daily note");
      return recordResonance(note.id, {
        choice,
        revision_id: activeReading?.revision_id ?? null,
        background_lens: context === "auto" ? null : context,
      });
    },
    onSuccess: async (payload) => {
      setResonance(payload.choice);
      setMessage(payload.choice === "hit" ? "Đã ghi nhận: trúng với bạn." : "Đã ghi nhận: góc này chưa trúng.");
      await queryClient.invalidateQueries({ queryKey: ["daily-note-resonance"] });
    },
    onError: () => setMessage("Phản hồi chưa gửi được. Không có lựa chọn nào được lưu trên máy."),
  });

  // Capture time of the newest mood choice shown on screen: an older replay or a late completion
  // never takes the screen back from a newer choice (Codex #449).
  const latestMoodAt = useRef(0);
  const moodMutation = useMutation({
    // The key lets the reconnect resend see a check-in still on its way. Requests are not queued:
    // the server stamps each save when it writes it and every answer goes through applySavedMood,
    // so the last written save is the saved mood (#627).
    mutationKey: MOOD_MUTATION_KEY,
    // The owner and first-capture time travel with the choice, so a late callback can neither
    // relabel it under a new session nor renew its deadline (audit P04).
    mutationFn: ({ mood: value }: { mood: MoodValue; intent: MoodIntent }) => {
      if (!note) throw new Error("Missing daily note");
      return checkInMood(note.id, value);
    },
    onMutate: ({ mood: value, intent }) => {
      const previous = mood;
      // An older replay never takes the screen back from a newer pick (Codex #449).
      // The shared waiting pick holds the same rule across a Home that was closed and reopened.
      const shown = note && intent.savedAt >= latestMoodAt.current
        ? showPendingMoodPick(queryClient, note.id, value, intent)
        : "older";
      const newest = shown !== "older";
      // A newly picked mood starts from its own default action, at the moment it is picked. A
      // pick that is only being sent again keeps the action the reader chose meanwhile (#674).
      if (note && shown === "new") resetDailyActionChoice(queryClient, note.id);
      if (note) {
        // Offline, this request pauses in memory and onError never runs, so a reload before
        // reconnecting would lose both this choice and the older one retired below (Codex auto-3
        // on #449, US-04 AC07). Persist it first; the reconnect resend skips while a check-in is
        // in flight, and a success acknowledges it. Online, nothing changes.
        if (!onlineManager.isOnline()) keepPendingMood(note.id, value, intent);
        retireOlderPendingMood(note.id, intent);
        // A mood read already on its way is older than this pick; drop it.
        void queryClient.cancelQueries({ queryKey: dailyMoodKey(note.id) });
      }
      setMoodSheetOpen(false);
      if (newest) {
        latestMoodAt.current = intent.savedAt;
        setLineDismissed(false);
        setMessage("Đang lưu cảm xúc này cho bạn…");
      }
      // The pick belongs to the note on screen now; a later callback must not file it under the
      // next day's note if the day changes while the request is on its way (US-04 AC12).
      return { previous, noteId: note?.id, revision: chartDataRevision(queryClient), generation: sessionGeneration(), ownerEpoch: currentSessionEpoch() };
    },
    onSuccess: (payload, { intent }, context) => {
      acknowledgePendingMood(payload.daily_note_id, intent);
      // After a session change or a data wipe this answer belongs to nobody on screen.
      if (
        context.revision !== chartDataRevision(queryClient)
        || context.generation !== sessionGeneration()
        || context.ownerEpoch !== currentSessionEpoch()
      ) return;
      // Apply the answer through the ordering rule: if a newer row is already applied (a later
      // save answered first, or another tab's save was read meanwhile), this answer changes
      // nothing. Then read the mood again: that replaces any read still on its way (which started
      // before this answer and could carry "no mood" from before the save) with a fresh one.
      const waiting = readPendingMoodPick(queryClient, payload.daily_note_id);
      const accepted = applySavedMood(queryClient, payload);
      void queryClient.invalidateQueries({ queryKey: dailyMoodKey(payload.daily_note_id) });
      // With no pick waiting, the screen follows the saved row, so an accepted answer that changes
      // it starts from that mood's default action. While a pick waits, the screen keeps showing the
      // pick and its action was already reset when it was picked. A rejected (older) answer changed
      // nothing, so it must not undo the reader's own choice of which action to see either.
      if (accepted && !waiting) resetDailyActionChoice(queryClient, payload.daily_note_id);
      // Answered: this pick (and any older one) stops waiting and the saved mood shows. If the
      // answer was rejected because a newer row is already applied (another tab saved meanwhile),
      // that newer saved mood shows. A later pick on this device keeps waiting (Codex #449).
      settlePendingMoodPick(queryClient, payload.daily_note_id, intent);
      // An older pick answering late must not replace the message of a newer one.
      if (intent.savedAt < latestMoodAt.current) return;
      // The mood button already names the saved mood; the fixed answer would repeat within days.
      setMessage(MOOD_KEEPS_DAY_LINE ? null : laMoodReaction(payload.mood, vibe));
    },
    onError: (_error, { mood: value, intent }, context) => {
      // The pick keeps waiting and stays on screen, with its action; it is sent again later.
      if (context?.noteId) keepPendingMood(context.noteId, value, intent);
      if (intent.savedAt < latestMoodAt.current) return;
      setMessage("Đã giữ cảm xúc trên máy. Lá Lành sẽ đồng bộ khi có mạng.");
    },
  });

  const activationMutation = useReadingUpdateActivation({
    onSuccess: () => setMessage("Bản đọc mới đã mở. Note giờ nối nhiều lớp trong lá số cùng nhau."),
    onError: () => setMessage("Món quà chưa mở được. Giữ nguyên bản hiện tại và thử lại nhé."),
  });

  useEffect(() => {
    prunePendingMood();
    if (!note) return;
    const noteId = note.id;
    // takePendingMood removes the stored choice before it is sent, so repeated `online` events
    // cannot send it twice; a failed resend is queued again by onError for the next reconnect.
    // A check-in that is still queued or paused offline is the newest choice: it resumes on its
    // own, so nothing older is replayed beside it (Codex #449).
    const resendPendingMood = () => {
      if (!navigator.onLine) return;
      prunePendingMood();
      if (queryClient.isMutating({ mutationKey: MOOD_MUTATION_KEY }) > 0) return;
      const pending = takePendingMood(noteId, isMoodValue);
      if (pending) moodMutation.mutate(pending);
    };
    resendPendingMood();
    window.addEventListener("online", resendPendingMood);
    return () => window.removeEventListener("online", resendPendingMood);
  }, [note]); // eslint-disable-line react-hooks/exhaustive-deps

  if (noteQuery.isLoading) return <HomeLoading />;
  const missingSession = isGuestSessionUnavailable(noteQuery.error);

  if (!note) {
    const heading = missingSession ? "Phiên riêng đã khép lại." : noteQuery.isError ? "Note chưa về kịp." : "Chưa có Lá để nhắc bạn.";
    return (
      <main className={`app-page home-page signal-note-home${homeCompactOn() ? " home-compact" : ""}`} data-home-motion="running">
        <HomeHeader />
        {homeCompactOn() ? <Link className="home-rest-link" to="/nghi">{HOME_COMPACT_COPY.restButton}</Link> : null}
        <HomeValueHero moon={moonLabel} />
        {/* US-29 AC-B02: the backpack runs on the device, so its entry does not wait for a Note. */}
        <HomePackSlot />
        <section className="home-daily-signal__paper home-note-state" role={noteQuery.isError || missingSession ? "alert" : undefined}>
          <NightSky dim moon nebula={false} stars={3} />
          <p className="home-daily-signal__eyebrow">Hôm nay của bạn</p>
          <h1>{heading}</h1>
          <p className="home-daily-signal__body">{missingSession
            ? "Mở lại Trạm Bắt Sóng để nối đúng note và Bản đồ của bạn. Chưa cần tài khoản."
            : noteQuery.isError
              ? "Kiểm tra kết nối rồi thử lại."
              : "Khai ngày sinh trước, rồi Lá Lành sẽ để lại một note nhỏ mỗi ngày."}</p>
          {missingSession
            ? <Link className="electric-button" to="/welcome">Mở lại Trạm Bắt Sóng</Link>
            : noteQuery.isError
            ? <button className="electric-button" onClick={() => void noteQuery.refetch()} type="button"><ArrowClockwise aria-hidden="true" weight="bold" />Thử lại</button>
            : <Link className="electric-button" to="/birth">Khai ngày sinh</Link>}
        </section>
        <HomeCompanion line={homeCompanionLine({ state: noteQuery.isError ? "error" : "idle", vibe }).text} />
        <HomeExploreRoutes />
        <AppNav />
      </main>
    );
  }

  const pendingContext = contextMutation.isPending ? contextMutation.variables : null;
  const noteDecoration = <SignalContextPicker
    appearance="moon"
    error={!contextMutation.isError
      ? null
      : isReadingContentRejected(contextMutation.error)
        ? "Chưa mở được bản đọc. Không cần điền lại khi thông tin đã đủ."
        : "Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại."}
    onOpenChange={(open) => {
      if (open) contextMutation.reset();
      setContextSheetOpen(open);
    }}
    extra={money.available || moneyShown ? {
      label: money.copy.lensName.text,
      detail: money.copy.lensDetail.text,
      showPanel: money.available && money.view !== "list",
      panel: <MoneyLensPanel money={money} />,
      selected: moneyShown,
      // While the server has not (or no longer) confirmed the lens, a shown money note keeps its
      // label but its button is not usable.
      busy: money.busy,
      disabled: contextMutation.isPending || !money.available,
      onOpen: money.open,
    } : null}
    onSelect={(value) => handleContextSelect(value)}
    open={contextSheetOpen}
    pending={pendingContext}
    selected={context}
  />;
  // A money note has no share, feedback or keep controls (US-03 §25): its text never leaves the screen.
  const quickActions = moneyShown ? null : (
    <ResonanceFeedback
      sharePath="/card"
      consented={resonanceQuery.data?.consented ?? false}
      onSubmit={(choice) => resonanceMutation.mutate(choice)}
      pending={resonanceMutation.isPending}
      selected={resonance}
    />
  );

  const compact = homeCompactOn();
  const readingGift = showGift && availableUpdate && note.reading_projection ? (
    <ReadingUpdateGift
      activeMode={activeReading?.mode}
      onActivate={() => {
        if (!note.reading_projection || !availableUpdate) return;
        activationMutation.mutate({
          scopeKey: note.reading_projection.scope_key,
          revisionId: availableUpdate.revision_id,
        });
      }}
      onDismiss={() => {
        dismissReadingUpdate(note.reading_projection!.scope_key, availableUpdate.revision_id);
        refreshGift((value) => value + 1);
      }}
      pending={activationMutation.isPending}
      update={availableUpdate}
    />
  ) : null;

  const motionControl = (
    <button
      aria-label={motionPaused ? "Bật chuyển động" : "Tạm dừng chuyển động"}
      className="home-motion-toggle"
      onClick={motion.toggle}
      title={motionPaused ? "Bật chuyển động" : "Tạm dừng chuyển động"}
      type="button"
    >
      {motionPaused ? <Play aria-hidden="true" size={19} /> : <Pause aria-hidden="true" size={19} />}
    </button>
  );

  // US-30 AC-LC-05: on the "Nghỉ" angle, with the cards on offer, no small task is handed out.
  const hideRestOffer = !moneyShown && lensCardsOffered() && context === LENS_CARD_ANGLES.rest;
  // Today's offer can be folded (a quiet day, AC-QUIET-06) or not handed out (the Nghỉ angle); an
  // action kept earlier stays on screen in both, with its stop button, and so does the error of a
  // failed stop or load (US-03 AC33, §22).
  const heldAction = dailyExperiment.experiment || dailyExperiment.errorMessage ? (
    <>
      {dailyExperiment.experiment ? (
        <HeldExperiment
          busy={dailyExperiment.status === "choosing" || dailyExperiment.status === "undoing" || dailyExperiment.status === "reflecting"}
          experiment={dailyExperiment.experiment}
          onUndo={() => {
            const held = dailyExperiment.experiment;
            if (held) dailyExperiment.undo({ experiment_id: held.id, expected_version: held.version });
          }}
          status={dailyExperiment.status}
        />
      ) : null}
      <ExperimentError error={dailyExperiment.errorMessage} />
    </>
  ) : null;

  const noteSection = activeReading ? (
    <HomeDailySignal
      activeReading={shownReading ?? activeReading}
      compact={compact}
      noteDate={note.note_date}
      actionView={actionView}
      hideAction={hideRestOffer}
      kept={shownExperiment ? (
        <ExperimentControls
          currentExperiment={dailyExperiment.experiment}
          error={dailyExperiment.errorMessage}
          experiment={shownExperiment}
          onChoose={() => {
            if (!note || !activeReading) return;
            const held = dailyExperiment.experiment;
            const expectedHeld = held && held.action_key !== shownExperiment.action_key ? held : null;
            dailyExperiment.choose({
              daily_note_id: note.id,
              revision_id: activeReading.revision_id,
              background_lens: context,
              action_key: shownExperiment.action_key,
              consent_version: "action-experiment-v1",
              expected_experiment_id: expectedHeld?.id ?? null,
              expected_version: expectedHeld?.version ?? null,
            });
          }}
          onReflect={(outcome) => {
            const held = dailyExperiment.experiment;
            if (held) dailyExperiment.reflect({ experiment_id: held.id, expected_version: held.version, outcome });
          }}
          onUndo={() => {
            const held = dailyExperiment.experiment;
            if (held) dailyExperiment.undo({ experiment_id: held.id, expected_version: held.version });
          }}
          status={dailyExperiment.status}
        />
      ) : null}
      held={(readOnlyToday.readOnly && readOnlyToday.quiet) || hideRestOffer ? heldAction : null}
      detailPath={moneyShown ? undefined : "/note/today"}
      decoration={noteDecoration}
      readOnlyToday={readOnlyToday}
      toolbar={quickActions}
    />
  ) : (
    <section aria-label="Note hôm nay" className={`home-daily-signal home-daily-signal--legacy${compact ? " home-daily-signal--compact" : ""}`}>
      <article className="home-daily-signal__paper">
        <NightSky glow orbits planet />
        {compact ? null : noteDecoration}
        <div className="home-daily-signal__copy">
          {compact ? <CompactNoteDate date={note.note_date} /> : <p className="home-daily-signal__eyebrow">Hôm nay của bạn</p>}
          <h2>{note.title}</h2>
          <p className="home-daily-signal__body">{note.body}</p>
        </div>
        <div className="home-daily-signal__glass uv-glass">
          <footer className="home-note-footer"><Link to="/note/today">Đọc đầy đủ<ArrowRight aria-hidden="true" weight="bold" /></Link>{quickActions}</footer>
        </div>
        {/* US-27 AC-HG14: on the short screen the words come before the angle picker. */}
        {compact ? noteDecoration : null}
      </article>
    </section>
  );


  // US-27: with the flag on, Trang chủ is at most three blocks: Lá (line, Nghỉ, mood), the pack slot,
  // and the note with the angles slot. Everything else moves to the bottom bar (see AppNav).
  if (compact) {
    return (
      <main className="app-page home-page signal-note-home home-compact" data-home-motion={motionPaused ? "paused" : "running"} data-ritual={ritual ? "today" : undefined}>
        <HomeHeader motionControl={motionControl} />
        <h1 className="sr-only">Hôm nay có gì đáng để ý?</h1>
        <section aria-label="Lá" data-home-block="lead">
          {/* First, so nothing that grows with the text or the state (Lá's line, a new reading) pushes it below the fold (AC-HG07). */}
          <Link className="home-rest-link" to="/nghi">{HOME_COMPACT_COPY.restButton}</Link>
          <HomeCompanion laLine={laLine} line={lineDismissed ? null : homeCompanionLine({ vibe, companion: activeReading?.sections.companion, mood }).text} onDismissLine={() => setLineDismissed(true)}>
            {readingGift}
          </HomeCompanion>
          <section aria-labelledby="home-mood-title" className="home-mood-check">
            <h2 id="home-mood-title">{MOOD_QUESTION}</h2>
            <MoodPicker mood={mood} onOpenChange={setMoodSheetOpen} onSelect={(value) => { tapFeedback(); moodMutation.mutate({ mood: value, intent: captureMoodIntent() }); }} open={moodSheetOpen} pending={moodMutation.isPending} />
          </section>
        </section>
        {noteQuery.isError ? (
          <p className="cache-status" role="status">
            {missingSession
              ? <>Đang xem bản đã mở gần nhất trên máy · <Link to="/welcome">Mở lại Trạm để cập nhật Note và Bản đồ</Link></>
              : "Đang xem đúng bản đã mở gần nhất trên máy"}
          </p>
        ) : null}
        <HomePackSlot noteDate={note.note_date} />
        <section data-home-block="note">
          {noteSection}
          <HomeAnglesSlot noteDate={note.note_date} />
          <HomeMonthLink />
        </section>
        <p className="sr-only" aria-live="polite" role="status">{message}</p>
        {message ? <p className="home-status" aria-hidden="true">{message}</p> : null}
        <AppNav />
      </main>
    );
  }

  return (
    <main className="app-page home-page signal-note-home" data-home-motion={motionPaused ? "paused" : "running"} data-ritual={ritual ? "today" : undefined}>
      <HomeHeader motionControl={motionControl} />
      <HomeValueHero date={note.note_date} moon={moonLabel} whyPath={!moneyShown && activeReading?.sections.transit ? `/note/today#${WHY_TODAY_ID}` : undefined} />

      {noteQuery.isError ? (
        <p className="cache-status" role="status">
          {missingSession
            ? <>Đang xem bản đã mở gần nhất trên máy · <Link to="/welcome">Mở lại Trạm để cập nhật Note và Bản đồ</Link></>
            : "Đang xem đúng bản đã mở gần nhất trên máy"}
        </p>
      ) : null}

      {/* US-27: places other lines fill (empty until they do), see homeSlots.tsx. */}
      <HomePackSlot noteDate={note.note_date} />

      {noteSection}

      <HomeAnglesSlot noteDate={note.note_date} />

      {/* #706: "Mình đang…" stays off until the owner approves its notice and copy (AC2). */}
      {SITUATION_CHIP_ON ? <SituationChip dayNumber={dayNumberOf(note.note_date)} onChange={setSituation} storyHidden={variantFor(activeReading, situation) !== null} /> : null}

      {/* US-04 AC-GWT-01 / US-03 AC21: a secondary check-in after the Note, never before it. */}
      <section aria-labelledby="home-mood-title" className="home-mood-check">
        <h2 id="home-mood-title">{MOOD_QUESTION}</h2>
        <MoodPicker mood={mood} onOpenChange={setMoodSheetOpen} onSelect={(value) => { tapFeedback(); moodMutation.mutate({ mood: value, intent: captureMoodIntent() }); }} open={moodSheetOpen} pending={moodMutation.isPending} />
      </section>

      <HomeCompanion laLine={laLine} line={lineDismissed ? null : homeCompanionLine({ vibe, companion: activeReading?.sections.companion, mood }).text} onDismissLine={() => setLineDismissed(true)}>
        {readingGift ? (
          readingGift
        ) : showUnlock && completionPrompt ? (
          <aside aria-label="Còn lá ẩn chờ bạn mở" className="home-la-notice unlock-note">
            <strong className="home-la-notice__eyebrow">Còn lá ẩn chờ bạn mở</strong>
            <p className="home-la-notice__title">{completionPrompt.body}</p>
            <Link className="home-la-notice__cta" to="/birth-time">{completionPrompt.cta}<ArrowRight aria-hidden="true" /></Link>
            <button
              aria-label="Để 3 ngày sau"
              className="home-la-notice__close"
              onClick={() => {
                // Same timestamp-only snooze the birth-time page already writes.
                try { localStorage.setItem(UNLOCK_SNOOZE_KEY, String(Date.now() + 3 * 24 * 60 * 60 * 1000)); } catch { /* Storage may be unavailable. */ }
                refreshUnlock((value) => value + 1);
              }}
              type="button"
            ><X aria-hidden="true" /></button>
          </aside>
        ) : recapCount && !recapDismissed ? (
          <WeekRecapNotice count={recapCount} onDismiss={() => setRecapDismissed(true)} />
        ) : nightNudge ? (
          <NightNudgeNotice {...nightNudge} />
        ) : null}
      </HomeCompanion>

      <RadarWeeklyCard />

      <HomeExploreRoutes />

      <p className="sr-only" aria-live="polite" role="status">{message}</p>
      {message ? <p className="home-status" aria-hidden="true">{message}</p> : null}

      <AppNav />
    </main>
  );
}

function MoodPicker({
  mood,
  onOpenChange,
  onSelect,
  open,
  pending,
}: {
  mood: MoodValue | null;
  onOpenChange: (open: boolean) => void;
  onSelect: (value: MoodValue) => void;
  open: boolean;
  pending: boolean;
}) {
  const selected = moods.find((option) => option.value === mood);

  return (
    <>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={selected ? `Cảm giác hôm nay: ${selected.value}` : "Chọn cảm giác hôm nay"}
        className="mood-quick-trigger"
        onClick={() => onOpenChange(true)}
        type="button"
      >
        <span aria-hidden="true">{selected ? <span className="mood-quick-trigger__emoji">{selected.emoji}</span> : <Smiley weight="regular" size={22} />}</span>
        <span aria-hidden="true" className="mood-quick-trigger__label">{selected?.value ?? "Chọn"}</span>
      </button>
      <AppSheet
        closeDisabled={pending}
        eyebrow="Check-in riêng"
        onClose={() => onOpenChange(false)}
        open={open}
        title={MOOD_QUESTION}
      >
        <div className="mood-sheet__options">
          {moods.map((option) => (
            <button
              aria-pressed={mood === option.value}
              disabled={pending}
              key={option.value}
              onClick={() => onSelect(option.value)}
              type="button"
            >
              <span aria-hidden="true">{option.emoji}</span>
              <span><strong>{option.value}</strong><small>{option.hint}</small></span>
            </button>
          ))}
        </div>
        <p className="mood-sheet__privacy">Chỉ bạn thấy check-in này. Bạn có thể đổi mood bất cứ lúc nào.</p>
      </AppSheet>
    </>
  );
}

function formatNoteDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "long" }).format(date);
  return `${weekday}, ${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}`;
}

function HomeHeader({ motionControl }: { motionControl?: ReactNode }) {
  return (
    <>
      <header className="home-header">
        <BrandMark />
        <div className="home-header__actions">
          {motionControl}
          <Link aria-label="Trang cá nhân" className="profile-orb" to="/profile"><User aria-hidden="true" size={22} /></Link>
        </div>
      </header>
      <QuickHideButton />
    </>
  );
}

const VIETNAM_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});

/** Today's civil date in Vietnam (YYYY-MM-DD), the same day the API uses for the daily note. */
function vietnamToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(VIETNAM_DAY.formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function HomeValueHero({ date, moon, whyPath, children }: { date?: string; moon?: string; whyPath?: string; children?: ReactNode }) {
  const displayDate = date ?? vietnamToday();
  return (
    <section className="home-value-hero">
      <div className="home-value-hero__lead">
        <img alt="" className="home-value-hero__moon-art" src="/assets/ultraviolet/moon.webp" />
        <div className="home-value-hero__meta">
          <time dateTime={displayDate}>{date ? formatNoteDate(date) : "Hôm nay"}</time>
          {moon ? <span className="home-value-hero__moon">{moon}</span> : null}
          {whyPath ? <Link className="home-value-hero__why" to={whyPath}>Vì sao hôm nay?</Link> : null}
        </div>
      </div>
      <h1 className="sr-only">Hôm nay có gì đáng để ý?</h1>
      {children}
    </section>
  );
}

/**
 * US-27 AC-HG06: the compact note shows its own date. The full Trang chủ shows it in the hero, which the
 * compact one leaves out; without this line a note from the cache (up to 36 hours old, when the refresh
 * fails) would stand under today's page with no date (US-03 S14O). The "Đang xem đúng bản đã mở gần nhất
 * trên máy" line above it says why when the refresh failed.
 */
function CompactNoteDate({ date }: { date: string }) {
  return <p className="home-daily-signal__eyebrow"><time dateTime={date}>{formatNoteDate(date)}</time></p>;
}

function HomeDailySignal({
  activeReading,
  actionView,
  hideAction,
  compact = false,
  noteDate,
  kept,
  held,
  detailPath,
  decoration,
  readOnlyToday,
  toolbar,
}: {
  activeReading: NonNullable<DailyNote["reading_projection"]>["active"];
  /** US-27: title and a short line only; the one-line common line and the rest stay on the full note. */
  compact?: boolean;
  /** The date of the note on screen: compact Trang chủ has no hero, so this line is the only place that shows it. */
  noteDate: string;
  actionView: DailyActionChoice;
  /** The "Nghỉ" card hands out no task: today's offer is not drawn; only an action kept earlier is (``held``). */
  hideAction: boolean;
  /** Keep / stop keeping / look back, when the action on screen can be kept. */
  kept: ReactNode;
  /** The action kept earlier, shown while a quiet day folds today's offer (US-03 AC-QUIET-06). */
  held: ReactNode;
  /** Absent on a money note: the full note page would show a different, plain note. */
  detailPath: string | undefined;
  decoration: ReactNode;
  /** "Hôm nay chỉ muốn đọc": folds the action box to one line for this note (#700). */
  readOnlyToday: ReadOnlyToday;
  toolbar: ReactNode;
}) {
  if (!activeReading) return null;
  const experiment = activeReading.experiment;
  const body = activeReading.sections.manifestation || activeReading.sections.thesis;
  // The lighter action replaces what is shown, never the note itself (US-04 AC14).
  const lighter = actionView.lighterShown ? actionView.alternative : null;
  // The alone action stands in for whichever of the two is on screen (#703).
  const alone = actionView.aloneShown ? actionView.aloneAction : null;
  const action = hideAction ? null : (alone?.action || lighter?.action || experiment?.action || activeReading.sections.micro_action);

  return (
    <section aria-label="Note hôm nay" className={compact ? "home-daily-signal home-daily-signal--compact" : "home-daily-signal"}>
      <article className="home-daily-signal__paper">
        <NightSky glow orbits planet />
        {compact ? null : decoration}
        <div className="home-daily-signal__copy">
          {compact ? <CompactNoteDate date={noteDate} /> : <p className="home-daily-signal__eyebrow">Hôm nay của bạn</p>}
          <h2>{activeReading.sections.hook}</h2>
          {body ? <p className="home-daily-signal__body">{body}</p> : null}
          {activeReading.common_line && !compact ? <p className="home-daily-signal__body">{activeReading.common_line}</p> : null}
        </div>
        <div className="home-daily-signal__glass uv-glass">
          {!compact && (action || (hideAction && held)) ? (
            <aside
              aria-label={readOnlyToday.readOnly || hideAction ? FOLDED_ACTION_LABEL : "Việc có thể thử hôm nay"}
              className={`home-daily-signal__advice${readOnlyToday.readOnly ? " home-daily-signal__advice--read-only" : ""}`}
            >
              <Sparkle aria-hidden="true" className="home-advice-star" key="star" weight="fill" />
              {readOnlyToday.quietFolded ? <p className="home-daily-signal__quiet-line">{QUIET_DAY_LINE}</p> : null}
              {readOnlyToday.readOnly || hideAction ? (held ? <div className="home-daily-signal__kept">{held}</div> : null) : (
                <Fragment key="action">
                  <span>Thử một việc nhỏ</span>
                  <p>{action}</p>
                  {actionView.canSwitch && !alone ? (
                    <button className="text-button home-daily-signal__lighter-switch" onClick={actionView.switchAction} type="button">
                      {actionView.lighterShown ? SHOW_ORIGINAL_ACTION : actionView.alternativeLabel}
                    </button>
                  ) : null}
                  {actionView.aloneAction ? (
                    <AloneToggle
                      className="home-daily-signal__alone-switch"
                      control={{ shown: actionView.aloneShown, onSwitch: actionView.switchAlone }}
                      key="alone-toggle"
                    />
                  ) : null}
                  {kept ? <div className="home-daily-signal__kept">{kept}</div> : null}
                </Fragment>
              )}
              {/* Same key in both states: the button, and the focus on it, survive the press. */}
              {hideAction ? null : (
                <ReadOnlyToggle
                  className="home-daily-signal__read-only"
                  control={{ readOnly: readOnlyToday.readOnly, onToggle: readOnlyToday.toggle, quiet: readOnlyToday.quiet, quietFolded: readOnlyToday.quietFolded }}
                  key="read-only-toggle"
                />
              )}
            </aside>
          ) : null}
          <footer className="home-note-footer">{detailPath ? <Link to={detailPath}>Đọc đầy đủ<ArrowRight aria-hidden="true" weight="bold" /></Link> : null}{toolbar}</footer>
        </div>
        {/* US-27 AC-HG14: on the short screen the words come before the angle picker. */}
        {compact ? decoration : null}
      </article>
    </section>
  );
}

/** US-27: the month question leaves the explore list but stays one tap from the note when it is open. */
function HomeMonthLink() {
  const month = useQuery({ queryKey: MONTH_STATUS_KEY, queryFn: ({ signal }) => getMonthStatus(signal), retry: false });
  if (month.data?.available !== true) return null;
  return <Link className="home-month-link" to="/hoi-thang">{HOME_COMPACT_COPY.monthLink}</Link>;
}

function HomeExploreRoutes() {
  // US-25: the month entry shows only once every month sentence is approved. Home never shows a
  // month answer or a date; the weekly line is off unless the person turned it on in Khám phá.
  const month = useQuery({ queryKey: MONTH_STATUS_KEY, queryFn: ({ signal }) => getMonthStatus(signal), retry: false });
  const monthOn = month.data?.available === true;
  return (
    <section aria-label="Khám phá thêm" className="home-explore-routes">
      <h2>Muốn hỏi chuyện khác?</h2>
      {monthOn && monthReminderOn() && isMondayInVietnam() ? (
        <Link className="home-month-reminder" to="/insights">{monthCopy("month.ui.reminder_home")}</Link>
      ) : null}
      <div className="home-explore-routes__choices">
        {monthOn ? (
          <Link to="/hoi-thang">
            <img alt="" src="/assets/ultraviolet/moon.webp" />
            <strong>{monthCopy("month.ui.entry")}</strong>
            <CaretRight aria-hidden="true" weight="bold" />
          </Link>
        ) : null}
        <Link to="/tarot">
          <img alt="" src="/assets/ultraviolet/tarot.webp" />
          <strong>Rút Tarot</strong>
          <CaretRight aria-hidden="true" weight="bold" />
        </Link>
        <Link to="/radar">
          <img alt="" src="/assets/ultraviolet/pair.webp" />
          <strong>Mình & người ấy</strong>
          <CaretRight aria-hidden="true" weight="bold" />
        </Link>
      </div>
    </section>
  );
}

/** Lá's row: the sprout and one speech bubble, which is also the single "Lá nhắc" slot. */
function HomeCompanion({
  children,
  laLine = null,
  line,
  onDismissLine,
  status = false,
}: {
  children?: ReactNode;
  /** Which catalog line `line` is, when it is the card's own (W1, #626). */
  laLine?: LaLineShown | null;
  line: string | null;
  onDismissLine?: () => void;
  status?: boolean;
}) {
  const notice = Boolean(children);
  useRememberLaLine(!notice && line ? laLine : null);
  if (!notice && !line) return null;
  return (
    <div className="home-la-row">
      <img alt="" className="home-la-row__sprout" src="/assets/ultraviolet/sprout-3d.png" />
      <div className={notice ? "home-la-row__bubble home-la-row__bubble--notice" : "home-la-row__bubble"}>
        {notice ? children : <>
          <p className="home-la-row__line" role={status ? "status" : undefined}>{line}</p>
          {onDismissLine ? <button aria-label="Ẩn câu của Lá" className="home-la-notice__close" onClick={onDismissLine} type="button"><X aria-hidden="true" /></button> : null}
        </>}
      </div>
    </div>
  );
}

function HomeLoading() {
  const { vibe } = useVibe();
  const state: HomeCompanionState = "loading";
  return (
    <main className={`app-page home-page signal-note-home${homeCompactOn() ? " home-compact" : ""}`} data-home-motion="running">
      <HomeHeader />
      {homeCompactOn() ? <Link className="home-rest-link" to="/nghi">{HOME_COMPACT_COPY.restButton}</Link> : null}
      <HomeValueHero moon={moonPhase().label} />
      <HomePackSlot />
      <section aria-busy="true" aria-label="Đang mở tín hiệu hôm nay" className="home-daily-signal__paper home-note-skeleton">
        <NightSky moon nebula={false} stars={0} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: 130, height: 11 }} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(230px, 80%)", height: 24, marginTop: 20 }} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(200px, 70%)", height: 24, marginTop: 10 }} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: 120, height: 24, marginTop: 10 }} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(280px, 95%)", height: 13, marginTop: 20 }} />
        <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(220px, 78%)", height: 13, marginTop: 9 }} />
        <span className="home-note-skeleton__panel">
          <span className="uv-skeleton uv-skeleton--night" style={{ width: 120, height: 10 }} />
          <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(240px, 90%)", height: 12, marginTop: 14 }} />
          <span className="uv-skeleton uv-skeleton--night" style={{ width: "min(180px, 70%)", height: 12, marginTop: 9 }} />
        </span>
      </section>
      <HomeCompanion line={homeCompanionLine({ state, vibe }).text} status />
      <HomeExploreRoutes />
      <AppNav />
    </main>
  );
}
