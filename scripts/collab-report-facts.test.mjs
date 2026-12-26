import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { lmsActivity, planWeeks, readActivity, renderLms, renderPlanWeeks } from './collab-report-facts.mjs';

// 21.12.2026: six plan issues closed at 19:55-19:56 (Vietnam time). The 22:00 report said "Tuần 3 đóng thêm 1" and
// counted weeks 1 and 2 by hand from the titles (8/15 and 6/21; the machine count is 10/15 and 9/18).
const closed = (number, title, closedAt = '2026-12-21T12:55:55Z', extra = {}) => ({ number, title, state: 'CLOSED', stateReason: 'COMPLETED', closedAt, ...extra });
const open = (number, title) => ({ number, title, state: 'OPEN', stateReason: null, closedAt: null });
const issues = [
  closed(693, 'Chạy nền tuần 1 · Danh sách lằn ranh đỏ cho bài Học'),
  closed(694, 'Chạy nền tuần 1 · Bài đầu nhóm "bài khớp ba lô"'),
  closed(704, 'Tuần 2 · Nội dung sinh viên'),
  closed(709, 'Tuần 2 · Góc Tiền bạc: quyết định kiến trúc'),
  closed(711, 'Tuần 2 · Góc Tiền bạc: API'),
  closed(1116, 'Tuần 3 · Không có giờ sinh'),
  closed(500, 'Tuần 1 · Nền an toàn', '2026-12-10T05:00:00Z'),
  open(706, 'Tuần 2 · Chip "Mình đang…"'),
  open(1113, 'Tuần 3 · Hợp đồng Note Tuần'),
  open(1343, 'Ngày chỉ đọc: khối việc nhỏ'),
  closed(900, 'Tuần 2 · Bỏ vì trùng', '2026-12-21T12:00:00Z', { stateReason: 'NOT_PLANNED' }),
];

