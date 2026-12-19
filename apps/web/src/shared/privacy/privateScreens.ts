/**
 * The one list of files that hold a free-text control (US-28 AC-CN01, AC-CN02). Che nhanh must
 * empty every screen that holds words or choices in memory, so a file with a text box that is not
 * listed here turns `privateScreens.test.ts` red (R17). Paths are relative to `apps/web/src`.
 *
 *  - wired:  the screen shows the Che nhanh button and registers a clearer (`useQuickHideClearer`).
 *  - todo:   a real screen that still has to be wired. Each one is a task in #1278; none may stay.
 *  - exempt: no Che nhanh, with the reason. A reason must say why nothing private is on screen.
 */
export type PrivateScreen =
  | { status: "wired" }
  | { status: "todo"; note: string }
  | { status: "exempt"; reason: string };

export const PRIVATE_SCREENS: Record<string, PrivateScreen> = {
  "features/tarot/TarotPage.tsx": { status: "wired" },
  "features/birth/BirthDatePage.tsx": { status: "wired" },
  "features/birth/BirthDateEdit.tsx": { status: "wired" },
  "features/birth/BirthSupplementPage.tsx": { status: "wired" },
  "features/birth/OptionalBirthDetails.tsx": { status: "exempt", reason: "chỉ là một ô trong màn khai sinh; màn chứa nó (BirthDatePage) có nút và xóa luôn ô này" },
  "features/radar/RadarStartPage.tsx": { status: "wired" },
  "features/radar/PublicRadarPage.tsx": { status: "wired" },
  "features/studio/ContentStudioPage.tsx": { status: "exempt", reason: "công cụ nội bộ của người viết nội dung, không có dữ liệu người dùng" },
  "features/matching/MatchingPage.tsx": { status: "exempt", reason: "chưa có đường vào (US-14 Deferred), không nằm trong router" },
  "features/la-chung/InviteStartPage.tsx": { status: "exempt", reason: "La Chung đã ngừng, không nằm trong router (RetiredFeaturePage)" },
  "features/la-chung/PublicResponsePage.tsx": { status: "exempt", reason: "La Chung đã ngừng, không nằm trong router (RetiredFeaturePage)" },
};
