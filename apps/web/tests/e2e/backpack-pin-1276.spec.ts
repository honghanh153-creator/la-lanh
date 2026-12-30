import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { buildBackpackOn, expectBackpackFits, ON_ORIGIN, serveBackpack, WEB_ROOT, type BuildOptions } from "./backpackBuild";

// #1276 / US-29 part 2, AC3: "Ghim chuyện đang lo" has its own switch, off. With it off (or on but
// with no storage chosen) there is no pin button. The last group plugs a test-only store to show the
// control that would appear: it asks first and hands the store item codes only.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-ghim");
// The flow's answer picture is written here: only this build has both the receipt and the pins.
const FLOW_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-luong");

const PIN = "Ghim món này tới khi mình bỏ";
const CONSENT = "Món ghim nằm trên máy này tới khi bạn bỏ. Người cầm máy này có thể thấy nếu mở ba lô.";
const TRUTH_PINNED = "Món bạn ghim thì còn cho tới khi bạn bỏ.";

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).first().click();
const stored = (page: Page) => page.evaluate(() => (window as unknown as { e2ePins?: string[] }).e2ePins ?? null);

async function toReply(page: Page) {
  await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
  for (const name of ["Đồ án, bài tập lớn", "Cuối tháng cạn", "Tiếp", "Nặng quá", "Một bước đầu"]) await press(page, name);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lá đáp");
}

async function shot(page: Page, testInfo: TestInfo, width: number, step: string, dir = OUT_DIR) {
  await expectBackpackFits(page, `${step} at ${width}px`);
  const path = resolve(dir, `${width}`, `${step}.png`);
  mkdirSync(resolve(dir, `${width}`), { recursive: true });
  // One project only writes the committed picture, so neither replaces the other's (#969).
  if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path, fullPage: true, animations: "disabled", scale: "css" });
}

function withBuild(name: string, options: BuildOptions, body: () => void) {
  test.describe(name, () => {
    let dist = "";
    let unmocked: string[] = [];

    // Playwright passes fixtures first; this hook uses none.
    // eslint-disable-next-line no-empty-pattern
    test.beforeAll(async ({}, testInfo) => {
      testInfo.setTimeout(240_000);
      const key = `pin-${options.pins ? "on" : "off"}-${options.testStore ? "store" : "bare"}`;
      dist = await buildBackpackOn(`${key}-${testInfo.project.name}-w${testInfo.workerIndex}`, options);
    });
    test.beforeEach(async ({ page }) => {
      unmocked = [];
      await serveBackpack(page, dist, unmocked);
    });
    test.afterEach(() => {
      expect(unmocked, "API calls without a mock").toEqual([]);
    });
    body();
  });
}

withBuild("pin switch off, as shipped (AC-P01)", {}, () => {
  for (const width of [360, 390]) {
    test(`the answer has no pin button at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await toReply(page);
      await expect(page.getByRole("button", { name: PIN })).toHaveCount(0);
      await expect(page.getByText(TRUTH_PINNED)).toHaveCount(0);
      await shot(page, testInfo, width, "1-cong-tac-tat");
    });
  }
});

withBuild("pin switch on, no storage chosen (AC-P01, AC-P09)", { pins: true }, () => {
  test("flipping the switch alone shows no pin button", async ({ page }) => {
    await toReply(page);
    await expect(page.getByRole("button", { name: PIN })).toHaveCount(0);
    await expect(page.getByText(TRUTH_PINNED)).toHaveCount(0);
  });
});

withBuild("pin switch on, with a test-only store", { pins: true, testStore: true }, () => {
  for (const width of [360, 390]) {
    test(`the pin button shows, asks first, pins and unpins at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await toReply(page);
      await expect(page.getByRole("button", { name: PIN })).toHaveCount(2);
      await shot(page, testInfo, width, "2-co-nut-ghim");
      await expect(page.getByRole("button", { name: "Tạo ảnh hóa đơn", exact: true })).toBeVisible();
      await shot(page, testInfo, width, "4-dap", FLOW_DIR);

      await press(page, PIN);
      await expect(page.getByText(CONSENT)).toBeVisible();
      expect(await stored(page), "nothing handed to the store before yes").toBeNull();
      await shot(page, testInfo, width, "3-cau-dong-y");
      await press(page, "Thôi");
      await expect(page.getByText(CONSENT)).toHaveCount(0);
      expect(await stored(page)).toBeNull();

      await press(page, PIN);
      await press(page, "Ghim");
      await expect(page.getByRole("button", { name: "Bỏ ghim", exact: true })).toHaveCount(1);
      await expect(page.getByText(TRUTH_PINNED)).toBeVisible();
      expect(await stored(page), "the item code only").toEqual(["coursework"]);
      await shot(page, testInfo, width, "4-da-ghim");

      await press(page, "Bỏ ghim");
      await expect(page.getByRole("button", { name: PIN })).toHaveCount(2);
      expect(await stored(page)).toEqual([]);
    });
  }
});
