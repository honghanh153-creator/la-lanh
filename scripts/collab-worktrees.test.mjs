// L118 (#1300): the worktree cleanup must never list, let alone remove, a worktree that holds unique work
// or is in use. Every protection below is a way to lose a session's work if it breaks.
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPlan, cwdScan, maxPerRun, numberArg, parseWorktrees, plan, regenerable } from './collab-worktrees.mjs';

const ROOT = '/repo/.claude/worktrees';
const NOW = Date.parse('2026-12-20T00:00:00Z');
const OLD = NOW - 48 * 3600000;
const wt = (name, extra = {}) => ({ path: `${ROOT}/${name}`, head: `sha-${name}`, branch: `agent/${name}`, detached: false, prunable: false, locked: false, ...extra });
// A fake machine: everything is safe unless a test says otherwise.
const io = (worktrees, over = {}) => ({
  list: () => worktrees,
  merged: () => true,
  dirty: () => false,
  lastTouchMs: () => OLD,
  cwdPaths: () => [],
  openPrBranches: () => [],
  sizeKb: () => 1024,
  unexpectedIgnored: () => [],
  claimed: () => false,
  lock: () => () => {},
  nowMs: () => NOW,
  ...over,
});
const verdict = (worktrees, over, opts = {}) => Object.fromEntries(plan({ io: io(worktrees, over), self: '/repo/.claude/worktrees/me', ...opts }).rows.map(r => [r.name, r.reason ?? 'OK']));

test('L118: a merged, clean, idle worktree is a candidate', () => {
  assert.deepEqual(verdict([wt('a')]), { a: 'OK' });
});

test('L118: unmerged work is never a candidate, even when clean', () => {
  assert.match(verdict([wt('a')], { merged: () => false }).a, /chưa nằm trong collab\/integration/);
});

test('L118: a changed or untracked file keeps the worktree', () => {
  assert.match(verdict([wt('a')], { dirty: () => true }).a, /tệp sửa/);
});

test('L118: the current session, --keep names, open-PR branches, running processes and fresh activity are all protected', () => {
  const list = [wt('me'), wt('kept'), wt('pr'), wt('busy'), wt('fresh'), wt('plain')];
  const v = verdict(list, { openPrBranches: () => ['agent/pr'], cwdPaths: () => [`${ROOT}/busy/apps/web`], lastTouchMs: path => (path.endsWith('/fresh') ? NOW - 3600000 : OLD) }, { keep: ['kept'] });
  assert.match(v.me, /phiên hiện tại/);
  assert.match(v.kept, /--keep/);
  assert.match(v.pr, /PR mở/);
  assert.match(v.busy, /tiến trình/);
  assert.match(v.fresh, /24 giờ/);
  assert.equal(v.plain, 'OK');
});

test('L118: the main checkout and worktrees outside the Claude folder are not in the plan at all', () => {
  const rows = plan({ io: io([{ ...wt('x'), path: '/repo' }, { ...wt('y'), path: '/elsewhere/y' }, wt('z')]), self: '/nowhere' }).rows;
  assert.deepEqual(rows.map(r => r.name), ['z']);
});

test('L118: prunable and locked worktrees are skipped, not removed', () => {
  const v = verdict([wt('p', { prunable: true }), wt('l', { locked: true })]);
  assert.match(v.p, /prunable/);
  assert.match(v.l, /khóa/);
});

test('L118: apply removes at most 10 per run, one at a time, never with --force, and looks again before each removal', () => {
  const list = Array.from({ length: 14 }, (_, i) => wt(`w${String(i).padStart(2, '0')}`));
  const { ctx, rows } = plan({ io: io(list), self: '/nowhere' });
  const calls = [];
  let cwdReads = 0;
  // A session starts working in w03 after the list was made.
  const live = io(list, { cwdPaths: () => { cwdReads += 1; return cwdReads > 3 ? [`${ROOT}/w03`] : []; } });
  const result = applyPlan(rows, { io: live, ctx, repo: '/repo', run: (path, repo) => calls.push([path, repo]) });
  assert.equal(result.removed.length, maxPerRun);
  assert.ok(!result.removed.includes('w03'), 'a worktree that became busy is not removed');
  assert.deepEqual(result.refused.map(r => r.name), ['w03']);
  assert.ok(calls.every(([path]) => path.startsWith(ROOT)));
  assert.equal(maxPerRun, 10);
  const asked = applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: () => {}, max: 3 });
  assert.equal(asked.removed.length, 3, '--max can only lower the limit');
  assert.equal(applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: () => {}, max: 500 }).removed.length, 10, '--max cannot raise it above 10');
});

