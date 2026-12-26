import { HIDE_VOICE_AND_CA_KHIA_ENABLED, MAM_XANH_ENABLED, STICKERS_ENABLED } from "./flag";

const sources = import.meta.glob<string>("../../**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

const MAM_XANH_IMPORT_RE = /(?:from|import\s*\(?)\s*["'][^"']*mam-xanh(?:\/[^"']*)?["']/;

describe("mam-xanh stays behind OFF flags", () => {
  it("keeps all three feature flags strictly false", () => {
    expect(MAM_XANH_ENABLED).toBe(false);
    expect(STICKERS_ENABLED).toBe(false);
    expect(HIDE_VOICE_AND_CA_KHIA_ENABLED).toBe(false);
  });

  it("zero other screens or modules import features/mam-xanh/", () => {
    const importers = Object.entries(sources)
      .filter(([path]) => !path.includes("/features/mam-xanh/"))
      .filter(([, source]) => MAM_XANH_IMPORT_RE.test(source))
      .map(([path]) => path);
    expect(importers).toEqual([]);
  });

  it("import scanner catches real imports (negative control)", () => {
    expect(MAM_XANH_IMPORT_RE.test('import { x } from "../mam-xanh";')).toBe(true);
    expect(MAM_XANH_IMPORT_RE.test('import { x } from "@/features/mam-xanh/flag";')).toBe(true);
    expect(MAM_XANH_IMPORT_RE.test('path.startsWith("features/mam-xanh/")')).toBe(false);
  });
});
