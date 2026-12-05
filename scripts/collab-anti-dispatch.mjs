// Bounded hand-over of Anti's fix items to Anti's own path (Anti review C, #1074, 05.12.2026).
// The tick splits fix items by their real writer (partitionFixes); Anti's part is under
// writers.anti in the one queue file. This step moves at most one of those items through the native
// admitted job path, collab-anti-job.mjs: open (the host makes its own worktree from the PR head and
// sends Anti a text-only brief) → step (read the answer; the host applies the patch and commits it
// on agent/anti/<pr>-fix-pr<pr>). One job at a time, one open or one step per round.
// It never pushes, comments, labels or merges. Putting that commit on the PR needs a general
// publication permission for Anti fixes, which does not exist (only #950 has its own), so an applied
// job is held with that gate named, and no new job opens while it is held.
//
// Codex review of 3271c480 (#1075 r1):
// 1. No loader. The tick passes no transport: the old Antigravity bridge (#894/#899) is not an
//    admitted route and is never imported here or by the tick. A transport is only ever injected (tests,
//    or a future native adapter admitted by its own PR); without one the round is `blocked`.
// 2. One writer per PR (R10). Before anything is fetched the item must still be Anti's PR on the live
//    head; the dispatcher then takes the PR's claim under its own session (`anti-dispatch`), refuses a
//    PR another session holds, and pins the exact head: the live head is read again, the fetched head
//    must be that head, and right before the host applies an answer (stepJob guard) the claim must
//    still be its own and the live head still the job's base. A job that ends without a held commit
//    releases the claim; a held commit keeps it until a person handles it.
// 3. Findings only from a review verdict with a valid sealed receipt (collab-trust sealValid) on the
//    exact live head and base. Association or comment text alone is never trusted. With no such
//    REQUEST_CHANGES the item is blocked with that reason; nothing is invented or taken from an old head.
//
// DEFAULT OFF. Each gate is named when it is missing:
//   switch  <stateDir>/state/anti-dispatch.json { "on": true }, written by a person, never by code;
//   adapter a native Anti adapter admitted by its own reviewed PR (none exists; the old bridge is not one);
//   publish a general publication permission for Anti fixes (none yet).
// With the switch or the adapter missing nothing is claimed, fetched, opened or read.
import { join } from 'node:path';
import { implementerOf } from './collab-agents.mjs';
import { openJob, readJob, stepJob, taskChars } from './collab-anti-job.mjs';
import { trustedGit } from './collab-anti-patch.mjs';
import { claimPr, readClaim, releasePr } from './collab-pr-claim.mjs';
import { leaseHolds } from './collab-writer.mjs';
import { clean, parseVerdictSeal, readJson, repo, sealValid, stateDir, trustedComments } from './collab-trust.mjs';

export const dispatchSession = 'anti-dispatch';
export const switchPath = (home = stateDir) => join(home, 'state', 'anti-dispatch.json');
export const maxScopeFiles = 20;
export const gates = {
  switch: 'bộ giao việc Anti đang tắt (mặc định; chỉ người bật bằng state/anti-dispatch.json)',
  adapter: 'chưa có adapter Anti gốc được duyệt qua PR riêng (cầu nối cũ #894/#899 không phải đường được nhận)',
  publish: 'chưa có quyền đăng chung bản sửa của Anti lên PR (quyền riêng chỉ cho #950); commit giữ trên nhánh việc',
};
const isSha = v => /^[0-9a-f]{40}$/.test(String(v ?? ''));
const ended = new Set(['dropped', 'refused', 'invalid']);

// On only for an object whose `on` is exactly true. Anything else (no file, unreadable, other value) is off.
export function readSwitch(home = stateDir) {
  const s = readJson(switchPath(home), null);
  return s !== null && typeof s === 'object' && s.on === true;
}

// What is missing to open or read a job, and what is missing to publish its commit.
export function missingGates({ switchOn = false, transport = null, publication = false } = {}) {
  return {
    run: [...(switchOn ? [] : [gates.switch]), ...(transport ? [] : [gates.adapter])],
    publish: publication ? [] : [gates.publish],
  };
}

// The latest review verdict on the PR's exact live head and base, only with a valid sealed receipt.
// Returns its text (clipped) when it is REQUEST_CHANGES, otherwise ''.
export function latestFindings(pr, { valid = sealValid } = {}) {
  if (!isSha(pr?.headRefOid) || !isSha(pr?.baseTipOid)) return '';
  const sealed = trustedComments(pr.comments ?? []).filter(c => c.verdict?.sha === pr.headRefOid && (() => { try { return valid(c, pr.number); } catch { return false; } })());
  const last = sealed.filter(c => parseVerdictSeal(c.body, c.verdict.sha)?.base === pr.baseTipOid).at(-1);
  return last?.verdict?.verdict === 'REQUEST_CHANGES' ? clean(String(last.body), 1400) : '';
}

