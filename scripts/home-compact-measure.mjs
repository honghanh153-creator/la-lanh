// US-27 AC-HG14 proxy: screenshots of the real Home with the flag off and on, for judging.
// Method, guide and thresholds: qa/personas/home-compact/. Synthetic personas, local API with a
// temporary SQLite file, no outside network. The flag stays false in product code: the flag-on
// build lives only in the output folder.
//
//   node scripts/home-compact-measure.mjs capture --out DIR [--limit N]
//   node scripts/home-compact-measure.mjs packets --out DIR
//   node scripts/home-compact-measure.mjs report  --out DIR
//
// capture is a heavy job: run it through scripts/collab-test-guard.mjs.
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { CONTROLS, JUDGES, checkScores, controlPersonas, evaluate, plan, profileOf, sample } from "./home-compact-measure-lib.mjs";
import { isMain } from "./is-main.mjs";
import { createQaServer, stopChild } from "./qa-server.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const WEB = join(ROOT, "apps/web");
const SPEC = join(ROOT, "qa/personas/home-compact");
const FLAG = "/src/features/home/compact/flag.ts";
const API_PORT = 8071;
const WEB_PORTS = { off: 5271, on: 5272 };

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`);
const personasFile = () => readJson(join(ROOT, "qa/personas/personas-1000.json")).personas;

async function webImport(name) {
  const require = createRequire(join(WEB, "package.json"));
  const module = await import(pathToFileURL(require.resolve(name)).href);
  return module.default ?? module;
}

async function buildWeb(out) {
  const { build } = await webImport("vite");
  const dirs = { off: join(out, "dist-off"), on: join(out, "dist-on") };
  for (const [variant, outDir] of Object.entries(dirs)) {
    const flagOn = {
      name: "home-compact-on",
      enforce: "pre",
      load: (id) => (id.split("?")[0].endsWith(FLAG)
        ? "export const HOME_COMPACT_ON = true;\nexport function homeCompactOn() { return true; }\n"
        : null),
    };
    await build({
      root: WEB,
      configFile: join(WEB, "vite.config.ts"),
      mode: "production",
      logLevel: "error",
      plugins: variant === "on" ? [flagOn] : [],
      build: { outDir, emptyOutDir: true },
    });
  }
  return dirs;
}

async function startServers(dirs, work) {
  const apiOrigin = `http://127.0.0.1:${API_PORT}`;
  const origins = Object.fromEntries(Object.entries(WEB_PORTS).map(([variant, port]) => [variant, `http://127.0.0.1:${port}`]));
  const uv = process.env.UV_BIN ?? join(homedir(), ".local/bin/uv");
  const args = ["run", "--directory", join(ROOT, "apps/api"), "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(API_PORT), "--no-access-log"];
  const api = spawn(uv, args, {
    cwd: ROOT,
    env: {
      ...process.env,
      LA_LANH_DATABASE_URL: `sqlite+aiosqlite:///${join(work, "measure.db")}`,
      LA_LANH_ENVIRONMENT: "development",
      LA_LANH_CORS_ORIGINS: JSON.stringify(Object.values(origins)),
      // As production and persona_sim: the per-person Daily rotation is on.
      LA_LANH_DAILY_VARIETY_FROM: "2026-10-19",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const servers = [];
  const stop = async () => {
    for (const server of servers) server.close();
    await stopChild(api);
  };
  try {
    for (let attempt = 0; ; attempt += 1) {
      if (api.exitCode !== null) throw new Error(`API stopped with code ${api.exitCode}`);
      const ready = await fetch(`${apiOrigin}/v1/ready`).then((response) => response.ok, () => false);
      if (ready) break;
      if (attempt > 240) throw new Error("API not ready");
      await new Promise((done) => setTimeout(done, 250));
    }
    for (const variant of ["off", "on"]) {
      const server = createQaServer({ distDir: dirs[variant], apiOrigin });
      await new Promise((done, fail) => server.once("error", fail).listen(WEB_PORTS[variant], "127.0.0.1", done));
      servers.push(server);
    }
  } catch (error) {
    await stop();
    throw error;
  }
  return { origins, stop };
}

/** One API call; the app's own admission limit (429) is waited out, anything else fails. */
async function post(request, url, options) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await request.post(url, options);
    if (response.status() === 429) {
      const seconds = Number(response.headers()["retry-after"] ?? 30) + 1;
      await new Promise((done) => setTimeout(done, seconds * 1000));
      continue;
    }
    if (!response.ok()) throw new Error(`${new URL(url).pathname}: ${response.status()} ${(await response.text()).slice(0, 200)}`);
    return response.json();
  }
  throw new Error(`${new URL(url).pathname}: still rate limited`);
}

/** The same calls as persona_sim._setup. */
async function onboard(request, origin, persona) {
  const key = (label) => `home-compact-${persona.id}-${label}`.padEnd(40, "0");
  const guest = await post(request, `${origin}/v1/guest-sessions`, {
    headers: { Origin: origin },
    data: {
      consent_version: "birth-profile-v1",
      purpose: "birth_profile_basic",
      history_consent_version: "history-retention-v1",
      idempotency_key: key("guest"),
    },
  });
  const headers = { Origin: origin, "X-CSRF-Token": guest.csrf_token };
  const birth = persona.birth;
  await post(request, `${origin}/v1/birth-profile`, { headers, data: { birth_date: birth.birth_date } });
  if (birth.precision === "date_only") return;
  const found = await post(request, `${origin}/v1/birth-places/search`, { headers, data: { query: birth.birth_place } });
  const places = Array.isArray(found) ? found : found.places ?? found.results ?? [];
  if (!places.length) throw new Error("synthetic place not in the local catalog");
  await post(request, `${origin}/v1/birth-profile/supplement`, {
    headers,
    data: {
      birth_time_mode: birth.precision === "exact" ? "exact" : "approx_window",
      place_id: places[0].place_id,
      consent_version: "birth-profile-deep-v1",
      ...(birth.precision === "exact" ? { birth_time_local: birth.birth_time_local } : { approx_window: birth.approx_window }),
    },
  });
}

const FOREIGN_NOTE = {
  hook: "Mùa thi đại học đang tới, đề cương còn dang dở.",
  thesis: "Bạn đang lo điểm số và chuyện chọn ngành ở giảng đường.",
  manifestation: "Bạn thức khuya ôn bài cùng nhóm bạn ở ký túc xá.",
  micro_action: "Mở lại đề cương toán cao cấp và gạch một chương.",
};

/** A note that says the persona's own situation back: the screen a fair judge must rate high. */
function matchingNote(persona) {
  const first = persona.situation.split(/(?<=\.)\s+/)[0];
  const worries = persona.stressors.slice(0, 2).join("; ").toLocaleLowerCase("vi");
  return {
    hook: `${persona.stressors[0]}: chuyện này đang làm bạn nặng lòng.`,
    thesis: `Lá biết hoàn cảnh của bạn. ${first}`,
    manifestation: `Bạn đang lo: ${worries}.`,
    micro_action: "Tối nay ngồi nghỉ mười phút rồi gọi cho một người thân.",
  };
}

/** Plant a control: only the Note on screen changes, the app and its layout stay the real ones. */
async function plantControl(context, kind, persona) {
  if (!kind) return;
  await context.route("**/v1/daily-note", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    if (kind === "low_error") return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    const response = await route.fetch();
    const note = await response.json();
    const active = note.reading_projection?.active;
    if (!active?.sections) throw new Error("note has no active reading to plant the control in");
    active.sections = { ...active.sections, ...(kind === "low_foreign" ? FOREIGN_NOTE : matchingNote(persona)) };
    active.experiment = null;
    for (const field of ["lighter_action", "slow_action", "clear_action"]) delete active[field];
    return route.fulfill({ response, json: note });
  });
}

