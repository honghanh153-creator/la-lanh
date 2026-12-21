import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

// #1117 AC2 (PR #1152 review, P2): browser evidence for the changed Daily result. A person with an
// approximate birth time whose Sun is near a sign boundary gets the neutral note and
// `fallback_reason = no_window_stable_factor`; a mid-sign person with the same inexact time is
// still read by sign. The API bodies in docs/reviews/2026-12-12-1117-no-window-evidence/real-daily/
// were captured from the real API in-process (capture_no_window_daily.py), with the reading
// application service ON, so `reading_projection` is present as in production (the API TestClient
// tests switch it off). The page is the real build; only the network is replayed. Synthetic data.
const HERE = dirname(fileURLToPath(import.meta.url));
const EVIDENCE = resolve(HERE, "../../../../docs/reviews/2026-12-12-1117-no-window-evidence");
const SHOTS = process.env.NO_WINDOW_SHOTS_DIR ?? resolve(EVIDENCE, "screens");
// Verification runs capture_no_window_daily.py against the API under test into a fresh directory
// and points NO_WINDOW_CAPTURE_DIR at it, so these cases depend on that API's real output: with the
// switch off (the pre-PR behaviour) the near-boundary cases fail; with it on they pass. Without the
// variable the checked-in capture (taken with the switch on) is replayed, as in CI.
const CAPTURES = process.env.NO_WINDOW_CAPTURE_DIR ?? resolve(EVIDENCE, "real-daily");

type Note = {
  id: string;
  title: string;
  context_label: string;
  fallback_used: boolean;
  fallback_reason: string | null;
  reading_projection: { active: { sections: Record<string, string | null>; evidence: { claims: string[] } } };
};
const load = (name: string): Note | null => {
  const file = resolve(CAPTURES, `${name}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Note) : null;
};

const active = { state: "active", onboarding_status: "completed", expires_at: "2026-12-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };
let current: Note;

function answer(key: string): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: current };
    case `GET /v1/daily-note/${current?.id}/mood`:
      return { status: 200, json: { id: "mood-test", daily_note_id: current.id, mood: "Rực", checked_in_at: "2026-12-12T01:00:00Z" } };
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
      return { status: 200, json: { profile_id: "profile-test", profile_level: 2, birth_time_mode: "approx_window", time_precision: "approximate", place_display_name: null, timezone_id: null, approx_window: "evening" } };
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

async function expectFits(page: Page, width: number) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
}

const PROFILES = ["approximate-near-boundary", "approximate-mid-sign"] as const;
for (const profile of PROFILES) {
  for (const [name, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
    test(`${profile} (${name}): the real Daily result with its reading projection, 360 and 390px (#1117 AC2)`, async ({ page }, testInfo) => {
      const captured = load(profile);
      expect(captured, `real capture of ${profile} exists`).not.toBeNull();
      current = captured!;
      const near = profile === "approximate-near-boundary";
      // The captured API body is what the test is about: the reason code and a present projection.
      expect(current.fallback_reason).toBe(near ? "no_window_stable_factor" : "incomplete_natal_chart");
      expect(current.reading_projection.active, "reading_projection is present, as in production").toBeTruthy();
      const hook = current.reading_projection.active.sections.hook!;
      const sunClaim = (text: string) => /Mặt Trời ở /.test(text);
      expect(current.reading_projection.active.evidence.claims.some(sunClaim), "the projection's evidence names the Sun only when its sign holds").toBe(!near);

      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expect(page.getByText(hook, { exact: true }).first()).toBeVisible();
        const text = await page.locator("body").innerText();
        // No technical code reaches the person, and a boundary profile is never told a sign.
        expect(text).not.toContain("no_window_stable_factor");
        expect(text).not.toContain("incomplete_natal_chart");
        if (near) {
          expect(text, "no Sun-sign claim for a Sun near a sign boundary").not.toMatch(/Mặt Trời (ở )?(Bạch Dương|Song Ngư)/);
        }
        await expectFits(page, width);
        mkdirSync(resolve(SHOTS, testInfo.project.name), { recursive: true });
        await page.screenshot({ path: resolve(SHOTS, testInfo.project.name, `${profile}-${name}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
      }
    });
  }
}

// The legacy note is what the person reads when the projection is absent (generation off, or the
// projection failed and the route logs and returns the note alone). Same real body, projection removed.
for (const [name, path] of [["home", "/home"], ["note", "/note/today"]] as const) {
  test(`approximate-near-boundary without a projection (${name}): the neutral note, no sign, 360 and 390px (#1117 AC2)`, async ({ page }, testInfo) => {
    const captured = load("approximate-near-boundary");
    expect(captured, "real capture of approximate-near-boundary exists").not.toBeNull();
    current = { ...captured!, reading_projection: null } as unknown as Note;
    expect(current.fallback_reason).toBe("no_window_stable_factor");
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.getByText("Đừng vội rep.", { exact: true }).first()).toBeVisible();
      const text = await page.locator("body").innerText();
      expect(text).not.toContain("no_window_stable_factor");
      expect(text, "no Sun-sign claim for a Sun near a sign boundary").not.toMatch(/Mặt Trời (ở )?(Bạch Dương|Song Ngư)/);
      await expectFits(page, width);
      mkdirSync(resolve(SHOTS, testInfo.project.name), { recursive: true });
      await page.screenshot({ path: resolve(SHOTS, testInfo.project.name, `approximate-near-boundary-no-projection-${name}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
    }
  });
}
