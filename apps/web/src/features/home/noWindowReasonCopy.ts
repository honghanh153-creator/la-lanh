// The line on Today when the API chose another topic because nothing in the reading held across the whole
// possible birth-time window (#1117 AC2, `fallback_reason = no_window_stable_factor`, PR #1152). The API only
// returns that reason while its switch is on (off by default), and this line is registered in
// apps/api/app/domains/content/copy_registry.json as `pending`: it is not shown until the registry approves it.
// `approved` here and the registry status change together (same pattern as insights/precisionReasonCopy.ts);
// noWindowReasonCopy.test.ts pins the two, so a copy batch that approves the entry makes that test fail until
// this flag is set to true. While `approved` is false the screen keeps its current wording.
export const NO_WINDOW_REASON = {
  id: "daily-note.fallback.no-window-stable-factor",
  text: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc.",
  approved: false,
};

/** The reason code the API sends (packages/contracts FallbackReason). */
export const NO_WINDOW_REASON_CODE = "no_window_stable_factor";

/** The sentence for this note, or null: another reason, no reason, or a sentence the registry has not approved. */
export const noWindowReasonText = (fallbackReason: string | null | undefined): string | null =>
  fallbackReason === NO_WINDOW_REASON_CODE && NO_WINDOW_REASON.approved ? NO_WINDOW_REASON.text : null;
