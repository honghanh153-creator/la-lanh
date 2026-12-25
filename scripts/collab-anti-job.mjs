// One bounded task for Anti (Antigravity), carried out by the trusted host (Codex r1 on #955, P1).
// Anti stays review-only: it never gets write or command tools and never touches a checkout.
// One step per call; the job lives in <home>/state/anti-job.json (one job at a time). Every open and
// step holds <home>/state/anti-job.lock from the state read to the last transition (Codex on #955
// @a1920174): a second call meanwhile gets `busy`. An unreadable state counts as held; an `opening`
// state found under the lock is cleaned only when ownership and cleanliness are proven; otherwise
// `held-cleanup` preserves the worktree and keeps the job slot until explicit inspection.
// 1. open: the host adds its own worktree <home>/anti-jobs/<issue>-<slug> on `agent/anti/<issue>-<slug>`
//    (cleanup removes the worktree but never deletes a branch, so a retry takes `-r2`, `-r3`, …)
//    from a fixed base commit (trusted git), checks it (preflight profile `anti`: own worktree, right
//    branch, clean, not a shared clone), builds the public snapshot from the allowlist itself and
//    sends Anti a text-only brief. The job keeps the base and the SHA-256 of every file Anti saw.
// 2. read: an answer counts only when it is finished, has no tool step and its whole text is a valid
//    bundle of `message` events and exactly one `patch` event that edits files Anti was shown.
//    Anything else, or no answer in 20 minutes, requests cleanup; unexpected work is held intact.
// 3. apply: under the worktree's real-path lock, HEAD must still be the base and every file must still
//    hash to what Anti saw; then the host applies the patch all or nothing and commits it there (hooks
//    off) with `Implemented-By: Antigravity (host-applied patch)`. No push, no PR, no verdict:
//    Claude reads the branch and opens the PR through the normal gates (Author check, Codex review).
//    A write that could not be undone marks the job `invalid`; its worktree is never reused.
// The transport ({ start(brief, title) → id, read(id) → { done, text, tools } }) is injected. The
// real one is the Antigravity bridge (scripts/collab-antigravity.mjs, PR #894/#899, waiting for the
// owner: cost/access). Until that file is on collab/integration the CLI reports `blocked`.
//   node scripts/collab-anti-job.mjs --open --issue N --slug s --scope a/,b.md --task-file f --base SHA
//   node scripts/collab-anti-job.mjs --step | --status
import { existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { antiJobsDir, applyPatch, buildSnapshot, parseEvents, parsePatch, pathReasons, privateReasons, trustedGit } from './collab-anti-patch.mjs';
import { lockFor, preflightWorkspace } from './collab-dispatch.mjs';
import { acquireLock } from './collab-lock.mjs';
import { clean, stateDir, writeJson } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const answerLimitMs = 20 * 60000;
export const taskChars = 2000;
export const trailer = 'Implemented-By: Antigravity (host-applied patch)';
export const jobPath = (home = stateDir) => join(home, 'state', 'anti-job.json');
export const jobLockPath = (home = stateDir) => join(home, 'state', 'anti-job.lock');
// Longer than one open (transport.start ≤ 60 s) or step (read ≤ 30 s, apply, commit).
export const jobLockStaleMs = 10 * 60000;
const hostName = 'La Lanh host (Anti patch)';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const jobStatuses = new Set(['opening', 'asked', 'held-cleanup', 'applied', 'dropped', 'refused', 'invalid']);

// The job record: null when there is none; `{ status: 'unreadable' }` when the file is there but
// is not a job, or names a status this code never writes (fail closed: it holds the slot and the
// record is never overwritten until a person looks).
export function readJob(home = stateDir) {
  const p = jobPath(home);
  if (!existsSync(p)) return null;
  try { const j = JSON.parse(readFileSync(p, 'utf8')); return isObj(j) && jobStatuses.has(j.status) ? j : { status: 'unreadable' }; } catch { return { status: 'unreadable' }; }
}
const takeJobLock = home => { mkdirSync(join(home, 'state'), { recursive: true }); return acquireLock(jobLockPath(home), { staleMs: jobLockStaleMs }); };
// The same real-path lock dispatch and agent claims use (collab-dispatch.mjs lockFor).
const takeWorkspaceLock = dir => { const at = realpathSync(dir); mkdirSync(dirname(lockFor(at)), { recursive: true }); return acquireLock(lockFor(at), { staleMs: Infinity }); };
const busy = reason => ({ status: 'busy', reason });
const heldReason = job => job.status === 'unreadable' ? 'không đọc được trạng thái việc Anti; giữ chỗ cho tới khi có người xem' : `việc ${job.issue}-${job.slug} đang chờ Anti`;
const hostEmail = 'anti-host@la-lanh.invalid';

export const antiTaskBrief = ({ issue, task, items }) => [
  `Việc #${issue} của repo Lá Lành. Bạn chỉ đọc và trả lời bằng chữ. Không chạy lệnh, không mở hay sửa file, không dùng trình duyệt hay công cụ nào: câu trả lời có dùng công cụ sẽ bị bỏ.`,
  '',
  'Yêu cầu:',
  task,
  '',
  'Trả lời chỉ bằng các dòng JSON, mỗi dòng một object, không có chữ nào khác:',
  '{"type":"message","text":"<giải thích ngắn>"}',
  '{"type":"patch","text":"*** Edit: <đường dẫn>\\n<<<<<<< FIND\\n<đoạn cũ, xuất hiện đúng 1 lần>\\n=======\\n<đoạn mới>\\n>>>>>>> REPLACE"}',
  'Đúng một dòng patch. Chỉ sửa các file dưới đây.',
  '',
  ...items.flatMap(it => [`===== FILE ${it.path} =====`, it.text, `===== HẾT ${it.path} =====`]),
].join('\n');

// What the host accepts back. Returns { ok, patch, reasons }.
export function checkAnswer(answer, shown) {
  if (!isObj(answer)) return { ok: false, reasons: ['không có câu trả lời'] };
  if (answer.tools != null && !Array.isArray(answer.tools)) return { ok: false, reasons: ['tools phải là danh sách: không tính'] };
  if (answer.tools?.length) return { ok: false, reasons: [`Anti dùng công cụ (${clean(answer.tools.map(String).join(', '), 120)}): không tính`] };
  if (typeof answer.text !== 'string') return { ok: false, reasons: ['câu trả lời không có text'] };
  if (!Array.isArray(shown)) return { ok: false, reasons: ['việc không có danh sách file đã xem'] };
  const ev = parseEvents(answer.text);
  if (!ev.ok) return { ok: false, reasons: ev.reasons };
  if (ev.events.some(e => e.type === 'tool_call')) return { ok: false, reasons: ['câu trả lời có tool_call: việc Anti chỉ nhận chữ'] };
  const patches = ev.events.filter(e => e.type === 'patch');
  if (patches.length !== 1) return { ok: false, reasons: [`cần đúng 1 patch, có ${patches.length}`] };
  const patch = parsePatch(patches[0].text);
  if (!patch.ok) return { ok: false, reasons: patch.reasons };
  const unseen = patch.files.filter(f => !shown.includes(f.path)).map(f => `${clean(f.path, 80)}: Anti không được xem file này`);
  // `text` goes to applyPatch, which parses and checks it again on its own.
  return unseen.length ? { ok: false, reasons: unseen } : { ok: true, patch, text: patches[0].text, reasons: [] };
}

// A directory scope is allowed; the snapshot then refuses it whole if it holds a protected file.
const scopeReasons = scope => (!Array.isArray(scope) || !scope.length || scope.length > 20)
  ? ['phạm vi phải có 1–20 mục']
  : scope.flatMap((s, i) => privateReasons(String(s), `mục phạm vi ${i + 1}`).length
    ? [`mục phạm vi ${i + 1}: có dấu hiệu dữ liệu riêng`]
    : pathReasons(String(s).replace(/\/$/, '')));

// Cleanup never discards work it cannot prove is still this attempt's clean base, and never deletes
// a branch, so a later attempt at the same task takes the next free name.
export const maxBranchAttempts = 20;
const branchNames = id => Array.from({ length: maxBranchAttempts }, (_, i) => `agent/anti/${id}${i ? `-r${i + 1}` : ''}`);
const branchTip = (git, repoRoot, branch) => { try { return git(['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`], { cwd: repoRoot }).trim(); } catch { return null; } };
function removeWorktree(job, { repoRoot, git, home, workspaceLocked = false, workspaceLock = takeWorkspaceLock }) {
  const held = reason => ({ ok: false, reasons: [reason] });
  // An opener that stopped before `git branch` succeeded made nothing: no branch of its own, no
  // worktree. There is nothing to remove and nothing to hold.
  if (job.ownBranch !== true && typeof job.dir === 'string' && !existsSync(job.dir)) return { ok: true, reasons: [] };
  if (job.ownBranch !== true || typeof repoRoot !== 'string' || !repoRoot.startsWith('/') || !Number.isInteger(job.issue) || job.issue < 1
    || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(String(job.slug)) || !/^[0-9a-f]{40}$/.test(String(job.base))
    || !branchNames(`${job.issue}-${job.slug}`).includes(job.branch)
    || job.dir !== join(antiJobsDir(home), `${job.issue}-${job.slug}`)) return held('cleanup-ownership-unproven');
  let release = () => {};
  try {
    if (existsSync(job.dir)) {
      if (dirname(realpathSync(job.dir)) !== realpathSync(antiJobsDir(home))) return held('cleanup-path-unproven');
      // acquireLock returns null while another process holds it; `release` stays callable.
      const got = workspaceLocked ? () => {} : workspaceLock(job.dir);
      if (!got) return held('cleanup-worktree-busy');
      release = got;
      const run = args => git(args, { cwd: job.dir }).trim();
      const pre = preflightWorkspace({ dir: job.dir, branch: job.branch, profile: 'anti', path: '/usr/bin:/bin', git: run, expectHead: job.base });
      if (pre.status !== 'PASS') return held('cleanup-worktree-changed-or-unreadable');
      const common = cwd => realpathSync(resolve(cwd, git(['rev-parse', '--git-common-dir'], { cwd }).trim()));
      if (common(job.dir) !== common(repoRoot)) return held('cleanup-repository-mismatch');
      // Ignored files can contain someone's work too; the usual preflight omits them.
      if (run(['status', '--porcelain', '--untracked-files=all', '--ignored'])) return held('cleanup-worktree-has-ignored-files');
      // Without --force Git checks cleanliness again. Failure never falls back to recursive rm.
      git(['worktree', 'remove', job.dir], { cwd: repoRoot, also: [job.dir] });
    }
    // Forget registrations whose folder is gone (prune never touches a folder that exists).
    git(['worktree', 'prune'], { cwd: repoRoot });
    // The branch is never deleted. Git has no "delete this ref only while no worktree uses it":
    // `update-ref -d <ref> <oid>` checks the commit, not checkouts, so a worktree that checks the
    // branch out after any "in use" check would keep its files but lose its HEAD. A branch left at
    // the base holds no work; a branch that moved has someone's commits and is held for a person.
    const ref = `refs/heads/${job.branch}`;
    const tip = git(['for-each-ref', '--format=%(objectname)', '--', ref], { cwd: repoRoot }).trim();
    if (tip && tip !== job.base) return held('cleanup-branch-moved');
    return { ok: true, reasons: [] };
  } catch { return held('cleanup-inspection-or-removal-failed'); }
  finally { release(); }
}

function cleanupJob(job, { git, home, workspaceLocked = false, workspaceLock }, status, reasons) {
  const removed = removeWorktree(job, { repoRoot: job.repoRoot, git, home, workspaceLocked, workspaceLock });
  const next = removed.ok ? status : 'held-cleanup';
  const why = [...reasons, ...removed.reasons].map(r => clean(r, 200)).slice(0, 10);
  writeJson(jobPath(home), { ...job, status: next, reasons: why });
  return { status: next, job: `${job.issue}-${job.slug}`, reasons: why };
}
const heldCleanup = job => ({ status: 'held-cleanup', job: `${job.issue}-${job.slug}`, reasons: job.reasons });

// Recovery obeys the same ownership/cleanliness checks as ordinary drops.
function recover(job, { git, home }) {
  return cleanupJob(job, { git, home }, 'dropped', ['lần mở trước dừng giữa chừng']);
}

// Opens a job. Returns { status: 'started' | 'refused' | 'busy' | 'blocked' | 'held-cleanup', ... }.
export function openJob({ transport, home = stateDir, lock = takeJobLock, ...rest }) {
  if (!transport) return { status: 'blocked', reason: 'chưa có cầu nối Antigravity trên collab/integration (PR #894/#899 chờ owner)' };
  const release = lock(home);
  if (!release) return busy('một lượt mở hoặc đọc việc Anti khác đang chạy');
  try { return openLocked({ transport, home, ...rest }); } finally { release(); }
}

function openLocked({ issue, slug, scope, task, base, repoRoot, transport, home, nowMs = Date.now(), git = trustedGit, preflight = preflightWorkspace }) {
  const live = readJob(home);
  if (live?.status === 'held-cleanup') return heldCleanup(live);
  if (live?.status === 'opening') {
    const recovered = recover(live, { git, home });
    if (recovered.status === 'held-cleanup') return recovered;
  }
  else if (live?.status === 'asked' || live?.status === 'unreadable') return { ...busy(heldReason(live)), ...(live.issue ? { job: `${live.issue}-${live.slug}` } : {}) };
  const reasons = [];
  if (!Number.isInteger(issue) || issue < 1) reasons.push('thiếu số issue');
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(String(slug ?? ''))) reasons.push('slug chỉ gồm a-z, 0-9, -');
  if (!/^[0-9a-f]{40}$/.test(String(base ?? ''))) reasons.push('base phải là SHA đầy đủ');
  reasons.push(...scopeReasons(scope));
  const text = String(task ?? '').trim();
  if (!text || text.length > taskChars) reasons.push(`yêu cầu rỗng hoặc dài quá ${taskChars} ký tự`);
  reasons.push(...privateReasons(text, 'yêu cầu'));
  if (reasons.length) return { status: 'refused', reasons };
  const id = `${issue}-${slug}`;
  const dir = join(antiJobsDir(home), id);
  if (existsSync(dir)) return { status: 'refused', reasons: ['worktree việc này đã có'] };
  // A branch that is already there is never reused or touched. One that holds nothing past this base
  // (an earlier attempt's leftover, kept by cleanup) is skipped for the next name; one with other
  // commits (an earlier job's unpublished work, a person's work) refuses before anything is made.
  let branch = null;
  for (const name of branchNames(id)) {
    const tip = branchTip(git, repoRoot, name);
    if (!tip) { branch = name; break; }
    let behind = tip === base;
    if (!behind) try { git(['merge-base', '--is-ancestor', tip, base], { cwd: repoRoot }); behind = true; } catch { /* other commits */ }
    if (!behind) return { status: 'refused', reasons: [`nhánh ${name} đã có; không dùng lại`] };
  }
  if (!branch) return { status: 'refused', reasons: [`đã có ${maxBranchAttempts} nhánh cho việc này; cần người dọn nhánh cũ`] };
  const job = { issue, slug, scope, base, dir, branch, repoRoot, at: nowMs };
  // Reserved before anything is made, so a crash from here on is found and cleaned by the next call.
  writeJson(jobPath(home), { ...job, status: 'opening' });
  const refuse = reasons2 => { writeJson(jobPath(home), { ...job, status: 'refused', reasons: reasons2 }); return { status: 'refused', reasons: reasons2 }; };
  try { git(['rev-parse', '--verify', `${base}^{commit}`], { cwd: repoRoot }); } catch { return refuse(['không có base trong repo']); }
  // `git branch` fails when the ref exists, so success proves this attempt made it.
  try { git(['branch', '--no-track', job.branch, base], { cwd: repoRoot }); } catch { return refuse(['không tạo được nhánh việc (có thể đã có)']); }
  job.ownBranch = true;
  writeJson(jobPath(home), { ...job, status: 'opening' });
  // No files yet (Codex auto-2 on #955, P2): `worktree add` would fill the new checkout under that
  // checkout's own config, which a conditional include can make differ from the caller's. The files
  // are written by a second command that runs inside the new worktree, so trusted git reads the
  // config in force there and blanks its filter drivers first.
  try {
    git(['worktree', 'add', '-q', '--no-checkout', job.dir, job.branch], { cwd: repoRoot, timeout: 60000 });
    git(['reset', '-q', '--hard', base], { cwd: job.dir, timeout: 60000 });
  } catch { return cleanupJob(job, { git, home }, 'refused', ['không tạo được worktree từ base']); }
  const fail = reasons2 => cleanupJob(job, { git, home }, 'refused', reasons2);
  const pre = preflight({ dir: job.dir, branch: job.branch, profile: 'anti', path: '/usr/bin:/bin', git: args => git(args, { cwd: job.dir }).trim(), expectHead: base });
  if (pre.status !== 'PASS') return fail(pre.reasons.map(r => `preflight: ${r}`));
  const snap = buildSnapshot({ root: job.dir, allow: scope, git });
  if (!snap.ok) return fail(snap.reasons);
  let conversation;
  try { conversation = transport.start(antiTaskBrief({ issue, task: text, items: snap.items }), `Anti việc #${issue}`); }
  catch { return fail(['không mở được phiên Antigravity']); }
  if (!/^[0-9a-f-]{36}$/.test(String(conversation))) return fail(['Antigravity không trả mã phiên hợp lệ']);
  const hashes = Object.fromEntries(snap.items.map(i => [i.path, i.sha256]));
  writeJson(jobPath(home), { ...job, shown: snap.items.map(i => i.path), hashes, conversation, status: 'asked' });
  return { status: 'started', job: id, branch: job.branch, files: snap.items.map(i => i.path) };
}

// Reads the answer of the open job and applies it. Returns { status, ... } or null with no job.
export function stepJob({ home = stateDir, lock = takeJobLock, ...rest }) {
  const release = lock(home);
  if (!release) return busy('một lượt mở hoặc đọc việc Anti khác đang chạy');
  try { return stepLocked({ home, ...rest }); } finally { release(); }
}

function stepLocked({ transport, home, nowMs = Date.now(), git = trustedGit, preflight = preflightWorkspace, io, workspaceLock = takeWorkspaceLock, guard = null }) {
  const job = readJob(home);
  if (job?.status === 'unreadable') return busy(heldReason(job));
  if (job?.status === 'opening') return recover(job, { git, home });
  if (job?.status === 'held-cleanup') return heldCleanup(job);
  if (!job || job.status !== 'asked') return null;
  const save = (status, extra = {}) => { writeJson(jobPath(home), { ...job, status, ...extra }); return { status, job: `${job.issue}-${job.slug}`, ...extra }; };
  let workspaceLocked = false;
  const drop = reasons => cleanupJob(job, { git, home, workspaceLocked, workspaceLock }, 'dropped', reasons);
  if (!transport) return { status: 'blocked', reason: 'chưa có cầu nối Antigravity' };
  if (!Number.isFinite(job.at) || nowMs < job.at || nowMs - job.at > answerLimitMs) return drop(['quá 20 phút chưa trả lời']);
  let answer;
  try { answer = transport.read(job.conversation); } catch { return drop(['không đọc được phiên Antigravity']); }
  // A malformed answer drops the job; it never throws and leaves it `asked` (Codex on #955 @a1920174).
  const check = () => { try { return checkAnswer(answer, job.shown); } catch { return { ok: false, reasons: ['câu trả lời hỏng'] }; } };
  // Any tool step, or a tools field that is not an empty list, drops the job even before it is done.
  if (isObj(answer) && answer.tools != null && !(Array.isArray(answer.tools) && !answer.tools.length)) return drop(check().reasons);
  if (!isObj(answer) || answer.done !== true) return { status: 'waiting', job: `${job.issue}-${job.slug}` };
  const checked = check();
  if (!checked.ok) return drop(checked.reasons);
  if (!isObj(job.hashes) || !/^[0-9a-f]{40}$/.test(String(job.base))) return drop(['việc thiếu base hoặc mã băm bản Anti đã xem']);
  let releaseWs;
  try { releaseWs = workspaceLock(job.dir); } catch { return drop(['worktree việc không còn']); }
  if (!releaseWs) return busy('worktree việc đang có tiến trình khác giữ');
  workspaceLocked = true;
  try {
    // A caller's last check right before the host writes (#1075 r1): e.g. it still holds the PR's claim
    // and the PR head is still the job's base. Any reason, or a guard that throws, drops the job.
    if (guard) {
      let why;
      try { why = guard(job); } catch { why = ['không kiểm được điều kiện trước khi áp']; }
      if (!Array.isArray(why) || why.length) return drop(Array.isArray(why) ? why : ['không kiểm được điều kiện trước khi áp']);
    }
    return applyLocked({ job, checked, home, git, preflight, io, save, drop });
  } finally { workspaceLocked = false; releaseWs(); }
}

function applyLocked({ job, checked, home, git, preflight, io, save, drop }) {
  // HEAD must still be the base Anti's snapshot came from; then every file must hash to what Anti saw.
  const pre = preflight({ dir: job.dir, branch: job.branch, profile: 'anti', path: '/usr/bin:/bin', git: args => git(args, { cwd: job.dir }).trim(), expectHead: job.base });
  if (pre.status !== 'PASS') return drop(pre.reasons.map(r => `preflight: ${r}`));
  const applied = applyPatch({ root: job.dir, patch: checked.text, scope: job.scope, home, expect: job.hashes, ...(io ? { io } : {}) });
  if (applied.invalid) return save('invalid', { reasons: applied.reasons });
  if (!applied.ok) return drop(applied.reasons);
  try {
    git(['add', '--', ...applied.written], { cwd: job.dir });
    const msg = `feat(anti): #${job.issue} ${job.slug}\n\n${trailer}\nApplied-By: trusted host (scripts/collab-anti-job.mjs)`;
    git(['-c', `user.name=${hostName}`, '-c', `user.email=${hostEmail}`, 'commit', '-q', '--no-verify', '-m', msg], { cwd: job.dir });
    const changed = git(['diff', '--name-only', '-z', `${job.base}..HEAD`], { cwd: job.dir }).split('\0').filter(Boolean);
    if (git(['status', '--porcelain', '--untracked-files=all'], { cwd: job.dir }).trim() || changed.sort().join('\n') !== [...applied.written].sort().join('\n')) return save('invalid', { reasons: ['commit khác các file đã áp'] });
    return save('applied', { commit: git(['rev-parse', 'HEAD'], { cwd: job.dir }).trim(), branch: job.branch, files: applied.written });
  } catch { return save('invalid', { reasons: ['không commit được trong worktree việc'] }); }
}

// The real bridge, only when it exists on this checkout.
export async function antigravityTransport() {
  if (!existsSync(new URL('./collab-antigravity.mjs', import.meta.url))) return null;
  const m = await import('./collab-antigravity.mjs');
  return { start: (brief, title) => m.startConversation(brief, title, { left: () => 60000 }), read: id => m.readAnswer(m.conversationSteps(id, { left: () => 30000 })) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const transport = await antigravityTransport();
  let out;
  if (args.includes('--status')) out = readJob() ?? { status: 'none' };
  else if (args.includes('--step')) out = stepJob({ transport }) ?? { status: 'none' };
  else if (args.includes('--open')) {
    const repoRoot = trustedGit(['rev-parse', '--show-toplevel'], { cwd: process.cwd() }).trim();
    out = openJob({ issue: Number(val('--issue')), slug: val('--slug'), scope: String(val('--scope') ?? '').split(',').filter(Boolean), task: val('--task-file') ? readFileSync(val('--task-file'), 'utf8') : '', base: val('--base'), repoRoot, transport });
  } else { process.stderr.write('dùng --open | --step | --status\n'); process.exit(2); }
  process.stdout.write(`${JSON.stringify(out)}\n`);
  process.exitCode = ['blocked', 'held-cleanup'].includes(out.status) ? 3 : 0;
}
