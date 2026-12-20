// Author check: run `pnpm check` on the exact PR head, then post the receipt line.
// Usage: node scripts/collab-check.mjs --pr N --clone   (dedicated clone ~/.cache/la-lanh-collab/author; reads CI like the auto loop)
//        node scripts/collab-check.mjs --pr N --clone --local   (the same clone, but `pnpm check` on this Mac)
//        node scripts/collab-check.mjs --pr N --local   (this checkout, must be at the PR head; `pnpm check` on this Mac)
//   A hand run is refused unless the tick holds integration for PR N, or `--manual-override` is added (20.12.2026).
//        node scripts/collab-check.mjs --guard          (private-data scan of this branch, for pre-push)
// One check on the machine at a time: two checks share the API and e2e ports and give false receipts.
import { guardListState } from './collab-hooks.mjs';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bindReceipt, boundedTimeout, checkSeal, clean, cutoffAt, cutoffMs, hhmmOf, integration, isOwnPr, isSha, lastStartAt, makeGh, planOpensAt, repo, signReceipt, stateDir, vnNow } from './collab-trust.mjs';
import { orderActive, readOvernightOrder } from './collab-controller-contract.mjs';
import { withFileLock } from './collab-lock.mjs';
import { activeReservation } from './collab-reservation.mjs';
import { mayTouch, readClaim, sessionId, withPrLock } from './collab-pr-claim.mjs';
import { preflightFailure, readPreflight, recordPreflight, runPreflight } from './collab-preflight.mjs';
import { runGroup, syncWithIntegration } from './collab-heal.mjs';
import { checkSteps, failDetails, guardWaitMs, openCheckLog, waitForGuard } from './collab-check-log.mjs';
import { isMain } from './is-main.mjs';

// A heavy test process anywhere on the machine, matched on the program actually running.
// `pgrep -f` matched any command line that merely mentioned these words, including the agent
// shell that ran pgrep itself, so every caller saw the machine as busy (31.10.2026).
export const heavyPatterns = [
  // The `pnpm check` chain (package.json; today it starts with collab:test) and pnpm itself.
  /^(\S*\/)?sh -c .*\bpnpm (collab:test|contracts:check)\b/,
  /^(\S*\/)?pnpm\s+check(\s|$)/,
  /^(\S*\/)?node\s+\S*pnpm\S*\s+check(\s|$)/,
  // Test runners, bare or through node/python/uv.
  /^(\S*\/)?(vitest|playwright|pytest)(\s|$)/,
  /^(\S*\/)?node\s+\S*(vitest|playwright)\S*(\s|$)/,
  /^(\S*\/)?python[\d.]*\s+(\S*\/pytest(\s|$)|-m\s+pytest)/,
  /^(\S*\/)?uv\s+run\b.*\spytest(\s|$)/,
  // The nightly fake-user run (scripts/personas-nightly.mjs): up to 8 simulator processes.
  /^(\S*\/)?python[\d.]*\s+-m\s+scripts\.persona_sim(\s|$)/,
  /^(\S*\/)?uv\s+run\b.*\sscripts\.persona_sim(\s|$)/,
];
export const isHeavy = args => heavyPatterns.some(pattern => pattern.test(String(args).trim()));
export function machineBusy(run = execFileSync, { exceptUnder = [] } = {}) {
  // D2 (owner 16.11): a guarded job does not count the other guard slot's own test processes; it
  // still sees every other heavy process (an author check, the persona run, an unguarded run).
  if (exceptUnder.length) return busyOutside(run, exceptUnder);
  let table = '';
  try { table = String(run('ps', ['-Ao', 'pid=,args='], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })); } catch { return null; }
  for (const line of table.split('\n')) {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (match && Number(match[1]) !== process.pid && isHeavy(match[2])) return `${match[1]} ${match[2]}`.slice(0, 120);
  }
  return null;
}

function busyOutside(run, roots) {
  let table = '';
  try { table = String(run('ps', ['-Ao', 'pid=,ppid=,args='], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })); } catch { return null; }
  const rows = table.split('\n').map(line => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line)).filter(Boolean).map(m => ({ pid: Number(m[1]), ppid: Number(m[2]), args: m[3] }));
  const parent = new Map(rows.map(r => [r.pid, r.ppid]));
  const skip = new Set(roots.map(Number));
  const under = pid => { for (let p = pid, hops = 0; p > 1 && hops < 64; p = parent.get(p), hops += 1) if (skip.has(p)) return true; return false; };
  const hit = rows.find(r => r.pid !== process.pid && isHeavy(r.args) && !under(r.pid));
  return hit ? `${hit.pid} ${hit.args}`.slice(0, 120) : null;
}

// Process-group runner (kills the whole tree at the deadline, stuck beat after 30 min): collab-heal.mjs.
export { runGroup };

