import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { admittedQueue, bufferStatus, flowPath, laneWip, liveJobs, queueTopUp, readyBuffer, recordFlow, renderFlow, wipCount, wipLimit } from './collab-buffer.mjs';

const pr = (n, extra = {}) => ({ number: n, author: { login: 'honghanh153-creator' }, isCrossRepository: false, baseRefName: 'collab/integration', headRefName: `agent/claude/t${n}`, isDraft: false, labels: [], ...extra });

test('buffer counts open agent PRs into integration, not draft or needs-owner', () => {
  const prs = [pr(1), pr(2, { isDraft: true }), pr(3, { labels: [{ name: 'needs-owner' }] }), pr(4, { baseRefName: 'main' }), pr(5, { headRefName: 'feature/x' }), pr(6, { isCrossRepository: true }), pr(7)];
  assert.equal(readyBuffer(prs), 2);
});

// Owner 12.11.2026: no PR quota. WIP 1 + 1: a new Claude task opens only when nothing is in
// progress and at most one PR waits in review, so finished work beats a count of open PRs.
test('WIP 1 + 1: a new task only when nothing is in progress and at most one is in review', () => {
  assert.deepEqual(wipLimit, { inProgress: 1, inReview: 1 });
  assert.deepEqual(queueTopUp({ inProgress: 0, inReview: 0 }), { topUp: true, topUpCount: 1, inProgress: 0, inReview: 0, buffer: 0 });
  assert.equal(queueTopUp({ inProgress: 0, inReview: 1 }).topUp, true, 'one in review: Claude may start the second slot');
  assert.equal(queueTopUp({ inProgress: 1, inReview: 1 }).topUp, false, '1 in progress and 1 in review: wait');
  assert.equal(queueTopUp({ inProgress: 1, inReview: 0 }).topUp, false, 'one task in progress already fills the slot');
  assert.equal(queueTopUp({ inProgress: 0, inReview: 2 }).topUp, false, 'review is full: finish before starting');
  assert.equal(queueTopUp({ inProgress: 0, inReview: 0 }).topUpCount, 1, 'never more than one new task at a time');
});

test('WIP counts open agent PRs: machine turns are in review, the rest are in progress', () => {
  const prs = [pr(1), pr(2), pr(3, { isDraft: true }), pr(4, { labels: [{ name: 'needs-owner' }] }), pr(5, { headRefName: 'feature/x' }), pr(6)];
  const turns = [{ number: 1, turn: 'codex-review' }, { number: 2, turn: 'claude-fix' }, { number: 3, turn: 'hold' }, { number: 4, turn: 'hold' }, { number: 5, turn: 'merge' }, { number: 6, turn: 'merge' }];
  const count = wipCount(prs, turns);
  // PAUSE-1: the unclaimed draft #3 is paused and no longer counts as in progress.
  assert.deepEqual([count.inProgress, count.inReview], [1, 2], 'needs-owner waits on the owner, an owner branch is not agent work, a paused draft takes no slot');
  assert.equal(readyBuffer(prs), 3, 'the old readiness count still skips draft and needs-owner');
});

test('flow metric adds the minutes since the last sample while no PR was actionable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const t0 = Date.parse('2026-11-05T03:00:00Z');
  recordFlow(0, { dir, nowMs: t0 });
  recordFlow(2, { dir, nowMs: t0 + 10 * 60000 });
  recordFlow(0, { dir, nowMs: t0 + 20 * 60000 });
  const day = recordFlow(0, { dir, nowMs: t0 + 25 * 60000 });
  assert.equal(day.emptyMinutes, 15);
  // A gap longer than 15 minutes (Mac asleep) counts only 15.
  assert.equal(recordFlow(0, { dir, nowMs: t0 + 125 * 60000 }).emptyMinutes, 30);
  assert.equal(JSON.parse(readFileSync(flowPath('2026-11-05', dir), 'utf8')).emptyMinutes, 30);
  assert.match(renderFlow(day), /15 phút/);
});

