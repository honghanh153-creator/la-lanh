// Safe cleanup of Claude worktrees (L118, issue #1300). Default is a dry run: it only lists.
// A worktree is a candidate only when ALL of these hold:
//   1. its HEAD is already in origin/collab/integration (merged, nothing unique to lose);
//   2. `git status` is clean (no changed or untracked-and-not-ignored file);
//   3. every ignored entry is a regenerable cache or build output (node_modules, .venv, caches, dist, test-results...);
//      an ignored file of any other kind (a captured transcript, a local note) could be the only copy;
//   4. nobody uses it: not the current session, not a --keep name, not the head branch of an open PR,
//      no process has its working directory there, no live workspace claim, and its HEAD did not move
//      (commit, checkout, creation) for 24 hours.
//      Only HEAD counts, not the index: `git status` itself would otherwise make every worktree look fresh.
// `--apply` removes candidates one at a time with `git worktree remove` (never --force), at most 10 per
// run. Right before each removal it takes the workspace lock of collab-dispatch.mjs and reads the worktree's
// HEAD, branch, the process list and the open PRs again (a saved plan is only a list of names, never evidence);
// a reading that fails stops that removal. It never deletes a branch.
// L118 (Codex r1 on #1325): a failed `lsof` is never "no process"; only generated output (not `.claude/`) is
// exempt from the ignored-file check.
// Usage: node scripts/collab-worktrees.mjs [--keep NAME]... [--min-age-hours 24] [--out FILE] [--apply [--max 10] [--batches N]]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireLock } from './collab-lock.mjs';
import { liveClaim, lockFor } from './collab-dispatch.mjs';
import { stateDir } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const worktreeRoot = '.claude/worktrees';
export const maxPerRun = 10;
const git = (args, cwd) => String(execFileSync('/usr/bin/git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120000 }));

export function parseWorktrees(porcelain) {
  return String(porcelain).trim().split(/\n\n+/).filter(Boolean).map(block => {
    const out = {};
    for (const line of block.split('\n')) { const i = line.indexOf(' '); out[i < 0 ? line : line.slice(0, i)] = i < 0 ? true : line.slice(i + 1); }
    return { path: out.worktree, head: out.HEAD, branch: out.branch ? String(out.branch).replace(/^refs\/heads\//, '') : null, detached: Boolean(out.detached), prunable: Boolean(out.prunable), locked: Boolean(out.locked) };
  });
}

// Real readers, one per question, so the decision below can be tested with plain functions.
export function realIo(repo) {
  const gitdirOf = path => { try { return resolve(path, readFileSync(join(path, '.git'), 'utf8').replace(/^gitdir:\s*/, '').trim()); } catch { return null; } };
  return {
    list: () => parseWorktrees(git(['worktree', 'list', '--porcelain'], repo)),
    merged: head => spawnSync('/usr/bin/git', ['merge-base', '--is-ancestor', head, 'origin/collab/integration'], { cwd: repo }).status === 0,
    // Ignored entries that are not on the list of regenerable output (see regenerable below).
    // --untracked-files=normal is forced: with status.showUntrackedFiles=no git would leave ignored entries out
    // of this list too, and an ignored .env would pass as "nothing unusual" (Codex r3 on #1325).
    unexpectedIgnored: path => git(['--no-optional-locks', 'status', '--ignored', '--porcelain', '--untracked-files=normal'], path).split('\n').filter(l => l.startsWith('!! ')).map(l => l.slice(3)).filter(name => !regenerable.test(name)),
    dirty: path => git(['--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal'], path).trim().length > 0,
    lastTouchMs: path => {
      const dir = gitdirOf(path);
      const times = dir ? ['HEAD', 'logs/HEAD'].map(f => { try { return statSync(join(dir, f)).mtimeMs; } catch { return 0; } }) : [Date.now()];
      return Math.max(...times);
    },
    cwdPaths: () => cwdScan(spawnSync('/usr/sbin/lsof', ['-w', '-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60000 })),
    // A workspace claim of another agent (collab-agent-gate.mjs); an unreadable claim counts as held.
    claimed: path => { try { return liveClaim(realpathSync(path)); } catch { return true; } },
    // The same lock the dispatcher holds while a worker runs in a workspace; null when it is held.
    lock: path => { mkdirSync(join(stateDir, 'dispatch'), { recursive: true }); return acquireLock(lockFor(realpathSync(path)), { staleMs: Infinity }); },
    openPrBranches: () => {
      const r = spawnSync('gh', ['pr', 'list', '--state', 'open', '--limit', '200', '--json', 'headRefName', '--jq', '.[].headRefName'], { encoding: 'utf8', timeout: 60000 });
      if (r.status !== 0) throw new Error('không đọc được danh sách PR đang mở');
      return String(r.stdout).split('\n').filter(Boolean);
    },
    sizeKb: path => { const r = spawnSync('/usr/bin/du', ['-sk', path], { encoding: 'utf8', timeout: 180000 }); return Number(String(r.stdout).split(/\s+/)[0]) || 0; },
    nowMs: () => Date.now(),
  };
}

// The result of the `lsof` scan, or a throw: a timeout, a spawn error, a signal, a non-zero exit or an empty
// answer (this very process always has a working directory) is an unread scan, never "no process".
export function cwdScan(r) {
  if (!r || r.error || r.signal || r.status !== 0) throw new Error('không quét được tiến trình đang chạy (lsof)');
  const paths = String(r.stdout ?? '').split('\n').filter(l => l.startsWith('n')).map(l => l.slice(1));
  if (!paths.length) throw new Error('lsof không trả về tiến trình nào');
  return paths;
}

const nameOf = path => basename(path);
// Output a build, test run or package install can make again. Not `.claude/`: local settings and notes there
// can be the only copy (Codex r1 on #1325).
export const regenerable = /(^|\/)(node_modules|\.venv|\.ruff_cache|\.mypy_cache|\.pytest_cache|__pycache__|dist|build|test-results|playwright-report)(\/|$)|\.tsbuildinfo$/;

// Why this worktree is NOT a candidate; null when it is one. Cheap checks first, `git status` last.
export function skipReason(wt, ctx, io) {
  if (!wt.path.includes(`/${worktreeRoot}/`)) return 'không nằm trong thư mục worktree của Claude';
  if (wt.prunable) return 'prunable (dùng git worktree prune, không phải xóa)';
  if (wt.locked) return 'đang bị khóa';
  if (ctx.keep.has(nameOf(wt.path)) || ctx.keep.has(wt.path)) return 'nằm trong danh sách giữ (--keep)';
  if (ctx.self && (resolve(ctx.self) === resolve(wt.path) || resolve(ctx.self).startsWith(`${resolve(wt.path)}/`))) return 'phiên hiện tại';
  if (wt.branch && ctx.openBranches.has(wt.branch)) return 'nhánh đang có PR mở';
  if (ctx.cwds.some(p => p === wt.path || p.startsWith(`${wt.path}/`))) return 'có tiến trình đang chạy trong thư mục';
  if (io.claimed(wt.path)) return 'có claim workspace đang giữ';
  if (!Number.isFinite(ctx.minAgeHours) || ctx.minAgeHours < 0) return 'số giờ tối thiểu không hợp lệ';
  if (io.nowMs() - io.lastTouchMs(wt.path) < ctx.minAgeHours * 3600000) return `có hoạt động trong ${ctx.minAgeHours} giờ qua`;
  if (!io.merged(wt.head)) return 'HEAD chưa nằm trong collab/integration';
  if (io.dirty(wt.path)) return 'có tệp sửa hoặc chưa theo dõi';
  const unusual = io.unexpectedIgnored(wt.path);
  if (unusual.length) return `có tệp bị ignore không phải đầu ra tạo lại được (${unusual.length})`;
  return null;
}

// A number from the command line: only a plain non-negative decimal. NaN would make every "is it too fresh /
// is the limit reached" comparison false, so a typo would switch the protection off (Codex r3 on #1325).
export function numberArg(raw, fallback, name) {
  if (raw === undefined) return fallback;
  if (!/^\d+(\.\d+)?$/.test(String(raw))) throw new Error(`${name} phải là số không âm, nhận được "${String(raw).slice(0, 20)}"`);
  return Number(raw);
}

export function plan({ io, keep = [], self = process.cwd(), minAgeHours = 24 } = {}) {
  if (!Number.isFinite(minAgeHours) || minAgeHours < 0) throw new Error('minAgeHours phải là số hữu hạn không âm');
  const ctx = { keep: new Set(keep), self, minAgeHours, openBranches: new Set(io.openPrBranches()), cwds: io.cwdPaths() };
  const rows = [];
  for (const wt of io.list()) {
    if (!wt.path.includes(`/${worktreeRoot}/`)) continue;
    const touched = io.lastTouchMs(wt.path);
    const reason = skipReason(wt, ctx, { ...io, lastTouchMs: () => touched });
    rows.push({ name: nameOf(wt.path), path: wt.path, branch: wt.branch ?? '(detached)', head: wt.head, lastTouch: new Date(touched).toISOString().slice(0, 16), candidate: reason === null, reason });
  }
  return { ctx, rows };
}

export function applyPlan(rows, { io, run = (path, repo) => git(['worktree', 'remove', path], repo), repo, ctx, max = maxPerRun } = {}) {
  const removed = [], refused = [];
  // The limit is checked here, not only on the command line: anything that is not a finite number removes nothing.
  const limit = Number.isFinite(max) && max >= 0 ? Math.min(Math.floor(max), maxPerRun) : 0;
  for (const row of rows.filter(r => r.candidate).sort((a, b) => a.lastTouch.localeCompare(b.lastTouch))) {
    if (removed.length >= limit) break;
    // The saved row is only a name. Under the workspace lock, read everything again (Codex r1 on #1325):
    // the worktree's current HEAD and branch, the process list and the open PRs. A reading that fails
    // stops this removal; the plan is never evidence.
    const release = io.lock(row.path);
    if (!release) { refused.push({ name: row.name, reason: 'workspace đang bị khóa bởi phiên khác' }); continue; }
    try {
      let live, cwds, openBranches;
      try {
        live = io.list().find(w => w.path === row.path);
        cwds = io.cwdPaths();
        openBranches = new Set(io.openPrBranches());
      } catch (error) { refused.push({ name: row.name, reason: `không đọc lại được trạng thái: ${String(error.message).split('\n')[0].slice(0, 100)}` }); continue; }
      if (!live) { refused.push({ name: row.name, reason: 'không còn là worktree' }); continue; }
      const again = skipReason(live, { ...ctx, cwds, openBranches }, io);
      if (again) { refused.push({ name: row.name, reason: again }); continue; }
      try { run(row.path, repo); removed.push(row.name); } catch (error) { refused.push({ name: row.name, reason: `git từ chối: ${String(error.message).split('\n')[0].slice(0, 120)}` }); }
    } finally { release(); }
  }
  return { removed, refused };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const values = flag => args.flatMap((a, i) => (a === flag ? [args[i + 1]] : []));
  const repo = resolve(git(['rev-parse', '--git-common-dir'], process.cwd()).trim(), '..');
  const io = realIo(repo);
  let minAgeHours, maxArg;
  try { minAgeHours = numberArg(values('--min-age-hours')[0], 24, '--min-age-hours'); maxArg = numberArg(values('--max')[0], maxPerRun, '--max'); } catch (error) { process.stdout.write(`${error.message}\n`); process.exit(2); }
  // --from-plan FILE reuses the rows of an earlier run (written by --out); every candidate is still checked
  // again right before it is removed.
  const earlier = values('--from-plan')[0];
  // A reading that fails (lsof, open PRs, git) stops the whole run: nothing is listed or removed on a guess.
  let ctx, rows;
  try {
    ({ ctx, rows } = earlier
      ? { ctx: { keep: new Set(values('--keep')), self: process.cwd(), minAgeHours, openBranches: new Set(io.openPrBranches()), cwds: io.cwdPaths() }, rows: JSON.parse(readFileSync(earlier, 'utf8')).rows.filter(r => existsSync(r.path)) }
      : plan({ io, keep: values('--keep'), minAgeHours }));
  } catch (error) { process.stdout.write(`Không đọc được trạng thái máy, dừng: ${String(error.message).split('\n')[0].slice(0, 120)}\n`); process.exit(6); }
  const candidates = rows.filter(r => r.candidate);
  // Sizes only for candidates, one at a time (du over node_modules is the heavy part).
  for (const r of candidates) if (r.sizeMb == null) r.sizeMb = Math.round(io.sizeKb(r.path) / 1024);
  const skipped = {};
  for (const r of rows.filter(x => !x.candidate)) skipped[r.reason] = (skipped[r.reason] ?? 0) + 1;
  const total = candidates.reduce((sum, r) => sum + r.sizeMb, 0);
  const lines = [`Tổng worktree trong thư mục Claude: ${rows.length}; đủ điều kiện dọn: ${candidates.length} (${(total / 1024).toFixed(1)} GB).`, 'Không đủ điều kiện:', ...Object.entries(skipped).sort((a, b) => b[1] - a[1]).map(([why, n]) => `  ${n} × ${why}`), '', 'Đủ điều kiện (tên | nhánh | lần động cuối | MB):', ...candidates.map(r => `${r.name} | ${r.branch} | ${r.lastTouch} | ${r.sizeMb}`)];
  process.stdout.write(`${lines.join('\n')}\n`);
  const out = values('--out')[0];
  if (out) writeFileSync(out, JSON.stringify({ rows, totalMb: total }, null, 1));
  if (args.includes('--apply')) {
    // Batches of at most 10, oldest first. Before each batch the machine must have no heavy job; if the
    // plan no longer holds for a worktree (state changed), stop at once. A removal git refuses is noted
    // and skipped, never forced.
    const max = Math.min(maxArg, maxPerRun);
    // Exit 0 = free, 1 = busy. Anything else (script missing, crash) is an error, never "busy": it stops the run.
    const free = () => {
      const r = spawnSync(process.execPath, [fileURLToPath(new URL('./collab-check.mjs', import.meta.url)), '--busy'], { encoding: 'utf8' });
      if (r.status === 0) return true;
      if (r.status === 1) return false;
      process.stdout.write(`Không hỏi được collab-check --busy (mã ${r.status}): dừng.\n`); process.exit(5);
    };
    const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    const sizes = new Map(candidates.map(r => [r.name, r.sizeMb]));
    let pending = candidates.sort((a, b) => a.lastTouch.localeCompare(b.lastTouch)), freed = 0, removedAll = 0;
    const batchLimit = Number(values('--batches')[0] ?? 1);
    for (let batch = 1; batch <= batchLimit && pending.length; batch += 1) {
      for (let waited = 0; !free(); waited += 1) { if (waited >= 30) { process.stdout.write('Máy bận quá 30 phút: dừng.\n'); process.exit(3); } sleep(60000); }
      const result = applyPlan(pending, { io, repo, ctx, max });
      const mb = result.removed.reduce((sum, name) => sum + (sizes.get(name) ?? 0), 0);
      freed += mb; removedAll += result.removed.length;
      const changed = result.refused.filter(r => !/^git từ chối/.test(r.reason));
      process.stdout.write(`Đợt ${batch}: xóa ${result.removed.length} (${(mb / 1024).toFixed(1)} GB); bỏ qua ${result.refused.length}${result.refused.length ? `: ${result.refused.map(r => `${r.name} (${r.reason})`).join('; ')}` : ''}\n`);
      pending = pending.filter(r => !result.removed.includes(r.name) && !result.refused.some(x => x.name === r.name));
      if (changed.length) { process.stdout.write('Có worktree đổi trạng thái giữa chừng: dừng.\n'); process.exit(4); }
    }
    process.stdout.write(`Tổng: xóa ${removedAll}, thu ${(freed / 1024).toFixed(1)} GB, còn ${pending.length} trong danh sách.\n`);
  } else process.stdout.write('\nChạy thử (dry run): chưa xóa gì.\n');
}
