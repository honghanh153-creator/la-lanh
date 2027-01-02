import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, expectBackpackFits, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29 AC-B10 (#1588): the reply now carries one line that answers the item whose small thing is
// shown. The page shows that line, [Đổi việc khác] moves it to the next picked item, and the longer reply still
// fits at 390px (and 320px, text 200%). Synthetic picks only. Screenshots: docs/reviews/2026-12-29-1276-ba-lo-chu-loi-dap/390/.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-29-1276-ba-lo-chu-loi-dap");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test.describe("the answer line, switch on in a throwaway build", () => {
  let dist = "";
  let unmocked: string[] = [];

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = await buildBackpackOn(`ack-${testInfo.project.name}-w${testInfo.workerIndex}`);
  });
  test.beforeEach(async ({ page }) => {
    unmocked = [];
    await serveBackpack(page, dist, unmocked);
  });
  test.afterEach(() => {
    expect(unmocked, "API calls without a mock").toEqual([]);
  });

  test("shows the line of the first item, then the second after [Đổi việc khác], and fits (AC-B10)", async ({ page }, testInfo) => {
    const shots = resolve(OUT_DIR, "390");
    mkdirSync(shots, { recursive: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    for (const name of ["Đồ án, bài tập lớn", "Cuối tháng cạn"]) await press(page, name);
    await press(page, "Tiếp");
    await press(page, "Nặng");
    await press(page, "Một bước đầu");
    await expect(page.getByRole("heading", { level: 1, name: "Lá đáp" })).toBeVisible();

    const first = page.getByText("Đồ án là việc dài hơi, nặng cũng dễ hiểu.");
    await expect(first).toBeVisible();
    await expect(page.getByText("Chuyện tiền cuối tháng nhiều người thấy nặng, không riêng bạn.")).toHaveCount(0);
    await expectBackpackFits(page, "answer line, 390px");
    if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: resolve(shots, "dap-mon-dau.png"), fullPage: true, animations: "disabled", scale: "css" });

    await press(page, "Đổi việc khác");
    await expect(page.getByText("Chuyện tiền cuối tháng nhiều người thấy nặng, không riêng bạn.")).toBeVisible();
    await expect(first).toHaveCount(0);
    await expectBackpackFits(page, "answer line after change, 390px");
    if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: resolve(shots, "dap-mon-hai.png"), fullPage: true, animations: "disabled", scale: "css" });

    await page.setViewportSize({ width: 320, height: 568 });
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expectBackpackFits(page, "answer line, 320px, text 200%");
  });
});
