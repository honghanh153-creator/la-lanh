import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page, type Request } from "@playwright/test";

// US-03 section 26 ("Ngày chỉ đọc"): the small-action box starts folded on a quiet day and on a day
// with the mood "Đuối", and starts open when the server's `daily_quiet_days` setting is off. Three
// cases, each on Home and on the note page, at 360 and 390px. Nothing is written to the server or the
// device. Synthetic data only. Screenshots go to QUIET_SHOTS_DIR when it is set (the PR evidence in
// docs/reviews/2026-12-21-ngay-chi-doc/), else to test-results.
const OUT_DIR = process.env.QUIET_SHOTS_DIR
  ? resolve(process.env.QUIET_SHOTS_DIR)
  : resolve(dirname(fileURLToPath(import.meta.url)), "../../test-results/quiet-days");
mkdirSync(OUT_DIR, { recursive: true });

const NOTE_ID = "note-test";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";
const LIGHT = "Rót một ly nước, ngồi xuống ghế gần nhất, uống chậm từng ngụm và nhìn ra cửa sổ cho tới khi thấy vai mình thả lỏng hơn.";
const HOOK = "Đừng biến mình thành deadline.";
const QUIET_LINE = "Hôm nay chỉ đọc, không có việc nào.";
const ASK_DAY = "Cho mình một việc nhỏ";
const ASK_TIRED = "Xem việc nhẹ hơn";
const FOLD = "Hôm nay chỉ muốn đọc";
const cues = { observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const baseNote = {
  id: NOTE_ID, note_date: "2026-09-02", title: HOOK,
  body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null,
  created_at: "2026-09-02T00:00:00Z",
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "exact",
      sections: {
        hook: HOOK, thesis: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
        manifestation: "Ngoài đời có thể trông như việc bạn cố thêm một chút dù đã mệt.",
        transit: null, micro_action: OWN,
      },
      experiment: { action_key: "d".repeat(64), action: OWN, ...cues },
      lighter_action: { action: LIGHT, weight: "light", experiment: { action_key: "e".repeat(64), action: LIGHT, ...cues } },
      evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-02T00:00:00Z",
    },
  },
};

type Case = {
  name: string; quiet_day: boolean | undefined; mood: string; folded: boolean; ask: string;
  /** An action the reader kept earlier (AC-QUIET-06). */
  held?: boolean;
  /** False: the reading has no approved lighter action yet (AC-QUIET-05). */
  lighter?: boolean;
};
const HELD = "Uống một ly nước rồi ngồi yên hai phút.";
const heldExperiment = {
  id: "10000000-0000-4000-8000-000000000001", version: 1, daily_note_id: NOTE_ID, revision_id: "00000000-0000-4000-8000-000000000010",
  state: "chosen", background_lens: "auto", action_key: "f".repeat(64), action: HELD, ...cues, outcome: null,
  created_at: "2026-09-02T00:00:00Z", updated_at: "2026-09-02T00:00:00Z", expires_at: "2026-10-02T00:00:00Z", reflected_at: null,
};

function noteFor(quiet_day: boolean | undefined, lighter = true) {
  const full = baseNote.reading_projection.active;
  const active = lighter ? full : Object.fromEntries(Object.entries(full).filter(([key]) => key !== "lighter_action"));
  return {
    ...baseNote,
    reading_projection: { ...baseNote.reading_projection, active: quiet_day === undefined ? active : { ...active, quiet_day } },
  };
}

let current: Case;
function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: noteFor(current.quiet_day, current.lighter) };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: NOTE_ID, mood: current.mood, checked_in_at: "2026-09-02T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: current.held ? heldExperiment : null };
    case "GET /v1/saved-notes":
      return { status: 200, json: [] };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    case "GET /v1/month/status":
      return { status: 200, json: { available: false, month: "2026-09", presets: [] } };
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    // Hôm nay always lists kept pairs, so a stored pair can be turned off; none here.
    case "GET /v1/radar/weekly":
      return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    default:
      return null;
  }
}

let unmocked: string[] = [];
let writes: string[] = [];
async function install(page: Page) {
  unmocked = [];
  writes = [];
  await page.route("**/v1/**", async (route) => {
    const method = route.request().method();
    const key = `${method} ${new URL(route.request().url()).pathname}`;
    if (method !== "GET" && key !== "POST /v1/session/renew") writes.push(key);
    const reply = answer(key);
    if (!reply) {
      unmocked.push(key);
      await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
      return;
    }
    await route.fulfill(reply);
  });
}
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
  expect(writes, "folding or opening never writes to the server").toEqual([]);
});

const stored = (page: Page) => page.evaluate(() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()]));

