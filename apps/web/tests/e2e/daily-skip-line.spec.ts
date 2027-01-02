import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

// #1118 AC2: a reader without an exact birth time could not see that the small action may be
// skipped. The API bodies in docs/reviews/2026-12-31-1118-skip-line-evidence/real-daily/ were
// captured from the real GET /v1/daily-note in-process (capture_skip_line_daily.py, no flag
// changed). The page is the real build; only the network is replayed. Synthetic data.
const HERE = dirname(fileURLToPath(import.meta.url));
const EVIDENCE = resolve(HERE, "../../../../docs/reviews/2026-12-31-1118-skip-line-evidence");
const SHOTS = process.env.SKIP_LINE_SHOTS_DIR ?? resolve(HERE, "../../test-results/1118-skip-line");
const SKIP = "Không hợp với tình huống của bạn thì bỏ qua.";

type Note = {
  id: string;
  reading_projection: { active: { experiment: { permission: string } | null } };
};
const load = (name: string) =>
  JSON.parse(readFileSync(resolve(EVIDENCE, "real-daily", `${name}.json`), "utf8")) as Note;

const session = {
  state: "active",
  onboarding_status: "completed",
  expires_at: "2100-01-01T00:00:00Z",
  resumed: true,
  session_epoch: "epoch-test",
};
let current: Note;

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: session };
    case "GET /v1/daily-note":
      return { status: 200, json: current };
    case `GET /v1/daily-note/${current?.id}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: current.id, mood: "Rực", checked_in_at: "2026-12-31T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
    case "GET /v1/saved-notes":
      return { status: 200, json: [] };
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    case "GET /v1/radar/weekly":
      return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/month/status":
      return { status: 200, json: { available: false, month: "2026-12", presets: [] } };
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 1, birth_time_mode: "unknown", time_precision: "unknown", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}

let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const reply = answer(key);
    if (!reply) {
      unmocked.push(key);
      await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
      return;
    }
    await route.fulfill(reply);
  });
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
});

for (const name of ["date-only", "approximate", "exact"] as const) {
  test(`${name}: the Daily note page says once that the action may be skipped, 360 and 390px (#1118 AC2)`, async ({ page }, testInfo) => {
    current = load(name);
    expect(current.reading_projection.active.experiment === null, "only the exact-time reader gets a keepable card").toBe(name !== "exact");
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/note/today");
      const skip = page.getByText(SKIP, { exact: true });
      await expect(skip).toHaveCount(1);
      await expect(skip).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      mkdirSync(resolve(SHOTS, testInfo.project.name), { recursive: true });
      await skip.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(SHOTS, testInfo.project.name, `${name}-note-${width}.png`), animations: "disabled", scale: "css" });
    }
  });
}
