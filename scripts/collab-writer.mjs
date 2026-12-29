// One host writer for shared loop state (three-agent dispatch, 28.11.2026, part C).
// - Every change to a shared state file (day file codexRuns and plan lists, queue, claims) goes
//   through applyOnce: one host lock, a check that the writer still holds the coordinator lease
//   epoch (fencing), and an idempotency key kept inside the same file. The change and its key land
//   in one atomic rename, so a restart or a retry of the same step never counts it twice.
// - Backpressure: at most 3 tasks in progress, 2 waiting for review, 2 heavy jobs (R10) on the host.
//   A full queue opens nothing new; work already started continues.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readJson, stateDir, writeJson } from './collab-trust.mjs';
import { withFileLock } from './collab-lock.mjs';
import { leasePath } from './collab-agents.mjs';
import { heavySlots } from './collab-heavy-slots.mjs';

export const writerLockPath = () => join(stateDir, 'state', 'writer.lock');
export const opsKeep = 500;
// Owner 10.12.2026: three 7-week lines may each wait in review (was 2); heavy jobs stay at 2.
// Coordinator 26.12.2026 (#1418, owner order "ít nhất 10 việc mỗi ngày", which replaces the 10.12 level): six may wait in
// review. A PR waiting for review costs the machine no memory or CPU (it crashed once from lack of memory, LL-MAY is
// still open), so the number in progress (3) and the heavy jobs (2) do NOT change. At about ten hours a PR waits for
// review, ten items in sixteen hours need about six PRs waiting at once; three seats were the real ceiling.
export const hostLimits = { inProgress: 3, inReview: 6, heavy: heavySlots };

// Returns { status: 'applied' | 'fenced' | 'busy', value }: one read-modify-write under the host
// lock. `epoch`: when given, the write happens only while the coordinator lease still has that
// epoch, so a coordinator that lost the lease cannot write. `fallback`: the value of a missing file.
// A busy or fenced write changes nothing; the caller stops or retries, never writes around the lock.
export function fencedWrite(path, mutate, { epoch = null, lease = leasePath(), lock = writerLockPath(), waitMs = 10000, fallback = {} } = {}) {
  mkdirSync(dirname(lock), { recursive: true });
  // #949 r6: the writer lock is taken over only from a dead owner (its PID is gone). Age alone is no
  // proof: a live writer paused between its read and its write (a stopped process, a sleeping Mac)
  // would lose its update, or overwrite the update of the writer that took over. An owner with no
  // readable PID is not proven dead either, so it is waited for, not reclaimed. Other locks keep
  // their own staleMs.
  return withFileLock(lock, { staleMs: Infinity, waitMs, busy: { status: 'busy', value: null } }, () => {
    if (epoch !== null) {
      const current = readJson(lease, null);
      if (!current || current.epoch !== epoch || current.released) return { status: 'fenced', value: null };
    }
    // R8-ACTUAL-DAY (02.12.2026): a function path is resolved here, under the lock, so a write that
    // waited past midnight lands on the day it actually happened, not the day chosen before waiting.
    const target = typeof path === 'function' ? path() : path;
    const value = mutate(readJson(target, fallback));
    writeJson(target, value);
    return { status: 'applied', value, path: target };
  });
}

// Whether the coordinator lease still has this epoch (#949 r5): a caller that did slow work
// (a Codex call) checks it before it publishes. No epoch means an unfenced caller.
export function leaseHolds(epoch, lease) {
  if (epoch === null || epoch === undefined) return true;
  const current = readJson(lease ?? leasePath(), null);
  return Boolean(current) && current.epoch === epoch && !current.released;
}

// Returns { status: 'applied' | 'duplicate' | 'fenced' | 'busy', value }: fencedWrite plus an
// idempotency key kept inside the same file.
export function applyOnce(path, key, mutate, { epoch = null, lease = leasePath(), lock = writerLockPath(), nowMs = Date.now(), waitMs = 10000, fallback = {} } = {}) {
  if (!key) throw new Error('applyOnce needs an idempotency key');
  let duplicate = null;
  const result = fencedWrite(path, before => {
    const ops = before._ops ?? {};
    if (ops[key]) { duplicate = before; return before; }
    const next = mutate(before);
    const kept = Object.entries({ ...ops, [key]: nowMs }).sort((a, b) => a[1] - b[1]).slice(-opsKeep);
    return { ...next, _ops: Object.fromEntries(kept) };
  }, { epoch, lease, lock, waitMs, fallback });
  return duplicate && result.status === 'applied' ? { status: 'duplicate', value: duplicate } : result;
}

// A tick write that did not land stops the round: fenced means another coordinator holds the
// lease now; busy means the lock stayed taken. The next round starts from the file as it is.
export class StateWriteError extends Error {
  constructor(status, path) { super(`ghi trạng thái ${status === 'fenced' ? 'bị chặn (mất lease điều phối)' : 'chưa được (khóa đang bận)'}: ${path}`); this.status = status; }
}
export function mustWrite(result, path) {
  if (!['applied', 'duplicate'].includes(result?.status)) throw new StateWriteError(result?.status ?? 'busy', path);
  return result.value;
}

// How many new tasks the host may open now. `counts`: { inProgress, inReview, heavy }.
export function admit(counts = {}, limits = hostLimits) {
  const inProgress = counts.inProgress ?? 0;
  const inReview = counts.inReview ?? 0;
  const heavy = counts.heavy ?? 0;
  const reasons = [];
  if (inProgress >= limits.inProgress) reasons.push(`đang làm ${inProgress}/${limits.inProgress}`);
  if (inReview >= limits.inReview) reasons.push(`chờ review ${inReview}/${limits.inReview}`);
  const room = reasons.length ? 0 : limits.inProgress - inProgress;
  return { room, heavyRoom: Math.max(0, limits.heavy - heavy), reasons };
}
