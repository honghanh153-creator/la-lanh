import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { addDispatch, addEvent, clockState, failFamily, recordRound, resumeOnce, retryRounds, retryStopAt, stoppedFamily, sweepTaskClock, sweepTasks } from './collab-task-clock.mjs';

const t0 = Date.parse('2026-12-05T09:25:00Z');
const min = m => t0 + m * 60000;
const iso = m => new Date(min(m)).toISOString();
const task = (events = [], extra = {}) => ({ recipient: 'writer-1', dispatchedAt: iso(0), pr: 1100, events, warned: {}, ...extra });

test('ACK-1: a coordinator ACK is not pickup; the recipient must show its own turn, claim or branch within 30 min', () => {
  const coordAck = task([{ actor: 'coordinator', kind: 'ack', at: iso(2) }]);
  assert.equal(clockState(coordAck, min(31)).pickup, 'overdue', 'an ACK by the coordinator is not pickup');
  const ownAck = task([{ actor: 'writer-1', kind: 'ack', at: iso(2) }]);
  assert.equal(clockState(ownAck, min(31)).pickup, 'overdue', 'even the recipient ACK is only an ACK');
  const other = task([{ actor: 'writer-2', kind: 'branch', at: iso(5) }]);
  assert.equal(clockState(other, min(31)).pickup, 'overdue', 'another session’s branch is not the recipient’s pickup');
  assert.equal(clockState(task([{ actor: 'writer-1', kind: 'branch', at: iso(5) }]), min(31)).pickup, 'ok');
  assert.equal(clockState(task(), min(29)).pickup, 'waiting');
  // A PR claim held by the recipient on the task's PR is pickup; a claim by someone else is not.
  assert.equal(clockState(task(), min(31), { 1100: { session: 'writer-1', at: iso(10) } }).pickup, 'ok');
  assert.equal(clockState(task(), min(31), { 1100: { session: 'writer-2', at: iso(10) } }).pickup, 'overdue');
});

test('ACK-1: within 60 min a useful artifact; an empty branch, an ACK or a blocker without job and re-check time is not progress', () => {
  const branchOnly = task([{ actor: 'writer-1', kind: 'branch', at: iso(5) }, { actor: 'writer-1', kind: 'ack', at: iso(40) }]);
  assert.deepEqual(clockState(branchOnly, min(61)), { pickup: 'ok', artifact: 'overdue' });
  const vague = task([{ actor: 'writer-1', kind: 'blocker', at: iso(20) }]);
  assert.equal(clockState(vague, min(61)).artifact, 'overdue', 'a blocker needs a job id and a re-check time');
  const blocker = task([{ actor: 'writer-1', kind: 'blocker', at: iso(20), jobId: 'ci-123', recheckAt: iso(90) }]);
  assert.deepEqual(clockState(blocker, min(61)), { pickup: 'ok', artifact: 'ok' });
  for (const kind of ['commit', 'red-test', 'verdict']) assert.equal(clockState(task([{ actor: 'writer-1', kind, at: iso(50) }]), min(61)).artifact, 'ok', kind);
  // Events from before the dispatch belong to an older task, not this one.
  assert.equal(clockState(task([{ actor: 'writer-1', kind: 'commit', at: iso(-5) }]), min(61)).artifact, 'overdue');
});

test('ACK-1: each overdue stage warns once on the same task; recipient, events and claims never change', () => {
  const store = { tasks: { T1: task([{ actor: 'coordinator', kind: 'ack', at: iso(1) }]) } };
  const claims = { 1100: { session: 'writer-2', at: iso(3) } };
  const before = JSON.stringify(claims);
  const a = sweepTasks(store, { nowMs: min(31), claims });
  assert.deepEqual(a.warnings.map(w => [w.id, w.stage]), [['T1', 'pickup']]);
  const b = sweepTasks(a.store, { nowMs: min(45), claims });
  assert.equal(b.warnings.length, 0, 'the pickup warning is not repeated');
  const c = sweepTasks(b.store, { nowMs: min(61), claims });
  assert.deepEqual(c.warnings.map(w => w.stage), ['artifact']);
  assert.equal(sweepTasks(c.store, { nowMs: min(240), claims }).warnings.length, 0);
  assert.equal(c.store.tasks.T1.recipient, 'writer-1', 'never reassigned');
  assert.equal(c.store.tasks.T1.events.length, 1);
  assert.equal(JSON.stringify(claims), before, 'a live claim is never stolen');
  assert.ok(c.store.tasks.T1.warned.pickup && c.store.tasks.T1.warned.artifact, 'the warnings stay on the task record');
  assert.equal(sweepTasks({ tasks: { T2: task([], { status: 'done' }) } }, { nowMs: min(300) }).warnings.length, 0);
});

