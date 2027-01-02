import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

// #1115 / US-26: the Note Tuần screen through the real UI, with the API mocked by synthetic answers.
// Entry only when the server answers; read; back to the daily note; loading, insufficient, error, offline;
// 360/390px, 44px targets, 200% text, keyboard, axe; nothing stored, nothing written, no URL parameter.
// The open rate (>= 25%) cannot be measured here: these are synthetic runs, not people.
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../docs/reviews/2026-12-12-week-note-1115");
mkdirSync(OUT_DIR, { recursive: true });
// #1167: captures of the clock-skew flows (fix-forward of #1165).
const SKEW_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../docs/reviews/2026-12-13-week-note-1167");
mkdirSync(SKEW_DIR, { recursive: true });

const NOTE_ID = "note-test";
const HEADLINE = "Tuần này hợp làm từng việc một.";
const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const dailyNote = {
  id: NOTE_ID, note_date: "2026-12-10", title: "Hôm nay làm vừa sức.",
  body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null, created_at: "2026-12-10T00:00:00Z",
  reading_projection: null,
};

function weekNote(over: Record<string, unknown> = {}) {
  // This week is computed in the browser clock; the spec pins it with page.clock below (Mon 2026-12-07).
  return {
    week_start: "2026-12-07", week_end: "2026-12-13", timezone: "Asia/Ho_Chi_Minh", precision: "date_only", state: "ready",
    content: {
      headline: HEADLINE,
      summary: "Bạn có thể chậm lại một chút ở đầu tuần.",
      claims: [
        { factor_ref: "f1", text: "Đầu tuần nên làm việc nhỏ trước, rồi mới tới việc lớn." },
        { factor_ref: "f2", text: "Cuối tuần dành chỗ cho việc của riêng mình." },
      ],
    },
    factors: [], versions: { rules: "r", knowledge: "k", renderer: "n", content: "c", week_catalog: "w", transit: "t" },
    chart_snapshot_id: "00000000-0000-4000-8000-000000000001", fallback_used: false, ...over,
  };
}

type Reply = { status: number; json?: unknown; delayMs?: number; abort?: boolean };
let weekReply: () => Reply;
let weekCalls: string[] = [];
let unmocked: string[] = [];
let writes: string[] = [];

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session": case "POST /v1/session/renew": return { status: 200, json: active };
    case "GET /v1/daily-note": return { status: 200, json: dailyNote };
    case "GET /v1/daily-note/resonance": return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment": return { status: 200, json: null };
    case `GET /v1/daily-note/${NOTE_ID}/mood`: return { status: 404, json: { code: "MOOD_NOT_FOUND" } };
    case "GET /v1/saved-notes": return { status: 200, json: [] };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 2, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    case "GET /v1/month/status": return { status: 200, json: { available: false, month: "2026-12", presets: [] } };
    case "GET /v1/radar/weekly": return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    default: return null;
  }
}

test.beforeEach(async ({ page }) => {
  unmocked = []; writes = []; weekCalls = [];
  weekReply = () => ({ status: 200, json: weekNote() });
  await page.clock.install({ time: new Date("2026-12-10T05:00:00Z") });
  await page.route("**/v1/**", async (route) => {
    const method = route.request().method();
    const url = new URL(route.request().url());
    const key = `${method} ${url.pathname}`;
    if (method !== "GET" && key !== "POST /v1/session/renew") writes.push(key);
    if (key === "GET /v1/week-note") {
      weekCalls.push(url.search);
      const reply = weekReply();
      if (reply.abort) { await route.abort("internetdisconnected"); return; }
      if (reply.delayMs) await new Promise((done) => setTimeout(done, reply.delayMs));
      await route.fulfill({ status: reply.status, json: reply.json ?? {} });
      return;
    }
    const reply = answer(key);
    if (!reply) { unmocked.push(key); await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } }); return; }
    await route.fulfill(reply);
  });
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
  expect(writes, "the week screen never writes to the server").toEqual([]);
  expect(weekCalls.filter((search) => search !== ""), "the week route never gets a parameter").toEqual([]);
});

const stored = (page: Page) => page.evaluate(() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()]));
const shot = (page: Page, testInfo: TestInfo, name: string, dir = OUT_DIR) =>
  page.screenshot({ path: resolve(dir, testInfo.project.name, `${name}.png`), fullPage: true, animations: "disabled", scale: "css" });

