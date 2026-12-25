// One session per PR (owner 16.11.2026, 5-fix package item 3a). Several Claude sessions (the
// hourly autopilot, the workflow lane, product lanes) could fix the same PR at once. The authoritative
// claim is a local file on the owner's machine, created atomically (O_EXCL), keyed by PR number and
// holding an opaque session id. A comment or label on the public PR is not a claim: it cannot be
// authenticated or taken atomically (Codex 16.11). A claim ends when its session releases it, when
// the PR is merged or closed, by an explicit forced release that is logged with its reason, or (L91,
// 28.11.2026) when the tick finds it abandoned: its number is not a PR at all, or it is older than
// claimStaleMs and GitHub shows no sign of its session since (no new commit on the head, no comment
// by the owner account naming the session; machine comments do not count). Age alone never frees a claim, and a failed GitHub read keeps it. A live
// session that works long without pushing keeps its claim by claiming again (`--claim N` renews).
// Usage:
//   node scripts/collab-pr-claim.mjs --claim N [--branch B]   (session id from LA_LANH_SESSION)
//   node scripts/collab-pr-claim.mjs --release N
//   node scripts/collab-pr-claim.mjs --force-release N --reason "<why>"
//   node scripts/collab-pr-claim.mjs --status [N]
import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { acquireLock } from './collab-lock.mjs';
import { clean, isAutoReview, isTrusted, parseAuthorCheck, parseVerdict, repo, stateDir } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const claimDir = () => join(stateDir, 'pr-claims');
const pathOf = n => join(claimDir(), `pr-${Number(n)}.json`);
const sessionPattern = /^[A-Za-z0-9._-]{4,64}$/;
// A claim without a usable session name fails with this hint (20.12.2026: two lines edited PRs without a claim
// because the bare error `session-id` did not say what to set).
export const sessionHint = 'Đặt LA_LANH_SESSION=<tên line> (4-64 ký tự A-Za-z0-9._-, ví dụ l9-quy-trinh) trước lệnh, rồi chạy lại. Dùng tên line, không dùng mã phiên Claude vì mã đó đổi mỗi phiên.';
export const sessionId = (env = process.env) => (sessionPattern.test(String(env.LA_LANH_SESSION ?? '')) ? env.LA_LANH_SESSION : null);

// Codex r1 on #597: every change of a claim, and every write to its branch (the sync), runs under one
// per-PR lock (collab-lock.mjs, self-recovering), and each claim carries an incarnation id. So a slow
// release or prune never deletes a claim another session took meanwhile, and nobody takes a PR while
// its branch is being written. A busy lock changes nothing.
const lockOf = n => join(claimDir(), `pr-${Number(n)}.lock`);
export const prLockStaleMs = 30 * 60000;
export function withPrLock(n, fn, { waitMs = 5000 } = {}) {
  mkdirSync(claimDir(), { recursive: true });
  const release = acquireLock(lockOf(n), { staleMs: prLockStaleMs, waitMs });
  if (!release) return { ok: false, reason: 'claim-busy' };
  try { return fn(); } finally { release(); }
}

export function readClaim(n) {
  try { return JSON.parse(readFileSync(pathOf(n), 'utf8')); }
  catch (error) { return error?.code === 'ENOENT' ? null : { unreadable: true }; }
}

export function claimPr(n, { session, branch = null, now = new Date(), waitMs = 5000 } = {}) {
  if (!Number.isInteger(Number(n)) || Number(n) <= 0) return { ok: false, reason: 'pr-number' };
  if (!sessionPattern.test(String(session ?? ''))) return { ok: false, reason: 'session-id' };
  return withPrLock(n, () => {
    try {
      writeFileSync(pathOf(n), `${JSON.stringify({ pr: Number(n), session, branch, at: now.toISOString(), id: randomUUID() })}\n`, { flag: 'wx', mode: 0o600 });
      return { ok: true, created: true };
    } catch (error) { if (error?.code !== 'EEXIST') throw error; }
    const held = readClaim(n);
    if (held?.session === session) {
      // L91: claiming again renews the claim, so the stale-claim prune sees the session is alive.
      if (held.id) writeFileSync(pathOf(n), `${JSON.stringify({ ...held, seenAt: now.toISOString() })}\n`, { mode: 0o600 });
      return { ok: true, created: false };
    }
    return { ok: false, reason: held?.unreadable ? 'claim-unreadable' : 'claimed', holder: held?.session ?? null, since: held?.at ?? null };
  }, { waitMs });
}

