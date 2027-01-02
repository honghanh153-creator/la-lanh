// Reads screen sources with Node APIs.
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { RouteObject } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { appRoutes } from "../../app/router";
import { EXEMPT_FILES, hasTypingField, missingQuickHideWiring, PRIVATE_SCREENS } from "./privateScreens";

// The backpack route exists only while its switch is on (US-29); this file reads the switch as on so the
// list can be checked against it. The real switch stays off (features/ganh-hom-nay/flag.test.ts).
vi.mock("../../features/ganh-hom-nay/flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: false }));

const path = (file: string) => join(process.cwd(), "src", file);
const read = (file: string) => readFileSync(path(file), "utf8");

function routePaths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(route.path ? [`/${route.path.replace(/^\//, "")}`] : []),
    ...routePaths(route.children ?? []),
  ]);
}

describe("private screens list (US-28 AC-CN01, CN02)", () => {
  it("holds the screens the story names, plus month ask and Trang chủ", () => {
    expect(PRIVATE_SCREENS.map((s) => s.id)).toEqual([
      "tarot", "birth-date", "birth-date-edit", "birth-time-place", "radar-invite", "radar-recipient",
      "month-ask", "insights", "home", "backpack",
    ]);
  });

  it("points only at routes and files that exist", () => {
    const known = new Set(routePaths(appRoutes));
    for (const screen of PRIVATE_SCREENS) {
      for (const route of screen.routes) expect(known, `${screen.id} ${route}`).toContain(route);
      for (const file of [...screen.files, ...(screen.parts ?? [])]) expect(existsSync(path(file)), file).toBe(true);
    }
    for (const [file, reason] of Object.entries(EXEMPT_FILES)) {
      expect(existsSync(path(file)), file).toBe(true);
      expect(reason.length, file).toBeGreaterThan(10);
    }
  });

  it("demands button and clearer from every wired screen", () => {
    const offenders = PRIVATE_SCREENS.filter((s) => s.wired).flatMap((s) =>
      s.files.flatMap((file) => missingQuickHideWiring(
        read(file),
        s.clearerVia && { hook: s.clearerVia.hook, source: read(s.clearerVia.file) },
      ).map((what) => `${file}: ${what}`)));
    expect(offenders).toEqual([]);
  });

  it("has every listed screen wired", () => {
    expect(PRIVATE_SCREENS.filter((s) => !s.wired).map((s) => s.id)).toEqual([]);
  });

  it("refuses a typing field in a file that is neither listed nor exempt (AC-CN02)", () => {
    const known = new Set([
      ...PRIVATE_SCREENS.flatMap((s) => [...s.files, ...(s.parts ?? [])]),
      ...Object.keys(EXEMPT_FILES),
    ]);
    const sources = readdirSync(path(""), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx") && !file.includes(".test."));
    expect(sources.length).toBeGreaterThan(50);
    const typing = sources.filter((file) => hasTypingField(read(file)));
    expect(typing).toContain("features/tarot/TarotPage.tsx");
    expect(typing.filter((file) => !known.has(file))).toEqual([]);
  });

  it.each([
    ["<textarea rows={3} />", true],
    ["<input onChange={(event) => set(event.target.value)} value={x} />", true],
    ['<input onChange={() => go()} type="text" />', true],
    ['<input type="date" />', true],
    ["<input type={kind} />", true],
    ["<div contentEditable />", true],
    ['<input onChange={() => go()} type="checkbox" />', false],
    ['<input type="radio" /><p>x</p>', false],
    ["<p>input</p>", false],
  ])("reads %j as a typing field: %s", (source, expected) => {
    expect(hasTypingField(source)).toBe(expected);
  });

  it("does not leave a screen that already has the button marked as unwired", () => {
    const unmarked = PRIVATE_SCREENS.filter((s) => !s.wired).flatMap((s) =>
      s.files.filter((file) => /<QuickHideButton\b/.test(read(file))));
    expect(unmarked).toEqual([]);
  });

  it("the wiring check notices what is missing", () => {
    expect(missingQuickHideWiring("return <main />;")).toEqual(["QuickHideButton", "useQuickHideClearer"]);
    expect(missingQuickHideWiring("useQuickHideClearer(clear); return <QuickHideButton />;")).toEqual([]);
    // A clearer held in a shared hook counts only if the screen calls the hook and the hook registers.
    const screen = "useLife(reset); return <QuickHideButton />;";
    const via = { hook: "useLife", source: "useQuickHideClearer(reset);" };
    expect(missingQuickHideWiring(screen, via)).toEqual([]);
    expect(missingQuickHideWiring("return <QuickHideButton />;", via)).toEqual(["useQuickHideClearer"]);
    expect(missingQuickHideWiring(screen, { ...via, source: "" })).toEqual(["useQuickHideClearer"]);
  });
});
