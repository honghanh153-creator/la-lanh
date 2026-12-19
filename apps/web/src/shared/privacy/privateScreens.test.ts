import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import { PRIVATE_SCREENS } from "./privateScreens";

const SRC = join(__dirname, "..", "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/** True when the file has a `<textarea>` or a text-like `<input>` (not a checkbox, radio, range, hidden or read-only one). */
function hasFreeText(source: string): boolean {
  if (/<textarea\b/.test(source) || /contentEditable/i.test(source)) return true;
  for (const match of source.matchAll(/<input\b/g)) {
    const rest = source.slice(match.index, match.index + 900);
    const tag = rest.slice(0, rest.indexOf("/>") === -1 ? rest.length : rest.indexOf("/>"));
    if (/type=["'](checkbox|radio|range|hidden|button|submit|file)["']/.test(tag) || /\breadOnly\b/.test(tag)) continue;
    return true;
  }
  return false;
}

// US-28 AC-CN02: a new text box must be listed, wired or exempted with a reason.
describe("private screens list", () => {
  const files = sourceFiles(SRC).map((path) => ({ path: relative(SRC, path).split("\\").join("/"), source: readFileSync(path, "utf8") }));

  it("lists every file that has a free-text control", () => {
    const missing = files.filter((file) => hasFreeText(file.source) && !(file.path in PRIVATE_SCREENS)).map((file) => file.path);
    expect(missing, "thêm file này vào PRIVATE_SCREENS (wired, todo hoặc exempt kèm lý do)").toEqual([]);
  });

  it("has no entry for a file that is gone or has no text control any more", () => {
    const stale = Object.keys(PRIVATE_SCREENS).filter((path) => {
      const file = files.find((item) => item.path === path);
      return !file || !hasFreeText(file.source);
    });
    expect(stale).toEqual([]);
  });

  it("wired screens show the button and register a clearer", () => {
    for (const [path, screen] of Object.entries(PRIVATE_SCREENS)) {
      if (screen.status !== "wired") continue;
      const source = files.find((file) => file.path === path)?.source ?? "";
      expect(source, path).toMatch(/useQuickHideClearer\(/);
      expect(source, path).toMatch(/<QuickHideButton\b/);
    }
  });

  it("gives every exemption a reason", () => {
    for (const [path, screen] of Object.entries(PRIVATE_SCREENS)) {
      if (screen.status === "exempt") expect(screen.reason.trim().length, path).toBeGreaterThan(10);
    }
  });

  it("keeps the unfinished list in view (empty means Che nhanh covers every screen)", () => {
    const todo = Object.entries(PRIVATE_SCREENS).filter(([, screen]) => screen.status === "todo").map(([path]) => path);
    // Not a failure today: the list is the task list. It must only get shorter.
    expect(todo.length).toBeLessThanOrEqual(6);
  });
});
