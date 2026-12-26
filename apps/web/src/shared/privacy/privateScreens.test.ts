// Reads screen sources with Node APIs.
/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { RouteObject } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { appRoutes } from "../../app/router";
import { EXEMPT_FILES, missingQuickHideWiring, PRIVATE_SCREENS } from "./privateScreens";

const path = (file: string) => join(process.cwd(), "src", file);
const read = (file: string) => readFileSync(path(file), "utf8");

function routePaths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(route.path ? [`/${route.path.replace(/^\//, "")}`] : []),
    ...routePaths(route.children ?? []),
  ]);
}

describe("private screens list (US-28 AC-CN01, the list only)", () => {
  it("holds the screens the story names, plus month ask and Trang chủ", () => {
    expect(PRIVATE_SCREENS.map((s) => s.id)).toEqual([
      "tarot", "birth-date", "birth-date-edit", "birth-time-place", "radar-invite", "radar-recipient",
      "month-ask", "home",
    ]);
  });

  it("points only at routes and files that exist", () => {
    const known = new Set(routePaths(appRoutes));
    for (const screen of PRIVATE_SCREENS) {
      for (const route of screen.routes) expect(known, `${screen.id} ${route}`).toContain(route);
      for (const file of screen.files) expect(existsSync(path(file)), file).toBe(true);
    }
    for (const [file, reason] of Object.entries(EXEMPT_FILES)) {
      expect(existsSync(path(file)), file).toBe(true);
      expect(reason.length, file).toBeGreaterThan(10);
    }
  });

  it("demands button and clearer from every wired screen", () => {
    const offenders = PRIVATE_SCREENS.filter((s) => s.wired).flatMap((s) =>
      s.files.flatMap((file) => missingQuickHideWiring(read(file)).map((what) => `${file}: ${what}`)));
    expect(offenders).toEqual([]);
  });

  it("does not leave a screen that already has the button marked as unwired", () => {
    const unmarked = PRIVATE_SCREENS.filter((s) => !s.wired).flatMap((s) =>
      s.files.filter((file) => /<QuickHideButton\b/.test(read(file))));
    expect(unmarked).toEqual([]);
  });

  it("the wiring check notices what is missing", () => {
    expect(missingQuickHideWiring("return <main />;")).toEqual(["QuickHideButton", "useQuickHideClearer"]);
    expect(missingQuickHideWiring("useQuickHideClearer(clear); return <QuickHideButton />;")).toEqual([]);
  });
});
