import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1277 (US-27): Trang chủ gọn in the real browser at 360 and 390 px. The compact Trang chủ ships
// OFF (home/compact/flag.ts). This file checks the real build is unchanged, then makes its own
// throwaway build in test-results where only the flag module reads `true`, serves it on a made-up
// origin through page.route, and checks: at most three blocks, the Nghỉ button visible without
// scrolling and 44px, ONE tap to the Nghỉ page (also while the note is still loading), and that the
// tap sends and stores nothing. The two sizes are the ones US-27 AC-HG18 names: 360x640 and 390x844.
// AC-HG08 runs in all five states of a very tired person (mood Đuối, no mood yet, offline, note
// loading, note failed), at both sizes. Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/home-compact");
const FLAG_ON_ORIGIN = "http://home-compact-on.e2e.invalid";
const NOTE_ID = "note-test";
const savedMood = "Đuối";
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";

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
      return { status: 200, json: scenario === "no-mood" ? null : { id: "mood-test", daily_note_id: NOTE_ID, mood: savedMood, checked_in_at: "2026-09-02T01:00:00Z" } };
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


// The five states of AC-HG08. "tired" is the default: mood Đuối, note loaded.
type Scenario = "tired" | "no-mood" | "offline" | "loading" | "error";
let scenario: Scenario = "tired";
let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  scenario = "tired";
  await page.context().route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    if (scenario === "offline") return route.abort("internetdisconnected");
    if (scenario === "loading" && key === "GET /v1/daily-note") return; // never answers: the note stays loading
    if (scenario === "error" && key === "GET /v1/daily-note") return route.fulfill({ status: 503, json: { code: "READING_UNAVAILABLE", message: "x" } });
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

function compactOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-home-compact-on",
    enforce: "pre",
    load(id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/features/home/compact/flag.ts")) return null;
      hits.count += 1;
      return "export const HOME_COMPACT_ON = true;\nexport function homeCompactOn() { return true; }\n";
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


async function kept(page: Page) {
  return page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, title: document.title }));
}

test("the real build keeps Trang chủ as it was at 360 and 390px (AC-HG01)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("link", { name: "Đọc đầy đủ" }).first()).toBeVisible();
    await expect(page.locator("[data-home-block]")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Nghỉ", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Tarot" })).toHaveCount(1); // the old explore card
  }
});