/** Everything on the week screen fits the viewport, is not clipped, and every control is a 44px target. */
async function expectFits(page: Page, label: string) {
  const layout = await page.evaluate(() => {
    const main = document.querySelector("main.week-note-page")!;
    const targets = Array.from(main.querySelectorAll<HTMLElement>("a, button")).map((el) => {
      const r = el.getBoundingClientRect();
      return { name: el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "", width: r.width, height: r.height, left: r.left, right: r.right };
    });
    const clipped = Array.from(main.querySelectorAll<HTMLElement>("h1, p:not(.sr-only), li, .uv-topbar__title")).filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.tagName);
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, targets, clipped };
  });
  expect(layout.overflow, `${label}: no horizontal scroll`).toBeLessThanOrEqual(0);
  expect(layout.clipped, `${label}: text not clipped`).toEqual([]);
  expect(layout.targets.length, `${label}: has controls`).toBeGreaterThan(0);
  for (const target of layout.targets) {
    expect(target.height, `${label}: ${target.name} height`).toBeGreaterThanOrEqual(44);
    expect(target.width, `${label}: ${target.name} width`).toBeGreaterThanOrEqual(44);
    expect(target.left, `${label}: ${target.name} inside left`).toBeGreaterThanOrEqual(0);
    expect(target.right, `${label}: ${target.name} inside right`).toBeLessThanOrEqual(layout.vw);
  }
}

