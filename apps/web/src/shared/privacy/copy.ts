/**
 * US-28 placeholder sentences. Each mirrors apps/api/app/domains/content/copy_registry.json by id
 * (copy.test.ts keeps them equal) as `privacy` and `pending`: only the owner can approve them
 * (owner-release-check). The flag is off, so none reaches a reader.
 */
export const QUICK_HIDE_COPY = {
  "web.quickhide.button": "Che nhanh",
  "web.quickhide.page.confirm": "Đã che màn hình.",
  "web.quickhide.page.reopen": "Mở lại",
  "web.quickhide.announce": "Đã che",
} as const;

/** The app's general name, used as the tab title on the neutral page (AC-CN10). */
export const APP_NAME = "Lá Lành";
