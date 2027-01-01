import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1277 (US-27): Trang chủ gọn in the real browser at 360 and 390 px. The compact Trang chủ ships
// OFF (home/compact/flag.ts). This file checks the real build is unchanged, then makes its own
// throwaway build in test-results where only the flag module reads `true`, serves it on a made-up
// origin through page.route, and checks: at most three blocks, the Nghỉ button visible without
// scrolling and 44px, ONE tap to the Nghỉ page (also while the note is still loading), and that the
// tap sends and stores nothing. The two sizes are the ones US-27 AC-HG18 names: 360x640 and 390x844.
// AC-HG08 runs in all five states of a very tired person (mood Đuối, no mood yet, offline, note
// loading, note failed), at both sizes, and in each of them the tap makes no request and writes no storage
// (AC-HG09, HG12). AC-HG13 is measured on the same build: axe, 200% text, 16px body text, 44px
// targets, visible words on every button and link, reading order and a heading per block. Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/home-compact");
const FLAG_ON_ORIGIN = "http://home-compact-on.e2e.invalid";
const NOTE_ID = "note-test";
const savedMood = "Đuối";
// The controls of the first screen that are drawn with an icon: each shows its own accessible name as
// words (AC-HG13 "nút luôn có chữ"). With a newer reading offered, the gift replaces Lá's line.
const ICON_BUTTONS = ["Tạm dừng chuyển động", "Trang cá nhân", "Ẩn câu của Lá", "Trúng", "Chưa trúng", "Chia sẻ note"];
const GIFT_BUTTONS = ["Tạm dừng chuyển động", "Trang cá nhân", "Để bản mới lại sau", "Trúng", "Chưa trúng", "Chia sẻ note"];
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
// Where the Nghỉ button must be in view at both text sizes: the two sizes of AC-HG18 and the narrowest
// and widest phones around them.
const REST_SIZES = [{ width: 320, height: 568 }, { width: 320, height: 640 }, ...SIZES, { width: 430, height: 932 }];
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";

const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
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

// A newer reading is waiting, so Lá's row shows the reading gift instead of her line.
const noteWithGift = {
  ...dailyNote,
  reading_projection: {
    ...dailyNote.reading_projection,
    available_update: {
      revision_id: "00000000-0000-4000-8000-000000000011", message: "Có một bản đọc mới đang chờ bạn",
      content: { ...dailyNote.reading_projection.active, revision_id: "00000000-0000-4000-8000-000000000011" },
    },
  },
};

