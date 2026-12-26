import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import { HOC_ENABLED } from "./flag";

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Track A2 feature flag", () => {
  it("stays strictly false (OFF) until owner release decision", () => {
    expect(HOC_ENABLED).toBe(false);
  });

  it("is not imported by any file outside features/hoc/", () => {
    const webSrcDir = join(import.meta.dirname, "..", "..");
    const hocDir = join(import.meta.dirname);
    const allFiles = collectSourceFiles(webSrcDir);
    const externalImports: string[] = [];

    const importPattern = /(?:from|import\s*\()\s*["']([^"']*hoc[^"']*)["']/g;

    for (const file of allFiles) {
      if (file.startsWith(hocDir)) continue;
      const content = readFileSync(file, "utf8");
      let match: RegExpExecArray | null = importPattern.exec(content);
      while (match !== null) {
        const spec = match[1] ?? "";
        if (
          spec.includes("features/hoc") ||
          spec.endsWith("/hoc") ||
          spec.includes("/hoc/") ||
          spec === "./hoc" ||
          spec === "../hoc"
        ) {
          externalImports.push(`${relative(webSrcDir, file)} -> ${spec}`);
        }
        match = importPattern.exec(content);
      }
      importPattern.lastIndex = 0;
    }

    expect(externalImports).toEqual([]);
  });
});
