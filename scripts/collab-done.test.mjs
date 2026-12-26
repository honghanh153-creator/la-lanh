// #1420 (G6, owner 26.12.2026): "việc xong" on the goal of ten a day. Synthetic numbers and bodies only.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { collect, renderSnapshot } from './collab-snapshot.mjs';
import { countDone, dailyGoal, renderDone, reportLike } from './collab-done.mjs';
import { renderPlan } from './collab-plan.mjs';

const date = '2026-12-26';
const T = '2026-12-26T03:00:00Z';
const at = new Date('2026-12-26T10:00:00Z');
const pr = (number, body, extra = {}) => ({ number, title: `feat(ops): việc ${number}`, mergedAt: T, body, labels: [], ...extra });
const body = (item, ac = 'AC1') => `Việc: #${item}\nTiêu chí đạt: ${ac}\n`;
// Evidence is injected: the PR numbers that carry Codex's APPROVE at the merged head.
const approved = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
const reviewed = view => approved.has(view.number);
const evidence = number => ({ number });
const issue = { body: '## Tiêu chí đạt\n\n- AC1 một\n- AC2 hai\n', labels: [{ name: 'ke-hoach-7-tuan' }] };
const daily = { labels: [{ name: 'daily-lane' }] }; // a PR of the Daily lane, not the process lane
const count = (merged, extra = {}) => countDone({ date, at, merged, evidence, reviewed, itemInfo: () => ({ ...issue, prs: [] }), ...extra });

test('#1420: an item is done by a merged PR that names it, claims a criterion and has the review proof', () => {
  const d = count([pr(1, body(11)), pr(2, body(12, 'AC1, AC2'))]);
  assert.deepEqual([d.count, d.goal], [2, dailyGoal]);
  assert.deepEqual(d.items, [{ item: 11, prs: [1] }, { item: 12, prs: [2] }]);
  assert.equal(dailyGoal, 10);
});

test('#1420: two PRs for one item count once; the day is the Vietnam day up to the cut-off', () => {
  const d = count([pr(1, body(11)), pr(2, body(11, 'AC2')),
    pr(3, body(13), { mergedAt: '2026-12-25T16:30:00Z' }), // 23:30 on the 25th in Vietnam
    pr(4, body(14), { mergedAt: '2026-12-26T11:00:00Z' }), // after the cut-off
    pr(5, body(15), { mergedAt: '2026-12-25T17:30:00Z' })]); // 00:30 on the 26th
  assert.deepEqual(d.items, [{ item: 15, prs: [5] }, { item: 11, prs: [1, 2] }]);
  assert.equal(d.count, 2);
});