// A title as long as a real one, for the first-screen measurement.
const noteWithLongTitle = {
  ...dailyNote,
  reading_projection: {
    ...dailyNote.reading_projection,
    active: { ...dailyNote.reading_projection.active, sections: { ...dailyNote.reading_projection.active.sections, hook: "Việc dở dang hôm nay không nói lên bạn làm chưa đủ." } },
  },
};

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: scenario === "gift" ? noteWithGift : scenario === "long" ? noteWithLongTitle : dailyNote };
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
type Scenario = "tired" | "no-mood" | "offline" | "loading" | "error" | "gift" | "long";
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

  // AC-HG14: the first screen of a tired person has to show the Note's words, not only what sits above
  // them. A real Note has a title of two or three lines, so this one does.
  test("the Note's title, its line and the way to read it are in view without scrolling (AC-HG14, HG18)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    scenario = "long";
    for (const { width, height } of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const note = page.getByRole("region", { name: "Note hôm nay" });
      await expect(note).toBeVisible();
      await page.waitForLoadState("networkidle");
      const floor = (await restLayout(page)).navTop ?? height;
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `words-${width}.png`), animations: "disabled", scale: "css" });
      const parts = [
        ["title", note.getByRole("heading", { level: 2 })],
        ["line", note.locator(".home-daily-signal__body")],
        ["read link", note.getByRole("link", { name: "Đọc đầy đủ" })],
      ] as const;
      for (const [what, part] of parts) {
        const box = (await part.boundingBox())!;
        expect.soft(Math.round(box.y + box.height), `${what} ends above the bottom bar at ${width}x${height}`).toBeLessThanOrEqual(Math.floor(floor));
      }
    }
  });

  // AC-HG14, from the judges of 30.12: many boxes and no clear thing to tap read as clutter. The Note card
  // is the one box, and "Đọc đầy đủ" is the one button drawn as the main one.
  test("the first screen has no box around the header buttons, Lá's line or inside the Note card, and one main button (AC-HG14)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    scenario = "long";
    for (const { width, height } of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const boxed = await page.evaluate(() => [".home-motion-toggle", ".profile-orb", ".home-la-row__bubble", ".home-daily-signal__glass"].filter((selector) => {
        const style = getComputedStyle(document.querySelector(`.home-compact ${selector}`)!);
        const clear = (color: string) => color === "transparent" || /,\s*0\)$/.test(color);
        return !clear(style.backgroundColor) || style.backgroundImage !== "none" || style.boxShadow !== "none"
          || (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none" && !clear(style.borderTopColor));
      }));
      expect.soft(boxed, `boxes at ${width}x${height}`).toEqual([]);
      const read = page.getByRole("link", { name: "Đọc đầy đủ" });
      expect.soft(await read.evaluate((el) => getComputedStyle(el).backgroundColor), "the read link is a filled button").toBe("rgb(255, 255, 255)");
      expect.soft(await read.evaluate((el) => getComputedStyle(el).color), "its words are dark on the white fill").toBe("rgb(36, 22, 63)");
      expect.soft((await page.getByRole("link", { name: "Trang cá nhân" }).boundingBox())!.height, "the profile name is on one line").toBeLessThanOrEqual(48);
    }
  });

  for (const state of ["tired", "no-mood", "gift"] as const) {
    test(`Trang chủ gọn and the Nghỉ page stay readable and touchable, also at 200% text, in the state "${state}" (AC-HG13)`, async ({ page }, testInfo) => {
      test.slow(); // five screen sizes, with axe on each
      scenario = state;
      await serveFlagOnBuild(page, dist);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
      for (const { width, height } of REST_SIZES) {
        await page.setViewportSize({ width, height });
        for (const path of ["/home", "/nghi"]) {
          await page.goto(`${FLAG_ON_ORIGIN}${path}`);
          await expect(page.getByRole("heading", { name: path === "/home" ? "Đừng biến mình thành deadline." : "Nghỉ một chút" })).toBeVisible();
          await page.waitForLoadState("networkidle");
          const axe = await new AxeBuilder({ page }).analyze();
          expect.soft(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), `axe ${path} ${width}`).toEqual([]);
          for (const zoom of ["100%", "200%"]) {
            await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, zoom);
            const at = `${path} at ${width}x${height}, text ${zoom}`;
            const layout = await accessLayout(page);
            expect.soft(layout.overflow, `horizontal scroll ${at}`).toBeLessThanOrEqual(0);
            expect.soft(layout.outside, `cut off at the side ${at}`).toEqual([]);
            expect.soft(layout.moonSeen.filter((seen) => seen < 44), `moon button under 44px in view ${at}`).toEqual([]);
            expect.soft(layout.small, `targets under 44px ${at}`).toEqual([]);
            expect.soft(layout.smallText, `body text under 16px ${at}`).toEqual([]);
            expect.soft(layout.wordless, `buttons or links without visible words ${at}`).toEqual([]);
            expect.soft(layout.spilled, `words that spill out of their button ${at}`).toEqual([]);
            expect.soft(layout.overlapping, `targets drawn over each other ${at}`).toEqual([]);
            // Guards the checks above against an empty page: the icon controls are there, words and all.
            if (path === "/home") expect.soft(layout.named, `icon controls showing their name ${at}`).toEqual(expect.arrayContaining(state === "gift" ? GIFT_BUTTONS : ICON_BUTTONS));
            if (path === "/home") {
              expect.soft(await restHidden(page), `Nghỉ outside the first screen ${at}`).toEqual([]);
              expect.soft(layout.blocks.map((b) => b.block), `reading order ${at}`).toEqual(["lead", "note"]);
              expect.soft(layout.blocks.map((b) => b.top), `screen order follows reading order ${at}`).toEqual([...layout.blocks.map((b) => b.top)].sort((a, b) => a - b));
              expect.soft(layout.blocks.filter((b) => !b.heading), `blocks without a heading ${at}`).toEqual([]);
            }
            if (zoom === "200%" && path === "/home") await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `fold200-home-${state}-${width}x${height}.png`), animations: "disabled", scale: "css" });
            if (zoom === "200%") await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `zoom200-${path.slice(1)}-${state}-${width}x${height}.png`), animations: "disabled", scale: "css", fullPage: true });
          }
        }
      }
    });
  }

  // Codex auto-1 on #1566: the position was checked at normal text only, and at 200% the button fell below the fold.
  for (const state of ["tired", "no-mood", "gift", "cached", "offline", "loading", "error"] as const) {
    test(`Nghỉ is in view without scrolling at 100% and 200% text, 320 to 430px wide, in the state "${state}" (AC-HG07, HG08)`, async ({ page }) => {
      test.slow(); // five screen sizes
      await serveFlagOnBuild(page, dist);
      for (const { width, height } of REST_SIZES) {
        await page.setViewportSize({ width, height });
        scenario = state === "offline" || state === "cached" ? "tired" : state;
        await page.goto(`${FLAG_ON_ORIGIN}/home`);
        await expect(page.getByRole("link", { name: "Nghỉ", exact: true })).toBeVisible();
        if (state === "error") await expect(page.getByRole("heading", { name: "Note chưa về kịp." })).toBeVisible();
        else if (state !== "loading") await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
        if (state === "cached") {
          // The note stays on screen while asking for a newer one fails: a status line joins the screen.
          // A minute later (the app asks again after 30 seconds) the person comes back from the Nghỉ page.
          await page.getByRole("link", { name: "Nghỉ", exact: true }).click();
          await expect(page.getByRole("heading", { name: "Nghỉ một chút" })).toBeVisible();
          scenario = "error";
          await page.clock.setFixedTime((await page.evaluate(() => Date.now())) + 60_000);
          await page.goBack();
          await expect(page.getByText("Đang xem đúng bản đã mở gần nhất trên máy")).toBeVisible({ timeout: 15_000 }); // the app tries once more first
        }
        if (state === "offline") {
          await page.waitForLoadState("networkidle");
          scenario = "offline";
          await page.context().setOffline(true);
        }
        for (const zoom of ["100%", "200%"]) {
          await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, zoom);
          expect.soft(await restHidden(page), `Nghỉ (${state}) at ${width}x${height}, text ${zoom}`).toEqual([]);
        }
        // The one tap, on the spot where the button is drawn at 200% text: no scrolling helps it.
        const spot = await restLayout(page);
        await page.mouse.click((spot.left + spot.right) / 2, (spot.top + spot.bottom) / 2);
        await expect.soft(page.getByRole("heading", { name: "Nghỉ một chút" }), `the tap at ${width}x${height}, text 200%`).toBeVisible({ timeout: 2000 });
        if (state === "offline") await page.context().setOffline(false);
      }
    });
  }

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
        expect((await accessLayout(page)).wordless, `buttons or links without visible words (${state}, ${width}x${height})`).toEqual([]);
        if (width === 390) await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `state-${state}-${width}.png`), animations: "disabled", scale: "css" });

        // Count the taps: exactly one reaches the page, and one is enough.
        await page.evaluate(() => {
          (window as unknown as { __restTaps: number }).__restTaps = 0;
          document.addEventListener("click", (event) => {
            if ((event.target as Element | null)?.closest(".home-rest-link")) (window as unknown as { __restTaps: number }).__restTaps += 1;
          }, true);
        });
        const before = await kept(page);
        await countStorageWrites(page);
        const requests: string[] = [];
        page.on("request", (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
        await rest.click();
        await expect(page.getByRole("heading", { name: "Nghỉ một chút" })).toBeVisible();
        expect(await page.evaluate(() => (window as unknown as { __restTaps: number }).__restTaps), "taps").toBe(1);
        expect(requests, `requests from the tap in the state "${state}" at ${width}x${height}`).toEqual([]);
        expect(await storageWrites(page), `storage writes from the tap in the state "${state}"`).toEqual([]);
        expect(withoutTitle(await kept(page))).toBe(withoutTitle(before));
        page.removeAllListeners("request");
        expect(new URL(page.url()).pathname).toBe("/nghi");
        if (state === "offline") await page.context().setOffline(false);
      }
    });
  }
});