test('L128: plan weeks are counted by the machine; "Chạy nền tuần N" belongs to week N, and today\'s total is stated', () => {
  const p = planWeeks(issues, { date: '2026-12-21' });
  assert.equal(p.closedToday, 6, 'six issues closed on the day, not one');
  assert.deepEqual(p.weeks[1], { closed: 3, total: 3, today: 2 });
  assert.deepEqual(p.weeks[2], { closed: 3, total: 4, today: 3 }, 'the closed-as-not-planned one is neither closed nor counted in the total');
  assert.deepEqual(p.weeks[3], { closed: 1, total: 2, today: 1 });
  assert.deepEqual(p.unsorted, [1343], 'an issue with no week in its title is listed, never dropped silently');
  assert.equal(p.notPlanned, 1);
  const line = renderPlanWeeks(p);
  assert.match(line, /hôm nay đóng 6 việc/);
  assert.match(line, /tuần 1: 2, tuần 2: 3, tuần 3: 1/);
  assert.match(line, /tuần 1 3\/3/);
  assert.match(line, /1 việc chưa gắn tuần \(#1343\)/);
});

test('L128: a day with nothing closed says 0 for the day; a closing time on the Vietnam day boundary counts on the Vietnam day', () => {
  assert.equal(planWeeks([open(1, 'Tuần 1 · a')], { date: '2026-12-21' }).closedToday, 0);
  // 17:30 UTC on 21.12 is 00:30 on 22.12 in Vietnam.
  const late = planWeeks([closed(2, 'Tuần 1 · b', '2026-12-21T17:30:00Z')], { date: '2026-12-21' });
  assert.equal(late.closedToday, 0);
  assert.equal(planWeeks([closed(2, 'Tuần 1 · b', '2026-12-21T17:30:00Z')], { date: '2026-12-22' }).closedToday, 1);
});

// The 22:00 report said "LMS im từ 09:49, hơn 12 giờ" because the helper read only the old metadata folder. Codex LMS
// had done readbacks at 13:44, 15:50, 19:41, 20:51 and 21:50.
test('L128: LMS is quiet only when no source shows any activity for two hours; readbacks after 09:49 are activity', () => {
  const at = hhmm => Date.parse(`2026-12-21T${hhmm}:00+07:00`);
  const entries = [
    { name: 'codex-readback-1344.json', mtimeMs: at('13:44') },
    { name: 'anti-readback-1550.json', mtimeMs: at('15:50') },
    { name: 'verdict-1941.json', mtimeMs: at('19:41') },
    { name: 'readback-2051.json', mtimeMs: at('20:51') },
    { name: 'readback-2150.json', mtimeMs: at('21:50') },
    { name: 'morning-0949.json', mtimeMs: at('09:49') },
  ];
  const now = at('22:00');
  const a = lmsActivity(entries, now);
  assert.equal(a.quiet, false);
  assert.equal(a.lastMs, at('21:50'));
  assert.equal(a.recent, 2, 'two files changed in the last two hours (20:51 and 21:50)');
  assert.match(renderLms(a, now), /hoạt động mới nhất lúc 21:50/);
  assert.doesNotMatch(renderLms(a, now), /im từ/);
  const quiet = lmsActivity(entries.slice(5), now);
  assert.equal(quiet.quiet, true);
  assert.match(renderLms(quiet, now), /im từ 09:49, hơn 12 giờ/);
  // No entries at all is "chưa đo được", not "im": a source we cannot see proves nothing.
  assert.equal(lmsActivity([], now), null);
  assert.match(renderLms(null, now), /chưa đo được/);
});

test('L128: readActivity walks the given folders, skips junk folders, and reports an unreadable folder instead of treating it as quiet', () => {
  const root = mkdtempSync(join(tmpdir(), 'lms-act-'));
  mkdirSync(join(root, 'reviews'));
  mkdirSync(join(root, 'node_modules'));
  writeFileSync(join(root, 'reviews', 'readback.json'), '{}');
  writeFileSync(join(root, 'node_modules', 'noise.json'), '{}');
  const stamp = new Date('2026-12-21T14:44:00Z');
  utimesSync(join(root, 'reviews', 'readback.json'), stamp, stamp);
  const got = readActivity([root]);
  assert.deepEqual(got.entries.map(e => e.name), ['readback.json']);
  assert.equal(got.entries[0].mtimeMs, stamp.getTime());
  assert.throws(() => readActivity([join(root, 'missing')]), /không đọc được/);
  assert.throws(() => readActivity([]), /chưa cấu hình/, 'no folder configured is unmeasured, not quiet');
});

// Codex r1 on #1366 (P2): a stat that fails hides a file or a whole folder; that must be "unmeasured", not "quiet".
test('L128 (#1366 P2): a stat failure other than "gone" makes the activity scan fail; a file that vanished mid-scan is skipped', () => {
  const root = mkdtempSync(join(tmpdir(), 'activity-'));
  mkdirSync(join(root, 'sub'));
  writeFileSync(join(root, 'old.txt'), 'x');
  writeFileSync(join(root, 'sub', 'new.txt'), 'x');
  const failing = code => path => { if (path.endsWith('sub')) throw Object.assign(new Error('stat'), { code }); return statSync(path); };
  assert.throws(() => readActivity([root], { stat: failing('EACCES') }), /không đọc được/, 'EACCES on a folder: its files are unseen, so the scan is unmeasured');
  assert.throws(() => readActivity([root], { stat: failing('EIO') }), /không đọc được/);
  assert.equal(readActivity([root], { stat: failing('ENOENT') }).entries.length, 1, 'ENOENT: the entry vanished, nothing is hidden by it');
  assert.equal(readActivity([root]).entries.length, 2, 'no failure: both files are seen');
});

// #1512: the reports carry "Đã hứa — đã làm chưa" from the lessons register and the open plan issues.
test('#1512: the promises block names overdue lessons oldest first and the open plan issues', async () => {
  const { renderPromises } = await import('./collab-report-facts.mjs');
  const text = renderPromises({
    lessons: { open: 109, overdue: 107, owner: 2, oldest: [{ id: 'L01', due: '2026-11-14', title: 'Việc cũ nhất' }, { id: 'L02', due: '2026-11-15', title: 'Việc tiếp' }] },
    planOpen: [1119, 1120, 1121, 1122, 1123, 1275, 1276, 1277, 1278],
  }).join('\n');
  assert.match(text, /^Đã hứa — đã làm chưa:/);
  assert.match(text, /109 chưa xong, \*\*107 quá hạn\*\*, 2 chờ owner/);
  assert.ok(text.indexOf('L01 (hạn 14.11)') < text.indexOf('L02 (hạn 15.11)'));
  assert.match(text, /và 105 bài quá hạn khác/);
  assert.match(text, /còn mở: 9 \(#1119, #1120, #1121, #1122, #1123, #1275, #1276, #1277, …\)/);
  assert.match(renderPromises({ lessons: null, planOpen: null }).join('\n'), /Bài học trong sổ: chưa đo được[\s\S]*kế hoạch 7 tuần còn mở: chưa đo được/);
  assert.match(renderPromises({ lessons: { open: 0, overdue: 0, owner: 0, oldest: [] }, planOpen: [] }).join('\n'), /không có mục quá hạn[\s\S]*còn mở: 0\./);
});
