import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29 AC-B01, B02, B03 (one tap), B05 on the real Trang chủ. First the real build, where the
// switch is off; then two throwaway builds with it on: Trang chủ as it is today, and Trang chủ gọn
// (US-27). Every API answer here is synthetic.
const OUT_DIR = resolve(WEB_ROOT, "test-results/backpack-home");
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
const CARD = "Hôm nay bạn đang gánh gì?";
const NOTE_ID = "note-test";

const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const dailyNote = {
  id: NOTE_ID, note_date: "2026-09-02", title: "Đừng biến mình thành deadline.",
  body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null,
  created_at: "2026-09-02T00:00:00Z",
};

const ANSWERS: Record<string, unknown> = {
  "GET /v1/session": active,
  "POST /v1/session/renew": active,
  "GET /v1/daily-note": dailyNote,
  [`GET /v1/daily-note/${NOTE_ID}/mood`]: null,
  "GET /v1/daily-note/resonance": { consented: false, feedback_count: 0, last_choice: null },
  "GET /v1/daily-note/experiment": null,
  "GET /v1/saved-notes": [],
  "GET /v1/public/radar/consent-options": { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} },
  "GET /v1/radar/weekly": { version: "radar-weekly-v1", items: [] },
  "GET /v1/month/status": { available: false, month: "2026-09", presets: [] },
  "GET /v1/birth-profile/supplement": { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null },
};

/** Answers Trang chủ's own calls. Anything else goes on to the next handler, which lists it. */
async function answerHome(page: Page, pattern: string) {
  await page.route(pattern, async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    if (!(key in ANSWERS)) return route.fallback();
    await route.fulfill({ status: 200, json: ANSWERS[key] });
  });
}

const noteShown = (page: Page) => expect(page.getByRole("heading", { name: dailyNote.title }).first()).toBeVisible();
const card = (page: Page) => page.getByRole("region", { name: CARD });
const kept = (page: Page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
/** Leave Trang chủ and come back inside the same app open (no reload). */
async function awayAndBack(page: Page) {
  await page.evaluate(() => {
    history.pushState({}, "", "/ganh-hom-nay");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.locator("main.backpack")).toBeVisible();
  await page.goBack();
}

test("the real build: Trang chủ has no card, no empty block and no way into the backpack (AC-B01)", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (request) => calls.push(new URL(request.url()).pathname));
  await page.route("**/v1/**", (route) => route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED" } }));
  await answerHome(page, "**/v1/**");
  await page.goto("/home");
  await noteShown(page);
  await page.waitForLoadState("networkidle");
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator("[data-home-block='pack'], .backpack-card, a[href='/ganh-hom-nay']")).toHaveCount(0);
  expect(calls.filter((path) => /backpack|ganh|pin/i.test(path) && path.startsWith("/v1/"))).toEqual([]);
});