/** Why the Nghỉ button could not be tapped right now without scrolling (AC-HG07, AC-HG08); empty when it can. */
async function restHidden(page: Page): Promise<string[]> {
  const { top, bottom, vh, navTop, scrolled, hit } = await restLayout(page);
  const floor = Math.min(vh, navTop ?? vh);
  return [
    ...(scrolled > 0 ? [`the page is scrolled by ${scrolled}`] : []),
    ...(top < 0 ? [`top ${Math.round(top)} is above the screen`] : []),
    ...(bottom > floor ? [`bottom ${Math.round(bottom)} is below ${Math.round(floor)}`] : []),
    ...(hit ? [] : ["something lies over it"]),
  ];
}

const withoutTitle = (snapshot: string) => snapshot.replace(/,"title":"[^"]*"/, "");

/** Records every write call, so a write that is undone or repeats the old value still counts. */
async function countStorageWrites(page: Page) {
  await page.evaluate(() => {
    const writes: string[] = [];
    (window as unknown as { __writes: string[] }).__writes = writes;
    const watch = (target: object, name: string, label: string) => {
      const table = target as Record<string, (...args: unknown[]) => unknown>;
      const original = table[name];
      table[name] = function (this: unknown, ...args: unknown[]) {
        writes.push(label);
        return original.apply(this, args);
      };
    };
    for (const name of ["setItem", "removeItem", "clear"]) watch(Storage.prototype, name, `storage.${name}`);
    for (const name of ["add", "put", "delete", "clear"]) watch(IDBObjectStore.prototype, name, `indexedDB.${name}`);
    watch(IDBFactory.prototype, "open", "indexedDB.open");
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => String(cookie.get!.call(document)),
      set: (value: string) => { writes.push("cookie"); cookie.set!.call(document, value); },
    });
  });
}

