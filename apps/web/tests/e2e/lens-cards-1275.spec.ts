import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1275 (US-30): the three cards "Nghỉ / Người / Việc" on Trang chủ at 360 and 390 px. They ship OFF
// (features/home/lensCards/flag.ts) with pending copy. This file checks the real build shows no
// cards, then makes its own throwaway build in test-results where only the flag reads `true` and the
// seven sentences read approved, serves it on a made-up origin through page.route, and checks the
// layout, one tap = one request, a lock while it runs, an honest failure with a retry, and that the
// angle is kept nowhere (URL, storage). Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/lens-cards");
// https: a secure context, as in production (Web Locks, which the session lock for a POST needs).
const FLAG_ON_ORIGIN = "https://lens-cards-on.e2e.invalid";
const NOTE_ID = "note-test";
const savedMood = "Đuối";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";

const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const dailyNote = {
  id: NOTE_ID, note_date: "2026-09-02", title: "Đừng biến mình thành deadline.",
  body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null,
  created_at: "2026-09-02T00:00:00Z",
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "exact",
      sections: {
        hook: "Đừng biến mình thành deadline.", thesis: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
        manifestation: "Ngoài đời có thể trông như việc bạn cố thêm một chút dù đã mệt.",
        transit: null, micro_action: OWN,
      },
            evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-02T00:00:00Z",
    },
  },
};

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: dailyNote };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: NOTE_ID, mood: savedMood, checked_in_at: "2026-09-02T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
    // The full note page asks for the week note; none is available here.
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    case "GET /v1/saved-notes":
      return { status: 200, json: [] };
    // Hôm nay asks whether "Hai bạn tuần này" is on (Hợp gu C); off here.
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    // Hôm nay always lists kept pairs, so a stored pair can be turned off; none here.
    case "GET /v1/radar/weekly":
      return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/month/status":
      return { status: 200, json: { available: false, month: "2026-09", presets: [] } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}


let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  await page.context().route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const reply = answer(key);
    if (!reply) {
      unmocked.push(key);
      await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
      return;
    }
    await route.fulfill(reply);
  });
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
});

function lensCardsOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-lens-cards-on",
    enforce: "pre",
    load(id) {
      const path = id.replace(/\\/g, "/");
      if (path.endsWith("/src/features/home/lensCards/flag.ts")) {
        hits.count += 1;
        return "export const LENS_CARDS_ON = true;\n";
      }
      if (path.endsWith("/src/features/home/lensCards/lensCardsCopy.ts")) {
        hits.count += 1;
        return readFileSync(path, "utf8").replace(/approved: false/g, "approved: true");
      }
      return null;
    },
  };
}

const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff",
};

/** Serves the throwaway build on FLAG_ON_ORIGIN (single-page app: unknown paths get index.html). */
async function serveFlagOnBuild(page: Page, dist: string, origin = FLAG_ON_ORIGIN) {
  await page.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) return route.fallback();
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}



const cards = (page: Page) => page.getByRole("group", { name: "Hôm nay bạn muốn đọc về gì?" });

async function kept(page: Page) {
  return page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, name: window.name }));
}

const contextReading = {
  ...dailyNote.reading_projection,
  active: {
    ...dailyNote.reading_projection.active,
    revision_id: "00000000-0000-4000-8000-000000000013",
    sections: { ...dailyNote.reading_projection.active.sections, manifestation: "Trong chuyện giữa người với người, hãy để ý khoảng lặng trước câu trả lời." },
  },
};

/** The angle of the "Người" card: the canary of AC-LC-07. */
const ANGLE = "relationships";

