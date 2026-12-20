import type { WeekNote } from "../../shared/api/client";

/**
 * PENDING copy (#1115, US-26): every sentence below is a draft that no one has approved.
 * It is not in copy_registry.json and must not be marked approved here, except two generic labels reused
 * verbatim from approved registry entries: `retry` "Thử lại" (month.ui.retry) and `backIcon` "Quay lại"
 * (web.money.back). Those two are not new copy; the list for review is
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

/** Precision sentences, chosen only by the label the server sends; the screen never works it out itself. */
export const WEEK_PRECISION_COPY: Record<WeekNote["precision"], string> = {
  exact: "Đọc theo ngày, giờ và nơi sinh của bạn.",
  approx: "Đọc theo ngày sinh và giờ sinh gần đúng. Phần cần giờ chính xác chưa nói chắc.",
  date_only: "Đọc theo ngày sinh. Chưa có giờ sinh nên phần cần giờ chưa nói.",
};
