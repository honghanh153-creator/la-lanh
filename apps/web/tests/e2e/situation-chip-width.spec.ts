import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1084 (fix-forward of #1080, task #706): the chip "Mình đang…" in the real browser at 360 and
// 390 px. The chip ships OFF (situation/flag.ts) and this file never turns it on in the app: it
// checks the real build has no chip, then makes its own throwaway build in test-results where only
// the flag module reads `true`, serves it on a made-up origin through page.route, and checks the
// chip there: 44px targets, no horizontal scroll, keyboard, and nothing sent, stored or put in the
// link while it is used. Synthetic data only.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "test-results/situation-chip");
const FLAG_ON_ORIGIN = "http://situation-chip-on.e2e.invalid";
const SECURE_ORIGIN = "http://localhost:4599";
const NOTE_ID = "note-test";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";
// The longest sentence the contract allows (120 characters) must still wrap inside the card.
const LIGHT = "Rót một ly nước, ngồi xuống ghế gần nhất, uống chậm từng ngụm và nhìn ra cửa sổ cho tới khi thấy vai mình thả lỏng hơn.";
const SLOW = "Đợi mười phút rồi mới gửi câu trả lời đang gõ dở, trong lúc đó đặt điện thoại úp xuống bàn và thở chậm năm hơi thật sâu.";
const CLEAR = "Viết ra giấy đúng một việc cần xong trước trưa hôm nay, gạch đầu dòng bước đầu tiên của nó rồi bắt tay làm bước đó ngay.";
const cues = { observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };
// The saved mood the server returns in this test (Home then shows the lighter action, #701).
const savedMood = "Đuối";

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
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
      experiment: { action_key: "d".repeat(64), action: OWN, ...cues },
      lighter_action: { action: LIGHT, weight: "light", experiment: { action_key: "e".repeat(64), action: LIGHT, ...cues } },
      slow_action: { action: SLOW, weight: "slow", experiment: { action_key: "f".repeat(64), action: SLOW, ...cues } },
      clear_action: { action: CLEAR, weight: "clear", experiment: { action_key: "c".repeat(64), action: CLEAR, ...cues } },
      evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-02T00:00:00Z",
    },
  },
};

// US-21 AC15: the same pack every reader gets; the device picks by its own chip choice.
const VARIANT = {
  hook: "Khi hồ sơ gửi đi mà chưa ai trả lời bạn.",
  manifestation: "Bạn đã gửi vài nơi và chưa có hồi âm, nên cứ mở lại bản hồ sơ để tìm chỗ chưa ổn.",
  micro_action: "Chọn một chỗ trong hồ sơ để sửa lại cho lần nộp tiếp theo.",
};
let packOn = false;
function dailyNoteForTest() {
  if (!packOn) return dailyNote;
  const reading = dailyNote.reading_projection.active;
  return {
    ...dailyNote,
    reading_projection: { ...dailyNote.reading_projection, active: { ...reading, situation_variants: { job_search: VARIANT } } },
  };
}

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: dailyNoteForTest() };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: NOTE_ID, mood: savedMood, checked_in_at: "2026-09-02T01:00:00Z" } };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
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
    // The full note offers the week note; none is ready here.
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}

let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  packOn = false;
  // Context-wide, so a second tab of the same test shares the mocks.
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

