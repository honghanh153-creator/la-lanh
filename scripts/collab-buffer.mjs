// Work in progress (owner 12.11.2026). The loop used to keep a ready buffer of five PRs and the
// plan asked for 16–20 PRs a day; the owner found it optimised the PR count instead of what users
// get. Now WIP 1 + 1: at most one Claude task in progress and one in review. A new task opens only
// when nothing is in progress and review has room, so work gets finished before more is started.
import { join } from 'node:path';
import { drainReason, drainState, label7w } from './collab-quota.mjs';
import { integration, isOwnPr, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';
import { admit } from './collab-writer.mjs';
import { statusLabels } from './collab-labels.mjs';

// Owner 16.11.2026 (5-fix package item 5, "tại sao ko chạy song song?"): two lanes run in parallel,
// the 7-week plan and the process work, each with its own WIP 1 + 1. Where they share the Codex review
// and merge queue the tick already orders incidents, then 7-week items, then the rest (#544).
export const wipLimit = { inProgress: 1, inReview: 1 };
// Owner 10.12.2026 (Anti inspection, "tôi mới chốt"): the 7-week lane stood still a whole day with
// one slot and hand assignment. It now runs three lines, each in its own worktree: 3 in progress
// and 3 in review. New non-urgent process tasks pause (incidents and safety items still reach the
// day through `workUnits`, not through a backlog top-up). Daily keeps 1 + 1.
// Owner 26.12.2026 ("mỗi ngày làm ít nhất 10 việc", #1418): six in progress and six in review. Three of each
// could not finish ten items a day however the loop ran. The host gate (collab-writer.mjs hostLimits) and the heavy
// slots (2) stay the safety limits; a PR that stands still or that nobody can review is not counted (collab-idle.mjs).
export const laneWip = { plan7w: { inProgress: 6, inReview: 6 }, daily: wipLimit, process: { inProgress: 0, inReview: 1 } };
// Owner 17.11.2026, trial 18–19.11 ("tôi đã update lên ultra, tôi nghĩ bạn nên thêm agent/phiên vào ngày
// mai thử để giải quyết công việc nhanh hơn"): a third lane for Daily repetition work (issue rotation,
// W1 line memory, its follow-ups), labelled `daily-lane`. Reviewed on 20.11.
export const dailyLaneLabel = 'daily-lane';
export const lanes = ['plan7w', 'daily', 'process'];
// Ticks run every 10 minutes; a longer gap (Mac asleep) counts at most this many minutes.
export const maxSampleMinutes = 15;

const labelled = (pr, name) => (pr.labels ?? []).some(l => (l.name ?? l) === name);
// Open agent PRs into integration. A needs-owner PR waits on the owner, not on Claude.
const agentWork = pr => isOwnPr(pr) && pr.baseRefName === integration && /^agent\//.test(pr.headRefName ?? '') && !labelled(pr, 'needs-owner');

export function readyBuffer(prs = []) {
  return prs.filter(pr => agentWork(pr) && !pr.isDraft).length;
}

const machine = new Set(['claude-check', 'codex-review', 'merge']);

// A PR is in the 7-week lane when it carries the plan label or is one of today's picked 7-week items
// (its PRs, given by the caller); everything else is process work.
// Review of 16.11 (item 5): a fix for a failing persona threshold (`persona-fix`) is plan work for users,
// so it runs in the plan lane too.
export const laneOf = (pr, plan7wPrs = []) => (labelled(pr, label7w) || labelled(pr, 'persona-fix') || plan7wPrs.includes(pr.number) ? 'plan7w' : labelled(pr, dailyLaneLabel) ? 'daily' : 'process');

// In review: the machine has the next move (check, review, merge). In progress: everything else
// Claude still owns (a fix, a draft, a PR waiting on another PR's file). The totals stay as before
// (the WIP metric reads them); `lanes` splits them.
// PAUSE-1 (owner-accepted unified plan 05.12.2026, §4): a paused PR (a draft, or the `st: tạm dừng`
// label the tick gives every draft) keeps its draft, label and holds but takes no doing or review
// slot of its lane, unless a session holds a live claim on it (then it is being worked). #975 held
// the 7-week slot as a paused draft and no plan item could start.
export const pausedLabel = statusLabels.paused[0];
export const isPaused = (pr, claimed = new Set()) => (pr.isDraft || labelled(pr, pausedLabel)) && !claimed.has(String(pr.number));
// The one set of PRs both counts read: the lane WIP (wipCount) and the host admission (liveJobs).
// Codex auto-1 on #1066: admission once counted paused PRs the lanes skipped (review 2/2, no top-up).
// #1418: `exempt` lists PR numbers the ceiling does not count (idle, or with no reviewer: collab-idle.mjs).
export const countedWork = (prs = [], claimed = [], exempt = []) => { const held = new Set(claimed.map(String)); const skip = new Set(exempt.map(Number)); return prs.filter(pr => agentWork(pr) && !isPaused(pr, held) && !skip.has(Number(pr.number))); };
export function wipCount(prs = [], turns = [], { plan7wPrs = [], claimed = [], exempt = [] } = {}) {
  const next = new Map(turns.map(t => [t.number, t.turn]));
  const count = list => { const inReview = list.filter(pr => !pr.isDraft && machine.has(next.get(pr.number))).length; return { inProgress: list.length - inReview, inReview }; };
  const work = countedWork(prs, claimed, exempt);
  return { ...count(work), lanes: Object.fromEntries(lanes.map(lane => [lane, count(work.filter(pr => laneOf(pr, plan7wPrs) === lane))])) };
}

const roomFor = ({ inProgress, inReview }, limit = wipLimit) => inProgress < limit.inProgress && inReview <= limit.inReview;
// Each lane tops up on its own: a new task opens in a lane when nothing of that lane is in progress
// and its review has room, whatever the other lane holds. `topUpLanes` says where (7-week first).
// BT1 step 0 (Codex r1 on #978): while the open queue drains (`drain.on`, from `drainState` of the open
// PRs) no lane may start a backlog task, whatever room it has. Incidents and safety issues are not
// backlog top-ups: they reach the day's list through `workUnits`.
export function queueTopUp(count, { drain = null } = {}) {
  const { inProgress, inReview } = count;
  const held = Boolean(drain?.on);
  const room = (c, limit) => !held && roomFor(c, limit);
  const extra = drain ? { drain } : {};
  if (!count.lanes) { const topUp = room(count); return { topUp, topUpCount: topUp ? 1 : 0, inProgress, inReview, buffer: inProgress + inReview, ...extra }; }
  // #1498: `slots` = how many new tasks the lane may open now (its WIP limit minus what is in progress), so a reader
  // that fills the room (the autopilot's sub-sessions) needs no limits of its own.
  const byLane = Object.fromEntries(lanes.map(lane => { const c = count.lanes[lane] ?? { inProgress: 0, inReview: 0 }; const open = room(c, laneWip[lane]); return [lane, { ...c, topUp: open, slots: open ? laneWip[lane].inProgress - c.inProgress : 0 }]; }));
  const topUpLanes = lanes.filter(lane => byLane[lane].topUp);
  return { topUp: topUpLanes.length > 0, topUpCount: topUpLanes.length, topUpLanes, inProgress, inReview, buffer: inProgress + inReview, lanes: byLane, ...extra };
}

export const flowPath = (date, dir = join(stateDir, 'beats')) => join(dir, `flow-${date}.json`);

// Minutes a day with zero actionable PRs: the time since the previous sample counts as empty
// when that sample saw none (it held until now).
export function recordFlow(actionable, { dir, nowMs = Date.now() } = {}) {
  const date = vnNow(new Date(nowMs)).date;
  const path = flowPath(date, dir);
  const day = readJson(path, { date, emptyMinutes: 0, samples: 0 });
  if (day.lastAt && day.lastActionable === 0) {
    day.emptyMinutes += Math.max(0, Math.min(maxSampleMinutes, Math.round((nowMs - day.lastAt) / 60000)));
  }
  const next = { ...day, samples: day.samples + 1, lastAt: nowMs, lastActionable: actionable };
  writeJson(path, next);
  return next;
}

export const renderFlow = day => `Hàng chờ trống hôm nay: ${day?.emptyMinutes ?? 0} phút (không có PR nào để máy làm).`;

// The one call collab-turn makes for the tick (#253), --status and --report: WIP, top-up and today's flow metric.
// `actionable` counts PRs the machine can work on now (check, review, merge).
const laneName = { plan7w: 'Làn kế hoạch 7 tuần', daily: 'Làn Daily (thử 18–19.11)', process: 'Làn quy trình' };
// #949 r2 (C6): the host gate counts live implementation jobs, not the PR inventory. A PR is a live
// job while a session holds its claim (collab-pr-claim.mjs: one session per PR, taken under the PR's
// lock) and the machine does not have its next move. Twenty unclaimed fix PRs are a backlog that the
// lanes' WIP 1 + 1 already sees; they do not fill the three developer slots.
export function liveJobs(prs = [], turns = [], claimed = [], exempt = []) {
  const next = new Map(turns.map(t => [t.number, t.turn]));
  const held = new Set(claimed.map(Number));
  const work = countedWork(prs, claimed, exempt);
  const reviewing = pr => !pr.isDraft && machine.has(next.get(pr.number));
  return { inProgress: work.filter(pr => held.has(pr.number) && !reviewing(pr)).length, inReview: work.filter(reviewing).length };
}

// #949 r1 (C5): one admitted view of the queue for every reader (the tick's saved queue, --status,
// the lane lines). Host backpressure (collab-writer.mjs admit: 3 in progress, 2 waiting for review)
// caps what the lanes would open, and nothing opens from lastStartAt on (`late`). `live` is
// liveJobs(); without it nothing is counted as a live job.
export function admittedView(queue, { late = false, live = { inProgress: 0, inReview: queue.inReview ?? 0 } } = {}) {
  const gate = admit(live);
  const room = late ? 0 : gate.room;
  const topUpLanes = (queue.topUpLanes ?? []).slice(0, room);
  // The host room is shared by the lanes in order (7-week first): a lane's slots are what is left of it.
  let hostLeft = room;
  const lanesNow = queue.lanes ? Object.fromEntries(Object.entries(queue.lanes).map(([k, c]) => {
    const on = Boolean(c.topUp) && topUpLanes.includes(k);
    const slots = on ? Math.min(c.slots ?? 1, hostLeft) : 0;
    hostLeft -= slots;
    return [k, { ...c, topUp: on, slots }];
  })) : null;
  const topUp = Boolean(queue.topUp) && room > 0 && (queue.lanes ? topUpLanes.length > 0 : true);
  return { ...queue, topUp, topUpCount: topUp ? Math.min(queue.topUpCount ?? 0, room) : 0, topUpLanes, lanes: lanesNow, liveJobs: live.inProgress, backpressure: late ? [...gate.reasons, 'đã qua giờ mở việc mới'] : gate.reasons };
}
// BT1 step 0 (#978): the drain of the open queue is part of the same admitted view. While it is on
// queueTopUp opens no lane, so the host gate has nothing left to admit; `drain` says why.
export const admittedQueue = (prs, turns, { plan7wPrs = [], late = false, claimed = [], exempt = [] } = {}) => admittedView(queueTopUp(wipCount(prs, turns, { plan7wPrs, claimed, exempt }), { drain: drainState(prs) }), { late, live: liveJobs(prs, turns, claimed, exempt) });

// The limit each lane line shows: the 7-week lane's own six; the paused process lane keeps its old 1 + 1 text.
const shown = lane => (lane === 'process' ? wipLimit : laneWip[lane]);
export function bufferStatus(prs, turns = [], options = {}) {
  const queue = admittedQueue(prs, turns, { plan7wPrs: options.plan7wPrs ?? [], late: options.late ?? false, claimed: options.claimed ?? [], exempt: options.exempt ?? [] });
  const day = recordFlow(turns.filter(t => machine.has(t.turn)).length, options);
  const laneLines = lanes.map(lane => { const c = queue.lanes?.[lane] ?? { inProgress: 0, inReview: 0, topUp: false }; return `${laneName[lane]}: đang làm ${c.inProgress}/${shown(lane).inProgress}, chờ review ${c.inReview}/${shown(lane).inReview}; ${c.topUp ? 'có thể mở 1 việc mới' : 'chưa mở việc mới'}.`; });
  const drainLines = queue.drain?.on ? [`Không làn nào mở việc mới: ${drainReason(queue.drain)}; chỉ làm việc đang dở, sự cố và an toàn.`] : [];
  const gate = queue.backpressure?.length ? [`Máy đang đầy, chưa mở việc mới: ${queue.backpressure.join(', ')}.`] : [];
  return { queue, day, lines: [...laneLines, ...drainLines, ...gate, renderFlow(day)] };
}
