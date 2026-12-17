import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #712: the money lens inside "Đổi góc đọc" in a real browser at 360 and 390 px. It ships OFF
// (money/flag.ts) with no approved consent wording (money/moneyCopy.ts). This file never turns it on
// in the app: the real build must show the unchanged picker and make no money request (any call
// to a money route is an unmocked call and fails the test); then a throwaway build in test-results
// reads the flag as true and the copy as approved with SYNTHETIC test wording, served on a made-up
// origin through page.route. Nothing here is approved text and nothing here ships.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/money-lens");
// A secure origin (localhost, served only through page.route): the session client needs Web Locks.
const ON_ORIGIN = "http://localhost:4599";
const NOTE_ID = "note-test";
const HOOK = "Đừng biến mình thành deadline.";
const MONEY_HOOK = "Dòng đầu của note thử về tiền.";
const CONSENT_VERSION = "test-consent-v0";

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const activeReading = {
  revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
  mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "exact",
  sections: {
    hook: HOOK, thesis: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
    manifestation: "Ngoài đời có thể trông như việc bạn cố thêm một chút dù đã mệt.",
    transit: null, micro_action: "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.",
  },
  evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
  disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-02T00:00:00Z",
};
const projection = (reading: object, scope: string) => ({
  scope_key: scope.repeat(64), available_update: null,
  aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
  active: reading,
});
const dailyNote = {
  id: NOTE_ID, note_date: "2026-09-02", title: HOOK,
  body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null,
  created_at: "2026-09-02T00:00:00Z", reading_projection: projection(activeReading, "a"),
};
const moneyProjection = projection({
  ...activeReading, revision_id: "00000000-0000-4000-8000-0000000000aa",
  sections: { ...activeReading.sections, hook: MONEY_HOOK, micro_action: "Việc nhỏ thử của note tiền." },
}, "m");

let consented = false;
function answer(key: string): { status: number; json?: unknown; body?: string } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: dailyNote };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: null };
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
      return { status: 200, json: { available: false, month: "2026-09", presets: [] } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    // The money routes are answered only for the throwaway build; the real build must never ask.
    case "GET /v1/session/money-consent":
      return { status: 200, json: { version: CONSENT_VERSION, consented } };
    case "POST /v1/session/money-consent":
      consented = true;
      return { status: 204, body: "" };
    case "POST /v1/daily-note/context":
      return { status: 200, json: moneyProjection };
    default:
      return null;
  }
}

let unmocked: string[] = [];
let moneyCalls: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  moneyCalls = [];
  consented = false;
  await page.context().route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    if (key.includes("money") || key === "POST /v1/daily-note/context") moneyCalls.push(key);
    const reply = answer(key);
    if (!reply) {
      unmocked.push(key);
      await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
      return;
    }
    if (reply.body !== undefined) await route.fulfill({ status: reply.status, body: reply.body });
    else await route.fulfill({ status: reply.status, json: reply.json });
  });
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
});

/** Vite plugin for the throwaway build only: flag true, copy approved with synthetic wording. */
function lensOnForThisTest(hits: { flag: number; copy: number }): Plugin {
  const consent = `consent: { version: "${CONSENT_VERSION}", text: { id: "t.c", text: "[THỬ NGHIỆM] Đây không phải chữ đồng ý đã duyệt.", approved: true }, accept: { id: "t.a", text: "Đồng ý (thử)", approved: true }, decline: { id: "t.d", text: "Không đồng ý (thử)", approved: true } },`;
  return {
    name: "e2e-money-lens-on",
    enforce: "pre",
    load(id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/features/home/money/flag.ts")) return null;
      hits.flag += 1;
      return "export const MONEY_LENS_ON = true;\n";
    },
    transform(code, id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/features/home/money/moneyCopy.ts")) return null;
      hits.copy += 1;
      return code.split("approved: false").join("approved: true").replace("consent: null,", consent);
    },
  };
}

