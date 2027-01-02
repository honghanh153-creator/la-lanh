import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// #1117 AC3/AC4: the cards a reader without an exact birth time sees (Home, Hôm nay, Bản đồ, the
// synthesis reading page and the overview reading) in the real browser at 360 and 390 px, for exact / approximate / unknown
// birth time and a missing birthplace. Checks reflow (no side scroll, nothing clipped), that the
// optional "add birth time" link and the buttons are reachable from the keyboard in reading order
// with a visible focus ring, 44px targets for buttons, and axe (WCAG 2.2 AA) with no violations.
// API answers are made up in this file (synthetic profiles only); no real birth data, no flags.
const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = resolve(WEB_ROOT, "../../docs/reviews/2026-12-12-no-birth-time-1117");
const NOTE_ID = "note-test";

type Precision = "exact" | "approximate" | "unknown";
type Profile = { key: string; precision: Precision; overview: "ready" | "locked"; supplement: Record<string, unknown>; cta: string };
const place = { place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh" };
const profiles: Profile[] = [
  { key: "exact", precision: "exact", overview: "ready", supplement: { birth_time_mode: "exact", time_precision: "exact", ...place }, cta: "" },
  { key: "approx", precision: "approximate", overview: "ready", supplement: { birth_time_mode: "approx_window", time_precision: "approximate", ...place }, cta: "Làm rõ giờ sinh" },
  { key: "unknown", precision: "unknown", overview: "locked", supplement: { birth_time_mode: "unknown", time_precision: null, place_display_name: null, timezone_id: null }, cta: "Thêm giờ & nơi sinh" },
  { key: "no-place", precision: "unknown", overview: "locked", supplement: { birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null }, cta: "Thêm nơi sinh" },
];

const active = { state: "active", onboarding_status: "completed", expires_at: "2100-01-01T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const reading = (precision: Precision, purpose: "daily_note" | "reading_detail" = "daily_note") => ({
  revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
  mode: precision === "unknown" ? "vibe_fallback" : "full_synthesis", purpose, tradition: "western", precision,
  sections: {
    hook: "Một câu mở của bản đọc.", thesis: "Một ý chính của bản đọc.",
    manifestation: "Ngoài đời có thể trông như một nhịp dừng.", transit: null, micro_action: "Chọn một việc nhỏ.",
  },
  evidence: { title: "Căn cứ trong lá số", claims: ["Sao Kim ở Song Tử"], framework_disclosure: "Khung diễn giải." },
  disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-09-07T00:00:00Z",
});
const projection = (precision: Precision, purpose: "daily_note" | "reading_detail") => ({
  scope_key: "a".repeat(64), available_update: null,
  aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
  active: reading(precision, purpose),
});
const dailyNote = (precision: Precision) => ({
  id: NOTE_ID, note_date: "2026-09-07", title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
  context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe", persona_label: "Mềm",
  persona_version: "v1", source_level: "date_only_sun", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null, created_at: "2026-09-07T00:00:00Z",
  reading_projection: projection(precision, "daily_note"),
});
const overview = (precision: Precision) => ({
  status: "ready", required_fields: [], houses_available: precision === "exact", time_precision: precision, bodies: [],
  reading_projection: projection(precision, "reading_detail"),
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

// #1201: the answer a profile without a stored time AND birthplace really gets (birth/service.py
// `chart_for_config` returns no chart; routes/insights.py answers `locked` naming both fields; the
// response has no reading and no projection). An unknown time and an exact time without a birthplace
// are both here; only exact and approximate times with a birthplace reach a ready overview.
const lockedOverview = { status: "locked", required_fields: ["birth_time", "birth_place"], reading: null, bodies: [], houses_available: false, time_precision: "unknown" };

let unmocked: string[] = [];
async function mockApi(page: Page, profile: Profile) {
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    switch (key) {
      case "GET /v1/session":
      case "POST /v1/session/renew": return json(active);
      case "GET /v1/daily-note": return json(dailyNote(profile.precision));
      case `GET /v1/daily-note/${NOTE_ID}/mood`: return json(null);
      case "GET /v1/daily-note/resonance": return json({ consented: false, feedback_count: 0, last_choice: null });
      case "GET /v1/daily-note/experiment": return json(null);
      case "GET /v1/saved-notes": return json([]);
      case "GET /v1/public/radar/consent-options":
        return json({ invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} });
      case "GET /v1/radar/weekly": return json({ version: "radar-weekly-v1", items: [] });
      case "GET /v1/month/status": return json({ available: false, month: "2026-09", presets: [] });
      case "GET /v1/birth-profile/supplement": return json({ profile_id: "profile-test", profile_level: 1, ...profile.supplement });
      case "GET /v1/insights/overview": return json(profile.overview === "locked" ? lockedOverview : overview(profile.precision));
      // No chart, no reading: the API answers 409 for the synthesis page (routes/insights.py).
      case "GET /v1/insights/readings/reading_detail": return profile.overview === "locked"
        ? json({ type: "about:blank", title: "x", status: 409, code: "READING_INPUT_INCOMPLETE" }, 409)
        : json(projection(profile.precision, "reading_detail"));
      case "GET /v1/week-note": return json({ type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" }, 404);
      default:
        unmocked.push(key);
        return json({ code: "E2E_UNMOCKED", path: key }, 503);
    }
  });
}

test.beforeEach(() => { unmocked = []; });
test.afterEach(() => { expect(unmocked, "API calls without a mock").toEqual([]); });

/** Runs in the page: side scroll, clipped text, content past the edge and 44px buttons. */
function layout() {
  const clipped = Array.from(document.querySelectorAll("main h1, main h2, main h3, main p, main li, main a, main button, main summary"))
    .filter((el) => !el.classList.contains("sr-only") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible")
    .map((el) => el.textContent?.trim().slice(0, 40) ?? "");
  // Decoration inside an overflow-clipping ancestor cannot cause side scroll or hide text; skip it.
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
  const small = Array.from(document.querySelectorAll("main button")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height < 44;
  }).map((el) => `${el.getAttribute("aria-label") ?? el.textContent?.trim() ?? ""} .${el.className} ${Math.round(el.getBoundingClientRect().height)}px`);
  return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped, beyond, small };
}

