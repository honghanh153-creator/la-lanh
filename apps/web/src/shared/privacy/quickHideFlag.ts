/**
 * #1278 Che nhanh (7-week plan, week 4). Built and kept off: it needs the owner to approve the
 * privacy wording before release (R2 kind 3). With this false there is no button, `/che` leads
 * straight back to Trang chủ, and the app is what it was. A test keeps this false.
 */
export const QUICK_HIDE_ON = false;

/** Read through a function so a test can turn it on without editing the constant. */
export function quickHideOn(): boolean {
  return QUICK_HIDE_ON;
}