test('bufferStatus is the one call collab-turn makes for the tick, --status and --report', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const out = bufferStatus([pr(1)], [{ number: 1, turn: 'claude-fix' }], { dir, nowMs: Date.parse('2026-11-05T03:00:00Z') });
  // Owner 16.11: one process task in progress fills the process lane only; the 7-week lane may start.
  assert.deepEqual([out.queue.topUp, out.queue.topUpCount, out.queue.topUpLanes, out.queue.inProgress, out.queue.buffer], [true, 2, ['plan7w', 'daily'], 1, 1]);
  assert.equal(out.day.lastActionable, 0);
  assert.match(out.lines[0], /^Làn kế hoạch 7 tuần: đang làm 0\/6, chờ review 0\/6; có thể mở 1 việc mới\.$/);
  assert.match(out.lines[1], /^Làn Daily \(thử 18–19\.11\): đang làm 0\/1, chờ review 0\/1; có thể mở 1 việc mới\.$/);
  assert.match(out.lines[2], /^Làn quy trình: đang làm 1\/1, chờ review 0\/1; chưa mở việc mới\.$/);
  const turn = readFileSync(new URL('./collab-turn.mjs', import.meta.url), 'utf8');
  assert.equal((turn.match(/bufferStatus\(/g) ?? []).length, 3, 'tick (#253), --status, --report');
});

// BT1 step 0, Codex r1 on #978: the drain hold also closes the backlog top-up, not only the day's list.
test('drain: with 15 open PRs no lane tops up, whatever room it has; below 15 the lanes open again', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const open = n => Array.from({ length: n }, (_, i) => pr(500 + i, { headRefName: `feature/x${i}` }));
  const held = queueTopUp(wipCount([], [], {}), { drain: { on: true, open: 15, at: 15 } });
  assert.deepEqual([held.topUp, held.topUpCount, held.topUpLanes], [false, 0, []]);
  assert.deepEqual(Object.values(held.lanes).map(l => l.topUp), [false, false, false]);
  assert.deepEqual(held.drain, { on: true, open: 15, at: 15 });
  assert.equal(queueTopUp({ inProgress: 0, inReview: 0 }, { drain: { on: true, open: 20, at: 15 } }).topUp, false);
  // bufferStatus reads the drain from the open PRs it is given: every WIP lane is empty here.
  const busy = bufferStatus(open(15), [], { dir, nowMs: Date.parse('2026-11-29T03:00:00Z') });
  assert.deepEqual([busy.queue.topUp, busy.queue.topUpCount, busy.queue.topUpLanes], [false, 0, []]);
  assert.match(busy.lines[0], /chưa mở việc mới\.$/);
  assert.match(busy.lines[3], /^Không làn nào mở việc mới: đang dọn PR mở \(15 PR máy làm tiếp được ≥ 15\)/);
  const calm = bufferStatus(open(14), [], { dir, nowMs: Date.parse('2026-11-29T03:10:00Z') });
  assert.deepEqual(calm.queue.topUpLanes, ['plan7w', 'daily'], 'the process lane is paused for new tasks (owner 10.12)');
  assert.equal(calm.queue.drain.on, false);
  assert.equal(calm.lines.length, 4, 'no drain line below the threshold');
});

