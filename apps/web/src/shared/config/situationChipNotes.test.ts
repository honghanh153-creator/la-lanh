import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SITUATION_CHIP_ON } from "../../features/home/situation/flag";
import { SITUATION_CHIP_NOTICE, SITUATION_CHIP_PRIVACY_NOTE } from "./situationChipNotes";

type Entry = { id: string; category: string; text: string; status: string; approver?: string };

const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };

const NOTES = [
  ["privacy.situation-chip-notice", SITUATION_CHIP_NOTICE],
  ["privacy.situation-chip-device-memory", SITUATION_CHIP_PRIVACY_NOTE],
] as const;

/** The chip may be on only when both sentences carry the owner's own approval (R2 kind 3). */
function mayShip(chipOn: boolean, entries: (Entry | undefined)[]): boolean {
  return !chipOn || entries.every((entry) => entry?.status === "approved" && entry.approver === "owner");
}

const entryOf = (id: string) => registry.entries.find((item) => item.id === id);

describe("chip memory sentences (#707 AC2)", () => {
  it.each(NOTES)("%s is the registry sentence, word for word", (id, text) => {
    expect(entryOf(id)).toMatchObject({ category: "privacy", text });
  });

  it("does not let the chip be switched on before the owner approves both sentences", () => {
    expect(mayShip(SITUATION_CHIP_ON, NOTES.map(([id]) => entryOf(id)))).toBe(true);
  });

  it("fails for a chip that is on with a pending, Codex-approved or missing sentence", () => {
    const approved: Entry = { id: "x", category: "privacy", text: "x", status: "approved", approver: "owner" };
    expect(mayShip(true, [approved, approved])).toBe(true);
    expect(mayShip(true, [approved, { ...approved, status: "pending", approver: undefined }])).toBe(false);
    expect(mayShip(true, [approved, { ...approved, approver: "codex" }])).toBe(false);
    expect(mayShip(true, [approved, undefined])).toBe(false);
  });
});
