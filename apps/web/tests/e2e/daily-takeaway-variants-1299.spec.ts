import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

// #1299 (US-21 AC03 extension), G2 evidence: the explanation of a Daily card now comes from seven
// takeaways per issue (direct and Roast), one per appearance. Each of the 14 sentences of one issue
// must show whole on the note page at 360 and 390px (no side scroll, nothing clipped), and the page
// keeps its loading and error states: "Lá đang mở bản đọc…" while the card loads, and "Chưa mở được
// note." with a 44px "Thử lại" that brings the card back. The sentences are read from the copy
// registry (pending there until Codex approves them); the placement sentence and the profile are
// made up here. Synthetic data only, no flags.
const HERE = dirname(fileURLToPath(import.meta.url));
const REGISTRY = resolve(HERE, "../../../api/app/domains/content/copy_registry.json");
const OUT_DIR = resolve(HERE, "../../../../docs/reviews/2026-12-23-takeaway-variants-1299");
mkdirSync(OUT_DIR, { recursive: true });

const NOTE_ID = "note-test";
const ISSUE = "missing-context";
const PLACEMENT = "Mặt Trời của bạn ở Song Tử, nên bạn hay nghĩ thêm một lớp trước khi đáp.";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";

const entries: { id: string; text: string }[] = JSON.parse(readFileSync(REGISTRY, "utf-8")).entries;
const textOf = (id: string): string => {
  const found = entries.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing registry entry ${id}`);
  return found.text;
};
// Number 01 is the takeaway written in code; the registry holds 02 to 07, direct and Roast.
const NUMBERS = [2, 3, 4, 5, 6, 7] as const;
const VOICES = [
  { voice: "direct", prefix: "takeaway.daily." },
  { voice: "roast", prefix: "takeaway.roast." },
] as const;

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
const cues = { observation: "Bạn thấy rõ hơn chưa?", permission: "Không hợp thì bỏ qua." };
const dailyNote = (thesis: string) => ({
  id: NOTE_ID, note_date: "2026-12-23", title: "Bạn đọc chữ, chưa đọc được tâm trạng.",
  body: thesis, full_body: thesis,
  context_label: "Bản cũ", content_version: "daily-note-v1", persona_mode: "aura", persona_label: "Mềm",
  persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
  fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null,
  created_at: "2026-12-23T00:00:00Z",
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "exact",
      sections: {
        hook: "Bạn đọc chữ, chưa đọc được tâm trạng.", thesis,
        manifestation: "Ngoài đời có thể trông như việc bạn đoán người kia đang giận.",
        transit: null, micro_action: OWN,
      },
      experiment: { action_key: "d".repeat(64), action: OWN, ...cues },
      evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-12-23T00:00:00Z",
    },
  },
});

let thesis = "";
let mode: "ok" | "error" | "slow" = "ok";
let unmocked: string[] = [];

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return mode === "error"
        ? { status: 503, json: { type: "about:blank", title: "x", status: 503, code: "E2E_DOWN" } }
        : { status: 200, json: dailyNote(thesis) };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: null };
    case "GET /v1/daily-note/resonance":
      return { status: 200, json: { consented: false, feedback_count: 0, last_choice: null } };
    case "GET /v1/daily-note/experiment":
      return { status: 200, json: null };
    case "GET /v1/saved-notes":
      return { status: 200, json: [] };
    case "GET /v1/public/radar/consent-options":
      return { status: 200, json: { invite_first: false, sentences: {}, authorized_input_version: "radar-authorized-input-v1", date_consent_version: "radar-pair-date-v1", card_links: false, weekly: false, weekly_sentences: {} } };
    case "GET /v1/radar/weekly":
      return { status: 200, json: { version: "radar-weekly-v1", items: [] } };
    case "GET /v1/month/status":
      return { status: 200, json: { available: false, month: "2026-12", presets: [] } };
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}

test.beforeEach(async ({ page }) => {
  unmocked = [];
  mode = "ok";
  await page.route("**/v1/**", async (route) => {
    const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`;
    const reply = answer(key);
    if (!reply) {
      unmocked.push(key);
      await route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED", path: key } });
      return;
    }
    if (mode === "slow" && key === "GET /v1/daily-note") await new Promise((done) => setTimeout(done, 1500));
    await route.fulfill(reply);
  });
});
test.afterEach(() => {
  expect(unmocked, "API calls without a mock").toEqual([]);
});

/** The explanation stays whole inside the viewport: no side scroll, not clipped, not cut off. */
async function expectFits(page: Page, width: number, sentence: string) {
  const line = page.locator("p", { hasText: sentence }).first();
  await expect(line).toBeVisible();
  const layout = await line.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      left: r.left, right: r.right, vw: window.innerWidth,
      clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
    };
  });
  expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
  expect(layout.left, `left edge at ${width}px`).toBeGreaterThanOrEqual(0);
  expect(layout.right, `right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
  expect(layout.clipped, `explanation is not clipped at ${width}px`).toBe(false);
}

for (const { voice, prefix } of VOICES) {
  test(`note: every ${voice} takeaway of an issue shows whole at 360 and 390px (#1299)`, async ({ page }, testInfo) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      for (const number of NUMBERS) {
        const sentence = textOf(`${prefix}${ISSUE}.${String(number).padStart(2, "0")}`);
        thesis = `${PLACEMENT} ${sentence}`;
        await page.goto("/note/today");
        await expectFits(page, width, sentence);
        // The longest sentence of the issue is the one kept as a picture for the PR.
        if (number === 7) {
          await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${voice}-${width}-takeaway-07.png`), fullPage: true, animations: "disabled", scale: "css" });
        }
      }
    }
  });
}

test("note: the card shows a loading state, then the explanation (#1299)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const sentence = textOf(`takeaway.daily.${ISSUE}.03`);
  thesis = `${PLACEMENT} ${sentence}`;
  mode = "slow";
  await page.goto("/note/today");
  await expect(page.getByText("Lá đang mở bản đọc…")).toBeVisible();
  await expectFits(page, 390, sentence);
  await expect(page.getByText("Lá đang mở bản đọc…")).toHaveCount(0);
});

test("note: when the card cannot open it says so, and Thử lại brings the explanation back (#1299)", async ({ page }, testInfo) => {
  const sentence = textOf(`takeaway.daily.${ISSUE}.05`);
  thesis = `${PLACEMENT} ${sentence}`;
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    mode = "error";
    await page.goto("/note/today");
    const alert = page.getByRole("alert");
    await expect(alert.getByRole("heading", { name: "Chưa mở được note." })).toBeVisible({ timeout: 20_000 });
    const retry = alert.getByRole("button", { name: "Thử lại" });
    const box = await retry.boundingBox();
    expect(box?.height ?? 0, `retry is a 44px target at ${width}px`).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `error-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
    mode = "ok";
    await retry.focus();
    await page.keyboard.press("Enter");
    await expectFits(page, width, sentence);
  }
});