// Automatic checks start nothing from lastStartAt and end by cutoffAt (plan §3.1, hours in collab-trust.mjs);
// direct runs get 90 minutes. The budget ends at the exact cutoff instant minus the cleanup reserve, so SIGTERM, the grace
// period and SIGKILL all finish before the cutoff (#140).
export const cleanupReserveMs = 15000;
// After pnpm check: two git calls and one gh comment (fixed 60 s) must still fit before the Git/GitHub
// cutoff, or the receipt is lost and the same head is checked again (#243).
export const finalizeReserveMs = 2 * 60000;
export function checkBudgetMs({ auto, clock = vnNow, nowMs = Date.now, order = readOvernightOrder() }) {
  if (!auto) return 90 * 60000;
  // NIGHT-1 (01.12.2026): inside a recorded overnight order with the owner's words, automatic checks
  // run until the order ends; without one this is R9 unchanged.
  if (orderActive(order, nowMs())) return Math.max(0, Math.min(90 * 60000, Date.parse(order.until) - nowMs()) - cleanupReserveMs);
  const t = clock();
  const minute = t.hour * 60 + t.minute;
  if (minute < planOpensAt || minute >= lastStartAt) return 0;
  const byMinute = Math.min(90, cutoffAt - minute) * 60000;
  const cutoff = cutoffMs(t.date);
  const exact = Number.isFinite(cutoff) ? cutoff - nowMs() : byMinute;
  return Math.max(0, Math.min(byMinute, exact) - cleanupReserveMs);
}

// launchd and agent shells can run with a narrow PATH; tests call system tools such as
// /sbin/sha256sum, and a missing tool gave false FAIL receipts on 31.10.2026 (#139, #120).
export const systemDirs = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];
export function withSystemPath(path = '') {
  const parts = String(path).split(':').filter(Boolean);
  return [...parts, ...systemDirs.filter(dir => !parts.includes(dir))].join(':');
}

const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
// Fix E: the heavy-job lock is free when no live process holds check.lock and no heavy test runs.
export function heavyJobFree(busy = machineBusy) {
  try { const pid = Number.parseInt(readFileSync(join(stateDir, 'check.lock'), 'utf8'), 10); if (alive(pid)) return false; } catch {}
  return !busy();
}
export function withCheckLock(fn) {
  mkdirSync(stateDir, { recursive: true });
  // Reclaim of a dead or 2-hour-old lock runs under the reclaim mutex (collab-lock.mjs, Codex #258).
  return withFileLock(join(stateDir, 'check.lock'), { staleMs: 2 * 3600000, busy: { status: 'busy', reason: 'một author check khác đang chạy' } }, fn);
}

