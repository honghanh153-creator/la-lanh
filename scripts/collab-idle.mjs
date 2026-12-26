// Seats the ceiling does not count (#1418, G3, owner 26.12.2026, "mỗi ngày làm ít nhất 10 việc").
// The lanes and the host gate cap how many PRs are open at once. A PR that stands still, or that nobody
// can review, held a seat for hours (#975 held one for good) and kept new work from opening. Two kinds
// no longer count:
// - idle: the head has not changed for two hours and no session holds a live claim on the PR. The tick
//   notes each PR's head and the time it first saw it (`idle-heads.json`); a new head starts the time over.
// - no reviewer: the next move is a review and no independent approver is available (collab-agents.mjs
//   reviewPlan), so it waits on nobody who can act.
// A PR that is exempt is still worked, checked, reviewed and merged as before; only the count changes.
// It fails closed: a PR with no record, a record for another head, an unreadable file or an unknown
// author counts as before, so a missing fact never opens more work.
import { join } from 'node:path';
import { implementerOf, reviewPlan } from './collab-agents.mjs';
import { stateDir } from './collab-trust.mjs';

export const idleAfterMs = 2 * 60 * 60000;
export const idlePath = () => join(stateDir, 'idle-heads.json');

// The first time each open PR's current head was seen. Merged or closed PRs drop out.
export const trackHeads = ({ prev = {}, prs = [], nowMs = Date.now() } = {}) => Object.fromEntries(
  prs.filter(p => p?.headRefOid).map(p => {
    const s = prev?.[p.number];
    return [p.number, s?.head === p.headRefOid && Number.isFinite(s.since) ? { head: s.head, since: s.since } : { head: p.headRefOid, since: nowMs }];
  }));

// Returns [{ number, why: 'idle' | 'no-reviewer' }].
export function exemptPrs({ prs = [], turns = [], seen = {}, claimed = [], available = [], nowMs = Date.now() } = {}) {
  const held = new Set(claimed.map(Number));
  const turnOf = new Map(turns.map(t => [t.number, t.turn]));
  return prs.flatMap(pr => {
    if (held.has(Number(pr.number))) return [];
    // Codex r1 on #1419: an unknown author is a missing fact; it never opens a seat, whichever kind of exemption.
    const author = implementerOf(pr);
    if (!author) return [];
    const s = seen?.[pr.number];
    if (s?.head && s.head === pr.headRefOid && Number.isFinite(s.since) && nowMs - s.since >= idleAfterMs) return [{ number: pr.number, why: 'idle' }];
    if (turnOf.get(pr.number) === 'codex-review') {
      if (reviewPlan({ author, available }).status !== 'review') return [{ number: pr.number, why: 'no-reviewer' }];
    }
    return [];
  });
}
