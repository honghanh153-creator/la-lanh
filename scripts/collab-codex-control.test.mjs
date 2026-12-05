import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { controlDailyMax, controlInputs, latestDecisions, renderPrompt, runControl, shouldCall, validDecisions } from './collab-codex-control.mjs';

const t0 = Date.parse('2026-12-06T03:00:00Z');
const date = '2026-12-06';
const open = { open: true };
const overdue = { clockWarnings: [{ id: 'T1', stage: 'pickup', recipient: 'writer-1', text: 'free text is never sent' }] };
const fresh = () => join(mkdtempSync(join(tmpdir(), 'control-')), 'codex-control.json');
const fakes = () => {
  const calls = { codex: [], count: [], refund: [] };
  return {
    calls,
    count: o => { calls.count.push(o.key); return { status: 'counted', path: 'day.json' }; },
    refund: o => { calls.refund.push(o.key); return { status: 'refunded' }; },
    codex: prompt => { calls.codex.push(prompt); const ref = /"ref": "([^"]+)"/.exec(prompt)?.[1]; return { status: 'ok', out: { decisions: [{ ref, action: 'nudge', reason: 'Người nhận cần mở nhánh và có commit đầu.' }] } }; },
  };
};

test('CTRL-1: no new facts, no Codex call; a busy 7-week lane, an empty clock and no stopped PR cost nothing', () => {
  const f = fakes();
  const path = fresh();
  const r = runControl({ lanes: { plan7w: { inProgress: 1, inReview: 0 } } }, { path, nowMs: t0, date, window: open, ...f });
  assert.equal(r.status, 'idle');
  assert.deepEqual([f.calls.codex.length, f.calls.count.length], [0, 0], 'an idle round neither calls nor counts');
});

test('CTRL-1: the same facts are sent once; a failed call is not retried on unchanged input', () => {
  const f = fakes();
  const path = fresh();
  const a = runControl(overdue, { path, nowMs: t0, date, window: open, ...f });
  assert.equal(a.status, 'ok');
  assert.deepEqual(a.decisions.map(d => [d.ref, d.action]), [['task:T1', 'nudge']]);
  const b = runControl(overdue, { path, nowMs: t0 + 6e5, date, window: open, ...f });
  assert.equal(b.status, 'unchanged');
  assert.equal(f.calls.codex.length, 1, 'unchanged facts: one call only');
  // A failing model on new facts is recorded and not called again for the same facts.
  const failing = { ...f, codex: () => { f.calls.codex.push('x'); return { status: 'error', error: 'synthetic' }; } };
  const stopped = { retryStopped: [{ pr: 975, family: 'ci:failure' }] };
  assert.equal(runControl(stopped, { path, nowMs: t0 + 12e5, date, window: open, ...failing }).status, 'error');
  assert.equal(runControl(stopped, { path, nowMs: t0 + 18e5, date, window: open, ...failing }).status, 'unchanged');
  assert.equal(f.calls.codex.length, 2);
});

test('CTRL-1: own daily budget inside the R8 cap, hours, and a provider limit refunds the count', () => {
  const f = fakes();
  const path = fresh();
  for (let i = 0; i < controlDailyMax; i++) {
    const facts = { retryStopped: [{ pr: 1000 + i, family: 'exit:1' }] };
    assert.equal(runControl(facts, { path, nowMs: t0 + i, date, window: open, ...f }).status, 'ok');
  }
  assert.equal(runControl({ retryStopped: [{ pr: 2000, family: 'exit:1' }] }, { path, nowMs: t0 + 99, date, window: open, ...f }).status, 'control-budget');
  assert.equal(f.calls.codex.length, controlDailyMax);
  assert.equal(runControl({ retryStopped: [{ pr: 2001, family: 'exit:1' }] }, { path, nowMs: t0 + 86400000, date: '2026-12-07', window: open, ...f }).status, 'ok', 'a new day has a new budget');
  assert.equal(runControl({ retryStopped: [{ pr: 2002, family: 'exit:1' }] }, { path: fresh(), nowMs: t0, date, window: { open: false }, ...f }).status, 'outside-hours');
  // The R8 counter refuses (day cap reached): no call, and the facts stay unsent so a later round may try.
  const capped = { ...f, count: () => ({ status: 'refused', reason: 'hết lượt' }) };
  const p2 = fresh();
  assert.equal(runControl(overdue, { path: p2, nowMs: t0, date, window: open, ...capped }).status, 'count-refused');
  assert.equal(runControl(overdue, { path: p2, nowMs: t0 + 1, date, window: open, ...f }).status, 'ok');
  // Provider limit: the counted run is given back.
  const limited = { ...f, codex: () => ({ status: 'limit' }) };
  const p3 = fresh();
  assert.equal(runControl(overdue, { path: p3, nowMs: t0, date, window: open, ...limited }).status, 'limit');
  assert.equal(f.calls.refund.length, 1);
});

test('CTRL-1: only machine codes reach Codex; decisions on unknown refs or actions are dropped; nothing but the local file is written', () => {
  const items = controlInputs({ ...overdue, retryStopped: [{ pr: '975', family: 'ci:failure' }], lanes: { plan7w: { inProgress: 0, inReview: 0 } } });
  assert.deepEqual(items.map(i => i.kind), ['plan-lane-idle', 'retry-stopped', 'overdue']);
  const prompt = renderPrompt(items);
  assert.ok(!prompt.includes('free text is never sent'), 'warning text is not sent');
  assert.ok(prompt.includes('"ref": "task:T1"'));
  assert.equal(shouldCall([], {}).reason, 'idle');
  const out = { decisions: [
    { ref: 'task:T1', action: 'nudge', reason: 'ok' },
    { ref: 'pr:1', action: 'nudge', reason: 'ref was not sent' },
    { ref: 'pr:975', action: 'merge', reason: 'not an allowed action' },
  ] };
  assert.deepEqual(validDecisions(out, items).map(d => d.ref), ['task:T1']);
  const path = fresh();
  runControl(overdue, { path, nowMs: t0, date, window: open, ...fakes() });
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(saved.count, 1);
  assert.equal(saved.last.status, 'ok');
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 1 }).map(d => d.action), ['nudge']);
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 2 * 86400000 }), [], 'a day-old decision is not shown as current');
});
