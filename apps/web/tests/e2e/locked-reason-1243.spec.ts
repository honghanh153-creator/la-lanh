import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { evidenceDir } from "./evidence-dir";


// #1243 (fix-forward of PR #1242, #1117 AC1): the reason sentence on the locked overview, in the real
// browser, for BOTH screens that render the shared InsightQueryStates component:
//   /insights            -> InsightsPage (Bản đồ Lá)
//   /insights/overview   -> ReadingDetailPage (bản đọc tổng quan)
// Profiles are the ones that really get `locked` (see no-birth-time-cards.spec.ts, #1201): unknown birth
// time (with and without a birthplace), approximate time without a birthplace, exact time without a
// birthplace. Everything the API says is made up here (synthetic profiles, no real birth data).
//
// Two states per screen:
//  - PENDING: the build as shipped. Both sentences are `pending` in the copy registry and
//    `approved: false` in precisionReasonCopy.ts, so the locked card must NOT contain the paragraph.
//  - APPROVED: simulates the state after a future copy batch approves them. The built bundle ships the
//    flag as `approved:!1`; this test rewrites exactly those two flags in the JavaScript response the
//    browser receives (Playwright route, nothing on disk or in the product changes, no production
//    switch). It fails loudly if the bundle no longer has exactly the two flags to rewrite.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = evidenceDir("2026-12-17-locked-reason-1243");

// tsconfig.node.json (which holds the e2e files) cannot import from src, so the two sentences are written here
// and the first test checks they are still the ones in precisionReasonCopy.ts.
const PRECISION_REASONS = {
  notExact: { text: "Chưa có giờ sinh chính xác nên Lá chỉ đọc từ ngày sinh của bạn. Phần đọc chỉ là gợi ý, bạn tự thấy hợp hay không." },
  noPlace: { text: "Chưa có nơi sinh nên Lá chỉ đọc từ ngày sinh của bạn. Phần đọc chỉ là gợi ý, bạn tự đối chiếu." },
  approxTime: { text: "Giờ sinh của bạn chưa chắc chính xác nên Lá chỉ đọc những phần vẫn như nhau dù giờ sinh lệch một chút. Phần đọc chỉ là gợi ý, bạn tự thấy hợp hay không." },
};

test("the sentences used here are the ones in precisionReasonCopy.ts and still pending (#1243)", () => {
  const source = readFileSync(resolve(WEB_ROOT, "src/features/insights/precisionReasonCopy.ts"), "utf8");
  for (const reason of Object.values(PRECISION_REASONS)) expect(source).toContain(reason.text);
  expect(source.match(/approved: false/g)?.length, "all three reasons still ship unapproved").toBe(3);
});

type LockedReason = "notExact" | "noPlace";
type Profile = { key: string; supplement: Record<string, unknown>; reason: LockedReason; cta: string };
const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
const noPlace = { place_display_name: null, timezone_id: null };
const profiles: Profile[] = [
  { key: "unknown-no-place", supplement: { birth_time_mode: "unknown", time_precision: null, ...noPlace }, reason: "notExact", cta: "Thêm giờ & nơi sinh" },
  { key: "unknown-with-place", supplement: { birth_time_mode: "unknown", time_precision: null, ...place }, reason: "notExact", cta: "Thêm giờ sinh" },
  { key: "approx-no-place", supplement: { birth_time_mode: "approx_window", time_precision: "approximate", ...noPlace }, reason: "notExact", cta: "Làm rõ giờ sinh" },
  { key: "exact-no-place", supplement: { birth_time_mode: "exact", time_precision: "exact", ...noPlace }, reason: "noPlace", cta: "Thêm nơi sinh" },
];
const screens = [
  { id: "insights", path: "/insights?tradition=western" },
  { id: "overview", path: "/insights/overview?tradition=western" },
] as const;

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const lockedOverview = { status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" };

let unmocked: string[] = [];
async function mockApi(page: Page, profile: Profile) {
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    switch (key) {
      case "GET /v1/session":
      case "POST /v1/session/renew": return json(active);
      case "GET /v1/birth-profile/supplement": return json({ profile_id: "profile-test", profile_level: 1, ...profile.supplement });
      case "GET /v1/insights/overview": return json(lockedOverview);
      case "GET /v1/month/status": return json({ available: false, month: "2026-09", presets: [] });
      default:
        unmocked.push(key);
        return json({ code: "E2E_UNMOCKED", path: key }, 503);
    }
  });
}