// The brief for one Anti fix item on its live PR, or the reasons it cannot go out.
export function antiFixBrief(item, pr, { valid } = {}) {
  const reasons = [];
  const files = [...new Set((item?.files ?? []).filter(f => typeof f === 'string' && f && !f.endsWith('/')))];
  if (!Number.isInteger(item?.number) || item.number < 1) reasons.push('thiếu số PR');
  if (!isSha(item?.head)) reasons.push('thiếu head đầy đủ của PR');
  if (!pr) reasons.push('không thấy PR đang mở');
  else {
    if (pr.headRefOid !== item.head) reasons.push('head của PR đã đổi so với hàng chờ');
    // Stricter than the queue split: work goes to Anti only when the body line and the branch both name Anti.
    const both = implementerOf(pr) === 'anti' && implementerOf({ body: pr.body }) === 'anti' && implementerOf({ headRefName: pr.headRefName }) === 'anti';
    if (item.writer !== 'anti' || !both) reasons.push('PR không rõ là của Anti (dòng Agent thực hiện và nhánh agent/anti/ phải cùng có và khớp)');
  }
  if (!files.length) reasons.push('PR không có file để cho Anti xem');
  if (files.length > maxScopeFiles) reasons.push(`PR có ${files.length} file, quá ${maxScopeFiles}`);
  if (reasons.length) return { ok: false, reasons };
  const findings = latestFindings(pr, valid ? { valid } : {});
  if (!findings) return { ok: false, blocked: true, reasons: ['chưa có phản hồi REQUEST_CHANGES có biên nhận hợp lệ trên đúng head và base'] };
  const task = clean([
    `Sửa PR #${item.number} (head ${item.head.slice(0, 12)}) theo phản hồi review dưới đây. Chỉ sửa các file được cho xem.`,
    `Phản hồi review: ${findings}`,
  ].join('\n'), taskChars);
  return { ok: true, issue: item.number, slug: `fix-pr${item.number}`, scope: files, task, base: item.head };
}