// Owner 16.11.2026 (5-fix package item 5): the lanes run in parallel, each with its own limit.
// Owner 10.12.2026: the 7-week lane ran three lines (3 + 3); owner 26.12.2026 (#1418): six (6 + 6). The process lane opens no new task.
test('lanes: 7-week 6 + 6, Daily 1 + 1, process paused; each tops up on its own, 7-week first', () => {
  assert.deepEqual(laneWip, { plan7w: { inProgress: 6, inReview: 6 }, daily: { inProgress: 1, inReview: 1 }, process: { inProgress: 0, inReview: 1 } });
  const plan = [{ name: 'ke-hoach-7-tuan' }];
  const prs = [pr(11, { labels: plan }), pr(12), pr(13), pr(14)];
  const turns = [{ number: 11, turn: 'claude-fix' }, { number: 12, turn: 'claude-fix' }, { number: 13, turn: 'codex-review' }, { number: 14, turn: 'claude-check' }];
  // #14 is a picked 7-week item without the label yet: it counts in the 7-week lane.
  const count = wipCount(prs, turns, { plan7wPrs: [14] });
  assert.deepEqual(count.lanes, { plan7w: { inProgress: 1, inReview: 1 }, daily: { inProgress: 0, inReview: 0 }, process: { inProgress: 1, inReview: 1 } });
  assert.deepEqual([count.inProgress, count.inReview], [2, 2], 'the totals the WIP metric reads are unchanged');
  const full = queueTopUp(count);
  assert.deepEqual([full.topUp, full.topUpLanes], [true, ['plan7w', 'daily']], 'one 7-week line busy: two more may start; the process lane is paused');
  // The process lane finishes its task; it still opens nothing new.
  const one = queueTopUp(wipCount([pr(11, { labels: plan }), pr(13), pr(14)], turns, { plan7wPrs: [14] }));
  assert.deepEqual([one.topUp, one.topUpCount, one.topUpLanes], [true, 2, ['plan7w', 'daily']]);
  // All empty: the 7-week lane first, then Daily; the process lane stays paused.
  const both = queueTopUp(wipCount([], [], {}));
  assert.deepEqual([both.topUpCount, both.topUpLanes], [2, ['plan7w', 'daily']]);
  // Six 7-week lines in progress fill the lane (#1418); five leave room for the sixth.
  const sixPrs = n => Array.from({ length: n }, (_, i) => pr(21 + i, { labels: plan }));
  const six = queueTopUp(wipCount(sixPrs(6), [], {}));
  assert.deepEqual([six.lanes.plan7w.inProgress, six.lanes.plan7w.topUp], [6, false]);
  const five = queueTopUp(wipCount(sixPrs(5), [], {}));
  assert.equal(five.lanes.plan7w.topUp, true, 'five lines in progress: the sixth may start');
  // A busy process lane never blocks the 7-week lane.
  const busy = queueTopUp(wipCount([pr(12), pr(13)], turns));
  assert.deepEqual(busy.topUpLanes, ['plan7w', 'daily']);
});

test('review 16.11: a persona-fix PR is plan-lane work', () => {
  const count = wipCount([pr(31, { labels: [{ name: 'persona-fix' }] })], [{ number: 31, turn: 'claude-fix' }]);
  assert.deepEqual(count.lanes, { plan7w: { inProgress: 1, inReview: 0 }, daily: { inProgress: 0, inReview: 0 }, process: { inProgress: 0, inReview: 0 } });
});

test('trial 18–19.11 (owner 17.11): a daily-lane PR runs in its own lane, after the 7-week plan', () => {
  const daily = [{ name: 'daily-lane' }];
  const count = wipCount([pr(41, { labels: daily }), pr(42, { labels: [{ name: 'ke-hoach-7-tuan' }, { name: 'daily-lane' }] })], [{ number: 41, turn: 'claude-fix' }, { number: 42, turn: 'codex-review' }]);
  assert.deepEqual(count.lanes, { plan7w: { inProgress: 0, inReview: 1 }, daily: { inProgress: 1, inReview: 0 }, process: { inProgress: 0, inReview: 0 } }, 'the 7-week label wins over daily');
  assert.deepEqual(queueTopUp(count).topUpLanes, ['plan7w'], 'the Daily lane is busy and the process lane is paused; the 7-week lane may start');
});

