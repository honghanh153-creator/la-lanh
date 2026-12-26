import type { WeekNote } from "../../shared/api/client";

/**
 * PENDING copy (#1115, US-26): not every sentence below is approved; some are still drafts.
 * Each is filed in copy_registry.json as `web.week.*` (ids in WEEK_COPY_IDS), and only that entry says
 * whether it is `pending` or `approved` (with approver, date and digest of the exact sentence). Two generic
 * labels are reused verbatim from approved registry entries: `retry` "Thử lại" (month.ui.retry) and
 * `backIcon` "Quay lại" (web.money.back). Those two are not new copy; the list for review is
 * docs/reviews/2026-12-12-week-note-1115/copy-pending.md. Plain everyday speech (R15), no technical cause.
 */
export const WEEK_COPY = {
  entry: "Xem cả tuần này",
  title: "Cả tuần này",
  weekLabel: "Tuần",
  back: "Về Note hôm nay",
  backIcon: "Quay lại",
  loading: "Lá đang mở bản tuần…",
  retry: "Thử lại",
  insufficientTitle: "Tuần này chưa đủ để nói.",
  insufficientBody: "Lá không nói điều chưa có căn cứ. Note hôm nay vẫn đọc được.",
  errorTitle: "Chưa mở được bản tuần.",
  errorBody: "Note hôm nay vẫn đọc được.",
  offlineTitle: "Chưa có mạng.",
  offlineBody: "Máy này chưa có bản tuần nào để mở.",
  stored: "Bản đã mở trước đó trên máy này, chưa cập nhật.",
  rolloverNotice: "Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước.",
  rolloverAction: "Xem tuần mới",
} as const;

/** Registry ids of the sentences above; the two reused labels (retry, backIcon) keep their approved ids. */
export const WEEK_COPY_IDS: Record<keyof typeof WEEK_COPY, string> = {
  entry: "web.week.entry",
  title: "web.week.title",
  weekLabel: "web.week.label",
  back: "web.week.back",
  backIcon: "web.money.back",
  loading: "web.week.loading",
  retry: "month.ui.retry",
  insufficientTitle: "web.week.insufficient.title",
  insufficientBody: "web.week.insufficient.body",
  errorTitle: "web.week.error.title",
  errorBody: "web.week.error.body",
  offlineTitle: "web.week.offline.title",
  offlineBody: "web.week.offline.body",
  stored: "web.week.stored",
  rolloverNotice: "web.week.rollover.notice",
  rolloverAction: "web.week.rollover.action",
};

/** Precision sentences, chosen only by the label the server sends; the screen never works it out itself. */
export const WEEK_PRECISION_COPY: Record<WeekNote["precision"], string> = {
  exact: "Đọc theo ngày, giờ và nơi sinh của bạn.",
  approx: "Đọc theo ngày sinh và giờ sinh gần đúng. Phần cần giờ chính xác chưa nói chắc.",
  date_only: "Đọc theo ngày sinh. Chưa có giờ sinh nên phần cần giờ chưa nói.",
};

export const WEEK_PRECISION_COPY_IDS: Record<WeekNote["precision"], string> = {
  exact: "web.week.precision.exact",
  approx: "web.week.precision.approx",
  date_only: "web.week.precision.date_only",
};
