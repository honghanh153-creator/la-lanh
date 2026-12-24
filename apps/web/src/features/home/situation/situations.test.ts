import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SITUATION_CHIP_ON } from "./flag";
import { dayNumberOf, SITUATION_COPY, SITUATION_STORIES, SITUATIONS, storyFor, variantFor, withSituationVariant } from "./situations";

type Entry = { id: string; text: string; category: string; status: string; approver?: string; date?: string; digest?: string };

/**
 * A chip label is either still waiting (no approval record) or approved with a record signed for
 * exactly this sentence (digest = SHA-256 of the text, as apps/api copy_approval.copy_digest).
 * Any other state is refused. Returns the reason, or null when the entry is acceptable.
 */
function approvalProblem(entry: Entry | undefined, label: string): string | null {
  if (!entry) return "missing";
  if (entry.status === "pending") {
    return entry.approver || entry.date || entry.digest ? "pending entry carries an approval record" : null;
  }
  if (entry.status !== "approved") return `unknown status ${entry.status}`;
  if (!entry.approver) return "approved without an approver";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? "")) return "approved without a date";
  if (entry.digest !== createHash("sha256").update(label).digest("hex")) return "approval is not for this sentence";
  return null;
}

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

  it("every chip label equals its registry sentence, pending or approved for exactly that sentence", () => {
    for (const [id, text] of Object.entries(SITUATION_COPY)) {
      expect(byId.get(id)?.text, id).toBe(text);
      expect(byId.get(id)?.category, id).toBe("reading");
      expect(approvalProblem(byId.get(id), text), id).toBeNull();
    }
    // #1122 AC2: "Đang đi học" is in the registry as pending only; it is not a chip option in code
    // and stays unapproved until the owner decides (AC3).
    const NOT_AN_OPTION = ["web.chip.situation.in_school"];
    for (const id of NOT_AN_OPTION) {
      // Pending without a record, or approved by Codex's review with a record for exactly this
      // sentence (#1183); a bare status change is refused by approvalProblem.
      const entry = byId.get(id);
      expect(approvalProblem(entry, entry?.text ?? ""), id).toBeNull();
      expect(Object.keys(SITUATION_COPY), id).not.toContain(id);
    }
    const registered = registry.entries
      .filter((entry) => entry.id.startsWith("web.chip.situation.") && !NOT_AN_OPTION.includes(entry.id))
      .map((entry) => entry.id);
    expect(registered.sort()).toEqual(Object.keys(SITUATION_COPY).sort());
  });

  it("refuses a forged, stale or half-written approval, and accepts both honest states", () => {
    const label = "Đang tìm việc";
    const digest = createHash("sha256").update(label).digest("hex");
    const base = { id: "web.chip.situation.job_search", text: label, category: "reading" };
    const approved = { ...base, status: "approved", approver: "codex", date: "2026-12-08", digest };

    expect(approvalProblem({ ...base, status: "pending" }, label)).toBeNull();
    expect(approvalProblem(approved, label)).toBeNull();

    expect(approvalProblem(undefined, label)).toBe("missing");
    expect(approvalProblem({ ...base, status: "approved" }, label)).toBe("approved without an approver");
    expect(approvalProblem({ ...approved, date: undefined }, label)).toBe("approved without a date");
    expect(approvalProblem({ ...approved, digest: undefined }, label)).toBe("approval is not for this sentence");
    // An approval signed for another sentence never covers a reworded label.
    expect(approvalProblem(approved, "Đang kiếm việc")).toBe("approval is not for this sentence");
    expect(approvalProblem({ ...base, status: "pending", approver: "codex" }, label)).toBe(
      "pending entry carries an approval record",
    );
    expect(approvalProblem({ ...base, status: "draft" }, label)).toBe("unknown status draft");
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

  it("the one place that stores the choice is situationMemory: device storage only, no network, log, link or share (#707)", () => {
    const memory = readFileSync(join(process.cwd(), "src/shared/storage/situationMemory.ts"), "utf8");
    const code = memory.split("\n").filter((line) => !line.trimStart().startsWith("//") && !line.trimStart().startsWith("*")).join("\n");
    // Only localStorage, never another store; and none of the ways to send or show the value elsewhere.
    for (const pattern of [
      /sessionStorage|indexedDB|caches\b|document\.cookie|window\.name/,
      /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/,
      /document\.title|console\.|reportError|captureException|navigator\.share|toDataURL|toBlob/,
      /history\.|location\.|URLSearchParams|useSearchParams|navigate\(/,
      /shared\/api|useMutation|useQuery|queryClient/,
    ]) expect(pattern.test(code), `situationMemory.ts ${pattern}`).toBe(false);
    // The chip reaches storage only through that module, and the module gates on the flag itself.
    expect(code).toContain("SITUATION_CHIP_ON");
    const chip = Object.entries(sources).find(([path]) => path === "./SituationChip.tsx")?.[1] ?? "";
    expect(chip).toContain("shared/storage/situationMemory");
  });

  it("the chip code cannot store, send, log or put the choice in a link (AC1; storage only through situationMemory, #707)", () => {
    const files = Object.entries(sources).filter(([path]) => !path.endsWith(".test.ts") && !path.endsWith(".test.tsx"));
    expect(files.map(([path]) => path).sort()).toEqual(["./SituationChip.tsx", "./flag.ts", "./situations.ts", "./useRememberedSituation.ts"]);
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

describe("US-21 AC15: variantFor and withSituationVariant", () => {
  const card = {
    sections: { hook: "Tiêu đề thường.", thesis: "Lớp đọc.", manifestation: "Cảnh thường.", transit: null, micro_action: "Việc thường." },
    experiment: null,
    situation_variants: {
      job_search: { hook: "Tiêu đề khác.", manifestation: "Cảnh khác.", micro_action: "Việc khác." },
    },
  } as unknown as import("../../../shared/api/client").ReadingContent;

  it("returns the very same card when there is no choice, no pack or nothing for the choice", () => {
    expect(withSituationVariant(card, null)).toBe(card);
    expect(withSituationVariant(card, "money_tight")).toBe(card);
    const bare = { ...card, situation_variants: null } as typeof card;
    expect(withSituationVariant(bare, "job_search")).toBe(bare);
    expect(variantFor(undefined, "job_search")).toBeNull();
  });

  it("swaps headline, scene and action, offers no keepable action, and changes nothing else", () => {
    const shown = withSituationVariant({ ...card, experiment: { action: "x" } } as typeof card, "job_search");
    expect(shown.sections).toEqual({ ...card.sections, hook: "Tiêu đề khác.", manifestation: "Cảnh khác.", micro_action: "Việc khác." });
    expect(shown.experiment).toBeNull();
    expect(card.sections.hook).toBe("Tiêu đề thường.");
  });

  it("ignores an incomplete variant", () => {
    const partial = { ...card, situation_variants: { job_search: { hook: "A.", manifestation: "", micro_action: "C." } } } as unknown as typeof card;
    expect(variantFor(partial, "job_search")).toBeNull();
  });
});
