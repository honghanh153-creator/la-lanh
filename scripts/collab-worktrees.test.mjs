// L118 (#1300): the worktree cleanup must never list, let alone remove, a worktree that holds unique work
// or is in use. Every protection below is a way to lose a session's work if it breaks.
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPlan, maxPerRun, parseWorktrees, plan, regenerable } from './collab-worktrees.mjs';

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
  for (const name of ['node_modules/', 'apps/web/node_modules/', 'apps/api/.venv/', 'apps/api/.pytest_cache/', 'apps/api/app/domains/x/__pycache__/', 'vendor/swisseph/build/', 'apps/web/dist/', 'apps/web/test-results/', 'apps/web/tsconfig.app.tsbuildinfo', '.claude/settings.local.json']) assert.ok(regenerable.test(name), name);
  for (const name of ['qa/personas/runs/x/transcript.jsonl', '.env', 'notes.local.md', 'docs/reviews/x/shot.png']) assert.ok(!regenerable.test(name), name);
});

test('L118: apply goes oldest first', () => {
  const list = [wt('new'), wt('old')];
  const times = { new: OLD + 1000, old: OLD - 1000 };
  const { ctx, rows } = plan({ io: io(list, { lastTouchMs: path => times[path.split('/').pop()] }), self: '/nowhere' });
  const removed = [];
  applyPlan(rows, { io: io(list), ctx, repo: '/repo', run: path => removed.push(path.split('/').pop()), max: 1 });
  assert.deepEqual(removed, ['old']);
});
