// Each case mirrors one counterexample from Codex's controller audit (01.12.2026): the same input,
// the guarantee the audit expected. Temporary state only; no model, network or real process signal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const home = mkdtempSync(join(tmpdir(), 'la-lanh-contract-'));
process.env.LA_LANH_COLLAB_HOME = home;
const here = dirname(fileURLToPath(import.meta.url));
const { countCodexRun, refundCodexRun, handOverDecision, probePid, nightWindow, orderActive, recordOvernightOrder, ownerWords, overnightOrderPath, main } = await import('./collab-controller-contract.mjs');
const { writerLockPath } = await import('./collab-writer.mjs');
const { dayStatePath } = await import('./collab-trust.mjs');

let n = 0;
const freshDay = content => {
  const date = `2030-01-${String(++n).padStart(2, '0')}`;
  const path = dayStatePath(date);
  mkdirSync(dirname(path), { recursive: true });
  if (content) writeFileSync(path, JSON.stringify(content));
  return { date, path, read: () => JSON.parse(readFileSync(path, 'utf8')) };
};

test('R8-1: at the ordinary cap with no grant the run is refused and the count stays', () => {
  // Codex case dispatch_enforces_existing_r8_cap_without_new_grant; old controller counted 80 -> 81.
  const day = freshDay({ codexRuns: 79, failures: 0 });
  const r = countCodexRun({ key: 'run-a', date: day.date });
  assert.equal(r.status, 'refused');
  assert.equal(r.cap, 79); // 80 minus the one run kept for the night audit
  assert.equal(day.read().codexRuns, 79);
  const at80 = freshDay({ codexRuns: 80, failures: 0 });
  assert.equal(countCodexRun({ key: 'run-b', date: at80.date }).status, 'refused');
  assert.equal(at80.read().codexRuns, 80);
});

test('R8-1: a legacy grant without base counts from 60, so 20 granted is still the fixed 80', () => {
  // Codex static note: the controller read granted 20 + default 80 = 100; canonical dayCap is 80.
  const day = freshDay({ codexRuns: 79, ownerExtraCodex: { granted: 20 } });
  assert.equal(countCodexRun({ key: 'legacy', date: day.date }).status, 'refused');
  const granted = freshDay({ codexRuns: 79, ownerExtraCodex: { granted: 20, base: 80 } });
  const r = countCodexRun({ key: 'granted', date: granted.date });
  assert.deepEqual([r.status, r.count, r.cap], ['counted', 80, 99]);
});

test('R8-1: only the owner\'s words go over the cap, they are logged, and automatic runs never do', () => {
  const day = freshDay({ codexRuns: 79 });
  assert.equal(countCodexRun({ key: 'x', date: day.date, overCap: '--pr 7' }).status, 'refused');
  assert.equal(countCodexRun({ key: 'y', date: day.date, overCap: 'cho thêm', auto: true }).status, 'refused');
  const r = countCodexRun({ key: 'z', date: day.date, overCap: '  cho thêm một lượt  ' });
  assert.deepEqual([r.status, r.overCap, r.count], ['counted', true, 80]);
  assert.equal(day.read().overCapLog.at(-1).quote, 'cho thêm một lượt');
});

test('R8-1: a retry with the same key counts once; a refund gives the count back once', () => {
  const day = freshDay({ codexRuns: 5 });
  assert.equal(countCodexRun({ key: 'k1', date: day.date }).status, 'counted');
  assert.equal(countCodexRun({ key: 'k1', date: day.date }).status, 'duplicate');
  assert.equal(day.read().codexRuns, 6);
  assert.equal(refundCodexRun({ key: 'k1', date: day.date }).status, 'refunded');
  assert.equal(refundCodexRun({ key: 'k1', date: day.date }).status, 'duplicate');
  assert.equal(day.read().codexRuns, 5);
  assert.equal(refundCodexRun({ key: 'never', date: day.date }).status, 'not-counted');
  assert.equal(day.read().codexRuns, 5);
});