const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff",
};
async function serveBuild(page: Page, dist: string) {
  await page.route(`${ON_ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) return route.fallback();
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}

/** Everything the page could keep or show outside itself. */
async function trace(page: Page) {
  return {
    url: page.url(),
    title: await page.title(),
    storage: await page.evaluate(() => {
      const sorted = (store: Storage) => Object.fromEntries(Object.entries({ ...store }).sort(([a], [b]) => a.localeCompare(b)));
      return JSON.stringify({ local: sorted(localStorage), session: sorted(sessionStorage), cookie: document.cookie });
    }),
    history: await page.evaluate(() => window.history.length),
  };
}

/** Inside the open sheet: nothing clipped or sideways, every button a 44 px target, none covered. */
async function expectSheetFits(page: Page, width: number, step: string) {
  const layout = await page.evaluate(() => {
    const sheet = document.querySelector("dialog")!;
    const items = Array.from(sheet.querySelectorAll("button")).map((el) => {
      // The sheet scrolls inside itself; bring each button into view before checking what covers it.
      el.scrollIntoView({ block: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { text: el.textContent?.trim() ?? "", left: r.left, right: r.right, height: r.height, covered: !(hit && (hit === el || el.contains(hit))), clipped: el.scrollWidth > el.clientWidth };
    });
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, items };
  });
  expect(layout.overflow, `no horizontal scroll at ${width}px, ${step}`).toBeLessThanOrEqual(0);
  for (const item of layout.items) {
    expect(item.left, `"${item.text}" left edge, ${step} at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(item.right, `"${item.text}" right edge, ${step} at ${width}px`).toBeLessThanOrEqual(layout.vw);
    expect(item.height, `"${item.text}" is a 44px target, ${step} at ${width}px`).toBeGreaterThanOrEqual(44);
    expect(item.clipped, `"${item.text}" is not clipped, ${step} at ${width}px`).toBe(false);
    expect(item.covered, `"${item.text}" is not covered, ${step} at ${width}px`).toBe(false);
  }
}

/**
 * The note on the screen once the sheet has closed: heading and body fully inside the card and the
 * viewport, the card not scrolled sideways, no horizontal scroll. toBeVisible alone accepts clipped text.
 */
