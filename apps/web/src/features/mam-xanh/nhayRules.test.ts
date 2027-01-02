import { PIXEL_MOVES } from "../../shared/ui/companion/pixel/moves";
import {
  FORBIDDEN_JOKE_PATTERNS,
  INITIAL_LA_LINE_STATE,
  LA_LINES_BY_BUCKET,
  canUseNhay,
  pickLaLine,
  type LaContext,
  type LaLineBucket,
} from "./nhayRules";

const VALID_MOVE_IDS = new Set(PIXEL_MOVES.map((move) => move.id));
const BUCKETS: readonly LaLineBucket[] = [
  "neutral",
  "vui",
  "tu-hong-viec",
  "ngoi-cung",
  "app-error",
  "de-mai",
  "khuya",
  "nhay-play",
];

describe("canUseNhay", () => {
  it("allows light play only when mood >= 3 and every safety condition is clear", () => {
    expect(canUseNhay({ mood: 3 })).toBe(true);
    expect(canUseNhay({ mood: 4 })).toBe(true);
    expect(canUseNhay({ mood: 5 })).toBe(true);
  });

  it.each<[string, LaContext]>([
    ["quietToday", { mood: 5, quietToday: true }],
    ["mood null", { mood: null }],
    ["mood undefined", {}],
    ["mood 1", { mood: 1 }],
    ["mood 2", { mood: 2 }],
    ["onlyListen", { mood: 5, onlyListen: true }],
    ["supportFlow", { mood: 5, supportFlow: true }],
    ["quickHide", { mood: 5, quickHide: true }],
    ["appError", { mood: 5, appError: true }],
    ["sensitiveTarot", { mood: 5, sensitiveTarot: true }],
    ["heavyTopic", { mood: 5, heavyTopic: true }],
  ])("returns false when %s", (_label, ctx) => {
    expect(canUseNhay(ctx)).toBe(false);
  });
});

describe("LA_LINES_BY_BUCKET copy & safety checks", () => {
  it("every bucket has at least 5 original plain-Vietnamese lines referencing valid non-luom moves", () => {
    const allIds = new Set<string>();
    const allTexts = new Set<string>();

    for (const bucket of BUCKETS) {
      const lines = LA_LINES_BY_BUCKET[bucket];
      expect(lines.length).toBeGreaterThanOrEqual(5);
      for (const line of lines) {
        expect(line.bucket).toBe(bucket);
        expect(VALID_MOVE_IDS.has(line.moveId)).toBe(true);
        expect(line.moveId).not.toBe("luom");
        expect(allIds.has(line.id)).toBe(false);
        expect(allTexts.has(line.text)).toBe(false);
        allIds.add(line.id);
        allTexts.add(line.text);
      }
    }
  });

  it("zero lines match forbidden joke patterns", () => {
    for (const bucket of BUCKETS) {
      for (const line of LA_LINES_BY_BUCKET[bucket]) {
        for (const pattern of FORBIDDEN_JOKE_PATTERNS) {
          expect(line.text, `${line.id} matched ${pattern}`).not.toMatch(pattern);
        }
      }
    }
  });

  it("forbidden pattern guard goes red on disallowed jokes (negative controls)", () => {
    const badLines = [
      "Sao hôm nay đọc chậm thế",
      "Lại bỏ việc nữa rồi",
      "Để mai hoài vậy",
      "Vắng 3 ngày rồi mới quay lại",
      "Giờ này chưa ngủ à",
      "Hôm nay nhìn hơi béo đó",
      "Hết tiền rồi phải không",
      "Sao điểm kém thế",
      "Ế quá trời rồi nha",
      "Bố mẹ thất vọng lắm đó",
    ];
    for (const bad of badLines) {
      expect(FORBIDDEN_JOKE_PATTERNS.some((pattern) => pattern.test(bad)), bad).toBe(true);
    }
  });
});

describe("pickLaLine sequencing & fallbacks", () => {
  it("caps tu-hong-viec self-blunder lines at <= 1/3 in any rolling 3-pick window", () => {
    let state = INITIAL_LA_LINE_STATE;
    const pickedBuckets: LaLineBucket[] = [];
    for (let i = 0; i < 18; i += 1) {
      const result = pickLaLine({ mood: 4 }, state, { seed: 0 });
      pickedBuckets.push(result.line.bucket);
      state = result.nextState;
    }
    for (let i = 0; i <= pickedBuckets.length - 3; i += 1) {
      const windowBlunders = pickedBuckets
        .slice(i, i + 3)
        .filter((bucket) => bucket === "tu-hong-viec").length;
      expect(windowBlunders).toBeLessThanOrEqual(1);
    }
  });

  it("does not repeat the same line within 3 consecutive picks", () => {
    let state = INITIAL_LA_LINE_STATE;
    const pickedIds: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      const result = pickLaLine({ mood: 5 }, state, { trigger: "tap-play", seed: 0 });
      expect(pickedIds.slice(-3)).not.toContain(result.line.id);
      pickedIds.push(result.line.id);
      state = result.nextState;
    }
  });

  it("returns self-owning apology lines when appError is true (never blames user)", () => {
    const { line } = pickLaLine({ mood: 5, appError: true });
    expect(line.bucket).toBe("app-error");
    expect(line.text).toMatch(/lỗi|Lá làm rớt|Lá sơ ý|Lá cầm nhầm|không phải do bạn/i);
  });

  it("stays in ngoi-cung when mood is low, onlyListen, supportFlow, quickHide, sensitiveTarot, or heavyTopic", () => {
    const restricted: LaContext[] = [
      { mood: 1 },
      { mood: 2 },
      { mood: 4, onlyListen: true },
      { mood: 4, supportFlow: true },
      { mood: 4, quickHide: true },
      { mood: 4, sensitiveTarot: true },
      { mood: 4, heavyTopic: true },
    ];
    for (const ctx of restricted) {
      const { line } = pickLaLine(ctx, INITIAL_LA_LINE_STATE, { trigger: "tap-play" });
      expect(line.bucket).toBe("ngoi-cung");
    }
  });

  it("stays neutral when quietToday is active even on tap-play", () => {
    const { line } = pickLaLine({ mood: 5, quietToday: true }, INITIAL_LA_LINE_STATE, { trigger: "tap-play" });
    expect(line.bucket).toBe("neutral");
  });

  it("uses gentle de-mai and khuya lines without teasing", () => {
    const mai = pickLaLine({ mood: 4 }, INITIAL_LA_LINE_STATE, { trigger: "de-mai" }).line;
    expect(mai.bucket).toBe("de-mai");
    expect(mai.moveId).not.toBe("luom");

    const khuya = pickLaLine({ mood: 4 }, INITIAL_LA_LINE_STATE, { trigger: "late-night" }).line;
    expect(khuya.bucket).toBe("khuya");
  });
});
