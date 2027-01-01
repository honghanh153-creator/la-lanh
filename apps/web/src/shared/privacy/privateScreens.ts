/**
 * The one list of screens that hold private words or choices (US-28 AC-CN01). A new screen gets both
 * <QuickHideButton /> and useQuickHideClearer, then `wired: true`; from then
 * on privateScreens.test.ts refuses a listed file without both. `wired: false` means the screen
 * has NO Che nhanh yet.
 */
export type PrivateScreen = {
  id: string;
  /** Router paths that show the screen. */
  routes: readonly string[];
  /** Component files, relative to apps/web/src. */
  files: readonly string[];
  /** Pieces shown inside `files`, which hold their words and carry the button for them. */
  parts?: readonly string[];
  /** A hook the screen calls that registers the clearer for it, when the screen does not do so itself. */
  clearerVia?: { hook: string; file: string };
  wired: boolean;
};

export const PRIVATE_SCREENS: readonly PrivateScreen[] = [
  {
    id: "tarot",
    routes: ["/tarot", "/tarot/:sessionId"],
    files: ["features/tarot/TarotPage.tsx"],
    wired: true,
  },
  {
    id: "birth-date",
    routes: ["/birth"],
    files: ["features/birth/BirthDatePage.tsx"],
    parts: ["features/birth/OptionalBirthDetails.tsx"],
    wired: true,
  },
  // `/birth?edit=1`
  { id: "birth-date-edit", routes: ["/birth"], files: ["features/birth/BirthDateEdit.tsx"], wired: true },
  {
    id: "birth-time-place",
    routes: ["/birth-time"],
    files: ["features/birth/BirthSupplementPage.tsx"],
    wired: true,
  },
  {
    id: "radar-invite",
    routes: ["/radar/invite", "/vong-la/setup"],
    files: ["features/radar/RadarStartPage.tsx"],
    wired: true,
  },
  {
    id: "radar-recipient",
    routes: ["/radar/i/:token"],
    files: ["features/radar/PublicRadarPage.tsx"],
    wired: true,
  },
  // Also private by US-28 "Định nghĩa" (ô hỏi tháng) and "Việc còn lại" (Trang chủ).
  {
    id: "month-ask",
    routes: ["/hoi-thang"],
    files: ["features/month/MonthAskPage.tsx"],
    wired: true,
  },
  {
    id: "insights",
    routes: ["/insights", "/natal"],
    files: ["features/insights/InsightsPage.tsx"],
    parts: ["features/month/MonthOverviewCard.tsx"],
    wired: true,
  },
  { id: "home", routes: ["/home"], files: ["features/home/HomePage.tsx"], wired: true },
  // US-28 AC-CN09 / US-29 AC-B29. The route exists only while the backpack switch is on.
  {
    id: "backpack",
    routes: ["/ganh-hom-nay"],
    files: ["features/ganh-hom-nay/BackpackPage.tsx"],
    clearerVia: { hook: "useBackpackLifetime", file: "features/ganh-hom-nay/useBackpackLifetime.ts" },
    wired: true,
  },
];

/** Files with input fields that need no button, each with the reason. */
export const EXEMPT_FILES: Readonly<Record<string, string>> = {
  "features/card/CardPage.tsx": "Ô chỉ đọc để chép link chia sẻ, người dùng không gõ gì vào đó.",
  "features/studio/ContentStudioPage.tsx": "Công cụ nội bộ soạn nội dung, không phải màn của người dùng.",
  "features/companion-lab/CompanionLabPage.tsx": "Trang so sánh cho QA, không đọc hay ghi dữ liệu cá nhân.",
  "features/matching/MatchingPage.tsx": "Không có đường vào: không route nào dùng màn này.",
  "features/la-chung/InviteStartPage.tsx": "Không có đường vào: tính năng Lá Chứng đã ngừng.",
  "features/la-chung/PublicResponsePage.tsx": "Không có đường vào: tính năng Lá Chứng đã ngừng.",
};

/** What a wired screen's source still lacks. */
export function missingQuickHideWiring(source: string, via?: { hook: string; source: string }): string[] {
  const missing: string[] = [];
  if (!/<QuickHideButton\b/.test(source)) missing.push("QuickHideButton");
  const registers = /useQuickHideClearer\(/;
  const throughHook = via !== undefined && new RegExp(`\\b${via.hook}\\(`).test(source) && registers.test(via.source);
  if (!registers.test(source) && !throughHook) missing.push("useQuickHideClearer");
  return missing;
}

const TYPED_INPUTS = new Set(["text", "number", "email", "date", "time", "search", "tel", "url", "password"]);

/** Whether a source has a field people type into: textarea, a text-like input, or contentEditable (AC-CN02). */
export function hasTypingField(source: string): boolean {
  if (/<textarea\b/.test(source) || /\bcontentEditable\b/i.test(source)) return true;
  return source.split(/<input\b/).slice(1).some((rest) => {
    // Up to the end of this tag; `=>` in a handler does not end it.
    const tag = /^(?:[^>]|(?<==)>)*/.exec(rest)?.[0] ?? "";
    const type = /\btype=(?:"([^"]*)"|\{)/.exec(tag);
    if (!type) return true;
    // A computed type counts as typing: the reader of the list decides.
    return type[1] === undefined || TYPED_INPUTS.has(type[1]);
  });
}
