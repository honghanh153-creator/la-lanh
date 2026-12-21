import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
// L116: the default source is CI now. These tests drive the local flow (pnpm check on this machine) on purpose.
process.env.LA_LANH_CHECK_SOURCE = 'local';
// Incident 18.11.2026: a merge reservation written by one tick test must not steer the next.
test.beforeEach(async () => (await import('./collab-reservation.mjs'))._resetReservation());

process.env.LA_LANH_COLLAB_HOME = mkdtempSync(join(tmpdir(), 'collab-watchdog-'));
const { beat, describeStale, healthLines, readBeats, staleTasks, watch } = await import('./collab-watchdog.mjs');
const { tick } = await import('./collab-turn.mjs');
// L118: the machine reading is real in production; these tests drive the beats and the channel, so it is off here.
process.env.LA_LANH_MACHINE_WATCH = 'off';
// L121: the line watch reads GitHub; these tests inject their own readings.
process.env.LA_LANH_LINE_WATCH = 'off';

const ms = iso => Date.parse(iso);
const vn = (hour, minute = 0) => ({ date: '2026-11-03', hour, minute });
const H = 3600000;

// A body that passes the preflight, so these checks reach the clone (#307 holds bodies that fail it).
const VALID_BODY = ['- Mức: S', ...['G1 Tài liệu: plan §3', 'G2 UI/UX: không đụng giao diện', 'G3 Câu chữ: không có câu mới', 'G4 BE: không đổi', 'G5 FE: không đổi',
  'G6 QC: node --test', 'G7 Bảo mật: không đụng phiên, quyền, dữ liệu cá nhân hay log', 'G8 Data privacy: không thu dữ liệu', 'G9 Release: không áp dụng cho PR vào integration', 'G10 Chi phí / license: không'].map(l => `- ${l}`), 'Người dùng thấy gì: không trực tiếp (vận hành)'].join('\n');

test('a run that started and never finished is reported as waiting on a prompt', () => {
  const beats = { 'la-lanh-autopilot': { doneAt: '2026-10-31T11:00:00Z', startedAt: '2026-10-31T12:48:00Z' }, 'la-lanh-ops-watch': { doneAt: '2026-11-03T01:00:00Z' }, 'la-lanh-retro': { doneAt: '2026-11-02T16:40:00Z' } };
  const stale = staleTasks(beats, ms('2026-11-03T05:00:00Z'), vn(12));
  assert.deepEqual(stale.map(s => s.task), ['la-lanh-autopilot']);
  assert.equal(stale[0].stuckSince, '2026-10-31T12:48:00.000Z');
  assert.match(describeStale(stale[0]), /31\.10 19:48 chưa xong: thường là đang chờ bấm "cho phép"/);
});

test('autopilot is not stale overnight or before 09:00 (owner 14.11; was 11:00), other tasks are watched all day', () => {
  const beats = { 'la-lanh-autopilot': { doneAt: '2026-11-02T16:40:00Z' }, 'la-lanh-ops-watch': { doneAt: '2026-11-02T14:00:00Z' }, 'la-lanh-retro': { doneAt: '2026-11-02T16:40:00Z' } };
  assert.deepEqual(staleTasks(beats, ms('2026-11-02T22:00:00Z'), vn(5)).map(s => s.task), ['la-lanh-ops-watch']);
  assert.deepEqual(staleTasks(beats, ms('2026-11-03T01:30:00Z'), vn(8, 30)).map(s => s.task), ['la-lanh-ops-watch']);
  assert.deepEqual(staleTasks(beats, ms('2026-11-03T02:10:00Z'), vn(9, 10)).map(s => s.task), ['la-lanh-autopilot', 'la-lanh-ops-watch']);
});

test('the retro is stale only after a missed 23:35 run (26 hours)', () => {
  const beats = { 'la-lanh-autopilot': { doneAt: '2026-11-03T03:00:00Z' }, 'la-lanh-ops-watch': { doneAt: '2026-11-03T03:00:00Z' }, 'la-lanh-retro': { doneAt: '2026-11-01T16:40:00Z' } };
  assert.deepEqual(staleTasks(beats, ms('2026-11-02T18:00:00Z'), vn(1)).map(s => s.task), []);
  assert.deepEqual(staleTasks(beats, ms('2026-11-02T19:00:00Z'), vn(2)).map(s => s.task), ['la-lanh-retro']);
});

test('installing the watchdog starts each clock at first sight instead of alerting at once', () => {
  const now = ms('2026-11-03T03:00:00Z');
  const alerts = [];
  assert.deepEqual(watch({ nowMs: now, alert: t => alerts.push(t), notify: () => {} }).stale, []);
  assert.equal(alerts.length, 0);
  assert.ok(readBeats(now)['la-lanh-ops-watch'].baselineAt);
});