/** Every piece of text inside the card, folded panels included, in reading order. */
function cardWords(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    if (text) found.push(text);
  }
  return found;
}

/** The synthesis reading card, word for word: the served values in the frame of that precision. */
function synthesisCard(precision: Precision) {
  const served = reading(precision, "reading_detail");
  return [
    "Aura · Tổng hòa lá số", served.sections.hook, served.sections.thesis,
    "Ngoài đời có thể trông như…", served.sections.manifestation,
    "Bản đọc này dựa vào đâu?", "Chi tiết lá số", served.evidence.title, ...served.evidence.claims,
    served.evidence.framework_disclosure, "Lưu ý.", served.disclaimer,
  ];
}

/** Tab through the page: names in order, with the focus ring state of each stop. */
async function tabOrder(page: Page) {
  const stops: { name: string; top: number; index: number; ring: boolean }[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const ring = (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none";
      return { name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40), top: el.getBoundingClientRect().top + window.scrollY, index: Array.from(document.querySelectorAll("*")).indexOf(el), ring };
    });
    if (!stop) break;
    if (stops.some((s) => s.name === stop.name && s.top === stop.top)) break;
    stops.push(stop);
  }
  return stops;
}

const falseCertainty = /chắc chắn|nhất định|sẽ xảy ra|phải nhập|bắt buộc|bạn phải/i;
const houseOrAspect = /cung mọc|góc chiếu|nhà số|nhà \d|ascendant/i;

const screens = [
  { id: "home", path: "/home", ready: "Một câu mở của bản đọc." },
  { id: "today", path: "/note/today", ready: "Một câu mở của bản đọc." },
  { id: "insight", path: "/insights/overview?tradition=western", ready: "Cách bạn thương", locked: "Hiểu mình rõ hơn, từ lá số của bạn." },
  { id: "map", path: "/insights?tradition=western", ready: "Mở Lá đọc sâu", locked: "Hiểu mình rõ hơn, từ lá số của bạn." },
  { id: "synthesis", path: "/insights/synthesis?tradition=western", ready: "Một câu mở của bản đọc.", locked: "Bản đọc sâu chưa về kịp." },
] as const;