// Private-data guard (owner data in public #179, 03.11.2026). The owner's terms live only on the
// owner's Mac, never in git: a hash of a birth date is as public as the date, since every date of
// a century can be tried in milliseconds. One term per line, `#` comments; `date:YYYY-MM-DD`
// also matches the usual Vietnamese, ISO and compact spellings. Receipts name the file and line,
// never the term.
export const guardPath = () => join(stateDir, 'private-guard.txt');
const pad = n => String(n).padStart(2, '0');
export function guardTerms(text = '') {
  return [...new Set(String(text).split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#')).flatMap(line => {
    const date = /^date:(\d{4})-(\d{2})-(\d{2})$/.exec(line);
    if (!date) return [line.normalize('NFC').toLowerCase()];
    const [y, m, d] = date.slice(1).map(Number);
    return [`${y}-${pad(m)}-${pad(d)}`, `${pad(d)}/${pad(m)}/${y}`, `${d}/${m}/${y}`, `${pad(d)}.${pad(m)}.${y}`, `${d}.${m}.${y}`, `${pad(d)}-${pad(m)}-${y}`, `${y}${pad(m)}${pad(d)}`, `${y}/${pad(m)}/${pad(d)}`];
  }))];
}
// A missing list means no guard. Any other read failure (permissions, a directory at the path)
// must not silently switch the guard off, so it throws and the caller blocks.
export function readGuardTerms(path = guardPath()) {
  try { return guardTerms(readFileSync(path, 'utf8')); }
  catch (error) { if (error?.code === 'ENOENT') return []; throw new Error('private-guard list unreadable'); }
}
const escapeRe = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// File names go into public receipts too, so a term inside a path is masked before it is shown.
export const redact = (text, terms) => terms.reduce((out, term) => out.replace(new RegExp(escapeRe(term), 'gi'), '[ẩn]'), String(text ?? '').normalize('NFC'));
// Added lines of a unified diff (or of `git log -p`), then free text such as commit messages and
// the PR body. A path that holds a term is a hit itself.
export function guardHits(terms, { diff = '', texts = {} } = {}) {
  if (!terms.length) return [];
  const has = line => { const low = line.normalize('NFC').toLowerCase(); return terms.some(term => low.includes(term)); };
  const hits = [];
  let file = null;
  let line = 0;
  for (const row of String(diff).split('\n')) {
    if (row.startsWith('+++ ')) {
      const path = row.slice(4).replace(/^b\//, '');
      file = redact(path, terms);
      if (has(path)) hits.push(file);
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(row);
    if (hunk) { line = Number(hunk[1]); continue; }
    if (row.startsWith('+')) { if (has(row.slice(1))) hits.push(`${file}:${line}`); line += 1; }
    else if (!row.startsWith('-') && !row.startsWith('\\')) line += 1;
  }
  for (const [name, text] of Object.entries(texts)) if (String(text ?? '').split('\n').some(has)) hits.push(name);
  return hits;
}

// Where the author check comes from (owner 12.11.2026, trial): `ci` reads the `check` job of the
// pr-check workflow at the exact head instead of running the PR's install/build/check on the Mac.
// L116 (#1294, 20.12.2026): the default is `ci`, the same as the auto loop, so a hand-run
// `collab-check --pr N --clone` never takes the machine lock or runs `pnpm check` on the Mac by
// accident. The local `pnpm check` needs an explicit `LA_LANH_CHECK_SOURCE=local` or the `--local` flag.
export const checkSource = (env = process.env) => (env.LA_LANH_CHECK_SOURCE === 'local' ? 'local' : 'ci');

// The command line: `--local` asks for the Mac's own `pnpm check`; `--pr N` without `--clone` runs in
// this checkout, which is local by nature, so it needs `--local` too. Returns the way to run, or an error.
//
// Coordinator 20.12.2026 (#1289 converged twice too late): a hand-run check syncs the branch, changes the head and
// restarts CI for about 35 minutes while integration moves on. The tick holds integration for the PR whose turn
// it is (collab-reservation.mjs), so a hand-run for any other PR, or when nothing is reserved, is refused with
// "để vòng tự động lấy lượt". Only the explicit `--manual-override` goes past. `reservation` is the one in force
// (default: read from the state dir); tests pass it in.
export function cliMode(args, env = process.env, reservation = activeReservation()) {
  const local = args.includes('--local');
  const clone = args.includes('--clone');
  if (!clone && !local) return { error: 'Chạy `--pr N` không kèm `--clone` là chạy `pnpm check` ngay trên máy này: thêm `--local` nếu thật sự cần, hoặc dùng `--clone` để đọc kết quả CI như vòng tự động.' };
  const number = Number(args[args.indexOf('--pr') + 1]);
  if (!args.includes('--manual-override') && reservation?.pr !== number) {
    return { error: `Để vòng tự động lấy lượt: chạy tay sẽ đồng bộ nhánh, đổi head và bắt CI chạy lại khoảng 35 phút trong lúc integration đổi, nên PR không hội tụ. ${reservation ? `Integration đang giữ cho #${reservation.pr}.` : 'Hiện chưa giữ lượt cho PR nào.'} Chỉ chạy tay khi thật cần, kèm cờ \`--manual-override\`.` };
  }
  return { clone, source: local ? 'local' : checkSource(env) };
}

// The `check` job of the newest pr-check workflow run on this exact head. Only `success` passes; a
// run or job that has not finished is pending; any other conclusion (failure, cancelled, skipped,
// timed_out…) fails, and a finished run without a `check` job fails too. The lookup goes through
// the workflow file, never through check names: any other workflow may define a job called
// `check` (Codex #443 r1).
export const ciWorkflow = '.github/workflows/pr-check.yml';
export function ciCheck(gh, head) {
  if (!isSha(head)) throw new Error('head SHA unavailable');
  const runs = (gh.json(['api', `repos/${repo}/actions/workflows/pr-check.yml/runs?head_sha=${head}&per_page=20`]).workflow_runs ?? [])
    .filter(r => r.head_sha === head && String(r.path ?? '').split('@')[0] === ciWorkflow)
    // #719: equal creation times (labels added in the same second) fall back to the run id, so the
    // newest run is picked the same way every time.
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || Number(b.id ?? 0) - Number(a.id ?? 0) || Number(b.run_attempt ?? 0) - Number(a.run_attempt ?? 0));
  // #630 (17.11): editing a PR body starts a second run for the same head and GitHub cancels one of
  // them; the cancelled run is not a result. The newest run that was not cancelled decides (an
  // unfinished one means pending); only cancelled runs means pending too, never a FAIL with a receipt.
  const run = runs.find(r => !(r.status === 'completed' && r.conclusion === 'cancelled'));
  if (!run || run.status !== 'completed') return { state: 'pending', url: run?.html_url ?? runs[0]?.html_url ?? '' };
  const jobs = (gh.json(['api', `repos/${repo}/actions/runs/${Number(run.id)}/jobs?filter=latest&per_page=100`]).jobs ?? [])
    .filter(j => j.name === 'check' && j.head_sha === head && Number(j.run_id) === Number(run.id));
  const job = jobs[0];
  if (!job) return { state: 'FAIL', conclusion: 'missing', url: run.html_url ?? '' };
  if (job.status !== 'completed') return { state: 'pending', url: job.html_url ?? '' };
  const state = job.conclusion === 'success' ? 'PASS' : 'FAIL';
  // #508: the run id, attempt and the job's own end time let the tick spot a green re-run.
  return { state, conclusion: String(job.conclusion ?? 'unknown'), url: job.html_url ?? '', base: state === 'PASS' ? testedBase(gh, job, head) : null,
    runId: Number(run.id), attempt: Number(run.run_attempt ?? 1), completedAt: String(job.completed_at ?? '') };
}

// P1-A: the `pull_request` run tests refs/pull/N/merge as it was when the run started. The check
// job writes the merge commit's parents as a notice annotation (pr-check.yml, "Record the tested
// base"); the first parent is the base that was tested. Neither the PR's baseRefOid nor the run's
// pull_requests[].base.sha is that commit. No annotation, another head, or two different bases:
// the base is unknown and the PASS is not evidence.
export const testedBaseTitle = 'pr-check-tested-base';
export function testedBase(gh, job, head) {
  const id = Number(/\/check-runs\/(\d+)$/.exec(String(job?.check_run_url ?? ''))?.[1] ?? job?.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  try {
    const notes = gh.json(['api', `repos/${repo}/check-runs/${id}/annotations?per_page=100`]);
    const bases = new Set((Array.isArray(notes) ? notes : [])
      .filter(n => n?.title === testedBaseTitle)
      .map(n => /^base=([0-9a-f]{40}) head=([0-9a-f]{40})$/.exec(String(n.message ?? '').trim()))
      .filter(m => m && m[2] === head).map(m => m[1]));
    return bases.size === 1 ? [...bases][0] : null;
  } catch { return null; }
}

// CI mode keeps only the metadata preflight (body, level, size). ruff and mypy read config and
// plugins from the PR itself, so they run in CI's `pnpm check`, never on the Mac (Codex #443 r1).
export const clonePreflight = (source, { spawn, exists } = {}) => (source === 'ci'
  ? p => runPreflight(p)
  : (p, dir, left) => runPreflight(p, { cwd: dir, left, ...(spawn ? { spawn } : {}), ...(exists ? { exists } : {}) }));

export function renderCheck({ head, status, exitCode, seconds, date, guard = null, details = [], ci = null, base = null, receipt = null }) {
  return [
    `Author check: ${status} @ ${head}`,
    '',
    ci
      ? `Nguồn: CI \`pr-check / check\` · ${clean(ci.conclusion, 40)} · ${date}. Mã của PR không chạy trên Mac. ${clean(ci.url, 200)}`
      : `Lệnh: \`pnpm check\` · exit ${exitCode} · ${seconds}s · ${date}. Chạy trên checkout sạch, \`HEAD == ${head.slice(0, 12)}\`.`,
    `Base đã thử: \`${integration}\` @ ${isSha(base) ? `\`${base.slice(0, 12)}\`` : 'không rõ (không dùng được để merge)'}.`,
    ...(ci && ci.conclusion === 'cancelled' ? ['CI bị huỷ và chưa có lượt mới ở head này: chạy lại job (`gh run rerun <run> --failed`) hoặc push lại, không phải lỗi code.'] : []),
    ...(guard?.length ? [`**Chặn: dữ liệu riêng tư** trong danh sách cục bộ của owner xuất hiện ở ${guard.slice(0, 20).map(h => `\`${clean(h, 120)}\``).join(', ')}. Không chạy \`pnpm check\`. Thay bằng dữ liệu giả, sửa cả lịch sử nhánh nếu nằm trong commit.`] : []),
    ...(status === 'FAIL' && details.length ? ['', ...details, ''] : []),
    status === 'PASS' ? 'Đây là bằng chứng của tác giả, không thay review.' : 'Lượt tiếp theo là Claude sửa.',
    '',
    checkSeal({ head, base, receipt }),
  ].join('\n');
}

