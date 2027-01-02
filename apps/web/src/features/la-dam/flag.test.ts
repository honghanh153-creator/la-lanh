import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { LA_DAM_ENABLED } from "./flag";

const featureDir = dirname(fileURLToPath(import.meta.url));

function collectRuntimeFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRuntimeFiles(full));
    } else if (
      (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))
      && !entry.name.includes(".test.")
      && !entry.name.includes(".spec.")
    ) {
      results.push(full);
    }
  }
  return results;
}

describe("Lá Dám feature flag (S8)", () => {
  it("stays strictly off", () => {
    expect(LA_DAM_ENABLED).toBe(false);
  });

  it("keeps all runtime imports strictly inside features/la-dam/", () => {
    const files = collectRuntimeFiles(featureDir);
    const importRegex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
    const violations: string[] = [];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      let match: RegExpExecArray | null;
      importRegex.lastIndex = 0;
      while ((match = importRegex.exec(content)) !== null) {
        const specifier = match[1];
        if (!specifier) continue;
        if (specifier === "react" || specifier === "react-dom") continue;
        if (specifier.startsWith(".")) {
          const target = resolve(dirname(file), specifier);
          if (!target.startsWith(featureDir)) {
            violations.push(`${file} imports outside feature: ${specifier}`);
          }
          continue;
        }
        violations.push(`${file} imports external module: ${specifier}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
