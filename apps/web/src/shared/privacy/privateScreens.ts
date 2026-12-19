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
  "features/birth/BirthDatePage.tsx": { status: "todo", note: "ngày sinh của chính người dùng, đang gõ" },
  "features/birth/BirthDateEdit.tsx": { status: "todo", note: "sửa ngày sinh" },
  "features/birth/BirthSupplementPage.tsx": { status: "todo", note: "giờ và nơi sinh" },
  "features/birth/OptionalBirthDetails.tsx": { status: "todo", note: "nơi sinh, nằm trong màn khai sinh" },
  "features/radar/RadarStartPage.tsx": { status: "todo", note: "tên gọi và ngày sinh của người ấy" },
  "features/radar/PublicRadarPage.tsx": { status: "todo", note: "ngày sinh của người nhận lời mời, nằm ngoài AppShell" },
  "features/studio/ContentStudioPage.tsx": { status: "exempt", reason: "công cụ nội bộ của người viết nội dung, không có dữ liệu người dùng" },
  "features/matching/MatchingPage.tsx": { status: "exempt", reason: "chưa có đường vào (US-14 Deferred), không nằm trong router" },
  "features/la-chung/InviteStartPage.tsx": { status: "exempt", reason: "La Chung đã ngừng, không nằm trong router (RetiredFeaturePage)" },
  "features/la-chung/PublicResponsePage.tsx": { status: "exempt", reason: "La Chung đã ngừng, không nằm trong router (RetiredFeaturePage)" },
};