// #949 r1 (C5): --status and --report show the admitted view the tick uses: lanes never say
// "có thể mở" past the host limits, and the reason is one plain line.
test('bufferStatus shows the admitted lanes and why the host opens nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const nowMs = Date.parse('2026-11-05T03:00:00Z');
  const late = bufferStatus([pr(1)], [{ number: 1, turn: 'claude-fix' }], { dir, nowMs, late: true });
  assert.deepEqual([late.queue.topUp, late.queue.topUpCount, late.queue.topUpLanes], [false, 0, []]);
  assert.ok(late.lines.slice(0, 3).every(l => /chưa mở việc mới\.$/.test(l)), 'no lane opens after lastStartAt');
  assert.ok(late.lines.some(l => /^Máy đang đầy, chưa mở việc mới: .*đã qua giờ mở việc mới/.test(l)));
  // #1418: six PRs may wait in review; three no longer fill the host.
  const three = bufferStatus([pr(1), pr(2), pr(3)], [1, 2, 3].map(number => ({ number, turn: 'codex-review' })), { dir, nowMs });
  assert.equal(three.queue.backpressure.length, 0, 'three waiting for review leave the host open');
  const sixIds = [1, 2, 3, 4, 5, 6];
  const full = bufferStatus(sixIds.map(n => pr(n)), sixIds.map(number => ({ number, turn: 'codex-review' })), { dir, nowMs });
  assert.equal(full.queue.topUp, false);
  assert.ok(full.lines.some(l => /^Máy đang đầy, chưa mở việc mới: .*chờ review 6\/6/.test(l)));
});

// #949 r2 (C6): host backpressure counts live jobs (a claimed PR not in machine review), not every
// open PR. A large unclaimed backlog with idle workers must still let the empty plan lane open.
test('C6: a big unclaimed backlog does not fill the host gate; claimed PRs do', () => {
  // 14 open PRs: one under the BT1 drain (#978, 15 open PRs), so this proves the host gate alone.
  const daily = Array.from({ length: 4 }, (_, i) => pr(100 + i, { labels: [{ name: 'daily-lane' }] }));
  const proc = Array.from({ length: 10 }, (_, i) => pr(200 + i));
  const prs = [...daily, ...proc];
  const turns = prs.map(p => ({ number: p.number, turn: 'claude-fix' }));
  assert.deepEqual(liveJobs(prs, turns, []), { inProgress: 0, inReview: 0 });
  const idle = admittedQueue(prs, turns, { claimed: [] });
  assert.equal(idle.lanes.plan7w.topUp, true, 'plan lane is empty: it may open one');
  assert.deepEqual(idle.backpressure, [], 'no live job: no host backpressure');
  assert.equal(idle.liveJobs, 0);
  const busy = admittedQueue(prs, turns, { claimed: ['100', '200', '201'] });
  assert.equal(busy.liveJobs, 3, 'claimed PRs count as live jobs');
  assert.equal(busy.topUp, false, '3 live jobs fill the host gate');
  assert.ok(busy.backpressure.length > 0);
  const reviewing = liveJobs(prs, prs.map(p => ({ number: p.number, turn: p.number === 100 ? 'codex-review' : 'claude-fix' })), ['100']);
  assert.deepEqual(reviewing, { inProgress: 0, inReview: 1 }, 'a claimed PR in machine review counts once, as review');
  // With one more open PR the drain holds every lane, and it is the drain that says why, not the host gate.
  const more = [...prs, pr(300)];
  const drained = admittedQueue(more, more.map(p => ({ number: p.number, turn: 'claude-fix' })), { claimed: [] });
  assert.deepEqual([drained.topUp, drained.topUpLanes, drained.lanes.plan7w.topUp, drained.drain.on], [false, [], false, true]);
  assert.deepEqual(drained.backpressure, [], 'the drain is not host backpressure');
});

