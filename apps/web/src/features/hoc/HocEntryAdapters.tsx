import { N1_CHECK_KIN_LINE } from "./copy";
import type { BackpackTopic, CourseId } from "./lessons";

/**
 * Ready-to-wire entry adapters for integrating Track A2 later (do not mount
 * outside features/hoc/ while HOC_ENABLED is false).
 */

export interface ExploreHocEntryProps {
  onOpenHoc: (courseId?: CourseId) => void;
}

/** Entry card for Khám phá (bottom nav stays unchanged per Appendix C §B1). */
export function ExploreHocEntry({ onOpenHoc }: ExploreHocEntryProps) {
  return (
    <button
      type="button"
      className="hoc-adapter-card"
      onClick={() => onOpenHoc()}
    >
      <span className="hoc-pill">Mục trong Khám phá</span>
      <strong className="hoc-adapter-title">Học cùng Lá</strong>
      <span className="hoc-adapter-desc">
        4 nhóm bài ngắn về ranh giới, tự tin, kết bạn và chuyện thường ngày.
      </span>
    </button>
  );
}

export interface BackpackHocEntryProps {
  topic: BackpackTopic;
  label: string;
  onOpenLesson: (topic: BackpackTopic) => void;
}

/** Entry chip/button from Gánh hôm nay backpack into its matched lesson. */
export function BackpackHocEntry({
  topic,
  label,
  onOpenLesson,
}: BackpackHocEntryProps) {
  return (
    <button
      type="button"
      className="hoc-adapter-inline"
      onClick={() => onOpenLesson(topic)}
    >
      <span>Đọc bài ngắn: {label}</span>
    </button>
  );
}

export interface CheckKinHocLinkProps {
  onOpenTanCrush: () => void;
}

/**
 * N1 generic 1-line link for Check kín.
 * Intentionally accepts zero Check kín result data so everyone sees the exact
 * same line regardless of Check kín outcome.
 */
export function CheckKinHocLink({ onOpenTanCrush }: CheckKinHocLinkProps) {
  return (
    <p className="hoc-check-kin-line">
      <button
        type="button"
        className="hoc-link-btn"
        onClick={onOpenTanCrush}
      >
        {N1_CHECK_KIN_LINE}
      </button>
    </p>
  );
}

export interface TodayHocBannerProps {
  onOpenHoc: () => void;
}

/** Entry card for Lá diễn hôm nay ("Bài học hôm nay"). */
export function TodayHocBanner({ onOpenHoc }: TodayHocBannerProps) {
  return (
    <button
      type="button"
      className="hoc-adapter-card hoc-adapter-banner"
      onClick={onOpenHoc}
    >
      <span className="hoc-pill hoc-pill-leaf">Bài học hôm nay</span>
      <strong className="hoc-adapter-title">Một ý nhỏ đọc trong 2 phút</strong>
      <span className="hoc-adapter-desc">
        Không lưu tiến độ, không có ô gõ chữ, muốn thử thì thử.
      </span>
    </button>
  );
}
