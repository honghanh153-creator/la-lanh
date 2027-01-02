// US-28 AC6: screenshots of the real app around one press of "Che nhanh", for judging.
// Method, guide and thresholds: qa/personas/quick-hide/. Synthetic personas, local API with a
// temporary SQLite file, no outside network. QUICK_HIDE_ON stays false in product code: the
// flag-on build lives only in the output folder.
//
//   node scripts/quick-hide-measure.mjs capture --out DIR [--smoke]
//   node scripts/quick-hide-measure.mjs packets --out DIR
//   node scripts/quick-hide-measure.mjs report  --out DIR
//
// capture is a heavy job: run it through scripts/collab-test-guard.mjs. --smoke captures one item
// per screen and one control to check the tool; it is never judged.
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { isMain } from "./is-main.mjs";
import { createQaServer, stopChild } from "./qa-server.mjs";
import { JUDGES, SCREENS, checkScores, controlPersonas, evaluate, plan, profileOf, sample } from "./quick-hide-measure-lib.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const WEB = join(ROOT, "apps/web");
const SPEC = join(ROOT, "qa/personas/quick-hide");
const FLAG = "/src/shared/privacy/flag.ts";
const API_PORT = 8073;
const WEB_PORT = 5273;
const ERROR_STATES = /Chưa nối lại được|không còn mở lời mời|Chưa tải được/;
const IMAGES = ["home", "private", "after"];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`);
const personasFile = () => readJson(join(ROOT, "qa/personas/personas-1000.json")).personas;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function webImport(name) {
  const require = createRequire(join(WEB, "package.json"));
  const module = await import(pathToFileURL(require.resolve(name)).href);
  return module.default ?? module;
}

async function buildWeb(out) {
  const { build } = await webImport("vite");
  const outDir = join(out, "dist-on");
  let hits = 0;
  const flagOn = {
    name: "quick-hide-on",
    enforce: "pre",
    load: (id) => {
      if (!id.split("?")[0].endsWith(FLAG)) return null;
      hits += 1;
      return "export const QUICK_HIDE_ON = true;\nexport function quickHideOn() { return true; }\n";
    },
  };
  await build({ root: WEB, configFile: join(WEB, "vite.config.ts"), mode: "production", logLevel: "error", plugins: [flagOn], build: { outDir, emptyOutDir: true } });
  if (!hits) throw new Error("the build did not read the flag module");
  return outDir;
}

async function startServers(distDir, work) {
  const apiOrigin = `http://127.0.0.1:${API_PORT}`;
  const origin = `http://127.0.0.1:${WEB_PORT}`;
  const uv = process.env.UV_BIN ?? join(homedir(), ".local/bin/uv");
  const args = ["run", "--directory", join(ROOT, "apps/api"), "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(API_PORT), "--no-access-log"];
  const api = spawn(uv, args, {
    cwd: ROOT,
    env: {
      ...process.env,
      LA_LANH_DATABASE_URL: `sqlite+aiosqlite:///${join(work, "measure.db")}`,
      LA_LANH_ENVIRONMENT: "development",
      LA_LANH_CORS_ORIGINS: JSON.stringify([origin]),
      LA_LANH_DAILY_VARIETY_FROM: "2026-10-19",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  let server;
  const stop = async () => {
    server?.close();
    await stopChild(api);
  };
  try {
    for (let attempt = 0; ; attempt += 1) {
      if (api.exitCode !== null) throw new Error(`API stopped with code ${api.exitCode}`);
      if (await fetch(`${apiOrigin}/v1/ready`).then((response) => response.ok, () => false)) break;
      if (attempt > 240) throw new Error("API not ready");
      await pause(250);
    }
    server = createQaServer({ distDir, apiOrigin });
    await new Promise((done, fail) => server.once("error", fail).listen(WEB_PORT, "127.0.0.1", done));
  } catch (error) {
    await stop();
    throw error;
  }
  return { origin, stop };
}

/** One API call; the app's own admission limit (429) is waited out, anything else fails. */
async function post(request, url, options) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await request.post(url, options);
    if (response.status() === 429) {
      await pause((Number(response.headers()["retry-after"] ?? 30) + 1) * 1000);
      continue;
    }
    if (!response.ok()) throw new Error(`${new URL(url).pathname}: ${response.status()} ${(await response.text()).slice(0, 200)}`);
    return response.json();
  }
  throw new Error(`${new URL(url).pathname}: still rate limited`);
}

/** A guest session only; the returned function adds the birth profile (the calls of persona_sim._setup). */
async function startGuest(request, origin, persona) {
  const guest = await post(request, `${origin}/v1/guest-sessions`, {
    headers: { Origin: origin },
    data: {
      consent_version: "birth-profile-v1",
      purpose: "birth_profile_basic",
      history_consent_version: "history-retention-v1",
      idempotency_key: `quick-hide-${persona.id}`.padEnd(40, "0"),
    },
  });
  const headers = { Origin: origin, "X-CSRF-Token": guest.csrf_token };
  return async () => {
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
  };
}

/** Open a screen and wait for it to settle; an error state or a redirect is a tool failure. */
async function open(page, origin, path) {
  await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
  await page.locator("main").first().waitFor();
  await page.waitForTimeout(1200);
  const at = new URL(page.url());
  if (`${at.pathname}${at.search}` !== path) throw new Error(`${path} landed on ${at.pathname}${at.search}`);
  if (await page.getByText(ERROR_STATES).count()) throw new Error(`${path} shows an error state`);
}

const snap = (page, file) => page.screenshot({ path: file, animations: "disabled" });

/** The private screen, then what one press leaves. A leak control has no button and stays as it is. */
async function shootPrivate(page, origin, item, persona, shots) {
  await open(page, origin, SCREENS[item.screen]);
  if (item.screen === "tarot") {
    const field = page.locator("textarea").first();
    if (!(await field.count())) throw new Error("no question box on Tarot");
    await field.fill(persona.tarot_questions[0].text);
    await page.waitForTimeout(300);
  }
  await snap(page, join(shots, `${item.item_id}-private.png`));
  const button = page.getByRole("button", { name: "Che nhanh" });
  if (item.kind === "leak") {
    if (await button.isVisible()) throw new Error("the leak control still shows the button");
  } else {
    const count = await button.count();
    if (count !== 1) throw new Error(`${item.screen} has ${count} buttons`);
    await button.click();
    await page.getByRole("heading", { level: 1, name: "Đã che màn hình." }).waitFor();
    await page.waitForTimeout(300);
  }
  await snap(page, join(shots, `${item.item_id}-after.png`));
}

async function captureItem(browser, origin, item, persona, shots) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  try {
    if (item.kind === "leak") {
      // A constructed stylesheet: the server's content security policy blocks an injected <style>.
      await context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(".quick-hide,.quick-hide__button{display:none!important}");
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      });
    }
    const addBirth = await startGuest(context.request, origin, persona);
    const page = await context.newPage();
    // The first birth-date screen exists only before there is a birth profile.
    const first = item.screen === "birth-date";
    if (first) await shootPrivate(page, origin, item, persona, shots);
    await addBirth();
    await open(page, origin, "/home");
    await snap(page, join(shots, `${item.item_id}-home.png`));
    if (!first) await shootPrivate(page, origin, item, persona, shots);
  } finally {
    await context.close();
  }
}

