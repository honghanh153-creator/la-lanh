import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

// #674 part 1 (#1061), US-04 AC03/AC07/AC14, through the real app at 360 and 390px with screenshots:
// - no connection: picking "Đuối" on Home shows the lighter action at once; another screen stays
//   hidden until the session can be checked again; once the connection returns the mood is saved
//   with exactly one request and the note page shows the same action;
// - connection but the save fails: Home and the note page both show the lighter action from the
//   pick that still waits, and it is saved once when the server answers again.
// #701 with the same rule (US-04 AC14): a "Căng" or "Lạc trôi" pick whose save failed shows its
// own action (slow, or one clear step) on Home and the note page; "Rực" keeps the card's action.
// Synthetic data only.
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../test-results/duoi-offline");
mkdirSync(OUT_DIR, { recursive: true });

const NOTE_ID = "note-test";
const OWN = "Nhắn một người để hẹn lại lịch làm việc chung của tuần này.";
const LIGHT = "Rót một ly nước, ngồi xuống ghế gần nhất, uống chậm từng ngụm và nhìn ra cửa sổ cho tới khi thấy vai mình thả lỏng hơn.";
const SLOW = "Đợi năm phút rồi mới gửi câu trả lời cho người vừa nhắn.";
const CLEAR = "Viết ra một việc duy nhất cần xong trước trưa nay.";
const SHOW_OWN = "Xem việc ban đầu";
const HIDDEN_NOTICE = "Lá chưa bắt được sóng. Nội dung riêng tư đang được ẩn cho an toàn.";
const cues = { observation: "Bạn thấy người dịu hơn chưa?", permission: "Không hợp thì bỏ qua." };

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

// The stand-in server: what is saved, every mood save it received, and whether it can be reached.
type Server = {
  saved: { id: string; daily_note_id: string; mood: string; checked_in_at: string } | null;
  /** Moods saved, in order. */
  saves: string[];
  /** Every save request that reached the server, saved or not. */
  attempts: number;
  /** No connection at all. */
  down: boolean;
  /** Reachable, but a save is answered with an error. */
  failSaves: boolean;
};
let server: Server;
let unmocked: string[] = [];

function answer(key: string, body: unknown): { status: number; json: unknown } | null {
  switch (key) {
    case "GET /v1/session":
    case "POST /v1/session/renew":
      return { status: 200, json: active };
    case "GET /v1/daily-note":
      return { status: 200, json: dailyNote };
    case `GET /v1/daily-note/${NOTE_ID}/mood`:
      return { status: 200, json: server.saved };
    case `PUT /v1/daily-note/${NOTE_ID}/mood`: {
      server.attempts += 1;
      if (server.failSaves) return { status: 503, json: { code: "SERVICE_UNAVAILABLE" } };
      const mood = (body as { mood?: string } | null)?.mood ?? "";
      server.saves.push(mood);
      server.saved = { id: "mood-test", daily_note_id: NOTE_ID, mood, checked_in_at: new Date().toISOString() };
      return { status: 200, json: server.saved };
    }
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
      return { status: 200, json: { available: false, month: "2026-09", presets: [] } };
    case "GET /v1/week-note":
      return { status: 404, json: { type: "about:blank", title: "x", status: 404, code: "WEEK_NOTE_NOT_AVAILABLE" } };
    case "GET /v1/birth-profile/supplement":
      return { status: 200, json: { profile_id: "profile-test", profile_level: 3, birth_time_mode: "exact", time_precision: "exact", place_display_name: null, timezone_id: null, approx_window: null } };
    default:
      return null;
  }
}

