import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1275 (US-30): the three cards "Nghỉ / Người / Việc" on Trang chủ at 360 and 390 px. They ship OFF
// (features/home/lensCards/flag.ts) with pending copy. This file checks the real build shows no
// cards, then makes its own throwaway build in test-results where only the flag reads `true` and the
// six sentences read approved, serves it on a made-up origin through page.route, and checks the
// layout, one tap = one request, a lock while it runs, an honest failure with a retry, and that the
// angle is kept nowhere (URL, storage). Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/lens-cards");
// https: a secure context, as in production (Web Locks, which the session lock for a POST needs).
const FLAG_ON_ORIGIN = "https://lens-cards-on.e2e.invalid";
const NOTE_ID = "note-test";
const savedMood = "Đuối";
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
      return { status: 200, json: { id: "mood-test", daily_note_id: NOTE_ID, mood: savedMood, checked_in_at: "2026-09-02T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
    // The full note page asks for the week note; none is available here.
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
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

function lensCardsOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-lens-cards-on",
    enforce: "pre",
    load(id) {
      const path = id.replace(/\\/g, "/");
      if (path.endsWith("/src/features/home/lensCards/flag.ts")) {
        hits.count += 1;
        return "export const LENS_CARDS_ON = true;\n";
      }
      if (path.endsWith("/src/features/home/lensCards/lensCardsCopy.ts")) {
        hits.count += 1;
        return readFileSync(path, "utf8").replace(/approved: false/g, "approved: true");
      }
      return null;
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



const cards = (page: Page) => page.getByRole("group", { name: "Hôm nay bạn muốn đọc về gì?" });

async function kept(page: Page) {
  return page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, name: window.name }));
}

const contextReading = {
  ...dailyNote.reading_projection,
  active: {
    ...dailyNote.reading_projection.active,
    revision_id: "00000000-0000-4000-8000-000000000013",
    sections: { ...dailyNote.reading_projection.active.sections, manifestation: "Trong chuyện giữa người với người, hãy để ý khoảng lặng trước câu trả lời." },
  },
};

test("the real build shows no cards (AC-LC-02)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
  }
});

test.describe("with the flag on in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/lens-cards-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [lensCardsOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the flag and the copy modules").toBeGreaterThanOrEqual(2);
  });

  test("three labelled cards fit, one tap is one request, nothing is kept (AC-LC-01, 03, 04, 07, 09)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      let asked: string[] = [];
      await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
        asked.push(route.request().postData() ?? "");
        await route.fulfill({ status: 200, json: contextReading });
      });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
      const group = cards(page);
      await expect(group).toBeVisible();
      await expect(group.getByRole("button")).toHaveText(["Nghỉ", "Người", "Việc"]);
      const layout = await page.evaluate(() => {
        const boxes = Array.from(document.querySelectorAll<HTMLElement>(".lens-cards__card")).map((el) => {
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height, right: r.right };
        });
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, boxes, vw: window.innerWidth };
      });
      expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      for (const box of layout.boxes) {
        expect(box.h, "44px target").toBeGreaterThanOrEqual(44);
        expect(box.w, "44px target").toBeGreaterThanOrEqual(44);
        expect(box.right, "inside the screen").toBeLessThanOrEqual(layout.vw);
      }
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-lens-cards-${width}.png`), animations: "disabled", scale: "css" });

      const before = await kept(page);
      const urlBefore = page.url();
      asked = [];
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      expect(asked, "one request, with the angle of the card").toHaveLength(1);
      expect(JSON.parse(asked[0] ?? "{}")).toMatchObject({ background_lens: "relationships" });
      expect(page.url(), "the angle is not in the address").toBe(urlBefore);
      const links = await page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map((link) => link.getAttribute("href") ?? ""));
      expect(links.filter((href) => /context=|relationships/.test(href)), "no link carries the angle (US-03 AC23)").toEqual([]);
      expect(await kept(page), "storage, cookie and window name unchanged").toBe(before);
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-angle-${width}.png`), animations: "disabled", scale: "css" });
      // The full note page still shows the angle, but gets it from memory: the address stays plain (#1367).
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).click();
      await expect(page.getByText(/khoảng lặng trước câu trả lời/).first()).toBeVisible();
      expect(new URL(page.url()).pathname + new URL(page.url()).search, "plain address on the note page").toBe("/note/today");
      expect(asked, "the note page asked for nothing more").toHaveLength(1);
      expect(await kept(page), "storage unchanged on the note page").toBe(before);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `note-angle-${width}.png`), animations: "disabled", scale: "css" });
      // Back on Trang chủ the angle is forgotten (a new visit starts on the automatic angle); choose it again
      // and go to the share card: the address stays plain there too and the card shows the chosen angle.
      await page.goBack();
      await expect(group).toBeVisible();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "false");
      asked = [];
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("link", { name: "Chia sẻ note" }).click();
      await expect(page.getByText("Chia sẻ thẻ").first()).toBeVisible();
      expect(new URL(page.url()).pathname + new URL(page.url()).search, "plain address on the card page").toBe("/card");
      await expect(page.getByRole("img", { name: /khoảng lặng trước câu trả lời/ }).first()).toBeVisible();
      expect(asked, "the card page asked for nothing more").toHaveLength(1);
      expect(await kept(page), "storage unchanged on the card page").toBe(before);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `card-angle-${width}.png`), animations: "disabled", scale: "css" });
      await page.unroute(`${FLAG_ON_ORIGIN}/v1/daily-note/context`);
    }
  });

  test("the Nghỉ card hands out no small task and another card brings it back (AC-LC-05, 06)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, (route) => route.fulfill({ status: 200, json: contextReading }));
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const group = cards(page);
      const action = page.getByRole("complementary", { name: "Việc có thể thử hôm nay" });
      await expect(action).toContainText(OWN);
      await group.getByRole("button", { name: "Nghỉ" }).click();
      await expect(group.getByRole("button", { name: "Nghỉ" })).toHaveAttribute("aria-pressed", "true");
      await expect(action).toHaveCount(0);
      await expect(page.getByText(OWN)).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-rest-angle-${width}.png`), animations: "disabled", scale: "css" });
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      await expect(action).toContainText(OWN);
    }
  });

  test("a failed change keeps the note, says so, and a second tap tries again (AC-LC-04)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    await page.setViewportSize({ width: 360, height: 800 });
    let calls = 0;
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
      calls += 1;
      if (calls === 1) await route.fulfill({ status: 503, json: { code: "READING_UNAVAILABLE", message: "x" } });
      else await route.fulfill({ status: 200, json: contextReading });
    });
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    const group = cards(page);
    await group.getByRole("button", { name: "Việc" }).click();
    await expect(page.getByText("Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại.").first()).toBeVisible();
    await expect(group.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "false");
    await group.getByRole("button", { name: "Việc" }).click();
    await expect(group.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "true");
    expect(calls).toBe(2);
  });
});
