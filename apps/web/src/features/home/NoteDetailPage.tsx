import { ArrowLeft, BookmarkSimple, Check, ShareNetwork } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  isReadingContentRejected,
  listSavedNotes,
  saveDailyNote,
} from "../../shared/api/client";
import { dailyAngleHandoff } from "../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey, getDailyNoteForContext } from "../../shared/astro/dailyContext";
import {
  readCachedDailyNote,
  writeCachedDailyNote,
} from "../../shared/storage/noteCache";
import { useReadingUpdateActivation } from "../../shared/hooks/useReadingUpdateActivation";
import { dailyMoodKey, offersMoodAlternative, quietKind, readDailyMood, useDailyActionView, usePendingMoodPick, useReadOnlyToday } from "../../shared/hooks/useDailyActionView";
import { useDailyExperiment } from "../../shared/hooks/useDailyExperiment";
import { saveNoteLocally } from "../../shared/storage/savedNoteCache";
import "../../shared/styles/signal-note.css";
import { NightSky } from "../../shared/ui/NightSky";
import { ReadingContent } from "../../shared/ui/ReadingContent";
import { ReadingDisclaimer } from "../../shared/ui/ReadingDisclaimer";
import { ReadingUpdateGift } from "../../shared/ui/ReadingUpdateGift";
import { LaLoading } from "../../shared/ui/la/LaLoading";
import { useVibe } from "../../shared/vibe/useVibe";
import { WeekNoteEntry } from "../week/WeekNoteEntry";
import { noWindowReasonText } from "./noWindowReasonCopy";
import { SITUATION_CHIP_ON } from "./situation/flag";
import { useRememberedSituation } from "./situation/useRememberedSituation";
import { withSituationVariant } from "./situation/situations";

