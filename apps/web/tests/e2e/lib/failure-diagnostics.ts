import { writeFileSync } from "node:fs";

import type { Page, TestInfo } from "@playwright/test";

// #1149: a random red on mobile-chromium (WebKit on the Linux runner) where the first page of a
// throwaway build never shows its content. The cause is not proven and CI kept no state of the page.
// This helper only adds evidence: it listens passively while the test runs and, when the awaited
// element does not show up, attaches the page state to the test. It never changes the assertion, its
// timeout or what the page does. Tests use synthetic data only, so nothing here is personal data;
// the page text is cut short and only paths (never query strings) of requests are kept.

const MAX_LINES = 60;
const TEXT_LIMIT = 2000;
const PROBE_MS = 3000;

export type PageWatch = {
  /** One line per console error, page error, failed request, or non-2xx answer. */
  problems: string[];
  /** Requests started and not yet finished or failed, as "METHOD /path". */
  pending: () => string[];
  /** Counts so a hung fetch is told apart from a page that never asked. */
  totals: () => { started: number; finished: number; failed: number };
  /** "METHOD /v1/session +ms" for every session call, to tell one session check from two. */
  sessionCalls: () => string[];
  stop: () => void;
};

const pathOf = (url: string) => {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return "(unparsable url)";
  }
};

/** Starts passive listeners on a page. Call once, before the first goto. */
export function watchPage(page: Page): PageWatch {
  const problems: string[] = [];
  const open = new Map<object, string>();
  let started = 0;
  let finished = 0;
  let failed = 0;
  const sessionCalls: string[] = [];
  const t0 = Date.now();
  const note = (line: string) => {
    if (problems.length < MAX_LINES) problems.push(line);
  };
  const onRequest = (request: { method: () => string; url: () => string }) => {
    started += 1;
    open.set(request, `${request.method()} ${pathOf(request.url())}`);
    if (pathOf(request.url()).endsWith("/v1/session") && sessionCalls.length < MAX_LINES) sessionCalls.push(`${request.method()} +${Date.now() - t0}ms`);
  };
  const onFinished = (request: { method: () => string; url: () => string }) => {
    finished += 1;
    open.delete(request);
  };
  const onFailed = (request: { method: () => string; url: () => string; failure: () => { errorText: string } | null }) => {
    failed += 1;
    open.delete(request);
    note(`requestfailed ${request.method()} ${pathOf(request.url())}: ${request.failure()?.errorText ?? "unknown"}`);
  };
  const onResponse = (response: { status: () => number; url: () => string }) => {
    if (response.status() >= 400) note(`response ${response.status()} ${pathOf(response.url())}`);
  };
  const onConsole = (message: { type: () => string; text: () => string }) => {
    if (message.type() === "error") note(`console.error ${message.text().slice(0, 300)}`);
  };
  const onPageError = (error: Error) => note(`pageerror ${String(error.message).slice(0, 300)}`);
  // Page-side event log (focus, blur, pageshow, pagehide, visibilitychange) with times; listeners
  // only record, they never change what the page does.
  void page.addInitScript(() => {
    const w = window as unknown as { __events1149?: string[] };
    w.__events1149 = [];
    const t = performance.now();
    const log = (name: string) => { if ((w.__events1149 ?? []).length < 40) w.__events1149?.push(`${name}@${Math.round(performance.now() - t)}ms ${document.visibilityState}/${document.hasFocus()}`); };
    for (const name of ["focus", "blur", "pageshow", "pagehide"]) window.addEventListener(name, () => log(name));
    document.addEventListener("visibilitychange", () => log("visibilitychange"));
    log("init");
  }).catch(() => undefined);
  page.on("request", onRequest);
  page.on("requestfinished", onFinished);
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  return {
    problems,
    pending: () => Array.from(open.values()).slice(0, MAX_LINES),
    totals: () => ({ started, finished, failed }),
    sessionCalls: () => sessionCalls.slice(),
    stop: () => {
      page.off("request", onRequest);
      page.off("requestfinished", onFinished);
      page.off("requestfailed", onFailed);
      page.off("response", onResponse);
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
    },
  };
}

/** What the page itself says about its state; each probe is bounded so a hung page cannot hang the report. */
async function probePage(page: Page) {
  const probe = page.evaluate((limit) => {
    const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
    const nav = navigator as Navigator & { locks?: unknown };
    return {
      visibilityState: document.visibilityState,
      hasFocus: document.hasFocus(),
      readyState: document.readyState,
      isSecureContext: window.isSecureContext,
      hasNavigatorLocks: typeof nav.locks !== "undefined",
      origin: location.origin,
      path: location.pathname,
      hiddenElements: document.querySelectorAll("[hidden]").length,
      // Who is hidden, and is the "checking" screen still shown: tells a stuck session check apart
      // from content that was never rendered.
      hiddenList: Array.from(document.querySelectorAll("[hidden]")).slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} children=${el.children.length} chip=${el.querySelector(".situation-chip") ? "inside" : "no"}`),
      sessionCheckScreen: text(document.querySelector("main.session-check")) || null,
      events: (window as unknown as { __events1149?: string[] }).__events1149 ?? null,
      groupCount: document.querySelectorAll('[role="group"]').length,
      chipCount: document.querySelectorAll(".situation-chip").length,
      scripts: Array.from(document.scripts).map((s) => s.src.replace(/^[a-z]+:\/\/[^/]+/, "")).slice(0, 10),
      mainText: text(document.querySelector("main")),
      mainTextIncludingHidden: text(document.querySelector("#root")),
    };
  }, TEXT_LIMIT);
  const timeout = new Promise<{ probeError: string }>((resolve) => setTimeout(() => resolve({ probeError: `page.evaluate did not answer in ${PROBE_MS}ms` }), PROBE_MS));
  return Promise.race([probe, timeout]).catch((error: unknown) => ({ probeError: String(error).slice(0, 300) }));
}

/** Builds the report and attaches it to the test. Never throws. */
export async function attachPageDiagnostics(page: Page, watch: PageWatch, testInfo: TestInfo, what: string): Promise<void> {
  try {
    const state = await probePage(page);
    const report = {
      what,
      project: testInfo.project.name,
      state,
      requests: watch.totals(),
      sessionCalls: watch.sessionCalls(),
      pending: watch.pending(),
      problems: watch.problems,
    };
    const file = testInfo.outputPath(`page-diagnostics-1149-${Date.now()}.json`);
    writeFileSync(file, JSON.stringify(report, null, 2).slice(0, 20000));
    await testInfo.attach("page-diagnostics-1149.json", { path: file, contentType: "application/json" });
    // Also in the CI log: the list reporter prints test stdout, so a red run explains itself even before the artifact is opened.
    console.log(`page-diagnostics-1149 ${JSON.stringify(report).slice(0, 6000)}`);
  } catch (error) {
    await testInfo.attach("page-diagnostics-1149-error.txt", { body: String(error).slice(0, 500), contentType: "text/plain" }).catch(() => undefined);
  }
}
