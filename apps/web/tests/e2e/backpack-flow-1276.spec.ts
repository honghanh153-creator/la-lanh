import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { buildBackpackOn, expectBackpackFits, ON_ORIGIN, serveBackpack, WEB_ROOT } from "./backpackBuild";

// #1276 / US-29, AC2: the three steps run on the device only. No request, storage key, link, history
// entry, title or console line holds the pick, and the pick is dropped when the page is left or hidden.
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-26-ba-lo-luong");

const PICKED = ["Đồ án, bài tập lớn", "Cuối tháng cạn"];
const TRACES = /coursework|month_end|too_heavy|first_step|đồ án|cuối tháng|nặng quá|bước đầu/i;

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

async function toReply(page: Page, shot?: (step: string) => Promise<void>) {
  await expect(heading(page)).toHaveText("Chọn điều đang nặng, tối đa 3");
  for (const name of PICKED) await press(page, name);
  await shot?.("1-mon");
  await press(page, "Tiếp");
  await expect(heading(page)).toHaveText("Nặng cỡ nào?");
  await expect(heading(page)).toBeFocused();
  await shot?.("2-muc");
  await press(page, "Nặng quá");
  await expect(heading(page)).toHaveText("Lúc này bạn muốn gì?");
  await shot?.("3-muon");
  await press(page, "Một bước đầu");
  await expect(heading(page)).toHaveText("Lá đáp");
  await expect(page.getByText("Hôm nay bạn đang gánh: đồ án, tiền cuối tháng.")).toBeVisible();
  await shot?.("4-dap");
}

/** Everything the page could keep or show outside its own memory. */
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

async function expectFirstStepEmpty(page: Page, why: string) {
  await expect(heading(page), why).toHaveText("Chọn điều đang nặng, tối đa 3");
  await expect(page.locator("main.backpack [aria-pressed='true']"), why).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tiếp", exact: true }), why).toBeDisabled();
}

test("the real build has no backpack screen while the switch is off (AC-B01)", async ({ page }) => {
  await page.route("**/v1/**", (route) => route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED" } }));
  await page.goto("/ganh-hom-nay");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("main.backpack")).toHaveCount(0);
  await expect(page.getByText("Chọn điều đang nặng, tối đa 3")).toHaveCount(0);
});

