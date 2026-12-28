import { expect, test } from "@playwright/test";

// #458: with text at 200% on a 320/360px phone the bottom bar labels ran over each other. Checks the
// real bar (AC30): labels really double at 200% (no size cap), never overlap or clip, words are not
// split, each target stays at least 44px, and at 100% each label keeps one line.
// Text size is set on the root element, as in the other 200% checks. Synthetic data only.
let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  await page.route("**/v1/**", async (route) => {
    const path = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    unmocked.push(path);
    await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path } });
  });
  const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
  await page.route("**/v1/session", async (route) => route.fulfill({ status: 200, json: active }));
  await page.route("**/v1/session/renew", async (route) => route.fulfill({ status: 200, json: active }));
  await page.route("**/v1/month/status", async (route) => route.fulfill({ status: 200, json: { available: false, month: "2026-09", presets: [] } }));
  await page.route("**/v1/birth-profile/supplement", async (route) => route.fulfill({ status: 200, json: {
    profile_id: "profile-test", profile_level: 2, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null,
  } }));
  await page.route("**/v1/insights/overview**", async (route) => route.fulfill({ status: 422, json: {
    type: "about:blank", title: "Unprocessable", status: 422, code: "READING_CONTENT_REJECTED", detail: "Insight reading is temporarily unavailable",
  } }));
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
});

test("bottom bar labels scale to 200% without overlap or clipping (#458)", async ({ page }) => {
  await page.goto("/insights");
  await expect(page.getByRole("navigation", { name: "Điều hướng chính" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390]) {
    for (const percent of [100, 200]) {
      await page.setViewportSize({ width, height: 800 });
      const bar = await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${size}%`;
        const nav = document.querySelector(".app-nav")!.getBoundingClientRect();
        const items = Array.from(document.querySelectorAll(".app-nav__item"), (item) => {
          const label = item.querySelector(":scope > span")!;
          const range = document.createRange();
          range.selectNodeContents(label);
          const target = item.getBoundingClientRect();
          const text = range.getBoundingClientRect();
          return {
            name: label.textContent ?? "",
            fontSize: parseFloat(getComputedStyle(label).fontSize),
            target: { width: target.width, height: target.height, left: target.left, right: target.right, top: target.top, bottom: target.bottom },
            text: { left: text.left, right: text.right, top: text.top, bottom: text.bottom },
            lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size,
          };
        });
        return { left: nav.left, right: nav.right, top: nav.top, bottom: nav.bottom, items };
      }, percent);
      const at = `${width}px, text ${percent}%`;
      expect(bar.items, at).toHaveLength(4);
      expect(bar.left, `bar inside the screen at ${at}`).toBeGreaterThanOrEqual(0);
      expect(bar.right, `bar inside the screen at ${at}`).toBeLessThanOrEqual(width + 0.5);
      expect(bar.bottom, `bar inside the screen at ${at}`).toBeLessThanOrEqual(800.5);
      bar.items.forEach(({ name, fontSize, target, text, lines }, i) => {
        // 0.75rem: 12px at 100%, 24px at 200%. A capped size fails here.
        expect(fontSize, `${name} text size at ${at}`).toBeCloseTo((12 * percent) / 100, 1);
        expect(target.width, `${name} target width at ${at}`).toBeGreaterThanOrEqual(44);
        expect(target.height, `${name} target height at ${at}`).toBeGreaterThanOrEqual(44);
        // Inside the bar, and inside its own target give or take the 4px the narrow-screen rule lends it.
        for (const [edge, box, slack] of [["bar", bar, 0.5], ["target", target, 4.5]] as const) {
          expect(text.left, `${name} inside the ${edge} at ${at}`).toBeGreaterThanOrEqual(box.left - slack);
          expect(text.right, `${name} inside the ${edge} at ${at}`).toBeLessThanOrEqual(box.right + slack);
          expect(text.top, `${name} inside the ${edge} at ${at}`).toBeGreaterThanOrEqual(box.top - 0.5);
          expect(text.bottom, `${name} inside the ${edge} at ${at}`).toBeLessThanOrEqual(box.bottom + 0.5);
        }
        if (i > 0) expect(text.left, `${name} clear of its neighbour at ${at}`).toBeGreaterThanOrEqual(bar.items[i - 1].text.right);
        expect(lines, `${name} wraps between words only at ${at}`).toBeLessThanOrEqual(percent === 100 ? 1 : name.split(" ").length);
      });
    }
  }
});
