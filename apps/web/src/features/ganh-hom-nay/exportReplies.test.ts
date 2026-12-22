import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

import { buildReplyExport } from "./exportReplies";

describe("US-29 reply export for the simulated readers (AC-M03)", () => {
  const registryPath = join(process.cwd(), "../api/app/domains/content/copy_registry.json");
  const registryHash = createHash("sha256").update(readFileSync(registryPath)).digest("hex");
  const out = buildReplyExport({ sha: "test", registryHash });

  it("lists every combination once, with the flag off and a segment list for each", () => {
    expect(out.flag_on).toBe(false);
    expect(out.count).toBe(out.replies.length);
    expect(new Set(out.replies.map((r) => r.combo_id)).size).toBe(out.count);
    expect(out.count).toBe((17 + 136 + 680 + 1) * 9);
    for (const reply of out.replies) {
      expect(reply.segments.length).toBeGreaterThan(0);
      expect(reply.output_text.length).toBeGreaterThan(1);
      expect(reply.ids.length).toBeGreaterThan(1);
    }
  });

  it("writes the file when asked: BACKPACK_EXPORT_PATH=<file> pnpm --filter web test exportReplies", () => {
    const path = process.env.BACKPACK_EXPORT_PATH;
    if (!path) return;
    let sha = "unknown";
    try {
      sha = execFileSync("/usr/bin/git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    } catch {
      /* keep "unknown": the export still says which table it was built from */
    }
    writeFileSync(path, JSON.stringify(buildReplyExport({ sha, registryHash }), null, 1));
  });
});