// #1122 (AC1): what the chip value must not reach. Marks are the four labels, their slugs and the
// eight story headlines, each also without diacritics and URL-encoded.
const stripMarks = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
function chipMarks(): string[] {
  // Copied from src/features/home/situation/situations.ts (this file's tsconfig cannot import src):
  // four labels, their slugs and the eight story headlines.
  const base = [
    "Đang tìm việc", "job_search", "Vừa học vừa làm", "study_and_work", "Tiền đang eo hẹp", "money_tight",
    "Áp lực từ gia đình", "family_pressure",
    "Khi gần hạn nộp mà bạn vẫn sửa hồ sơ.", "Khi hồ sơ gửi đi chưa có hồi âm.",
    "Khi được đề nghị đổi ca trùng giờ học.", "Khi mệt sau ca, bài còn nhiều phần.",
    "Khi người khác có máy mới, bạn thấy máy mình cũ.", "Khi nhóm lớp chốt đặt áo lớp, bạn vẫn chưa hiểu.",
    "Khi gia đình muốn bạn học thêm, bạn đã nhận lời.", "Khi gia đình nhờ kèm em học giữa tuần thi.",
  ];
  const all = base.flatMap((mark) => [mark, stripMarks(mark), encodeURIComponent(mark), encodeURIComponent(stripMarks(mark))]);
  return Array.from(new Set(all)).map((mark) => mark.toLowerCase());
}
/** Names of the surfaces whose text holds a mark (names only, never the text). */
function surfacesWithMarks(surfaces: Record<string, string>): string[] {
  const marks = chipMarks();
  return Object.entries(surfaces).filter(([name]) => name !== "situationKey").filter(([, text]) => marks.some((mark) => text.toLowerCase().includes(mark))).map(([name]) => name);
}
/** Reads every place the page can keep something, as text, without writing anything. */
async function readKept(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const cacheEntries: string[] = [];
    for (const name of await caches.keys()) {
      cacheEntries.push(name);
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const headers: string[] = [];
        request.headers.forEach((value, key) => headers.push(`${key}: ${value}`));
        cacheEntries.push(request.url, headers.join("\n"));
        const response = await cache.match(request);
        if (response) cacheEntries.push(await response.clone().text());
      }
    }
    const idb = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [];
    const workers = await navigator.serviceWorker.getRegistrations();
    return {
      url: location.href, referrer: document.referrer, title: document.title, cookie: document.cookie,
      // #707: the one device-local key the chip may write is read on its own (its shape is asserted in
      // the test); every other localStorage key is scanned for chip values like before.
      situationKey: localStorage.getItem("la-lanh-situation-chip-v1") ?? "",
      localStorage: JSON.stringify(Object.fromEntries(Object.entries({ ...localStorage }).filter(([key]) => key !== "la-lanh-situation-chip-v1"))), sessionStorage: JSON.stringify({ ...sessionStorage }),
      cacheApi: cacheEntries.join("\n"), indexedDbNames: JSON.stringify(idb.map((db) => db.name)),
      serviceWorkers: JSON.stringify(workers.map((worker) => worker.scope)), windowName: window.name,
      historyState: JSON.stringify(window.history.state ?? null),
    };
  });
}

const LEGEND = "Mình đang…";
const LABELS = ["Đang tìm việc", "Vừa học vừa làm", "Tiền đang eo hẹp", "Áp lực từ gia đình"];
const CLEAR_LABEL = "Bỏ chọn";
// #707 AC2: the two sentences in shared/config/situationChipNotes.ts (this file cannot import src).
const NOTICE = "Lá nhớ lựa chọn này trên máy bạn. Bấm Bỏ chọn là xoá.";
const PRIVACY_NOTE_START = "Lá nhớ lựa chọn trong mục Mình đang… ngay trên máy này";

const LABEL_IDS: Record<string, string> = {
  "Đang tìm việc": "job_search",
  "Vừa học vừa làm": "study_and_work",
  "Tiền đang eo hẹp": "money_tight",
  "Áp lực từ gia đình": "family_pressure",
};

