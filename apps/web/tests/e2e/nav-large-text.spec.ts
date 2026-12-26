import { expect, test } from "@playwright/test";

// #458: with text at 200% on a 320/360px phone the bottom bar labels ran over each other. Checks the
// real bar: neighbours never overlap, no label leaves the bar, and at 100% each label keeps one line.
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

test("bottom bar labels never overlap at 100% and 200% text (#458)", async ({ page }) => {
  await page.goto("/insights");
  await expect(page.getByRole("navigation", { name: "Điều hướng chính" })).toBeVisible();
  for (const width of [320, 360, 390]) {
    for (const percent of [100, 200]) {
      await page.setViewportSize({ width, height: 800 });
      const bar = await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${size}%`;
        const nav = document.querySelector(".app-nav")!.getBoundingClientRect();
        const labels = Array.from(document.querySelectorAll(".app-nav__item > span")).map((label) => {
          const range = document.createRange();
          range.selectNodeContents(label);
          const box = range.getBoundingClientRect();
          return { text: label.textContent, left: box.left, right: box.right, lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size };
        });
        return { left: nav.left, right: nav.right, labels };
      }, percent);
      const at = `${width}px, text ${percent}%`;
      expect(bar.labels, at).toHaveLength(4);
      bar.labels.forEach((label, i) => {
        expect(label.left, `${label.text} inside the bar at ${at}`).toBeGreaterThanOrEqual(bar.left - 0.5);
        expect(label.right, `${label.text} inside the bar at ${at}`).toBeLessThanOrEqual(bar.right + 0.5);
        if (i > 0) expect(label.left, `${label.text} clear of its neighbour at ${at}`).toBeGreaterThanOrEqual(bar.labels[i - 1].right);
        if (percent === 100) expect(label.lines, `${label.text} on one line at ${at}`).toBe(1);
      });
    }
  }
});