test('one alert and one notification per stall; a done beat ends it and the next stall alerts again', () => {
  const t0 = ms('2026-11-03T03:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  beat('la-lanh-ops-watch', 'start', t0 + H);
  const alerts = []; const notes = [];
  // Autopilot keeps finishing every hour, so only the server check can go late here.
  const run = at => { beat('la-lanh-autopilot', 'done', at); return watch({ nowMs: at, alert: t => alerts.push(t), notify: t => notes.push(t) }); };
  assert.deepEqual(run(t0 + H + 20 * 60000).alerted, []);
  // Fix D: a start with no done for over 30 minutes alerts before the 7-hour schedule limit.
  assert.deepEqual(run(t0 + 6 * H).alerted, ['la-lanh-ops-watch']);
  assert.deepEqual(run(t0 + 8 * H).alerted, []);
  assert.equal(alerts.length, 1); assert.equal(notes.length, 1);
  assert.match(alerts[0], /Kiểm tra server.*chưa xong: thường là đang chờ bấm "cho phép"[\s\S]*Scheduled/);
  beat('la-lanh-ops-watch', 'done', t0 + 9 * H);
  assert.deepEqual(run(t0 + 9 * H + 600000).stale, []);
  assert.deepEqual(run(t0 + 17 * H).alerted, ['la-lanh-ops-watch']);
  assert.match(alerts[1], /Không có lần chạy nào bắt đầu/);
});

test('a failed channel is retried on the next tick until it is delivered, then not again', () => {
  const t0 = ms('2026-11-05T03:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  let ghUp = false; let issues = 0; let notes = 0;
  const run = at => { beat('la-lanh-autopilot', 'done', at); return watch({ nowMs: at, alert: () => { if (!ghUp) throw new Error('gh down'); issues++; }, notify: () => { notes++; } }); };
  assert.doesNotThrow(() => run(t0 + 8 * H));
  assert.equal(issues, 0); assert.equal(notes, 1);
  run(t0 + 8 * H + 600000);
  assert.equal(issues, 0); assert.equal(notes, 1);
  ghUp = true;
  assert.deepEqual(run(t0 + 8 * H + 1200000).alerted, ['la-lanh-ops-watch']);
  assert.equal(issues, 1); assert.equal(notes, 1);
  assert.deepEqual(run(t0 + 8 * H + 1800000).alerted, []);
  assert.equal(issues, 1);
});

test('an autopilot stall alerted yesterday does not alert again after the overnight pause', () => {
  const t0 = ms('2026-11-06T03:00:00Z'); // 10:00 VN
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  let count = 0;
  const run = at => { beat('la-lanh-ops-watch', 'done', at); beat('la-lanh-retro', 'done', at); return watch({ nowMs: at, alert: () => {}, notify: () => { count++; } }); };
  assert.deepEqual(run(t0 + 3 * H).alerted, ['la-lanh-autopilot']); // 13:00 VN
  assert.deepEqual(run(t0 + 20 * H).stale, []); // 06:00 VN next day: not watched
  assert.deepEqual(run(t0 + 25 * H + 600000).alerted, []); // 11:10 VN: same stall, no new alert
  assert.equal(count, 1);
  beat('la-lanh-autopilot', 'done', t0 + 26 * H);
  assert.deepEqual(run(t0 + 29 * H).alerted, ['la-lanh-autopilot']); // a new stall alerts again
});

test('a start beat written before the first tick still gets the full grace period', () => {
  const at = ms('2026-11-08T03:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-retro']) beat(task, 'done', at);
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'la-lanh-ops-watch.json'));
  beat('la-lanh-ops-watch', 'start', at);
  const alerts = [];
  assert.deepEqual(watch({ nowMs: at + 60000, alert: t => alerts.push(t), notify: () => {} }).stale, []);
  assert.equal(alerts.length, 0);
  assert.deepEqual(watch({ nowMs: at + 8 * H, alert: t => alerts.push(t), notify: () => {} }).alerted.includes('la-lanh-ops-watch'), true);
});

test('a failing notifier or alert never stops the watchdog, and beats reject unknown names', () => {
  assert.doesNotThrow(() => watch({ nowMs: ms('2026-11-05T05:00:00Z'), alert: () => { throw new Error('gh down'); }, notify: () => { throw new Error('no osascript'); } }));
  assert.throws(() => beat('rm -rf', 'done'), /unknown task/);
  assert.throws(() => beat('la-lanh-retro', 'later'), /phase/);
});

test('health lines mark late tasks for the morning plan', () => {
  const beats = { 'la-lanh-autopilot': { doneAt: '2026-11-02T16:40:00Z' }, 'la-lanh-ops-watch': { doneAt: '2026-10-26T15:30:00Z' }, 'la-lanh-retro': {} };
  const lines = healthLines(beats, ms('2026-11-03T01:50:00Z'), vn(8, 50));
  assert.equal(lines[0], '- ✅ Autopilot (mỗi giờ): xong lần cuối 02.11 23:40');
  assert.equal(lines[1], '- ⚠️ Kiểm tra server (6 giờ/lần): xong lần cuối 26.10 22:30');
  assert.match(lines[2], /⚠️ Báo cáo cuối ngày.*chưa báo xong lần nào/);
});

test('the tick runs the watchdog even when the plan is closed, and a watchdog error does not break it', () => {
  let ran = 0;
  const gh = { json: () => [{ number: 1, title: 'Kế hoạch chạy tự động hằng ngày' }], raw: () => '', comment: () => '', openPrs: () => [] };
  const night = { date: '2026-11-03', hour: 4, minute: 20 };
  assert.equal(tick({ gh, now: night, watchdog: () => { ran++; } }).status, 'closed');
  assert.equal(tick({ gh, now: night, watchdog: () => { ran++; throw new Error('boom'); } }).status, 'closed');
  assert.equal(ran, 2);
});

test('S8 part 2: the shared ops-alert closes only when every stalled task has a new done beat', () => {
  const t0 = ms('2026-11-20T03:00:00Z'); // 10:00 VN
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  const resolved = [];
  let ghUp = true;
  const run = at => watch({ nowMs: at, alert: () => {}, notify: () => {}, resolve: t => { if (!ghUp) throw new Error('gh down'); resolved.push(t); } });
  run(t0); // drains any queued alert left by earlier tests
  resolved.length = 0;
  // Autopilot (13:00 VN) and the server check (18:00 VN) both stall and alert.
  assert.deepEqual(run(t0 + 3 * H).alerted, ['la-lanh-autopilot']);
  assert.deepEqual(run(t0 + 8 * H).alerted, ['la-lanh-ops-watch']);
  // Autopilot recovers while the server check still stalls: the issue stays open.
  beat('la-lanh-autopilot', 'done', t0 + 8 * H + 60000);
  assert.deepEqual(run(t0 + 8 * H + 120000).resolved, []);
  assert.equal(resolved.length, 0, 'one task still stalls, so nothing is closed');
  // The server check recovers too, but GitHub is down: retried on the next tick.
  beat('la-lanh-ops-watch', 'done', t0 + 9 * H);
  ghUp = false;
  assert.deepEqual(run(t0 + 9 * H + 60000).resolved, []);
  ghUp = true;
  const r = run(t0 + 9 * H + 600000);
  // #373: autopilot's earlier, deferred recovery is kept and named in the closing comment too.
  assert.deepEqual(r.resolved, ['la-lanh-ops-watch', 'la-lanh-autopilot']);
  assert.equal(resolved.length, 1);
  assert.match(resolved[0], /Kiểm tra server.*Autopilot.*đã chạy xong lại lúc 20\.11 \d\d:\d\d, không còn tác vụ hẹn giờ nào bị treo/);
  // Closed once; a quiet tick afterwards does not close again.
  beat('la-lanh-autopilot', 'done', t0 + 9 * H + 900000);
  assert.deepEqual(run(t0 + 9 * H + 1200000).resolved, []);
  assert.equal(resolved.length, 1);
});