test('L118: when git refuses a removal the worktree stays and the run goes on', () => {
  const list = [wt('a'), wt('b')];
  const { ctx, rows } = plan({ io: io(list), self: '/nowhere' });
  const result = applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: path => { if (path.endsWith('/a')) throw new Error('contains modified or untracked files, use --force to delete it'); } });
  assert.deepEqual(result.removed, ['b']);
  assert.match(result.refused[0].reason, /git từ chối/);
});

test('L118: parseWorktrees reads the porcelain format, detached heads included', () => {
  const parsed = parseWorktrees(`worktree /repo\nHEAD aaa\nbranch refs/heads/main\n\nworktree ${ROOT}/d\nHEAD bbb\ndetached\n\nworktree ${ROOT}/p\nHEAD ccc\nbranch refs/heads/x/y\nlocked`);
  assert.deepEqual(parsed.map(p => [p.branch, p.detached, p.locked]), [['main', false, false], [null, true, false], ['x/y', false, true]]);
});

test('L118: the removal command never carries --force or -f, and branches are never deleted', async () => {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('./collab-worktrees.mjs', import.meta.url), 'utf8').split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n');
  assert.match(code, /\['worktree', 'remove', path\]/);
  assert.doesNotMatch(code, /'--force'|'-f'|branch['"], ?['"]-[dD]/);
});

test('L118: an ignored file that is not regenerable output keeps the worktree; caches and installs do not', () => {
  assert.match(verdict([wt('a')], { unexpectedIgnored: () => ['qa/personas/runs/x/transcript.jsonl'] }).a, /không phải đầu ra tạo lại được/);
  for (const name of ['node_modules/', 'apps/web/node_modules/', 'apps/api/.venv/', 'apps/api/.pytest_cache/', 'apps/api/app/domains/x/__pycache__/', 'vendor/swisseph/build/', 'apps/web/dist/', 'apps/web/test-results/', 'apps/web/tsconfig.app.tsbuildinfo']) assert.ok(regenerable.test(name), name);
  // Codex r1 on #1325: files under .claude can be the only copy of a local setting or note.
  for (const name of ['qa/personas/runs/x/transcript.jsonl', '.env', 'notes.local.md', 'docs/reviews/x/shot.png', '.claude/notes.local.md', '.claude/settings.local.json']) assert.ok(!regenerable.test(name), name);
});

test('L118: apply goes oldest first', () => {
  const list = [wt('new'), wt('old')];
  const times = { new: OLD + 1000, old: OLD - 1000 };
  const { ctx, rows } = plan({ io: io(list, { lastTouchMs: path => times[path.split('/').pop()] }), self: '/nowhere' });
  const removed = [];
  applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: path => removed.push(path.split('/').pop()), max: 1 });
  assert.deepEqual(removed, ['old']);
});

// Codex r1 on #1325 (P1 x4). A saved plan is a list of names, never evidence: each removal reads the
// worktree, the processes, the open PRs, the claim and the lock again.
const applied = (list, over, liveOver = {}, rowsOver = {}) => {
  const { ctx, rows } = plan({ io: io(list, over), self: '/nowhere' });
  const calls = [];
  const live = io(list, { ...over, ...liveOver });
  const result = applyPlan(rows.map(r => ({ ...r, ...rowsOver })), { io: live, ctx, repo: '/repo', run: path => calls.push(path.split('/').pop()) });
  return { ...result, calls };
};

test('L118 stale plan: a worktree whose HEAD moved to unmerged work after the plan was saved is not removed', () => {
  const list = [wt('a'), wt('b')];
  // The plan saw a merged HEAD. Later 'a' got a detached commit that is not in integration.
  const moved = [wt('a', { head: 'unmerged-detached', branch: null, detached: true }), wt('b')];
  const r = applied(list, { merged: head => head !== 'unmerged-detached' }, { list: () => moved });
  assert.deepEqual(r.calls, ['b']);
  assert.deepEqual(r.refused, [{ name: 'a', reason: 'HEAD chưa nằm trong collab/integration' }]);
});

test('L118 stale plan: a branch that got an open PR after the plan was saved is not removed; a failed PR read stops that removal', () => {
  const list = [wt('a')];
  assert.deepEqual(applied(list, {}, { openPrBranches: () => ['agent/a'] }).refused.map(r => r.reason), ['nhánh đang có PR mở']);
  const failed = applied(list, {}, { openPrBranches: () => { throw new Error('gh: timeout'); } });
  assert.deepEqual(failed.calls, []);
  assert.match(failed.refused[0].reason, /không đọc lại được trạng thái/);
});

test('L118 stale plan: a worktree that is gone, or that started to be used, is not removed', () => {
  const list = [wt('a'), wt('b')];
  const r = applied(list, {}, { list: () => [wt('b')], cwdPaths: () => [`${ROOT}/b/apps`] });
  assert.deepEqual(r.calls, []);
  assert.deepEqual(r.refused.map(x => [x.name, x.reason]), [['a', 'không còn là worktree'], ['b', 'có tiến trình đang chạy trong thư mục']]);
});

