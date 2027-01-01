// Pure parts of the Home screenshot measurement (US-27 AC-HG14 proxy, qa/personas/home-compact/).
import { createHash } from "node:crypto";

export const SEGMENT = "low_digital";
export const SEED = "home-compact-v1";
export const JUDGES = 4;
export const CONTROLS = [
  { kind: "low_error", variant: "on", judge: 1 },
  { kind: "low_foreign", variant: "off", judge: 3 },
  { kind: "high_match", variant: "off", judge: 2 },
  { kind: "high_match", variant: "on", judge: 4 },
];

const hash = (...parts) => createHash("sha256").update(parts.join("\x1f")).digest("hex");
export const itemId = (...parts) => `m${hash(SEED, ...parts).slice(0, 12)}`;
const bySeed = (ids) => [...ids].sort((a, b) => (hash(SEED, a) < hash(SEED, b) ? -1 : 1));

export const sample = (personas) => personas.filter((persona) => persona.segment === SEGMENT);

/** Personas used only for the planted controls: outside the measured segment, fixed by the seed. */
export function controlPersonas(personas) {
  const byId = new Map(personas.filter((p) => p.segment !== SEGMENT).map((p) => [p.id, p]));
  return bySeed([...byId.keys()]).slice(0, CONTROLS.length).map((id) => byId.get(id));
}

/**
 * The two screens of one persona go to two different judges, and every judge gets about as many
 * flag-off as flag-on screens, so a strict judge weighs on both sides alike.
 */
export function assign(ids) {
  const ordered = bySeed(ids);
  const half = Math.ceil(ordered.length / 2);
  return ordered.map((id, index) => {
    const [first, second] = index < half ? [1, 2] : [3, 4];
    return index % 2 === 0 ? { id, off: first, on: second } : { id, off: second, on: first };
  });
}

/** Every item the judges see. `kind` is never written into a judge folder. */
export function plan(ids, controlIds) {
  const assigned = assign(ids);
  const items = [];
  for (const row of assigned) {
    for (const variant of ["off", "on"]) {
      items.push({ item_id: itemId(row.id, variant), persona: row.id, variant, kind: "real", judge: row[variant] });
    }
  }
  CONTROLS.forEach((control, index) => {
    const persona = controlIds[index];
    items.push({ item_id: itemId(persona, control.kind), persona, variant: control.variant, kind: control.kind, judge: control.judge });
  });
  // Two repeats, each for a judge who does not see that persona's other screen.
  const repeats = [
    { row: assigned.find((row) => row.off === 1), variant: "off", judge: 3 },
    { row: assigned.find((row) => row.on === 3 || row.on === 4), variant: "on", judge: 1 },
  ];
  for (const { row, variant, judge } of repeats) {
    if (!row) continue;
    items.push({ item_id: itemId(row.id, variant, "repeat"), persona: row.id, variant, kind: "repeat", judge, repeat_of: itemId(row.id, variant) });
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
});

/** Problems in one judge's output; empty when every assigned item has one valid score. */
export function checkScores(expectedIds, rows) {
  if (!Array.isArray(rows)) return ["output is not an array"];
  const problems = [];
  const seen = new Set();
  for (const row of rows) {
    if (!expectedIds.includes(row?.item_id)) problems.push(`unknown item ${row?.item_id}`);
    else if (seen.has(row.item_id)) problems.push(`duplicate item ${row.item_id}`);
    else if (!Number.isInteger(row.score) || row.score < 1 || row.score > 5) problems.push(`bad score ${row.item_id}`);
    else if (typeof row.roi !== "boolean") problems.push(`bad roi ${row.item_id}`);
    seen.add(row?.item_id);
  }
  for (const id of expectedIds) if (!seen.has(id)) problems.push(`missing ${id}`);
  return problems;
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const round = (value) => Math.round(value * 1000) / 1000;

/** Verdict: "invalid" (controls or missing scores), else "pass" or "fail" against the thresholds. */
export function evaluate(thresholds, items, rows) {
  const scores = new Map(rows.map((row) => [row.item_id, row]));
  const { validity } = thresholds;
  const reasons = [];
  const missing = items.filter((item) => !scores.has(item.item_id)).length;
  if (missing > validity.allow_missing_scores) reasons.push(`${missing} item(s) without a score`);
  for (const item of items) {
    const row = scores.get(item.item_id);
    if (!row) continue;
    const low = item.kind.startsWith("low_") && row.score > validity.low_control_max_score;
    const high = item.kind.startsWith("high_") && row.score < validity.high_control_min_score;
    if (low || high) reasons.push(`${item.kind} scored ${row.score}`);
    const original = item.kind === "repeat" ? scores.get(item.repeat_of) : null;
    if (original && Math.abs(original.score - row.score) > validity.duplicate_max_difference) {
      reasons.push(`repeat differs: ${original.score} and ${row.score}`);
    }
  }

  const pairs = new Map();
  for (const item of items) {
    if (item.kind !== "real" || !scores.has(item.item_id)) continue;
    pairs.set(item.persona, { ...pairs.get(item.persona), [item.variant]: scores.get(item.item_id) });
  }
  const paired = [...pairs.values()].filter((pair) => pair.off && pair.on);
  if (paired.length < thresholds.min_paired_personas) reasons.push(`only ${paired.length} paired personas`);

  const summary = (variant) => ({
    mean: paired.length ? round(mean(paired.map((pair) => pair[variant].score))) : null,
    crowded: paired.filter((pair) => pair[variant].roi).length,
    distribution: [1, 2, 3, 4, 5].map((score) => paired.filter((pair) => pair[variant].score === score).length),
  });
  const difference = paired.length ? round(mean(paired.map((pair) => pair.on.score - pair.off.score))) : null;
  let verdict = "invalid";
  if (!reasons.length) verdict = difference >= thresholds.pass.mean_on_minus_off_min ? "pass" : "fail";
  return {
    verdict,
    invalid_reasons: reasons,
    paired_personas: paired.length,
    off: summary("off"),
    on: summary("on"),
    mean_on_minus_off: difference,
    on_lower: paired.filter((pair) => pair.on.score < pair.off.score).length,
    on_equal: paired.filter((pair) => pair.on.score === pair.off.score).length,
    on_higher: paired.filter((pair) => pair.on.score > pair.off.score).length,
  };
}