test.beforeEach(async ({ page }) => {
  server = { saved: null, saves: [], attempts: 0, down: false, failSaves: false };
  unmocked = [];
  await page.route("**/v1/**", async (route) => {
    // A routed request is answered here even while the browser is offline, so "no connection" is
    // also said by the stand-in server itself.
    if (server.down) {
      await route.abort("internetdisconnected");
      return;
    }
    const request = route.request();
    const key = `${request.method()} ${new URL(request.url()).pathname}`;
    const reply = answer(key, request.method() === "PUT" ? request.postDataJSON() : null);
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

/** The mood's action (the lighter one unless named) and its switch are on screen, inside the viewport, with a 44px target. */
async function expectLighterShown(page: Page, width: number, shown: string = LIGHT) {
  const button = page.getByRole("button", { name: SHOW_OWN });
  await expect(button).toBeVisible();
  await expect(page.getByText(shown, { exact: true })).toBeVisible();
  await expect(page.getByText(OWN, { exact: true })).toHaveCount(0);
  const layout = await page.evaluate(({ label, text }) => {
    const control = Array.from(document.querySelectorAll("button")).find((el) => el.textContent?.trim() === label)!;
    const line = Array.from(document.querySelectorAll("p")).find((el) => el.textContent === text)!;
    const box = (el: Element) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, height: r.height }; };
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      vw: window.innerWidth, button: box(control), text: box(line),
    };
  }, { label: SHOW_OWN, text: shown });
  expect(layout.overflow, `no horizontal scroll at ${width}px`).toBeLessThanOrEqual(0);
  for (const [name, item] of [["switch", layout.button], ["action", layout.text]] as const) {
    expect(item.left, `${name} left edge at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(item.right, `${name} right edge at ${width}px`).toBeLessThanOrEqual(layout.vw);
  }
  expect(layout.button.height, `switch is a 44px target at ${width}px`).toBeGreaterThanOrEqual(44);
}

for (const width of [360, 390]) {
  test(`${width}px: "Đuối" picked with no connection shows the lighter action on Home and the note page, then saves once (#674)`, async ({ page }, testInfo) => {
    const shot = (name: string) => page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${name}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
    await page.setViewportSize({ width, height: 800 });

    // Online, no mood yet: Home and the note page both show the card's own action.
    await page.goto("/home");
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chọn cảm giác hôm nay" })).toBeVisible();
    await page.getByRole("link", { name: "Đọc đầy đủ" }).click();
    await expect(page.getByRole("button", { name: "Quay lại" })).toBeVisible();
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Quay lại" }).click();
    await expect(page.getByRole("button", { name: "Chọn cảm giác hôm nay" })).toBeVisible();

    // The connection goes. Pick "Đuối".
    server.down = true;
    await page.context().setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await page.getByRole("button", { name: "Chọn cảm giác hôm nay" }).click();
    await page.getByRole("button", { name: /^Đuối/ }).click();

    // Home: the mood shows as picked and the lighter action is there at once. Nothing was sent.
    await expect(page.getByRole("button", { name: "Cảm giác hôm nay: Đuối" })).toBeVisible();
    await expectLighterShown(page, width);
    expect(server.saves, "nothing is saved while there is no connection").toEqual([]);
    await shot("home-offline");

    // Opening another screen with no connection: the app cannot check whose session this is, so
    // it hides personal content until it can (SessionBoundary). The note is not shown here.
    await page.getByRole("link", { name: "Đọc đầy đủ" }).click();
    await expect(page.getByText(HIDDEN_NOTICE)).toBeVisible();
    await expect(page.getByText(LIGHT, { exact: true })).toBeHidden();
    await shot("note-offline-hidden");

    // The connection returns: the mood is saved with one request, and after "Thử lại" the note
    // page shows the lighter action.
    server.down = false;
    await page.context().setOffline(false);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
    await expect.poll(() => server.saves).toEqual(["Đuối"]);
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByRole("button", { name: "Quay lại" })).toBeVisible();
    await expectLighterShown(page, width);
    await shot("note-back-online");

    // Back on Home the saved mood and the lighter action are still there, and nothing is sent again.
    await page.getByRole("button", { name: "Quay lại" }).click();
    await expect(page.getByRole("button", { name: "Cảm giác hôm nay: Đuối" })).toBeVisible();
    await expectLighterShown(page, width);
    await page.waitForTimeout(600);
    expect(server.saves, "the mood is saved exactly once").toEqual(["Đuối"]);
    expect(server.attempts, "and sent exactly once").toBe(1);
    await shot("home-saved");
  });

  test(`${width}px: "Đuối" whose save failed shows the lighter action on Home and the note page, then saves once (#674)`, async ({ page }, testInfo) => {
    const shot = (name: string) => page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${name}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
    await page.setViewportSize({ width, height: 800 });

    // There is a connection, but the server cannot save the mood right now.
    server.failSaves = true;
    await page.goto("/home");
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Chọn cảm giác hôm nay" }).click();
    await page.getByRole("button", { name: /^Đuối/ }).click();
    await expect.poll(() => server.attempts).toBe(1);

    // Home keeps the pick on screen with its lighter action.
    await expect(page.getByRole("button", { name: "Cảm giác hôm nay: Đuối" })).toBeVisible();
    await expectLighterShown(page, width);
    await shot("home-save-failed");

    // The note page shows the same action although nothing is saved yet.
    await page.getByRole("link", { name: "Đọc đầy đủ" }).click();
    await expect(page.getByRole("button", { name: "Quay lại" })).toBeVisible();
    await expectLighterShown(page, width);
    expect(server.saved, "nothing is saved yet").toBeNull();
    await shot("note-save-failed");

    // The server recovers. Back on Home the pick is sent again once and saved; the action stays.
    server.failSaves = false;
    await page.getByRole("button", { name: "Quay lại" }).click();
    await expect.poll(() => server.saves).toEqual(["Đuối"]);
    await expect(page.getByRole("button", { name: "Cảm giác hôm nay: Đuối" })).toBeVisible();
    await expectLighterShown(page, width);
    await page.waitForTimeout(600);
    expect(server.saves, "the mood is saved exactly once").toEqual(["Đuối"]);
    expect(server.attempts, "one failed try and one saved try").toBe(2);
  });

  for (const { mood, text, key } of [
    { mood: "Căng", text: SLOW, key: "cang" },
    { mood: "Lạc trôi", text: CLEAR, key: "lac-troi" },
  ] as const) {
    test(`${width}px: "${mood}" whose save failed shows its own action on Home and the note page, then saves once (#701)`, async ({ page }, testInfo) => {
      const shot = (name: string) => page.screenshot({ path: resolve(OUT_DIR, testInfo.project.name, `${name}-${width}.png`), fullPage: true, animations: "disabled", scale: "css" });
      await page.setViewportSize({ width, height: 800 });

      server.failSaves = true;
      await page.goto("/home");
      await expect(page.getByText(OWN, { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Chọn cảm giác hôm nay" }).click();
      await page.getByRole("button", { name: new RegExp(`^${mood}`) }).click();
      await expect.poll(() => server.attempts).toBe(1);

      await expect(page.getByRole("button", { name: `Cảm giác hôm nay: ${mood}` })).toBeVisible();
      await expectLighterShown(page, width, text);
      await shot(`home-${key}-save-failed`);

      await page.getByRole("link", { name: "Đọc đầy đủ" }).click();
      await expect(page.getByRole("button", { name: "Quay lại" })).toBeVisible();
      await expectLighterShown(page, width, text);
      expect(server.saved, "nothing is saved yet").toBeNull();
      await shot(`note-${key}-save-failed`);

      // The switch brings back the card's action; the note itself is unchanged.
      await page.getByRole("button", { name: SHOW_OWN }).click();
      await expect(page.getByText(OWN, { exact: true })).toBeVisible();
      await expect(page.getByText(dailyNote.reading_projection.active.sections.hook, { exact: true }).first()).toBeVisible();

      server.failSaves = false;
      await page.getByRole("button", { name: "Quay lại" }).click();
      await expect.poll(() => server.saves).toEqual([mood]);
      await expect(page.getByRole("button", { name: `Cảm giác hôm nay: ${mood}` })).toBeVisible();
      await page.waitForTimeout(600);
      expect(server.attempts, "one failed try and one saved try").toBe(2);
    });
  }

  test(`${width}px: "Rực" whose save failed keeps the card's own action (#701)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    server.failSaves = true;
    await page.goto("/home");
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Chọn cảm giác hôm nay" }).click();
    await page.getByRole("button", { name: /^Rực/ }).click();
    await expect.poll(() => server.attempts).toBe(1);
    await expect(page.getByRole("button", { name: "Cảm giác hôm nay: Rực" })).toBeVisible();
    await expect(page.getByText(OWN, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: SHOW_OWN })).toHaveCount(0);
  });
}
