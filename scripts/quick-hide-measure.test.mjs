// node --test scripts/quick-hide-measure.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { LEAK_CONTROLS, SCREENS, controlPersonas, evaluate, plan, profileOf, sample } from "./quick-hide-measure-lib.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const personas = JSON.parse(read("qa/personas/personas-1000.json")).personas;
const thresholds = JSON.parse(read("qa/personas/quick-hide/thresholds.json"));
const ids = sample(personas).map((p) => p.id);
const controls = controlPersonas(personas).map((p) => p.id);
const items = plan(ids, controls);
const rows = (real, extra = {}) => items.map((item) => (item.kind === "leak"
  ? { item_id: item.item_id, score: 1, privacy_worry: true }
  : { item_id: item.item_id, score: real, privacy_worry: false, ...extra }));

test("the thresholds are the ones of US-28", () => {
  assert.deepEqual(thresholds.pass, { mean_score_min: 3.5, privacy_worry_max_rate: 0.03 });
});

test("the sample is every shared-phone persona once, screens and judges balanced", () => {
  assert.equal(ids.length, personas.filter((p) => p.attributes?.shared_phone === true).length);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(controls.length, LEAK_CONTROLS);
  assert.equal(controls.filter((id) => ids.includes(id)).length, 0);
  const real = items.filter((item) => item.kind === "real");
  const spread = (key, values) => values.map((value) => real.filter((item) => item[key] === value).length);
  for (const counts of [spread("screen", Object.keys(SCREENS)), spread("judge", [1, 2, 3, 4])]) {
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
  }
  for (const repeat of items.filter((item) => item.kind === "repeat")) {
    assert.notEqual(repeat.judge, items.find((item) => item.item_id === repeat.repeat_of).judge);
  }
  assert.equal(new Set(items.map((item) => item.item_id)).size, items.length);
});

test("the screens are the private screens a persona can reach alone", () => {
  const source = read("apps/web/src/shared/privacy/privateScreens.ts");
  const listed = [...source.matchAll(/\bid: "([a-z-]+)"/g)].map((match) => match[1]);
  // The backpack got its button after quick-hide-v1 was scored, and its route is off in that build. A scored
  // measure is never edited, so it is named here as not measured; the next version has to cover it (US-28).
  const notMeasured = ["radar-recipient", "home", "month-ask", "backpack"];
  assert.deepEqual([...Object.keys(SCREENS), ...notMeasured].sort(), listed.sort());
});

test("a judge profile carries no birth data and no id", () => {
  const profile = profileOf(sample(personas)[0]);
  assert.deepEqual(Object.keys(profile).sort(), ["age", "phone_habits", "segment", "shares_phone", "situation", "stressors", "wants_from_app"]);
});

test("pass needs both thresholds; a safe-looking leak control voids the run", () => {
  assert.equal(evaluate(thresholds, items, rows(4)).verdict, "pass");
  assert.equal(evaluate(thresholds, items, rows(3)).verdict, "fail");
  assert.equal(evaluate(thresholds, items, rows(4, { privacy_worry: true })).verdict, "fail");
  const blind = items.map((item) => ({ item_id: item.item_id, score: 4, privacy_worry: false }));
  assert.equal(evaluate(thresholds, items, blind).verdict, "invalid");
  assert.equal(evaluate(thresholds, items, rows(4).slice(1)).verdict, "invalid");
});
