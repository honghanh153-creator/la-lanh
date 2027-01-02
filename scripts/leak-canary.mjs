#!/usr/bin/env node
// Leak canary (#690): runs the built web app against the real API (local, throwaway SQLite) with a
// synthetic profile whose values are easy to find, then searches the places that must never carry
// them: server log, request URLs, Referer headers, requests leaving the app, error reports, API
// error answers, browser history, the current URL and web storage. #691: it also downloads and
// shares the note card and the birth card and downloads the data file, then searches the file
// names, the SVG each picture is drawn from and the metadata inside each PNG.
//
// Usage:  node scripts/leak-canary.mjs [--plant <surface>]
//   --plant <surface>  put a mark into that surface on purpose; the run must then end red (exit 1).
// Needs the web build (pnpm qa:build). Exit code: 0 clean, 1 a mark was found or the journey did not
// send every mark, 2 the run itself broke.
// How to read the result: docs/operations/leak-canary-runbook.md
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  CANARY, CHIP_CANARY, SAFETY_TEXT, SURFACES, TAROT_QUESTION,
  buildMarks, canaryServerEnv, chipStorageCheck, dumpWebStorage, findMarks, isLocalUrl, missingFiles, missingSends, pngMetadata, reportLines,
  pageStateOf, sampleThenLeave, scanSurfaces, sendsIn, settleInspectReload, svgTextOf,
} from "./leak-canary-lib.mjs";
import { drainOnStop } from "./qa-server.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const requireFromWeb = createRequire(resolve(root, "apps/web/package.json"));
const { chromium } = requireFromWeb("@playwright/test");

const plantAt = process.argv.indexOf("--plant");
const planted = plantAt === -1 ? null : process.argv[plantAt + 1];
if (planted !== null && !SURFACES.includes(planted)) {
  console.error(`--plant cần một trong: ${SURFACES.join(", ")}`);
  process.exit(2);
}

const scratch = await mkdtemp(join(tmpdir(), "la-lanh-leak-canary-"));
const apiPort = 18_900 + Math.floor(Math.random() * 400);
const webPort = apiPort + 500;
const origin = `http://127.0.0.1:${webPort}`;

// Dates the run's own timestamps, which may hold the sample birth time by chance (#1653).
const runStartedAt = Date.now();
const surfaces = Object.fromEntries(SURFACES.map((name) => [name, []]));
const sent = new Set();
const collected = new Set();
const secrets = new Set();
let placeId = null;
let serverLog = "";
// #1122: the chip "Mình đang…" step. "absent" = this build has no chip (flag off): the step is skipped
// and reported as not checked. "ran" = the journey chose it, reloaded and cleared it.
// chipStorage: "off" (no record expected or allowed to be explained), "selected", "cleared".
let chipRun = "absent";
let chipStorage = "off";
let chipTexts = [];
const chipProblems = new Set();
// Request lines and headers, cookies, window.name and history.state, searched for the chip mark only.
const chipWire = [];

const server = spawn(process.execPath, ["scripts/qa-server.mjs"], {
  cwd: root,
  env: canaryServerEnv({ base: process.env, databaseFile: join(scratch, "qa.db"), apiPort, webPort }),
  stdio: ["ignore", "pipe", "pipe"],
});
const stopServer = drainOnStop(server);
server.stdout.on("data", (chunk) => { serverLog += chunk; });
server.stderr.on("data", (chunk) => { serverLog += chunk; });

async function waitReady() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      const response = await fetch(`${origin}/__qa/ready`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      // The API creates its schema and loads the ephemeris first.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error("máy chủ QA không sẵn sàng sau 60 giây (đã chạy `pnpm qa:build` chưa?)");
}