test.describe("with the flag on in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/home-compact-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [compactOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the flag module").toBeGreaterThan(0);
  });

  test("three blocks at most, Nghỉ in view above the bottom bar and 44px, one tap, nothing sent or stored (AC-HG02, HG07, HG08, HG09, HG12, HG18)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const { width, height } of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const rest = page.getByRole("link", { name: "Nghỉ", exact: true });
      await expect(rest).toBeVisible();
      await page.waitForLoadState("networkidle");

      const blocks = await page.locator("[data-home-block]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-home-block")));
      expect(blocks, `blocks at ${width}x${height}`).toEqual(["lead", "note"]);
      expect(await page.getByRole("heading", { name: "Muốn hỏi chuyện khác?" }).count()).toBe(0);
      const layout = await restLayout(page);
      expect(layout.overflow, `no horizontal scroll at ${width}x${height}`).toBeLessThanOrEqual(0);
      expect(layout.top, "Nghỉ is in the first screen").toBeGreaterThanOrEqual(0);
      expect(layout.bottom, "Nghỉ is in the first screen, above the bottom bar").toBeLessThanOrEqual(Math.min(layout.vh, layout.navTop ?? layout.vh));
      expect(layout.height, "Nghỉ is a 44px target").toBeGreaterThanOrEqual(44);
      expect(layout.width, "Nghỉ is a 44px target").toBeGreaterThanOrEqual(44);
      expect(layout.navLabels).toEqual(["Hôm nay", "Tuần này", "Tarot", "Hợp gu", "Khám phá"]);
      // The collapsed note (AC-HG06): its date, the title, one line; no task panel.
      const note = page.getByRole("region", { name: "Note hôm nay" });
      await expect(note.locator("time")).toHaveCount(1);
      await expect(note.locator(".home-daily-signal__body")).toHaveCount(1);
      await expect(note.getByRole("complementary")).toHaveCount(0);
      expect(await note.locator(".home-daily-signal__body").evaluate((el) => { const c = getComputedStyle(el) as CSSStyleDeclaration & { lineClamp?: string }; return c.getPropertyValue("-webkit-line-clamp") !== "none" ? c.getPropertyValue("-webkit-line-clamp") : c.lineClamp ?? "none"; }), "one line of body").toBe("1");
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-${width}.png`), animations: "disabled", scale: "css" });

      const before = await kept(page);
      const requests: string[] = [];
      page.on("request", (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
      await rest.click(); // the one tap
      await expect(page.getByRole("heading", { name: "Nghỉ một chút" })).toBeFocused();
      expect(await page.locator("input, textarea, select").count(), "no input on the Nghỉ page").toBe(0);
      expect(requests.filter((item) => item.includes("/v1/")), `requests after the tap at ${width}x${height}`).toEqual([]);
      expect(await kept(page)).toBe(before.replace(/"title":"[^"]*"/, (await kept(page)).match(/"title":"[^"]*"/)![0]));
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `rest-${width}.png`), animations: "disabled", scale: "css" });
      page.removeAllListeners("request");
    }
  });

  for (const state of ["tired", "no-mood", "offline", "loading", "error"] as const) {
    test(`Nghỉ is one tap away, in view, above the bottom bar, in the state "${state}" at both sizes (AC-HG08, HG18)`, async ({ page }, testInfo) => {
      scenario = state;
      await serveFlagOnBuild(page, dist);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
      for (const { width, height } of SIZES) {
        await page.setViewportSize({ width, height });
        // Offline is a person who is on Trang chủ when the connection goes: it loads online, then the
        // network goes away (a reload with no connection shows the "Lá chưa bắt được sóng" page instead,
        // which hides private content on purpose and is not Trang chủ).
        if (state === "offline") scenario = "tired";
        await page.goto(`${FLAG_ON_ORIGIN}/home`);
        const rest = page.getByRole("link", { name: "Nghỉ", exact: true });
        await expect(rest).toBeVisible();
        if (state === "offline") {
          await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
          await page.waitForLoadState("networkidle");
          scenario = "offline";
          await page.context().setOffline(true);
        }
        if (state === "error") await expect(page.getByRole("heading", { name: "Note chưa về kịp." })).toBeVisible();
        if (state === "tired" || state === "no-mood") await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
        const layout = await restLayout(page);
        expect(layout.overflow, `no horizontal scroll at ${width}x${height}`).toBeLessThanOrEqual(0);
        expect(layout.top, "Nghỉ is in the first screen").toBeGreaterThanOrEqual(0);
        expect(layout.bottom, `Nghỉ is in the first screen and not under the bottom bar (${state}, ${width}x${height})`).toBeLessThanOrEqual(Math.min(layout.vh, layout.navTop ?? layout.vh));
        expect(layout.height).toBeGreaterThanOrEqual(44);
        expect(layout.width).toBeGreaterThanOrEqual(44);
        if (width === 390) await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `state-${state}-${width}.png`), animations: "disabled", scale: "css" });

        // Count the taps: exactly one reaches the page, and one is enough.
        await page.evaluate(() => {
          (window as unknown as { __restTaps: number }).__restTaps = 0;
          document.addEventListener("click", (event) => {
            if ((event.target as Element | null)?.closest(".home-rest-link")) (window as unknown as { __restTaps: number }).__restTaps += 1;
          }, true);
        });
        await rest.click();
        await expect(page.getByRole("heading", { name: "Nghỉ một chút" })).toBeVisible();
        expect(await page.evaluate(() => (window as unknown as { __restTaps: number }).__restTaps), "taps").toBe(1);
        expect(new URL(page.url()).pathname).toBe("/nghi");
        if (state === "offline") await page.context().setOffline(false);
      }
    });
  }
});

async function restLayout(page: Page) {
  return page.evaluate(() => {
    const link = document.querySelector<HTMLElement>(".home-rest-link")!;
    const r = link.getBoundingClientRect();
    const nav = document.querySelector<HTMLElement>(".app-nav");
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      top: r.top, bottom: r.bottom, width: r.width, height: r.height, vh: window.innerHeight,
      navTop: nav ? nav.getBoundingClientRect().top : null,
      navLabels: Array.from(document.querySelectorAll(".app-nav a")).map((a) => a.textContent?.trim()),
    };
  });
}