// Codex review of 9ca93b29 (02.12.2026), R8-ACTUAL-DAY: prep that crossed midnight counted on the old day.
test('R8-ACTUAL-DAY: the day is read inside the writer lock; the new day\'s cap decides and a refund goes back there', () => {
  const old = freshDay({ codexRuns: 0, failures: 0 });
  const full = freshDay({ codexRuns: 80, failures: 0, sentinel: 'kept' });
  const seen = [];
  const dayOf = () => { seen.push(existsSync(writerLockPath())); return full.date; };
  const refused = countCodexRun({ key: 'midnight', dayOf });
  assert.equal(refused.status, 'refused', 'the new day is at its cap');
  assert.deepEqual(seen, [true], 'the day was read once, while the writer lock was held');
  assert.equal(full.read().codexRuns, 80);
  assert.equal(old.read().codexRuns, 0, 'nothing counted on the day prep started');
  const open = freshDay({ codexRuns: 5, failures: 2 });
  const counted = countCodexRun({ key: 'midnight-2', dayOf: () => open.date });
  assert.deepEqual([counted.status, counted.date, counted.path], ['counted', open.date, open.path]);
  assert.equal(refundCodexRun({ key: 'midnight-2', path: counted.path }).status, 'refunded');
  assert.deepEqual([open.read().codexRuns, open.read().failures], [5, 2], 'refund on the reserved day; other fields kept');
  assert.equal(refundCodexRun({ key: 'midnight-2', path: old.path }).status, 'not-counted', 'another day never counted this key');
  assert.equal(old.read().codexRuns, 0);
});

test('STATE-1: a writer holding the host lock keeps its field; the count waits and lands after it', async () => {
  // Codex case separate_controller_lock_does_not_lose_canonical_state_updates: the sentinel was lost.
  const day = freshDay({ codexRuns: 5, failures: 0 });
  const lock = writerLockPath();
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    const { fencedWrite } = await import(${JSON.stringify(join(here, 'collab-writer.mjs'))});
    fencedWrite(${JSON.stringify(day.path)}, cur => {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 600);
      return { ...cur, canonicalWriterSentinel: 'must survive' };
    });
  `], { env: { ...process.env, LA_LANH_COLLAB_HOME: home }, stdio: 'inherit' });
  const done = new Promise(resolve => child.on('exit', resolve));
  for (let i = 0; i < 200 && !existsSync(lock); i++) await new Promise(r => setTimeout(r, 10));
  assert.ok(existsSync(lock), 'child should hold the writer lock');
  const r = countCodexRun({ key: 'during-lock', date: day.date, writer: { waitMs: 10000 } });
  assert.equal(await done, 0);
  assert.equal(r.status, 'counted');
  assert.deepEqual([day.read().canonicalWriterSentinel, day.read().codexRuns], ['must survive', 6]);
});

test('STATE-1: a busy lock changes nothing and says busy', async () => {
  const day = freshDay({ codexRuns: 5 });
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    const { fencedWrite } = await import(${JSON.stringify(join(here, 'collab-writer.mjs'))});
    fencedWrite(${JSON.stringify(day.path)}, cur => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 800); return cur; });
  `], { env: { ...process.env, LA_LANH_COLLAB_HOME: home }, stdio: 'inherit' });
  const done = new Promise(resolve => child.on('exit', resolve));
  for (let i = 0; i < 200 && !existsSync(writerLockPath()); i++) await new Promise(r => setTimeout(r, 10));
  const r = countCodexRun({ key: 'busy', date: day.date, writer: { waitMs: 50 } });
  await done;
  assert.equal(r.status, 'busy');
  assert.equal(day.read().codexRuns, 5);
});

test('LEASE-1: no hand-over without proof the holder stopped', () => {
  // Codex case no_handover_without_proof_previous_writer_stopped: task without PID moved to codex.
  const task = { id: 'fixture', holder: 'claude', generation: 1 };
  const alive = () => true;
  assert.equal(handOverDecision({ task, pidAlive: alive }).move, false);
  assert.equal(handOverDecision({ task: { ...task, pid: 4242 }, pidAlive: alive }).move, false);
  // A stop record for another task, holder or generation is no proof.
  for (const r of [{ taskId: 'other', holder: 'claude', generation: 1, at: '2026-12-01T21:00:00+07:00' },
    { taskId: 'fixture', holder: 'codex', generation: 1, at: '2026-12-01T21:00:00+07:00' },
    { taskId: 'fixture', holder: 'claude', generation: 0, at: '2026-12-01T21:00:00+07:00' },
    { taskId: 'fixture', holder: 'claude', generation: 1, at: 'soon' }]) {
    assert.equal(handOverDecision({ task, stopRecords: [r], pidAlive: alive }).move, false);
  }
  const byRecord = handOverDecision({ task, stopRecords: [{ taskId: 'fixture', holder: 'claude', generation: 1, at: '2026-12-01T21:00:00+07:00' }], pidAlive: alive });
  assert.deepEqual([byRecord.move, byRecord.proof.kind], [true, 'stop-record']);
  const byPid = handOverDecision({ task: { ...task, pid: 4242 }, pidAlive: () => false });
  assert.deepEqual([byPid.move, byPid.proof.kind], [true, 'pid-gone']);
});