export function NoteDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cachedAtStart = useMemo(() => readCachedDailyNote(), []);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { vibe } = useVibe();
  const direct = vibe === "direct";
  const query = useQuery({
    queryKey: dailyContextQueryKey("auto", vibe),
    queryFn: async ({ signal }) => {
      const freshNote = await getDailyNoteForContext("auto", signal, vibe);
      if (direct) writeCachedDailyNote(freshNote);
      return freshNote;
    },
    initialData: direct ? cachedAtStart?.note : undefined,
    initialDataUpdatedAt: direct && cachedAtStart ? 0 : undefined,
  });
  // The angle chosen on Trang chủ comes from memory, never from the address (US-03 AC23, #1367).
  // An old `?context=` in the address is ignored; the plain note opens.
  // Old data that is still being checked, or whose check failed (yesterday's note from the cache), is not a reason to forget it.
  // While that cannot be told (old data being checked, or the check failed) the page waits, or says so
  // and offers a retry; it never shows or saves the automatic reading in the place of the chosen one.
  const unverified = dailyAngleHandoff.unverified(query);
  const handoff = dailyAngleHandoff.read(queryClient, dailyAngleHandoff.noteIdentityOf(query), vibe);
  const context = handoff?.context ?? "auto";
  const waiting = unverified && query.isFetching;
  const note = unverified ? undefined : handoff?.note ?? query.data;
  const activeReading = note?.reading_projection?.active;
  // US-21 AC15: the choice kept on this device picks the words of the card here too, as on Home.
  // Only what is shown changes: the save, the share card and every request keep the plain reading (AC18).
  const situation = useRememberedSituation();
  const shownReading = activeReading && SITUATION_CHIP_ON ? withSituationVariant(activeReading, situation) : activeReading;
  const availableUpdate = note?.reading_projection?.available_update;
  const savedQuery = useQuery({
    queryKey: ["saved-notes"],
    queryFn: ({ signal }) => listSavedNotes(signal),
    enabled: Boolean(note),
  });
  const isSaved = saved || Boolean(note && savedQuery.data?.some((item) => item.daily_note_id === note.id));
  const saveMutation = useMutation({
    mutationFn: () => {
      if (!note) throw new Error("Missing daily note");
      return saveDailyNote(note.id, activeReading?.revision_id ?? null);
    },
    onSuccess: async () => {
      if (note) saveNoteLocally(note);
      setSaved(true);
      setMessage("Note đã nằm yên trong mục Đã lưu.");
      await queryClient.invalidateQueries({ queryKey: ["saved-notes"] });
    },
    onError: () => {
      if (note) saveNoteLocally(note);
      setSaved(true);
      setMessage("Đã lưu note trên máy. Lá Lành sẽ đồng bộ khi có mạng.");
    },
  });
  const activationMutation = useReadingUpdateActivation({
    onSuccess: () => setMessage("Bản đọc mới đã mở — các lớp trong chart đã được nối lại."),
    onError: () => setMessage("Chưa mở được bản mới. Bản hiện tại vẫn được giữ nguyên."),
  });
  const dailyExperiment = useDailyExperiment({
    enabled: Boolean(note?.id),
    onChosen: () => setMessage("Đã giữ một việc nhỏ để thử hôm nay. Bạn có thể dừng bất cứ lúc nào."),
    onUndone: () => setMessage("Đã bỏ giữ việc nhỏ. Không có streak hay đánh dấu hoàn thành nào được tạo."),
    onReflected: () => setMessage("Đã lưu phần nhìn lại riêng cho thử nghiệm này."),
  });

  // The mood is read here only when this reading has a mood alternative to offer (#627, #701). The
  // quiet-days fold for "Đuối" (US-03 section 26) needs a lighter action, so it adds no read of its own.
  const moodQuery = useQuery({
    queryKey: dailyMoodKey(note?.id),
    queryFn: ({ signal }) => readDailyMood(queryClient, note!.id, signal),
    enabled: Boolean(note?.id && offersMoodAlternative(activeReading)),
    retry: false,
  });
  // A mood picked on Home that is still waiting to be saved shows here too, so both screens offer
  // the same action (#674). Memory only; this page sends nothing for it.
  const waitingPick = usePendingMoodPick(note?.id);
  const actionView = useDailyActionView(note?.id, activeReading, waitingPick?.mood ?? moodQuery.data?.mood);
  // "Hôm nay chỉ muốn đọc" (#700): shared with Home, in memory only.
  const readOnlyToday = useReadOnlyToday(note?.id, quietKind(activeReading?.quiet_day, waitingPick?.mood ?? moodQuery.data?.mood, Boolean(activeReading?.lighter_action)));
  const shownExperiment = actionView.aloneShown
    ? actionView.aloneAction?.experiment
    : actionView.lighterShown
      ? actionView.alternative?.experiment
      : shownReading?.experiment;

  const chooseExperiment = () => {
    if (!note || !activeReading || !shownExperiment) return;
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
  };

  return (
    <main className="flow-page note-detail-page">
      <header className="flow-header uv-topbar">
        <button aria-label="Quay lại" className="icon-button uv-topbar__icon" onClick={() => void navigate(-1)} type="button"><ArrowLeft aria-hidden="true" /></button>
        <span className="flow-header__step uv-topbar__title">Note hôm nay</span>
        {note ? <Link aria-label="Chia sẻ" className="icon-button uv-topbar__icon uv-topbar__icon--action" to="/card"><ShareNetwork aria-hidden="true" /></Link> : <span aria-hidden="true" className="uv-topbar__spacer" />}
      </header>

      {query.isLoading || waiting ? <LaLoading delayMs={0} text="Lá đang mở bản đọc…" variant="reading" /> : null}
      {note ? (
        <>
          {query.isError ? <p className="cache-status" role="status">Đang xem đúng bản đã mở gần nhất trên máy</p> : null}
          {availableUpdate && note.reading_projection ? (
            <ReadingUpdateGift
              activeMode={activeReading?.mode}
              detail
              onActivate={() => {
                if (!note.reading_projection || !availableUpdate) return;
                activationMutation.mutate({
                  scopeKey: note.reading_projection.scope_key,
                  revisionId: availableUpdate.revision_id,
                });
              }}
              pending={activationMutation.isPending}
              update={availableUpdate}
            />
          ) : null}
          {noWindowReasonText(note.fallback_reason) ? <p className="note-fallback-reason" data-testid="no-window-reason">{noWindowReasonText(note.fallback_reason)}</p> : null}
          {activeReading ? <ReadingContent
            content={shownReading ?? activeReading}
            currentExperiment={dailyExperiment.experiment}
            experimentError={dailyExperiment.errorMessage}
            experimentStatus={dailyExperiment.status}
            lighter={actionView.canSwitch ? { shown: actionView.lighterShown, onSwitch: actionView.switchAction, action: actionView.alternative, label: actionView.alternativeLabel } : null}
            readOnly={{ readOnly: readOnlyToday.readOnly, onToggle: readOnlyToday.toggle, quiet: readOnlyToday.quiet, quietFolded: readOnlyToday.quietFolded }}
            alone={actionView.aloneAction ? { shown: actionView.aloneShown, onSwitch: actionView.switchAlone, action: actionView.aloneAction } : null}
            onChoose={chooseExperiment}
            onReflect={(outcome) => {
              const held = dailyExperiment.experiment;
              if (!held) return;
              dailyExperiment.reflect({
                experiment_id: held.id,
                expected_version: held.version,
                outcome,
              });
            }}
            onUndo={() => {
              const held = dailyExperiment.experiment;
              if (!held) return;
              dailyExperiment.undo({ experiment_id: held.id, expected_version: held.version });
            }}
          /> : (
            <article className="reading-content reading-content--legacy">
              <header className="reading-content__intro">
                <NightSky moon planet stars={4} />
                <p className="reading-mode">Bản tương thích</p>
                <h1>{note.title}</h1>
                <p>{note.full_body}</p>
              </header>
              <ReadingDisclaimer>Nội dung tham khảo; quyền quyết định vẫn ở bạn.</ReadingDisclaimer>
            </article>
          )}

          <section aria-labelledby="daily-tarot-title" className="note-tarot-bridge">
            <p className="eyebrow">Lá Hỏi · tự bốc</p>
            <h2 id="daily-tarot-title">Còn một chỗ muốn nhìn rõ hơn?</h2>
            <p>Giữ nguyên chuyện đang nghĩ tới. Chọn một câu rồi tự rút lá để soi phần bạn thật sự làm được.</p>
            <div>
              <Link to="/tarot?origin=daily&context=general&prompt=daily-clarity">Chuyện này cần nhìn từ góc nào?</Link>
              <Link to="/tarot?origin=daily&context=energy&prompt=daily-next-step">Mình cần bỏ bớt nhịp nào?</Link>
              <Link to="/tarot?origin=daily&context=self_care&prompt=daily-self-check">Mình đang thật sự cần gì?</Link>
            </div>
          </section>

          <WeekNoteEntry />
          <p className="sr-only" aria-live="polite" role="status">{message}</p>
          {message ? <p className="home-status" aria-hidden="true">{message}</p> : null}
          <footer className="note-detail-actions uv-sticky-action">
            <button className="electric-button" disabled={isSaved || saveMutation.isPending} onClick={() => saveMutation.mutate()} type="button">
              {isSaved ? <Check aria-hidden="true" /> : <BookmarkSimple aria-hidden="true" />}
              {isSaved ? "Đã lưu" : "Lưu note"}
            </button>
          </footer>
          <Link className="text-link note-detail-back" to="/home">Cập nhật cảm xúc hôm nay</Link>
        </>
      ) : null}
      {!query.isLoading && !waiting && !note && isReadingContentRejected(query.error) ? (
        // #143 E2: a content error, not a dropped connection; reuses approved Insights sentences.
        <section className="empty-state uv-empty" role="alert">
          <div aria-hidden="true" className="uv-empty-art"><img alt="" src="/assets/ultraviolet/moon.webp" /></div>
          <h1>Chưa mở được bản đọc.</h1>
          <p>Không cần điền lại khi thông tin đã đủ.</p>
        </section>
      ) : !query.isLoading && !waiting && !note ? (
        <section className="empty-state uv-empty" role="alert">
          <div aria-hidden="true" className="uv-empty-art"><img alt="" src="/assets/ultraviolet/moon.webp" /></div>
          <h1>Chưa mở được note.</h1>
          <button className="electric-button" onClick={() => void query.refetch()} type="button">Thử lại</button>
        </section>
      ) : null}
    </main>
  );
}
