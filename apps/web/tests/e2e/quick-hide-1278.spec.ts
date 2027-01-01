import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1278 (US-28): "Che nhanh" on every real private screen, in the real browser at 360x640 and
// 390x844 (AC-CN15). The button ships OFF (shared/privacy/flag.ts). This file checks the real build
// has no button, then makes its own throwaway build in test-results where only the flag module
// reads `true`, serves it on a made-up origin through page.route, and measures the button: one per
// screen, 44px, right-aligned, inside the first screen, not covered, one press to the neutral page,
// nothing sent or stored. It does the same with the page scrolled and with a sheet open over it.
// Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/quick-hide");
// https, as in production: on plain http the browser has no navigator.locks and private screens stop at an error.
const FLAG_ON_ORIGIN = "https://quick-hide-on.e2e.invalid";
const ERROR_STATES = /Chưa nối lại được|không còn mở lời mời|Chưa tải được/;
const NOTE_ID = "note-test";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
/** The paths of every id in shared/privacy/privateScreens.ts. */
const SCREENS: Record<string, string> = {
  tarot: "/tarot",
  "birth-date": "/birth",
  "birth-date-edit": "/birth?edit=1",
  "birth-time-place": "/birth-time",
  "radar-invite": "/radar/invite",
  "radar-recipient": "/radar/i/token-test",
  "month-ask": "/hoi-thang",
  insights: "/insights",
  home: "/home",
};

const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test", csrf_token: "csrf-test" };
const dailyNote = {
  id: NOTE_ID, note_date: "2026-09-02", title: "Đừng biến mình thành deadline.",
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
        hook: "Đừng biến mình thành deadline.", thesis: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
        manifestation: "Ngoài đời có thể trông như việc bạn cố thêm một chút dù đã mệt.",
        transit: null, micro_action: OWN,
      },
            evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-02T00:00:00Z",
    },
  },
};


const supplement = { profile_id: "profile-test", profile_level: 1, birth_time_mode: "unknown", time_precision: "unknown", place_display_name: null, timezone_id: null, approx_window: null };
const ANSWERS: Record<string, unknown> = {
  "GET /v1/session": active,
  "POST /v1/session/renew": active,
  "POST /v1/identity/claim": { expires_at: "2100-01-01T00:00:00Z", principal_id: "principal-test", resumed: true },
  "GET /v1/daily-note": dailyNote,
  [`GET /v1/daily-note/${NOTE_ID}/mood`]: null,
  "GET /v1/daily-note/resonance": { consented: false, feedback_count: 0, last_choice: null },
  "GET /v1/daily-note/experiment": null,
  "GET /v1/saved-notes": [],
  "GET /v1/public/radar/consent-options": {
    invite_first: true,
    sentences: { "recipient-heading": "Tiêu đề thử.", "recipient-body": "Thân bài thử.", "recipient-consent": "Câu đồng ý thử.", "recipient-decline": "Câu từ chối thử." },
    authorized_input_version: "radar-authorized-input-v2", date_consent_version: "radar-pair-date-v1",
  },
  "GET /v1/public/radar/token-test": {
    request_id: "request-1", context: "coworker", voice: "straight_warm", expires_at: "2100-01-01T00:00:00Z",
    consent_version: "radar-pair-v1", requires_exact_birth_profile: false, privacy_note: "Riêng tư.",
  },
  "GET /v1/radar/requests": [],
  "GET /v1/radar/weekly": { version: "radar-weekly-v1", items: [] },
  "GET /v1/month/status": { available: true, month: "2026-11", presets: [] },
  "GET /v1/month/saved": { items: [] },
  "GET /v1/month/overview": { month: "2026-11", items: [
    { area: "work", label: "Công việc", line: "Dòng giả về công việc.", try_text: "Việc thử giả." },
    { area: "love", label: "Tình cảm", line: "Dòng giả về tình cảm.", try_text: "Việc thử giả." },
    { area: "money", label: "Tiền", line: "Dòng giả về tiền.", try_text: "Việc thử giả." },
    { area: "self", label: "Bản thân", line: "Dòng giả về bản thân.", try_text: "Việc thử giả." },
  ] },
  "GET /v1/birth-profile": {
    profile_id: "profile-test", snapshot_id: "snapshot-test", birth_date: "1990-01-01", calculation_kind: "date_only_sun",
    calculation: { status: "certain", sign: "capricorn", candidates: [] }, created_at: "2026-09-14T00:00:00Z",
    resumed: true, profile_revision: "2026-10-29T08:00:00.123456Z",
  },
  "GET /v1/birth-profile/supplement": supplement,
  "GET /v1/birth-profile/supplement/edit": { birth_time_mode: "unknown", birth_time_local: null, approx_window: null, place: null },
  "GET /v1/insights/overview": { status: "locked", required_fields: ["birth_time"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" },
};

/** The first birth-date screen is only for someone without a birth profile; with one, /birth goes to Mình. */
const beforeBirthDate = { ...active, onboarding_status: "birth_pending" };
const ANSWERS_FOR: Record<string, Record<string, unknown>> = {
  "birth-date": { "GET /v1/session": beforeBirthDate, "POST /v1/session/renew": beforeBirthDate },
};

let unmocked: string[] = [];
let answers = ANSWERS;
/** Answers that are not a 200, for the one screen that only shows after a refusal. */
let refusals: Record<string, number> = {};
test.beforeEach(async ({ page }) => {
  unmocked = [];
  answers = ANSWERS;
  refusals = {};
  await page.context().route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    if (key in refusals) return route.fulfill({ status: refusals[key], json: { code: "E2E_REFUSED" } });
    if (key in answers) return route.fulfill({ status: 200, json: answers[key] });
    unmocked.push(key);
    return route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
  });
});
test.afterEach(() => {
  expect(Array.from(new Set(unmocked)), "API calls without a mock").toEqual([]);
});

function quickHideOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-quick-hide-on",
    enforce: "pre",
    load(id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/shared/privacy/flag.ts")) return null;
      hits.count += 1;
      return "export const QUICK_HIDE_ON = true;\nexport function quickHideOn() { return true; }\n";
    },
  };
}

const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff",
};

/** Serves the throwaway build on FLAG_ON_ORIGIN (single-page app: unknown paths get index.html). */
async function serveFlagOnBuild(page: Page, dist: string) {
  await page.route(`${FLAG_ON_ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) return route.fallback();
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}

const kept = (page: Page) => page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie }));

async function measure(page: Page) {
  return page.getByRole("button", { name: "Che nhanh" }).evaluate((button) => {
    const box = button.getBoundingClientRect();
    const at = (x: number, y: number) => button.contains(document.elementFromPoint(x, y));
    const nav = document.querySelector(".app-nav")?.getBoundingClientRect();
    return {
      width: box.width, height: box.height, top: box.top, bottom: box.bottom, left: box.left, right: box.right,
      vw: document.documentElement.clientWidth, vh: window.innerHeight, navTop: nav ? nav.top : null,
      covered: ![[box.left + 12, box.top + 6], [box.right - 12, box.bottom - 6], [(box.left + box.right) / 2, (box.top + box.bottom) / 2]].every(([x, y]) => at(x, y)),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

/** What holds wherever the button is: one, 44px, whole, on the right, nothing on top of it. */
async function expectWithinReach(page: Page, at: string) {
  await expect(page.getByRole("button", { name: "Che nhanh" }), `exactly one: ${at}`).toHaveCount(1);
  const box = await measure(page);
  expect(box.width, `44px wide: ${at}`).toBeGreaterThanOrEqual(44);
  expect(box.height, `44px high: ${at}`).toBeGreaterThanOrEqual(44);
  expect(box.height, `not stretched by the page's layout: ${at}`).toBeLessThanOrEqual(64);
  expect(box.top, `on the screen: ${at}`).toBeGreaterThanOrEqual(0);
  expect(box.bottom, `on the screen, above the bottom bar: ${at}`).toBeLessThanOrEqual(Math.min(box.vh, box.navTop ?? box.vh));
  expect(box.vw - box.right, `against the right edge of the content: ${at}`).toBeLessThanOrEqual(40);
  expect(box.right, `not cut off: ${at}`).toBeLessThanOrEqual(box.vw);
  expect(box.left, `right half: ${at}`).toBeGreaterThan(box.vw / 2);
  expect(box.covered, `nothing on top of it: ${at}`).toBe(false);
  expect(box.overflow, `no horizontal scroll: ${at}`).toBeLessThanOrEqual(0);
  return box;
}

/** One press ends on the neutral page, with nothing sent and nothing stored. */
async function expectOnePressHides(page: Page, at: string, press: () => Promise<void>) {
  const before = await kept(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await press();
  await expect(page.getByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeFocused();
  await expect(page.getByRole("dialog"), `no sheet left behind: ${at}`).toHaveCount(0);
  expect(requests.filter((item) => item.startsWith("/v1/")), `requests: ${at}`).toEqual([]);
  expect(await kept(page), `storage: ${at}`).toBe(before);
  page.removeAllListeners("request");
}

const radarInvite = {
  id: "invite-test", recipient_label: "Bạn Thử", context: "coworker", voice: "straight_warm", mode: "consented_invite",
  status: "completed", created_at: "2026-11-01T00:00:00Z", expires_at: "2100-01-01T00:00:00Z", share_url: null,
};
/** Every sheet that can open over the nine screens: what opens it, and the title it shows. */
const SHEETS: { name: string; id: string; title: RegExp; open: (page: Page) => Promise<void>; answers?: Record<string, unknown>; refusals?: Record<string, number> }[] = [
  { name: "mood", id: "home", title: /./, open: (page) => page.getByRole("button", { name: "Chọn cảm giác hôm nay" }).click() },
  { name: "context", id: "home", title: /./, open: (page) => page.getByRole("button", { name: /^Góc đang đọc/ }).click() },
  { name: "resonance-consent", id: "home", title: /Giữ phản hồi này/, open: (page) => page.getByRole("button", { name: "Trúng", exact: true }).click() },
  { name: "radar-erase", id: "radar-invite", title: /Xoá lần Radar/, answers: { "GET /v1/radar/requests": [radarInvite] }, open: (page) => page.getByRole("button", { name: /^Xoá lần Radar với/ }).click() },
  { name: "radar-withdraw", id: "radar-recipient", title: /Rút chart khỏi kết quả này/, refusals: { "GET /v1/public/radar/token-test": 410 }, open: (page) => page.getByRole("button", { name: "Rút chart khỏi kết quả" }).click() },
];

test("the real build has no Che nhanh button (AC-CN16)", async ({ page }) => {
  for (const path of [SCREENS.home, SCREENS.tarot]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Che nhanh" })).toHaveCount(0);
  }
});

test.describe("with the flag on in a throwaway build", () => {
  test.use({ serviceWorkers: "block" });
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/quick-hide-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [quickHideOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the flag module").toBeGreaterThan(0);
  });

  async function prepare(page: Page, id: string, project: string) {
    answers = { ...ANSWERS, ...ANSWERS_FOR[id] };
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, project), { recursive: true });
    if (id !== "radar-invite") return;
    await page.addInitScript(() => {
      sessionStorage.setItem("la-lanh-session-epoch", "epoch-test");
      sessionStorage.setItem("la-lanh-owner-session-epoch", "epoch-test");
      sessionStorage.setItem("la-lanh-owner-session-until-v1", "2100-01-01T00:00:00Z");
    });
  }

  for (const [id, path] of Object.entries(SCREENS)) {
    test(`${id}: one button, 44px, on the right, in the first screen, not covered; one press hides (AC-CN01, CN03, CN04, CN06, CN15)`, async ({ page }, testInfo) => {
      await prepare(page, id, testInfo.project.name);
      for (const { width, height } of SIZES) {
        await page.setViewportSize({ width, height });
        await page.goto(`${FLAG_ON_ORIGIN}${path}`);
        const button = page.getByRole("button", { name: "Che nhanh" });
        await expect(button).toHaveCount(1);
        await page.waitForLoadState("networkidle");
        await expect(page.getByText(ERROR_STATES), `the real screen, not an error: ${id}`).toHaveCount(0);
        if (id === "radar-recipient") await expect(page.getByRole("heading", { name: "Tiêu đề thử." })).toBeVisible();
        await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${id}-${width}.png`), animations: "disabled", scale: "css" });

        const at = `${id} at ${width}x${height}`;
        await expectWithinReach(page, at);
        await expectOnePressHides(page, at, async () => { await button.focus(); await page.keyboard.press("Enter"); });
        if (id === "home") await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `neutral-${width}.png`), animations: "disabled", scale: "css" });
      }
    });
  }

  for (const [id, path] of Object.entries(SCREENS)) {
    test(`${id}: still one button within reach after scrolling down, and back in its row at the top (AC-CN01)`, async ({ page }, testInfo) => {
      await prepare(page, id, testInfo.project.name);
      for (const { width, height } of SIZES) {
        await page.setViewportSize({ width, height });
        await page.goto(`${FLAG_ON_ORIGIN}${path}`);
        const button = page.getByRole("button", { name: "Che nhanh" });
        await expect(button).toHaveCount(1);
        await page.waitForLoadState("networkidle");
        await expect(page.getByText(ERROR_STATES), `the real screen, not an error: ${id}`).toHaveCount(0);
        const atTop = (await measure(page)).top;
        const length = await page.evaluate(() => document.documentElement.scrollHeight);
        for (const y of [200, length]) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
          const at = `${id} at ${width}x${height}, scrolled to ${await page.evaluate(() => Math.round(window.scrollY))}`;
          await expect.poll(async () => (await measure(page)).top, { message: `on the screen: ${at}` }).toBeGreaterThanOrEqual(0);
          await expectWithinReach(page, at);
          expect(await page.evaluate(() => document.documentElement.scrollHeight), `the page keeps its length: ${at}`).toBe(length);
        }
        if (id === "home") expect(await page.evaluate(() => window.scrollY), "home really scrolled").toBeGreaterThan(200);
        await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${id}-scrolled-${width}.png`), animations: "disabled", scale: "css" });
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await expect.poll(async () => Math.round((await measure(page)).top), { message: `back in its row: ${id}` }).toBe(Math.round(atTop));
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), length);
        await expectOnePressHides(page, `${id} scrolled at ${width}x${height}`, () => button.click());
      }
    });
  }

  for (const sheet of SHEETS) {
    test(`${sheet.name} sheet open: one button within reach by touch and by keyboard (AC-CN01, CN03, CN04, CN06)`, async ({ page }, testInfo) => {
      await prepare(page, sheet.id, testInfo.project.name);
      answers = { ...answers, ...sheet.answers };
      refusals = sheet.refusals ?? {};
      for (const { width, height } of SIZES) {
        for (const way of ["touch", "keyboard"] as const) {
          const at = `${sheet.name} sheet at ${width}x${height}, ${way}`;
          await page.setViewportSize({ width, height });
          await page.goto(`${FLAG_ON_ORIGIN}${SCREENS[sheet.id]}`);
          await page.waitForLoadState("networkidle");
          await sheet.open(page);
          const dialog = page.getByRole("dialog", { name: sheet.title });
          await expect(dialog).toBeVisible();
          const close = dialog.getByRole("button", { name: "Đóng", exact: true });
          await expect(close, `the sheet still opens on its close button: ${at}`).toBeFocused();
          const button = page.getByRole("button", { name: "Che nhanh" });
          const box = await expectWithinReach(page, at);
          const other = await close.boundingBox();
          expect(other && (box.bottom <= other.y || box.top >= other.y + other.height || box.right <= other.x || box.left >= other.x + other.width), `clear of the close button: ${at}`).toBe(true);
          if (way === "touch") {
            await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `sheet-${sheet.name}-${width}.png`), animations: "disabled", scale: "css" });
            await expectOnePressHides(page, at, () => button.click());
          } else {
            await page.keyboard.press("Shift+Tab");
            await expect(button, `one step back from the close button: ${at}`).toBeFocused();
            await page.keyboard.press("Shift+Tab");
            await expect(dialog.locator(":focus"), `the focus stays in the sheet: ${at}`).toHaveCount(1);
            await page.keyboard.press("Tab");
            await expect(button, `and comes round to the button: ${at}`).toBeFocused();
            await page.keyboard.press("Tab");
            await expect(close, `then the close button: ${at}`).toBeFocused();
            // All the way round: no stop leaves the sheet or holds the focus.
            let steps = 1;
            for (; steps < 40 && !(await button.evaluate((node) => node === document.activeElement)); steps += 1) {
              await page.keyboard.press("Tab");
              await expect(dialog.locator(":focus"), `step ${steps} stays in the sheet: ${at}`).toHaveCount(1);
            }
            expect(steps, `the button comes round again: ${at}`).toBeLessThan(40);
            await expectOnePressHides(page, at, () => page.keyboard.press("Enter"));
          }
        }
      }
    });
  }
});
