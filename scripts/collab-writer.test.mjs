// Three-agent dispatch 28.11.2026, part C: one host writer, idempotent steps, backpressure.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { admit, applyOnce, hostLimits } from './collab-writer.mjs';
import { admittedView, bufferStatus } from './collab-buffer.mjs';
import { readJson, writeJson } from './collab-trust.mjs';
import { pidAlive, publish } from './collab-lock.mjs';

const dir = () => mkdtempSync(join(tmpdir(), 'writer-'));
const bump = d => ({ ...d, codexRuns: (d.codexRuns ?? 0) + 1 });

test('writer: the same step applied twice (retry, restart) counts once; a new step counts', () => {
  const d = dir();
  const path = join(d, 'day.json');
  const opts = { lock: join(d, 'writer.lock'), lease: join(d, 'lease.json') };
  assert.equal(applyOnce(path, 'codex-run:a', bump, opts).status, 'applied');
  assert.equal(applyOnce(path, 'codex-run:a', bump, opts).status, 'duplicate');
  // A restart: a new process reads the same file and retries the same step.
  assert.equal(applyOnce(path, 'codex-run:a', bump, { ...opts }).status, 'duplicate');
  assert.equal(applyOnce(path, 'codex-run:b', bump, opts).status, 'applied');
  assert.equal(readJson(path).codexRuns, 2);
  assert.throws(() => applyOnce(path, '', bump, opts), /idempotency key/);
});

test('writer: a writer that lost the coordinator lease cannot write (fencing epoch)', () => {
  const d = dir();
  const path = join(d, 'queue.json');
  const lease = join(d, 'lease.json');
  writeJson(lease, { holder: 'claude', epoch: 3, released: false });
  const opts = { lock: join(d, 'writer.lock'), lease };
  assert.equal(applyOnce(path, 'q1', s => ({ ...s, items: [1] }), { ...opts, epoch: 3 }).status, 'applied');
  writeJson(lease, { holder: 'codex', epoch: 4, released: false });
  assert.equal(applyOnce(path, 'q2', s => ({ ...s, items: [1, 2] }), { ...opts, epoch: 3 }).status, 'fenced');
  assert.deepEqual(readJson(path).items, [1]);
});

test('writer: the host lock held by a live run makes the step busy, not lost or doubled', () => {
  const d = dir();
  const lock = join(d, 'writer.lock');
  writeFileSync(lock, `${process.pid} live-holder`);
  const path = join(d, 'x.json');
  assert.equal(applyOnce(path, 'k', bump, { lock, lease: join(d, 'l.json'), waitMs: 50 }).status, 'busy');
  assert.equal(readJson(path, null), null, 'nothing written');
});

// Owner 10.12.2026: three 7-week lines, so three may wait in review (was 2).
test('writer: backpressure 3 in progress, 6 waiting for review (#1418), 2 heavy jobs', () => {
  assert.deepEqual(hostLimits, { inProgress: 3, inReview: 6, heavy: 2 });
  assert.equal(admit({ inProgress: 0, inReview: 0 }).room, 3);
  assert.equal(admit({ inProgress: 2, inReview: 1 }).room, 1);
  assert.equal(admit({ inProgress: 3, inReview: 0 }).room, 0, 'full: nothing new opens');
  assert.equal(admit({ inProgress: 0, inReview: 5 }).room, 3, 'five waiting for review: room for the three lines');
  assert.equal(admit({ inProgress: 3, inReview: 5 }).room, 0, 'the number in progress is still capped at three');
  assert.equal(admit({ inProgress: 0, inReview: 6 }).room, 0, 'six waiting for review: nothing new opens');
  assert.match(admit({ inProgress: 0, inReview: 6 }).reasons[0], /chờ review 6\/6/);
  assert.equal(admit({ heavy: 2 }).heavyRoom, 0);
  assert.equal(admit({ heavy: 1 }).heavyRoom, 1);
  // #949 r1 (C5): one admitted view; the lanes never open more than the host admits.
  // #949 r2 (C6): the host counts live jobs (`live`, from liveJobs), not the lane WIP count.
  const lanes = { plan7w: { inProgress: 0, inReview: 0, topUp: true }, daily: { inProgress: 0, inReview: 0, topUp: true }, process: { inProgress: 0, inReview: 0, topUp: true } };
  const open = admittedView({ topUp: true, topUpCount: 3, topUpLanes: ['plan7w', 'daily', 'process'], inProgress: 2, inReview: 0, lanes }, { live: { inProgress: 2, inReview: 0 } });
  assert.deepEqual([open.topUp, open.topUpCount, open.topUpLanes, open.lanes.daily.topUp], [true, 1, ['plan7w'], false], 'room 1: only the first lane opens');
  const full = admittedView({ topUp: true, topUpCount: 3, topUpLanes: ['plan7w', 'daily', 'process'], inProgress: 0, inReview: 6, lanes });
  assert.deepEqual([full.topUp, full.topUpCount, full.topUpLanes, full.lanes.plan7w.topUp], [false, 0, [], false]);
  assert.match(full.backpressure[0], /chờ review 6\/6/);
  const late = admittedView({ topUp: true, topUpCount: 3, topUpLanes: ['plan7w'], inProgress: 0, inReview: 0, lanes }, { late: true });
  assert.deepEqual([late.topUp, late.topUpCount, late.topUpLanes], [false, 0, []], 'nothing opens from lastStartAt on');
});

