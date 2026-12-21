import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1117 AC2 / #1319: the line on Hôm nay when the API chose another topic ("no_window_stable_factor").
// The sentence ships NOT approved (features/home/noWindowReasonCopy.ts, pending in the copy registry).
// This file checks, in a real browser at 360 and 390 px: the real build never shows the line (not for
// the reason code, not for no reason); then a throwaway build in test-results where only the
// `approved` flag reads `true` shows it once, in reading order before the reading, without side
// scroll or clipping, with axe (WCAG 2.2 AA) clean, and not for any other reason or none.
// API answers are made up here (synthetic data only). Production flags and the registry are untouched.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-21-no-window-reason-1319");
// https: a secure context, as in production.
const APPROVED_ORIGIN = "https://no-window-approved.e2e.invalid";
const NOTE_ID = "note-test";
const REASON_CODE = "no_window_stable_factor";
const LINE = "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc.";

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const dailyNote = (fallbackReason: string | null) => ({
  id: NOTE_ID, note_date: "2026-12-21", title: "Một chủ đề khác", body: "Nội dung", full_body: "Nội dung đầy đủ",
  context_label: "Hôm nay", content_version: "daily-note-v1", persona_mode: "vibe", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "natal_chart", astrology_source_version: "2.10.03",
  fallback_used: fallbackReason !== null, fallback_reason: fallbackReason, awakening: null, sky_chapter: null,
  created_at: "2026-12-21T00:00:00Z",
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "approximate",
      sections: {
        hook: "Một bài trung tính cho hôm nay.", thesis: "Một ý chung, không cần giờ sinh.",
        manifestation: "Ngoài đời có thể trông như một nhịp dừng.", transit: null, micro_action: "Chọn một việc nhỏ.",
      },
      evidence: { title: "Căn cứ trong lá số", claims: ["Dữ kiện đã duyệt"], framework_disclosure: "Khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-12-21T00:00:00Z",
    },
  },
});

let reason: string | null = REASON_CODE;
let unmocked: string[] = [];
function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew": return { status: 200, json: active };
    case "GET /v1/daily-note": return { status: 200, json: dailyNote(reason) };
    case `GET /v1/daily-note/${NOTE_ID}/mood`: return { status: 200, json: null };
    case "GET /v1/daily-note/resonance": return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment": return { status: 200, json: null };
    case "GET /v1/saved-notes": return { status: 200, json: [] };
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    case "GET /v1/radar/weekly": return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/month/status": return { status: 200, json: { available: false, month: "2026-12", presets: [] } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 1, birth_time_mode: "approx_window", time_precision: "approximate", place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" } };
    case "GET /v1/week-note": return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    default: return null;
  }
}

test.beforeEach(async ({ page }) => {
  unmocked = [];
  reason = REASON_CODE;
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

/** Only the `approved` flag of this one copy file reads true; nothing else changes. */
function noWindowApprovedForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-no-window-reason-approved",
    enforce: "pre",
    load(id) {
      if (id.replace(/\\/g, "/").endsWith("/src/features/home/noWindowReasonCopy.ts")) {
        hits.count += 1;
        const source = readFileSync(id, "utf8");
        expect(source, "the file still has the flag this build turns on").toContain("approved: false");
        return source.replace("approved: false", "approved: true");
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

/** Serves the throwaway build on APPROVED_ORIGIN (single-page app: unknown paths get index.html). */
async function serveApprovedBuild(page: Page, dist: string) {
  await page.route(`${APPROVED_ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) return route.fallback();
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}

/** Runs in the page: side scroll, clipped text, content past the edge. */
function layout() {
  const clipped = Array.from(document.querySelectorAll("main h1, main h2, main h3, main p, main li, main a, main button"))
    .filter((el) => !el.classList.contains("sr-only") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible")
    .map((el) => el.textContent?.trim().slice(0, 40) ?? "");
  const line = document.querySelector<HTMLElement>("[data-testid=no-window-reason]");
  const rect = line?.getBoundingClientRect();
  const hook = Array.from(document.querySelectorAll("main h1, main h2")).find((el) => el.textContent?.includes("Một bài trung tính"));
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    clipped,
    lineInside: rect ? rect.left >= -0.5 && rect.right <= window.innerWidth + 0.5 && rect.width > 0 : null,
    lineBeforeReading: line && hook ? Boolean(line.compareDocumentPosition(hook) & Node.DOCUMENT_POSITION_FOLLOWING) : null,
    lineCount: document.querySelectorAll("[data-testid=no-window-reason]").length,
  };
}

const line = (page: Page) => page.getByTestId("no-window-reason");

test("the real build never shows the line while the sentence is not approved (AC2)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const code of [REASON_CODE, null]) {
      reason = code;
      await page.goto("/note/today");
      await expect(page.getByText("Một bài trung tính cho hôm nay.").first()).toBeVisible();
      await expect(line(page), `no line at ${width}px for ${String(code)}`).toHaveCount(0);
      await expect(page.getByText(LINE)).toHaveCount(0);
    }
  }
});

test.describe("with the sentence approved in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/no-window-reason-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [noWindowApprovedForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the copy module").toBeGreaterThanOrEqual(1);
  });

  test("the line shows once, before the reading, and fits at 360 and 390 px (AC2)", async ({ page }, testInfo) => {
    await serveApprovedBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${APPROVED_ORIGIN}/note/today`);
      await expect(line(page)).toHaveText(LINE);
      const result = await page.evaluate(layout);
      expect(result.lineCount, "shown once").toBe(1);
      expect(result.overflow, `no side scroll at ${width}px`).toBeLessThanOrEqual(0);
      expect(result.clipped, "nothing clipped").toEqual([]);
      expect(result.lineInside, "inside the screen").toBe(true);
      expect(result.lineBeforeReading, "above the reading").toBe(true);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.help}`), `axe at ${width}px`).toEqual([]);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `note-no-window-${width}.png`), animations: "disabled", scale: "css" });
    }
  });

  test("another reason or none shows no line (AC2)", async ({ page }) => {
    await serveApprovedBuild(page, dist);
    await page.setViewportSize({ width: 360, height: 800 });
    for (const code of [null, "other_reason"]) {
      reason = code;
      await page.goto(`${APPROVED_ORIGIN}/note/today`);
      await expect(page.getByText("Một bài trung tính cho hôm nay.").first()).toBeVisible();
      await expect(line(page)).toHaveCount(0);
    }
  });
});