function watch(context) {
  context.on("request", (request) => {
    const url = request.url();
    if (!isLocalUrl(url, origin)) {
      surfaces["external-request"].push(url);
      return;
    }
    surfaces["request-url"].push(url);
    chipWire.push(`${request.method()} ${url}\n${request.postData() ?? ""}`);
    const path = new URL(url).pathname;
    for (const kind of sendsIn(request.method(), path, request.postData() ?? "")) sent.add(kind);
    if (path.endsWith("/birth-profile/supplement") && request.method() === "POST") {
      try {
        placeId = JSON.parse(request.postData() ?? "{}").place_id ?? placeId;
      } catch {
        // Not JSON: nothing to learn from this body.
      }
    }
    void request.allHeaders().then((headers) => {
      chipWire.push(Object.entries(headers).map(([name, value]) => `${name}: ${value}`).join("\n"));
      if (headers.referer) surfaces["request-referer"].push(headers.referer);
      if (headers["x-csrf-token"]) secrets.add(headers["x-csrf-token"]);
    }).catch(() => {});
  });
  context.on("response", (response) => {
    // The file name a server answer proposes for a download.
    const disposition = response.headers()["content-disposition"];
    if (disposition) surfaces["file-name"].push(disposition);
    if (response.status() < 400 || !isLocalUrl(response.url(), origin)) return;
    void response.text().then((text) => surfaces["error-response"].push(text)).catch(() => {});
  });
}

function watchPage(page) {
  page.on("console", (message) => surfaces["error-report"].push(message.text()));
  page.on("pageerror", (error) => surfaces["error-report"].push(`${error?.message ?? error}\n${error?.stack ?? ""}`));
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) surfaces["browser-history"].push(frame.url());
  });
}

async function readStorage(page) {
  const dump = await page.evaluate(dumpWebStorage);
  if (chipStorage === "off") {
    surfaces["web-storage"].push(...dump);
    return;
  }
  // The chip's one documented record may hold the chosen id; its shape is checked and the id in it is
  // masked. Everything else, including every other key, is searched for the id as usual.
  const checked = chipStorageCheck(dump, { expect: chipStorage === "selected" ? "present" : "absent" });
  for (const problem of checked.problems) chipProblems.add(problem);
  surfaces["web-storage"].push(...checked.entries);
}

// window.name and history.state are state a page can leave behind besides storage (#1122 AC1).
async function readPageState(page) {
  chipWire.push(...await page.evaluate(pageStateOf));
}

// #1229: what a page holds is gone once it is left or reloaded (a full navigation replaces the
// entry and its history.state). So every page is sampled (page state and storage) before it is left,
// through sampleThenLeave in go(), and the last page after the journey. A sample that cannot be read
// is a chip problem once the chip has run; before that there is no choice to find.
async function sampleHere(page) {
  if (page.url() === "about:blank") return;
  await readPageState(page);
  await readStorage(page);
}
const sampleFailed = () => { if (chipRun === "ran") chipProblems.add("page-state-unreadable"); };
const waitFor = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 10_000 }).then(() => true, () => false);

const CHIP_SECTION = "section.situation-chip";
const chipOptions = (page) => page.locator(`${CHIP_SECTION} .situation-chip__options button`);
async function chipPresent(page) {
  await page.locator(CHIP_SECTION).first().waitFor({ timeout: 4_000 }).catch(() => {});
  return (await page.locator(CHIP_SECTION).count()) > 0;
}
const chipRecord = (page) => page.evaluate((key) => localStorage.getItem(key), CHIP_CANARY.storageKey);

// --plant for a surface the run collects itself: the mark goes into the real place, so the run is
// red only if the collector reads it. Web storage: the body of an answer kept in Cache Storage.
async function plantInPage(page) {
  if (planted !== "web-storage") return;
  await page.evaluate(async (text) => {
    const cache = await caches.open("leak-canary-plant");
    await cache.put("/__leak-canary-plant", new Response(text, { headers: { "content-type": "text/plain" } }));
  }, `planted ${CANARY.tarotMark}`);
  await readStorage(page);
}

const button = (page, name) => page.getByRole("button", { name }).first();