/** Vite plugin for the throwaway build only: the flag module answers `true`. Counts its use. */
function chipOnForThisTest(hits: { count: number }): Plugin {
  return {
    name: "e2e-situation-chip-on",
    enforce: "pre",
    load(id) {
      if (!id.replace(/\\/g, "/").endsWith("/src/features/home/situation/flag.ts")) return null;
      hits.count += 1;
      return "export const SITUATION_CHIP_ON = true;\n";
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

/** Everything a page could leave behind or send while the chip is used. */
async function trace(page: Page) {
  return {
    url: page.url(),
    title: await page.title(),
    // Keys sorted: adding and removing the one device key (#707) may reorder the others in Web Storage.
    storage: await page.evaluate(() => {
      const sorted = (store: Storage) => Object.fromEntries(Object.entries({ ...store }).sort(([a], [b]) => a.localeCompare(b)));
      return JSON.stringify({ local: sorted(localStorage), session: sorted(sessionStorage), cookie: document.cookie });
    }),
    history: await page.evaluate(() => window.history.length),
  };
}

/**
 * With the chip in the middle of the screen, each button and the open story stay inside the
 * viewport, unclipped and not under the fixed tab bar, with 44px targets; no side scroll.
 */
async function expectFits(page: Page, width: number) {
  const layout = await page.evaluate(() => {
    const chip = document.querySelector(".situation-chip")!;
    chip.scrollIntoView({ block: "center", behavior: "instant" });
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        text: el.textContent?.trim() ?? "", left: r.left, right: r.right, height: r.height,
        clipped: el.scrollWidth > el.clientWidth, covered: !(hit && (hit === el || el.contains(hit))),
      };
    };
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      vw: window.innerWidth,
      chip: box(chip),
      buttons: Array.from(chip.querySelectorAll("button")).map(box),
      story: Array.from(chip.querySelectorAll(".situation-chip__story h3, .situation-chip__story p")).map(box),
    };
  });
  expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
  for (const item of [layout.chip, ...layout.buttons, ...layout.story]) {
    expect(item.left, `"${item.text}" left edge at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(item.right, `"${item.text}" right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
    expect(item.clipped, `"${item.text}" is not clipped at ${width}px`).toBe(false);
  }
  for (const button of layout.buttons) {
    expect(button.height, `"${button.text}" is a 44px target at ${width}px`).toBeGreaterThanOrEqual(44);
    expect(button.covered, `"${button.text}" is not under another element at ${width}px`).toBe(false);
  }
}

test("the real build keeps the chip off at 360 and 390px (AC2)", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("button", { name: "Đọc đầy đủ" }).or(page.getByRole("link", { name: "Đọc đầy đủ" })).first()).toBeVisible();
    await expect(page.getByRole("group", { name: LEGEND })).toHaveCount(0);
    for (const label of LABELS) await expect(page.getByRole("button", { name: label })).toHaveCount(0);
    await expect(page.getByText(NOTICE)).toHaveCount(0);
    // #707 AC2: no chip, so /privacy does not say Lá remembers a choice.
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Lá Lành dùng dữ liệu thế nào?" })).toBeVisible();
    await expect(page.getByText(PRIVACY_NOTE_START)).toHaveCount(0);
  }
});

test("the real build ignores a variant pack while the chip is off: the plain card at 360 and 390px (US-21 AC15)", async ({ page }) => {
  packOn = true;
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/home");
    await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toBeVisible();
    await expect(page.getByText(VARIANT.manifestation)).toHaveCount(0);
    await expect(page.getByRole("group", { name: LEGEND })).toHaveCount(0);
  }
});