test('#373: a recovery deferred by a queued alert still closes the shared ops-alert on a later tick', async () => {
  const { queueAlert } = await import('./collab-heal.mjs');
  const t0 = ms('2026-11-21T03:00:00Z'); // 10:00 VN
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  const resolved = [];
  const run = at => { beat('la-lanh-autopilot', 'done', at); beat('la-lanh-retro', 'done', at); return watch({ nowMs: at, alert: () => {}, notify: () => {}, resolve: t => resolved.push(t) }); };
  run(t0); // drains any queued alert left by earlier tests
  resolved.length = 0;
  assert.deepEqual(run(t0 + 8 * H).alerted, ['la-lanh-ops-watch']);
  // The server check recovers in the same tick that delivers a queued step alert: closing waits.
  beat('la-lanh-ops-watch', 'done', t0 + 9 * H);
  queueAlert('Bước kiểm tra bị treo (dữ liệu giả cho test).', t0 + 9 * H);
  const deferred = run(t0 + 9 * H + 60000);
  assert.equal(deferred.queued.sent, 1);
  assert.deepEqual(deferred.resolved, []);
  // The next healthy tick closes the issue instead of forgetting the recovery.
  assert.deepEqual(run(t0 + 9 * H + 600000).resolved, ['la-lanh-ops-watch']);
  assert.equal(resolved.length, 1);
  assert.deepEqual(run(t0 + 9 * H + 1200000).resolved, [], 'closed once');
});

test('fix D: a start with no done for over 30 minutes is stuck, recorded and alerted, never killed', async () => {
  const { isRunning, isStuck, stuckMinutes } = await import('./collab-watchdog.mjs');
  const t0 = ms('2026-11-10T03:00:00Z'); // 10:00 VN, before autopilot's 11:00 watch window
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0);
  beat('la-lanh-autopilot', 'start', t0 + 60000);
  const alerts = [];
  const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {} });
  assert.deepEqual(run(t0 + 20 * 60000).stuck, [], '20 minutes is a normal run');
  assert.equal(isRunning(readBeats(t0)['la-lanh-autopilot']), true);
  const result = run(t0 + (stuckMinutes + 2) * 60000);
  assert.deepEqual(result.stuck, ['la-lanh-autopilot']);
  assert.deepEqual(result.alerted, ['la-lanh-autopilot'], 'stuck alerts even before the 120-minute limit and the 11:00 window');
  assert.match(alerts[0], /chưa xong: thường là đang chờ bấm "cho phép"/);
  const b = readBeats(t0)['la-lanh-autopilot'];
  assert.ok(b.stuckAt, 'a stuck beat is recorded');
  assert.equal(isRunning(b), false, 'the next run is not blocked by the stuck one');
  assert.equal(isStuck(b, t0 + 3 * H), false, 'recorded once');
  assert.deepEqual(run(t0 + 40 * 60000).alerted, [], 'one alert per episode, as today');
  beat('la-lanh-autopilot', 'start', t0 + 50 * 60000);
  assert.equal(isRunning(readBeats(t0)['la-lanh-autopilot']), true, 'a new start counts as running again');
  assert.throws(() => beat('la-lanh-retro', 'later'), /start, done or stuck/);
  const src = (await import('node:fs')).readFileSync(new URL('./collab-watchdog.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /process\.kill|\bkill\b|chmod|launchctl/, 'the watchdog never kills processes or edits permissions');
});

// Self-heal fixes (05.11.2026): stale preflight record, auto-sync before the check, process-tree kill.
const heal = await import('./collab-heal.mjs');
const preflightMod = await import('./collab-preflight.mjs');
const { spawnSync: spawnPlain } = await import('node:child_process');
const await_fs = await import('node:fs');
const { readFileSync: readText } = await_fs;
const SHA = 'a'.repeat(40);

test('self-heal 1: editing the PR body (same head) clears a body preflight failure', () => {
  const pr = { number: 501, headRefOid: SHA, body: 'old body' };
  const fail = preflightMod.runPreflight(pr);
  assert.equal(fail.status, 'FAIL');
  preflightMod.recordPreflight(501, SHA, fail);
  assert.ok(preflightMod.preflightFailure(preflightMod.readPreflight(), pr), 'same head and body: still failing');
  assert.equal(preflightMod.preflightFailure(preflightMod.readPreflight(), { ...pr, body: 'fixed body' }), null, 'edited body is re-checked');
  preflightMod.recordPreflight(502, SHA, { status: 'FAIL', reasons: ['ruff lỗi: x'] });
  assert.ok(preflightMod.preflightFailure(preflightMod.readPreflight(), { number: 502, headRefOid: SHA, body: 'any' }), 'lint record stays keyed by head');
});

const fakeGit = ({ behind, conflict }) => {
  const calls = [];
  const git = args => {
    calls.push(args.filter(a => !a.startsWith('user.') && a !== '-c').join(' '));
    if (args[0] === 'merge-base' && behind) throw new Error('not ancestor');
    if (args.includes('merge') && !args.includes('--abort') && conflict) throw new Error('CONFLICT');
    return args[0] === 'rev-parse' ? 'b'.repeat(40) : '';
  };
  return { git, calls };
};

test('self-heal 2: a branch behind integration that merges cleanly is merged, pushed and rechecked', () => {
  const posted = [];
  const gh = { comment: (...a) => posted.push(a) };
  const { git, calls } = fakeGit({ behind: true });
  const result = heal.syncWithIntegration({ number: 9, headRefName: 'agent/claude/x' }, { git, gh });
  assert.equal(result.status, 'synced');
  assert.ok(calls.includes('push origin HEAD:refs/heads/agent/claude/x'));
  assert.ok(!calls.some(c => /--force|-f\b/.test(c)), 'never a force push');
  assert.match(posted[0][2], /<!-- la-lanh-agent handoff -->$/);
  const up = fakeGit({ behind: false });
  assert.equal(heal.syncWithIntegration({ number: 9, headRefName: 'agent/claude/x' }, { git: up.git, gh }), null, 'up to date: nothing');
  assert.equal(heal.syncWithIntegration({ number: 9, headRefName: 'feat/x' }, { git: fakeGit({ behind: true }).git, gh }), null, 'only agent branches');
  const bad = fakeGit({ behind: true, conflict: true });
  assert.deepEqual(heal.syncWithIntegration({ number: 9, headRefName: 'agent/codex/y' }, { git: bad.git, gh }), { status: 'conflict', turn: 'claude-fix', reason: 'xung đột với collab/integration' });
  assert.ok(bad.calls.includes('merge --abort') && !bad.calls.some(c => c.startsWith('push')), 'conflict: abort, push nothing');
  assert.equal(posted.length, 1);
});

