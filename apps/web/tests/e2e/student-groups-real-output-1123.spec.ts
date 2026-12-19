import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { evidenceDir } from "./evidence-dir";

// #1123 AC2: 360/390px screenshots of REAL Daily output for the four approved #704 student
// bundles. The API bodies in docs/reviews/2026-12-12-1123-student-groups-evidence/real-daily/
// were captured from the real API (capture_real_daily.py): a body is kept only when the served
// headline, scene and action equal the approved bundle text, so nothing here is inferred from
// the registry. The web page is the real build; only the network is replayed. Synthetic data.
const HERE = dirname(fileURLToPath(import.meta.url));
const EVIDENCE = resolve(HERE, "../../../../docs/reviews/2026-12-12-1123-student-groups-evidence");
// A fresh run points these two at a scratch pair (report, "Chạy lại từ đầu"); unset, the committed
// captures and screenshots are used. A relative value resolves against the working directory.
const CAPTURES = process.env.LA_LANH_1123_CAPTURES ? resolve(process.env.LA_LANH_1123_CAPTURES) : resolve(EVIDENCE, "real-daily");
const SHOTS = process.env.LA_LANH_1123_SHOTS ? resolve(process.env.LA_LANH_1123_SHOTS) : resolve(evidenceDir("2026-12-12-1123-student-groups-evidence"), "screens");
// The four approved bundles: each MUST have a capture, or its tests fail (a missing file is missing evidence).
const ISSUES = ["perfect-before-start", "defend-old-choice", "changed-plan", "decision-fatigue"] as const;
const VARIANT_SUFFIXES = [".vibe", ".pt", ".pt.vibe"] as const;

type Note = { id: string; reading_projection: { active: { mode: string; sections: Record<string, string | null>; lighter_action?: { action: string } } } };
const load = (issue: string): { note: Note; persona: string } | null => {
  const file = resolve(CAPTURES, `${issue}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { note: Note; persona: string }) : null;
};

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
let current: Note;
let savedMood: string | null = "Rực";

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: current };
    case `GET /v1/daily-note/${current?.id}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: current.id, mood: savedMood, checked_in_at: "2026-12-12T01:00:00Z" } };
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

let unmocked: string[] = [];
test.beforeEach(async ({ page }) => {
  unmocked = [];
  await page.route("**/v1/**", async (route) => {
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

/** Every given sentence is visible, inside the viewport, unclipped, with no horizontal scroll. */
async function expectWhole(page: Page, width: number, sentences: string[]) {
  for (const sentence of sentences) await expect(page.getByText(sentence, { exact: true }).first()).toBeVisible();
  const layout = await page.evaluate((list) => {
    const boxes = list.map((sentence) => {
      const el = Array.from(document.querySelectorAll("p, h1, h2, h3, span")).find((node) => node.textContent?.trim() === sentence);
      if (!el) return { sentence, found: false, left: 0, right: 0, clipped: false };
      const r = el.getBoundingClientRect();
      return { sentence, found: true, left: r.left, right: r.right, clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1 };
    });
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, boxes };
  }, sentences);
  expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
  for (const box of layout.boxes) {
    expect(box.found, `"${box.sentence}" is its own element`).toBe(true);
    expect(box.left, `left edge at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(box.right, `right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
    expect(box.clipped, `not clipped at ${width}px`).toBe(false);
  }
}

// Core cases: the plain capture of each of the four bundles (a full-synthesis card). They are always
// generated, and a missing capture fails them. Optional variants (".vibe" = a date-only card, mode
// vibe_fallback; ".pt" = the bundle served to a "vừa học vừa làm" persona, the other files went to
// "đang tìm việc" personas) exist only when captured, are titled "optional variant" and never stand in
// for a core case. A date-only card's note page never shows the scene sentence
// (shared/ui/ReadingContent.tsx), so only Home is asked to show the scene for it.
const cases: { issue: string; optional: boolean }[] = [
  ...ISSUES.map((issue) => ({ issue, optional: false })),
  ...ISSUES.flatMap((name) => VARIANT_SUFFIXES.map((suffix) => `${name}${suffix}`))
    .filter((name) => load(name))
    .map((issue) => ({ issue, optional: true })),
];
for (const { issue, optional } of cases) {
  const captured = load(issue);
  for (const [name, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
    test(`${issue}${optional ? " [optional variant]" : ""} (${name}): real normal and lighter output fit at 360 and 390px (#1123 AC2)`, async ({ page }, testInfo) => {
      expect(captured, `required capture ${issue}.json is missing in ${CAPTURES}: capture it with capture_real_daily.py; without it #1123 AC2 is not met for this bundle`).not.toBeNull();
      current = captured!.note;
      const sections = current.reading_projection.active.sections;
      const light = current.reading_projection.active.lighter_action?.action;
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        // Normal view: the mood does not swap the action.
        savedMood = "Rực";
        await page.goto(path);
        const sceneShown = name === "home" || current.reading_projection.active.mode !== "vibe_fallback";
        const normal = [sections.hook, sceneShown ? sections.manifestation : null, sections.micro_action].filter((s): s is string => Boolean(s));
        await expectWhole(page, width, normal);
        mkdirSync(resolve(SHOTS, testInfo.project.name), { recursive: true });
        await page.screenshot({ path: resolve(SHOTS, testInfo.project.name, `${issue}-${name}-${width}-normal.png`), fullPage: true, animations: "disabled", scale: "css" });
        // Light view: the "Đuối" mood offers the lighter action of the same card.
        expect(light, "the real note carries a lighter action").toBeTruthy();
        savedMood = "Đuối";
        await page.goto(path);
        await expectWhole(page, width, [sections.hook!, light!]);
        await page.screenshot({ path: resolve(SHOTS, testInfo.project.name, `${issue}-${name}-${width}-light.png`), fullPage: true, animations: "disabled", scale: "css" });
      }
    });
  }
}