test.describe("with the flag on in a throwaway build", () => {
  let dist = "";

  // Playwright passes fixtures first; this hook uses none.
  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    testInfo.setTimeout(240_000);
    dist = resolve(WEB_ROOT, "test-results/situation-chip-build", testInfo.project.name);
    const hits = { count: 0 };
    await build({
      root: WEB_ROOT,
      configFile: resolve(WEB_ROOT, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: [chipOnForThisTest(hits)],
      build: { outDir: dist, emptyOutDir: true },
    });
    expect(hits.count, "the throwaway build read the flag module").toBeGreaterThan(0);
  });

  test("the chip fits at 360 and 390px, works from the keyboard and sends, stores or links nothing (AC1, AC5, #690)", async ({ page }, testInfo) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });

    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const group = page.getByRole("group", { name: LEGEND });
      await expect(group).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectFits(page, width);
      await page.locator(".situation-chip").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-${width}-chip.png`), animations: "disabled", scale: "css" });
      const before = { requests: requests.length, ...(await trace(page)) };

      // Keyboard: Enter and Space choose; one choice at a time; the story is announced politely.
      for (let index = 0; index < LABELS.length; index += 1) {
        const label = LABELS[index];
        const button = group.getByRole("button", { name: label });
        await button.focus();
        await page.keyboard.press(index % 2 === 0 ? "Enter" : " ");
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(group.locator('[aria-pressed="true"]')).toHaveCount(1);
        await expect(page.locator(".situation-chip [aria-live=polite] h3")).toBeVisible();
        await expectFits(page, width);
        if (index === 0) {
          await page.locator(".situation-chip").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-${width}-chip-story.png`), animations: "disabled", scale: "css" });
        }
      }
      await page.getByRole("button", { name: CLEAR_LABEL }).click();
      await expect(group.getByRole("button", { name: LABELS[3] })).toBeFocused();
      await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
      await page.waitForTimeout(300);

      expect(requests.slice(before.requests), `requests while the chip was used at ${width}px`).toEqual([]);
      expect({ requests: requests.length, ...(await trace(page)) }, `url, title, storage and history at ${width}px`).toEqual(before);
    }
  });

  test("the chip and /privacy say the choice is remembered on this device, at 360 and 390px (#707 AC2)", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist);
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(page.locator(".situation-chip").getByText(NOTICE)).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectFits(page, width);
      await page.locator(".situation-chip").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `notice-${width}-chip.png`), animations: "disabled", scale: "css" });

      await page.goto(`${FLAG_ON_ORIGIN}/privacy`);
      const note = page.getByText(PRIVACY_NOTE_START);
      await note.scrollIntoViewIfNeeded();
      await expect(note).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `no horizontal scroll on /privacy at ${width}px`).toBeLessThanOrEqual(0);
      await page.locator("article", { has: note }).screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `notice-${width}-privacy.png`), animations: "disabled", scale: "css" });
    }
  });

  for (const width of [360, 390]) {
    test(`a chosen situation swaps the note's own words; fits at ${width}px; Bỏ chọn restores them; nothing is sent (US-21 AC15, AC18)`, async ({ page }, testInfo) => {
      packOn = true;
      const requests: string[] = [];
      page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
      await serveFlagOnBuild(page, dist);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });

      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const group = page.getByRole("group", { name: LEGEND });
      await expect(group).toBeVisible();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.locator(".home-daily-signal").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-${width}-note-plain.png`), animations: "disabled", scale: "css" });
      const before = { requests: requests.length, ...(await trace(page)) };

      // A choice the pack has no words for leaves the note alone.
      await group.getByRole("button", { name: LABELS[1] }).click();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toBeVisible();
      await group.getByRole("button", { name: LABELS[1] }).click();

      await group.getByRole("button", { name: LABELS[0] }).click();
      await expect(page.getByRole("heading", { name: VARIANT.hook })).toBeVisible();
      await expect(page.getByText(VARIANT.manifestation)).toBeVisible();
      // The saved mood here is Đuối, so the lighter action is first; the card's own action, now the
      // variant's, is one press away.
      await page.getByRole("button", { name: "Xem việc ban đầu" }).click();
      await expect(page.getByText(VARIANT.micro_action)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toHaveCount(0);
      // The words are in the note; the chip's own story card repeats nothing, Bỏ chọn stays.
      await expect(page.locator(".situation-chip [aria-live=polite] h3")).toHaveCount(0);
      const layout = await page.evaluate(() => {
        const signal = document.querySelector(".home-daily-signal")!;
        const items = Array.from(signal.querySelectorAll("h2, p")).map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent?.trim().slice(0, 30) ?? "", left: r.left, right: r.right, clipped: el.scrollWidth > el.clientWidth };
        });
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, items };
      });
      expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
      for (const item of layout.items) {
        expect(item.left, `"${item.text}" left edge at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(item.right, `"${item.text}" right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
        expect(item.clipped, `"${item.text}" is not clipped at ${width}px`).toBe(false);
      }
      await page.locator(".home-daily-signal").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `home-${width}-note-variant.png`), animations: "disabled", scale: "css" });

      await page.getByRole("button", { name: CLEAR_LABEL }).click();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toBeVisible();
      await expect(page.getByText(VARIANT.manifestation)).toHaveCount(0);
      await page.waitForTimeout(300);

      expect(requests.slice(before.requests), `requests while the choice was used at ${width}px`).toEqual([]);
      expect({ requests: requests.length, ...(await trace(page)) }, `url, title, storage and history at ${width}px`).toEqual(before);
    });
  }

  for (const width of [360, 390]) {
    test(`the full note keeps the chosen variant; fits at ${width}px; Bỏ chọn then reopening shows the plain note (US-21 AC15)`, async ({ page }, testInfo) => {
      packOn = true;
      await serveFlagOnBuild(page, dist);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });

      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      const group = page.getByRole("group", { name: LEGEND });
      await expect(group).toBeVisible();
      await page.waitForLoadState("networkidle");
      await group.getByRole("button", { name: LABELS[0] }).click();
      await expect(page.getByRole("heading", { name: VARIANT.hook })).toBeVisible();

      // The link is a client-side navigation: the choice is read again from this device, not from the address.
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).first().click();
      await expect(page).toHaveURL(/\/note\/today$/);
      await expect(page.getByRole("heading", { level: 1, name: VARIANT.hook })).toBeVisible();
      await expect(page.getByText(VARIANT.manifestation)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toHaveCount(0);
      const layout = await page.evaluate(() => {
        const items = Array.from(document.querySelectorAll(".note-detail-page h1, .note-detail-page p")).map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent?.trim().slice(0, 30) ?? "", left: r.left, right: r.right, clipped: el.scrollWidth > el.clientWidth };
        });
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, items };
      });
      expect(layout.overflow, `no horizontal scroll on the full note at ${width}px`).toBeLessThanOrEqual(0);
      for (const item of layout.items) {
        expect(item.left, `"${item.text}" left edge at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(item.right, `"${item.text}" right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
        expect(item.clipped, `"${item.text}" is not clipped at ${width}px`).toBe(false);
      }
      await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `note-${width}-variant.png`), animations: "disabled", scale: "css" });

      // Forget on Home, open the full note again: the plain words.
      await page.goto(`${FLAG_ON_ORIGIN}/home`);
      await expect(page.getByRole("group", { name: LEGEND })).toBeVisible();
      await page.getByRole("button", { name: CLEAR_LABEL }).click();
      await expect(page.getByRole("heading", { name: "Đừng biến mình thành deadline." })).toBeVisible();
      await page.getByRole("link", { name: /Đọc đầy đủ/ }).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Đừng biến mình thành deadline." })).toBeVisible();
      await expect(page.getByText(VARIANT.manifestation)).toHaveCount(0);
    });
  }

  test("no chip value reaches a request, header, log, error, URL, storage, Cache or IndexedDB; a planted mark is caught (#1122 AC1)", async ({ page }) => {
    const sent: string[] = [];
    const logs: string[] = [];
    let chipUsed = false;
    page.on("request", (request) => {
      if (chipUsed) sent.push(JSON.stringify([request.method(), request.url(), request.headers(), request.postData()]));
    });
    page.on("console", (message) => { if (chipUsed) logs.push(message.text()); });
    page.on("pageerror", (error) => { if (chipUsed) logs.push(String(error)); });
    // A secure origin (localhost, served only through page.route) so Cache API and service workers exist to be read.
    await serveFlagOnBuild(page, dist, SECURE_ORIGIN);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`${SECURE_ORIGIN}/home`);
    const group = page.getByRole("group", { name: LEGEND });
    await expect(group).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(surfacesWithMarks(await readKept(page)), "marks on the page before the chip is used").toEqual([]);

    chipUsed = true;
    for (const label of LABELS) {
      await group.getByRole("button", { name: label }).click();
      await expect(page.locator(".situation-chip [aria-live=polite] h3")).toBeVisible();
      // Inspected after EVERY selection, while the value is chosen, not only after it is cleared (#1171).
      expect(surfacesWithMarks(await readKept(page)), `surfaces while "${label}" is chosen`).toEqual([]);
      // #707: remembered on the device as the closed id only, tied to the session, nothing else.
      // Wait for THIS choice, not just any earlier one: from the second option on the key is already set.
      await expect.poll(async () => (await readKept(page)).situationKey, "the choice is remembered on the device").toContain(LABEL_IDS[label]);
      const record = JSON.parse((await readKept(page)).situationKey) as Record<string, unknown>;
      expect(Object.keys(record).sort(), "only version, scope and the closed id").toEqual(["scope", "situation", "v"]);
      expect(record.situation).toBe(LABEL_IDS[label]);
    }
    await page.getByRole("button", { name: CLEAR_LABEL }).click();
    await expect.poll(async () => (await readKept(page)).situationKey, "Bỏ chọn deletes it at once").toBe("");
    const kept = await readKept(page);
    expect(surfacesWithMarks(kept), "surfaces holding a chip value").toEqual([]);
    expect(surfacesWithMarks({ requests: sent.join("\n"), logs: logs.join("\n") }), "requests or logs holding a chip value").toEqual([]);
    expect(sent, "requests while the chip was used").toEqual([]);
    expect(kept.indexedDbNames, "IndexedDB stays unused").toBe("[]");
    expect(kept.serviceWorkers, "no service worker").toBe("[]");

    // After a reload the chip is back to nothing chosen and the page still holds no value.
    await group.getByRole("button", { name: LABELS[1] }).click();
    // The device write is asynchronous (Web Lock, then localStorage): wait for it before the reload, as above.
    await expect.poll(async () => (await readKept(page)).situationKey, "the choice is remembered before the reload").not.toBe("");
    expect((JSON.parse((await readKept(page)).situationKey) as { situation?: unknown }).situation, "the closed id of the chosen option").toBe(LABEL_IDS[LABELS[1]]);
    await page.reload();
    await expect(group).toBeVisible();
    // #707: the choice is still there after the reload, and still nowhere but the one device key.
    await expect(group.getByRole("button", { name: LABELS[1] })).toHaveAttribute("aria-pressed", "true");
    expect(surfacesWithMarks(await readKept(page)), "surfaces after reload").toEqual([]);
    await page.getByRole("button", { name: CLEAR_LABEL }).click();
    await expect.poll(async () => (await readKept(page)).situationKey).toBe("");

    // Negative control: the scanner turns red when a value is planted.
    await page.evaluate(() => { sessionStorage.setItem("planted", "Đang tìm việc"); });
    expect(surfacesWithMarks(await readKept(page))).toEqual(["sessionStorage"]);
    expect(surfacesWithMarks({ requests: "GET /v1/x?situation=job_search" })).toEqual(["requests"]);
    expect(surfacesWithMarks({ logs: "Dang%20tim%20viec" })).toEqual(["logs"]);
    await page.evaluate(() => sessionStorage.clear());

    // Negative control for the lifecycle (#1171): a value written to window.name on select and reset on
    // deselect leaves nothing after the clear, so only a check made while chosen can see it.
    await page.evaluate(() => {
      document.addEventListener("click", (event) => {
        const text = (event.target as HTMLElement).closest("button")?.textContent ?? "";
        window.name = text.includes("Bỏ chọn") ? "" : text.includes("Vừa học") ? "study_and_work" : window.name;
      }, true);
    });
    await group.getByRole("button", { name: LABELS[1] }).click();
    expect(surfacesWithMarks(await readKept(page)), "the planted window.name write is caught while chosen").toEqual(["windowName"]);
    await page.getByRole("button", { name: CLEAR_LABEL }).click();
    expect(surfacesWithMarks(await readKept(page)), "after the clear the planted write is gone, as the old check saw it").toEqual([]);
    await page.evaluate(() => { window.name = ""; });
  });

  // #707 review r1 (P1): a tab opened later with the same cookie has an empty sessionStorage (no
  // epoch yet); the remembered choice must survive that, and a deleted one must not come back.
  test("a new tab with the same cookie and an empty sessionStorage keeps the choice; Bỏ chọn in one tab empties the other", async ({ page }, testInfo) => {
    await serveFlagOnBuild(page, dist, SECURE_ORIGIN);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`${SECURE_ORIGIN}/home`);
    const group = page.getByRole("group", { name: LEGEND });
    await group.getByRole("button", { name: LABELS[2] }).click();
    await expect.poll(async () => (await readKept(page)).situationKey).not.toBe("");

    const second = await page.context().newPage();
    await serveFlagOnBuild(second, dist, SECURE_ORIGIN);
    await second.setViewportSize({ width: 390, height: 800 });
    await second.goto(`${SECURE_ORIGIN}/home`);
    const secondGroup = second.getByRole("group", { name: LEGEND });
    await expect(secondGroup).toBeVisible();
    await expect(secondGroup.getByRole("button", { name: LABELS[2] })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await readKept(second)).situationKey, "the cold start did not erase it").not.toBe("");

    // Evidence of this revision (docs/reviews/2026-12-15-situation-chip-707-r1): restored after a
    // new tab opens, then a refused removal that keeps the choice visible with the approved sentence.
    mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
    for (const width of [390, 360]) {
      await second.setViewportSize({ width, height: 800 });
      await expect(secondGroup.getByRole("button", { name: LABELS[2] })).toHaveAttribute("aria-pressed", "true");
      await second.locator(".situation-chip").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `r1-${width}-restored-in-new-tab.png`), animations: "disabled", scale: "css" });
    }
    await second.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- kept only to be put back, always called on Storage
      (window as unknown as { __remove: typeof Storage.prototype.removeItem }).__remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = () => { throw new Error("refused"); };
    });
    for (const width of [390, 360]) {
      await second.setViewportSize({ width, height: 800 });
      await second.getByRole("button", { name: CLEAR_LABEL }).click();
      await expect(second.getByRole("alert")).toBeVisible();
      await expect(secondGroup.getByRole("button", { name: LABELS[2] })).toHaveAttribute("aria-pressed", "true");
      await second.locator(".situation-chip").screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `r1-${width}-removal-refused.png`), animations: "disabled", scale: "css" });
    }
    await second.evaluate(() => {
      Storage.prototype.removeItem = (window as unknown as { __remove: typeof Storage.prototype.removeItem }).__remove;
    });

    // The other tab forgets: the first tab follows without a reload.
    await second.getByRole("button", { name: CLEAR_LABEL }).click();
    await expect.poll(async () => (await readKept(second)).situationKey).toBe("");
    await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
    await second.close();
  });

  test("at 320px with text at 200% the chip still fits with 44px targets (US-03 AC30)", async ({ page }) => {
    await serveFlagOnBuild(page, dist);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`${FLAG_ON_ORIGIN}/home`);
    await expect(page.getByRole("group", { name: LEGEND })).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.getByRole("group", { name: LEGEND }).getByRole("button", { name: LABELS[0] }).click();
    await expect(page.locator(".situation-chip [aria-live=polite] h3")).toBeVisible();
    // At 200% text the card is taller than the screen, so each button is scrolled into view before it is measured.
    const layout = await page.evaluate(() => {
      const chip = document.querySelector(".situation-chip")!;
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        vw: window.innerWidth,
        buttons: Array.from(chip.querySelectorAll("button")).map((el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { text: el.textContent?.trim() ?? "", left: r.left, right: r.right, height: r.height, clipped: el.scrollWidth > el.clientWidth, covered: !(hit && (hit === el || el.contains(hit))) };
        }),
      };
    });
    expect(layout.overflow, "no horizontal scroll at 320px, text 200%").toBeLessThanOrEqual(0);
    expect(layout.buttons.length).toBeGreaterThanOrEqual(5);
    for (const button of layout.buttons) {
      expect(button.left, `"${button.text}" left`).toBeGreaterThanOrEqual(0);
      expect(button.right, `"${button.text}" right`).toBeLessThanOrEqual(layout.vw);
      expect(button.height, `"${button.text}" height`).toBeGreaterThanOrEqual(44);
      expect(button.clipped, `"${button.text}" clipped`).toBe(false);
      expect(button.covered, `"${button.text}" covered`).toBe(false);
    }
  });
});
