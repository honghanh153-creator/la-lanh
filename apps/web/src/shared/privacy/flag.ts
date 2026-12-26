/**
 * #1278 Che nhanh (US-28). Built and kept off: the copy is still pending and turning it on is a
 * release for real users. With this false there is no button and the neutral page sends the
 * reader to Trang chủ. A test keeps this false (AC-CN16).
 */
export const QUICK_HIDE_ON = false;

/** Read through a function so a test can turn it on without editing the constant. */
export function quickHideOn(): boolean {
  return QUICK_HIDE_ON;
}
