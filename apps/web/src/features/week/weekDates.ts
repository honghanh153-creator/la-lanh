/** The week of the Note Tuần: Monday to Sunday in Vietnam time (US-26 §2). The server is the source of truth;
 * this only tells the screen which `week_start` counts as "this week", so an older answer is never shown as current. */
const WEEK_TIMEZONE = "Asia/Ho_Chi_Minh";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: WEEK_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** `YYYY-MM-DD` of the Monday of the week that contains `now`, in Vietnam time. */
export function currentWeekStart(now: Date = new Date()): string {
  const [year, month, day] = dayFormat.format(now).split("-").map(Number);
  const local = new Date(Date.UTC(year, month - 1, day));
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
  return local.toISOString().slice(0, 10);
}

/** "14/12 – 20/12" from two `YYYY-MM-DD` dates. */
export function formatWeekRange(start: string, end: string): string {
  const short = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  return `${short(start)} – ${short(end)}`;
}
