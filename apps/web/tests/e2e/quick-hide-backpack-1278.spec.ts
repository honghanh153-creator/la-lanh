import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

import { ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1278 (US-28 AC-CN09, US-29 AC-B29): "Che nhanh" on the real backpack screen at 360x640 and 390x844.
// Both switches ship OFF. Only a throwaway build in test-results reads them as on (plus the pin switch and
// an in-page pin list, as backpackBuild.ts does), served on a made-up origin. Synthetic data only.
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
const STEPS = ["items", "weight", "want", "reply"] as const;
type Step = (typeof STEPS)[number];
/** Set to a folder to keep the screenshots of a run. */
const EVIDENCE = process.env.LA_LANH_EVIDENCE_DIR;

const PIN_STORE = `
setPinBackend({
  load: async () => JSON.parse(window.name || "[]"),
  save: async (codes) => { window.name = JSON.stringify(codes); },
  clear: async () => { window.name = "[]"; },
});
`;

function switchesOn(hits: Set<string>): Plugin {
  return {
    name: "e2e-quick-hide-backpack-on",
    enforce: "pre",
    load(id) {
      const path = id.replace(/\\/g, "/");
      if (path.endsWith("/src/shared/privacy/flag.ts")) {
        hits.add("quick-hide");
        return "export const QUICK_HIDE_ON = true;\nexport function quickHideOn() { return true; }\n";
      }
      if (path.endsWith("/src/features/ganh-hom-nay/flag.ts")) {
        hits.add("backpack");
        return "export const GANH_HOM_NAY_ON = true;\nexport const GHIM_BA_LO_ON = true;\n";
      }
      if (path.endsWith("/src/features/ganh-hom-nay/pin.ts")) {
        hits.add("pins");
        return readFileSync(id, "utf8") + PIN_STORE;
      }
      return null;
    },
  };
}

let dist = "";
let unmocked: string[] = [];

test.beforeAll(async () => {
  const testInfo = test.info();
  test.setTimeout(180_000);
  dist = resolve(WEB_ROOT, "test-results/quick-hide-backpack", `${testInfo.project.name}-${testInfo.workerIndex}`);
  const hits = new Set<string>();
  await build({
    root: WEB_ROOT, configFile: resolve(WEB_ROOT, "vite.config.ts"), mode: "production", logLevel: "error",
    plugins: [switchesOn(hits)], build: { outDir: dist, emptyOutDir: true },
  });
  expect(Array.from(hits).sort(), "the throwaway build read every switch").toEqual(["backpack", "pins", "quick-hide"]);
});

test.beforeEach(async ({ page }) => {
  unmocked = [];
  await serveBackpack(page, dist, unmocked);
});
test.afterEach(() => expect(unmocked, "API calls other than the session ones").toEqual([]));

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const hide = (page: Page) => button(page, "Che nhanh");

/** An earlier history entry (the neutral page asks nothing), then the backpack, walked to `step`. */
async function walkTo(page: Page, step: Step) {
  await page.goto(`${ON_ORIGIN}/trang-trong`);
  await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
  await button(page, "Đồ án, bài tập lớn").click();
  await button(page, "Thêm món").click();
  await button(page, "Phòng trọ, bạn cùng phòng").click();
  if (step === "items") return;
  await button(page, "Tiếp").click();
  if (step === "weight") return;
  await button(page, "Nặng").click();
  if (step === "want") return;
  await button(page, "Một bước đầu").click();
  await expect(page.locator(".backpack__reply")).toBeVisible();
}

/** One button, 44px, on the right, on top of everything, and clear of the sticky support line. */
async function expectWithinReach(page: Page, at: string) {
  await expect(hide(page), `exactly one: ${at}`).toHaveCount(1);
  const box = await hide(page).evaluate((node) => {
    const own = node.getBoundingClientRect();
    const support = document.querySelector(".backpack__support")!.getBoundingClientRect();
    return {
      width: own.width, height: own.height, top: own.top, bottom: own.bottom, right: own.right, left: own.left,
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      covered: ![[own.left + 12, own.top + 6], [own.right - 12, own.bottom - 6], [(own.left + own.right) / 2, (own.top + own.bottom) / 2]]
        .every(([x, y]) => node.contains(document.elementFromPoint(x, y))),
      overlapsSupport: own.left < support.right && own.right > support.left && own.top < support.bottom && own.bottom > support.top,
      supportTop: support.top,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(box.width, `44px wide: ${at}`).toBeGreaterThanOrEqual(44);
  expect(box.height, `44px high: ${at}`).toBeGreaterThanOrEqual(44);
  expect(box.height, `not stretched: ${at}`).toBeLessThanOrEqual(64);
  expect(box.top, `on the screen: ${at}`).toBeGreaterThanOrEqual(0);
  expect(box.bottom, `on the screen: ${at}`).toBeLessThanOrEqual(box.vh);
  expect(box.left, `right half: ${at}`).toBeGreaterThan(box.vw / 2);
  expect(box.vw - box.right, `against the right edge: ${at}`).toBeLessThanOrEqual(40);
  expect(box.covered, `nothing on top of it: ${at}`).toBe(false);
  expect(box.overlapsSupport, `does not cover the support line: ${at}`).toBe(false);
  expect(box.supportTop, `support line still on the screen: ${at}`).toBeGreaterThanOrEqual(0);
  expect(box.overflow, `no horizontal scroll: ${at}`).toBeLessThanOrEqual(0);
}

const kept = (page: Page) => page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie }));

async function expectEmptyPick(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Chọn điều đang nặng, tối đa 3" })).toBeVisible();
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(button(page, "Tiếp")).toBeDisabled();
}

for (const size of SIZES) {
  test.describe(`backpack at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    for (const step of STEPS) {
      test(`step ${step}: within reach, also scrolled; one press leaves nothing behind`, async ({ page }, testInfo) => {
        await walkTo(page, step);
        await expectWithinReach(page, step);
        if (EVIDENCE && testInfo.project.name === "mobile-chromium") {
          mkdirSync(EVIDENCE, { recursive: true });
          await page.screenshot({ path: resolve(EVIDENCE, `${testInfo.project.name}-${size.width}-${step}.png`) });
        }
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        // The button pins on the scroll event, a moment after the page has moved: wait for it, then measure.
        await expect.poll(() => hide(page).evaluate((node) => node.getBoundingClientRect().top), { message: `on the screen: ${step}, scrolled` }).toBeGreaterThanOrEqual(0);
        await expectWithinReach(page, `${step}, scrolled to the end`);
        if (EVIDENCE && step === "reply" && testInfo.project.name === "mobile-chromium") {
          await page.screenshot({ path: resolve(EVIDENCE, `${testInfo.project.name}-${size.width}-reply-scrolled.png`) });
        }

        const before = await kept(page);
        const requests: string[] = [];
        page.on("request", (request) => requests.push(new URL(request.url()).pathname));
        await hide(page).click();
        await expect(page.getByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeFocused();
        expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/trang-trong");
        expect(await page.evaluate(() => (history.state as { usr?: unknown } | null)?.usr ?? null)).toBeNull();
        await expect(page).not.toHaveTitle(/gánh|ba lô|đồ án/i);
        await expect(page.locator("body")).not.toContainText("Đồ án");
        await expect(page.locator(".backpack")).toHaveCount(0);
        expect(requests.filter((path) => path.startsWith("/v1/")), "requests").toEqual([]);
        expect(await kept(page), "storage").toBe(before);

        await page.reload();
        await expect(page.getByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeVisible();
        await page.goBack();
        await expect(page.locator(".backpack")).toHaveCount(0);
        await page.goForward();
        await expect(page.locator(".backpack")).toHaveCount(0);
        await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
        await expectEmptyPick(page);
      });
    }

    test("pins stay after Che nhanh (AC-P03)", async ({ page }) => {
      await walkTo(page, "reply");
      await button(page, "Ghim món này tới khi mình bỏ").first().click();
      await button(page, "Ghim").click();
      await expect.poll(() => page.evaluate(() => window.name)).toContain("coursework");
      const pinned = await page.evaluate(() => window.name);
      await hide(page).click();
      await expect(page.getByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeVisible();
      expect(await page.evaluate(() => window.name)).toBe(pinned);
      await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
      await expect(button(page, "Đồ án, bài tập lớn")).toHaveAttribute("aria-pressed", "true");
    });
  });
}
