import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SITUATION_CHIP_ON } from "./flag";
import { SITUATION_STORIES, SITUATIONS, storyFor } from "./situations";

type Row = { situation: string; day: number; title: string; scene: string; action: string; ids: string[] };

const exportDir = join(process.cwd(), "../../qa/personas/runs/week2-chip-2026-12-20");
const rows = JSON.parse(readFileSync(join(exportDir, "chip-stories.json"), "utf8")) as Row[];
const head = JSON.parse(readFileSync(join(exportDir, "chip-stories.head.json"), "utf8")) as {
  situation_stories_sha256: string;
  days: number;
  rows: number;
};
const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: { id: string; text: string }[] };
const textById = new Map(registry.entries.map((entry) => [entry.id, entry.text]));

/**
 * Tuần 2: the static chip text the persona judges read (qa/personas/runs/week2-chip-2026-12-20).
 * It must stay exactly what the chip shows, or the score would describe words nobody sees.
 * Regenerate with export-chip-stories.mjs in that folder.
 */
describe("chip story export for the persona judges", () => {
  it("is still off (the export scores content only, not use)", () => {
    expect(SITUATION_CHIP_ON).toBe(false);
  });

  it("has one row per situation and day, in order", () => {
    expect(rows).toHaveLength(SITUATIONS.length * head.days);
    expect(rows).toHaveLength(head.rows);
    const expected = SITUATIONS.flatMap(({ value }) =>
      Array.from({ length: head.days }, (_, index) => `${value}:${index + 1}`),
    );
    expect(rows.map((row) => `${row.situation}:${row.day}`)).toEqual(expected);
  });

  it("carries exactly the words storyFor returns for that situation and day", () => {
    for (const row of rows) {
      const story = storyFor(row.situation as keyof typeof SITUATION_STORIES, row.day);
      expect({ title: row.title, scene: row.scene, action: row.action }).toEqual({
        title: story.headline,
        scene: story.scene,
        action: story.action,
      });
      expect(row.ids).toEqual([`${story.bundle}.headline`, `${story.bundle}.scene`, `${story.bundle}.action`]);
    }
  });

  it("points each id at a registry line with the same sentence", () => {
    for (const row of rows) {
      expect(row.ids.map((id) => textById.get(id))).toEqual([row.title, row.scene, row.action]);
    }
  });

  it("records the hash of the stories it was built from", () => {
    const hash = createHash("sha256").update(JSON.stringify(SITUATION_STORIES)).digest("hex");
    expect(head.situation_stories_sha256).toBe(hash);
  });

  it("has no row for a situation the chip does not offer", () => {
    expect(new Set(rows.map((row) => row.situation))).toEqual(new Set(SITUATIONS.map(({ value }) => value)));
  });
});