test.describe("with the switch on in a throwaway build", () => {
  let dist = "";
  let unmocked: string[] = [];

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = await buildBackpackOn(`flow-${testInfo.project.name}-w${testInfo.workerIndex}`);
  });

  test.beforeEach(async ({ page }) => {
    unmocked = [];
    await serveBackpack(page, dist, unmocked);
  });
  test.afterEach(() => {
    expect(unmocked, "API calls without a mock").toEqual([]);
  });

  for (const width of [360, 390]) {
    test(`three steps to the answer at ${width}px; nothing leaves the page or stays behind (AC2)`, async ({ page }, testInfo) => {
      const logs: string[] = [];
      page.on("console", (message) => logs.push(message.text()));
      page.on("pageerror", (error) => logs.push(String(error)));
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
      await expect(heading(page)).toBeVisible();
      await page.waitForLoadState("networkidle");
      const before = await kept(page);
      const requests: string[] = [];
      page.on("request", (request) => requests.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`));

      const shots = resolve(OUT_DIR, `${width}`);
      mkdirSync(shots, { recursive: true });
      await toReply(page, async (step) => {
        await expectBackpackFits(page, `${step} at ${width}px`);
        await expect(page.locator("main.backpack input, main.backpack textarea, main.backpack [contenteditable]")).toHaveCount(0);
        await expect(page.getByRole("button", { name: "xem thông tin hỗ trợ" })).toBeVisible();
        // The answer picture comes from the pin spec, whose build has both the receipt and the pins.
        if (step !== "4-dap" && testInfo.project.name === "mobile-chromium") await page.screenshot({ path: resolve(shots, `${step}.png`), fullPage: true, animations: "disabled", scale: "css" });
      });

      // The only traffic allowed once the screen is up: static files of the app itself (a font for a new glyph).
      const staticFile = new RegExp(`^GET ${ON_ORIGIN}/assets/[^?]+ $`);
      expect(requests.filter((line) => !staticFile.test(line)), "requests during the flow").toEqual([]);
      const after = await kept(page);
      expect(after).toBe(before);
      expect(after).not.toMatch(TRACES);
      for (const line of logs) expect(line).not.toMatch(TRACES);
    });
  }

  test("[Không đúng chuyện của mình] goes back to the items and keeps the pick (AC-B18)", async ({ page }) => {
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await toReply(page);
    await press(page, "Không đúng chuyện của mình");
    await expect(heading(page)).toHaveText("Chọn điều đang nặng, tối đa 3");
    for (const name of PICKED) await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  // Che nhanh has no button on this screen yet (#1411), so the shared event is dispatched as that button would.
  // On some of these the app also covers the page (SessionBoundary); `back` is what brings it up again,
  // and the screen it brings up must hold nothing from before.
  const emit = (type: string) => (page: Page) => page.evaluate((name) => { window.dispatchEvent(new Event(name)); }, type);
  const transition = (type: string) => (page: Page) => page.evaluate((name) => {
    window.dispatchEvent(new PageTransitionEvent(name, { persisted: true }));
  }, type);
  const visibility = (state: string) => (page: Page) => page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
  const clearers: Array<{ why: string; leave: (page: Page) => Promise<void>; back?: (page: Page) => Promise<void> }> = [
    { why: "the tab is hidden", leave: visibility("hidden"), back: visibility("visible") },
    { why: "pagehide", leave: transition("pagehide"), back: transition("pageshow") },
    { why: "a restore from the back/forward cache", leave: transition("pageshow") },
    { why: "personal data is cleared", leave: emit("la-lanh-personal-data-cleared"), back: emit("focus") },
    { why: "Che nhanh fires", leave: emit("la-lanh-quick-hide") },
  ];
  for (const { why, leave, back } of clearers) {
    test(`the pick is dropped when ${why} (AC2)`, async ({ page }) => {
      await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
      await toReply(page);
      await leave(page);
      await back?.(page);
      await expectFirstStepEmpty(page, why);
      await expect(page.getByText("Hôm nay bạn đang gánh")).toHaveCount(0);
    });
  }

  test("leaving the screen and coming back starts empty (AC2)", async ({ page }) => {
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await toReply(page);
    await press(page, "Để sau");
    await expect(page).toHaveURL(`${ON_ORIGIN}/home`);
    await page.goBack();
    await expectFirstStepEmpty(page, "after leaving");
    // Trang chủ asked for its own data while it was open; none of it belongs to the backpack.
    expect(unmocked.filter((key) => /backpack|ganh/i.test(key))).toEqual([]);
    unmocked = [];
  });

  // On a busy machine the address changes before React has drawn Trang chủ. Going back in that gap
  // never takes the backpack off the screen, so leaving must drop the pick by itself. The gap is held
  // open by parking React's scheduler, which posts its work through a MessageChannel.
  test("going back before the next screen is drawn still starts empty (AC2)", async ({ page }) => {
    await page.addInitScript(() => {
      // Only ever called through .call(port, …).
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const send = MessagePort.prototype.postMessage as (this: MessagePort, message: unknown) => void;
      const parked: MessagePort[] = [];
      let hold = false;
      MessagePort.prototype.postMessage = function (this: MessagePort, message: unknown) {
        if (hold) parked.push(this);
        else send.call(this, message);
      };
      Object.assign(window, {
        parkScheduler: (on: boolean) => {
          hold = on;
          if (!on) for (const port of parked.splice(0)) send.call(port, null);
        },
      });
    });
    const park = (on: boolean) => page.evaluate((value) => {
      (window as unknown as { parkScheduler: (on: boolean) => void }).parkScheduler(value);
    }, on);
    await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
    await toReply(page);
    await park(true);
    await press(page, "Để sau");
    await expect(page).toHaveURL(`${ON_ORIGIN}/home`);
    await page.goBack();
    await park(false);
    await expectFirstStepEmpty(page, "back before Trang chủ was drawn");
    unmocked = [];
  });
});

// US-29 AC-B04, AC-B35: no sign-in, no birth date and no network are needed once the code is here.
// The session mock answers "no session" or drops the call, so a session check on this route shows up
// as a move to onboarding or as the covering screen.
test.describe("with the switch on and no usable session", () => {
  let dist = "";

  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = await buildBackpackOn(`nosession-${testInfo.project.name}-w${testInfo.workerIndex}`);
  });

  async function expectOpen(page: Page, why: string) {
    await expect(heading(page), why).toHaveText("Chọn điều đang nặng, tối đa 3");
    await expect(page.getByRole("button", { name: "xem thông tin hỗ trợ" }), why).toBeVisible();
    await expect(page.locator(".session-check"), why).toHaveCount(0);
    await expect(page, why).toHaveURL(`${ON_ORIGIN}/ganh-hom-nay`);
  }

  for (const mode of ["missing", "offline"] as const) {
    test(`the flow and its support line work and survive a tab restore, session ${mode} (AC-B04, AC-B35)`, async ({ page }) => {
      const unmocked: string[] = [];
      const sessionCalls: string[] = [];
      await serveBackpack(page, dist, unmocked, mode, sessionCalls);
      await page.goto(`${ON_ORIGIN}/ganh-hom-nay`);
      await expectOpen(page, "first open");
      await toReply(page);
      await page.evaluate(() => {
        const show = (value: string) => {
          Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
          document.dispatchEvent(new Event("visibilitychange"));
        };
        show("hidden");
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        show("visible");
        window.dispatchEvent(new Event("focus"));
      });
      await expectOpen(page, "after a restore");
      await expectFirstStepEmpty(page, "after a restore");
      await toReply(page);
      expect(sessionCalls, "session checks from the backpack").toEqual([]);
      expect(unmocked, "API calls without a mock").toEqual([]);
    });
  }

  test("a private screen still goes to onboarding without a session", async ({ page }) => {
    const sessionCalls: string[] = [];
    await serveBackpack(page, dist, [], "missing", sessionCalls);
    await page.goto(`${ON_ORIGIN}/saved`);
    await expect(page).toHaveURL(/\/welcome\?restart=1$/);
    expect(sessionCalls.length).toBeGreaterThan(0);
  });
});