test('L118 lsof: a scan that failed is never "no process": planning stops, and so does each removal', () => {
  for (const bad of [{ error: new Error('ETIMEDOUT'), status: null }, { status: 1, stdout: 'n/x\n' }, { status: null, signal: 'SIGTERM', stdout: 'n/x\n' }, { status: 0, stdout: '' }, null]) {
    assert.throws(() => cwdScan(bad), /lsof|tiến trình/);
  }
  assert.deepEqual(cwdScan({ status: 0, stdout: 'p1\nn/a\np2\nn/b/c\n' }), ['/a', '/b/c']);
  const broken = () => { throw new Error('lsof'); };
  assert.throws(() => plan({ io: io([wt('a')], { cwdPaths: broken }), self: '/nowhere' }), /lsof/);
  const r = applied([wt('a')], {}, { cwdPaths: broken });
  assert.deepEqual(r.calls, []);
  assert.match(r.refused[0].reason, /không đọc lại được trạng thái/);
});

test('L118 claims and lock: a worktree with a live claim is no candidate; a claim or lock that appears later stops the removal; the lock is always released', () => {
  assert.match(verdict([wt('a')], { claimed: () => true }).a, /claim workspace/);
  const held = [];
  const lockWith = busy => path => { if (busy.includes(path.split('/').pop())) return null; held.push(`+${path.split('/').pop()}`); return () => held.push(`-${path.split('/').pop()}`); };
  // Claimed only after the plan; 'b' is locked by another dispatcher; 'c' is removed but git refuses it.
  const list = [wt('a'), wt('b'), wt('c'), wt('d')];
  const { ctx, rows } = plan({ io: io(list), self: '/nowhere' });
  const calls = [];
  const result = applyPlan(rows, { io: io(list, { claimed: path => path.endsWith('/a'), lock: lockWith(['b']) }), ctx, repo: '/repo', run: path => { calls.push(path.split('/').pop()); if (path.endsWith('/c')) throw new Error('git says no'); } });
  assert.deepEqual(calls, ['c', 'd']);
  assert.deepEqual(result.removed, ['d']);
  assert.deepEqual(result.refused.map(r => [r.name, r.reason.slice(0, 22)]), [['a', 'có claim workspace đan'], ['b', 'workspace đang bị khóa'], ['c', 'git từ chối: git says ']]);
  assert.deepEqual(held, ['+a', '-a', '+c', '-c', '+d', '-d'], 'the lock is taken before the second reading and always released');
});

// Codex r3 on #1325: the tests above mock the Git readers, so they could not see this. These run the real ones.
test('L118 real reader: an ignored .env is found even when git is set not to show untracked files', async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { realIo } = await import('./collab-worktrees.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'wt-ignored-'));
  const run = (...args) => assert.equal(spawnSync('/usr/bin/git', args, { cwd: dir }).status, 0, args.join(' '));
  run('init', '-q');
  run('config', 'status.showUntrackedFiles', 'no');
  writeFileSync(join(dir, '.gitignore'), '.env\nnode_modules/\n');
  writeFileSync(join(dir, '.env'), 'x=1\n');
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'a.js'), '');
  run('add', '.gitignore');
  run('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'x');
  assert.deepEqual(realIo(dir).unexpectedIgnored(dir), ['.env']);
});

test('L118 numbers: a typo in --max or --min-age-hours stops the run; applyPlan removes nothing on a bad limit', () => {
  assert.equal(numberArg(undefined, 24, '--min-age-hours'), 24);
  assert.equal(numberArg('0', 24, '--min-age-hours'), 0);
  assert.equal(numberArg('1.5', 24, '--min-age-hours'), 1.5);
  for (const bad of ['abc', '', '-1', 'NaN', 'Infinity', '1e3', '5 ']) assert.throws(() => numberArg(bad, 24, '--max'), /--max/, bad);
  const list = Array.from({ length: 14 }, (_, i) => wt(`w${String(i).padStart(2, '0')}`));
  const { ctx, rows } = plan({ io: io(list), self: '/nowhere' });
  for (const max of [NaN, Infinity - Infinity, -1, 'x']) {
    assert.equal(applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: () => { throw new Error('must not run'); }, max }).removed.length, 0, String(max));
  }
  assert.throws(() => plan({ io: io(list), self: '/nowhere', minAgeHours: NaN }), /minAgeHours/);
  // A bad value inside a ready-made ctx (the --from-plan path) cannot switch the freshness check off either.
  assert.match(Object.values(verdict([wt('a')], {}, { minAgeHours: 24 }))[0], /OK/);
  const badCtx = { ...ctx, minAgeHours: NaN };
  assert.equal(applyPlan(rows, { io: io(list), ctx: badCtx, repo: '/repo', run: () => { throw new Error('must not run'); } }).removed.length, 0);
});