async function expectNoteFits(page: Page, width: number) {
  const layout = await page.evaluate(() => {
    const box = (el: Element | null | undefined) => {
      const r = el?.getBoundingClientRect();
      return r ? { left: r.left, right: r.right } : null;
    };
    const paper = document.querySelector(".home-daily-signal__paper");
    return {
      vw: window.innerWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      paperScrollLeft: paper?.scrollLeft ?? null,
      paper: box(paper),
      heading: box(Array.from(document.querySelectorAll(".home-daily-signal__paper h2")).find((e) => e.textContent?.includes("Dòng đầu"))),
      body: box(document.querySelector(".home-daily-signal__body")),
    };
  });
  expect(layout.overflow, `no horizontal scroll with the note shown at ${width}px`).toBeLessThanOrEqual(0);
  expect(layout.paperScrollLeft, `the note card is not scrolled sideways at ${width}px`).toBe(0);
  for (const name of ["heading", "body"] as const) {
    const b = layout[name];
    expect(b, `${name} is on the screen at ${width}px`).not.toBeNull();
    expect(b!.left, `${name} left edge inside the card at ${width}px`).toBeGreaterThanOrEqual(layout.paper!.left);
    expect(b!.right, `${name} right edge inside the card at ${width}px`).toBeLessThanOrEqual(layout.paper!.right);
    expect(b!.left, `${name} left edge inside the viewport at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(b!.right, `${name} right edge inside the viewport at ${width}px`).toBeLessThanOrEqual(layout.vw);
  }
}

const SIX = ["Để Lá chọn", "Việc cần chốt", "Một mối quan hệ", "Điều cần nói", "Nhịp cơ thể", "Điều mình cần"];

test("the real build keeps the picker unchanged and asks for nothing about money at 360 and 390px (AC1, AC3)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("heading", { name: HOOK })).toBeVisible();
    await page.getByRole("button", { name: "Góc đang đọc Lá chọn" }).click();
    const group = page.getByRole("group", { name: "Chọn góc đọc" });
    await expect(group.getByRole("button")).toHaveCount(SIX.length);
    for (const name of SIX) await expect(group.getByRole("button", { name })).toBeVisible();
    await expect(page.getByText("Tiền bạc")).toHaveCount(0);
    await expectSheetFits(page, width, "plain picker");
    await page.waitForLoadState("networkidle");
    expect(moneyCalls, `money requests at ${width}px`).toEqual([]);
  }
});

test.describe("with the flag on in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    // One build folder per worker: the two width tests may run on different workers at once.
    dist = resolve(WEB_ROOT, "test-results/money-lens-build", `${testInfo.project.name}-w${testInfo.workerIndex}`);
    const hits = { flag: 0, copy: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [lensOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.flag, "the throwaway build read the flag module").toBeGreaterThan(0);
    expect(hits.copy, "the throwaway build read the copy module").toBeGreaterThan(0);
  });

  // One test per width (#712): the two widths in one test used over half of the 30 s budget on an idle CI runner.
  for (const width of [360, 390]) test(`consent, then four buttons, then the note: fits at ${width}px, keyboard, nothing stored or linked (AC1, AC2, AC3)`, async ({ page }, testInfo) => {
    const posted: string[] = [];
    const logs: string[] = [];
    page.on("request", (request) => { if (request.method() === "POST") posted.push(`${request.url()} ${request.postData() ?? ""}`); });
    page.on("console", (message) => logs.push(message.text()));
    page.on("pageerror", (error) => logs.push(String(error)));
    await serveBuild(page, dist);
    const shots = resolve(OUT_DIR, testInfo.project.name);
    mkdirSync(shots, { recursive: true });

    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${ON_ORIGIN}/home`);
    await expect(page.getByRole("heading", { name: HOOK })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const before = await trace(page);

    await page.getByRole("button", { name: "Góc đang đọc Lá chọn" }).click();
    const money = page.getByRole("group", { name: "Chọn góc đọc" }).getByRole("button", { name: "Tiền bạc" });
    await expect(money).toBeVisible();
    await expectSheetFits(page, width, "list with the money choice");
    await page.getByRole("dialog").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${width}-1-list.png`), animations: "disabled", scale: "css" });

    // Keyboard only from here: Enter on the money choice opens the consent; the heading takes focus.
    await money.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Tiền bạc" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Đồng ý (thử)", exact: true })).toBeVisible();
    expect(posted, "nothing is sent before a button is pressed").toEqual([]);
    await expectSheetFits(page, width, "consent");
    await page.getByRole("dialog").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${width}-2-consent.png`), animations: "disabled", scale: "css" });

    // Declining sends nothing and returns to the list.
    await page.getByRole("button", { name: "Không đồng ý (thử)" }).click();
    await expect(page.getByRole("group", { name: "Chọn góc đọc" })).toBeVisible();
    expect(posted, "declining sends nothing").toEqual([]);

    await page.getByRole("group", { name: "Chọn góc đọc" }).getByRole("button", { name: "Tiền bạc" }).click();
    await page.getByRole("button", { name: "Đồng ý (thử)", exact: true }).focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("group", { name: "Tiền bạc" }).getByRole("button")).toHaveCount(5);
    expect(posted.filter((line) => line.includes("/session/money-consent")).map((line) => line.split(" ")[1])).toEqual([JSON.stringify({ consent_version: CONSENT_VERSION })]);
    await expect(page.locator("dialog input, dialog textarea, dialog select, dialog [contenteditable]")).toHaveCount(0);
    await expectSheetFits(page, width, "four buttons");
    await page.getByRole("dialog").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${width}-3-topics.png`), animations: "disabled", scale: "css" });

    await page.getByRole("button", { name: "Cuối tháng còn ít tiền" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: MONEY_HOOK })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const bodies = posted.filter((line) => line.includes("/daily-note/context")).map((line) => line.slice(line.indexOf(" ") + 1));
    expect(bodies).toEqual([JSON.stringify({ background_lens: "money", money_situation: "month_end_shortfall" })]);
    await expectNoteFits(page, width);
    await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${width}-4-note.png`), animations: "disabled", scale: "css" });

    // Nothing of it in the link, title, storage or history (AC2, #690).
    const after = await trace(page);
    expect(after.url).toBe(before.url);
    expect(after.title).toBe(before.title);
    expect(after.storage).toBe(before.storage);
    expect(after.history).toBe(before.history);
    expect(after.url + after.storage).not.toMatch(/money|month_end|Cuối tháng/i);
    for (const line of logs) expect(line).not.toMatch(/month_end|money|Cuối tháng|đồng ý/i);
  });
});
