// Reason sentences for a reading made without an exact birth time or without a birthplace (#1117 AC1).
// Both are registered in apps/api/app/domains/content/copy_registry.json as `pending` and are not
// shown until the registry approves them. `approved` here and the registry status change together
// (same pattern as profile/historyClearCopy.ts); precisionReasonCopy.test.ts pins the two, so a
// copy batch that approves an entry makes that test fail until this flag is set to true.
// While `approved` is false the screen keeps its current, already approved wording.
export type PrecisionReason = { id: string; text: string; approved: boolean };

export const PRECISION_REASONS: Record<"notExact" | "noPlace", PrecisionReason> = {
  notExact: {
    id: "web.insights.precision-reason.not-exact",
    text: "Phần tính chỉ dùng những gì không đổi dù bạn sinh lúc mấy giờ. Phần đọc là cách Lá nói về chúng, bạn tự thấy hợp hay không.",
    approved: false,
  },
  noPlace: {
    id: "web.insights.precision-reason.no-place",
    text: "Chưa có nơi sinh nên Lá chỉ tính những gì không đổi theo nơi. Phần đọc vẫn chỉ là gợi ý để bạn tự đối chiếu.",
    approved: false,
  },
};

/** The sentence, or null while the registry has not approved it. */
export const precisionReasonText = (key: keyof typeof PRECISION_REASONS): string | null => {
  const reason = PRECISION_REASONS[key];
  return reason.approved ? reason.text : null;
};

/**
 * Which sentence fits a reader whose overview is locked (#1117 AC1, #1201): an exact time without a saved
 * birthplace gets "no place"; any other time (unknown or approximate) gets "not exact". Null when the saved
 * state is not known yet, so nothing is claimed from a failed or pending lookup.
 */
export const lockedReasonKey = (
  state: { birth_time_mode?: string | null; time_precision?: string | null; place_display_name?: string | null; timezone_id?: string | null } | undefined,
): keyof typeof PRECISION_REASONS | null => {
  if (!state) return null;
  const hasTime = state.birth_time_mode === "exact" && state.time_precision === "exact";
  const hasPlace = Boolean(state.place_display_name && state.timezone_id);
  if (hasTime) return hasPlace ? null : "noPlace";
  return "notExact";
};
