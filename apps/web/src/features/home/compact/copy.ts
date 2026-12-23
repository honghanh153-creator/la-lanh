/**
 * PENDING copy (#1277, US-27): every sentence below is a draft that no one has approved.
 * It is not in copy_registry.json and must not be marked approved here. The list for review is
 * docs/reviews/2026-12-20-home-compact-1277/copy-pending.md. Plain everyday speech (R15), no
 * technical cause. Only shown when HOME_COMPACT_ON is true.
 */
export const HOME_COMPACT_COPY = {
  restButton: "Nghỉ",
  monthLink: "Hỏi tháng này",
  navWeek: "Tuần này",
  navTarot: "Tarot",
  restTitle: "Nghỉ một chút",
  restLine1: "Không cần làm gì. Không cần đọc gì.",
  restBreath: "Hít vào chậm. Thở ra chậm.",
  restBack: "Về Hôm nay",
} as const;

/**
 * The support line for someone thinking of hurting themselves. NO approved sentence exists on the
 * client (it comes from the server, as approved), and the Nghỉ page makes no request. So it stays
 * null until the owner approves a sentence for this page (owner-release-check, R2 kind 3);
 * a test refuses HOME_COMPACT_ON=true while it is null.
 */
export const REST_SUPPORT_LINE: string | null = null;
