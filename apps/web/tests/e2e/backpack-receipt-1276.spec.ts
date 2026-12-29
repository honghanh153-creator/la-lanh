import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, expectBackpackFits, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29, AC-B31 and AC-B32: the "Hóa đơn hôm nay" picture is built and saved on the device.
// Closed until asked, general lines by default, one line per switch, nothing sent or stored.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-hoa-don");

const DEFAULT_ALT = "Ảnh hóa đơn hôm nay: HÓA ĐƠN HÔM NAY. Đã gánh: vài thứ. Ghi chú: được phép ăn tối tử tế";
const COURSEWORK_LINE = "Đồ án ..... nặng quá";
const MONEY_LINE = "Tiền cuối tháng ..... nặng quá";

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const picture = (page: Page) => page.locator("img.backpack__receipt-img");

async function toReply(page: Page) {
  await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
  for (const name of ["Đồ án, bài tập lớn", "Cuối tháng cạn", "Tiếp", "Nặng quá", "Một bước đầu"]) await press(page, name);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lá đáp");
}

async function kept(page: Page) {
  return page.evaluate(async () => JSON.stringify({
    url: location.href,
    title: document.title,
    history: [window.history.length, window.history.state as unknown],
    local: { ...localStorage },
    session: { ...sessionStorage },
    cookie: document.cookie,
    databases: (await indexedDB.databases()).map((db) => db.name),
    caches: "caches" in window ? await caches.keys() : [],
  }));
}

test.describe("with the switch on in a throwaway build", () => {
  let dist = "";
  let unmocked: string[] = [];

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = await buildBackpackOn(`receipt-${testInfo.project.name}-w${testInfo.workerIndex}`);
  });

  test.beforeEach(async ({ page }) => {
    unmocked = [];
    await serveBackpack(page, dist, unmocked);
  });
  test.afterEach(() => {
    expect(unmocked, "API calls without a mock").toEqual([]);
  });

  for (const width of [360, 390]) {
    test(`the picture starts general, takes a line only when asked and saves on the device at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await toReply(page);
      await page.waitForLoadState("networkidle");
      const before = await kept(page);
      const requests: string[] = [];
      page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));

      const shots = resolve(OUT_DIR, `${width}`);
      mkdirSync(shots, { recursive: true });
      const shot = async (step: string) => {
        await expectBackpackFits(page, `${step} at ${width}px`);
        if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: resolve(shots, `${step}.png`), fullPage: true, animations: "disabled", scale: "css" });
      };

      // Closed until the reader asks.
      await expect(picture(page)).toHaveCount(0);
      await shot("1-nut");
      await press(page, "Tạo ảnh hóa đơn");

      // Default: three general lines, every switch off, and the warning beside [Lưu ảnh].
      await expect(picture(page)).toHaveAttribute("alt", DEFAULT_ALT);
      await expect(page.getByRole("group", { name: "Hiện dòng này trong ảnh" }).locator("[aria-pressed='false']")).toHaveCount(3);
      await expect(page.getByText("Ảnh đã lưu thì Lá không lấy lại được.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Lưu ảnh", exact: true })).toBeEnabled();
      await shot("2-mac-dinh");

      await press(page, COURSEWORK_LINE);
      await expect(picture(page)).toHaveAttribute("alt", new RegExp("Đồ án \\.\\.\\.\\.\\. nặng quá"));
      await expect(picture(page), "the other line stays out").not.toHaveAttribute("alt", /Tiền cuối tháng/);
      await expect(picture(page)).not.toHaveAttribute("alt", /Đã làm/);
      await press(page, "Mình đã làm");
      await expect(picture(page)).toHaveAttribute("alt", /Đã làm: một việc nhỏ/);
      await shot("3-chon-dong");

      // Switching both off again gives the general picture back.
      await press(page, COURSEWORK_LINE);
      await press(page, "Mình đã làm");
      await expect(picture(page)).toHaveAttribute("alt", DEFAULT_ALT);
      await expect(page.getByRole("button", { name: MONEY_LINE, exact: true })).toHaveAttribute("aria-pressed", "false");

      const [download] = await Promise.all([page.waitForEvent("download"), press(page, "Lưu ảnh")]);
      expect(download.suggestedFilename(), "the file name carries no item or date").toBe("la-lanh-hoa-don.png");
      const saved = testInfo.outputPath("hoa-don.png");
      await download.saveAs(saved);
      const png = readFileSync(saved);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
      if (testInfo.project.name === "mobile-chromium" && width === 390) await download.saveAs(resolve(OUT_DIR, "anh-mac-dinh.png"));

      const sent = requests.filter((line) => !new RegExp(`^GET (${ON_ORIGIN}/assets/[^?]+$|data:|blob:)`).test(line));
      expect(sent, "requests while building and saving the picture").toEqual([]);
      expect(await kept(page)).toBe(before);
    });
  }

  test("the picture and its switches are gone with the rest of the pick", async ({ page }) => {
    await toReply(page);
    await press(page, "Tạo ảnh hóa đơn");
    await press(page, COURSEWORK_LINE);
    await page.evaluate(() => { window.dispatchEvent(new Event("la-lanh-quick-hide")); });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chọn điều đang nặng, tối đa 3");
    await expect(picture(page)).toHaveCount(0);
    for (const name of ["Đồ án, bài tập lớn", "Cuối tháng cạn", "Tiếp", "Nặng quá", "Một bước đầu"]) await press(page, name);
    await expect(picture(page), "closed again after a new pass").toHaveCount(0);
    await press(page, "Tạo ảnh hóa đơn");
    await expect(picture(page)).toHaveAttribute("alt", DEFAULT_ALT);
  });
});