/** Counts how many `approved:!1` flags of the three reason entries were turned into `approved:!0` in the served bundle. */
async function approveReasonsInBundle(page: Page) {
  const state = { rewritten: 0 };
  const flag = /(id:"web\.insights\.precision-reason\.(?:not-exact|no-place|approx-time)",text:"[^"]*",approved:)!1/g;
  await page.route("**/assets/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const patched = body.replace(flag, (_all, head: string) => { state.rewritten += 1; return `${head}!0`; });
    await route.fulfill({ response, body: patched });
  });
  return state;
}

test.beforeEach(() => { unmocked = []; });
test.afterEach(() => { expect(unmocked, "API calls without a mock").toEqual([]); });

/** Runs in the page: side scroll, clipped text, content past the edge. */
function layout() {
  const clipped = Array.from(document.querySelectorAll("main h1, main h2, main h3, main p, main li, main a, main button, main summary, main small"))
    .filter((el) => !el.classList.contains("sr-only") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible")
    .map((el) => el.textContent?.trim().slice(0, 40) ?? "");
  const clippedByAncestor = (el: Element) => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      if (/(hidden|clip)/.test(getComputedStyle(node).overflowX)) return true;
    }
    return false;
  };
  const beyond = Array.from(document.querySelectorAll("main *")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && (r.left < -0.5 || r.right > window.innerWidth + 0.5) && !clippedByAncestor(el);
  }).map((el) => `${el.tagName} ${el.textContent?.trim().slice(0, 30) ?? ""}`);
  return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped, beyond };
}

const falseCertainty = /chắc chắn|nhất định|sẽ xảy ra|phải nhập|bắt buộc|bạn phải/i;
const lockedHeading = "Hiểu mình rõ hơn, từ lá số của bạn.";
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