test('ACK-1: sending the same dispatch again keeps its first time; the CLI store and sweep write only the local file', () => {
  let store = addDispatch({ tasks: {} }, { id: 'T1', recipient: 'writer-1', at: iso(0), pr: 1100 });
  store = addDispatch(store, { id: 'T1', recipient: 'writer-1', at: iso(50) });
  assert.equal(store.tasks.T1.dispatchedAt, iso(0), 'a re-sent dispatch does not reset the clock');
  store = addEvent(store, { id: 'T1', actor: 'coordinator', kind: 'ack', at: iso(1) });
  assert.throws(() => addEvent(store, { id: 'T1', actor: 'writer-1', kind: 'chat', at: iso(2) }));
  const path = join(mkdtempSync(join(tmpdir(), 'clock-')), 'task-clock.json');
  writeFileSync(path, JSON.stringify(store));
  assert.deepEqual(sweepTaskClock({ path, nowMs: min(31) }).map(w => w.stage), ['pickup']);
  assert.deepEqual(sweepTaskClock({ path, nowMs: min(32) }), []);
  assert.ok(JSON.parse(readFileSync(path, 'utf8')).tasks.T1.warned.pickup);
});

test('RETRY-1: rounds count per item and failure family and never reset on a new head, a new day or an ACK; three rounds stop the auto retry', () => {
  assert.equal(retryStopAt, 3);
  let s = {};
  const day1 = Date.parse('2026-12-04T15:00:00Z');
  const day2 = Date.parse('2026-12-05T02:00:00Z');
  let r = recordRound(s, 975, 'ci:failure', { id: 'aaa', nowMs: day1 }); s = r.state;
  assert.equal(r.rounds, 1);
  r = recordRound(s, 975, 'ci:failure', { id: 'aaa', nowMs: day1 + 6e5 }); s = r.state;
  assert.equal(r.rounds, 1, 'the same head failing again is the same round');
  r = recordRound(s, 975, 'ci:failure', { id: 'bbb', nowMs: day2 }); s = r.state;
  assert.equal(r.rounds, 2, 'a new day and a new commit keep the count');
  assert.equal(s['975'].firstSeenAt, new Date(day1).toISOString(), 'the age of the stuck item is not reset');
  r = recordRound(s, 975, 'ci:timed_out', { id: 'ccc', nowMs: day2 }); s = r.state;
  assert.equal(r.stopped, false, 'another family has its own count');
  r = recordRound(s, 975, 'ci:failure', { id: 'ddd', nowMs: day2 + 6e5 }); s = r.state;
  assert.deepEqual([r.rounds, r.stopped, r.newlyStopped], [3, true, true]);
  assert.equal(stoppedFamily(s, 975), 'ci:failure');
  r = recordRound(s, 975, 'ci:failure', { id: 'eee', nowMs: day2 + 12e5 }); s = r.state;
  assert.deepEqual([r.rounds, r.stopped, r.newlyStopped], [4, true, false], 'stays stopped, warned once');
});

test('RETRY-1: resume lets exactly one more round run and keeps the total', () => {
  let s = {};
  for (const id of ['a', 'b', 'c']) s = recordRound(s, 7, 'exit:1', { id }).state;
  assert.throws(() => resumeOnce(s, 7, 'exit:1', { reason: 'x' }), /nguyên nhân/);
  s = resumeOnce(s, 7, 'exit:1', { reason: 'root cause: flaky port; repro in test X' });
  assert.equal(stoppedFamily(s, 7), null);
  const r = recordRound(s, 7, 'exit:1', { id: 'd' });
  assert.deepEqual([r.rounds, r.stopped], [4, true], 'the next failure of the family stops it again; nothing was reset');
});

test('RETRY-1: after a resume the same head failing again spends the one extra attempt (Codex r1 on #1066)', () => {
  let s = {};
  for (const id of ['a', 'b', 'c']) s = recordRound(s, 8, 'exit:1', { id }).state;
  s = resumeOnce(s, 8, 'exit:1', { reason: 'root cause: flaky port; repro in test X' });
  assert.equal(stoppedFamily(s, 8), null, 'one more attempt may run');
  let r = recordRound(s, 8, 'exit:1', { id: 'c' }); s = r.state;
  assert.deepEqual([r.rounds, r.stopped, r.newlyStopped], [3, true, true], 'the unchanged head failed again: stopped, and still three rounds');
  assert.equal(stoppedFamily(s, 8), 'exit:1');
  r = recordRound(s, 8, 'exit:1', { id: 'c' }); s = r.state;
  assert.deepEqual([r.stopped, r.newlyStopped], [true, false], 'stays stopped, warned once');
  // A second resume gives one attempt again, and a new head spends it the same way.
  s = resumeOnce(s, 8, 'exit:1', { reason: 'root cause 2: port still taken; repro in test Y' });
  r = recordRound(s, 8, 'exit:1', { id: 'd' }); s = r.state;
  assert.deepEqual([r.rounds, r.stopped], [4, true]);
});

test('RETRY-1: failure family comes from the check result, not from the head or the files', () => {
  assert.equal(failFamily({ status: 'FAIL', ci: 'failure' }), 'ci:failure');
  assert.equal(failFamily({ status: 'FAIL', guard: ['x'] }), 'guard');
  assert.equal(failFamily({ status: 'FAIL', exitCode: 1, dirty: false }), 'exit:1');
  assert.equal(failFamily({ status: 'FAIL', exitCode: 0, dirty: true }), 'dirty');
  const path = join(mkdtempSync(join(tmpdir(), 'rounds-')), 'retry-rounds.json');
  const rounds = retryRounds({ path });
  for (const id of ['h1', 'h2', 'h3']) rounds.record(1100, 'ci:failure', id);
  assert.equal(rounds.stopped(1100), 'ci:failure');
  assert.equal(rounds.stopped(1101), null);
});
