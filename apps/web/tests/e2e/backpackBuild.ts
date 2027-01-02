import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, type Page } from "@playwright/test";
import { build, type Plugin } from "vite";

// #1276 / US-29. The backpack ships OFF (features/ganh-hom-nay/flag.ts). Nothing here turns it on in
// the app: a throwaway build in test-results reads the switch as true and is served on a made-up
// origin through page.route. Nothing here ships. All session data is synthetic.
export const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const ON_ORIGIN = "http://localhost:4598";

const active = { state: "active", onboarding_status: "completed", expires_at: "2027-06-30T00:00:00Z", resumed: true, session_epoch: "epoch-test" };

/**
 * What the throwaway build turns on besides the backpack. `pins`: the pin switch as well.
 * `testStore`: plugs an in-page list into the pin socket. The app has no storage for pins (the owner
 * has not chosen one, AC-P09); this one exists only here and shows what would be handed to it.
 * `compact`: Trang chủ gọn as well (home/compact/flag.ts, US-27).
 */
export type BuildOptions = { pins?: boolean; testStore?: boolean; compact?: boolean };

const TEST_STORE = `
setPinBackend({
  load: async () => (window as unknown as { e2ePins?: string[] }).e2ePins ?? [],
  save: async (codes) => { (window as unknown as { e2ePins?: string[] }).e2ePins = [...codes]; },
  clear: async () => { (window as unknown as { e2ePins?: string[] }).e2ePins = []; },
});
`;

/** Vite plugin for the throwaway build only. */
function backpackOn(options: BuildOptions, hits: { flag: number; store: number; compact: number }): Plugin {
  return {
    name: "e2e-backpack-on",
    enforce: "pre",
    load(id) {
      const path = id.replace(/\\/g, "/");
      if (path.endsWith("/src/features/ganh-hom-nay/flag.ts")) {
        hits.flag += 1;
        const code = readFileSync(id, "utf8").replace("GANH_HOM_NAY_ON = false", "GANH_HOM_NAY_ON = true");
        return options.pins ? code.replace("GHIM_BA_LO_ON = false", "GHIM_BA_LO_ON = true") : code;
      }
      if (options.compact && path.endsWith("/src/features/home/compact/flag.ts")) {
        hits.compact += 1;
        return "export const HOME_COMPACT_ON = true;\nexport function homeCompactOn() { return true; }\n";
      }
      if (options.testStore && path.endsWith("/src/features/ganh-hom-nay/pin.ts")) {
        hits.store += 1;
        return readFileSync(id, "utf8") + TEST_STORE;
      }
      return null;
    },
  };
}

export async function buildBackpackOn(name: string, options: BuildOptions = {}): Promise<string> {
  const dist = resolve(WEB_ROOT, "test-results/backpack-build", name);
  const hits = { flag: 0, store: 0, compact: 0 };
  await build({
    root: WEB_ROOT,
    configFile: resolve(WEB_ROOT, "vite.config.ts"),
    mode: "production",
    logLevel: "error",
    plugins: [backpackOn(options, hits)],
    build: { outDir: dist, emptyOutDir: true },
  });
  expect(hits.flag, "the throwaway build read the flag module").toBeGreaterThan(0);
  if (options.compact) expect(hits.compact, "the throwaway build read the compact module").toBeGreaterThan(0);
  if (options.testStore) expect(hits.store, "the throwaway build read the pin module").toBeGreaterThan(0);
  return dist;
}

const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff",
};

/** What the session calls answer: a valid session, none at all, or a dead network. */
export type SessionMode = "active" | "missing" | "offline";

/**
 * Serves the build and answers the API: only the session calls have a mock. Every other API call is
 * answered 503 and listed, so a test can assert none was made. Session calls are listed in
 * `sessionCalls`, so a test can assert the screen never asked.
 */
export async function serveBackpack(
  page: Page, dist: string, unmocked: string[], mode: SessionMode = "active", sessionCalls: string[] = [],
) {
  await page.route(`${ON_ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/v1/")) {
      const key = `${route.request().method()} ${pathname}`;
      const session = key === "GET /v1/session" || key === "POST /v1/session/renew";
      if (session) sessionCalls.push(key);
      if (mode === "offline") {
        if (!session) unmocked.push(key);
        return route.abort("internetdisconnected");
      }
      if (session) {
        if (mode === "missing") return route.fulfill({ status: 401, json: { code: "GUEST_SESSION_MISSING" } });
        return route.fulfill({ status: 200, json: active });
      }
      unmocked.push(key);
      return route.fulfill({ status: 503, json: { code: "E2E_UNMOCKED" } });
    }
    const file = join(dist, decodeURIComponent(pathname));
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : join(dist, "index.html");
    await route.fulfill({ status: 200, contentType: TYPES[extname(found)] ?? "application/octet-stream", body: readFileSync(found) });
  });
}

/** Inside the backpack screen: no sideways scroll, nothing clipped or past the edge, 44px buttons. */
export async function expectBackpackFits(page: Page, step: string) {
  const layout = await page.evaluate(() => {
    const vw = window.innerWidth;
    const all = Array.from(document.querySelectorAll<HTMLElement>("main.backpack *")).filter((el) => el.getBoundingClientRect().width > 0);
    const words = (el: Element) => el.textContent?.trim().slice(0, 40) ?? "";
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      beyond: all.filter((el) => el.getBoundingClientRect().left < -0.5 || el.getBoundingClientRect().right > vw + 0.5).map(words),
      clipped: all.filter((el) => el.matches("h1, p, button, a") && el.scrollWidth > el.clientWidth + 1).map(words),
      // The support link sits inside a sentence (AC-B21); every other button is a 44px target.
      small: Array.from(document.querySelectorAll("main.backpack button")).filter((el) => el.getBoundingClientRect().height < 43.5).map(words),
    };
  });
  expect(layout.overflow, `no horizontal scroll, ${step}`).toBeLessThanOrEqual(0);
  expect(layout.beyond, `nothing past the edge, ${step}`).toEqual([]);
  expect(layout.clipped, `no clipped text, ${step}`).toEqual([]);
  expect(layout.small, `44px targets, ${step}`).toEqual([]);
}
