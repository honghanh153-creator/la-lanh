// node --test scripts/home-compact-measure.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CONTROLS, JUDGES, checkScores, controlPersonas, evaluate, plan, profileOf, sample } from "./home-compact-measure-lib.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const personas = read("qa/personas/personas-1000.json").personas;
const thresholds = read("qa/personas/home-compact/thresholds.json");
const ids = sample(personas).map((persona) => persona.id);
const controls = controlPersonas(personas).map((persona) => persona.id);
const items = plan(ids, controls);

const rowsFor = (score) => items.map((item) => ({
  item_id: item.item_id,
  score: item.kind.startsWith("low_") ? 1 : item.kind.startsWith("high_") ? 5 : score(item),
  roi: false,
}));
const withRepeats = (score) => {
  const rows = rowsFor(score);
  for (const item of items.filter((entry) => entry.kind === "repeat")) {
    rows.find((row) => row.item_id === item.item_id).score = rows.find((row) => row.item_id === item.repeat_of).score;
  }
  return rows;
};

test("the sample is the whole low_digital group and the controls are outside it", () => {
  assert.ok(ids.length >= thresholds.min_paired_personas);
  assert.equal(new Set(controls).size, CONTROLS.length);
  assert.equal(controls.filter((id) => ids.includes(id)).length, 0);
});

test("one persona's two screens never go to one judge, and each judge sees both variants evenly", () => {
  for (const id of ids) {
    const mine = items.filter((item) => item.persona === id);
    assert.equal(mine.filter((item) => item.kind === "real").length, 2);
    assert.equal(new Set(mine.map((item) => item.judge)).size, mine.length, id);
  }
  for (let judge = 1; judge <= JUDGES; judge += 1) {
    const real = items.filter((item) => item.judge === judge && item.kind === "real");
    assert.ok(Math.abs(real.filter((i) => i.variant === "off").length - real.filter((i) => i.variant === "on").length) <= 1);
  }
  assert.equal(items.filter((item) => item.kind === "repeat").length, 2);
  assert.equal(new Set(items.map((item) => item.item_id)).size, items.length);
  assert.deepEqual(plan(ids, controls), items);
});

test("a judge packet profile carries no birth data and no id", () => {
  const profile = profileOf(sample(personas)[0]);
  assert.deepEqual(Object.keys(profile), ["age", "segment", "situation", "stressors", "phone_habits", "wants_from_app"]);
});

test("judge output is checked item by item", () => {
  const expected = ["m1", "m2"];
  assert.deepEqual(checkScores(expected, [{ item_id: "m1", score: 3, roi: false }, { item_id: "m2", score: 5, roi: true }]), []);
  assert.equal(checkScores(expected, [{ item_id: "m1", score: 6, roi: false }]).length, 2);
  assert.equal(checkScores(expected, [{ item_id: "x", score: 1, roi: false }]).length, 3);
  assert.equal(checkScores(expected, {}).length, 1);
});

test("equal or higher flag-on scores pass, lower ones fail", () => {
  assert.equal(evaluate(thresholds, items, withRepeats(() => 3)).verdict, "pass");
  const worse = evaluate(thresholds, items, withRepeats((item) => (item.variant === "on" ? 2 : 3)));
  assert.equal(worse.verdict, "fail");
  assert.equal(worse.mean_on_minus_off, -1);
  assert.equal(worse.on_lower, ids.length);
});

test("a missed control, a missing score, or too few pairs make the run invalid", () => {
  const rows = withRepeats(() => 3);
  const low = items.find((item) => item.kind === "low_error").item_id;
  const fooled = rows.map((row) => (row.item_id === low ? { ...row, score: 4 } : row));
  assert.equal(evaluate(thresholds, items, fooled).verdict, "invalid");
  assert.equal(evaluate(thresholds, items, rows.slice(1)).verdict, "invalid");
  const few = plan(ids.slice(0, 10), controls);
  const fewRows = few.map((item) => ({ item_id: item.item_id, score: item.kind.startsWith("low_") ? 1 : item.kind.startsWith("high_") ? 5 : 3, roi: false }));
  assert.match(evaluate(thresholds, few, fewRows).invalid_reasons.join(), /paired personas/);
});