for (const screen of screens) {
  for (const profile of profiles) {
    const sentence = PRECISION_REASONS[profile.reason].text;
    const other = PRECISION_REASONS[profile.reason === "notExact" ? "noPlace" : "notExact"].text;
    const ready = PRECISION_REASONS.approxTime.text;

    test(`${screen.id} · ${profile.key} · pending: no reason paragraph, card unchanged at 360 and 390px (#1243)`, async ({ page, browserName }, testInfo) => {
      await mockApi(page, profile);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(screen.path);
        const card = page.locator(".cosmic-state--locked");
        await expect(card.getByRole("heading", { name: lockedHeading })).toBeVisible();
        // The optional link only appears once the supplement answer is in (same render as the reason).
        await expect(card.getByRole("link", { name: profile.cta })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expect(page.locator(".insight-precision-note")).toHaveCount(0);
        await expect(card).not.toContainText(sentence);
        await expect(card).not.toContainText(other);

        const found = await page.evaluate(layout);
        expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
        expect(found.beyond, `nothing past the viewport edge at ${width}px`).toEqual([]);
        expect(found.clipped, `no clipped text at ${width}px`).toEqual([]);

        if (width === 390 && browserName === "webkit") {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${screen.id}-${profile.key}-pending-390.png`), fullPage: false, animations: "disabled", scale: "css" });
        }
      }
    });

    test(`${screen.id} · ${profile.key} · approved: one matching sentence, optional link, reflow at 360 and 390px (#1243)`, async ({ page, browserName }, testInfo) => {
      const approved = await approveReasonsInBundle(page);
      await mockApi(page, profile);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
      for (const width of [360, 390]) {
        approved.rewritten = 0;
        await page.setViewportSize({ width, height: 800 });
        await page.goto(screen.path);
        const card = page.locator(".cosmic-state--locked");
        await expect(card.getByRole("heading", { name: lockedHeading })).toBeVisible();
        const note = card.locator(".insight-precision-note");
        await expect(note, `the reason paragraph shows once approved at ${width}px`).toHaveCount(1);
        await expect(note).toHaveText(sentence);
        await expect(card).not.toContainText(other);
        await expect(card).not.toContainText(ready);
        await page.waitForLoadState("networkidle");
        // The approval was simulated on exactly the two flags (guards the rewrite against a changed bundle).
        expect(approved.rewritten, "the three approved flags were rewritten in the bundle").toBe(3);

        // The sentence is whole and inside the screen: visible, wrapped, never wider than the viewport.
        const box = await note.boundingBox();
        expect(box, "the paragraph has a box").not.toBeNull();
        expect(box!.x, `paragraph starts inside the screen at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, `paragraph ends inside the screen at ${width}px`).toBeLessThanOrEqual(width + 0.5);
        expect(box!.height, "the sentence wraps to at least two lines").toBeGreaterThan(20);
        // The words themselves stay inside the card (an ancestor that clips would hide a too-wide line
        // without moving the paragraph's own box): the text range must not be wider than its paragraph.
        const text = await note.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const words = range.getBoundingClientRect();
          const own = el.getBoundingClientRect();
          return { overhang: Math.max(0, Math.round(words.right - own.right), Math.round(own.left - words.left)), overflowX: el.scrollWidth - el.clientWidth };
        });
        expect(text.overhang, `no word runs past the paragraph at ${width}px`).toBe(0);
        expect(text.overflowX, `the paragraph does not scroll sideways at ${width}px`).toBeLessThanOrEqual(0);

        const found = await page.evaluate(layout);
        expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
        expect(found.beyond, `nothing past the viewport edge at ${width}px`).toEqual([]);
        expect(found.clipped, `no clipped text at ${width}px`).toEqual([]);

        // Plain wording, no compulsion: the card never says the reader must enter anything.
        await expect(card).not.toHaveText(falseCertainty);
        // The way forward stays an optional link, after the sentence in reading order.
        const link = card.getByRole("link", { name: profile.cta });
        await expect(link).toHaveAttribute("href", "/birth-time");
        const order = await card.evaluate((el) => {
          const nodes = Array.from(el.querySelectorAll(".insight-precision-note, a"));
          return nodes.map((n) => (n.matches(".insight-precision-note") ? "note" : "link"));
        });
        expect(order, "one sentence, then the optional link").toEqual(["note", "link"]);

        // Scrolled to the end, the sentence and the link are not hidden behind the fixed bottom navigation
        // (a full-page screenshot draws that bar over the card, so this is checked on the live page).
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const covered = await page.evaluate(() => {
          const nav = document.querySelector("nav");
          const bar = nav && getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect().top : window.innerHeight;
          const bottoms = [".insight-precision-note", ".cosmic-state--locked a.electric-button"].map((selector) => document.querySelector(selector)!.getBoundingClientRect().bottom);
          return bottoms.map((bottom) => Math.round(bottom - bar));
        });
        expect(Math.max(...covered), `sentence and link end above the bottom bar at ${width}px`).toBeLessThanOrEqual(0);

        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(axe.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `axe at ${width}px`).toEqual([]);

        // Safari's engine (WebKit) skips links on Tab unless the user changes a setting, so the keyboard
        // walk runs in the Chromium projects; reflow, axe and screenshots run in both.
        if (browserName === "chromium") {
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          let reached = false;
          for (let i = 0; i < 30 && !reached; i += 1) {
            await page.keyboard.press("Tab");
            reached = await page.evaluate((name) => {
              const el = document.activeElement as HTMLElement | null;
              return Boolean(el && el.tagName === "A" && (el.textContent ?? "").trim().startsWith(name));
            }, profile.cta);
          }
          expect(reached, `"${profile.cta}" is reachable by keyboard at ${width}px`).toBe(true);
        }

        if (browserName === "webkit") {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${screen.id}-${profile.key}-approved-${width}.png`), fullPage: false, animations: "disabled", scale: "css" });
        }
      }
    });

    test(`${screen.id} · ${profile.key} · approving only adds the sentence (#1243)`, async ({ page, context }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await mockApi(page, profile);
      await page.goto(screen.path);
      const card = page.locator(".cosmic-state--locked");
      await expect(card.getByRole("link", { name: profile.cta })).toBeVisible();
      const pending = normalize(await card.innerText());

      const second = await context.newPage();
      await second.setViewportSize({ width: 390, height: 800 });
      await approveReasonsInBundle(second);
      await mockApi(second, profile);
      await second.goto(screen.path);
      const approvedCard = second.locator(".cosmic-state--locked");
      await expect(approvedCard.locator(".insight-precision-note")).toHaveCount(1);
      const approvedText = normalize(await approvedCard.innerText());
      expect(approvedText.replace(normalize(sentence), "").replace(/\s+/g, " ").trim()).toBe(pending);
      await second.close();
    });
  }
}