test('self-heal 3: a timed step kills a grandchild and a step past the stuck limit writes a beat and alerts', () => {
  const marker = `${50 + (process.pid % 7)}.${Date.now() % 100000}`;
  const alerts = [];
  // The child spawns a sleeping grandchild in the background, then sleeps itself.
  const started = Date.now();
  const result = heal.runGroup('/bin/sh', ['-c', `(sleep ${marker} &) ; sleep ${marker}`], { timeoutMs: 1500, graceMs: 500, stdio: 'ignore', stuckMs: 300, alert: t => alerts.push(t) });
  assert.equal(result.status, 124);
  assert.ok(Date.now() - started < 10000);
  assert.equal(spawnPlain('pgrep', ['-f', `^sleep ${marker}`], { encoding: 'utf8' }).stdout.trim(), '', 'no grandchild survives');
  const b = JSON.parse(readText(heal.stepBeatPath(), 'utf8'));
  assert.ok(b.stuckAt && b.doneAt, 'stuck beat written and closed');
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /quá 30 phút/);
  const quick = heal.runGroup('/bin/sh', ['-c', 'exit 0'], { timeoutMs: 5000, stdio: 'ignore', alert: t => alerts.push(t) });
  assert.equal(quick.status, 0);
  assert.equal(alerts.length, 1, 'a quick step does not alert');
  assert.throws(() => heal.groupExec('/bin/sh', ['-c', 'sleep 5'], { timeout: 1000 }), /hết giờ/);
});

test('self-heal 2 r2 (P1): auto-sync is bounded by the deadline with a fake clock that advances', () => {
  let clock = 0;
  const steps = [];
  // Each git step uses its whole budget.
  const git = (args, ms) => { steps.push({ args: args.join(' '), ms, left: 200000 - clock }); clock += ms; if (args[0] === 'merge-base') throw new Error('behind'); return args[0] === 'rev-parse' ? 'b'.repeat(40) : ''; };
  const posted = [];
  const result = heal.syncWithIntegration({ number: 9, headRefName: 'agent/claude/x' }, { git, gh: { comment: (...a) => posted.push(a) }, left: () => 200000 - clock });
  assert.equal(result.status, 'refused');
  assert.ok(steps.filter(s => !s.args.includes('--abort')).every(s => s.ms <= s.left && s.ms > 0), 'no step runs past the deadline');
  assert.ok(!steps.some(s => s.args.startsWith('push')) || steps.find(s => s.args.startsWith('push')).ms <= steps.find(s => s.args.startsWith('push')).left);
  assert.deepEqual(posted, [], 'no comment once the deadline is spent');
  const none = [];
  assert.equal(heal.syncWithIntegration({ number: 9, headRefName: 'agent/claude/x' }, { git: a => { none.push(a); return ''; }, gh: {}, left: () => 0 }).status, 'refused');
  assert.deepEqual(none, [], 'nothing starts after the deadline');
});

test('self-heal 1 r2 (P2): a legacy body record is re-evaluated; the clone path keeps the body hash', async () => {
  const pr = { number: 503, headRefOid: SHA, body: 'x' };
  preflightMod.recordPreflight(503, SHA, { status: 'FAIL', reasons: ['PR body thiếu mức rủi ro S/M/L'] });
  assert.equal(preflightMod.preflightFailure(preflightMod.readPreflight(), pr), null, 'legacy body record without hash is stale');
  const { runCheckInClone } = await import('./collab-check.mjs');
  const fakePr = { number: 504, author: { login: 'honghanh153-creator' }, isCrossRepository: false, headRefName: 'feat/x', headRefOid: SHA, body: 'b', comments: [] };
  const result = runCheckInClone(504, { gh: { pr: () => fakePr, comment: () => {} }, run: (c, a) => a[0] === 'rev-parse' ? SHA : '', group: () => ({ status: 0 }), busy: () => null, terms: () => [],
    preflight: p => preflightMod.runPreflight(p), spawn: () => { throw new Error('no pnpm'); } });
  assert.equal(result.status, 'preflight');
  assert.equal(result.bodyHash, heal.bodyHash('b'), 'body hash carried through the clone check');
});

test('self-heal 3 r3 (P1): a stuck step queues its alert; delivery obeys an advancing deadline', () => {
  for (const { path } of heal.pendingAlerts()) rmSync(path);
  // Default alert: nothing sent inline, the alert is queued and the stuck beat is still written.
  const r = heal.runGroup('/bin/sh', ['-c', 'sleep 1; exit 3'], { timeoutMs: 5000, stuckMs: 200, stdio: 'ignore' });
  assert.equal(r.status, 3);
  assert.ok(JSON.parse(readText(heal.stepBeatPath(), 'utf8')).stuckAt, 'stuck beat written at once');
  heal.queueAlert('second');
  assert.equal(heal.pendingAlerts().length, 2);
  // Fake clock: each gh call takes its full 60 s; the deadline allows only one.
  let clock = 0;
  const sent = [];
  const out = heal.deliverPendingAlerts({ alert: t => { sent.push(t); clock += 60000; }, left: () => 100000 - clock });
  assert.deepEqual(out, { sent: 1, left: 1 });
  assert.match(sent[0], /quá 30 phút/);
  // The watchdog's next run delivers the rest.
  const later = [];
  const w = watch({ nowMs: Date.now(), alert: t => later.push(t), notify: () => {} });
  assert.equal(w.queued.sent, 1);
  assert.ok(later.includes('second'));
  assert.deepEqual(heal.pendingAlerts(), []);
});

// L113 (#1264, 18.12.2026): a pnpm check that ran past 30 minutes but exited 0 opened an ops-alert that
// said "the whole process tree was stopped". Slow and successful is a record, not an alert.
test('L113 (#1264): a step that ran past the stuck limit and exited 0 is recorded but never alerted', () => {
  const alerts = [];
  const slowOk = heal.runGroup('/bin/sh', ['-c', 'sleep 1'], { timeoutMs: 5000, stuckMs: 200, stdio: 'ignore', alert: t => alerts.push(t) });
  assert.equal(slowOk.status, 0);
  const b = JSON.parse(readText(heal.stepBeatPath(), 'utf8'));
  assert.ok(b.stuckAt && b.doneAt && b.status === 0, 'the slow step is still recorded and closed');
  assert.deepEqual(alerts, [], 'exit 0 after the stuck limit opens no alert');
  const failed = heal.runGroup('/bin/sh', ['-c', 'sleep 1; exit 3'], { timeoutMs: 5000, stuckMs: 200, stdio: 'ignore', alert: t => alerts.push(t) });
  assert.equal(failed.status, 3);
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /quá 30 phút/);
  assert.match(alerts[0], /mã 3/);
  assert.doesNotMatch(alerts[0], /đã được dừng/, 'a step that was not stopped is not reported as stopped');
  const stopped = heal.runGroup('/bin/sh', ['-c', 'sleep 30'], { timeoutMs: 1000, graceMs: 300, stuckMs: 200, stdio: 'ignore', alert: t => alerts.push(t) });
  assert.equal(stopped.status, 124);
  assert.match(alerts[1], /đã được dừng khi hết giờ/);
});