// PAUSE-1 (owner-accepted unified plan 05.12, §4): a paused PR keeps its draft, its label and every
// hold, but it does not take the doing or review slot of its lane. #975 (draft, `st: tạm dừng`, 7-week
// label) held the 7-week slot, so none of the day's five plan items could start (#950 first in line).
// A paused PR a session holds a live claim on is being worked, so it still counts.
test('PAUSE-1: a paused PR (draft or st: tạm dừng) with no live claim does not take its lane slot', () => {
  const plan = [{ name: 'ke-hoach-7-tuan' }];
  const paused = pr(975, { isDraft: true, labels: [...plan, { name: 'st: tạm dừng' }], headRefName: 'agent/codex/951-crisis-guard-inventory' });
  const turns = [{ number: 975, turn: 'hold', reason: 'draft' }];
  const count = wipCount([paused], turns, { claimed: [] });
  assert.deepEqual(count.lanes.plan7w, { inProgress: 0, inReview: 0 }, 'paused does not occupy 1/1');
  assert.equal(queueTopUp(count).lanes.plan7w.topUp, true, 'the 7-week lane may open its first item');
  const queue = admittedQueue([paused], turns, { plan7wPrs: [], claimed: [] });
  assert.ok(queue.topUpLanes.includes('plan7w'), 'the tick’s admitted view opens the 7-week lane');
  // Label alone (draft already lifted, label lagging one tick) is paused too; a non-draft with no label is work.
  assert.equal(wipCount([pr(976, { labels: [...plan, { name: 'st: tạm dừng' }] })], [], {}).lanes.plan7w.inProgress, 0);
  assert.equal(wipCount([pr(977, { labels: plan })], [], {}).lanes.plan7w.inProgress, 1);
  // A live claim means a session is working the draft: it keeps the slot.
  assert.equal(wipCount([paused], turns, { claimed: ['975'] }).lanes.plan7w.inProgress, 1);
  assert.equal(admittedQueue([paused], turns, { claimed: ['975'] }).lanes.plan7w.inProgress, 1, 'the claimed draft takes one of the three lines');
  // Nothing is removed: the PR keeps its draft and labels (the count reads, it never edits).
  assert.equal(paused.isDraft, true);
  assert.deepEqual(paused.labels.map(l => l.name), ['ke-hoach-7-tuan', 'st: tạm dừng']);
});

// Codex auto-1 on #1066 (P2): the host admission (liveJobs) must use the same paused rule as the lane
// counts. Two unclaimed, non-draft PRs with the paused label and machine turns showed review 0 in the
// lanes but review 2/2 in admission, which turned every top-up off.
test('PAUSE-1 admission: paused PRs with machine turns take no host review slot; a live claim still counts', () => {
  const paused = n => pr(n, { labels: [{ name: 'st: tạm dừng' }] });
  const prs = [paused(981), paused(982)];
  const turns = [{ number: 981, turn: 'codex-review' }, { number: 982, turn: 'merge' }];
  const queue = admittedQueue(prs, turns, { claimed: [] });
  assert.deepEqual([queue.inProgress, queue.inReview], [0, 0], 'lane counts: nothing in progress or review');
  assert.deepEqual(liveJobs(prs, turns, []), { inProgress: 0, inReview: 0 }, 'admission counts the same way');
  assert.deepEqual(queue.backpressure, [], 'admission does not report review 2/2');
  assert.equal(queue.topUp, true, 'top-up is allowed');
  // A session holding a live claim on a paused PR is working it: admission counts it again.
  const held = admittedQueue([paused(983)], [{ number: 983, turn: 'claude-fix' }], { claimed: ['983'] });
  assert.equal(held.liveJobs, 1, 'a real live claim still counts as a live job');
  assert.equal(held.lanes.process.inProgress, 1);
});

// #1498: each lane says how many tasks it may open now, so the autopilot fills the room with sub-sessions
// without knowing the limits itself.
test('#1498: every lane reports its free slots, the 7-week lane first, capped by the host room', () => {
  const idle = admittedQueue([], [], { claimed: [] });
  assert.equal(idle.lanes.plan7w.slots, laneWip.plan7w.inProgress, 'an empty 7-week lane opens its whole WIP limit');
  assert.equal(idle.lanes.process.slots, 0, 'the process lane opens nothing');
  const one = pr(701, { labels: [{ name: 'ke-hoach-7-tuan' }] });
  const work = admittedQueue([one], [{ number: 701, turn: 'claude-fix' }], { plan7wPrs: [701], claimed: ['701'] });
  assert.equal(work.lanes.plan7w.slots, laneWip.plan7w.inProgress - 1, 'one task in progress takes one slot');
  assert.equal(idle.lanes.plan7w.topUp, idle.lanes.plan7w.slots > 0, 'topUp and slots agree');
  const late = admittedQueue([], [], { claimed: [], late: true });
  assert.equal(late.lanes.plan7w.slots, 0, 'nothing opens from the last start time on');
  const sum = Object.values(idle.lanes).reduce((n, lane) => n + lane.slots, 0);
  assert.ok(sum <= 3, `lanes together never pass the host room (${sum})`);
});