// Who may write to PR n (push, sync with integration, fix): nobody else while a session holds it.
// The machine (no session) never holds a claim, so it leaves a claimed PR to its session.
export function mayTouch(n, session = null) {
  const held = readClaim(n);
  if (!held) return { ok: true };
  if (held.unreadable) return { ok: false, reason: 'claim-unreadable' };
  return held.session === session ? { ok: true } : { ok: false, reason: 'claimed', holder: held.session };
}

const releaseLog = () => join(claimDir(), 'releases.jsonl');
export function releasePr(n, { session = null, force = null, now = new Date() } = {}) {
  // Codex on #1015: strip and trim before shortening, so 301 spaces are no reason (shortening first
  // left "[...truncated]", which read as a reason).
  const stripped = clean(String(force ?? ''), Infinity).trim();
  const reason = stripped ? clean(stripped, 300) : '';
  return withPrLock(n, () => {
    const held = readClaim(n);
    if (!held) return { ok: true, released: false };
    if (held.session !== session && !reason) return { ok: false, reason: 'not-holder', holder: held.session ?? null };
    if (held.session !== session) appendFileSync(releaseLog(), `${JSON.stringify({ pr: Number(n), holder: held.session ?? null, by: session, reason, at: now.toISOString() })}\n`);
    unlinkSync(pathOf(n));
    return { ok: true, released: true };
  });
}

// CLAIM-UNKNOWN (Codex review of 9ca93b29, 02.12.2026): a reader that tells "no claims" from "claims
// not read". A missing claim folder is a clean empty read (no claim was ever made); any other folder
// error is `ok: false` with its code. A claim file that cannot be read stays a claim (`unreadable`).
// claimsByPr keeps its old answer for the live loop (an unread folder reads as none); the shadow
// state view uses readClaims.
export function readClaims({ list = readdirSync } = {}) {
  let names;
  try { names = list(claimDir()).filter(f => /^pr-\d+\.json$/.test(f)); }
  catch (error) { return error?.code === 'ENOENT' ? { ok: true, claims: {} } : { ok: false, error: clean(String(error?.code ?? error?.message ?? 'unreadable'), 80) }; }
  return { ok: true, claims: Object.fromEntries(names.map(f => { const n = Number(/\d+/.exec(f)[0]); return [n, readClaim(n)]; })) };
}

export function claimsByPr() {
  const read = readClaims();
  return read.ok ? read.claims : {};
}

// L91 (28.11.2026): four claims of sessions that had ended held #947, #952, #904 and #951 all day;
// #947 got no review for 15 hours, and #951 is an issue, so every tick failed to read it as a PR.
export const claimStaleMs = 3 * 3600000;
export const pruneReasons = {
  closed: 'PR đã đóng hoặc đã merge',
  notPr: 'số này không phải PR (issue)',
  stale: 'giữ quá 3 giờ mà PR không có commit mới hay comment của phiên giữ',
};
// The last sign the holder gave on this machine: the claim, or its latest renewal.
export const claimSince = c => Math.max(Date.parse(c?.at ?? '') || 0, Date.parse(c?.seenAt ?? '') || 0);