/** Watches, from the first script of the page on, every place the angle could be left or sent. */
async function watchForAngle(page: Page) {
  const seen: Array<[string, string]> = [];
  let shared = 0;
  await page.exposeFunction("__angleSeen", (place: string, value: string) => {
    if (place === "shared image") shared += 1;
    seen.push([place, value]);
  });
  await page.addInitScript(() => {
    const note = (place: string, value: string) => void (window as unknown as { __angleSeen: (p: string, v: string) => void }).__angleSeen(place, value);
    // Writes are noted as they happen: a value removed again later still counts.
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the storage it was taken from
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) { note("storage", `${key}=${value}`); setItem.call(this, key, value); };
    for (const name of ["pushState", "replaceState"] as const) {
      const original = history[name].bind(history);
      history[name] = (state: unknown, unused: string, url?: string | URL | null) => {
        note("address", `${String(url ?? "")} ${JSON.stringify(state ?? null)}`);
        original(state, unused, url);
      };
    }
    // The share sheet of a phone, standing in: what it would receive, name and file content.
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        const files = await Promise.all((data.files ?? []).map(async (file) => `${file.name} ${await file.text()}`));
        note("shared image", JSON.stringify({ title: data.title, text: data.text, url: data.url, files }));
      },
    });
  });
  page.on("console", (message) => seen.push(["console", message.text()]));
  page.on("pageerror", (error) => seen.push(["error", `${error.message} ${error.stack ?? ""}`]));
  page.on("download", (download) => seen.push(["download name", download.suggestedFilename()]));
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    seen.push(["request address", `${request.url()} ${JSON.stringify(request.headers())}`]);
    // The one place the angle belongs: the body of the private POST of that reading.
    if (!(request.method() === "POST" && pathname === "/v1/daily-note/context")) seen.push(["request body", request.postData() ?? ""]);
  });
  return {
    shares: () => shared,
    /** The names of the places that hold the angle. */
    async found(): Promise<string[]> {
      const left = await page.evaluate(async () => {
        const out: Array<[string, string]> = [
          ["address", location.href],
          ["title", document.title],
          ["storage", JSON.stringify([{ ...localStorage }, { ...sessionStorage }])],
          ["cookie", document.cookie],
          ["window name", window.name],
          ["link", Array.from(document.querySelectorAll("a[href]")).map((link) => link.getAttribute("href")).join(" ")],
        ];
        for (const key of await caches.keys()) {
          const cache = await caches.open(key);
          for (const request of await cache.keys()) out.push(["cache storage", `${key} ${request.url} ${await (await cache.match(request))?.text()}`]);
        }
        for (const { name } of await indexedDB.databases()) {
          const db = await new Promise<IDBDatabase>((done) => { const open = indexedDB.open(name!); open.onsuccess = () => done(open.result); });
          for (const store of Array.from(db.objectStoreNames)) {
            const values = await new Promise<unknown[]>((done) => { const all = db.transaction(store).objectStore(store).getAll(); all.onsuccess = () => done(all.result); });
            out.push(["indexedDB", `${name} ${store} ${JSON.stringify(values)}`]);
          }
          db.close();
        }
        return out;
      });
      return Array.from(new Set([...seen, ...left].filter(([, value]) => value.includes(ANGLE)).map(([place]) => place)));
    },
  };
}

test("the real build shows no cards (AC-LC-02)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
  }
});

