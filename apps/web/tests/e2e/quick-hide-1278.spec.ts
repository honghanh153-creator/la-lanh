import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1278 (US-28): Che nhanh in the real browser at 360 and 390 px. It ships OFF
// (shared/privacy/quickHideFlag.ts). This file checks the real build has no button, then makes its
// own throwaway build in test-results where only the flag module reads `true`, serves it on a made-up
// origin through page.route, types a canary into the Tarot question, presses Che nhanh and checks:
// the neutral page, no canary in the page, the title, the URL, storage or history, nothing sent or
// stored, and that Back does not bring the words back. Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/quick-hide");
const FLAG_ON_ORIGIN = "http://quick-hide-on.e2e.invalid";
const NOTE_ID = "note-test";
const savedMood = "Đuối";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";
const CANARY = "canary-che-nhanh-7731";

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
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

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: dailyNote };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: NOTE_ID, mood: savedMood, checked_in_at: "2026-09-02T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
    case "GET /v1/saved-notes":
      return { status: 200, json: [] };
    // Hôm nay asks whether "Hai bạn tuần này" is on (Hợp gu C); off here.
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    // Hôm nay always lists kept pairs, so a stored pair can be turned off; none here.
    case "GET /v1/radar/weekly":
      return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/month/status":
      return { status: 200, json: { available: false, month: "2026-09", presets: [] } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}


let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  await page.context().route("**/v1/**", async (route) => {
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

function quickHideOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-quick-hide-on",
    enforce: "pre",
    load(id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/shared/privacy/quickHideFlag.ts")) return null;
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
async function serveFlagOnBuild(page: Page, dist: string, origin = FLAG_ON_ORIGIN) {
  await page.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) return route.fallback();
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}



const QUESTION = { name: /Câu hỏi của bạn/ };

async function kept(page: Page) {
  return page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, name: window.name }));
}

test("the real build has no Che nhanh button (AC-CN16)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/tarot");
    await expect(page.getByRole("textbox", QUESTION)).toBeVisible();
    await expect(page.getByRole("button", { name: "Che nhanh" })).toHaveCount(0);
  }
});

test.describe("with the flag on in a throwaway build", () => {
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

  test("one tap hides the Tarot question and nothing is kept, sent or brought back (AC-CN01, CN03, CN05–CN07, CN10, CN15)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/tarot`);
      const box = page.getByRole("textbox", QUESTION);
      await expect(box).toBeVisible();
      await box.fill(CANARY);
      const button = page.getByRole("button", { name: "Che nhanh" });
      await expect(button).toBeVisible();
      const layout = await page.evaluate(() => {
        const r = document.querySelector<HTMLElement>(".quick-hide-button")!.getBoundingClientRect();
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, w: r.width, h: r.height, right: r.right, vw: window.innerWidth };
      });
      expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      expect(layout.h, "44px target").toBeGreaterThanOrEqual(44);
      expect(layout.w, "44px target").toBeGreaterThanOrEqual(44);
      expect(layout.right, "inside the screen").toBeLessThanOrEqual(layout.vw);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `tarot-${width}.png`), animations: "disabled", scale: "css" });

      const before = await kept(page);
      const requests: string[] = [];
      const onRequest = (request: { method(): string; url(): string }) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
      page.on("request", onRequest);
      const started = Date.now();
      await button.click();
      await expect(page.getByRole("heading", { name: "Đã che" })).toBeFocused();
      expect(Date.now() - started, "the neutral page shows within 300 ms of the tap plus test overhead").toBeLessThan(3000);
      page.off("request", onRequest);

      expect(new URL(page.url()).pathname).toBe("/che");
      expect(await page.evaluate(() => document.body.innerText)).not.toContain(CANARY);
      expect(page.url()).not.toContain(CANARY);
      expect(await page.title()).not.toContain(CANARY);
      expect(await page.evaluate(() => JSON.stringify(window.history.state ?? null))).not.toContain(CANARY);
      expect(await kept(page), "storage, cookie and window name unchanged").toBe(before);
      expect(requests.filter((item) => item.includes("/v1/")), "requests after the tap").toEqual([]);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `che-${width}.png`), animations: "disabled", scale: "css" });

      // Back does not bring the question back; reopening starts empty.
      await page.goBack();
      expect(await page.evaluate(() => document.body.innerText)).not.toContain(CANARY);
      await page.goto(`${FLAG_ON_ORIGIN}/tarot`);
      await expect(page.getByRole("textbox", QUESTION)).toHaveValue("");
    }
  });

  test("Mở lại leads to Trang chủ and the next visit to the question is empty (AC-CN11)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`${FLAG_ON_ORIGIN}/tarot`);
    await page.getByRole("textbox", QUESTION).fill(CANARY);
    await page.getByRole("button", { name: "Che nhanh" }).click();
    await page.getByRole("link", { name: "Mở lại" }).click();
    await expect(page).toHaveURL(`${FLAG_ON_ORIGIN}/home`);
    expect(await page.evaluate(() => document.body.innerText)).not.toContain(CANARY);
  });
});