for (const profile of profiles) {
  for (const screen of screens) {
    test(`${screen.id} · ${profile.key}: reflow, focus, a11y at 360 and 390px (#1117 AC3/AC4)`, async ({ page, browserName }, testInfo) => {
      await mockApi(page, profile);
      mkdirSync(resolve(OUT_DIR, testInfo.project.name), { recursive: true });
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(screen.path);
        // For an unknown-time / no-birthplace profile, Bản đồ and the overview are the locked recovery
        // card (#1201) and the synthesis address has no reading to show.
        const locked = "locked" in screen && profile.overview === "locked";
        const lockedInsight = locked && screen.id !== "synthesis";
        await expect(page.getByText("locked" in screen && locked ? screen.locked : screen.ready).first()).toBeVisible();
        if (locked) await expect(page.getByText("Cách bạn thương")).toHaveCount(0);
        await page.waitForLoadState("networkidle");

        const found = await page.evaluate(layout);
        expect(found.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
        expect(found.beyond, `nothing past the viewport edge at ${width}px`).toEqual([]);
        expect(found.clipped, `no clipped text at ${width}px`).toEqual([]);
        expect(found.small, `buttons are 44px high at ${width}px`).toEqual([]);

        // AC3: the whole card, evidence panels open, before the text, axe and keyboard checks below.
        // Only a reading with a chart may say it rests on one. (Keep this before the Tab walk: a click
        // after it refocuses the window, and the app then re-checks the session and swallows the click.)
        if (screen.id === "today" || (screen.id === "synthesis" && !locked)) {
          for (const panel of [page.locator("details.reading-evidence"), page.locator("details.reading-evidence__technical")]) {
            await panel.locator(":scope > summary").click();
            await expect(panel).toHaveAttribute("open", "");
          }
          await expect(page.getByText("Sao Kim ở Song Tử")).toBeVisible();
          await expect(page.getByText("Note này dựa trên lá số gốc của bạn.")).toHaveCount(screen.id === "synthesis" || profile.precision === "unknown" ? 0 : 1);
          const opened = await page.evaluate(layout);
          expect({ ...opened, small: [] }, `opened panel fits at ${width}px`).toEqual({ overflow: 0, clipped: [], beyond: [], small: [] });
        }

        // AC3, the whole card against the payload on the synthesis page and Bản đồ.
        if (screen.id === "synthesis") {
          if (locked) await expect(page.locator("article")).toHaveCount(0);
          else expect(await page.locator("article.reading-content").evaluate(cardWords)).toEqual(synthesisCard(profile.precision));
        }
        if (screen.id === "map") {
          const served = reading(profile.precision, "reading_detail").sections;
          if (locked) {
            await expect(page.locator(".insight-synthesis, .insight-tile")).toHaveCount(0);
          } else {
            expect(await page.locator(".insight-synthesis").evaluate(cardWords)).toEqual(["Aura · Tổng hòa lá số", served.hook, served.thesis, "Mở Lá đọc sâu"]);
            expect(await page.locator(".insight-tile").evaluate(cardWords)).toEqual(["01", "Cách bạn thương", "Sao Kim ở Song Tử."]);
          }
          await expect(page.locator(".insight-precision-note")).toHaveCount(profile.precision === "approximate" ? 1 : 0);
        }

        const main = page.getByRole("main");
        await expect(main).not.toHaveText(falseCertainty);
        // Houses and aspects are only an exact-time reading, and only on the overview.
        // The locked card is checked on its own: the fixed tradition-switch label ("nhà · góc chiếu") names a method.
        if (lockedInsight) await expect(page.locator(".cosmic-state--locked")).not.toHaveText(houseOrAspect);
        // Bản đồ carries the same fixed switch, so its cards are checked one by one.
        else if (screen.id === "map") {
          for (const text of await page.locator(".insight-synthesis, .insight-precision-note, .insight-tile").allTextContents()) expect(text).not.toMatch(houseOrAspect);
        } else if (screen.id !== "insight" || profile.precision !== "exact") await expect(main).not.toHaveText(houseOrAspect);

        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(axe.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `axe at ${width}px`).toEqual([]);

        // The optional link is reachable by keyboard, in reading order, with a visible focus ring.
        // Safari's engine (WebKit) skips links on Tab unless the user changes a setting, so the
        // keyboard walk runs in the Chromium project; reflow, axe and screenshots run in both.
        if (browserName === "chromium") {
          const stops = await tabOrder(page);
          expect(stops.length, `something to tab to at ${width}px`).toBeGreaterThan(0);
          for (const stop of stops) expect(stop.ring, `"${stop.name}" shows a focus ring at ${width}px`).toBe(true);
          // WCAG 2.4.3: the order is the reading (DOM) order, with no positive tabindex to reorder it.
          // A dismiss "X" drawn at the top corner of a notice is last in its notice by design.
          expect(await page.locator("[tabindex]").evaluateAll((els) => els.filter((el) => Number(el.getAttribute("tabindex")) > 0).length), `no positive tabindex at ${width}px`).toBe(0);
          for (let i = 1; i < stops.length; i += 1) {
            expect(stops[i].index, `"${stops[i].name}" comes after "${stops[i - 1].name}" in the page at ${width}px`).toBeGreaterThan(stops[i - 1].index);
          }
          if (lockedInsight) {
            // The way forward is a link on the Tab path, never a gate (#1201).
            expect(stops.some((s) => s.name.startsWith(profile.cta)), `"${profile.cta}" is on the tab path at ${width}px`).toBe(true);
            await expect(page.locator(".cosmic-state--locked").getByRole("link", { name: profile.cta })).toHaveAttribute("href", "/birth-time");
          } else if (locked) {
            expect(stops.some((s) => s.name === "Thử lại"), `retry is on the tab path at ${width}px`).toBe(true);
            expect(stops.some((s) => s.name === "Quay lại Bản đồ Lá"), `way back is on the tab path at ${width}px`).toBe(true);
          } else if (screen.id === "insight" || screen.id === "map") {
            expect(stops.some((s) => s.name === "Thêm vào nhé"), `optional link on the tab path at ${width}px`).toBe(profile.precision !== "exact");
          } else if (screen.id === "home" && profile.cta) {
            expect(stops.some((s) => s.name.startsWith(profile.cta)), `"${profile.cta}" is on the tab path at ${width}px`).toBe(true);
          }
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        }

        if (browserName === "webkit") {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${screen.id}-${profile.key}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
        }
      }
    });
  }
}
