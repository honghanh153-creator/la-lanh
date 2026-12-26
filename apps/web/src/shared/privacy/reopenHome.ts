/**
 * [Mở lại] (AC-CN11): load Trang chủ as a fresh document, so no component state or query cache
 * from before the hide survives, and replace the neutral page in history.
 */
export function reopenHome(): void {
  window.location.replace("/home");
}