test('#281: alerts queued in the same millisecond are delivered in queue order', () => {
  for (const { path } of heal.pendingAlerts()) rmSync(path);
  for (let i = 0; i < 20; i++) heal.queueAlert(`a${i}`, 1000);
  assert.deepEqual(heal.pendingAlerts().map(e => e.item.text), Array.from({ length: 20 }, (_, i) => `a${i}`));
  heal.deliverPendingAlerts({ alert: () => {} });
});

test('#241: an alert queued while a delivery runs survives it', () => {
  for (const { path } of heal.pendingAlerts()) rmSync(path);
  heal.queueAlert('A');
  const sent = [];
  const out = heal.deliverPendingAlerts({ alert: t => { sent.push(t); heal.queueAlert('B'); } });
  assert.deepEqual(out, { sent: 1, left: 0 });
  assert.deepEqual(sent, ['A']);
  assert.deepEqual(heal.pendingAlerts().map(e => e.item.text), ['B'], 'B queued during delivery is kept');
  heal.deliverPendingAlerts({ alert: () => {} });
  assert.deepEqual(heal.pendingAlerts(), []);
});

// Deadline on every call (05.11.2026): gh, post-clone git and review git follow the time left.
const trustMod = await import('./collab-trust.mjs');
const codexMod = await import('./codex-review.mjs');

test('deadline: gh calls are bounded by the time left and stop once it is spent', () => {
  let clock = 0;
  const timeouts = [];
  const gh = trustMod.makeGh((cmd, args, opts) => { timeouts.push(opts.timeout); clock += 50000; return '{}'; }, { left: () => 100000 - clock });
  gh.raw(['a']); gh.raw(['b']);
  assert.deepEqual(timeouts, [60000, 50000]);
  assert.throws(() => gh.raw(['c']), trustMod.DeadlineError);
  assert.equal(timeouts.length, 2, 'nothing starts after the deadline');
  const later = gh.withDeadline(() => 30000);
  later.raw(['d']);
  assert.equal(timeouts.at(-1), 30000);
});

test('deadline: git after the author clone follows the same deadline', async () => {
  const { runCheckInClone, cleanupReserveMs } = await import('./collab-check.mjs');
  let clock = 0;
  const seen = [];
  const deadline = 26 * 60000;
  // Each git call takes 2 minutes of the fake clock.
  const run = (cmd, args, opts) => { seen.push({ args: args.join(' '), timeout: opts.timeout, left: deadline - cleanupReserveMs - clock }); clock += 2 * 60000; return args[0] === "rev-parse" ? SHA : ''; };
  const fakePr = { number: 505, author: { login: 'honghanh153-creator' }, isCrossRepository: false, headRefName: 'feat/x', headRefOid: SHA, body: VALID_BODY, comments: [], files: [] };
  runCheckInClone(505, { gh: { pr: () => fakePr, comment: () => {} }, run, auto: true, clock: () => ({ date: 'd', hour: 23, minute: 33 }), nowMs: () => clock, group: () => ({ status: 0 }), busy: () => null, terms: () => [], preflight: () => ({ status: 'PASS' }), spawn: () => ({ status: 0 }) });
  const after = seen.slice(seen.findIndex(s => s.args === 'rev-parse HEAD') + 1);
  assert.ok(after.length >= 1, 'git ran after the clone');
  assert.ok(after.every(s => s.timeout <= s.left), `post-clone git past the deadline: ${JSON.stringify(after)}`);
});

test('#243: a check that uses its whole pnpm budget still posts its receipt', async () => {
  const { runCheckInClone } = await import('./collab-check.mjs');
  for (const auto of [false, true]) {
    let clock = 0;
    const deadline = auto ? 26 * 60000 - 15000 : 90 * 60000;
    const comments = [];
    const run = (cmd, args) => { clock += 1000; return args[0] === 'rev-parse' ? SHA : ''; };
    const gh = trustMod.makeGh((cmd, args, opts) => { if (args.includes('comment')) comments.push({ timeout: opts.timeout, left: deadline - clock }); return JSON.stringify(fakePr); });
    const fakePr = { number: 507, author: { login: 'honghanh153-creator' }, isCrossRepository: false, headRefName: 'feat/x', headRefOid: SHA, body: VALID_BODY, comments: [], files: [] };
    // pnpm runs until its own timeout (args[2] of the group runner).
    const spawn = (exe, args) => { clock += Number(args[2]); return { status: 0 }; };
    const result = runCheckInClone(507, { gh, run, auto, clock: () => ({ date: 'd', hour: 23, minute: 29 }), nowMs: () => clock, group: () => ({ status: 0 }), busy: () => null, terms: () => [], preflight: () => ({ status: 'PASS' }), spawn });
    assert.equal(result.status, 'PASS', `auto=${auto}: ${JSON.stringify(result)}`);
    assert.equal(comments.length, 1, 'receipt posted');
    assert.equal(comments[0].timeout, 60000, 'gh comment had its full 60 s');
  }
});

test('deadline: the review clone git calls follow the time left', () => {
  let clock = 0;
  const seen = [];
  const run = (cmd, args, opts) => { seen.push({ timeout: opts.timeout, left: 400000 - clock }); clock += 200000; return args[0] === 'rev-parse' ? SHA : ''; };
  assert.throws(() => codexMod.prepareClone(506, SHA, run, () => 400000 - clock), trustMod.DeadlineError);
  assert.ok(seen.every(s => s.timeout <= s.left), JSON.stringify(seen));
  assert.deepEqual(seen.map(s => s.timeout).slice(0, 2), [300000, 200000]);
});

test('#229: a start seen first by the watchdog (no done beat) still alerts after 30 minutes', () => {
  const t0 = ms('2026-11-10T03:00:00Z'); // 10:00 VN, before autopilot's 11:00 window
  const beats = {
    'la-lanh-autopilot': { startedAt: new Date(t0).toISOString(), baselineAt: new Date(t0 + 10 * 60000).toISOString() },
    'la-lanh-ops-watch': { doneAt: new Date(t0).toISOString() },
    'la-lanh-retro': { doneAt: new Date(t0).toISOString() },
  };
  const stale = staleTasks(beats, t0 + 40 * 60000, { date: '2026-11-10', hour: 10, minute: 40 });
  assert.deepEqual(stale.map(s => s.task), ['la-lanh-autopilot']);
  assert.equal(stale[0].stuckSince, new Date(t0).toISOString());
});