async function expectFits(page: Page, width: number, label: string) {
  const button = page.getByRole("button", { name: label, exact: true });
  await expect(button).toBeVisible();
  const layout = await page.evaluate((name) => {
    const control = Array.from(document.querySelectorAll("button")).find((el) => el.textContent?.trim() === name)!;
    const r = control.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      vw: window.innerWidth, left: r.left, right: r.right, height: r.height,
      clipped: control.scrollWidth > control.clientWidth || control.scrollHeight > control.clientHeight,
    };
  }, label);
  expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
  expect(layout.left, `${label} left edge at ${width}px`).toBeGreaterThanOrEqual(0);
  expect(layout.right, `${label} right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
  expect(layout.clipped, `${label} is not clipped at ${width}px`).toBe(false);
  expect(layout.height, `${label} is a 44px target at ${width}px`).toBeGreaterThanOrEqual(44);
}

const CASES: Case[] = [
  { name: "quiet-day", quiet_day: true, mood: "Chill", folded: true, ask: ASK_DAY },
  { name: "mood-tired", quiet_day: false, mood: "Đuối", folded: true, ask: ASK_TIRED },
  // The setting is off: the server sends no `quiet_day` at all, on a day that would be quiet and with
  // the mood "Đuối". The box starts open, as it did before section 26 (AC-QUIET-11).
  { name: "flag-off", quiet_day: undefined, mood: "Đuối", folded: false, ask: "" },
];

for (const scenario of CASES) {
  for (const [screen, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
    test(`${scenario.name} on ${screen}: ${scenario.folded ? "starts folded, one press opens it" : "starts open"}, at 360 and 390px`, async ({ page }, testInfo) => {
      current = scenario;
      await install(page);
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expect(page.getByRole("heading", { name: HOOK })).toBeVisible();
        const shot = (state: string) =>
          page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${scenario.name}-${screen}-${width}-${state}.png`), fullPage: true, animations: "disabled", scale: "css" });

        if (!scenario.folded) {
          // Flag off: open box, the lighter action for "Đuối", the ordinary fold button, no quiet line.
          await expect(page.getByText(LIGHT, { exact: true })).toBeVisible();
          await expect(page.getByText(QUIET_LINE)).toHaveCount(0);
          await expectFits(page, width, FOLD);
          await shot("open");
          continue;
        }

        await expect(page.getByText(QUIET_LINE).first()).toBeVisible();
        await expect(page.getByText(OWN, { exact: true })).toHaveCount(0);
        await expect(page.getByText(LIGHT, { exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Giữ để thử hôm nay" })).toHaveCount(0);
        await expectFits(page, width, scenario.ask);
        expect(await page.locator("body").innerText(), "no count of days, no streak, no blame").not.toMatch(/chuỗi|bỏ lỡ|tiếc/i);
        await shot("folded");

        // The browser fetches each font file of the bundle only when a weight is first drawn, which can fall
        // inside the count below (CI once saw the 900 file). Load them all first: the count stays at zero for everything.
        await page.evaluate(async () => {
          const loading: Promise<FontFace>[] = [];
          document.fonts.forEach((face) => { loading.push(face.load()); });
          await Promise.all(loading);
        });

        const url = page.url();
        const storedBefore = await stored(page);
        // Kept as text, so a failure names the request (a red CI run once showed only "Received 1").
        const requests: string[] = [];
        const count = (request: Request) => { requests.push(`${request.method()} ${request.url()} (${request.resourceType()})`); };
        page.on("request", count);
        await page.getByRole("button", { name: scenario.ask, exact: true }).focus();
        await page.keyboard.press("Enter");
        // Opened: the action (the lighter one on a "Đuối" day) and the ordinary fold button.
        await expect(page.getByText(scenario.mood === "Đuối" ? LIGHT : OWN, { exact: true })).toBeVisible();
        await expectFits(page, width, FOLD);
        await expect(page.getByText(QUIET_LINE)).toHaveCount(0);
        page.off("request", count);
        expect(requests.length, `no request while opening, saw: ${requests.join(" | ")}`).toBe(0);
        expect(page.url(), "stays on the same screen").toBe(url);
        expect(await stored(page), "nothing written to device storage").toBe(storedBefore);
        await shot("opened");
      }
    });
  }
}

test("a quiet day is memory only: the box is folded again after a reload (AC-QUIET-08)", async ({ page }) => {
  current = CASES[0];
  await install(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/home");
  await page.getByRole("button", { name: ASK_DAY, exact: true }).click();
  await expect(page.getByRole("button", { name: FOLD, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(QUIET_LINE).first()).toBeVisible();
  await expect(page.getByRole("button", { name: ASK_DAY, exact: true })).toBeVisible();
});

// AC-QUIET-06: folding hides today's offer, never what the reader kept earlier.
for (const [screen, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
  for (const scenario of [
    { name: "quiet-day-held", quiet_day: true, mood: "Chill", folded: true, ask: ASK_DAY, held: true },
    { name: "mood-tired-held", quiet_day: false, mood: "Đuối", folded: true, ask: ASK_TIRED, held: true },
  ] satisfies Case[]) {
    test(`${scenario.name} on ${screen}: the action kept earlier stays on screen while today's offer is folded`, async ({ page }) => {
      current = scenario;
      await install(page);
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expect(page.getByRole("heading", { name: HOOK })).toBeVisible();
        await expect(page.getByText(QUIET_LINE).first()).toBeVisible();
        await expect(page.getByText("Việc đang giữ")).toBeVisible();
        await expect(page.getByText(HELD, { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Bỏ giữ việc này" })).toBeVisible();
        await expect(page.getByText(OWN, { exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Giữ để thử hôm nay" })).toHaveCount(0);
        await expectFits(page, width, scenario.ask);
      }
    });
  }
}

// AC-QUIET-05: a day with the mood "Đuối" and no lighter action to open promises nothing.
for (const [screen, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
  test(`mood-tired without a lighter action on ${screen}: starts open, no quiet line, no button for a lighter action`, async ({ page }) => {
    current = { name: "mood-tired-no-lighter", quiet_day: false, mood: "Đuối", folded: false, ask: "", lighter: false };
    await install(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(path);
    await expect(page.getByRole("heading", { name: HOOK })).toBeVisible();
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await expect(page.getByText(QUIET_LINE)).toHaveCount(0);
    await expect(page.getByRole("button", { name: ASK_TIRED, exact: true })).toHaveCount(0);
    await expectFits(page, 390, FOLD);
  });
}
