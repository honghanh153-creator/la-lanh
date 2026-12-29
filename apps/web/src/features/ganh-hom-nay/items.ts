import type { CopyId } from "./copy";

/**
 * US-29: the fixed list of things a reader can say they are carrying. The codes are a contract: the
 * Học theo bạn lessons (week 5) read them. A code is never renamed or reused; add a new one.
 *
 * Every sentence is a registry id (`web.backpack.item.<code>.<field>`); copy.ts holds the text and
 * copy.test.ts keeps it equal to apps/api/app/domains/content/copy_registry.json.
 */
export const ITEM_CODES = [
  "coursework",
  "exam",
  "job_search",
  "shift_work",
  "boss_pressure",
  "side_job",
  "tuition",
  "month_end",
  "family_money",
  "parents_expect",
  "stay_or_leave",
  "tense_home",
  "unsaid",
  "someone",
  "roommates",
  "compare",
  "tired_body",
  "unnamed",
] as const;

export type ItemCode = (typeof ITEM_CODES)[number];

/** The six on the first screen (US-29 "Danh sách món"); the others sit behind [Thêm món]. */
export const COMMON_ITEMS: readonly ItemCode[] = [
  "coursework",
  "exam",
  "job_search",
  "shift_work",
  "month_end",
  "parents_expect",
];

/** The picked items may be at most this many (AC-B06). */
export const MAX_ITEMS = 3;

type ItemSpec = {
  /** No "bước đầu thật" and no ready-made sentence: acknowledge, a light version, listen or rest (AC-B16). */
  sensitive?: boolean;
  /** Has a "Bước đầu thật". Items without one only ever get the light version. */
  step: boolean;
  /** Has a ready-made sentence to copy. */
  template?: { exit?: "parents" | "boss" };
  /** The light version invites the person to prepare something to say to someone (AC-B16 forbids it next to a sensitive item). */
  lightSpeaks?: boolean;
};

const SPEC: Readonly<Record<ItemCode, ItemSpec>> = {
  coursework: { step: true, template: {} },
  exam: { step: true },
  job_search: { step: true },
  shift_work: { step: true, template: {} },
  boss_pressure: { step: true, template: { exit: "boss" } },
  side_job: { step: true, template: {} },
  tuition: { step: true, template: {} },
  month_end: { step: true },
  family_money: { step: true },
  parents_expect: { step: true, template: { exit: "parents" }, lightSpeaks: true },
  stay_or_leave: { step: true },
  tense_home: { step: false, sensitive: true },
  unsaid: { step: false, sensitive: true },
  someone: { step: true, template: {} },
  roommates: { step: true },
  compare: { step: true },
  tired_body: { step: false, sensitive: true },
  unnamed: { step: false },
};

export const isItemCode = (value: unknown): value is ItemCode =>
  typeof value === "string" && (ITEM_CODES as readonly string[]).includes(value);

export const isSensitive = (code: ItemCode): boolean => SPEC[code].sensitive === true;
/** The light version asks the person to prepare words for someone else. */
export const lightSpeaks = (code: ItemCode): boolean => SPEC[code].lightSpeaks === true;
export const hasStep = (code: ItemCode): boolean => SPEC[code].step;
export const templateOf = (code: ItemCode): ItemSpec["template"] => SPEC[code].template;

const id = (code: ItemCode, field: "label" | "short" | "ack" | "step" | "light" | "template"): CopyId =>
  `web.backpack.item.${code}.${field}` as CopyId;

export const itemIds = (
  code: ItemCode,
): { label: CopyId; short: CopyId; ack: CopyId | null; step: CopyId | null; light: CopyId; template: CopyId | null } => ({
  label: id(code, "label"),
  short: id(code, "short"),
  // "unnamed" has its own line in the reply frame ("Chưa gọi tên được cũng không sao.").
  ack: code === "unnamed" ? null : id(code, "ack"),
  step: hasStep(code) ? id(code, "step") : null,
  light: id(code, "light"),
  template: SPEC[code].template ? id(code, "template") : null,
});