test('#1420: no item, no criterion, no review proof, or a report is not counted, and the line says why', () => {
  const merged = [
    pr(1, 'không ghi việc', daily),
    pr(2, 'Việc: #12\nTiêu chí đạt: (chưa)', daily),
    pr(3, body(13), { title: 'docs(review): 25.12 retro of the auto loop' }),
    pr(4, body(14), { labels: [{ name: 'report' }] }),
    pr(5, body(15), { title: 'docs(registry): r40' }),
    pr(99, body(16)), // merged without Codex's APPROVE at its head
    pr(6, body(17)),
  ];
  const d = count(merged);
  assert.deepEqual(d.items, [{ item: 17, prs: [6] }]);
  assert.deepEqual(d.skipped, { report: [3, 4, 5], noItem: [1], noCriteria: [2], noEvidence: [99] });
  const text = renderDone(d);
  assert.match(text, /^Việc xong hôm nay: 1\/10 \(còn 9\)/);
  assert.match(text, /Không tính: 1 PR chưa ghi việc \(#1\); 1 PR chưa ghi tiêu chí \(#2\); 1 PR chưa có Codex APPROVE ở head đã gộp \(#99\)\./);
  assert.ok(reportLike({ title: 'docs(review): x' }) && !reportLike({ title: 'feat(ops): đếm việc' }) && !reportLike({ title: 'fix(web): docs link' }));
});

test('#1420: plan items closed in full that day are counted on their own line, not mixed into the done count', () => {
  const info = n => (n === 11
    ? { ...issue, prs: [{ number: 1, mergedAt: T, body: body(11, 'AC1, AC2') }] }
    : { ...issue, labels: [], prs: [{ number: 2, mergedAt: T, body: body(12, 'AC1, AC2') }] });
  const d = count([pr(1, body(11, 'AC1, AC2')), pr(2, body(12, 'AC1, AC2'), daily), pr(3, body(13))], { itemInfo: n => (n === 13 ? { ...issue, prs: [{ number: 3, mergedAt: T, body: body(13) }] } : info(n)) });
  assert.equal(d.count, 3, 'every item with a finished PR is done');
  assert.deepEqual(d.closed, [11], '#11 is a plan item with every criterion met; #12 is not a plan item; #13 has AC2 left');
  const text = renderDone(d);
  assert.match(text, /Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 1 \(#11\)\./);
  // A plan item met on an earlier day is not closed again today.
  const early = count([pr(1, body(11, 'AC1, AC2'))], { itemInfo: () => ({ ...issue, prs: [{ number: 9, mergedAt: '2026-12-24T03:00:00Z', body: body(11, 'AC1, AC2') }] }) });
  assert.deepEqual(early.closed, []);
});

test('#1420: the snapshot prints the count, an unreadable source is unmeasured, never 0/10', () => {
  const base = { base: () => 'c'.repeat(40), merged: () => [], openPrs: () => [], alerts: () => [], day: () => ({ codexRuns: 1, failures: 0, plannedItems: [] }), lessons: () => 'Lời hứa sửa quy trình: 1/2.', work: () => ({ picked: 0, finished: [], open: [], unlinked: [] }) };
  const ok = collect({ date, slot: '14', clock: () => at, ...base, done: () => count([pr(1, body(11))]) });
  assert.equal(ok.done.count, 1);
  assert.ok(renderSnapshot(ok).some(l => /^- Việc xong hôm nay: 1\/10 /.test(l)));
  const broken = collect({ date, slot: '14', clock: () => at, ...base, done: () => { throw new Error('gh: timeout'); } });
  assert.equal(broken.done, null);
  const lines = renderSnapshot(broken).join('\n');
  assert.match(lines, /Việc xong hôm nay: chưa đo được \(gh: timeout\)\./);
  assert.doesNotMatch(lines, /xong hôm nay: 0\/10/);
  assert.ok(!renderSnapshot(collect({ date, slot: '14', clock: () => at, ...base })).some(l => /Việc xong hôm nay/.test(l)), 'a caller with no done source prints nothing');
});

test('#1420: the plan states the goal of ten and where the number x/10 is read', () => {
  const text = renderPlan({ date, hour: 6, minute: 50 }, [], { codexLeft: 80, cap: 80 });
  assert.match(text, /Mục tiêu hôm nay: xong 10 việc/);
  assert.match(text, /Số đã xong x\/10 nằm trong báo cáo buổi sáng, 14h và 22h\./);
});

test('#1420: the real source reads the day\'s merged PRs with their bodies, asks for proof only of the candidates, and a full page is unmeasured', async () => {
  const { realSources } = await import('./collab-snapshot.mjs');
  const calls = [];
  const full = Array.from({ length: 300 }, (_, i) => pr(1000 + i, 'x'));
  const gh = list => ({ json(args) { calls.push(args); if (args[0] === 'issue') return { ...issue }; return args[0] === 'pr' && args[1] === 'list' ? list : { number: 1, state: 'OPEN', comments: [] }; } });
  assert.throws(() => realSources(gh(full), date).done(at), /danh sách đủ 300 PR/);
  calls.length = 0;
  const d = realSources(gh([pr(1, body(11)), pr(2, 'không ghi việc', daily), pr(3, body(13), { title: 'docs(review): retro' })]), date).done(at);
  const listing = calls.find(a => a[1] === 'list');
  assert.match(listing[listing.indexOf('--json') + 1], /body,labels/);
  assert.deepEqual(calls.filter(a => a[0] === 'pr' && a[1] === 'view').map(a => a[2]), ['1'], 'only #1 is a candidate: #2 has no item, #3 is a retro');
  assert.deepEqual([d.count, d.skipped.noEvidence], [0, [1]], 'a PR that is not merged with Codex APPROVE is not counted');
});

test('#1420: a PR of the process lane is not an item; it is counted on its own line, a plan item or a Daily PR still counts', () => {
  const procInfo = n => (n === 11 ? { ...issue, prs: [] } : { body: issue.body, labels: [], prs: [] });
  const merged = [
    pr(1, body(11)), // no lane label, but its task issue is a 7-week plan item: counts
    pr(2, body(12)), // no lane label, task issue is not a plan item: process lane
    pr(3, 'không ghi việc'), // no item and no lane label: process lane
    pr(4, body(14), { labels: [{ name: 'area:ops' }] }), // area:ops, task issue not a plan item: process lane
    pr(5, body(15), daily), // the Daily lane counts
    pr(6, body(16), { labels: [{ name: 'ke-hoach-7-tuan' }] }), // the plan lane counts by its own label
  ];
  const d = count(merged, { itemInfo: n => ({ ...procInfo(n), prs: [] }) });
  assert.deepEqual(d.items.map(i => i.item), [11, 15, 16]);
  assert.deepEqual(d.process, [2, 3, 4]);
  assert.equal(d.count, 3);
  const text = renderDone(d);
  assert.match(text, /^Việc xong hôm nay: 3\/10 /);
  assert.match(text, /PR quy trình gộp hôm nay: 3 \(#2, #3, #4\), không tính vào số việc xong\./);
  assert.match(renderDone(count([])), /PR quy trình gộp hôm nay: 0, không tính/);
  assert.deepEqual(d.skipped.noItem, [], 'a process PR with no item is not reported twice');
});
