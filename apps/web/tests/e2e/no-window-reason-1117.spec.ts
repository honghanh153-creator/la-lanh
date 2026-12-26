import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// #1117 AC2 + AC4 (the display added by PR #1309): the line on Today when the API chose another topic because
// nothing held across the whole birth-time window, in the real browser. daily-no-window-stable-factor.spec.ts
// covers the API result; it never shows the line, which is `pending` in the copy registry.
//  - PENDING: the build as shipped. The paragraph must not be there.
//  - APPROVED: simulates a later copy batch. The bundle ships the flag as `approved:!1`; this test rewrites
//    exactly that one flag in the JavaScript the browser receives (nothing on disk or in the product changes)
//    and fails if the bundle no longer has exactly one such flag.
// The note bodies are the synthetic captures of the real API kept for #1117.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CAPTURES = resolve(WEB_ROOT, "../../docs/reviews/2026-12-12-1117-no-window-evidence/real-daily");
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-no-window-reason-1117");
const SENTENCE = "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc.";

type Note = { id: string; fallback_reason: string | null };
const load = (name: string) => JSON.parse(readFileSync(resolve(CAPTURES, `${name}.json`), "utf8")) as Note;
const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };

let unmocked: string[] = [];
async function mockApi(page: Page, note: Note) {
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    switch (key) {
      case "GET /v1/session":
      case "POST /v1/session/renew": return json(active);
      case "GET /v1/daily-note": return json(note);
      case `GET /v1/daily-note/${note.id}/mood`: return json({ id: "mood-test", daily_note_id: note.id, mood: "Rực", checked_in_at: "2026-12-12T01:00:00Z" });
      case "GET /v1/daily-note/resonance": return json({ consented: false, feedback_count: 0, last_choice: null });
      case "GET /v1/daily-note/experiment": return json(null);
      case "GET /v1/saved-notes": return json([]);
      case "GET /v1/birth-profile/supplement": return json({ profile_id: "profile-test", profile_level: 2, birth_time_mode: "approx_window", time_precision: "approximate", place_display_name: null, timezone_id: null, approx_window: "evening" });
      case "GET /v1/week-note": return json({ code: "NOT_FOUND" }, 404);
      case "GET /v1/month/status": return json({ available: false, month: "2026-12", presets: [] });
      default:
        unmocked.push(key);
        return json({ code: "E2E_UNMOCKED", path: key }, 503);
    }
  });
}

async function approveLineInBundle(page: Page) {
  const state = { rewritten: 0 };
  // The minifier drops the unused `id` of that one entry, so its sentence is what names the flag.
  const flag = new RegExp(`(text:"${SENTENCE.split(".").join("\\.")}",approved:)!1`, "g");
  await page.route("**/assets/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const patched = body.replace(flag, (_all, head: string) => { state.rewritten += 1; return `${head}!0`; });
    await route.fulfill({ response, body: patched });
  });
  return state;
}

test.beforeEach(() => { unmocked = []; });
test.afterEach(() => { expect(unmocked, "API calls without a mock").toEqual([]); });

const open = async (page: Page) => {
  await page.goto("/note/today");
  await expect(page.getByText("Note hôm nay", { exact: true })).toBeVisible();
  await expect(page.locator(".note-detail-page h1, .note-detail-page h2").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
};

test("the sentence in this spec is the one the web ships (#1117 AC2)", () => {
  const source = readFileSync(resolve(WEB_ROOT, "src/features/home/noWindowReasonCopy.ts"), "utf8");
  expect(source).toContain(`text: "${SENTENCE}"`);
  expect(source).toContain("approved: false");
});

test("pending: no line at 360 and 390px (#1117 AC2)", async ({ page }) => {
  await mockApi(page, load("approximate-near-boundary"));
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await expect(page.getByTestId("no-window-reason")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(SENTENCE);
  }
});

test("approved: one readable line at 360 and 390px, nothing new to focus (#1117 AC2, AC4)", async ({ page }, testInfo) => {
  const bundle = await approveLineInBundle(page);
  await mockApi(page, load("approximate-near-boundary"));
  mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
  let loads = 0;
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const line = page.getByTestId("no-window-reason");
    await expect(line).toHaveCount(1);
    await expect(line).toBeVisible();
    await expect(line).toHaveText(SENTENCE);
    expect(bundle.rewritten, "exactly one flag per bundle load").toBe(++loads);
    const beforeHeading = await line.evaluate((el) => Boolean(el.compareDocumentPosition(document.querySelector(".note-detail-page h1")!) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(beforeHeading, "read before the reading it explains").toBe(true);

    const found = await line.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        clipped: el.scrollWidth - el.clientWidth,
        left: box.left,
        right: box.right - window.innerWidth,
        focusable: el.querySelectorAll("a,button,input,select,textarea,[tabindex]").length + (el.hasAttribute("tabindex") ? 1 : 0),
      };
    });
    expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
    expect(found.clipped, `no clipped words at ${width}px`).toBeLessThanOrEqual(0);
    expect(found.left, `inside the left edge at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(found.right, `inside the right edge at ${width}px`).toBeLessThanOrEqual(0);
    expect(found.focusable, "a plain sentence, not a control").toBe(0);

    const axe = await new AxeBuilder({ page }).include(".note-detail-page").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `axe at ${width}px`).toEqual([]);
    await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `note-approved-${width}.png`), animations: "disabled", scale: "css" });
  }
});

test("approved: another fallback reason shows no line (#1117 AC2)", async ({ page }) => {
  await approveLineInBundle(page);
  const note = load("approximate-mid-sign");
  expect(note.fallback_reason).not.toBe("no_window_stable_factor");
  await mockApi(page, note);
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page);
  await expect(page.getByTestId("no-window-reason")).toHaveCount(0);
});
