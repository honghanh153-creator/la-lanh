/**
 * The one list of screens that hold private words or choices (US-28 AC-CN01). A later PR puts
 * <QuickHideButton /> and useQuickHideClearer on a screen and turns its `wired` to true; from then
 * on privateScreens.test.ts refuses a listed file without both. `wired: false` means the screen
 * has NO Che nhanh yet.
 */
export type PrivateScreen = {
  id: string;
  /** Router paths that show the screen. */
  routes: readonly string[];
  /** Component files, relative to apps/web/src. */
  files: readonly string[];
  wired: boolean;
};

export const PRIVATE_SCREENS: readonly PrivateScreen[] = [
  {
    id: "tarot",
    routes: ["/tarot", "/tarot/:sessionId"],
    files: ["features/tarot/TarotPage.tsx"],
    wired: false,
  },
  { id: "birth-date", routes: ["/birth"], files: ["features/birth/BirthDatePage.tsx"], wired: false },
  // `/birth?edit=1`
  { id: "birth-date-edit", routes: ["/birth"], files: ["features/birth/BirthDateEdit.tsx"], wired: false },
  {
    id: "birth-time-place",
    routes: ["/birth-time"],
    files: ["features/birth/BirthSupplementPage.tsx"],
    wired: false,
  },
  {
    id: "radar-invite",
    routes: ["/radar/invite", "/vong-la/setup"],
    files: ["features/radar/RadarStartPage.tsx"],
    wired: false,
  },
  {
    id: "radar-recipient",
    routes: ["/radar/i/:token"],
    files: ["features/radar/PublicRadarPage.tsx"],
    wired: false,
  },
  // Also private by US-28 "Định nghĩa" (ô hỏi tháng) and "Việc còn lại" (Trang chủ).
  {
    id: "month-ask",
    routes: ["/hoi-thang", "/insights", "/natal"],
    files: ["features/month/MonthAskPage.tsx", "features/month/MonthOverviewCard.tsx"],
    wired: false,
  },
  { id: "home", routes: ["/home"], files: ["features/home/HomePage.tsx"], wired: false },
];

/** Files with input fields that need no button, each with the reason. */
export const EXEMPT_FILES: Readonly<Record<string, string>> = {
  "features/studio/ContentStudioPage.tsx": "Công cụ nội bộ soạn nội dung, không phải màn của người dùng.",
  "features/companion-lab/CompanionLabPage.tsx": "Trang so sánh cho QA, không đọc hay ghi dữ liệu cá nhân.",
  "features/matching/MatchingPage.tsx": "Không có đường vào: không route nào dùng màn này.",
  "features/la-chung/InviteStartPage.tsx": "Không có đường vào: tính năng Lá Chứng đã ngừng.",
  "features/la-chung/PublicResponsePage.tsx": "Không có đường vào: tính năng Lá Chứng đã ngừng.",
};

/** What a wired screen's source still lacks. */
export function missingQuickHideWiring(source: string): string[] {
  const missing: string[] = [];
  if (!/<QuickHideButton\b/.test(source)) missing.push("QuickHideButton");
  if (!/useQuickHideClearer\(/.test(source)) missing.push("useQuickHideClearer");
  return missing;
}