// Codex auto-1 on #1015: proof must be positive, not a match of two missing values or a probe error.
test('LEASE-1: missing generations, out-of-range PIDs and probe errors are no proof', () => {
  const at = '2026-12-01T21:00:00+07:00';
  const alive = () => true;
  const unversioned = { id: 'fixture', holder: 'claude' };
  assert.equal(handOverDecision({ task: unversioned, stopRecords: [{ taskId: 'fixture', holder: 'claude', at }], pidAlive: alive }).move, false, 'undefined === undefined is not a generation match');
  for (const g of [null, -1, 1.5, '1']) {
    assert.equal(handOverDecision({ task: { ...unversioned, generation: g }, stopRecords: [{ taskId: 'fixture', holder: 'claude', generation: g, at }], pidAlive: alive }).move, false, `generation ${g}`);
  }
  assert.equal(handOverDecision({ task: { ...unversioned, generation: 0 }, stopRecords: [{ taskId: 'fixture', holder: 'claude', generation: 0, at }], pidAlive: alive }).move, true, 'generation 0 is valid');
  // 4294967296 made process.kill throw a range error that the old probe read as "gone".
  const huge = handOverDecision({ task: { ...unversioned, generation: 1, pid: 4294967296 } });
  assert.equal(huge.move, false);
  assert.equal(probePid(4294967296), null);
  assert.equal(probePid(process.pid), true);
  for (const probe of [() => null, () => undefined, () => { throw new RangeError('x'); }]) {
    assert.equal(handOverDecision({ task: { ...unversioned, generation: 1, pid: 4242 }, pidAlive: probe }).move, false);
  }
});

const vn = iso => Date.parse(iso);
const order = { quote: 'tôi yêu cầu làm qua đêm mà', from: '2026-12-01T21:12:00+07:00', until: '2026-12-02T06:50:00+07:00' };

test('NIGHT-1: with a recorded owner order, 00:05 is open; without it R9 holds', () => {
  // Codex case direct_owner_overnight_order_does_not_hold_all_jobs: after_cutoff(00:05) was True.
  const at0005 = vn('2026-12-02T00:05:00+07:00');
  const w = nightWindow({ nowMs: at0005, order });
  assert.deepEqual([w.open, w.byOrder, w.deadlineMs], [true, true, vn(order.until)]);
  assert.equal(nightWindow({ nowMs: at0005, order: null }).open, false);
  // 23:40 is past lastStartAt: closed without the order, open with it.
  const at2340 = vn('2026-12-01T23:40:00+07:00');
  assert.equal(nightWindow({ nowMs: at2340, order: null }).open, false);
  assert.equal(nightWindow({ nowMs: at2340, order }).open, true);
  // Daytime is unchanged: open until 23:59.
  const day = nightWindow({ nowMs: vn('2026-12-01T11:00:00+07:00'), order: null });
  assert.deepEqual([day.open, day.byOrder, day.deadlineMs], [true, false, vn('2026-12-01T23:59:00+07:00')]);
  // After the order ends the window closes again.
  assert.equal(nightWindow({ nowMs: vn('2026-12-02T06:49:00+07:00'), order }).open, true);
  assert.equal(nightWindow({ nowMs: vn('2026-12-02T06:51:00+07:00'), order: { ...order, until: '2026-12-02T06:50:00+07:00', from: order.from } }).byOrder, false);
});