const storageWrites = (page: Page) => page.evaluate(() => (window as unknown as { __writes: string[] }).__writes);

/** What AC-HG13 measures on the first screen (and on the Nghỉ page): sizes, words, width. */
async function accessLayout(page: Page) {
  return page.evaluate(() => {
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && style.visibility !== "hidden" && style.display !== "none";
    };
    const main = document.querySelector("main")!;
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
    const targets = Array.from(document.querySelectorAll("main a[href], main button, .app-nav a")).filter(shown);
    const width = document.documentElement.clientWidth;
    // Every button and link on screen, the bottom bar and anything outside main included.
    const controls = Array.from(document.querySelectorAll<HTMLElement>("button, a[href]")).filter(shown);
    // Words drawn by CSS count as visible only at 14px or more; a browser may report attr() unresolved.
    const drawn = (el: HTMLElement) => ["::before", "::after"].map((pseudo) => {
      const style = getComputedStyle(el, pseudo);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.fontSize) < 14) return "";
      const attr = /^attr\((.+)\)$/.exec(style.content);
      return attr ? el.getAttribute(attr[1]) ?? "" : /^"(.*)"$/.exec(style.content)?.[1] ?? "";
    }).join("");
    const hasWords = (text: string) => new RegExp("\\p{L}{2}", "u").test(text);
    // innerText also returns screen-reader-only text (a 1px clipped box), so walk the text nodes instead.
    const written = (el: HTMLElement) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let words = "";
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const holder = node.parentElement!;
        if (shown(holder) || (holder !== el && getComputedStyle(holder).display === "contents")) words += node.textContent ?? "";
      }
      return words;
    };
    const boxes = targets.filter((el) => !el.closest(".app-nav")).map((el) => ({ el, r: el.getBoundingClientRect() }));
    return {
      named: controls.filter((el) => hasWords(drawn(el)) && drawn(el) === el.getAttribute("aria-label")).map((el) => el.getAttribute("aria-label")),
      spilled: controls.filter((el) => hasWords(drawn(el)) && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)).map(name),
      overlapping: boxes.flatMap((a, i) => boxes.slice(i + 1)
        .filter((b) => !a.el.contains(b.el) && !b.el.contains(a.el)
          && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1
          && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1)
        .map((b) => `${name(a.el)} / ${name(b.el)}`)),
      overflow: document.documentElement.scrollWidth - width,
      outside: [...targets, ...Array.from(main.querySelectorAll("p, h1, h2, h3, li")).filter(shown)]
        // The moon is drawn to hang over the card's corner; its visible part is checked below.
        .filter((el) => !el.classList.contains("home-note-moon"))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.left < -0.5 || r.right > width + 0.5; }).map(name),
      moonSeen: Array.from(document.querySelectorAll(".home-note-moon")).filter(shown).map((el) => {
        const r = el.getBoundingClientRect();
        return Math.round(Math.min(r.right, width) - Math.max(r.left, 0));
      }),
      small: targets.map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
        .map(({ el, r }) => `${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`),
      smallText: Array.from(main.querySelectorAll("p, li, dd, blockquote")).filter((el) => shown(el) && el.textContent?.trim())
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${name(el)} ${getComputedStyle(el).fontSize}`),
      wordless: controls.filter((el) => !hasWords(written(el)) && !hasWords(drawn(el)))
        .map((el) => el.getAttribute("aria-label") || `no accessible name: ${name(el)}`),
      blocks: Array.from(main.querySelectorAll("[data-home-block]")).map((el) => ({
        block: el.getAttribute("data-home-block"),
        top: el.getBoundingClientRect().top,
        heading: el.querySelector("h1, h2, h3")?.textContent?.trim() ?? "",
      })),
    };
  });
}

async function restLayout(page: Page) {
  return page.evaluate(() => {
    const link = document.querySelector<HTMLElement>(".home-rest-link")!;
    const r = link.getBoundingClientRect();
    const nav = document.querySelector<HTMLElement>(".app-nav");
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, vh: window.innerHeight,
      scrolled: window.scrollY,
      hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === link,
      navTop: nav ? nav.getBoundingClientRect().top : null,
      navLabels: Array.from(document.querySelectorAll(".app-nav a")).map((a) => a.textContent?.trim()),
    };
  });
}