// #1117 AC1, Codex round 2 on PR #1258: the READY overview. An approximate time with a saved birthplace gets a real
// chart reading kept to what holds across the time window (birth/service.py chart_for_config +
// readings/service.py readable_chart), so it must never be told "Lá chỉ đọc từ ngày sinh". It gets its own sentence
// (approxTime); an exact time with a place gets no reason at all. Synthetic profile, API mocked.
const readyOverview = (precision: "exact" | "approximate") => ({
  status: "ready", required_fields: [], houses_available: precision === "exact", time_precision: precision, bodies: [],
  reading: {
    tradition: "western", config_hash: "abc123456789", observed_at: "2026-11-06T00:00:00Z",
    disclaimer: "Nội dung tham khảo.",
    provenance: { engine: "swiss_ephemeris", version: "2.10.03", release_commit: "x", ephemeris_set: "se1", profile: "v2", tradition: "western", zodiac: "tropical", ayanamsa: null, config_hash: "abc123456789" },
    claims: [{
      id: "venus-sign", domain: "relationships", title: "Cách bạn thương", summary: "Sao Kim ở Song Tử.", confidence: "high",
      hook: "Một tín hiệu riêng.", meaning: "Một lớp nghĩa.", manifestation: "Một biểu hiện đời thường.",
      watch_for: "Một điểm cần quan sát.", micro_action: "Một việc nhỏ để thử.",
      evidence: precision === "exact" ? ["Sao Kim ở Song Tử", "Sao Kim ở Nhà 7"] : ["Sao Kim ở Song Tử"],
      factor_refs: ["natal:venus:sign:gemini"],
    }],
  },
});

async function mockReadyApi(page: Page, precision: "exact" | "approximate") {
  const supplement = precision === "exact"
    ? { birth_time_mode: "exact", time_precision: "exact", approx_window: null, ...place }
    : { birth_time_mode: "approx_window", time_precision: "approximate", approx_window: "morning", ...place };
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    switch (key) {
      case "GET /v1/session":
      case "POST /v1/session/renew": return json(active);
      case "GET /v1/birth-profile/supplement": return json({ profile_id: "profile-test", profile_level: 1, ...supplement });
      case "GET /v1/insights/overview": return json(readyOverview(precision));
      case "GET /v1/month/status": return json({ available: false, month: "2026-09", presets: [] });
      default:
        unmocked.push(key);
        return json({ code: "E2E_UNMOCKED", path: key }, 503);
    }
  });
}