async function shoot(context, origin, shots, name) {
  const page = await context.newPage();
  const result = {};
  page.on("response", async (response) => {
    if (new URL(response.url()).pathname === "/v1/daily-note" && response.ok()) {
      result.note = await response.json().catch(() => undefined);
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/home`, { waitUntil: "networkidle" });
  await page.locator("main").first().waitFor();
  await page.waitForTimeout(1500);
  result.url = new URL(page.url()).pathname;
  result.compact_blocks = await page.locator("[data-home-block]").count();
  result.text = await page.locator("main").first().innerText();
  await page.screenshot({ path: join(shots, `${name}-first390.png`), animations: "disabled" });
  // A tall viewport instead of fullPage, so the fixed tab bar sits at the end and covers nothing.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 390, height: Math.max(844, height) });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(shots, `${name}-full390.png`), animations: "disabled" });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(shots, `${name}-first360.png`), animations: "disabled" });
  result.overflow_360 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await page.close();
  return result;
}

const noteKey = (note) => (note ? JSON.stringify([note.note_date ?? note.date, note.id ?? note.note_id]) : null);

async function capture(out, limit) {
  const shots = join(out, "shots");
  mkdirSync(shots, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "la-lanh-home-compact-"));
  const personas = personasFile();
  const measured = sample(personas).slice(0, limit ?? Infinity);
  const planned = [
    ...measured.map((persona) => ({ persona, shoots: [{ variant: "off" }, { variant: "on" }] })),
    ...controlPersonas(personas).map((persona, index) => ({
      persona,
      shoots: [{ variant: CONTROLS[index].variant, kind: CONTROLS[index].kind }],
    })),
  ];
  const record = {
    sha: execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(),
    started_at: new Date().toISOString(),
    personas: [],
  };
  let servers;
  let browser;
  try {
    servers = await startServers(await buildWeb(out), work);
    const { chromium } = await webImport("@playwright/test");
    browser = await chromium.launch();
    for (const { persona, shoots } of planned) {
      const entry = { id: persona.id, control: Boolean(shoots[0].kind), screens: {} };
      record.personas.push(entry);
      const context = await browser.newContext({
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        locale: "vi-VN",
        timezoneId: "Asia/Ho_Chi_Minh",
        serviceWorkers: "block",
        reducedMotion: "reduce",
      });
      try {
        await onboard(context.request, servers.origins.off, persona);
        for (const { variant, kind } of shoots) {
          await plantControl(context, kind, persona);
          const { note, ...screen } = await shoot(context, servers.origins[variant], shots, `${persona.id}-${variant}`);
          entry.screens[variant] = { ...screen, kind: kind ?? "real", note: noteKey(note) };
          if (screen.url !== "/home") throw new Error(`landed on ${screen.url}`);
          // The error screen of the planted control has no blocks, in either build.
          if (variant === "on" && kind !== "low_error" && screen.compact_blocks === 0) throw new Error("compact Home not shown with the flag on");
          if (variant === "off" && screen.compact_blocks !== 0) throw new Error("compact Home shown with the flag off");
          if (!kind && !note) throw new Error("no Daily note on screen");
        }
        const { off, on } = entry.screens;
        if (off && on && off.note !== on.note) throw new Error("the two screens show different notes");
        console.log(`ok   ${persona.id}`);
      } catch (error) {
        entry.error = String(error?.message ?? error).split("\n")[0].slice(0, 300);
        console.log(`FAIL ${persona.id} ${entry.error}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    await servers?.stop();
    rmSync(work, { recursive: true, force: true });
  }
  record.finished_at = new Date().toISOString();
  writeJson(join(out, "capture.json"), record);
  const failed = record.personas.filter((entry) => entry.error).length;
  console.log(`${record.personas.length - failed} ok, ${failed} failed`);
}

function packets(out) {
  const personas = personasFile();
  const byId = new Map(personas.map((persona) => [persona.id, persona]));
  const record = readJson(join(out, "capture.json"));
  const good = new Set(record.personas.filter((entry) => !entry.error).map((entry) => entry.id));
  const controls = controlPersonas(personas).map((persona) => persona.id);
  if (controls.some((id) => !good.has(id))) throw new Error("a control screen failed to capture; the run cannot be judged");
  const items = plan(sample(personas).map((persona) => persona.id).filter((id) => good.has(id)), controls);
  for (let judge = 1; judge <= JUDGES; judge += 1) {
    const dir = join(out, "judges", `judge-${judge}`);
    mkdirSync(join(dir, "images"), { recursive: true });
    copyFileSync(join(SPEC, "judge-guide.md"), join(dir, "judge-guide.md"));
    // Ordered by the opaque id, so neither persona nor variant shows in the order.
    const mine = items.filter((item) => item.judge === judge).sort((a, b) => a.item_id.localeCompare(b.item_id));
    const lines = mine.map((item) => {
      const images = { first_screen: `images/${item.item_id}-first.png`, full_page: `images/${item.item_id}-full.png` };
      const source = join(out, "shots", `${item.persona}-${item.variant}`);
      copyFileSync(`${source}-first360.png`, join(dir, images.first_screen));
      copyFileSync(`${source}-full390.png`, join(dir, images.full_page));
      return JSON.stringify({ item_id: item.item_id, profile: profileOf(byId.get(item.persona)), ...images });
    });
    writeFileSync(join(dir, "packet.jsonl"), `${lines.join("\n")}\n`);
    console.log(`judge-${judge}: ${mine.length} items`);
  }
  writeJson(join(out, "manifest.json"), items);
}

function report(out) {
  const items = readJson(join(out, "manifest.json"));
  const rows = [];
  for (let judge = 1; judge <= JUDGES; judge += 1) {
    const output = readJson(join(out, "judges", `judge-${judge}`, "scores.json"));
    const problems = checkScores(items.filter((item) => item.judge === judge).map((item) => item.item_id), output);
    if (problems.length) console.log(`judge-${judge}: ${problems.join("; ")}`);
    else rows.push(...output);
  }
  const result = evaluate(readJson(join(SPEC, "thresholds.json")), items, rows);
  writeJson(join(out, "report.json"), result);
  writeJson(join(out, "scores.json"), items.map((item) => ({ ...item, ...rows.find((row) => row.item_id === item.item_id) })));
  console.log(JSON.stringify(result, null, 1));
}

async function main(argv) {
  const [command, ...rest] = argv;
  const option = (name) => {
    const index = rest.indexOf(`--${name}`);
    return index >= 0 ? rest[index + 1] : undefined;
  };
  const out = option("out");
  if (!out || !["capture", "packets", "report"].includes(command)) {
    throw new Error("usage: home-compact-measure.mjs capture|packets|report --out DIR [--limit N]");
  }
  if (command === "capture") await capture(resolve(out), option("limit") ? Number(option("limit")) : undefined);
  else if (command === "packets") packets(resolve(out));
  else report(resolve(out));
}

if (isMain(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