// A merged or closed PR needs no claim. Codex r1 on #597: absence from an open list is not proof (the
// list may predate a PR opened and claimed a moment ago), so a claim goes only when GitHub confirms
// it: the PR is CLOSED or MERGED, or the number is an issue (notPr), or an open PR whose claim is
// older than staleMs shows no activity of its session since (activity returns exactly false). Each
// check runs outside the lock; the delete runs under it and only for the same incarnation and
// renewal, so a claim renewed or retaken meanwhile stays. A read that throws keeps the claim.
export function pruneClaims(openNumbers, { closed, notPr = () => false, activity = null, staleMs = claimStaleMs, now = new Date(), log = () => {} } = {}) {
  const open = new Set(openNumbers.map(Number));
  const dropped = [];
  const ask = fn => { try { return fn() === true; } catch { return false; } };
  for (const [n, seen] of Object.entries(claimsByPr())) {
    if (!seen?.id) continue;
    let reason = null;
    if (!open.has(Number(n))) {
      if (ask(() => closed(Number(n)))) reason = pruneReasons.closed;
      else if (ask(() => notPr(Number(n)))) reason = pruneReasons.notPr;
    } else if (activity && now.getTime() - claimSince(seen) > staleMs) {
      let idle = false;
      try { idle = activity(Number(n), { since: claimSince(seen), session: seen.session ?? null }) === false; } catch { idle = false; }
      if (idle) reason = pruneReasons.stale;
    }
    if (!reason) continue;
    const done = withPrLock(n, () => {
      const held = readClaim(n);
      if (held?.id !== seen.id || held?.seenAt !== seen.seenAt) return false;
      unlinkSync(pathOf(n));
      appendFileSync(releaseLog(), `${JSON.stringify({ pr: Number(n), holder: held.session ?? null, by: 'tick', reason, at: now.toISOString() })}\n`);
      return true;
    });
    if (done === true) { dropped.push(Number(n)); log(`claim on #${Number(n)} (${clean(String(seen.session ?? '?'), 64)}) released: ${reason}`); }
  }
  return dropped;
}

// Codex r1 on #986: the repo is public, so anyone can post a comment that names a session id, and a
// machine verdict may quote one. Either would keep an abandoned claim for ever. A comment is a sign of
// the session only when the owner account wrote it (sessions post with it) and it is not one of the
// machine's scripted comments (author check, review verdict).
const bySession = c => isTrusted(c) && !parseAuthorCheck(c?.body) && !parseVerdict(c?.body) && !isAutoReview(c?.body);

// GitHub reads for the prune, for the tick. Each answers true/false only on a clean read and throws
// otherwise, so the prune keeps the claim (fail-closed).
export function claimReads(gh, prs) {
  const raw = args => { if (!gh?.raw) throw new Error('no gh'); return String(gh.raw(args)).trim(); };
  return {
    // The issues API answers for issues and PRs alike; pull_request is set only on a PR.
    notPr: n => { const out = raw(['api', `repos/${repo}/issues/${Number(n)}`, '--jq', '.pull_request == null']); if (!['true', 'false'].includes(out)) throw new Error('unreadable'); return out === 'true'; },
    activity: (n, { since, session }) => {
      const pr = prs.find(p => Number(p.number) === Number(n));
      if (!pr || !/^[0-9a-f]{40}$/.test(String(pr.headRefOid ?? ''))) throw new Error('PR not read');
      if (session && (pr.comments ?? []).some(c => bySession(c) && Date.parse(c?.createdAt ?? '') > since && String(c?.body ?? '').includes(session))) return true;
      const at = Date.parse(raw(['api', `repos/${repo}/commits/${pr.headRefOid}`, '--jq', '.commit.committer.date']));
      if (!Number.isFinite(at)) throw new Error('commit date unreadable');
      return at > since;
    },
  };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = name => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const session = sessionId();
  let result;
  if (args.includes('--claim')) result = claimPr(Number(arg('--claim')), { session, branch: arg('--branch') });
  else if (args.includes('--release')) result = releasePr(Number(arg('--release')), { session });
  else if (args.includes('--force-release')) result = releasePr(Number(arg('--force-release')), { session, force: arg('--reason') || null });
  else if (args.includes('--status')) result = arg('--status') ? { claim: readClaim(Number(arg('--status'))) } : { claims: claimsByPr() };
  else { process.stderr.write('Usage: node scripts/collab-pr-claim.mjs --claim N [--branch B] | --release N | --force-release N --reason "<why>" | --status [N]\n'); process.exit(2); }
  process.stdout.write(`${JSON.stringify(result.reason === 'session-id' ? { ...result, hint: sessionHint } : result)}\n`);
  if (result.ok === false) process.exitCode = 3;
}