// L117 (R17, 20.12.2026): from 10.12 to 19.12 sessions wrote 200+ lines to the coordinator head and the head
// wrote almost none; nobody was told. The channel is silent when no line SENT by a head is newer than 24 hours.
test('L117: no line sent by the coordinator head for over 24 hours opens an alert; lines addressed to it do not count; a new line ends it', async () => {
  const { coordinatorLogPath, coordinatorState, lastHeadLineMs } = await import('./collab-watchdog.mjs');
  const fs = await import('node:fs');
  for (const file of ['alerts.json']) { try { rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', file)); } catch {} }
  const t0 = ms('2026-12-12T00:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 30 * H);
  const write = lines => { mkdirSync(join(process.env.LA_LANH_COLLAB_HOME, 'state'), { recursive: true }); writeFileSync(coordinatorLogPath(), lines.join('\n') + '\n'); };
  // Both line shapes of the real log; the autopilot writes many lines TO the head, none by it.
  const headAt = '2026-12-10T15:27:12+07:00 | codex-root -> coordinator-claude: ACK';
  const toHead = i => `2026-12-1${1 + (i % 2)}T0${i % 9}:00:00+0700 la-lanh-autopilot -> codex-root: xong lượt ${i}`;
  write([headAt, ...Array.from({ length: 30 }, (_, i) => toHead(i))]);
  assert.equal(lastHeadLineMs(fs.readFileSync(coordinatorLogPath(), 'utf8')), ms('2026-12-10T08:27:12Z'), 'only the head as sender counts');
  const alerts = [], resolved = [];
  const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t) });
  assert.deepEqual(run(ms('2026-12-11T08:00:00Z')).stale.filter(t => t === 'dieu-phoi'), [], 'under 24 hours is fine');
  const late = run(ms('2026-12-12T09:00:00Z'));
  assert.deepEqual(late.alerted, ['dieu-phoi']);
  assert.match(alerts[0], /Kênh điều phối: đầu điều phối không có dòng mới quá 24 giờ/);
  assert.match(alerts[0], /10\.12 15:27/);
  assert.deepEqual(run(ms('2026-12-12T10:00:00Z')).alerted, [], 'one alert per silence');
  // The head writes again (other shape: no pipe, +0700 without a colon): the episode ends and is resolved.
  write([headAt, '2026-12-12T17:05:00+0700 coordinator-claude -> codex-root: nhận lại điều phối', ...Array.from({ length: 5 }, (_, i) => toHead(i))]);
  const back = run(ms('2026-12-12T11:00:00Z'));
  assert.deepEqual(back.stale.filter(t => t === 'dieu-phoi'), []);
  assert.equal(resolved.length, 1, 'the alert issue is resolved once the head has written');
  assert.match(resolved[0], /kênh điều phối đã có dòng mới/);
  // No channel on this machine (fresh clone, CI): nothing to watch, never an alert.
  rmSync(coordinatorLogPath());
  assert.equal(coordinatorState(ms('2027-01-01T00:00:00Z')), null);
});

// L118 (R17, 20.12.2026): the machine ran out of memory at 03:39. Jetsam reports of the week showed fseventsd at
// 8.8 -> 25.7 GB, 198 worktrees and one git at 26-30 GB, and nobody looked. The watchdog reads the machine each tick.
test('L118: too many worktrees, low free memory, a huge git or fseventsd each open one alert; the public text has no path; a quiet machine alerts nothing', async () => {
  const { machineProblems, machineLimits } = await import('./collab-watchdog.mjs');
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'alerts.json'), { force: true });
  const t0 = ms('2026-12-12T00:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 30 * H);
  const saved = process.env.LA_LANH_MACHINE_WATCH;
  delete process.env.LA_LANH_MACHINE_WATCH;
  try {
    const calm = { worktrees: () => 12, free: () => 40, processes: () => [{ pid: 5, rssMB: 300, args: '/usr/bin/git -C /Users/x/repo status' }, { pid: 6, rssMB: 900, args: '/usr/libexec/fseventsd' }] };
    assert.deepEqual(machineProblems({ ...calm, nowMs: t0 }), [], 'a quiet machine alerts nothing');
    const bad = {
      worktrees: () => 198,
      free: () => 3,
      processes: () => [{ pid: 28456, rssMB: 29600, args: '/usr/bin/git -C /Users/phamhanh/secret-folder/repo log -p --format= abc' }, { pid: 90, rssMB: 26300, args: '/System/Library/Frameworks/CoreServices.framework/Versions/A/Frameworks/FSEvents.framework/Support/fseventsd' }],
    };
    const found = machineProblems({ ...bad, nowMs: t0 });
    assert.deepEqual(found.map(p => p.task).sort(), ['may-bo-nho', 'may-fseventsd', 'may-git', 'may-worktree']);
    assert.ok(found.every(p => !/\/Users\/|secret-folder|phamhanh/.test(p.message)), 'the alert goes to a public issue: no path, no argument');
    assert.match(found.find(p => p.task === 'may-git').message, /lệnh con: log\b/);
    // An unreadable reading (no permission, tool missing) is not an alert.
    assert.deepEqual(machineProblems({ worktrees: () => null, free: () => null, processes: () => null, nowMs: t0 }), []);
    // Through the watch: one alert per problem, none again while it lasts, resolved when it ends.
    const alerts = [], resolved = [];
    let machine = () => machineProblems({ ...bad, nowMs: t0 });
    const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine });
    assert.deepEqual(run(t0 + 31 * H).alerted.sort(), ['may-bo-nho', 'may-fseventsd', 'may-git', 'may-worktree']);
    assert.equal(alerts.length, 4);
    assert.deepEqual(run(t0 + 31.1 * H).alerted, [], 'one alert per problem');
    machine = () => [];
    run(t0 + 32 * H);
    assert.equal(resolved.length, 1, 'the shared alert issue closes when the machine is back under every limit');
    assert.match(resolved[0], /máy không còn vượt ngưỡng/);
    assert.ok(machineLimits.worktrees < 198 && machineLimits.processMB.git < 26000 && machineLimits.processMB.fseventsd < 25700, 'the limits catch the numbers of 20.12');
  } finally { if (saved === undefined) delete process.env.LA_LANH_MACHINE_WATCH; else process.env.LA_LANH_MACHINE_WATCH = saved; }
});