// 07.11: a PR whose body failed the preflight was re-checked every minute for 45 minutes (#306),
// since a direct check neither read nor wrote the preflight record. The body and size preflight now
// runs before any lock or clone, its failure is recorded (so --report shows claude-fix) and a
// recorded failure for the same head and body is returned at once until the body or head changes.
export function heldPreflight(pr, { records = readPreflight, quick = p => runPreflight(p), record = recordPreflight } = {}) {
  const held = preflightFailure(records(), pr);
  if (held) return { status: 'preflight', reasons: held, held: true };
  const pre = quick(pr);
  if (pre?.status !== 'FAIL') return null;
  record(pr.number, pr.headRefOid, pre);
  return { status: 'preflight', reasons: pre.reasons, ...(pre.bodyHash ? { bodyHash: pre.bodyHash } : {}) };
}

export function runCheck(number, { gh = makeGh(), cwd = process.cwd(), git = args => String(execFileSync('/usr/bin/git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).trim(), spawn = spawnSync, now = () => Date.now(), busy = machineBusy, terms = readGuardTerms, waitGuard = waitForGuard, budget = () => 90 * 60000 } = {}) {
  return withCheckLock(() => checkOnce(number, { gh, cwd, git, spawn, now, busy, terms, waitGuard, budget }));
}

// Git's pre-push input: `<local ref> <local sha> <remote ref> <remote sha>` per pushed ref. Each
// ref is scanned for every commit the remote does not have yet; a deleted ref sends nothing.
export function prePushRanges(input = '') {
  return String(input).split('\n').map(row => row.trim().split(/\s+/))
    .filter(parts => parts.length === 4 && !/^0+$/.test(parts[1]))
    .map(([, local]) => [local, '--not', '--remotes=origin']);
}

// What the PR (or a push) adds. Every outgoing commit's own patch is scanned, so a value added in
// one commit and removed in the next is still caught. `-m` adds a merge's diff against each parent
// (a conflict resolution can introduce text neither side had); `--no-renames` shows a renamed file
// as added; the separate `--name-only` pass catches paths with no content hunk at all (an empty
// file, a rename-only change). quotePath off keeps Vietnamese paths readable. R14 incident 05.12:
// each outgoing commit's author and committer name and email are scanned too (a private mailbox in
// them is published with the commit); a hit names the field, never the value. Fails closed: with
// terms set and no readable history, or an unreadable list, the scan blocks.
export function privateHits(pr, git, terms, ranges = [[`origin/${integration}..HEAD`]]) {
  let list;
  try { list = terms(); } catch { return ['danh sách chặn không đọc được']; }
  if (!list.length) return [];
  try {
    const log = args => git(['-c', 'core.quotePath=false', 'log', '-m', '--no-renames', ...args]);
    const hits = ranges.flatMap(range => [
      ...guardHits(list, { diff: log(['-p', '--no-color', '--unified=0', '--format=', ...range]), texts: { 'commit message': log(['--format=%B', ...range]), 'commit author/committer': log(['--format=%an%n%ae%n%cn%n%ce', ...range]) } }),
      ...log(['--name-only', '--format=', ...range]).split('\n').filter(path => path && guardHits(list, { texts: { x: path } }).length).map(path => redact(path, list)),
    ]);
    if (pr.title || pr.body) hits.push(...guardHits(list, { texts: { 'PR title/body': `${pr.title ?? ''}\n${pr.body ?? ''}` } }));
    return [...new Set(hits)];
  } catch { return ['lịch sử nhánh không đọc được']; }
}

function checkOnce(number, { gh, cwd, git, spawn, now, busy, budget, terms = readGuardTerms, preflight = null, waitGuard = waitForGuard, source = 'local', ci = ciCheck, waiting = false }) {
  const pr = gh.pr(number);
  if (!isOwnPr(pr)) return { status: 'refused', reason: 'PR không phải của owner hoặc từ fork: không chạy code của nó' };
  const head = git(['rev-parse', 'HEAD']);
  if (!isSha(pr.headRefOid) || head !== pr.headRefOid) return { status: 'refused', reason: `HEAD ${head.slice(0, 12)} không phải head của PR ${String(pr.headRefOid).slice(0, 12)}` };
  if (git(['status', '--porcelain'])) return { status: 'refused', reason: 'checkout có thay đổi chưa commit' };
  // P1-A: a check is evidence only for the integration commit already inside the head (the auto
  // sync merges it in for agent branches). A branch behind it goes to Claude, nothing runs.
  let base;
  try { base = git(['rev-parse', `origin/${integration}`]); } catch { base = ''; }
  if (!isSha(base)) return { status: 'refused', reason: `không đọc được origin/${integration}` };
  // L14: a PR waiting behind the front of its area is not synced (sync=false), so being behind is
  // its normal state, not a failure for Claude to fix. It waits; the sync comes when it is the front.
  try { git(['merge-base', '--is-ancestor', base, 'HEAD']); }
  catch {
    if (waiting) {
      // 17.11.2026: a PR another session holds is never synced by the machine (#597), so "when it is
      // the front" was wrong for it: #614 showed that line for 12+ ticks while an idle session held it.
      // The reason names the holder and how the claim ends.
      const held = readClaim(pr.number ?? number);
      const claimed = held && (held.unreadable || held.session !== sessionId());
      const why = claimed
        ? held.unreadable ? 'claim của PR không đọc được; sửa file claim rồi đồng bộ'
          : `phiên ${clean(String(held.session), 64)} đang giữ PR từ ${clean(String(held.at ?? '?'), 30)}: phiên đó đồng bộ, hoặc thả claim (collab-pr-claim.mjs --release ${pr.number ?? number})`
        : 'đồng bộ khi tới lượt đầu hàng';
      return { status: source === 'ci' ? 'ci-pending' : 'waiting', reason: `chưa chứa ${integration} mới nhất (${base.slice(0, 7)}): ${why}`, ...(claimed ? { claimedBy: held.unreadable ? null : held.session } : {}) };
    }
    return { status: 'preflight', reasons: [`nhánh chưa chứa ${integration} mới nhất (${base.slice(0, 7)}): merge ${integration} vào nhánh rồi push`] };
  }
  const prNumber = pr.number ?? number;
  // P1-B: the local receipt is written before the comment, so every posted result has one; after
  // posting it is bound to the new comment's id, so a later copy of the comment never counts.
  const post = (status, extra) => {
    const receipt = signReceipt({ kind: 'check', pr: prNumber, head, base: extra.base, result: status });
    const url = gh.comment('pr', prNumber, renderCheck({ head, status, ...extra, receipt }));
    if (!bindReceipt({ kind: 'check', pr: prNumber, id: receipt, url })) process.stderr.write(`collab-check: receipt ${receipt} not bound to a comment id; the result will not count\n`);
  };
  const other = source === 'ci' ? null : busy();
  if (other) return { status: 'busy', reason: `máy đang chạy check khác: ${clean(other, 120)}` };
  const timeoutMs = budget();
  if (timeoutMs <= 0) return { status: 'refused', reason: `ngoài giờ chạy tự động (sau ${hhmmOf(lastStartAt)})` };
  const started = now();
  const guard = privateHits(pr, git, terms);
  if (guard.length) {
    post('FAIL', { exitCode: 'guard', seconds: 0, date: new Date(started).toISOString(), guard, base });
    return { status: 'FAIL', guard };
  }
  // Fix A (04.11.2026): template and changed-Python lint first. Nothing is posted; the tick
  // records the reasons and the PR goes to claude-fix without spending the 15-minute check.
  // The lint is bounded by the same deadline, and the budget is read again before pnpm (K: cutoffAt).
  const pre = preflight?.(pr, cwd, budget);
  if (budget() <= 0) return { status: 'refused', reason: `hết giờ sau preflight (sau ${hhmmOf(lastStartAt)})` };
  if (pre?.status === 'FAIL') return { status: 'preflight', reasons: pre.reasons, ...(pre.bodyHash ? { bodyHash: pre.bodyHash } : {}) };
  if (source === 'ci') {
    const result = ci(gh, head);
    if (result.state === 'pending') return { status: 'ci-pending', reason: 'CI pr-check chưa xong ở head này' };
    // A PASS is evidence only for the base the run merged, and only when that is the live tip.
    if (result.state === 'PASS' && (!isSha(result.base) || result.base !== pr.baseTipOid)) {
      return { status: 'ci-pending', reason: isSha(result.base) ? `CI đã thử base ${result.base.slice(0, 7)}, ${integration} nay ở ${String(pr.baseTipOid ?? '?').slice(0, 7)}` : 'CI không ghi base đã thử: chờ lượt CI mới' };
    }
    post(result.state, { ci: result, date: new Date(started).toISOString(), base: isSha(result.base) ? result.base : null });
    return { status: result.state, ci: result.conclusion };
  }
  // Agent tests run through collab-test-guard.mjs; wait up to 5 minutes for them (05.11.2026),
  // never past the budget, and the budget is read again after the wait (#258 r1).
  const guarded = waitGuard({ limitMs: Math.min(guardWaitMs, budget()) });
  if (guarded) return { status: 'busy', reason: `test của agent đang chạy qua collab-test-guard (pid ${guarded})` };
  const left = budget();
  if (left <= 0) return { status: 'refused', reason: `hết giờ khi chờ test của agent (sau ${hhmmOf(lastStartAt)})` };
  const out = openCheckLog(pr.number, head);
  // CI=1: Playwright starts its own preview server instead of reusing one left by another checkout.
  let result;
  try { result = runGroup('pnpm', ['check'], { cwd, timeoutMs: left, stdio: ['ignore', out.fd, out.fd], env: { ...process.env, CI: '1', PATH: withSystemPath(process.env.PATH) } }, spawn); } catch (error) { out.drop(); throw error; }
  const exitCode = result.status ?? 1;
  // A file the check rewrote means the receipt would not describe the committed head.
  const dirty = Boolean(git(['status', '--porcelain']));
  const status = exitCode === 0 && !dirty && git(['rev-parse', 'HEAD']) === head ? 'PASS' : 'FAIL';
  let details = [];
  if (status === 'FAIL') {
    let steps = [];
    try { steps = checkSteps(JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')).scripts?.check); } catch {}
    const output = out.read();
    // No log line is published (#258 r3): the receipt names the step and the local log file only.
    details = failDetails({ output, steps, logPath: out.keep() });
  } else out.drop();
  post(status, { exitCode, details, seconds: Math.round((now() - started) / 1000), date: new Date(started).toISOString(), base });
  return { status, exitCode, dirty };
}

const git = (args, cwd, run, timeout = 600000) => String(run('/usr/bin/git', args, { cwd, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 })).trim();

// A clone only for author checks, so no agent checkout is switched under anyone.
// Ignored build outputs (node_modules, .venv, ephemeris build) are kept between runs.
export class DeadlineError extends Error {}

// Every preparation step is bounded by the time left before the absolute deadline;
// install and make run as process groups so nothing they start survives the cutoff.
export function prepareAuthorClone(number, head, run = execFileSync, { deadlineMs = Infinity, nowMs = Date.now, group = runGroup, source = 'local' } = {}) {
  const left = cap => {
    const ms = Math.min(cap, deadlineMs - nowMs());
    if (ms <= 0) throw new DeadlineError('hết giờ khi đang chuẩn bị clone');
    return ms;
  };
  const step = (args, cwd, cap) => String(run('/usr/bin/git', args, { cwd, encoding: 'utf8', timeout: left(cap), maxBuffer: 64 * 1024 * 1024 })).trim();
  const build = (cmd, args, cap) => {
    const ok = group(cmd, args, { cwd: dir, timeoutMs: left(cap), stdio: 'ignore' }).status === 0;
    if (!ok && nowMs() >= deadlineMs) throw new DeadlineError('hết giờ khi đang chuẩn bị clone');
    return ok;
  };
  const dir = join(stateDir, 'author');
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(stateDir, { recursive: true });
    step(['clone', '--quiet', '--no-checkout', `https://github.com/${repo}.git`, dir], stateDir, 600000);
  }
  step(['fetch', '--quiet', '--force', 'origin', `+refs/heads/${integration}:refs/remotes/origin/${integration}`, `+refs/pull/${Number(number)}/head:refs/remotes/pr/${Number(number)}`], dir, 300000);
  step(['checkout', '--quiet', '--force', '--detach', head], dir, 120000);
  step(['clean', '-fdq'], dir, 120000);
  const actual = step(['rev-parse', 'HEAD'], dir, 60000);
  if (actual !== head) throw new Error(`Author clone is at ${actual}, not ${head}.`);
  // CI mode: the clone is only for the private-data scan, preflight and branch sync; nothing of the PR runs.
  if (source === 'ci') return dir;
  if (!build('pnpm', ['install', '--frozen-lockfile', '--offline'], 900000)) {
    if (!build('pnpm', ['install', '--frozen-lockfile'], 900000)) throw new Error('pnpm install failed in the author clone');
  }
  if (!build('make', ['-C', 'vendor/swisseph'], 600000)) throw new Error('ephemeris build failed in the author clone');
  left(1);
  return dir;
}

export function runCheckInClone(number, { gh = makeGh(), run = execFileSync, auto = false, clock = vnNow, ...rest } = {}) {
  const pr = gh.pr(number);
  if (!isSha(pr.headRefOid)) throw new Error('PR head SHA unavailable.');
  // Never fetch, build or run a PR that is not the owner's own branch (fork or outside author).
  if (!isOwnPr(pr)) return { status: 'refused', reason: 'PR không phải của owner hoặc từ fork: không chạy code của nó' };
  if (checkBudgetMs({ auto, clock, nowMs: rest.nowMs ?? Date.now }) <= 0) return { status: 'refused', reason: `ngoài giờ chạy tự động (sau ${hhmmOf(lastStartAt)})` };
  const held = heldPreflight({ ...pr, number: pr.number ?? number }, rest.held);
  if (held) return held;
  const source = rest.source ?? checkSource();
  // Refuse before touching the clone when another check owns the machine (local mode only).
  const other = source === 'ci' ? null : (rest.busy ?? machineBusy)();
  if (other) return { status: 'busy', reason: `máy đang chạy check khác: ${clean(other, 120)}` };
  const nowMs = rest.nowMs ?? Date.now;
  const deadlineMs = nowMs() + checkBudgetMs({ auto, clock, nowMs });
  return withCheckLock(() => {
    let cwd;
    try { cwd = prepareAuthorClone(number, pr.headRefOid, run, { deadlineMs, nowMs, group: rest.group ?? runGroup, source }); }
    catch (error) { if (error instanceof DeadlineError) return { status: 'refused', reason: error.message }; throw error; }
    // A branch behind integration is merged and pushed first; the new head gets its own check.
    // Bounded by the same absolute deadline as the clone preparation, with the cleanup reserve.
    const leftMs = () => deadlineMs - nowMs() - cleanupReserveMs;
    // Every gh and git call after the clone is bounded by the same deadline (05.11.2026).
    const ghD = gh.withDeadline?.(leftMs) ?? gh;
    const gitD = args => git(args, cwd, run, boundedTimeout(600000, leftMs));
    // L14: the tick passes sync=false for every PR except the front of its area queue; a manual
    // `--clone` run keeps the old behaviour.
    // One session per PR (owner 16.11): nobody but the holding session syncs a claimed PR, the tick
    // (no session) and another session's manual run included (LA_LANH_SESSION names the session).
    // Such a PR waits like one behind the front (L14); being behind is not a failure for Claude.
    // Codex r1 on #597: the check of the claim and the whole sync (merge and push) run under the
    // PR's lock, so no session takes the PR while its branch is written; a busy lock means wait.
    let synced = null;
    if (rest.sync !== false) {
      const held = withPrLock(number, () => (mayTouch(number, rest.session ?? sessionId()).ok ? { synced: syncWithIntegration(pr, { git: (args, ms) => git(args, cwd, run, ms), gh: ghD, left: leftMs }) } : { claimed: true }), { waitMs: 0 });
      if (held.ok === false || held.claimed) rest.sync = false;
      else synced = held.synced;
    }
    if (synced) return synced;
    // The clock is read again after the clone and install, which can take minutes.
    // pnpm stops early enough that the receipt still fits inside leftMs (#243).
    const budget = () => Math.min(checkBudgetMs({ auto, clock, nowMs }), deadlineMs - nowMs() - cleanupReserveMs - finalizeReserveMs);
    const result = checkOnce(number, { gh: ghD, cwd, git: gitD, spawn: rest.spawn ?? spawnSync, now: rest.now ?? (() => Date.now()), busy: rest.busy ?? machineBusy, terms: rest.terms ?? readGuardTerms, budget, source, ci: rest.ci ?? ciCheck, preflight: rest.preflight === undefined ? clonePreflight(source) : rest.preflight, waiting: rest.sync === false });
    // A lint failure is recorded too, keyed by head, so the next tick routes the PR to claude-fix.
    if (result?.status === 'preflight') (rest.held?.record ?? recordPreflight)(number, pr.headRefOid, { status: 'FAIL', reasons: result.reasons ?? [], ...(result.bodyHash ? { bodyHash: result.bodyHash } : {}) });
    return result;
  });
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  // `--busy`: the one shared answer to "is a heavy check running?" for agents and schedules.
  if (args.includes('--busy')) {
    const busy = machineBusy();
    process.stdout.write(`${busy ? `busy: ${busy}` : 'free'}\n`);
    process.exit(busy ? 1 : 0);
  }
  // `--guard`: the same private-data scan before a push (local pre-push hook), so a term never
  // reaches the public remote. Prints file:line only.
  if (args.includes('--guard')) {
    const run = gitArgs => String(execFileSync('/usr/bin/git', gitArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).trim();
    // As a pre-push hook Git sends the refs on stdin; run by hand, the current branch is scanned.
    const input = process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
    const ranges = input.trim() ? prePushRanges(input) : [['HEAD', '--not', '--remotes=origin']];
    const hits = privateHits({}, run, readGuardTerms, ranges);
    // L30: no list is not "ok". The push is not blocked (owner's call); the line says nothing was scanned.
    const listMissing = !hits.length && guardListState(guardPath()) === 'missing';
    process.stdout.write(hits.length ? `private-guard: chặn, dữ liệu riêng tư ở ${hits.join(', ')}\n` : listMissing ? 'private-guard: list missing (không có danh sách mục cấm, không quét gì)\n' : 'private-guard: ok\n');
    process.exit(hits.length ? 1 : 0);
  }
  const number = Number(args[args.indexOf('--pr') + 1]);
  if (!args.includes('--pr') || !Number.isInteger(number) || number <= 0) {
    process.stderr.write('Usage: node scripts/collab-check.mjs --pr N --clone [--local] --manual-override | --pr N --local --manual-override | --busy | --guard\n'); process.exit(2);
  }
  const mode = cliMode(args);
  if (mode.error) { process.stderr.write(`${mode.error}\n`); process.exit(2); }
  try {
    const result = mode.clone ? runCheckInClone(number, { source: mode.source }) : runCheck(number);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (result.status !== 'PASS') process.exitCode = 3;
  } catch (error) { process.stderr.write(`collab-check failed: ${clean(error.message, 500)}\n`); process.exitCode = 1; }
}