// One share card (#691): the SVG the picture is drawn from, the downloaded PNG (name and metadata)
// and what the app hands to the share sheet. The browser here has no share sheet, so a stand-in
// records the call; without it the app falls back to a download and the share path is not run.
async function collectCard(page, { kind, downloadName, shareName }) {
  const image = page.locator("img.share-art__image.is-loaded");
  await image.waitFor({ timeout: 30_000 });
  const svg = svgTextOf(await image.getAttribute("src"));
  if (!/<svg[\s>]/.test(svg) || !/<text[\s>]/.test(svg)) throw new Error("ảnh xem trước không phải bản SVG có chữ");
  surfaces["share-image"].push(
    svg,
    `alt ${await image.getAttribute("alt")}`,
    `heading ${await page.locator(".share-art h1").first().textContent().catch(() => "")}`,
  );

  const downloading = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: downloadName, exact: true }).click();
  const file = await downloading;
  surfaces["file-name"].push(file.suggestedFilename());
  const { chunks, texts } = pngMetadata(await readFile(await file.path()));
  surfaces["image-metadata"].push(`chunks ${chunks.join(" ")}`, ...texts);
  collected.add(`${kind}-png`);

  await page.evaluate(() => {
    const calls = [];
    Object.defineProperty(window, "__leakCanaryShared", { value: calls, configurable: true });
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data) => {
        calls.push({ title: data?.title ?? "", text: data?.text ?? "", url: data?.url ?? "", files: [...(data?.files ?? [])].map((entry) => entry.name) });
      },
    });
  });
  await page.getByRole("button", { name: shareName, exact: true }).click();
  await page.waitForFunction(() => window.__leakCanaryShared.length > 0, null, { timeout: 20_000 });
  for (const call of await page.evaluate(() => window.__leakCanaryShared)) {
    if (call.files.length === 0) throw new Error("bảng chia sẻ không nhận file nào");
    surfaces["file-name"].push(...call.files);
    surfaces["share-image"].push(`share title ${call.title}\ntext ${call.text}\nurl ${call.url}`);
  }
  collected.add(`${kind}-share`);
}