test('NIGHT-1: an order needs the owner\'s words and lasts at most 24 hours', () => {
  const now = vn('2026-12-02T00:05:00+07:00');
  assert.equal(orderActive({ ...order, quote: '' }, now), false);
  assert.equal(orderActive({ ...order, quote: '--until x' }, now), false);
  assert.equal(orderActive({ ...order, until: '2026-12-03T00:00:00+07:00' }, now), false);
  assert.equal(orderActive({ ...order, from: '2026-12-02T01:00:00+07:00' }, now), false);
  assert.equal(ownerWords('  a  '), 'a');
});

test('NIGHT-1: recording an order refuses bad input and stores a valid one for nightWindow', () => {
  const now = vn('2026-12-01T21:15:00+07:00');
  assert.equal(recordOvernightOrder({ quote: '', until: order.until, nowMs: now }).status, 'refused');
  assert.equal(recordOvernightOrder({ quote: 'x', until: '2026-12-03T06:50:00+07:00', nowMs: now }).status, 'refused');
  assert.equal(recordOvernightOrder({ quote: 'x', until: '2026-12-01T20:00:00+07:00', from: '2026-12-01T19:00:00+07:00', nowMs: now }).status, 'refused');
  const r = recordOvernightOrder({ quote: order.quote, from: order.from, until: order.until, by: 'test', nowMs: now });
  assert.equal(r.status, 'applied');
  const stored = JSON.parse(readFileSync(overnightOrderPath(), 'utf8'));
  assert.equal(stored.quote, order.quote);
  assert.equal(nightWindow({ nowMs: vn('2026-12-02T00:05:00+07:00') }).byOrder, true);
});

// Codex auto-2 #1015: clean() appended a truncation marker before the empty check, so 601 spaces passed.
test('owner words: long blank or control-only input is no wording, at the cap or in an overnight order', () => {
  const blank = ' '.repeat(601);
  const controls = `\u0001${' '.repeat(700)}\u0007`;
  assert.equal(ownerWords(blank), '');
  assert.equal(ownerWords(controls), '');
  assert.equal(ownerWords(`${' '.repeat(700)}--pr 7`), '');
  assert.equal(ownerWords('a'.repeat(700)), `${'a'.repeat(600)} [...truncated]`);
  const day = freshDay({ codexRuns: 79 });
  assert.equal(countCodexRun({ key: 'blank', date: day.date, overCap: blank }).status, 'refused');
  assert.equal(day.read().codexRuns, 79);
  const now = vn('2026-12-02T00:05:00+07:00');
  assert.equal(orderActive({ ...order, quote: blank }, now), false);
  assert.equal(recordOvernightOrder({ quote: blank, from: order.from, until: order.until, nowMs: vn('2026-12-01T21:15:00+07:00') }).status, 'refused');
});

test('CLI: hand-over reads JSON on stdin and exits 1 when the move is not allowed', () => {
  const r = spawnSync(process.execPath, [join(here, 'collab-controller-contract.mjs'), 'hand-over'], {
    input: JSON.stringify({ task: { id: 'fixture', holder: 'claude', generation: 1 } }), env: { ...process.env, LA_LANH_COLLAB_HOME: home }, encoding: 'utf8',
  });
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).move, false);
  assert.equal(main(['nope']).usage, true);
});

test('NIGHT-1: the author check budget follows the order at 00:05 and stays R9 without it', async () => {
  const { checkBudgetMs, cleanupReserveMs } = await import('./collab-check.mjs');
  const nowMs = () => vn('2026-12-02T00:05:00+07:00');
  const clock = () => ({ date: '2026-12-02', hour: 0, minute: 5 });
  assert.equal(checkBudgetMs({ auto: true, clock, nowMs, order: null }), 0);
  assert.equal(checkBudgetMs({ auto: true, clock, nowMs, order }), 90 * 60000 - cleanupReserveMs);
  // Near the order's end the budget shrinks to the time left.
  const late = () => vn('2026-12-02T06:30:00+07:00');
  assert.equal(checkBudgetMs({ auto: true, clock: () => ({ date: '2026-12-02', hour: 6, minute: 30 }), nowMs: late, order }), 20 * 60000 - cleanupReserveMs);
});

