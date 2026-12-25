import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page, type Route } from "@playwright/test";

// W1 (#626) through the real screens at 360 and 390 px: Home shows Lá's line; the next day's Daily
// request carries that line's catalog id in `X-La-Line-Memory`; "Xoá lịch sử" on Mình removes it, and
// the request after that carries nothing. The API is a fake with made-up lines: it stands for the
// setting being ON (the shipped default is OFF, where no line is named and nothing is kept or sent).
// Screenshots go next to the key screens, so ui-screens.yml uploads them for review.
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../test-results/ui-screens");
mkdirSync(OUT_DIR, { recursive: true });

const STORAGE_KEY = "la-lanh-la-line-memory-v2";
const LINES = [
  { pair: "la.issue.changed-plan.01", text: "Câu thử một của Lá. Kế hoạch đổi thì mình đổi nhịp theo." },
  { pair: "la.issue.changed-plan.02", text: "Câu thử hai của Lá. Giữ phần đã xong, phần còn lại tính sau." },
] as const;
const DAYS = ["2026-12-29", "2026-12-30"] as const; // Tuesday and Wednesday: no weekly notice in Lá's bubble.
const noon = (day: string) => new Date(`${day}T05:00:00Z`); // 12:00 in Vietnam

const session = { state: "active", onboarding_status: "completed", expires_at: "2027-01-28T00:00:00Z", resumed: true, session_epoch: "epoch-test" };