// L118 review fixes (Codex, 20.12.2026, PR #1308). The alert goes to a public issue, so a git command line
// prints a name from a known list or "unknown": never a directory, an option value or any other word.
test('L118: the git name in the public alert is on a known list; option values, paths with spaces and odd words print "unknown"', async () => {
  const { gitSubcommand, knownGitCommands } = await import('./collab-watchdog.mjs');
  assert.equal(gitSubcommand('/usr/bin/git log -p'), 'log');
  assert.equal(gitSubcommand('/usr/bin/git -C /Users/x/repo status'), 'status');
  assert.equal(gitSubcommand('/usr/bin/git --git-dir client-amber log'), 'log', 'the value of --git-dir is skipped, the command is the next word');
  assert.equal(gitSubcommand('/usr/bin/git --git-dir=client-amber log'), 'log');
  assert.equal(gitSubcommand('/usr/bin/git --git-dir client-amber'), 'unknown', 'a value is never taken for the command');
  assert.equal(gitSubcommand('/usr/bin/git client-amber log'), 'unknown', 'a word not on the list is never printed');
  assert.equal(gitSubcommand('/usr/bin/git -C /Users/x/Client Amber/repo log'), 'unknown', 'a -C path with a space leaves a tail that is not a command');
  assert.equal(gitSubcommand('/usr/bin/git -c user.name=Client Amber log'), 'unknown', 'a -c value with a space leaves a tail that is not a command');
  assert.equal(gitSubcommand('/usr/bin/git -c core.pager=less'), 'unknown');
  assert.equal(gitSubcommand('git'), 'unknown');
  for (const name of knownGitCommands) assert.match(name, /^[a-z][a-z-]*$/);
  const { machineProblems } = await import('./collab-watchdog.mjs');
  const saved = process.env.LA_LANH_MACHINE_WATCH;
  delete process.env.LA_LANH_MACHINE_WATCH;
  try {
    const found = machineProblems({ worktrees: () => 1, free: () => 50, processes: () => [{ pid: 7, rssMB: 9000, args: '/usr/bin/git --git-dir client-amber log' }] });
    assert.match(found[0].message, /lệnh con: log\./);
    assert.ok(!/client-amber/.test(found[0].message));
    const odd = machineProblems({ worktrees: () => 1, free: () => 50, processes: () => [{ pid: 7, rssMB: 9000, args: '/usr/bin/git -C /a/Client Amber/repo log' }] });
    assert.match(odd[0].message, /lệnh con: unknown\./);
    assert.ok(!/Client|Amber/.test(odd[0].message));
  } finally { if (saved === undefined) delete process.env.LA_LANH_MACHINE_WATCH; else process.env.LA_LANH_MACHINE_WATCH = saved; }
});

// A reading that fails (no permission, tool missing, file gone) is "unknown", not "back under the limit".
test('L118: a failed reading after an alert opened keeps the alert open and the issue unresolved; a good reading under the limit then closes it', async () => {
  const { machineCheck, coordinatorLogPath } = await import('./collab-watchdog.mjs');
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'alerts.json'), { force: true });
  const t0 = ms('2026-12-14T00:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 30 * H);
  const saved = process.env.LA_LANH_MACHINE_WATCH;
  delete process.env.LA_LANH_MACHINE_WATCH;
  try {
    const bad = { worktrees: () => 198, free: () => 3, processes: () => [{ pid: 9, rssMB: 29600, args: '/usr/bin/git log' }, { pid: 90, rssMB: 26300, args: '/usr/libexec/fseventsd' }] };
    const failing = { worktrees: () => null, free: () => null, processes: () => null };
    const good = { worktrees: () => 10, free: () => 50, processes: () => [] };
    const alerts = [], resolved = [];
    let probe = bad;
    const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine: ({ nowMs }) => machineCheck({ ...probe, nowMs }) });
    assert.equal(run(t0 + 31 * H).alerted.length, 4);
    probe = failing;
    assert.deepEqual(run(t0 + 31.2 * H).alerted, [], 'no new alert for an unreadable machine');
    run(t0 + 31.4 * H);
    assert.equal(resolved.length, 0, 'unreadable is not recovered: the issue stays open');
    probe = bad;
    assert.deepEqual(run(t0 + 31.6 * H).alerted, [], 'the same problem seen again is still the same episode: no second alert');
    probe = good;
    run(t0 + 32 * H);
    assert.equal(resolved.length, 1, 'a good reading under every limit closes it');
    // The channel: an unreadable log after a silence alert is not a new head line.
    const fs = await import('node:fs');
    mkdirSync(join(process.env.LA_LANH_COLLAB_HOME, 'state'), { recursive: true });
    fs.writeFileSync(coordinatorLogPath(), '2026-12-10T15:27:12+07:00 | codex-root -> coordinator-claude: ACK\n');
    const runChannel = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine: () => [] });
    for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 100 * H);
    assert.deepEqual(runChannel(t0 + 101 * H).alerted, ['dieu-phoi']);
    rmSync(coordinatorLogPath());
    runChannel(t0 + 101.5 * H);
    assert.equal(resolved.length, 1, 'a log that cannot be read does not close the silence alert');
    fs.writeFileSync(coordinatorLogPath(), '2026-12-10T15:27:12+07:00 | codex-root -> coordinator-claude: ACK\n2026-12-18T10:00:00+07:00 | coordinator-claude -> codex-root: tiếp quản\n');
    runChannel(t0 + 102 * H);
    assert.equal(resolved.length, 2, 'a new line from the head closes it');
    rmSync(coordinatorLogPath());
  } finally { if (saved === undefined) delete process.env.LA_LANH_MACHINE_WATCH; else process.env.LA_LANH_MACHINE_WATCH = saved; }
});