async function expectNoAxeViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).include("main.week-note-page").analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`), `${label}: axe`).toEqual([]);
}

test("entry, read and back at 360 and 390px, with nothing stored or sent (US-26 AC-W01/03/04/21)", async ({ page }, testInfo) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/note/today");
    const entry = page.getByRole("link", { name: "Xem cả tuần này" });
    await expect(entry).toBeVisible();
    const box = (await entry.boundingBox())!;
    expect(box.height, "entry is a 44px target").toBeGreaterThanOrEqual(44);
    const before = await stored(page);
    await shot(page, testInfo, `note-with-entry-${width}`);
    await entry.click();
    await expect(page).toHaveURL(/\/week$/);
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expect(page.getByText("Tuần 07/12 – 13/12")).toBeVisible();
    await expect(page.getByText("Đọc theo ngày sinh. Chưa có giờ sinh nên phần cần giờ chưa nói.")).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(2);
    await expectFits(page, `read ${width}px`);
    await expectNoAxeViolations(page, `read ${width}px`);
    await shot(page, testInfo, `week-read-${width}`);
    expect(await stored(page), "the week screen stores nothing on the device").toBe(before);
    expect(new URL(page.url()).search).toBe("");
    await page.getByRole("link", { name: "Về Note hôm nay" }).click();
    await expect(page).toHaveURL(/\/note\/today$/);
    await expect(page.getByRole("link", { name: "Xem cả tuần này" })).toBeVisible();
  }
});

test("the precision sentence follows the server's label (AC-W16..18)", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const sentences = { exact: "Đọc theo ngày, giờ và nơi sinh của bạn.", approx: "Đọc theo ngày sinh và giờ sinh gần đúng. Phần cần giờ chính xác chưa nói chắc.", date_only: "Đọc theo ngày sinh. Chưa có giờ sinh nên phần cần giờ chưa nói." };
  for (const precision of ["exact", "approx", "date_only"] as const) {
    weekReply = () => ({ status: 200, json: weekNote({ precision }) });
    await page.goto("/week");
    await expect(page.getByText(sentences[precision])).toBeVisible();
    for (const other of Object.values(sentences).filter((text) => text !== sentences[precision])) await expect(page.getByText(other)).toHaveCount(0);
    await shot(page, testInfo, `week-precision-${precision}-390`);
  }
});

test("200% text still reads without sideways scroll or clipping (AC30)", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expectFits(page, "200% text");
  await shot(page, testInfo, "week-read-360-text200");
});

test("320 and 430px with reduced motion: fits, 44px targets, no axe violation, a polite live region (AC-W24)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/week");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expectFits(page, `read ${width}px reduced motion`);
    await expectNoAxeViolations(page, `read ${width}px reduced motion`);
    const live = page.locator("main.week-note-page [aria-live='polite'][role='status']");
    await expect(live, "status changes are announced, not shown twice").toHaveCount(1);
    const motion = await page.evaluate(() => {
      const main = document.querySelector("main.week-note-page")!;
      return Array.from(main.querySelectorAll<HTMLElement>("*")).some((el) => {
        const s = getComputedStyle(el);
        return s.animationName !== "none" && parseFloat(s.animationDuration) > 0.01;
      });
    });
    expect(motion, `${width}px: nothing animates when the reader asks for reduced motion`).toBe(false);
  }
});

test("switched off: no entry on the daily note, and /week goes home (AC-W15, flag default off)", async ({ page }) => {
  weekReply = () => ({ status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } });
  await page.goto("/note/today");
  await expect(page.getByRole("heading", { name: "Hôm nay làm vừa sức." })).toBeVisible();
  await expect.poll(() => weekCalls.length).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: "Xem cả tuần này" })).toHaveCount(0);
  await page.goto("/week");
  await expect(page).toHaveURL(/\/home$/);
});

test("insufficient is stated plainly, with no reading (AC-W11)", async ({ page }, testInfo) => {
  weekReply = () => ({ status: 200, json: weekNote({ state: "insufficient", content: null }) });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/week");
  await expect(page.getByRole("heading", { name: "Tuần này chưa đủ để nói." })).toBeVisible();
  await expect(page.getByRole("list")).toHaveCount(0);
  await expectFits(page, "insufficient");
  await expectNoAxeViolations(page, "insufficient");
  await shot(page, testInfo, "week-insufficient-390");
});

test("error, then retry reads; a slow answer stops loading after 4 seconds (AC-W10/12)", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  let attempts = 0;
  weekReply = () => (attempts++ === 0 ? { status: 503, json: { code: "WEEK_NOTE_UNAVAILABLE" } } : { status: 200, json: weekNote() });
  await page.goto("/week");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Chưa mở được bản tuần.");
  await expect(alert).not.toContainText("503");
  await expect(alert).not.toContainText("WEEK_NOTE");
  await expectFits(page, "error");
  await expectNoAxeViolations(page, "error");
  await shot(page, testInfo, "week-error-360");
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();

  weekReply = () => ({ status: 200, json: weekNote(), delayMs: 6_000 });
  await page.goto("/week");
  await page.clock.fastForward(4_500);
  await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
});

test("offline: empty offline with retry; after reading, the same week is kept and labelled (AC-W13/14)", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 800 });
  weekReply = () => ({ status: 200, json: weekNote(), abort: true });
  await page.goto("/week");
  await expect(page.getByRole("alert")).toContainText("Chưa có mạng.");
  await expectFits(page, "offline empty");
  await expectNoAxeViolations(page, "offline empty");
  await shot(page, testInfo, "week-offline-empty-390");
  weekReply = () => ({ status: 200, json: weekNote() });
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  // Lose the network again and come back through the daily note: the same week's copy stays, marked as not updated.
  weekReply = () => ({ status: 200, json: weekNote(), abort: true });
  await page.getByRole("link", { name: "Về Note hôm nay" }).click();
  // The private-session check on /note/today must have answered first: the app gives every request 15 s on this
  // same fake clock, so jumping ahead while it is still in flight times it out and (correctly) hides the page.
  await expect(page.getByRole("heading", { name: "Hôm nay làm vừa sức." })).toBeVisible();
  await page.clock.fastForward(61_000); // past the freshness window, so opening it asks again, and fails
  await page.getByRole("link", { name: "Xem cả tuần này" }).click();
  await expect(page.locator(".cache-status", { hasText: "Bản đã mở trước đó trên máy này, chưa cập nhật." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await shot(page, testInfo, "week-offline-stored-390");
});

test("keyboard: the entry and the way back are reachable and visibly focused", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch emulation has no Tab focus; the desktop project covers the keyboard");
  await page.goto("/note/today");
  const entry = page.getByRole("link", { name: "Xem cả tuần này" });
  await expect(entry).toBeVisible();
  await entry.focus();
  await expect(entry).toBeFocused();
  const outline = await entry.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  const seen: string[] = [];
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim() ?? ""));
  }
  expect(seen).toContain("Quay lại");
  expect(seen).toContain("Về Note hôm nay");
});

test("the week ends while reading: the open week stays with a gentle notice, the new week loads only on request (AC-W07)", async ({ page }, testInfo) => {
  const NEXT_HEADLINE = "Tuần mới bắt đầu nhẹ nhàng.";
  const next = weekNote({
    week_start: "2026-12-14", week_end: "2026-12-20",
    content: { headline: NEXT_HEADLINE, summary: "Việc đầu tuần cứ làm từ từ.", claims: [{ factor_ref: "g1", text: "Đầu tuần giữ nhịp quen." }] },
  });
  let reads = 0;
  weekReply = () => ({ status: 200, json: reads++ === 0 ? weekNote() : next });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  const notice = page.locator(".cache-status", { hasText: "Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước." });
  await expect(notice).toHaveCount(0);

  // Monday 00:05 in Vietnam. Nothing moves by itself; the reader coming back to the page is what notices.
  await page.clock.setSystemTime(new Date("2026-12-13T17:05:00Z"));
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
  await expect(notice).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await expect(page.getByText(NEXT_HEADLINE)).toHaveCount(0);
  await expect(page.getByText("Tuần 07/12 – 13/12")).toBeVisible();
  await expectFits(page, "rolled over");
  await shot(page, testInfo, "week-rollover-390");

  await page.getByRole("button", { name: "Xem tuần mới" }).click();
  await expect(page.getByRole("heading", { level: 1, name: NEXT_HEADLINE })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  await expect(page.getByText("Tuần 14/12 – 20/12")).toBeVisible();
  await expectNoAxeViolations(page, "new week");
});

// #1167 (fix-forward of #1165, which fixed #1163): the week of the server and the clock of the device may disagree.
// A device clock a week ahead is not "the week ended"; only the device moving into another week while the page is open is.
const SKEWED_NOW = new Date("2026-12-17T05:00:00Z"); // Thu 17.12 in Vietnam: device week 14.12, server week 07.12
const SKEWED_NEXT_WEEK = new Date("2026-12-20T17:05:00Z"); // Mon 21.12 00:05 in Vietnam: the device enters its next week
const ROLLOVER_NOTICE = "Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước.";

test("device clock a week ahead of the server week: the note opens plainly, no new-week notice (#1167, AC-W07)", async ({ page }, testInfo) => {
  await page.clock.setSystemTime(SKEWED_NOW);
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/week");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expect(page.getByText("Tuần 07/12 – 13/12")).toBeVisible();
    await expect(page.getByText(ROLLOVER_NOTICE)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xem tuần mới" })).toHaveCount(0);
    await expectFits(page, `skewed clock ${width}`);
    await shot(page, testInfo, `week-skewed-clock-open-${width}`, SKEW_DIR);
  }
});

test("device clock skewed, then the device's own week really changes while open: notice shows, the action completes (#1167, AC-W07)", async ({ page }, testInfo) => {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.clock.setSystemTime(SKEWED_NOW);
    await page.goto("/week");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expect(page.getByText(ROLLOVER_NOTICE)).toHaveCount(0);

    await page.clock.setSystemTime(SKEWED_NEXT_WEEK);
    await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
    const notice = page.locator(".cache-status", { hasText: ROLLOVER_NOTICE });
    await expect(notice).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expectFits(page, `skewed rollover ${width}`);
    await shot(page, testInfo, `week-skewed-rollover-notice-${width}`, SKEW_DIR);

    await page.getByRole("button", { name: "Xem tuần mới" }).click();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xem tuần mới" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expectFits(page, `skewed rollover done ${width}`);
    await expectNoAxeViolations(page, `skewed rollover done ${width}`);
    await shot(page, testInfo, `week-skewed-rollover-done-${width}`, SKEW_DIR);
  }
});

// Review of PR #1153 (three blocking findings): each starts from a note already read in this tab (populated cache).
const refusal = (status: number, code: string) => ({ status, json: { type: "about:blank", title: "x", status, code } });

test("a refusal after a good read hides the old note, even when the week just ended (review P1 privacy)", async ({ page }) => {
  let reads = 0;
  weekReply = () => (reads++ === 0 ? { status: 200, json: weekNote() } : refusal(409, "BIRTH_PROFILE_CHANGED"));
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  // Monday 00:05 in Vietnam: the open week would normally stay on screen, but the server now refuses.
  await page.clock.setSystemTime(new Date("2026-12-13T17:05:00Z"));
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
  await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
  await expect(page.getByText(HEADLINE)).toHaveCount(0);
  await expect(page.getByText("Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước.")).toHaveCount(0);
});

test("a refusal then a failed retry (200, 409, no network) never brings the old note back (review round 3 P1 privacy)", async ({ page }) => {
  const replies: Reply[] = [{ status: 200, json: weekNote() }, refusal(409, "BIRTH_PROFILE_CHANGED"), { status: 0, abort: true }];
  weekReply = () => replies.shift() ?? { status: 200, json: weekNote() };
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.clock.fastForward(61_000);
  await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")); });
  await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("alert")).toContainText("Chưa có mạng");
  await expect(page.getByText(HEADLINE)).toHaveCount(0);
  await expect(page.getByText("Bản đã mở trước đó trên máy này, chưa cập nhật.")).toHaveCount(0);
});

test("the week ends and the reload answers for a changed snapshot: the new note replaces the open one (review round 3 P1, AC-W08)", async ({ page }) => {
  const NEXT_HEADLINE = "Tuần mới bắt đầu nhẹ nhàng.";
  let reads = 0;
  weekReply = () => (reads++ === 0
    ? { status: 200, json: weekNote() }
    : { status: 200, json: weekNote({ week_start: "2026-12-14", week_end: "2026-12-20", precision: "exact", chart_snapshot_id: "00000000-0000-4000-8000-000000000002", content: { headline: NEXT_HEADLINE, summary: "Việc đầu tuần cứ làm từ từ.", claims: [] } }) });
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.clock.setSystemTime(new Date("2026-12-13T17:05:00Z"));
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
  await expect(page.getByRole("heading", { level: 1, name: NEXT_HEADLINE })).toBeVisible();
  await expect(page.getByText(HEADLINE)).toHaveCount(0);
  await expect(page.getByText("Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước.")).toHaveCount(0);
});

test("a refusal after a good read hides the old note while the browser reports offline (review P1 privacy)", async ({ page }) => {
  let reads = 0;
  weekReply = () => (reads++ === 0 ? { status: 200, json: weekNote() } : refusal(409, "BIRTH_PROFILE_CHANGED"));
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  // The flag says offline (some browsers keep it stale) while the network came back: a reconnect event asks again,
  // the request really goes out, and the server's answer is a refusal.
  await page.evaluate(() => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }));
  await page.clock.fastForward(61_000);
  await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")); });
  await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
  await expect(page.getByText(HEADLINE)).toHaveCount(0);
  await expect(page.getByText("Bản đã mở trước đó trên máy này, chưa cập nhật.")).toHaveCount(0);
});

test("a device clock one week ahead: the server's week shows and the requests stay bounded (review P1 loop)", async ({ page }) => {
  await page.clock.setSystemTime(new Date("2026-12-17T05:00:00Z"));
  await page.goto("/note/today");
  await page.getByRole("link", { name: "Xem cả tuần này" }).click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.waitForTimeout(1_500);
  const settled = weekCalls.length;
  expect(settled, "entry and screen ask a bounded number of times").toBeLessThanOrEqual(2);
  await page.waitForTimeout(1_500);
  expect(weekCalls.length, "no further requests while nothing changes").toBe(settled);

  // Then a rate limit while that answer is in memory: asked once more at most, and the screen settles.
  weekReply = () => refusal(429, "RATE_LIMITED");
  await page.clock.fastForward(61_000);
  await page.getByRole("link", { name: "Về Note hôm nay" }).click();
  await page.waitForTimeout(1_500);
  const afterLimit = weekCalls.length;
  expect(afterLimit - settled, "one request after the rate limit starts").toBeLessThanOrEqual(1);
  await page.waitForTimeout(1_500);
  expect(weekCalls.length, "a rate limit does not loop").toBe(afterLimit);
});

test("switched off after a good read: the entry disappears on the daily note, no link that sends home (review P1 entry)", async ({ page }) => {
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  weekReply = () => refusal(404, "WEEK_NOTE_NOT_AVAILABLE");
  await page.clock.fastForward(61_000); // past the freshness window, so the daily note asks again
  await page.getByRole("link", { name: "Về Note hôm nay" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay làm vừa sức." })).toBeVisible();
  await expect.poll(() => weekCalls.length).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("link", { name: "Xem cả tuần này" })).toHaveCount(0);
});

// Remaining AC evidence for #1115 (31.12).
test("200% text at 390px, reading and error states: no sideways scroll, no clipping, 44px targets (AC30)", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expectFits(page, "200% text read 390");
  await shot(page, testInfo, "week-read-390-text200");

  weekReply = () => ({ status: 503, json: { code: "WEEK_NOTE_UNAVAILABLE" } });
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/week");
    await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expectFits(page, `200% text error ${width}`);
  }
  await shot(page, testInfo, "week-error-390-text200");
});

test("keyboard at 360 and 390px: focus goes top to bottom through every control, each one visibly (AC30)", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch emulation has no Tab focus; the desktop project covers the keyboard");
  const focusOrder = async () => {
    const seen: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el?.closest("main.week-note-page")) return null;
        return { name: el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "", outline: getComputedStyle(el).outlineStyle };
      });
      if (!focused) continue;
      if (seen.includes(focused.name)) break;
      expect(focused.outline, `${focused.name}: visible focus`).not.toBe("none");
      seen.push(focused.name);
    }
    return seen;
  };
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    weekReply = () => ({ status: 200, json: weekNote() });
    await page.goto("/week");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    expect(await focusOrder(), `read ${width}`).toEqual(["Quay lại", "Về Note hôm nay"]);
    weekReply = () => ({ status: 503, json: { code: "WEEK_NOTE_UNAVAILABLE" } });
    await page.goto("/week");
    await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
    expect(await focusOrder(), `error ${width}`).toEqual(["Quay lại", "Thử lại", "Về Note hôm nay"]);
  }
});

test("a first load that hangs: retry after 4 seconds really asks again and reads (AC-W10, AC-W15)", async ({ page }) => {
  let reads = 0;
  // The first answer is held far longer than the test; only a new request can be answered.
  weekReply = () => (reads++ === 0 ? { status: 200, json: weekNote(), delayMs: 12_000 } : { status: 200, json: weekNote() });
  await page.goto("/week");
  await expect.poll(() => weekCalls.length).toBe(1);
  await page.clock.fastForward(4_500);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible({ timeout: 5_000 });
  expect(weekCalls.length).toBe(2);
});

test("opening the week note adds no tracking: no outside request, no new storage key, cookie or URL parameter (AC3, AC-W21)", async ({ page, context, baseURL }) => {
  const keys = () => page.evaluate(async () => ({
    local: Object.keys(localStorage).sort(), session: Object.keys(sessionStorage).sort(),
    databases: (await indexedDB.databases()).map((db) => db.name).sort(), caches: (await caches.keys()).sort(),
  }));
  await page.goto("/note/today");
  const entry = page.getByRole("link", { name: "Xem cả tuần này" });
  await expect(entry).toBeVisible();
  const before = { ...(await keys()), cookies: (await context.cookies()).map((c) => c.name).sort() };
  const sent: { method: string; url: URL; body: string | null }[] = [];
  context.on("request", (request) => sent.push({ method: request.method(), url: new URL(request.url()), body: request.postData() }));
  await entry.click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await page.clock.fastForward(10_000); // anything batched or delayed would leave now
  await page.waitForTimeout(500);
  const origin = new URL(baseURL!).origin;
  expect(sent.filter((r) => r.url.origin !== origin).map((r) => r.url.href), "no request leaves the app").toEqual([]);
  const api = sent.filter((r) => r.url.pathname.startsWith("/v1/"));
  const allowed = ["GET /v1/session", "POST /v1/session/renew", "GET /v1/week-note"];
  expect(api.map((r) => `${r.method} ${r.url.pathname}`).filter((key) => !allowed.includes(key)), "no other API call on open").toEqual([]);
  expect(sent.filter((r) => r.url.search !== "" && r.url.pathname.startsWith("/v1/")).map((r) => r.url.href)).toEqual([]);
  expect({ ...(await keys()), cookies: (await context.cookies()).map((c) => c.name).sort() }).toEqual(before);
  const here = new URL(page.url());
  expect([here.pathname, here.search, here.hash]).toEqual(["/week", "", ""]);
});

test("no connection at all between the daily note and the week: the app-wide private screen with retry, never a week copy (AC1, AC-W14)", async ({ page }) => {
  await page.goto("/note/today");
  const entry = page.getByRole("link", { name: "Xem cả tuần này" });
  await expect(entry).toBeVisible(); // this week's answer is in memory now
  await page.route("**/v1/**", (route) => route.abort("internetdisconnected"));
  await entry.click();
  await expect(page.getByText("Lá chưa bắt được sóng. Nội dung riêng tư đang được ẩn cho an toàn.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
  await expect(page.getByText(HEADLINE)).toHaveCount(0);
  await page.unroute("**/v1/**");
});

// #1115 AC2 (02.01.2027): every state of the screen, not only the happy path (US-03 AC30, US-26 AC-W24).
const AC2_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../docs/reviews/2027-01-02-1115-ac2-a11y");
mkdirSync(AC2_DIR, { recursive: true });
const STORED_NOTICE = "Bản đã mở trước đó trên máy này, chưa cập nhật.";
const LOADING = "Lá đang mở bản tuần…";
const NEXT_WEEK_NOW = new Date("2026-12-13T17:05:00Z");

const openWeek = async (page: Page) => {
  await page.goto("/week");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
};
/** The open copy stays, and the next request gets no answer. */
async function loseNetwork(page: Page) {
  weekReply = () => ({ status: 200, abort: true });
  await page.clock.fastForward(61_000);
  await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")); });
  await expect(page.locator("main.week-note-page .cache-status", { hasText: STORED_NOTICE })).toBeVisible();
}
async function endWeek(page: Page) {
  await page.clock.setSystemTime(NEXT_WEEK_NOW);
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
  await expect(page.locator("main.week-note-page .cache-status", { hasText: ROLLOVER_NOTICE })).toBeVisible();
}

const STATES: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: "loading", open: async (page) => { weekReply = () => ({ status: 200, json: weekNote(), delayMs: 5_000 }); await page.goto("/week"); await expect(page.locator(".la-loading__line")).toHaveText(LOADING); } },
  { name: "ready", open: openWeek },
  { name: "rollover", open: async (page) => { await openWeek(page); await endWeek(page); } },
  { name: "stored", open: async (page) => { await openWeek(page); await loseNetwork(page); } },
  { name: "insufficient", open: async (page) => { weekReply = () => ({ status: 200, json: weekNote({ state: "insufficient", content: null }) }); await page.goto("/week"); await expect(page.getByRole("heading", { level: 1, name: "Tuần này chưa đủ để nói." })).toBeVisible(); } },
  { name: "error", open: async (page) => { weekReply = () => ({ status: 503, json: { code: "WEEK_NOTE_UNAVAILABLE" } }); await page.goto("/week"); await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần."); } },
  { name: "offline", open: async (page) => { weekReply = () => ({ status: 200, abort: true }); await page.goto("/week"); await expect(page.getByRole("alert")).toContainText("Chưa có mạng."); } },
];

for (const state of STATES) {
  test(`AC2 ${state.name}: 360 and 390px, normal and 200% text, 44px targets, no clipping, axe`, async ({ page }, testInfo) => {
    for (const width of [360, 390]) {
      for (const scale of [100, 200]) {
        await page.setViewportSize({ width, height: 800 });
        await page.clock.setSystemTime(new Date("2026-12-10T05:00:00Z"));
        weekReply = () => ({ status: 200, json: weekNote() });
        await state.open(page);
        if (scale === 200) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
        const label = `${state.name} ${width}px ${scale}%`;
        await expectFits(page, label);
        await expectNoAxeViolations(page, label);
        await shot(page, testInfo, `${state.name}-${width}${scale === 200 ? "-text200" : ""}`, AC2_DIR);
      }
    }
  });
}

test("AC2 entry on the daily note at 360 and 390px with 200% text: a 44px target, its label whole", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/note/today");
    const entry = page.getByRole("link", { name: "Xem cả tuần này" });
    await expect(entry).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const box = await entry.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height, left: r.left, right: r.right, clipped: el.scrollWidth > el.clientWidth + 1, vw: window.innerWidth };
    });
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(box.vw);
    expect(box.clipped).toBe(false);
  }
});

test("AC2 screen reader: loading is announced by one status region, not two", async ({ page }) => {
  weekReply = () => ({ status: 200, json: weekNote(), delayMs: 3_000 });
  await page.goto("/week");
  await expect(page.locator(".la-loading__line")).toHaveText(LOADING);
  await expect(page.getByRole("status").filter({ hasText: LOADING })).toHaveCount(1);
});

test("AC2 screen reader: the new-week notice and the saved-copy label reach the status region (AC-W07, AC-W13, AC-W24)", async ({ page }) => {
  const live = page.locator("main.week-note-page > [aria-live='polite'][role='status']");
  await openWeek(page);
  await expect(live).toHaveText(HEADLINE);
  await endWeek(page);
  await expect(live).toContainText(ROLLOVER_NOTICE);

  await page.clock.setSystemTime(new Date("2026-12-10T05:00:00Z"));
  await openWeek(page);
  await loseNetwork(page);
  await expect(live).toContainText(STORED_NOTICE);
});

/** Where focus is after an action, and whether the reader can see it. */
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  return { inScreen: Boolean(el?.closest("main.week-note-page")), tag: el?.tagName ?? "", text: el?.textContent?.trim() ?? "", outline: el ? getComputedStyle(el).outlineStyle : "none" };
});

test("AC2 keyboard: pressing retry keeps focus on the screen, whether the retry fails again or reads", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    weekReply = () => ({ status: 503, json: { code: "WEEK_NOTE_UNAVAILABLE" } });
    await page.goto("/week");
    const retry = page.getByRole("button", { name: "Thử lại" });
    await retry.focus();
    const calls = weekCalls.length;
    await page.keyboard.press("Enter");
    await expect.poll(() => weekCalls.length).toBeGreaterThan(calls);
    await expect(page.getByRole("alert")).toContainText("Chưa mở được bản tuần.");
    await expect.poll(async () => (await focused(page)).inScreen, { message: "focus stays after a failed retry" }).toBe(true);

    weekReply = () => ({ status: 200, json: weekNote(), delayMs: 500 });
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expect.poll(() => focused(page)).toMatchObject({ inScreen: true, tag: "H1", text: HEADLINE });
    expect((await focused(page)).outline, "visible focus").not.toBe("none");
  }
});

test("AC2 keyboard: pressing 'Xem tuần mới' moves focus to the new week's heading", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openWeek(page);
  weekReply = () => ({ status: 200, json: weekNote({ week_start: "2026-12-14", week_end: "2026-12-20" }) });
  await endWeek(page);
  await page.getByRole("button", { name: "Xem tuần mới" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Tuần 14/12 – 20/12")).toBeVisible();
  await expect.poll(() => focused(page)).toMatchObject({ inScreen: true, tag: "H1", text: HEADLINE });
});

test("AC2 keyboard: tab order in every state, each control visibly focused, Enter goes back", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch emulation has no Tab focus; the desktop project covers the keyboard");
  const back = ["Quay lại", "Về Note hôm nay"];
  const retry = ["Quay lại", "Thử lại", "Về Note hôm nay"];
  const expected: Record<string, string[]> = {
    loading: back, ready: back, stored: back, insufficient: back,
    rollover: ["Quay lại", "Xem tuần mới", "Về Note hôm nay"], error: retry, offline: retry,
  };
  await page.setViewportSize({ width: 360, height: 800 });
  for (const state of STATES) {
    await page.clock.setSystemTime(new Date("2026-12-10T05:00:00Z"));
    weekReply = () => ({ status: 200, json: weekNote() });
    await state.open(page);
    const seen: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el?.closest("main.week-note-page")) return null;
        return { name: el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "", outline: getComputedStyle(el).outlineStyle };
      });
      if (!at) continue;
      if (seen.includes(at.name)) break;
      expect(at.outline, `${state.name} ${at.name}: visible focus`).not.toBe("none");
      seen.push(at.name);
    }
    expect(seen, state.name).toEqual(expected[state.name]);
  }
  weekReply = () => ({ status: 200, json: weekNote() });
  await openWeek(page);
  for (const name of ["Về Note hôm nay", "Quay lại"]) {
    await page.getByRole("link", { name }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/note\/today$/);
    await page.getByRole("link", { name: "Xem cả tuần này" }).click();
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  }
});
