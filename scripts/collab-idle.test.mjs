// #1418 (G3, owner 26.12.2026): the day is 10–12 items, the 7-week lane runs six lines, and a PR that stands
// still for two hours or that nobody can review is not counted against the ceiling. Synthetic numbers.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { admittedQueue, countedWork, laneWip, wipCount } from './collab-buffer.mjs';
import { exemptPrs, idleAfterMs, trackHeads } from './collab-idle.mjs';
import { checkPrep, label7w, pickPlan, planCap, planFloor, workUnits } from './collab-quota.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const T0 = 1_800_000_000_000;
const pr = (n, extra = {}) => ({ number: n, author: { login: 'honghanh153-creator' }, isCrossRepository: false, baseRefName: 'collab/integration', headRefName: `agent/claude/t${n}`, headRefOid: A, isDraft: false, labels: [{ name: label7w }], body: 'Agent thực hiện: Claude', ...extra });

test('#1418: the day is 10–12 items and the 7-week lane runs six lines', () => {
  assert.deepEqual([planFloor, planCap], [10, 12]);
  assert.deepEqual(laneWip.plan7w, { inProgress: 6, inReview: 6 });
  const turn = n => ({ number: n, title: `pr ${n}`, area: 'ops', turn: 'claude-check', item: null, source: 'AC', userSees: 'x' });
  const turns = Array.from({ length: 14 }, (_, i) => turn(i + 1));
  const units = workUnits({ turns, prs: turns.map(t => ({ number: t.number, labels: [] })), issues: [] });
  assert.equal(pickPlan(units).items.length, 12, 'the day takes up to twelve');
  const refs = n => Array.from({ length: n }, (_, i) => `pr:${i + 1}`);
  assert.match(checkPrep(refs(9), units).reasons.join(), /chỉ có 9 việc, cần 10/, 'a morning list of nine is short');
  assert.equal(checkPrep(refs(10), units).ok, true);
  assert.match(checkPrep(refs(13), units).reasons.join(), /quá 12 việc/);
});

test('#1418: a head is timed from the first tick that saw it; a new head starts over; closed PRs are forgotten', () => {
  const first = trackHeads({ prev: {}, prs: [pr(1), pr(2)], nowMs: T0 });
  assert.deepEqual(first, { 1: { head: A, since: T0 }, 2: { head: A, since: T0 } });
  const later = trackHeads({ prev: first, prs: [pr(1), pr(2, { headRefOid: B })], nowMs: T0 + 3600000 });
  assert.deepEqual(later, { 1: { head: A, since: T0 }, 2: { head: B, since: T0 + 3600000 } }, 'a new commit starts the two hours over');
  assert.deepEqual(trackHeads({ prev: later, prs: [pr(2, { headRefOid: B })], nowMs: T0 + 7200000 }), { 2: later[2] }, 'a merged PR is dropped');
  assert.deepEqual(trackHeads({ prev: { 1: { head: A, since: 'x' } }, prs: [pr(1)], nowMs: T0 }), { 1: { head: A, since: T0 } }, 'a broken record starts over');
});

test('#1418: a PR idle two hours with no live claim is exempt; a claim, a new head, a short wait or no record count', () => {
  const seen = { 1: { head: A, since: T0 }, 2: { head: A, since: T0 }, 3: { head: B, since: T0 }, 4: { head: A, since: T0 + 1 } };
  const prs = [pr(1), pr(2), pr(3), pr(4), pr(5)];
  const at = T0 + idleAfterMs;
  const out = exemptPrs({ prs, turns: [], seen, claimed: ['2'], available: ['claude', 'codex'], nowMs: at });
  assert.deepEqual(out, [{ number: 1, why: 'idle' }], 'only #1: #2 is claimed, #3 changed head, #4 waited less, #5 has no record');
  assert.deepEqual(exemptPrs({ prs, turns: [], seen: null, claimed: [], available: [], nowMs: at }), [], 'no record at all: nothing is exempt (fail closed)');
  assert.deepEqual(exemptPrs({ prs: [pr(1)], turns: [], seen, claimed: [], available: [], nowMs: T0 + idleAfterMs - 1 }), [], 'one millisecond short of two hours');
});

test('#1418: a PR waiting for a review nobody can give is exempt; one with a reviewer, or an unknown author, counts', () => {
  const codexPr = n => pr(n, { headRefName: 'agent/codex/x', body: 'Agent thực hiện: Codex' });
  const antiPr = n => pr(n, { headRefName: 'agent/anti/x', body: 'Agent thực hiện: Anti' });
  const turns = [1, 2, 3, 4].map(number => ({ number, turn: 'codex-review' }));
  const prs = [antiPr(1), antiPr(2), pr(3), pr(4, { headRefName: 'feature/x', body: 'no author line' })];
  const noCodex = exemptPrs({ prs, turns, seen: {}, claimed: [], available: ['claude', 'anti'], nowMs: T0 });
  assert.deepEqual(noCodex.map(e => [e.number, e.why]), [[1, 'no-reviewer'], [2, 'no-reviewer'], [3, 'no-reviewer']], 'Codex out of reach: nobody approves Anti or Claude PRs');
  assert.deepEqual(exemptPrs({ prs, turns, seen: {}, claimed: [], available: ['claude', 'codex', 'anti'], nowMs: T0 }), [], 'Codex available: every one has a reviewer; #4 has no known author and is not guessed');
  assert.deepEqual(exemptPrs({ prs: [codexPr(5)], turns: [{ number: 5, turn: 'claude-fix' }], seen: {}, claimed: [], available: [], nowMs: T0 }), [], 'only a PR waiting for a review can be left without a reviewer');
});

test('#1418: an exempt PR frees its seat in the lane and the host counts, and the exemption is the only change', () => {
  const prs = Array.from({ length: 7 }, (_, i) => pr(i + 1));
  const turns = prs.map(p => ({ number: p.number, turn: 'claude-fix' }));
  assert.equal(countedWork(prs, [], [1, 2]).length, 5);
  assert.equal(countedWork(prs, ['1'], []).length, 7, 'a claim does not remove a PR from the count');
  assert.equal(wipCount(prs, turns, {}).lanes.plan7w.inProgress, 7);
  assert.equal(wipCount(prs, turns, { exempt: [1, 2] }).lanes.plan7w.inProgress, 5);
  assert.equal(admittedQueue(prs, turns, {}).lanes.plan7w.topUp, false, 'seven in progress: the lane is full');
  const freed = admittedQueue(prs, turns, { exempt: [1, 2] });
  assert.equal(freed.lanes.plan7w.topUp, true, 'two idle PRs leave room for a sixth line');
  assert.equal(freed.lanes.plan7w.inProgress, 5);
});

test('#1418 (Codex r1 on #1419): a PR with an unknown author is never exempt, not even as idle with an old head record', () => {
  const unknown = pr(6, { headRefName: 'feature/x', body: 'no author line' });
  const seen = { 6: { head: A, since: T0 } };
  assert.deepEqual(exemptPrs({ prs: [unknown], turns: [], seen, claimed: [], available: ['claude', 'codex'], nowMs: T0 + idleAfterMs }), [], 'a missing fact never opens a seat');
  assert.deepEqual(exemptPrs({ prs: [pr(1)], turns: [], seen: { 1: { head: A, since: T0 } }, claimed: [], available: ['claude', 'codex'], nowMs: T0 + idleAfterMs }), [{ number: 1, why: 'idle' }], 'a known author with the same record is exempt');
});
