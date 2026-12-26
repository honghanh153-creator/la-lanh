import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29 AC-B34 and AC-B21: 320/360/390/430 px, text at 100% and 200%. Nothing is cut or runs
// off the screen, no sideways scroll, every button can be brought up and pressed, and the support line
// stays on screen. The text grows from the root size, as in the other 200% specs. Synthetic data only.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-do-rong");

const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

/** AC-B21: the support line is still on screen at the end of the page, and leaves room under it. */
async function expectSupportStays(page: Page, at: string) {
  const box = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const rect = document.querySelector(".backpack__support")!.getBoundingClientRect();
    window.scrollTo(0, 0);
    return { top: rect.top, height: rect.height, vh: window.innerHeight };
  });
  expect(box.top, `support line not scrolled away, ${at}`).toBeGreaterThanOrEqual(-0.5);
  expect(box.height, `support line leaves room for the step, ${at}`).toBeLessThanOrEqual(box.vh * 0.85);
}

async function expectReadable(page: Page, at: string, supportOpen: boolean) {
  const layout = await page.evaluate((open) => {
    const vw = window.innerWidth;
    const main = document.querySelector<HTMLElement>("main.backpack")!;
    const all = Array.from(main.querySelectorAll<HTMLElement>("*")).filter((el) => el.getBoundingClientRect().width > 0);
    const words = (el: Element) => el.textContent?.trim().slice(0, 40) ?? "";
    // A box that scrolls on its own holds more text than it shows, by design.
    const texts = all.filter((el) => el.matches("h1, p, button, a, strong, span") && getComputedStyle(el).overflowY !== "auto");
    const buttons = Array.from(main.querySelectorAll<HTMLElement>("button, a")).filter((el) => el.getBoundingClientRect().width > 0);
    // First, before anything scrolls: the title of the step (focus lands on it) is not under the line.
    const titleHidden = (() => {
      const title = main.querySelector<HTMLElement>(".backpack__title")!;
      const rect = title.getClientRects()[0];
      const support = main.querySelector(".backpack__support")!.getBoundingClientRect();
      return document.activeElement === title && rect.top < support.bottom - 0.5 && rect.bottom > 0;
    })();
    // Scroll each one up from below, then ask what is really on top of it there. With the support text
    // open the reader is reading it; the step is pressed with it closed.
    const covered = open ? [] : buttons.filter((el) => {
      el.scrollIntoView({ block: "end", behavior: "instant" });
      const rect = el.getClientRects()[0];
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return !(top && (el === top || el.contains(top)));
    }).map(words);
    window.scrollTo(0, 0);
    // A rounded border must not run through the words: every line of text lies inside the shape.
    const crossed = buttons.filter((el) => !el.matches(".backpack__support-link")).filter((el) => {
      const box = el.getBoundingClientRect();
      const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius), box.width / 2, box.height / 2);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const lines: DOMRect[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(node);
        lines.push(...Array.from(range.getClientRects()));
      }
      // 3px off each side of a line box: the room a font keeps around its letters.
      return lines.some((line) => [line.left + 3, line.right - 3].some((x) => [line.top + 3, line.bottom - 3].some((y) => {
        const dx = Math.max(box.left + radius - x, 0, x - (box.right - radius));
        const dy = Math.max(box.top + radius - y, 0, y - (box.bottom - radius));
        return Math.hypot(dx, dy) > radius;
      })));
    }).map(words);
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      beyond: all.filter((el) => el.getBoundingClientRect().left < -0.5 || el.getBoundingClientRect().right > vw + 0.5).map(words),
      clipped: texts.filter((el) => el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)).map(words),
      // The support link sits inside a sentence (AC-B21); every other target is 44px.
      small: buttons.filter((el) => !el.matches(".backpack__support-link") && el.getBoundingClientRect().height < 43.5).map(words),
      covered,
      crossed,
      titleHidden,
    };
  }, supportOpen);
  expect(layout.overflow, `no horizontal scroll, ${at}`).toBeLessThanOrEqual(0);
  expect(layout.beyond, `nothing past the edge, ${at}`).toEqual([]);
  expect(layout.clipped, `no clipped text, ${at}`).toEqual([]);
  expect(layout.small, `44px targets, ${at}`).toEqual([]);
  expect(layout.covered, `nothing lies over a button, ${at}`).toEqual([]);
  expect.soft(layout.crossed, `no border through the words, ${at}`).toEqual([]);
  expect(layout.titleHidden, `the focused step title is not under the support line, ${at}`).toBe(false);
  await expectSupportStays(page, at);
}

