import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SITUATION_CHIP_ON } from "./flag";
import { dayNumberOf, SITUATION_COPY, SITUATION_STORIES, SITUATIONS, storyFor } from "./situations";

type Entry = { id: string; text: string; category: string; status: string };

const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));

// The chip module's own files, read as text (AC1: what the code can do, not only what one run did).
const sources = import.meta.glob<string>("./*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

describe("#706 chip 'Mình đang…'", () => {
  it("is off (AC2: built and kept off until the owner approves its notice and copy)", () => {
    expect(SITUATION_CHIP_ON).toBe(false);
  });

  it("every chip label equals its registry sentence and waits for approval", () => {
    for (const [id, text] of Object.entries(SITUATION_COPY)) {
      expect(byId.get(id)?.text, id).toBe(text);
      expect(byId.get(id)?.category, id).toBe("reading");
      expect(byId.get(id)?.status, id).toBe("pending");
    }
    const registered = registry.entries.filter((entry) => entry.id.startsWith("web.chip.situation.")).map((entry) => entry.id);
    expect(registered.sort()).toEqual(Object.keys(SITUATION_COPY).sort());
  });

  it("every story is a #704/#705 bundle, sentence for sentence", () => {
    const bundles = Object.values(SITUATION_STORIES).flat();
    expect(bundles).toHaveLength(8);
    for (const story of bundles) {
      for (const part of ["headline", "scene", "action"] as const) {
        expect(byId.get(`${story.bundle}.${part}`)?.text, `${story.bundle}.${part}`).toBe(story[part]);
      }
    }
    expect(SITUATIONS.map((option) => option.value).sort()).toEqual(Object.keys(SITUATION_STORIES).sort());
  });

  it("picks the same story for the same day and moves to the other one the next day", () => {
    const day = dayNumberOf("2026-12-06");
    expect(day).toBe(20_793);
    expect(storyFor("money_tight", day)).toBe(storyFor("money_tight", day));
    expect(storyFor("money_tight", day)).not.toBe(storyFor("money_tight", day + 1));
    expect(storyFor("family_pressure", -1)).toBe(SITUATION_STORIES.family_pressure[1]);
    expect(dayNumberOf("not a date")).toBe(0);
  });

  it("the chip code cannot store, send, log or put the choice in a link (AC1)", () => {
    const files = Object.entries(sources).filter(([path]) => !path.endsWith(".test.ts") && !path.endsWith(".test.tsx"));
    expect(files.map(([path]) => path).sort()).toEqual(["./SituationChip.tsx", "./flag.ts", "./situations.ts"]);
    const forbidden = [
      /localStorage|sessionStorage|indexedDB|caches\b|document\.cookie/,
      /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/,
      /document\.title|console\.|reportError|captureException|navigator\.share|toDataURL|toBlob/,
      /history\.|location\.|URLSearchParams|useSearchParams|useNavigate|navigate\(/,
      /shared\/api|useMutation|useQuery|queryClient/,
    ];
    for (const [path, source] of files) {
      for (const pattern of forbidden) expect(pattern.test(source), `${path} ${pattern}`).toBe(false);
    }
  });
});
