// L129 (23.12.2026): a PR that waits for Claude's fix (turn claude-fix: conflict, Author check FAIL, REQUEST_CHANGES
// at head, preflight) for more than an hour, with no new commit and no live claim, is taken over by the machine's
// queue. On the morning of 23.12 #1339 (check FAIL since 07:23), #1370 (REQUEST_CHANGES since 08:41) and #1299
// (REQUEST_CHANGES since 10:03) sat 1.5 to 4 hours with no claim and no commit: the autopilot skipped them because
// "the line's owner is alive" and its wake-up was never confirmed, so the plan lane stayed locked.
//
// The tick calls this when it writes claude-queue.json. It only marks: `stalledSince` and `takeover: true` on the
// item, with a plain reason. It never claims, pushes or comments; whoever reads the queue (the autopilot or the
// coordinator) takes the PR through the normal claim, so one session still edits a PR at a time (R10).
//
// Rules:
//  - the clock starts at the evidence on GitHub (the REQUEST_CHANGES comment or the failed check comment, when
//    the PR carries it), else when the tick first saw this head waiting; a new head (a new commit) starts it over;
//  - a live claim (collab-pr-claim: held and signalled within `claimStaleMs`) means a session is on it: no takeover;
//  - anything unread or unclear (claims folder, claim file, head, evidence time) is no takeover (fail-closed).
import { claimSince, claimStaleMs } from './collab-pr-claim.mjs';
import { isSha, reviewState } from './collab-trust.mjs';

export const takeoverAfterMs = 60 * 60000;
export const takeoverReason = minutes => `claude-fix quá ${minutes} phút không commit/claim: điều phối hoặc autopilot được giao line khác`;

/** When the evidence of this fix item was posted on GitHub (ms), or null (conflict, preflight: nothing to read). */
export function evidenceAt(pr, turn) {
  const head = pr?.headRefOid;
  const reason = String(turn?.reason ?? '');
  try {
    const state = reviewState(pr);
    let comment = null;
    if (/^REQUEST_CHANGES/.test(reason)) comment = state.last?.verdict?.verdict === 'REQUEST_CHANGES' && state.last.verdict.sha === head ? state.last : null;
    else if (/Author check FAIL/.test(reason)) comment = state.trusted.filter(c => c.check?.sha === head && c.check.status === 'FAIL').at(-1) ?? null;
    const at = Date.parse(comment?.createdAt ?? '');
    return Number.isFinite(at) ? at : null;
  } catch { return null; }
}

/**
 * The next tracker: for each fix item, when this head started waiting. Same head keeps its start; a new head, or a
 * PR that left claude-fix, starts over. `items`: [{ number, head, evidence }].
 */
export function trackStalls({ prev = {}, items = [], nowMs }) {
  const next = {};
  for (const { number, head, evidence = null } of items) {
    if (!isSha(head)) continue;
    const before = prev?.[number];
    const kept = before?.head === head && Number.isFinite(before.since) ? before.since : null;
    const first = Number.isFinite(evidence) ? Math.min(evidence, nowMs) : nowMs;
    next[number] = { head, since: kept === null ? first : Math.min(kept, first) };
  }
  return next;
}

/**
 * The takeover mark of one fix item. `claim`: the PR's claim file as readClaim gives it (null = none);
 * `claimsRead`: false when the claims folder could not be read.
 */
export function takeoverOf({ head, since, claim = null, claimsRead = true, nowMs }) {
  const none = why => ({ takeover: false, ...(Number.isFinite(since) ? { stalledSince: new Date(since).toISOString() } : {}), ...(why ? { why } : {}) });
  if (!isSha(head) || !Number.isFinite(since) || !Number.isFinite(nowMs)) return none('chưa đủ dữ liệu');
  if (!claimsRead) return none('không đọc được các claim');
  if (claim) {
    if (claim.unreadable) return none('claim không đọc được');
    const heldAt = claimSince(claim);
    if (!heldAt || nowMs - heldAt <= claimStaleMs) return none('có claim còn hạn');
  }
  const waited = nowMs - since;
  if (waited < takeoverAfterMs) return none();
  return { takeover: true, stalledSince: new Date(since).toISOString(), takeoverReason: takeoverReason(Math.floor(waited / 60000)) };
}
