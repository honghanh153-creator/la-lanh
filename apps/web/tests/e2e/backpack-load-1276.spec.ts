import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, expectBackpackFits, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29 AC-B35: when the code of the flow does not load, one short sentence and [Thử lại], the
// support line stays and the reader can still go and rest. Synthetic data only.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-do-rong");
const FLOW_CODE = /\/assets\/BackpackPage-[^/]*\.js$/;
const FAILED = "Chưa mở được ba lô. Bạn thử lại nhé.";

// A service worker would answer for the network this spec breaks.
test.use({ serviceWorkers: "block" });

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test.describe("the flow code does not load, switch on in a throwaway build", () => {
  let dist = "";
  let unmocked: string[] = [];

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = await buildBackpackOn(`load-${testInfo.project.name}-w${testInfo.workerIndex}`);
  });
  test.beforeEach(async ({ page }) => {
    unmocked = [];
    await serveBackpack(page, dist, unmocked);
  });

  test("a short sentence, Thử lại, the support line and the way to rest (AC-B35, B21)", async ({ page }, testInfo) => {
    await page.route(FLOW_CODE, (route) => route.abort());
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await expect(page.getByRole("alert")).toHaveText(FAILED);
    await expect(page.getByRole("button", { name: "xem thông tin hỗ trợ" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
    await expectBackpackFits(page, "load failed, 320px");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expectBackpackFits(page, "load failed, 320px, text 200%");
    const path = resolve(OUT_DIR, "320", "0-loi-tai-200.png");
    mkdirSync(resolve(OUT_DIR, "320"), { recursive: true });
    if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path, fullPage: true, animations: "disabled", scale: "css" });
    expect(unmocked, "API calls without a mock").toEqual([]);
    await page.getByRole("link", { name: "Ngồi cùng Lá" }).click();
    await expect(page).toHaveURL(`${ON_ORIGIN}/nghi`);
    await expect(page.getByRole("heading", { level: 1, name: "Nghỉ một chút" })).toBeVisible();
  });

  // Codex on #1550: the way to rest has to work with no session, not only with one (AC-B35).
  for (const mode of ["missing", "offline"] as const) {
    test(`the way to rest shows the rest page when the session is ${mode} (AC-B35)`, async ({ page }) => {
      const sessionCalls: string[] = [];
      await serveBackpack(page, dist, unmocked, mode, sessionCalls);
      await page.route(FLOW_CODE, (route) => route.abort());
      await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
      await expect(page.getByRole("alert")).toHaveText(FAILED);
      await page.getByRole("link", { name: "Ngồi cùng Lá" }).click();
      await expect(page).toHaveURL(`${ON_ORIGIN}/nghi`);
      await expect(page.getByRole("heading", { level: 1, name: "Nghỉ một chút" })).toBeVisible();
      await expect(page.getByText("Hít vào chậm. Thở ra chậm.")).toBeVisible();
      await expect(page).not.toHaveURL(/\/(welcome|home)/);
      expect(sessionCalls, "the rest page asked for no session").toEqual([]);
      expect(unmocked, "API calls without a mock").toEqual([]);
    });
  }

  test("Thử lại opens the flow once the network is back (AC-B35)", async ({ page }) => {
    await page.route(FLOW_CODE, (route) => route.abort(), { times: 1 });
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await press(page, "Thử lại");
    await expect(page.getByRole("button", { name: "Thêm món" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(unmocked, "API calls without a mock").toEqual([]);
  });

  test("offline, a flow already on the device runs to the answer (AC-B35)", async ({ page, context }) => {
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await expect(page.getByRole("button", { name: "Thêm món" })).toBeVisible();
    await context.setOffline(true);
    await press(page, "Thêm món");
    await press(page, "Thi");
    await press(page, "Tiếp");
    await press(page, "Nặng");
    await press(page, "Chỉ cần được nghe");
    await expect(page.getByRole("heading", { level: 1, name: "Lá đáp" })).toBeVisible();
    expect(unmocked, "API calls without a mock").toEqual([]);
  });
});