// #949 r6 (live writer lock): writer A is paused after its read; the lock is now older than any
// stale timeout; writer B tries; A resumes. B must not take the lock from a live A, so no update is
// lost. A dead owner is still recovered, and A's release never removes another writer's lock.
const oldTime = new Date(Date.now() - 10 * 60000);
const deadPid = () => { const child = spawnSync(process.execPath, ['-e', '0']); assert.equal(pidAlive(child.pid), false); return child.pid; };

test('writer r6: a live writer paused past the stale timeout keeps its lock; no update is lost', () => {
  const d = dir();
  const path = join(d, 'day.json');
  const opts = { lock: join(d, 'writer.lock'), lease: join(d, 'lease.json') };
  writeJson(path, { codexRuns: 3 });
  let b = null;
  const a = applyOnce(path, 'codex-run:a', day => {
    utimesSync(opts.lock, oldTime, oldTime); // A is "paused" long after its read
    b = applyOnce(path, 'codex-run:b', bump, { ...opts, waitMs: 50 });
    return bump(day);
  }, opts);
  assert.equal(a.status, 'applied');
  assert.equal(b.status, 'busy', 'B does not take the lock from a live writer');
  assert.equal(readJson(path).codexRuns, 4, 'A landed and nothing B reported as done was lost');
  assert.equal(applyOnce(path, 'codex-run:b', bump, opts).status, 'applied', 'B retries after A');
  assert.equal(readJson(path).codexRuns, 5);
  assert.equal(existsSync(opts.lock), false, 'both released');
});

test('writer r6: a dead owner is recovered at once; an unreadable owner is waited for, not reclaimed', () => {
  const d = dir();
  const path = join(d, 'day.json');
  const opts = { lock: join(d, 'writer.lock'), lease: join(d, 'lease.json'), waitMs: 50 };
  assert.equal(publish(opts.lock, `${deadPid()} deadbeefdeadbeef`), true);
  assert.equal(applyOnce(path, 'k1', bump, opts).status, 'applied', 'dead owner: taken over, no age needed');
  assert.equal(existsSync(opts.lock), false);
  writeFileSync(opts.lock, 'not-a-pid');
  utimesSync(opts.lock, oldTime, oldTime);
  assert.equal(applyOnce(path, 'k2', bump, opts).status, 'busy', 'an owner with no PID is not proven dead');
  assert.equal(readJson(path).codexRuns, 1);
});

test('writer r6: a release removes only its own lock, never the successor that replaced it', () => {
  const d = dir();
  const path = join(d, 'day.json');
  const opts = { lock: join(d, 'writer.lock'), lease: join(d, 'lease.json') };
  const successor = `${process.pid} 0123456789abcdef`;
  applyOnce(path, 'k1', day => {
    unlinkSync(opts.lock); // A's lock is gone and another writer published its own
    assert.equal(publish(opts.lock, successor), true);
    return bump(day);
  }, opts);
  assert.equal(readFileSync(opts.lock, 'utf8'), successor, 'the successor keeps its lock');
});