for (const compact of [false, true]) {
  const name = compact ? "compact" : "today";
  test.describe(`switch on, Trang chủ ${compact ? "gọn" : "as it is today"}`, () => {
    let dist = "";
    let unmocked: string[] = [];
    // eslint-disable-next-line no-empty-pattern
    test.beforeAll(async ({}, testInfo) => {
      testInfo.setTimeout(240_000);
      dist = await buildBackpackOn(`home-${name}-${testInfo.project.name}`, { compact });
    });
    test.beforeEach(async ({ page }) => {
      unmocked = [];
      await serveBackpack(page, dist, unmocked);
      await answerHome(page, `${ON_ORIGIN}/v1/**`);
    });
    test.afterEach(() => {
      expect(unmocked, "API calls without a mock").toEqual([]);
    });

    for (const size of SIZES) {
      test(`one card at ${size.width}px, one tap opens the backpack (AC-B02, AC-B03)`, async ({ page }, testInfo) => {
        await page.setViewportSize(size);
        await page.goto(`${ON_ORIGIN}/home`);
        await noteShown(page);
        await page.waitForLoadState("networkidle");
        await expect(card(page)).toHaveCount(1);
        await expect(card(page).getByRole("link")).toHaveCount(1);
        await expect(card(page).getByRole("button")).toHaveCount(1);
        const layout = await card(page).evaluate((node) => ({
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          left: node.getBoundingClientRect().left,
          right: node.getBoundingClientRect().right - window.innerWidth,
          // Room to the blocks above and below: the card must not sit against them.
          gaps: [
            node.getBoundingClientRect().top - node.parentElement!.previousElementSibling!.getBoundingClientRect().bottom,
            node.parentElement!.nextElementSibling!.getBoundingClientRect().top - node.getBoundingClientRect().bottom,
          ],
          heights: Array.from(node.querySelectorAll("a, button")).map((el) => el.getBoundingClientRect().height),
        }));
        expect(layout.overflow, "no sideways scroll").toBeLessThanOrEqual(0);
        expect(layout.left).toBeGreaterThanOrEqual(0);
        expect(layout.right).toBeLessThanOrEqual(0);
        for (const gap of layout.gaps) expect(gap, "px between the card and its neighbours").toBeGreaterThanOrEqual(8);
        for (const height of layout.heights) expect(height, "44px target").toBeGreaterThanOrEqual(43.5);
        if (compact) await expect(page.getByRole("link", { name: "Nghỉ", exact: true })).toBeInViewport();

        mkdirSync(OUT_DIR, { recursive: true });
        await page.screenshot({ path: resolve(OUT_DIR, `${testInfo.project.name}-home-${name}-${size.width}.png`), fullPage: true, animations: "disabled", scale: "css" });
        await card(page).getByRole("link", { name: "Mở ba lô" }).click();
        await expect(page).toHaveURL(`${ON_ORIGIN}/ganh-hom-nay`);
        await expect(page.locator("main.backpack")).toBeVisible();
      });
    }

    test("the card is there while the Note loads and after it fails, clear of its neighbours (AC-B02)", async ({ page }, testInfo) => {
      await page.setViewportSize(SIZES[0]);
      let fail = () => {};
      const held = new Promise<void>((done) => { fail = done; });
      // Registered after answerHome, so it answers the Note first.
      await page.route(`${ON_ORIGIN}/v1/daily-note`, async (route) => {
        await held;
        await route.fulfill({ status: 503, json: { code: "E2E_NOTE_DOWN" } });
      });
      const clear = async (state: string) => {
        await expect(card(page), state).toHaveCount(1);
        const gaps = await card(page).evaluate((node) => [
          node.getBoundingClientRect().top - node.parentElement!.previousElementSibling!.getBoundingClientRect().bottom,
          node.parentElement!.nextElementSibling!.getBoundingClientRect().top - node.getBoundingClientRect().bottom,
        ]);
        for (const gap of gaps) expect(gap, `px between the card and its neighbours, ${state}`).toBeGreaterThanOrEqual(8);
        if (compact) await expect(page.getByRole("link", { name: "Nghỉ", exact: true })).toBeInViewport();
      };

      await page.goto(`${ON_ORIGIN}/home`);
      await expect(page.locator(".home-note-skeleton")).toBeVisible();
      await clear("loading");
      fail();
      await expect(page.getByRole("heading", { name: "Note chưa về kịp." })).toBeVisible({ timeout: 20_000 });
      await clear("error");
      mkdirSync(OUT_DIR, { recursive: true });
      await page.screenshot({ path: resolve(OUT_DIR, `${testInfo.project.name}-home-${name}-error.png`), fullPage: true, animations: "disabled", scale: "css" });
      await card(page).getByRole("link", { name: "Mở ba lô" }).click();
      await expect(page).toHaveURL(`${ON_ORIGIN}/ganh-hom-nay`);
    });

    test("[Để sau] folds the card for this app open, sends and keeps nothing, leaves no gap (AC-B05)", async ({ page }) => {
      await page.setViewportSize(SIZES[1]);
      await page.goto(`${ON_ORIGIN}/home`);
      await noteShown(page);
      await page.waitForLoadState("networkidle");
      const before = await kept(page);
      const calls: string[] = [];
      page.on("request", (request) => {
        const { pathname } = new URL(request.url());
        if (pathname.startsWith("/v1/")) calls.push(`${request.method()} ${pathname}`);
      });

      await card(page).getByRole("button", { name: "Để sau" }).click();
      await expect(card(page)).toHaveCount(0);
      expect(calls, "requests from [Để sau]").toEqual([]);
      expect(await kept(page)).toBe(before);

      // The folded slot takes no room: taking it out of the page moves nothing.
      const moved = await page.evaluate(() => {
        const note = document.querySelector("[data-home-block='note']") ?? document.querySelector("[data-home-block='pack']")!.nextElementSibling!;
        const top = () => note.getBoundingClientRect().top + window.scrollY;
        const withSlot = top();
        document.querySelector<HTMLElement>("[data-home-block='pack']")!.style.setProperty("display", "none", "important");
        const without = top();
        document.querySelector<HTMLElement>("[data-home-block='pack']")!.style.removeProperty("display");
        return Math.round((withSlot - without) * 100) / 100;
      });
      expect(moved, "px taken by the empty slot").toBe(0);

      await awayAndBack(page);
      await noteShown(page);
      await expect(card(page)).toHaveCount(0);

      // Opening the app again: the card is back as before.
      await page.reload();
      await noteShown(page);
      await expect(card(page)).toHaveCount(1);
    });
  });
}