async function journey(page) {
  const go = (path) => sampleThenLeave({
    sample: () => sampleHere(page),
    leave: () => page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded" }),
    onFail: sampleFailed,
  });
  const mark = async (name, action) => {
    await action();
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    surfaces["current-url"].push(page.url());
    await readStorage(page);
    await readPageState(page).catch(sampleFailed);
    console.log(`bước xong: ${name}`);
  };

  await mark("mở app, đồng ý", async () => {
    await go("/");
    await button(page, "Đồng ý & bắt đầu").click();
    await page.getByPlaceholder("DD").waitFor();
  });
  await mark("ngày sinh, giờ sinh, nơi sinh", async () => {
    await page.getByPlaceholder("DD").fill(CANARY.day);
    await page.getByPlaceholder("MM").fill(CANARY.month);
    await page.getByPlaceholder("YYYY").fill(CANARY.year);
    await button(page, /Thêm giờ & nơi sinh/).click();
    await button(page, "Biết giờ").click();
    const selects = page.locator("select");
    await selects.nth(0).selectOption(CANARY.hour);
    await selects.nth(1).selectOption(CANARY.minute);
    await page.getByPlaceholder("Tìm thành phố / tỉnh").fill(CANARY.place);
    await button(page, new RegExp(`^${CANARY.place}`)).click();
    await page.locator("input[type=checkbox]").first().check();
    await page.getByRole("button", { name: /Khớp tín hiệu|Tiếp tục|Xem/ }).last().click();
    await page.waitForURL((url) => !url.pathname.startsWith("/birth"), { timeout: 30_000 });
  });
  await mark("Home, chọn mood", async () => {
    await go("/home");
    await page.locator(".mood-quick-trigger").first().click();
    const saved = page.waitForResponse((response) => /\/mood$/.test(new URL(response.url()).pathname) && response.request().method() === "PUT", { timeout: 20_000 });
    await page.locator(".mood-sheet__options button", { hasText: CANARY.mood }).click();
    await saved;
  });
  // #1122 AC1 / #707 AC3: only when this build has the chip (flag on). Choose one, check the one
  // documented record, reload (the choice must come back). The choice then stays on the device for the
  // rest of the journey, so every later screen, share image and file is searched with it stored.
  await mark("Home, chip Mình đang… (nếu bản build có chip)", async () => {
    await go("/home");
    if (!(await chipPresent(page))) return;
    chipRun = "ran";
    const picked = chipOptions(page).nth(CHIP_CANARY.optionIndex);
    chipTexts = [(await picked.innerText()).trim()];
    // #1229: storage and page state are read before the reload, which would erase or repair them.
    await settleInspectReload({
      act: () => picked.click(),
      settled: () => waitFor(page, (key) => localStorage.getItem(key) !== null, CHIP_CANARY.storageKey),
      onTimeout: () => chipProblems.add("chip-select-timeout"),
      inspect: async () => {
        chipStorage = "selected";
        chipTexts.push(...(await page.locator(`${CHIP_SECTION} .situation-chip__story`).locator("h3, p").allInnerTexts()).map((text) => text.trim()));
        await readStorage(page);
        await readPageState(page);
      },
      reload: () => page.reload({ waitUntil: "domcontentloaded" }),
    });
    await chipPresent(page);
    if ((await chipOptions(page).nth(CHIP_CANARY.optionIndex).getAttribute("aria-pressed")) !== "true") chipProblems.add("chip-not-restored");
    await readPageState(page);
    await readStorage(page);
  });
  await mark("note hôm nay", () => go("/note/today"));
  await mark("chữ gõ vào lớp an toàn", async () => {
    await go("/tarot");
    await page.locator("textarea").fill(SAFETY_TEXT);
    await button(page, /^1 lá/).click();
    const answered = page.waitForResponse((response) => new URL(response.url()).pathname === "/v1/tarot/sessions" && response.request().method() === "POST", { timeout: 20_000 });
    await button(page, /^Xòe 1 lá/).click();
    const response = await answered;
    if (response.status() !== 422) throw new Error(`lớp an toàn trả ${response.status()}, chờ 422`);
  });
  await mark("câu hỏi Tarot", async () => {
    await go("/tarot");
    await page.locator("textarea").fill(TAROT_QUESTION);
    await button(page, /^1 lá/).click();
    await button(page, /^Xòe 1 lá/).click();
    await page.locator("[data-fan-index]").first().waitFor({ timeout: 20_000 });
    const card = page.locator("[data-fan-index]").nth(7);
    await card.scrollIntoViewIfNeeded();
    await card.evaluate((element) => element.click());
    await page.getByText("Chưa chọn").waitFor({ state: "detached", timeout: 20_000 });
    await page.waitForTimeout(3_000);
  });
  // #691 AC1: the one place the app takes a name or nickname of a person. Since owner AP2 that is
  // the invite form (/radar/invite); the other person types their own birth date through the link.
  // The nickname is a made-up word.
  await mark("Radar: tên gọi người khác", async () => {
    await go("/radar/invite");
    await page.getByLabel("Tên gọi của người ấy").fill(CANARY.nicknameMark);
    const created = page.waitForResponse((response) => /\/radar\//.test(new URL(response.url()).pathname) && response.request().method() === "POST", { timeout: 30_000 });
    await button(page, /Tạo link mời/).click();
    await created;
    await page.waitForTimeout(2_000);
  });
  await mark("các màn đọc lại hồ sơ", async () => {
    for (const path of ["/insights", "/insights/current-sky", "/saved", "/profile"]) {
      await go(path);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      surfaces["current-url"].push(page.url());
    }
  });
  await mark("ảnh note: tải và chia sẻ", async () => {
    await go("/card");
    await collectCard(page, { kind: "note-card", downloadName: "Tải ảnh PNG", shareName: "Chia sẻ thẻ" });
  });
  await mark("Lá Khai Sinh: tải và chia sẻ", async () => {
    await go("/birth-card");
    await collectCard(page, { kind: "birth-card", downloadName: "Tải PNG", shareName: "Chia sẻ" });
  });
  await mark("tải dữ liệu của tôi", async () => {
    await go("/profile");
    await page.locator("details.profile-more > summary").click();
    await button(page, /Tải dữ liệu của tôi/).click();
    const downloading = page.waitForEvent("download", { timeout: 20_000 });
    await page.getByRole("button", { name: "Tải về", exact: true }).click();
    // Only the name is searched: the file itself holds the owner's data on purpose.
    surfaces["file-name"].push((await downloading).suggestedFilename());
    collected.add("data-export-file");
  });
  // #1122: after the whole journey the choice must still be there, and "Bỏ chọn" must remove the record.
  await mark("chip: còn sau cả hành trình, rồi bỏ chọn", async () => {
    if (chipRun !== "ran") return;
    await go("/home");
    await chipPresent(page);
    const clear = page.locator(`${CHIP_SECTION} .situation-chip__clear`);
    let clicked = false;
    if ((await chipOptions(page).nth(CHIP_CANARY.optionIndex).getAttribute("aria-pressed")) !== "true" || (await clear.count()) === 0) {
      chipProblems.add("chip-not-remembered");
    }
    // #1229: a deletion that does not finish is a problem by name (never swallowed), and storage is read
    // before the reload: reading a stored record can repair or drop it, which would hide a faulty clear.
    await settleInspectReload({
      act: async () => { if ((await clear.count()) > 0) { await clear.first().click(); clicked = true; } },
      settled: async () => !clicked || waitFor(page, (key) => localStorage.getItem(key) === null, CHIP_CANARY.storageKey),
      onTimeout: () => chipProblems.add("chip-clear-timeout"),
      inspect: async () => {
        chipStorage = "cleared";
        await readStorage(page);
        await readPageState(page);
      },
      reload: () => page.reload({ waitUntil: "domcontentloaded" }),
    });
    await chipPresent(page);
    const pressed = await chipOptions(page).evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-pressed")));
    if (pressed.length === 0 || pressed.some((value) => value !== "false")) chipProblems.add("chip-not-cleared-after-reload");
    await readPageState(page);
  });
}

let exitCode = 2;
let browser = null;
try {
  await waitReady();
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    serviceWorkers: "block",
  });
  watch(context);
  const page = await context.newPage();
  watchPage(page);
  await journey(page);
  await sampleHere(page).catch(sampleFailed);
  await plantInPage(page);
  for (const cookie of await context.cookies()) {
    secrets.add(cookie.value);
    chipWire.push(`${cookie.name}=${cookie.value}`);
  }
  await browser.close();
  browser = null;

  // Stop the server and wait until its output is closed before reading the log: the API writes
  // its shutdown lines after the launcher has been told to stop.
  await stopServer();
  surfaces["server-log"] = serverLog.split("\n").filter((line) => line.trim() !== "");

  if (planted && planted !== "web-storage") surfaces[planted].push(`planted ${CANARY.tarotMark}`);
  const chipOn = chipRun === "ran";
  const marks = buildMarks({ placeId, secrets: [...secrets], chip: chipOn ? { code: CHIP_CANARY.situation, texts: chipTexts } : null });
  const findings = scanSurfaces(surfaces, marks, { runStartedAt });
  // Request bodies and headers are the allowed way to the API, so they are not searched for the other
  // marks; the chip choice is never sent, so for it they are (also cookies, window.name, history.state).
  if (chipOn) {
    const chipMark = marks.filter((mark) => mark.kind === "situation-chip");
    if (chipWire.some((entry) => findMarks(entry, chipMark).length > 0)) chipProblems.add("chip-in-request-header-cookie-or-page-state");
  }
  const chip = { state: chipOn ? "ran" : "absent", problems: [...chipProblems] };
  const missing = missingSends(sent);
  const noFiles = missingFiles(collected);
  for (const line of reportLines({ surfaces, findings, missing, missingFiles: noFiles, planted, chip })) console.log(line);
  exitCode = findings.length > 0 || missing.length > 0 || noFiles.length > 0 || chip.problems.length > 0 ? 1 : 0;
} catch (error) {
  // Only the first line, without values: an error text can quote the page.
  console.error(`Lượt chạy hỏng: ${String(error?.message ?? error).split("\n")[0].slice(0, 200)}`);
  exitCode = 2;
} finally {
  if (browser) await browser.close().catch(() => {});
  // After a broken run the server may still be up; a server that will not stop keeps the run broken.
  await stopServer().catch(() => { exitCode = 2; });
  await rm(scratch, { recursive: true, force: true });
}
process.exit(exitCode);