test.describe("with the flag on in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/lens-cards-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [lensCardsOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the flag and the copy modules").toBeGreaterThanOrEqual(2);
  });

  test("three labelled cards fit, one tap is one request, nothing is kept (AC-LC-01, 03, 04, 07, 09)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      let asked: string[] = [];
      await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
        asked.push(route.request().postData() ?? "");
        await route.fulfill({ status: 200, json: contextReading });
      });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(page.getByRole("region", { name: "Note hôm nay" })).toBeVisible();
      const group = cards(page);
      await expect(group).toBeVisible();
      await expect(group.getByRole("button")).toHaveText(["Nghỉ", "Người", "Việc"]);
      const layout = await page.evaluate(() => {
        const boxes = Array.from(document.querySelectorAll<HTMLElement>(".lens-cards__card")).map((el) => {
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height, right: r.right };
        });
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, boxes, vw: window.innerWidth };
      });
      expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      for (const box of layout.boxes) {
        expect(box.h, "44px target").toBeGreaterThanOrEqual(44);
        expect(box.w, "44px target").toBeGreaterThanOrEqual(44);
        expect(box.right, "inside the screen").toBeLessThanOrEqual(layout.vw);
      }
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-lens-cards-${width}.png`), animations: "disabled", scale: "css" });

      const before = await kept(page);
      const urlBefore = page.url();
      asked = [];
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      expect(asked, "one request, with the angle of the card").toHaveLength(1);
      expect(JSON.parse(asked[0] ?? "{}")).toMatchObject({ background_lens: "relationships" });
      expect(page.url(), "the angle is not in the address").toBe(urlBefore);
      const links = await page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map((link) => link.getAttribute("href") ?? ""));
      expect(links.filter((href) => /context=|relationships/.test(href)), "no link carries the angle (US-03 AC23)").toEqual([]);
      expect(await kept(page), "storage, cookie and window name unchanged").toBe(before);
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-angle-${width}.png`), animations: "disabled", scale: "css" });
      // The full note page still shows the angle, but gets it from memory: the address stays plain (#1367).
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).click();
      await expect(page.getByText(/khoảng lặng trước câu trả lời/).first()).toBeVisible();
      expect(new URL(page.url()).pathname + new URL(page.url()).search, "plain address on the note page").toBe("/note/today");
      expect(asked, "the note page asked for nothing more").toHaveLength(1);
      expect(await kept(page), "storage unchanged on the note page").toBe(before);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `note-angle-${width}.png`), animations: "disabled", scale: "css" });
      // Back on Trang chủ the angle is forgotten (a new visit starts on the automatic angle); choose it again
      // and go to the share card: the address stays plain there too and the card shows the chosen angle.
      await page.goBack();
      await expect(group).toBeVisible();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "false");
      asked = [];
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("link", { name: "Chia sẻ note" }).click();
      await expect(page.getByText("Chia sẻ thẻ").first()).toBeVisible();
      expect(new URL(page.url()).pathname + new URL(page.url()).search, "plain address on the card page").toBe("/card");
      await expect(page.getByRole("img", { name: /khoảng lặng trước câu trả lời/ }).first()).toBeVisible();
      expect(asked, "the card page asked for nothing more").toHaveLength(1);
      expect(await kept(page), "storage unchanged on the card page").toBe(before);
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `card-angle-${width}.png`), animations: "disabled", scale: "css" });
      await page.unroute(`${FLAG_ON_ORIGIN}/v1/daily-note/context`);
    }
  });

  test("the Nghỉ card hands out no small task and another card brings it back (AC-LC-05, 06)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, (route) => route.fulfill({ status: 200, json: contextReading }));
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const group = cards(page);
      const action = page.getByRole("complementary", { name: "Việc có thể thử hôm nay" });
      await expect(action).toContainText(OWN);
      await group.getByRole("button", { name: "Nghỉ" }).click();
      await expect(group.getByRole("button", { name: "Nghỉ" })).toHaveAttribute("aria-pressed", "true");
      await expect(action).toHaveCount(0);
      await expect(page.getByText(OWN)).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-rest-angle-${width}.png`), animations: "disabled", scale: "css" });
      await group.getByRole("button", { name: "Người" }).click();
      await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
      await expect(action).toContainText(OWN);
    }
  });

  test("a failed change keeps the note, says so, and a second tap tries again (AC-LC-04)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    await page.setViewportSize({ width: 360, height: 800 });
    let calls = 0;
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
      calls += 1;
      if (calls === 1) await route.fulfill({ status: 503, json: { code: "READING_UNAVAILABLE", message: "x" } });
      else await route.fulfill({ status: 200, json: contextReading });
    });
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    const group = cards(page);
    await group.getByRole("button", { name: "Việc" }).click();
    await expect(page.getByText("Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại.").first()).toBeVisible();
    await expect(group.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "false");
    await group.getByRole("button", { name: "Việc" }).click();
    await expect(group.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "true");
    expect(calls).toBe(2);
  });

  test("an angle that reads the same says so; not while asking, not after a failure, not when a word differs (AC-LC-04)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    const plain = dailyNote.reading_projection.active;
    const LINE = "Nhiều bạn cũng gặp chuyện này.";
    const same = { ...dailyNote.reading_projection, active: { ...plain, revision_id: "00000000-0000-4000-8000-000000000014" } };
    const oneLineMore = { ...same, active: { ...same.active, common_line: LINE } };
    let people: () => Promise<{ status: number; json: unknown }>;
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
      const { background_lens: lens } = route.request().postDataJSON() as { background_lens: string };
      await route.fulfill(lens === ANGLE ? await people() : { status: 200, json: same });
    });
    const group = cards(page);
    const sentence = page.getByText("Note hôm nay vốn đã theo góc này, nên lời vẫn vậy.");
    const card = (name: string) => group.getByRole("button", { name });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(group).toBeVisible();
      await expect(sentence).toHaveCount(0);

      await card("Việc").click();
      await expect(sentence).toBeVisible();
      await expect(card("Việc")).toHaveAttribute("aria-pressed", "true");
      const fit = await sentence.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return { left: box.left, right: box.right, vw: window.innerWidth, page: document.documentElement.scrollWidth, cut: el.scrollWidth - el.clientWidth };
      });
      expect(fit.left, `inside the screen at ${width}px`).toBeGreaterThanOrEqual(0);
      expect(fit.right, `inside the screen at ${width}px`).toBeLessThanOrEqual(fit.vw);
      expect(fit.page, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(fit.vw);
      expect(fit.cut, "no word cut").toBeLessThanOrEqual(0);
      await group.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-same-words-${width}.png`), animations: "disabled", scale: "css" });

      // Asking for another angle: the old answer is no longer said while this one runs, nor once it fails.
      let release = () => {};
      const held = new Promise<void>((done) => { release = done; });
      people = async () => { await held; return { status: 503, json: { code: "READING_UNAVAILABLE", message: "x" } }; };
      await card("Người").click();
      await expect(card("Người")).toHaveAttribute("aria-disabled", "true");
      await expect(sentence).toHaveCount(0);
      release();
      await expect(page.getByText("Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại.").first()).toBeVisible();
      await expect(sentence).toHaveCount(0);

      // It answers with one more line under the note, everything else the same: still not "the same words".
      people = () => Promise.resolve({ status: 200, json: oneLineMore });
      await card("Người").click();
      await expect(card("Người")).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText(LINE)).toBeVisible();
      await expect(sentence).toHaveCount(0);

      // Nghỉ takes the small task off the screen, so it does not claim nothing changed.
      await card("Nghỉ").click();
      await expect(card("Nghỉ")).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText(OWN)).toHaveCount(0);
      await expect(sentence).toHaveCount(0);
    }
  });

  // AC-LC-07: the chosen angle leaves no trace outside the private POST of that reading. A watcher
  // notes every place it could leave one; the second test leaks on purpose into each of those places
  // and expects each to be reported, so a clean result is not a blind one.
  test("canary: choosing a card leaks the angle nowhere but its own POST (AC-LC-07)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    const watch = await watchForAngle(page);
    let calls = 0;
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
      calls += 1;
      // The first try fails, so whatever the app says about an error is watched too.
      if (calls === 1) await route.fulfill({ status: 503, json: { code: "READING_UNAVAILABLE", message: "x" } });
      else await route.fulfill({ status: 200, json: contextReading });
    });
    // The private share link is made too: it names the revision, never the angle.
    const shareBodies: unknown[] = [];
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/${NOTE_ID}/share-artifacts`, async (route) => {
      shareBodies.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        json: {
          id: "share-test", daily_note_id: NOTE_ID, format: "story_9_16", public_path: "/s/synthetic",
          safe_snapshot: {}, created_at: "2026-09-02T00:00:00Z", expires_at: "2026-10-02T00:00:00Z",
        },
      });
    });
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    const group = cards(page);
    const people = group.getByRole("button", { name: "Người" });
    await people.click();
    await expect(page.getByText(/Chưa đổi được góc/).first()).toBeVisible();
    await people.click();
    await expect(people).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: /Đọc đầy đủ/ }).click();
    await expect(page.getByText(/khoảng lặng trước câu trả lời/).first()).toBeVisible();
    await page.goBack();
    await people.click();
    await expect(people).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "Chia sẻ note" }).click();
    await expect(page.getByRole("img", { name: /khoảng lặng trước câu trả lời/ }).first()).toBeVisible();
    const save = page.getByRole("button", { name: "Tải ảnh PNG" });
    await expect(save).toBeEnabled({ timeout: 20_000 });
    const download = page.waitForEvent("download");
    await save.click();
    await download;
    await page.getByRole("button", { name: "Chia sẻ thẻ" }).last().click();
    await expect.poll(() => watch.shares(), { message: "the share sheet got a file" }).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Tạo link riêng" }).click();
    await expect(page.getByRole("textbox", { name: "Link chia sẻ" })).toBeVisible();
    expect(shareBodies, "the link request names the revision shown and nothing about the angle").toEqual([
      { format: "story_9_16", revision_id: contextReading.active.revision_id },
    ]);
    // One refused and one answered; the tap after coming back asks again only if the angle was let go.
    expect(calls, "the reading was refused, then asked for again").toBeGreaterThanOrEqual(2);
    expect(await watch.found(), `places holding the angle (${testInfo.project.name})`).toEqual([]);
  });

  test("canary proof: a leak made on purpose is reported in every place watched (AC-LC-07)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    const watch = await watchForAngle(page);
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    await expect(cards(page)).toBeVisible();
    expect(await watch.found(), "nothing before the leak").toEqual([]);
    const download = page.waitForEvent("download");
    await page.evaluate(async (angle) => {
      history.replaceState(null, "", `/home?context=${angle}`);
      document.title = angle;
      localStorage.setItem("leak", angle);
      sessionStorage.setItem("leak", angle);
      document.cookie = `leak=${angle}; path=/; Secure`;
      window.name = angle;
      await (await caches.open("leak")).put("/leak", new Response(angle));
      await new Promise<void>((done, fail) => {
        const open = indexedDB.open("leak", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("leak").put(angle, "leak");
        open.onsuccess = () => { open.result.close(); done(); };
        open.onerror = () => fail(new Error(String(open.error)));
      });
      console.log(angle);
      setTimeout(() => { throw new Error(angle); }, 0);
      await fetch(`/leak?context=${angle}`);
      await fetch("/leak-body", { method: "POST", body: angle });
      document.body.insertAdjacentHTML("beforeend", `<a id="leak-link" href="/note/today?context=${angle}">x</a>`);
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(new Blob(["x"]));
      anchor.download = `${angle}.png`;
      document.body.append(anchor);
      anchor.click();
      await navigator.share({ files: [new File([`tEXt ${angle}`], "card.png", { type: "image/png" })] });
    }, ANGLE);
    await download;
    await expect.poll(async () => (await watch.found()).sort()).toEqual([
      "address", "cache storage", "console", "cookie", "download name", "error", "indexedDB", "link",
      "request address", "request body", "shared image", "storage", "title", "window name",
    ]);
  });

  // AC-LC-09: 320/360/390 px, text at 100% and 200%. The word of each card stays whole (a word broken
  // in the middle counts as cut text), nothing runs off the screen and every card keeps its 44 px.
  // The page text grows from the root size, as in situation-chip-width.spec.ts.
  for (const width of [320, 360, 390]) {
    for (const textSize of [100, 200]) {
      test(`at ${width}px with text at ${textSize}% nothing is cut (AC-LC-09)`, async ({ page }, testInfo) => {
        await serveFlagOnBuild(page, dist);
        mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
        await page.setViewportSize({ width, height: 800 });
        await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, (route) => route.fulfill({ status: 200, json: contextReading }));
        await page.goto(`${FLAG_ON_ORIGIN}/home`);
        const group = cards(page);
        await expect(group).toBeVisible();
        if (textSize !== 100) await page.addStyleTag({ content: `html { font-size: ${textSize}% !important; }` });
        await group.scrollIntoViewIfNeeded();
        const layout = await page.evaluate(() => {
          const block = document.querySelector<HTMLElement>(".lens-cards")!;
          const measure = (el: HTMLElement) => {
            const r = el.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(el);
            return {
              text: el.textContent ?? "", left: r.left, right: r.right, width: r.width, height: r.height,
              cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
              lines: range.getClientRects().length,
            };
          };
          return {
            vw: window.innerWidth,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            cards: Array.from(block.querySelectorAll<HTMLElement>(".lens-cards__card")).map(measure),
            words: Array.from(block.querySelectorAll<HTMLElement>(".lens-cards__card strong")).map(measure),
            sentences: Array.from(block.querySelectorAll<HTMLElement>("h2, p")).map(measure),
          };
        });
        await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `a11y-${width}-text-${textSize}.png`), animations: "disabled", scale: "css" });
        expect(layout.cards).toHaveLength(3);
        for (const card of layout.cards) {
          expect(card.width, `${card.text} wide`).toBeGreaterThanOrEqual(44);
          expect(card.height, `${card.text} tall`).toBeGreaterThanOrEqual(44);
        }
        for (const item of [...layout.cards, ...layout.sentences]) {
          expect.soft(item.cut, `"${item.text}" is cut`).toBe(false);
          expect.soft(item.left, `"${item.text}" starts on the screen`).toBeGreaterThanOrEqual(0);
          expect.soft(item.right, `"${item.text}" ends on the screen`).toBeLessThanOrEqual(layout.vw);
        }
        for (const word of layout.words) expect.soft(word.lines, `the word "${word.text}" is on one line`).toBe(1);
        expect(layout.overflow, "no horizontal scroll").toBeLessThanOrEqual(0);
      });
    }
  }

  test("keyboard: cards in reading order, visible focus, aria-pressed, focus stays on the chosen card (AC-LC-09)", async ({ page, browserName }) => {
    await serveFlagOnBuild(page, dist);
    await page.setViewportSize({ width: 360, height: 800 });
    // Made before the request exists: releasing early must not leave the answer hanging.
    let release: () => void = () => {};
    const released = new Promise<void>((done) => { release = done; });
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, async (route) => {
      await released;
      await route.fulfill({ status: 200, json: contextReading });
    });
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    const group = cards(page);
    await expect(group).toBeVisible();
    // Safari on a Mac moves between buttons with Option+Tab.
    const forward = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const back = browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab";
    for (let step = 0; step < 60; step += 1) {
      await page.keyboard.press(forward);
      if (await page.evaluate(() => Boolean(document.activeElement?.closest(".lens-cards")))) break;
    }
    const rest = group.getByRole("button", { name: "Nghỉ" });
    const people = group.getByRole("button", { name: /Người/ });
    const work = group.getByRole("button", { name: "Việc" });
    await expect(rest, "Tab enters the cards at the first one").toBeFocused();
    await page.keyboard.press(forward);
    await expect(people).toBeFocused();
    await page.keyboard.press(forward);
    await expect(work).toBeFocused();
    await page.keyboard.press(back);
    await expect(people).toBeFocused();
    const outline = await people.evaluate((el) => { const c = getComputedStyle(el); return { style: c.outlineStyle, width: parseFloat(c.outlineWidth) }; });
    expect(outline.style, "focus is visible").not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
    for (const button of await group.getByRole("button").all()) await expect(button).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Enter");
    await expect(people).toContainText("Đang đổi góc…");
    await expect(people, "focus stays on the card while it loads").toBeFocused();
    release();
    await expect(people).toHaveAttribute("aria-pressed", "true");
    await expect(people, "focus stays on the chosen card").toBeFocused();
    await page.keyboard.press(forward);
    await expect(work, "the next Tab goes on from there").toBeFocused();
  });

  test("reduced motion: choosing a card animates nothing (AC-LC-09, US-03 AC30)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route(`${FLAG_ON_ORIGIN}/v1/daily-note/context`, (route) => route.fulfill({ status: 200, json: contextReading }));
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    const group = cards(page);
    await group.getByRole("button", { name: "Người" }).click();
    await expect(group.getByRole("button", { name: "Người" })).toHaveAttribute("aria-pressed", "true");
    const moving = await page.evaluate(() => {
      const seconds = (value: string) => Math.max(...value.split(",").map((part) => parseFloat(part) || 0));
      return Array.from(document.querySelectorAll(".lens-cards, .lens-cards *")).filter((el) => {
        const c = getComputedStyle(el);
        return (c.animationName !== "none" && seconds(c.animationDuration) > 0.01) || seconds(c.transitionDuration) > 0.01;
      }).map((el) => el.className.toString() || el.tagName);
    });
    expect(moving).toEqual([]);
  });
});