// Workflow v3, đợt 1 (owner 21.12.2026): budget by PR count and size, 80 as the floor.
const { dayCap: capOf, intakeBudget, prSize, withIntake } = await import('./collab-trust.mjs');
test('V3-BUDGET: a quiet day keeps the 80 floor; a busy day grows by S×2 + M×3 + L×4 + the night run', () => {
  assert.equal(capOf({ codexRuns: 0 }), 80);
  const quiet = ['S', 'M', 'L'].reduce((d, s, i) => withIntake(d, i + 1, s), {});
  assert.equal(intakeBudget(quiet), 2 + 3 + 4 + 1);
  assert.equal(capOf(quiet), 80, 'never less than before');
  const busy = Array.from({ length: 30 }, (_, i) => i + 1).reduce((d, pr) => withIntake(d, pr, 'M'), {});
  assert.equal(capOf(busy), 30 * 3 + 1);
  // A grant adds on top of the intake budget.
  assert.equal(capOf({ ...busy, ownerExtraCodex: { granted: 10, base: 80 } }), 30 * 3 + 1 + 10);
});

test('V3-BUDGET: a PR counts once per day, at its largest size', () => {
  let d = withIntake({}, 7, 'S');
  d = withIntake(d, 7, 'S');
  assert.equal(intakeBudget(d), 2 + 1);
  d = withIntake(d, 7, 'L');
  d = withIntake(d, 7, 'M');
  assert.deepEqual(d.reviewIntake, { 7: 'L' });
  assert.equal(withIntake({}, '7', 'S').reviewIntake, undefined, 'no entry without an integer PR');
});

test('V3-BUDGET: size is the declared level, raised to L on risky paths, else by code lines', () => {
  assert.equal(prSize({ body: '- Mức: S — sửa chữ', files: [{ path: 'apps/web/a.ts', additions: 3 }] }), 'S');
  assert.equal(prSize({ body: 'Mức: S', files: [{ path: 'apps/api/migrations/0042_x.sql', additions: 3 }] }), 'L');
  assert.equal(prSize({ body: 'Mức: M', files: [{ path: 'apps/web/src/consent/banner.tsx', additions: 3 }] }), 'L');
  assert.equal(prSize({ body: '', files: [{ path: 'apps/web/a.ts', additions: 90 }, { path: 'docs/x.md', additions: 900 }] }), 'S');
  assert.equal(prSize({ body: '', files: [{ path: 'apps/web/a.ts', additions: 300 }] }), 'M');
  assert.equal(prSize({ body: '', files: [{ path: 'apps/web/a.ts', additions: 500 }] }), 'L');
});

test('V3-BUDGET: the run that brings a busy day past 80 is counted when its PR joins the intake', () => {
  const intake = Object.fromEntries(Array.from({ length: 29 }, (_, i) => [String(i + 1), 'M']));
  const day = freshDay({ codexRuns: 79, failures: 0, reviewIntake: intake });
  // 29 M = 87 + 1; with PR 30 (M) the budget is 91, minus the night run = 90 automatic runs.
  const r = countCodexRun({ key: 'v3-a', date: day.date, auto: true, pr: 30, size: 'M' });
  assert.equal(r.status, 'counted');
  assert.equal(r.cap, 90);
  assert.equal(day.read().reviewIntake['30'], 'M');
  // Without a size (other callers) nothing joins the intake and the old rule holds.
  const plain = freshDay({ codexRuns: 79, failures: 0 });
  assert.equal(countCodexRun({ key: 'v3-b', date: plain.date, auto: true, pr: 31 }).status, 'refused');
});

// Codex P2 on #1378: risk words inside file names (underscore, hyphen, dot) also make a PR L.
test('V3-BUDGET: risk words inside file names count, look-alike words do not', () => {
  const size = path => prSize({ body: 'Mức: M', files: [{ path, additions: 3 }] });
  for (const p of ['apps/api/app/api/v1/routes/money_consent.py', 'apps/api/app/domains/money_consent/service.py', 'apps/api/app/api/v1/routes/guest_sessions.py',
    'apps/api/app/infrastructure/owner_session.py', 'apps/api/scripts/check_database_privacy.py', 'infra/hetzner/compose.auth.yaml', 'scripts/verify-privacy.mjs', 'scripts/collab-session-preflight.mjs'])
    assert.equal(size(p), 'L', p);
  for (const p of ['apps/web/src/author/card.tsx', 'apps/web/src/sessionless.ts', 'docs/authoring.md', 'apps/web/src/consentful/x.ts'])
    assert.equal(size(p), 'M', p);
});