// The episode key must not hold a date: at 00:00 Vietnam time the same unbroken problem would alert again.
test('L118: an alert that is still over the limit stays one episode across midnight (23:55 to 00:05 Vietnam time, real clock passed to the probe)', async () => {
  const { machineCheck } = await import('./collab-watchdog.mjs');
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'alerts.json'), { force: true });
  const before = ms('2026-12-19T16:55:00Z'); // 23:55 on 19.12 in Vietnam
  const after = ms('2026-12-19T17:05:00Z'); // 00:05 on 20.12
  assert.notEqual(new Date(before + 7 * H).getUTCDate(), new Date(after + 7 * H).getUTCDate(), 'the two times are on different Vietnam days');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', before);
  const saved = process.env.LA_LANH_MACHINE_WATCH;
  delete process.env.LA_LANH_MACHINE_WATCH;
  try {
    const bad = { worktrees: () => 100, free: () => 3, processes: () => [{ pid: 9, rssMB: 29600, args: '/usr/bin/git log' }, { pid: 90, rssMB: 26300, args: '/usr/libexec/fseventsd' }] };
    const alerts = [], resolved = [];
    // The probe gets the same nowMs the watch gets, so it is not frozen on one day.
    const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine: ({ nowMs }) => machineCheck({ ...bad, nowMs }) });
    assert.deepEqual(run(before).alerted.sort(), ['may-bo-nho', 'may-fseventsd', 'may-git', 'may-worktree']);
    assert.deepEqual(run(after).alerted, [], 'midnight does not start a second alert for a condition that never cleared');
    assert.equal(alerts.length, 4);
    assert.equal(resolved.length, 0);
  } finally { if (saved === undefined) delete process.env.LA_LANH_MACHINE_WATCH; else process.env.LA_LANH_MACHINE_WATCH = saved; }
});

// L121 (R17, 20.12.2026): a line that stopped between PRs, and a PR left waiting for a fix, are reported to the ops-alert
// issue and to the coordination channel; a failed reading keeps the alert open; a good reading with no problem closes it.
test('L121: a stopped line and a stalled fix open one alert each and one channel line each; a failed reading holds them; recovery closes the issue', async () => {
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'alerts.json'), { force: true });
  const t0 = ms('2026-12-15T00:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 30 * H);
  const stopped = { task: 'line-L3', label: 'Line L3 (x) đứng', episode: 'pr:1298', message: 'Line L3 (x) đứng: PR #1298 đã gộp.', fix: 'Cách xử lý: phiên điều phối mở lại line.' };
  const stalled = { task: 'sua-1308', label: 'PR #1308 chờ sửa', episode: 'label:1', message: 'PR #1308 (line L9 quy-trinh) có nhãn đã 2 giờ.', fix: 'Cách xử lý: sửa PR.' };
  let reading = { problems: [stopped, stalled], unknown: [] };
  const alerts = [], resolved = [], channel = [], banners = [];
  const run = at => watch({ nowMs: at, alert: t => alerts.push(t), notify: t => banners.push(t), resolve: t => resolved.push(t), machine: () => [], lines: () => reading, postChannel: t => channel.push(t) });
  assert.deepEqual(run(t0 + 31 * H).alerted.sort(), ['line-L3', 'sua-1308']);
  assert.equal(alerts.length, 2);
  assert.equal(channel.length, 2, 'one channel line for each');
  assert.equal(banners.length, 0, 'the Mac banner is for stuck scheduled runs');
  assert.match(alerts[0], /Cách xử lý: (phiên điều phối mở lại line|sửa PR)/);
  assert.deepEqual(run(t0 + 31.1 * H).alerted, [], 'one alert per episode');
  // A failed read of GitHub is "unknown": the issue stays open and nothing is re-sent.
  reading = { problems: [], unknown: ['line-', 'sua-'] };
  assert.deepEqual(run(t0 + 31.2 * H).alerted, []);
  assert.equal(resolved.length, 0, 'unreadable is not recovered');
  reading = { problems: [stopped, stalled], unknown: [] };
  assert.deepEqual(run(t0 + 31.3 * H).alerted, [], 'the same problem again is the same episode');
  // The line opens a PR, the stalled PR gets its commit: both gone, a good reading closes the issue.
  reading = { problems: [], unknown: [] };
  run(t0 + 32 * H);
  assert.equal(resolved.length, 1);
  assert.equal(channel.length, 2);
  // The provider itself failing is also "unknown", never recovery.
  reading = { problems: [stopped], unknown: [] };
  run(t0 + 33 * H);
  const bad = () => { throw new Error('gh down'); };
  watch({ nowMs: t0 + 33.5 * H, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine: () => [], lines: bad, postChannel: () => {} });
  assert.equal(resolved.length, 1, 'a provider that threw does not close the issue');
});

// Codex r1 on #1328: a comparison or a lines file that cannot be read used to look like "no stalled line", and the
// watchdog closed an alert that was still true. This runs the real line watch (not a fixed reading) through the watchdog.
test('L121: an open line alert survives a failed branch comparison and an unreadable lines file; a good reading closes it', async () => {
  const { lineWatchCheck } = await import('./collab-line-watch.mjs');
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  rmSync(join(process.env.LA_LANH_COLLAB_HOME, 'beats', 'alerts.json'), { force: true });
  const t0 = ms('2026-12-15T00:00:00Z');
  for (const task of ['la-lanh-autopilot', 'la-lanh-ops-watch', 'la-lanh-retro']) beat(task, 'done', t0 + 30 * H);
  const at = t0 + 31 * H;
  const lines = [{ id: 'L3', thread: 'x', branches: ['^l3-'], issues: [] }];
  const remote = ahead => ({ merged: () => [{ number: 1298, headRefName: 'agent/claude/l3-a', title: '', body: '', mergedAt: new Date(at - 90 * 60000).toISOString() }], open: () => [], branches: () => ['agent/claude/l3-b'], fixPrs: () => [], verdictPrs: () => [], ahead: () => ahead });
  const alerts = [], resolved = [];
  const run = (nowMs, options) => { const previous = process.env.LA_LANH_LINE_WATCH; delete process.env.LA_LANH_LINE_WATCH; try { return watch({ nowMs, alert: t => alerts.push(t), notify: () => {}, resolve: t => resolved.push(t), machine: () => [], lines: () => lineWatchCheck({ nowMs, ...options }), postChannel: () => {} }); } finally { if (previous !== undefined) process.env.LA_LANH_LINE_WATCH = previous; } };
  assert.deepEqual(run(at, { lines, read: remote(2) }).alerted, ['line-L3']);
  // The comparison fails: the line is still stalled as far as anyone knows, so the alert stays open.
  run(at + 600000, { lines, read: remote(null) });
  assert.equal(resolved.length, 0, 'a failed comparison does not close the alert');
  // The lines file cannot be read.
  const file = join(mkdtempSync(join(tmpdir(), 'line-watch-')), 'lines.json');
  writeFileSync(file, '{ not json');
  process.env.LA_LANH_LINES_FILE = file;
  try { run(at + 1200000, { read: remote(2) }); } finally { delete process.env.LA_LANH_LINES_FILE; }
  assert.equal(resolved.length, 0, 'an unreadable lines file does not close the alert');
  // A clean reading: the branch is merged (nothing ahead). Now the issue closes.
  run(at + 1800000, { lines, read: remote(0) });
  assert.equal(resolved.length, 1);
});
