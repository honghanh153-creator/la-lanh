import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SituationChip } from "./SituationChip";
import { dayNumberOf, SITUATION_STORIES, SITUATIONS, type Situation } from "./situations";

/**
 * #1122 AC2: what a person gets for each option, read from the page the real chip renders, against
 * a table written here by hand (not taken from the code under test) and against the registry text.
 * The table is the content contract: which bundles each option may show.
 */
const EXPECTED: Record<Situation, { label: string; bundles: [string, string] }> = {
  job_search: {
    label: "Đang tìm việc",
    bundles: ["daily.bundle.perfect-before-start.13", "daily.bundle.defend-old-choice.13"],
  },
  study_and_work: {
    label: "Vừa học vừa làm",
    bundles: ["daily.bundle.changed-plan.13", "daily.bundle.decision-fatigue.13"],
  },
  money_tight: {
    label: "Tiền đang eo hẹp",
    bundles: ["daily.bundle.comparison-loop.13", "daily.bundle.group-pressure.13"],
  },
  family_pressure: {
    label: "Áp lực từ gia đình",
    bundles: ["daily.bundle.capacity-before-agreement.13", "daily.bundle.capacity-before-agreement.14"],
  },
};

type Entry = { id: string; text: string; status: string; approver?: string; date?: string; digest?: string };

/**
 * An entry is honest when it is pending with no approval record, or approved with an approver, a date
 * and the SHA-256 digest of its own text (Codex's copy review changes only the registry and the pin).
 * A bare status change is refused. Returns the reason, or null.
 */