const readyPath = "/insights/overview?tradition=western";
const dateOnly = /chỉ đọc từ ngày sinh/;

test("ready overview · approximate time with a place · pending: no reason sentence, current wording stays (#1117 AC1)", async ({ page }, testInfo) => {
  await mockReadyApi(page, "approximate");
  mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(readyPath);
    await expect(page.getByText("Cách bạn thương")).toBeVisible();
    await expect(page.getByText(/Bạn biết giờ sinh chính xác/)).toBeVisible();
    await page.waitForLoadState("networkidle");
    for (const reason of Object.values(PRECISION_REASONS)) await expect(page.locator("main")).not.toContainText(reason.text);
    await expect(page.locator(".insight-precision-note")).toHaveCount(1);
    const found = await page.evaluate(layout);
    expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
    expect(found.beyond, `nothing past the viewport edge at ${width}px`).toEqual([]);
    expect(found.clipped, `no clipped text at ${width}px`).toEqual([]);
  }
});

test("ready overview · approximate time with a place · approved: the window sentence, never the date-only one (#1117 AC1)", async ({ page, browserName }, testInfo) => {
  const approved = await approveReasonsInBundle(page);
  await mockReadyApi(page, "approximate");
  mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
  for (const width of [360, 390]) {
    approved.rewritten = 0;
    await page.setViewportSize({ width, height: 800 });
    await page.goto(readyPath);
    await expect(page.getByText("Cách bạn thương")).toBeVisible();
    const note = page.locator(".insight-precision-note", { hasText: PRECISION_REASONS.approxTime.text });
    await expect(note, `the window sentence shows once approved at ${width}px`).toHaveCount(1);
    await expect(note).toHaveText(PRECISION_REASONS.approxTime.text);
    await page.waitForLoadState("networkidle");
    expect(approved.rewritten, "the three approved flags were rewritten in the bundle").toBe(3);
    await expect(page.locator("main")).not.toContainText(PRECISION_REASONS.notExact.text);
    await expect(page.locator("main")).not.toContainText(PRECISION_REASONS.noPlace.text);
    expect(((await page.locator("main").textContent()) ?? "")).not.toMatch(dateOnly);
    await expect(page.locator("main")).not.toHaveText(falseCertainty);
    // The reading itself is still shown, and the optional link to add a time stays a link.
    await expect(page.getByRole("link", { name: "Thêm vào nhé" })).toHaveAttribute("href", "/birth-time");

    const box = await note.boundingBox();
    expect(box, "the paragraph has a box").not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.5);
    const text = await note.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const own = el.getBoundingClientRect();
      return { overhang: Math.max(0, Math.round(words.right - own.right), Math.round(own.left - words.left)), overflowX: el.scrollWidth - el.clientWidth };
    });
    expect(text.overhang, `no word runs past the paragraph at ${width}px`).toBe(0);
    expect(text.overflowX).toBeLessThanOrEqual(0);
    const found = await page.evaluate(layout);
    expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
    expect(found.beyond, `nothing past the viewport edge at ${width}px`).toEqual([]);
    expect(found.clipped, `no clipped text at ${width}px`).toEqual([]);

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `axe at ${width}px`).toEqual([]);

    if (browserName === "webkit") {
      await note.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `ready-approx-with-place-approved-${width}.png`), fullPage: false, animations: "disabled", scale: "css" });
    }
  }
});

test("ready overview · exact time with a place · approved: no reason sentence at all (#1117 AC1)", async ({ page }) => {
  await approveReasonsInBundle(page);
  await mockReadyApi(page, "exact");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(readyPath);
  await expect(page.getByText("Cách bạn thương")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".insight-precision-note")).toHaveCount(0);
  for (const reason of Object.values(PRECISION_REASONS)) await expect(page.locator("main")).not.toContainText(reason.text);
});
