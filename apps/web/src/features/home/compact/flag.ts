/**
 * #1277 Trang chủ gọn (7-week plan, week 4). Built and kept off: turning it on is a release for
 * real users (R2 kind 2) and needs the support line on the Nghỉ page approved (see restCopy.ts).
 * With this false, Trang chủ and the bottom bar are what they were. A test keeps this false.
 */
export const HOME_COMPACT_ON = false;

/** Read through a function so a test can turn it on without editing the constant. */
export function homeCompactOn(): boolean {
  return HOME_COMPACT_ON;
}