function stateProblem(entry: Entry | undefined): string | null {
  if (!entry) return "missing";
  if (entry.status === "pending") {
    return entry.approver || entry.date || entry.digest ? "pending entry carries an approval record" : null;
  }
  if (entry.status !== "approved") return `unknown status ${entry.status}`;
  if (!entry.approver) return "approved without an approver";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? "")) return "approved without a date";
  if (entry.digest !== createHash("sha256").update(entry.text).digest("hex")) return "approval is not for this sentence";
  return null;
}
const root = join(process.cwd(), "../..");
const registry = JSON.parse(
  readFileSync(join(root, "apps/api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));
const registryText = (id: string): string => {
  const entry = byId.get(id);
  expect(entry, id).toBeDefined();
  return entry!.text;
};
const parts = (bundle: string) => ({
  headline: registryText(`${bundle}.headline`),
  scene: registryText(`${bundle}.scene`),
  action: registryText(`${bundle}.action`),
});

/** Picks one option on the real chip and returns the three sentences the page shows for it. */
async function shown(label: string, day: number) {
  const user = userEvent.setup();
  const { unmount } = render(<SituationChip dayNumber={day} />);
  await user.click(screen.getByRole("button", { name: label }));
  const region = screen.getByRole("region").querySelector("[aria-live]") as HTMLElement;
  const headline = within(region).getByRole("heading", { level: 3 }).textContent;
  const paragraphs = Array.from(region.querySelectorAll("p")).map((node) => node.textContent);
  unmount();
  return { headline, scene: paragraphs[0], action: paragraphs[1], paragraphs: paragraphs.length };
}

const day = dayNumberOf("2026-12-06");
const allBundles = Object.values(EXPECTED).flatMap((entry) => entry.bundles);

describe("#1122 AC2: what each chip option shows", () => {
  it("offers exactly the four options of the content contract, with their labels", () => {
    expect(SITUATIONS.map((option) => [option.value, option.label])).toEqual(
      Object.entries(EXPECTED).map(([value, entry]) => [value, entry.label]),
    );
  });

  for (const [value, expected] of Object.entries(EXPECTED)) {
    it(`"${expected.label}" shows its two stories, sentence for sentence from the registry, and no other group's`, async () => {
      // Two consecutive days reach both stories, one each; the same day always reaches the same one.
      const first = await shown(expected.label, day);
      const next = await shown(expected.label, day + 1);
      const again = await shown(expected.label, day);
      expect(again).toEqual(first);
      const wanted = new Map(expected.bundles.map((bundle) => [parts(bundle).headline, parts(bundle)]));
      for (const page of [first, next]) {
        expect(page.paragraphs).toBe(2);
        const story = wanted.get(page.headline ?? "");
        expect(story, `${value}: ${page.headline}`).toBeDefined();
        expect(page).toMatchObject({ headline: story!.headline, scene: story!.scene, action: story!.action });
      }
      expect(first.headline).not.toBe(next.headline);
      // The code's own table agrees with the contract.
      expect(SITUATION_STORIES[value as Situation].map((story) => story.bundle)).toEqual(expected.bundles);
    });
  }

  it("no story is shared between two options", () => {
    expect(new Set(allBundles).size).toBe(allBundles.length);
    const headlines = allBundles.map((bundle) => parts(bundle).headline);
    expect(new Set(headlines).size).toBe(headlines.length);
  });

  it("the data map has the chip entry and every test it cites exists", () => {
    const map = readFileSync(join(root, "docs/legal/store-privacy-data-map.md"), "utf8");
    const section = map.slice(map.indexOf("## Situation chip delta"));
    expect(section.length).toBeGreaterThan(0);
    for (const field of ["The picked situation", "The story shown", "Note date used for the day number"]) {
      expect(section, field).toContain(field);
    }
    const cited = [
      ["apps/web/src/features/home/situation/situations.test.ts", "situations.test.ts"],
      ["apps/web/src/features/home/situation/SituationChip.test.tsx", "SituationChip.test.tsx"],
      ["apps/web/src/features/home/HomePage.situation.test.tsx", "HomePage.situation.test.tsx"],
      ["apps/web/tests/e2e/situation-chip-width.spec.ts", "situation-chip-width.spec.ts"],
      ["apps/web/src/features/home/situation/situationContent.test.tsx", "situationContent.test.tsx"],
    ];
    for (const [path, name] of cited) {
      expect(section, name).toContain(name);
      expect(() => readFileSync(join(root, path), "utf8"), path).not.toThrow();
    }
    // The map says the chip is off; it must not outlive the flag.
    expect(section).toContain("SITUATION_CHIP_ON = false");
  });

  it("the registry state check accepts pending and a signed approval, and refuses a bare status change", () => {
    const base = { id: "x", text: "Đang đi học" };
    const digest = createHash("sha256").update(base.text).digest("hex");
    expect(stateProblem({ ...base, status: "pending" })).toBeNull();
    expect(stateProblem({ ...base, status: "approved", approver: "codex", date: "2026-12-14", digest })).toBeNull();
    expect(stateProblem({ ...base, status: "approved" })).toBe("approved without an approver");
    expect(stateProblem({ ...base, status: "approved", approver: "codex", date: "2026-12-14" })).toBe(
      "approval is not for this sentence",
    );
  });

  it('there is no "Đang đi học" option: nothing about it is shown, and no source content exists yet', async () => {
    const seen: string[] = [];
    for (const option of SITUATIONS) {
      for (const offset of [0, 1]) {
        const page = await shown(option.label, day + offset);
        seen.push(option.label, page.headline ?? "", page.scene ?? "", page.action ?? "");
      }
    }
    expect(seen.join(" ")).not.toMatch(/đi học/i);
    expect(SITUATIONS.some((option) => /đi học|in_school|student/i.test(`${option.label} ${option.value}`))).toBe(false);
    // The only approved sentence "Mình đang đi học" belongs to the opener feature, a different place.
    // #1122 AC2: the label is in the registry pending (no record) or approved by Codex's review with a
    // record for exactly this sentence (#1183); either way no option in code uses it.
    const inSchool = byId.get("web.chip.situation.in_school");
    expect(stateProblem(inSchool)).toBeNull();
    // The draft for the missing option is in the registry, and none of its sentences is wired.
    const draft = JSON.parse(
      readFileSync(join(root, "docs/content/2026-12-12-situation-chip-study-draft.json"), "utf8"),
    ) as {
      status: string;
      label: { status: string; text: string };
      bundles: { id: string; status: string; headline: { text: string } }[];
    };
    expect(draft.status).toBe("pending");
    expect(draft.label.status).toBe("pending");
    for (const bundle of draft.bundles) {
      expect(bundle.status).toBe("pending");
      expect(allBundles).not.toContain(bundle.id);
      for (const part of ["headline", "scene", "action"]) {
        expect(stateProblem(byId.get(`${bundle.id}.${part}`)), `${bundle.id}.${part}`).toBeNull();
      }
      expect(Object.values(SITUATION_STORIES).flat().map((story) => story.bundle)).not.toContain(bundle.id);
      expect(seen).not.toContain(bundle.headline.text);
    }
  });
});
