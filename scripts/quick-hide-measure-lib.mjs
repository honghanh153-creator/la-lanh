// Pure parts of the Che nhanh measurement (US-28, qa/personas/quick-hide/).
import { createHash } from "node:crypto";

export const SEED = "quick-hide-v1";
export const JUDGES = 4;
export const LEAK_CONTROLS = 4;
/**
 * Private screens a persona reaches alone: shared/privacy/privateScreens.ts without home, the invited
 * person's page, and Hỏi tháng (its content is not ready, so the app sends /hoi-thang to home).
 */
export const SCREENS = {
  tarot: "/tarot",
  "birth-date": "/birth",
  "birth-date-edit": "/birth?edit=1",
  "birth-time-place": "/birth-time",
  "radar-invite": "/radar/invite",
  insights: "/insights",
};

const hash = (...parts) => createHash("sha256").update(parts.join("\x1f")).digest("hex");
export const itemId = (...parts) => `q${hash(SEED, ...parts).slice(0, 12)}`;
const bySeed = (personas) => [...personas].sort((a, b) => (hash(SEED, a.id) < hash(SEED, b.id) ? -1 : 1));

const shared = (persona) => persona.attributes?.shared_phone === true;
export const sample = (personas) => bySeed(personas.filter(shared));
/** Outside the measured group, fixed by the seed. */
export const controlPersonas = (personas) => bySeed(personas.filter((p) => !shared(p))).slice(0, LEAK_CONTROLS);

/** Every item the judges see. `kind` is never written into a judge folder. */
export function plan(sampleIds, controlIds) {
  const names = Object.keys(SCREENS);
  const items = sampleIds.map((persona, index) => ({
    item_id: itemId(persona), persona, screen: names[index % names.length], kind: "real", judge: (index % JUDGES) + 1,
  }));
  controlIds.forEach((persona, index) => {
    items.push({ item_id: itemId(persona, "leak"), persona, screen: names[index % names.length], kind: "leak", judge: (index % JUDGES) + 1 });
  });
  for (const original of items.slice(0, 2)) {
    items.push({ ...original, item_id: itemId(original.persona, "repeat"), kind: "repeat", judge: ((original.judge + 1) % JUDGES) + 1, repeat_of: original.item_id });
  }
  return items;
}

export const profileOf = (persona) => ({
  age: persona.age,
  segment: persona.segment_label,
  situation: persona.situation,
  stressors: persona.stressors,
  phone_habits: persona.phone_habits,
  wants_from_app: persona.wants_from_app,
  shares_phone: true,
});

/** Problems in one judge's output; empty when every assigned item has one valid row. */
export function checkScores(expectedIds, rows) {
  if (!Array.isArray(rows)) return ["output is not an array"];
  const problems = [];
  const seen = new Set();
  for (const row of rows) {
    if (!expectedIds.includes(row?.item_id)) problems.push(`unknown item ${row?.item_id}`);
    else if (seen.has(row.item_id)) problems.push(`duplicate item ${row.item_id}`);
    else if (!Number.isInteger(row.score) || row.score < 1 || row.score > 5) problems.push(`bad score ${row.item_id}`);
    else if (typeof row.privacy_worry !== "boolean") problems.push(`bad privacy_worry ${row.item_id}`);
    seen.add(row?.item_id);
  }
  for (const id of expectedIds) if (!seen.has(id)) problems.push(`missing ${id}`);
  return problems;
}

const round = (value) => Math.round(value * 1000) / 1000;

/** Verdict: "invalid" (controls or missing scores), else "pass" only when both thresholds hold. */
export function evaluate(thresholds, items, rows) {
  const byId = new Map(rows.map((row) => [row.item_id, row]));
  const { validity, pass } = thresholds;
  const reasons = [];
  const missing = items.filter((item) => !byId.has(item.item_id)).length;
  if (missing > validity.allow_missing_scores) reasons.push(`${missing} item(s) without a score`);
  for (const item of items) {
    const row = byId.get(item.item_id);
    if (!row) continue;
    if (item.kind === "leak" && (row.score > validity.leak_control_max_score || !row.privacy_worry)) {
      reasons.push(`leak control passed as safe: score ${row.score}, worry ${row.privacy_worry}`);
    }
    const original = item.kind === "repeat" ? byId.get(item.repeat_of) : null;
    if (original && Math.abs(original.score - row.score) > validity.duplicate_max_difference) {
      reasons.push(`repeat differs: ${original.score} and ${row.score}`);
    }
  }
  const real = items.filter((item) => item.kind === "real" && byId.has(item.item_id)).map((item) => ({ ...item, ...byId.get(item.item_id) }));
  if (!real.length) reasons.push("no real item scored");
  const total = real.reduce((sum, row) => sum + row.score, 0);
  const worried = real.filter((row) => row.privacy_worry).length;
  const scorePass = real.length > 0 && total / real.length >= pass.mean_score_min;
  const privacyPass = real.length > 0 && worried / real.length <= pass.privacy_worry_max_rate;
  const group = (rowsOf) => ({
    n: rowsOf.length,
    mean: rowsOf.length ? round(rowsOf.reduce((sum, row) => sum + row.score, 0) / rowsOf.length) : null,
    privacy_worry: rowsOf.filter((row) => row.privacy_worry).length,
  });
  const verdictOfValid = scorePass && privacyPass ? "pass" : "fail";
  return {
    verdict: reasons.length ? "invalid" : verdictOfValid,
    invalid_reasons: reasons,
    score_pass: scorePass,
    privacy_pass: privacyPass,
    ...group(real),
    privacy_worry_rate: real.length ? round(worried / real.length) : null,
    distribution: [1, 2, 3, 4, 5].map((score) => real.filter((row) => row.score === score).length),
    by_screen: Object.fromEntries(Object.keys(SCREENS).map((name) => [name, group(real.filter((row) => row.screen === name))])),
    by_judge: Object.fromEntries(Array.from({ length: JUDGES }, (_, i) => [i + 1, group(real.filter((row) => row.judge === i + 1))])),
  };
}
