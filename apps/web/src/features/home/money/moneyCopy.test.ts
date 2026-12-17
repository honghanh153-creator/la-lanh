import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MONEY_LENS_ON } from "./flag";
import { MONEY_COPY, MONEY_SITUATION_ORDER, moneyCopyEntries, moneyCopyReady } from "./moneyCopy";

type Entry = { id: string; category: string; text: string; status: string; approver?: string; date?: string; digest?: string };
const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));

/** An entry here may say `approved` only when the registry holds an approval signed for exactly this sentence. */
function registryApproves(id: string, text: string): boolean {
  const entry = byId.get(id);
  return entry?.status === "approved"
    && Boolean(entry.approver)
    && entry.digest === createHash("sha256").update(text).digest("hex");
}

describe("#712 money lens: shipped state is off and fail-closed", () => {
  it("the build flag is off", () => {
    expect(MONEY_LENS_ON).toBe(false);
  });

  it("no consent wording exists yet, so the lens cannot be offered (#935 AC1: the owner supplies it)", () => {
    expect(MONEY_COPY.consent).toBeNull();
    expect(moneyCopyReady(MONEY_COPY)).toBe(false);
  });

  it("every sentence flag matches the registry: approved here only with a signed approval for this exact text", () => {
    for (const item of moneyCopyEntries(MONEY_COPY)) {
      expect(item.approved, `${item.id}`).toBe(registryApproves(item.id, item.text));
    }
  });

  it("the four labels are the registry's, in the contract's order", () => {
    expect(MONEY_SITUATION_ORDER).toEqual([
      "tuition_or_rent_shortfall", "month_end_shortfall", "family_remittance", "costly_social_invitation",
    ]);
    for (const situation of MONEY_SITUATION_ORDER) {
      expect(MONEY_COPY.situations[situation].id).toBe(`lens.money.${situation.replaceAll("_", "-")}.label`);
    }
  });

  it("every sentence is in the registry with this exact id and text, and says approved only when the registry does", () => {
    expect(moneyCopyEntries(MONEY_COPY).map((item) => item.id)).toEqual([
      "web.money.lens.name", "web.money.lens.detail", "web.money.back",
      "lens.money.tuition-or-rent-shortfall.label", "lens.money.month-end-shortfall.label",
      "lens.money.family-remittance.label", "lens.money.costly-social-invitation.label",
    ]);
    for (const item of moneyCopyEntries(MONEY_COPY)) {
      const registered = byId.get(item.id);
      expect(registered, `${item.id} is in the registry`).toBeDefined();
      expect(registered?.text, `${item.id} text`).toBe(item.text);
      expect(item.approved, `${item.id} approved`).toBe(registered?.status === "approved");
      expect(registered?.category, `${item.id} category`).toBe("reading");
    }
  });

  it("no consent, privacy, crisis or safety sentence is filed for this lens (the owner supplies it)", () => {
    const webMoney = registry.entries.filter((entry) => entry.id.startsWith("web.money."));
    expect(webMoney.map((entry) => entry.id).sort()).toEqual(["web.money.back", "web.money.lens.detail", "web.money.lens.name"]);
    const ownerOnly = new Set(["privacy", "consent", "crisis", "safety"]);
    for (const entry of registry.entries.filter((candidate) => /^(web|lens)\.money\./.test(candidate.id))) {
      expect(ownerOnly.has(entry.category), `${entry.id} category`).toBe(false);
    }
  });

  it("one unapproved sentence, a missing version or empty text closes the lens", () => {
    const entry = (id: string, text: string) => ({ id, text, approved: true });
    const ready = {
      ...MONEY_COPY,
      lensName: entry("a", "x"), lensDetail: entry("b", "x"), back: entry("c", "x"),
      situations: Object.fromEntries(MONEY_SITUATION_ORDER.map((s) => [s, entry(s, "x")])) as typeof MONEY_COPY.situations,
      consent: { version: "v", text: entry("d", "x"), accept: entry("e", "x"), decline: entry("f", "x") },
    };
    expect(moneyCopyReady(ready)).toBe(true);
    expect(moneyCopyReady({ ...ready, back: { ...ready.back, approved: false } })).toBe(false);
    expect(moneyCopyReady({ ...ready, consent: { ...ready.consent, version: "" } })).toBe(false);
    expect(moneyCopyReady({ ...ready, lensDetail: { ...ready.lensDetail, text: "" } })).toBe(false);
    expect(moneyCopyReady({ ...ready, consent: null })).toBe(false);
  });
});

// What the code can do, not only what one run did (same idea as the chip's source scan).
const sources = import.meta.glob<string>("./*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
const production = Object.entries(sources).filter(([path]) => !/\.test\./.test(path));

describe("#712 money lens: what the module can touch (AC2)", () => {
  it("has production files to scan", () => {
    expect(production.map(([path]) => path).sort()).toEqual([
      "./MoneyLensPanel.tsx", "./flag.ts", "./moneyCopy.ts", "./useMoneyLens.ts",
    ]);
  });

  it("uses no browser storage, URL, history, cookie, timer, console or sendBeacon", () => {
    for (const [path, code] of production) {
      const stripped = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      for (const forbidden of [
        "localStorage", "sessionStorage", "indexedDB", "document.cookie", "location.", "history.",
        "navigate(", "useSearchParams", "setTimeout", "setInterval", "console.", "sendBeacon", "useMutation", "queryClient",
      ]) {
        expect(stripped, `${path} must not use ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("offers no text field", () => {
    for (const [path, code] of production) {
      expect(code, path).not.toMatch(/<input|<textarea|contentEditable|<select/i);
    }
  });
});