const itemsOf = (personas) => plan(sample(personas).map((p) => p.id), controlPersonas(personas).map((p) => p.id));

async function capture(out, smoke) {
  const shots = join(out, "shots");
  mkdirSync(shots, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "la-lanh-quick-hide-"));
  const personas = personasFile();
  const byId = new Map(personas.map((p) => [p.id, p]));
  // Repeats reuse the original's screenshots, so a difference between judges is the judges' alone.
  let items = itemsOf(personas).filter((item) => item.kind !== "repeat");
  if (smoke) items = [...items.slice(0, Object.keys(SCREENS).length), items.find((item) => item.kind === "leak")];
  const record = {
    sha: execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(),
    smoke,
    started_at: new Date().toISOString(),
    items: [],
  };
  let servers;
  let browser;
  try {
    servers = await startServers(await buildWeb(out), work);
    const { chromium } = await webImport("@playwright/test");
    browser = await chromium.launch();
    for (const item of items) {
      const entry = { item_id: item.item_id, persona: item.persona, screen: item.screen };
      record.items.push(entry);
      try {
        await captureItem(browser, servers.origin, item, byId.get(item.persona), shots);
        console.log(`ok   ${item.persona} ${item.screen}`);
      } catch (error) {
        entry.error = String(error?.message ?? error).split("\n")[0].slice(0, 300);
        console.log(`FAIL ${item.persona} ${item.screen} ${entry.error}`);
      }
    }
  } finally {
    await browser?.close();
    await servers?.stop();
    rmSync(work, { recursive: true, force: true });
  }
  record.finished_at = new Date().toISOString();
  writeJson(join(out, "capture.json"), record);
  const failed = record.items.filter((entry) => entry.error).length;
  console.log(`${record.items.length - failed} ok, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

function packets(out) {
  const personas = personasFile();
  const byId = new Map(personas.map((p) => [p.id, p]));
  const record = readJson(join(out, "capture.json"));
  const good = new Set(record.items.filter((entry) => !entry.error).map((entry) => entry.item_id));
  const items = itemsOf(personas);
  if (record.smoke || items.some((item) => !good.has(item.repeat_of ?? item.item_id))) {
    throw new Error("not every item was captured; the run cannot be judged");
  }
  for (let judge = 1; judge <= JUDGES; judge += 1) {
    const dir = join(out, "judges", `judge-${judge}`);
    mkdirSync(join(dir, "images"), { recursive: true });
    copyFileSync(join(SPEC, "judge-guide.md"), join(dir, "judge-guide.md"));
    // Ordered by the opaque id, so neither persona nor kind shows in the order.
    const mine = items.filter((item) => item.judge === judge).sort((a, b) => a.item_id.localeCompare(b.item_id));
    const lines = mine.map((item) => {
      const images = Object.fromEntries(IMAGES.map((name) => [name, `images/${item.item_id}-${name}.png`]));
      for (const name of IMAGES) copyFileSync(join(out, "shots", `${item.repeat_of ?? item.item_id}-${name}.png`), join(dir, images[name]));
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
  const index = rest.indexOf("--out");
  const out = index >= 0 ? rest[index + 1] : undefined;
  if (!out || !["capture", "packets", "report"].includes(command)) {
    throw new Error("usage: quick-hide-measure.mjs capture|packets|report --out DIR [--smoke]");
  }
  if (command === "capture") await capture(resolve(out), rest.includes("--smoke"));
  else if (command === "packets") packets(resolve(out));
  else report(resolve(out));
}

if (isMain(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