// The PR head fetch (#1075 root finding: trustedGit sets protocol.allow=never, so the old default could
// never fetch over HTTPS). Narrow and pinned: the clone's origin must be exactly this repository and no
// URL rewrite (insteadOf) may be configured; the fetch names the pinned URL itself (not a remote name),
// allows only https for this one call, blanks credential helpers, writes only its own ref, and returns
// the SHA it got. Nothing else is opened: no other protocol, remote or refspec.
export const pinnedRemote = `https://github.com/${repo}.git`;
export const fetchRef = n => `refs/la-lanh/anti-dispatch/pr-${n}`;
export function fetchPrHead(root, n, { git = trustedGit } = {}) {
  if (!Number.isInteger(n) || n < 1) throw new Error('số PR không hợp lệ');
  const origin = git(['remote', 'get-url', 'origin'], { cwd: root }).trim();
  if (origin !== pinnedRemote) throw new Error('origin không phải repo đã ghim');
  let rewrites = '';
  // `git config --get-regexp` exits 1 when nothing matches; any other failure is a refusal.
  try { rewrites = git(['config', '--get-regexp', '^url\\..*\\.(insteadof|pushinsteadof)$'], { cwd: root }).trim(); } catch (error) { if (error?.status !== 1) throw new Error('không đọc được cấu hình repo'); }
  if (rewrites) throw new Error('repo có cấu hình đổi URL (insteadOf)');
  git(['-c', 'protocol.https.allow=always', '-c', 'credential.helper=', 'fetch', '-q', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', pinnedRemote, `+refs/pull/${n}/head:${fetchRef(n)}`], { cwd: root, timeout: 60000 });
  return git(['rev-parse', '--verify', `${fetchRef(n)}^{commit}`], { cwd: root }).trim();
}

const ownClaim = n => readClaim(n)?.session === dispatchSession;
const release = n => { try { return releasePr(n, { session: dispatchSession }); } catch { return { ok: false }; } };

// One round. `part` is the tick's Anti fix items (full turns); `prs` the open PRs they come from;
// `headOf(n)` reads the live head (fail closed: missing, throwing or different means stale).
// Anti interim review of 70acc3a0 (#1075):
// - P1-A: every step after a claim runs under try/finally; the claim is released unless a job really
//   started (only this dispatcher's own claim: releasePr refuses another holder's).
// - P1-B: `late` (tickLate) stops new jobs only; a running job is still read and applied. `epoch` and
//   `lease`: a tick that lost the coordinator lease changes nothing (no step, claim, fetch or open), and
//   the lease is checked again at each boundary and in the pre-apply guard.
// - P2-A: the queue is walked in order, at most maxTries items a round, until one job starts; an item
//   that is blocked, refused or held by another session no longer stops the eligible ones after it.
// Injected: job/open/step (collab-anti-job), fetchHead (returns the fetched SHA), repoRoot, claim/valid.
export const maxTries = 5;
export function antiDispatchStep({ part = [], prs = [], switchOn = false, transport = null, publication = false, home = stateDir,
  headOf = () => null, late = false, epoch = null, lease, job = readJob, open = openJob, step = stepJob, claim = claimPr, valid,
  repoRoot = () => trustedGit(['rev-parse', '--show-toplevel'], { cwd: process.cwd() }).trim(),
  fetchHead = (root, n) => fetchPrHead(root, n) } = {}) {
  const missing = missingGates({ switchOn, transport, publication });
  if (missing.run.length) return { status: 'blocked', missing: [...missing.run, ...missing.publish], items: part.length };
  const leaseOk = () => { try { return leaseHolds(epoch, lease); } catch { return false; } };
  if (!leaseOk()) return { status: 'fenced', items: part.length };
  const liveHead = n => { try { const h = headOf(n); return isSha(h) ? h : null; } catch { return null; } };
  const live = job(home);
  if (live?.status === 'applied') {
    // Held until a person publishes it or drops it: nothing new opens meanwhile (bounded: one job).
    return { status: 'held', job: `${live.issue}-${live.slug}`, branch: live.branch, commit: live.commit, missing: missing.publish };
  }
  if (live && ['asked', 'opening', 'unreadable', 'held-cleanup'].includes(live.status)) {
    // A running job continues also when the window is closing. Right before the host writes: still the
    // lease holder, still this dispatcher's claim, and the PR head is still the job's base.
    const guard = j => {
      const why = [];
      if (!leaseOk()) why.push('mất lease điều phối');
      if (!ownClaim(j.issue)) why.push(`không còn giữ claim PR #${j.issue}`);
      if (liveHead(j.issue) !== j.base) why.push('head của PR đã đổi hoặc không đọc được');
      return why;
    };
    const r = step({ transport, home, guard }) ?? { status: 'none' };
    if (ended.has(r.status) && Number.isInteger(live.issue) && ownClaim(live.issue)) release(live.issue);
    return r.status === 'applied' ? { ...r, status: 'held', missing: missing.publish } : r;
  }
  if (!part.length) return { status: 'idle' };
  if (late) return { status: 'late', items: part.length };
  const skipped = [];
  for (const item of part.slice(0, maxTries)) {
    const pr = prs.find(p => p.number === item.number) ?? null;
    const brief = antiFixBrief(item, pr, valid ? { valid } : {});
    if (!brief.ok) { skipped.push({ status: brief.blocked ? 'blocked' : 'refused', pr: item.number ?? null, reasons: brief.reasons, ...(brief.blocked ? { missing: brief.reasons } : {}) }); continue; }
    if (!leaseOk()) return { status: 'fenced', skipped };
    const n = item.number;
    let taken;
    try { taken = claim(n, { session: dispatchSession, branch: pr.headRefName ?? null }); } catch { taken = { ok: false, reason: 'claim-error' }; }
    if (!taken?.ok) { skipped.push({ status: 'held-by-other', pr: n, holder: taken?.holder ?? null, reason: taken?.reason ?? 'claimed' }); continue; }
    let started = false;
    try {
      const refused = reasons => { skipped.push({ status: 'refused', pr: n, reasons }); };
      if (liveHead(n) !== item.head) { refused(['head của PR đã đổi hoặc không đọc được']); continue; }
      const root = repoRoot();
      let fetched;
      try { fetched = fetchHead(root, n); } catch { refused(['không lấy được head của PR']); continue; }
      if (fetched !== item.head) { refused(['head lấy về khác head đã ghim']); continue; }
      if (liveHead(n) !== item.head) { refused(['head của PR đã đổi trong lúc lấy về']); continue; }
      if (!leaseOk()) return { status: 'fenced', pr: n, skipped };
      // At most one open a round, started or not.
      const r = open({ issue: brief.issue, slug: brief.slug, scope: brief.scope, task: brief.task, base: brief.base, repoRoot: root, transport, home });
      started = r?.status === 'started';
      return { ...r, pr: n, ...(skipped.length ? { skipped } : {}) };
    } catch (error) {
      return { status: 'error', pr: n, reason: clean(String(error?.message ?? error), 160), ...(skipped.length ? { skipped } : {}) };
    } finally {
      if (!started) release(n);
    }
  }
  // Nothing started: the head of the queue explains why, the rest are listed.
  return { ...skipped[0], skipped };
}