function dailyNote(day: string, line: (typeof LINES)[number]) {
  const nth = DAYS.indexOf(day as (typeof DAYS)[number]) + 1;
  return {
    id: `00000000-0000-4000-8000-00000000000${nth}`, note_date: day, title: "Hôm nay làm vừa sức.",
    body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.", full_body: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
    context_label: "Bản thử", content_version: "daily-note-v1", persona_mode: "vibe", persona_label: "Mềm",
    persona_version: "persona-v1", source_level: "full_chart", astrology_source_version: "2.10.03",
    fallback_used: false, fallback_reason: null, awakening: null, sky_chapter: null, created_at: `${day}T00:00:00Z`,
    reading_projection: {
      scope_key: "a".repeat(64), available_update: null,
      aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
      active: {
        revision_id: `00000000-0000-4000-8000-00000000001${nth}`, source: "deterministic", mode: "vibe_fallback",
        purpose: "daily_note", tradition: "western", precision: "exact",
        sections: {
          hook: "Hôm nay làm vừa sức.", thesis: "Bạn được phép nghỉ trước khi mọi thứ hoàn hảo.",
          manifestation: "Ngoài đời có thể trông như việc bạn cố thêm một chút dù đã mệt.",
          transit: null, micro_action: "Bỏ một việc không cần xong hôm nay.", companion: line.text,
        },
        evidence: { title: "Căn cứ trong lá số", claims: ["Ngày sinh đã cung cấp"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
        disclaimer: "Lá gợi một góc nhìn, quyền quyết định vẫn ở bạn.", created_at: `${day}T00:00:00Z`,
        la_line: { issue: "changed-plan", pair: line.pair },
      },
    },
  };
}

/** The fake API: one card per day, whose line is picked after the one the header names, like the real one. */
async function fakeApi(page: Page) {
  const state = { day: DAYS[0] as string, sent: [] as string[], cleared: 0 };
  const cards = new Map<string, ReturnType<typeof dailyNote>>();
  await page.route("**/v1/**", async (route: Route) => {
    const request = route.request();
    const key = `${request.method()} ${new URL(request.url()).pathname}`;
    const card = cards.get(state.day);
    if (key === "GET /v1/daily-note") {
      const header = request.headers()["x-la-line-memory"] ?? "";
      state.sent.push(header);
      const next = card ?? dailyNote(state.day, header === `changed-plan=${LINES[0].pair}` ? LINES[1] : LINES[0]);
      cards.set(state.day, next);
      await route.fulfill({ status: 200, json: next });
      return;
    }
    if (key === "DELETE /v1/session/history") {
      state.cleared += 1;
      await route.fulfill({ status: 204 });
      return;
    }
    const replies: Record<string, unknown> = {
      "GET /v1/session": session,
      "POST /v1/session/renew": session,
      "GET /v1/daily-note/resonance": { consented: false, feedback_count: 0, last_choice: null },
      "GET /v1/daily-note/experiment": null,
      "GET /v1/saved-notes": [],
      // Time and place are both given: a missing one puts a notice in Lá's bubble instead of her line.
      "GET /v1/birth-profile/supplement": { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: "Nơi thử", timezone_id: "Asia/Ho_Chi_Minh", approx_window: null },
      "GET /v1/month/status": { available: false, month: "2026-12", presets: [] },
      "GET /v1/radar/weekly": { version: "radar-weekly-v1", items: [] },
    };
    if (key in replies || key.endsWith("/mood")) {
      await route.fulfill({ status: 200, json: replies[key] ?? null });
      return;
    }
    await route.fulfill({ status: 503, json: { code: "SCREENS_UNMOCKED", path: key } });
  });
  return state;
}

const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

async function expectFits(page: Page, text: string, what: string) {
  const bubble = page.getByText(text, { exact: true });
  await bubble.scrollIntoViewIfNeeded();
  const box = (await bubble.boundingBox())!;
  const width = page.viewportSize()!.width;
  expect(box.x, `${what}: left edge`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${what}: right edge`).toBeLessThanOrEqual(width + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${what}: no sideways scroll`).toBeLessThanOrEqual(width);
}

for (const width of [360, 390] as const) {
  test(`Lá's line is remembered, sent with the next Daily and gone after "Xoá lịch sử" at ${width}px (#626)`, async ({ page }) => {
    const shot = (name: string) => page.screenshot({ path: resolve(OUT_DIR, `la-line-${name}-${width}.png`), fullPage: true, animations: "disabled" });
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => { document.cookie = "la_lanh_csrf=csrf-test; path=/"; });
    const api = await fakeApi(page);

    // Day one: nothing is remembered yet, so nothing is sent. The line shown is then remembered by id.
    await page.clock.setFixedTime(noon(DAYS[0]));
    await page.goto("/home");
    await expect(page.getByText(LINES[0].text, { exact: true })).toBeVisible();
    expect(new Set(api.sent), "first day: no header").toEqual(new Set([""]));
    await expect.poll(() => stored(page)).toContain(LINES[0].pair);
    expect(await stored(page), "no sentence is kept on the device").not.toContain("Câu thử");
    await expectFits(page, LINES[0].text, `day one @ ${width}`);
    await shot("ngay-1");

    // Day two: the Daily request names that line, and the card says another one.
    api.day = DAYS[1];
    api.sent.length = 0;
    await page.clock.setFixedTime(noon(DAYS[1]));
    await page.reload();
    await expect(page.getByText(LINES[1].text, { exact: true })).toBeVisible();
    expect(api.sent[0], "second day: issue and pair id only").toBe(`changed-plan=${LINES[0].pair}`);
    await expect.poll(() => stored(page)).toContain(LINES[1].pair);
    await expectFits(page, LINES[1].text, `day two @ ${width}`);
    await shot("ngay-2");

    // "Xoá lịch sử" on Mình removes the record; the next Daily request sends no header.
    await page.goto("/profile");
    await page.locator("details.profile-more > summary").click();
    await page.getByRole("button", { name: "Xoá lịch sử đã xem" }).click();
    await page.getByRole("button", { name: "Xoá lịch sử", exact: true }).click();
    await expect(page.locator(".profile-status")).toContainText("Đã xoá lịch sử.");
    expect(api.cleared, "the server history is cleared too").toBe(1);
    expect(await stored(page), "nothing is left on the device").toBeNull();
    await shot("da-xoa");
    api.sent.length = 0;
    await page.goto("/home");
    await expect.poll(() => api.sent.length).toBeGreaterThan(0);
    expect(api.sent[0], "after the clear: no header").toBe("");
  });
}