test.describe("widths and large text, switch on in a throwaway build", () => {
  let dist = "";
  let unmocked: string[] = [];

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    // Pins and the test store too, so that every control the screen can show is measured.
    dist = await buildBackpackOn(`width-${testInfo.project.name}-w${testInfo.workerIndex}`, { pins: true, testStore: true });
  });
  test.beforeEach(async ({ page }) => {
    unmocked = [];
    await serveBackpack(page, dist, unmocked);
  });
  test.afterEach(() => {
    expect(unmocked, "API calls without a mock").toEqual([]);
  });

  // The support line needs the shared shell to clip instead of hide. That must stay on this screen: the
  // backpack's stylesheet remains loaded after leaving, and other screens keep their own shell.
  test("the shell of the next screen is as it was, with the backpack styles still loaded", async ({ page }) => {
    const shell = () => page.locator(".app-shell").evaluate((el) => {
      const { overflowX, overflowY } = getComputedStyle(el);
      return `${overflowX} ${overflowY}`;
    });
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await expect(page.locator("main.backpack")).toBeVisible();
    expect(await shell()).toBe("clip clip");
    await press(page, "Để sau");
    await expect(page).toHaveURL(`${ON_ORIGIN}/home`);
    await expect(page.locator("main.backpack")).toHaveCount(0);
    const afterBackpack = await shell();
    await page.goto(`${ON_ORIGIN}/home`);
    await expect(page.locator(".app-shell")).toBeAttached();
    expect(afterBackpack).toBe(await shell());
    expect(afterBackpack).not.toBe("clip clip");
    unmocked = [];
  });

  for (const size of SIZES) {
    for (const textSize of [100, 200]) {
      test(`${size.width}px, text ${textSize}%: every step reads and presses (AC-B34, AC-B21)`, async ({ page }, testInfo) => {
        await page.setViewportSize(size);
        await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        if (textSize !== 100) await page.addStyleTag({ content: `html { font-size: ${textSize}% !important; }` });
        const shots = resolve(OUT_DIR, `${size.width}`);
        mkdirSync(shots, { recursive: true });
        const check = async (step: string, shot = false) => {
          await expectReadable(page, `${step} at ${size.width}px, ${textSize}%`, step === "1-ho-tro");
          const path = resolve(shots, `${step}-${textSize}.png`);
          if (shot && testInfo.project.name === "mobile-chromium") await page.screenshot({ path, fullPage: true, animations: "disabled", scale: "css" });
        };

        await press(page, "Thêm món");
        for (const name of ["Đồ án, bài tập lớn", "Cuối tháng cạn", "Việc làm thêm chen giờ học", "Thi"]) await press(page, name);
        await check("1-mon", true); // every item shown, three picked and the limit sentence
        await press(page, "xem thông tin hỗ trợ");
        await check("1-ho-tro", true);
        await press(page, "xem thông tin hỗ trợ");
        await press(page, "Tiếp");
        await check("2-muc");
        await press(page, "Nặng");
        await check("3-muon");
        await press(page, "Chỉ cần được nghe");
        await press(page, "Muốn nhờ ai đó nghe");
        await check("4-nghe");
        await press(page, "Không đúng chuyện của mình");
        await press(page, "Tiếp");
        await press(page, "Nặng");
        await press(page, "Một bước đầu");
        await press(page, "Tạo ảnh hóa đơn");
        await expect(page.locator(".backpack__receipt-img")).toBeVisible();
        await page.getByRole("button", { name: "Ghim món này tới khi mình bỏ" }).first().click();
        await check("5-dap", true); // offers, sentence, receipt preview, pin consent
        await press(page, "Ghim");
        await expect(page.getByRole("button", { name: "Bỏ ghim" }).first()).toBeVisible();
        await check("6-ghim");
      });
    }
  }
});
