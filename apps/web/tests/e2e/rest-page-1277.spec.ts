import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1277 (US-27 AC-HG10, HG11, HG12): the Nghỉ page in a real browser at 360x640 and 390x844. The flag
// ships OFF, so this file makes its own throwaway build where only the flag module reads `true` and
// serves it on a made-up origin. No session and no profile: every /v1 call is refused and counted.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/rest-page");
const ORIGIN = "http://rest-page-on.e2e.invalid";
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }] as const;
const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff",
};

const flagOn: Plugin = {
  name: "e2e-rest-page-on",
  enforce: "pre",
  load(id) {
    if (!id.replace(/\\/g, "/").endsWith("/src/features/home/compact/flag.ts")) return null;
    return "export const HOME_COMPACT_ON = true;\nexport function homeCompactOn() { return true; }\n";
  },
};

let dist = "";
// Playwright passes fixtures first; this hook uses none.
// eslint-disable-next-line no-empty-pattern
test.beforeAll(async ({}, testInfo) => {
  testInfo.setTimeout(240_000);
  dist = resolve(WEB_ROOT, "test-results/rest-page-build", testInfo.project.name);
  await build({ root: WEB_ROOT, configFile: resolve(WEB_ROOT, "vite.config.ts"), mode: "production", logLevel: "error", plugins: [flagOn], build: { outDir: dist, emptyOutDir: true } });
});

async function serve(page: Page, api: string[] = []) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) {
      api.push(pathname);
      return route.fulfill({ status: 401, json: { code: "GUEST_SESSION_MISSING" } });
    }
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}

const kept = (page: Page) => page.evaluate(async () => JSON.stringify({
  local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie,
  databases: (await indexedDB.databases()).map((db) => db.name).sort(),
}));

/** Records every write call, so a write that is undone or repeats the old value still counts. */
async function countWrites(page: Page) {
  await page.evaluate(() => {
    const writes: string[] = [];
    (window as unknown as { __writes: string[] }).__writes = writes;
    const watch = (target: object, name: string, label: string) => {
      const table = target as Record<string, (...args: unknown[]) => unknown>;
      const original = table[name];
      table[name] = function (this: unknown, ...args: unknown[]) {
        writes.push(label);
        return original.apply(this, args);
      };
    };
    for (const name of ["setItem", "removeItem", "clear"]) watch(Storage.prototype, name, `storage.${name}`);
    for (const name of ["add", "put", "delete", "clear"]) watch(IDBObjectStore.prototype, name, `indexedDB.${name}`);
    watch(IDBFactory.prototype, "open", "indexedDB.open");
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => String(cookie.get!.call(document)),
      set: (value: string) => { writes.push("cookie"); cookie.set!.call(document, value); },
    });
  });
}

const writes = (page: Page) => page.evaluate(() => (window as unknown as { __writes: string[] }).__writes);

const heading = (page: Page) => page.getByRole("heading", { level: 1, name: "Nghỉ một chút" });
const circle = (page: Page) => page.locator(".rest-page__breath");

test("the Nghỉ page only rests: no input, no control but the way back, no unapproved support text (AC-HG10, HG11)", async ({ page }, testInfo) => {
  await serve(page);
  mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const { width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto(`${ORIGIN}/nghi`);
    await expect(heading(page)).toBeFocused();
    const main = page.locator("main.rest-page");
    expect(await main.locator(":scope > *").allTextContents()).toEqual(["Nghỉ một chút", "Không cần làm gì. Không cần đọc gì.", "", "Hít vào chậm. Thở ra chậm.", "Về Hôm nay"]);
    expect(await main.locator("input, textarea, select, button, [contenteditable], [role=textbox], [role=timer]").count()).toBe(0);
    await expect(main.getByRole("link")).toHaveCount(1);
    await expect(page.locator(".crisis-notice")).toHaveCount(0);
    await expect(circle(page)).toBeVisible();
    expect(await circle(page).evaluate((el) => getComputedStyle(el).animationName), "the circle breathes by CSS").toBe("rest-breath");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "no horizontal scroll").toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `rest-${width}x${height}.png`), animations: "disabled", scale: "css", fullPage: true });
  }
});

test("with motion off the Nghỉ page is static words only, by the system setting and by the app shell paused mark (AC-HG10)", async ({ page }, testInfo) => {
  await serve(page);
  mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
  for (const { width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${ORIGIN}/nghi`);
    await expect(heading(page)).toBeVisible();
    await expect(circle(page)).toBeHidden();
    await expect(page.getByText("Hít vào chậm. Thở ra chậm.")).toBeVisible();
    await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `rest-still-${width}x${height}.png`), animations: "disabled", scale: "css", fullPage: true });
    // The app's own switch: the shell marks itself paused.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(circle(page)).toBeVisible();
    await page.locator(".app-shell").evaluate((el) => el.setAttribute("data-motion", "paused"));
    await expect(circle(page)).toBeHidden();
  }
});

// One test (so one page) per size. The way out at the end of a run starts Trang chủ, which asks for the
// session and then, with none, sends the reader to the welcome page, which asks for the account. Those
// calls belong to Trang chủ and arrive at a time nobody controls; on a shared page the late one landed in
// the next size's "calls since the page was opened" list (S140: one red run of two with the same commit).
// A page of its own per size leaves nothing from a run before it to be counted, and nothing is cleared.
for (const { width, height } of SIZES) {
  test(`opening and resting on the Nghỉ page calls no API and stores nothing up to the way out at ${width}x${height} (AC-HG12)`, async ({ page }) => {
    const api: string[] = [];
    await serve(page, api);
    await page.setViewportSize({ width, height });
    await page.goto(`${ORIGIN}/nghi`);
    await expect(heading(page)).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(api, "API calls since the page was opened").toEqual([]);
    const before = await kept(page);
    await countWrites(page);
    const requests: string[] = [];
    page.on("request", (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await page.waitForTimeout(1500); // resting: nothing may happen on its own
    expect(requests, "requests while resting").toEqual([]);
    expect(await writes(page), "writes while resting").toEqual([]);
    expect(await kept(page)).toBe(before);
    const url = new URL(page.url());
    expect(`${url.pathname}${url.search}${url.hash}`).toBe("/nghi");

    // Up to the tap on the way out. What Trang chủ does after it opens is its own; leaving is also measured in RestPage.test.tsx.
    await page.evaluate(() => {
      document.querySelector(".rest-page__back")!.addEventListener("click", () => {
        (window as unknown as { __leftWith: string[] }).__leftWith = [...(window as unknown as { __writes: string[] }).__writes];
      }, { capture: true });
    });
    await page.getByRole("link", { name: "Về Hôm nay" }).click();
    await expect(heading(page)).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __leftWith: string[] }).__leftWith), "writes up to the way out").toEqual([]);
  });
}
