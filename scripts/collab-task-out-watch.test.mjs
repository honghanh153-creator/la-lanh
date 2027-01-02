import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { maxSkipNights, outHealth, outProblems, outSubject, outWatch, outWatched, skipStreak } from './collab-task-out-watch.mjs';

// A made-up task: the only real one (codex-doi-soat) was switched off for good on 02.01.2027 and removed
// from outWatched; the mechanism is tested with this stand-in, whose output file is never read (read is injected).
const TASK = 'tac-vu-gia';
const watched = {
  [TASK]: {
    label: 'Tác vụ giả 22:15 (tac-vu-gia)',
    file: ['state', 'tac-vu-gia.out'],
    skip: /chưa chạy model/,
    ran: /tac-vu-gia: \d{4}-\d{2}-\d{2}: (xong,|đã có kết quả hôm nay)/,
    who: 'Việc của người duyệt: nghiệm thu bản kê rồi ghi phiếu của tác vụ. Claude không tạo phiếu này.',
  },
};
const skip = watched[TASK].skip;
const refusal = day => `${day}T15:15:05.925Z | tac-vu-gia: chưa chạy model, chưa tính lượt: chưa có bản kê đã nghiệm thu`;
// The real file from 20.12.2026: two old-format lines on 04.12, then one refusal each night to 20.12 (16 nights).
const days = Array.from({ length: 16 }, (_, i) => `2026-12-${String(5 + i).padStart(2, '0')}`);
const realLog = ['2026-12-04: chưa chạy model, bản mã chưa được Codex nghiệm thu (hash chưa khớp)', '2026-12-04: bỏ kết quả, Codex đã dùng công cụ (error); lượt đã tính', ...days.map(refusal)].join('\n');
const ran = day => `${day}T15:16:00.000Z | tac-vu-gia: ${day}: xong, 1/5 mục chưa đạt; giao: đủ`;
const reader = text => () => text;
const marker = () => join(mkdtempSync(join(tmpdir(), 'task-out-')), 'alerts.json');

test('L122: the real log of 05.12 to 20.12 counts as 16 nights in a row, and the error line on 04.12 ends the streak', () => {
  const s = skipStreak(realLog, skip);
  assert.equal(s.nights, 16);
  assert.equal(s.since, '2026-12-05');
  assert.equal(s.last, '2026-12-20');
});

test('L122: more than two nights of the same refusal is a problem; two nights is not', () => {
  const log = n => days.slice(0, n).map(refusal).join('\n');
  assert.equal(maxSkipNights, 2);
  assert.equal(outProblems({ watched, today: '2026-12-07', read: reader(log(2)) }).length, 0);
  const three = outProblems({ watched, today: '2026-12-08', read: reader(log(3)) });
  assert.equal(three.length, 1);
  assert.equal(three[0].nights, 3);
  assert.match(three[0].text, /3 đêm liền \(từ 05\.12\)/);
});

test('L122: a real run line after the refusals ends the problem', () => {
  const log = `${days.slice(0, 5).map(refusal).join('\n')}\n${ran('2026-12-10')}`;
  assert.equal(outProblems({ watched, today: '2026-12-10', read: reader(log) }).length, 0);
});

test('L122: a task that wrote nothing for more than two days is reported; a missing file is not', () => {
  const quiet = outProblems({ watched, today: '2026-12-20', read: reader(ran('2026-12-16')) });
  assert.equal(quiet.length, 1);
  assert.match(quiet[0].text, /không ghi dòng nào từ 16\.12/);
  assert.deepEqual(outProblems({ watched, today: '2026-12-20', read: () => null }), []);
});

test('L122: the alert opens once, the text has no path or approval content, and it closes when the task runs again', () => {
  const sent = [];
  const closed = [];
  const m = marker();
  const run = (text, today) => outWatch({ watched, today, read: reader(text), marker: m, alert: t => sent.push(t), resolve: t => closed.push(t) });
  assert.deepEqual(run(realLog, '2026-12-20').alerted, [TASK]);
  assert.deepEqual(run(realLog, '2026-12-21').alerted, []);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /16 đêm liền/);
  assert.match(sent[0], /Việc của người duyệt/);
  assert.doesNotMatch(sent[0], /\/Users\/|\.cache|\.json|sha256/);
  assert.equal(closed.length, 0);
  const recovered = `${realLog}\n${ran('2026-12-21')}`;
  assert.deepEqual(run(recovered, '2026-12-21').resolved, [TASK]);
  assert.equal(closed.length, 1);
  assert.deepEqual(run(recovered, '2026-12-22').resolved, []);
  // The next streak opens a new alert.
  const again = `${recovered}\n${[22, 23, 24].map(d => refusal(`2026-12-${d}`)).join('\n')}`;
  assert.deepEqual(run(again, '2026-12-24').alerted, [TASK]);
});

test('L122: the board line shows the warning for the real log and a tick wires the watch with its own alert subject', () => {
  assert.match(outHealth({ watched, today: '2026-12-20', read: reader(realLog) })[0], /^- ⚠️ .*16 đêm liền/);
  assert.match(outHealth({ watched, today: '2026-12-05', read: reader(refusal(days[0])) })[0], /^- ✅/);
  const tick = readFileSync(new URL('./collab-tick.mjs', import.meta.url), 'utf8');
  assert.ok(tick.includes('outWatch({ alert: text => opsAlert(gh, text, outSubject)'), 'collab-tick.mjs must call outWatch in the watchdog step');
  assert.ok(tick.includes('return outHealth();'), 'the morning board must carry the outHealth lines');
  assert.equal(outSubject, 'tác vụ hẹn giờ không chạy');
});

// P1 (Codex review of #1313): an alert closes only on positive evidence that the task ran. Missing,
// unreadable, empty, or "an error was appended" are not evidence; the open marker must stay.
test('L122: an open alert stays open when the log is missing, unreadable, empty or ends in an error', () => {
  const cases = {
    missing: () => null,
    unreadable: () => { throw new Error('EACCES'); },
    empty: () => '',
    'only undated text': () => 'node: command not found\n',
    'error appended after the refusals': () => `${realLog}\n2026-12-21T15:16:00.000Z | tac-vu-gia: 2026-12-21: Codex không ra kết quả (rc=1); lượt đã tính`,
  };
  for (const [name, read] of Object.entries(cases)) {
    const m = marker();
    const closed = [];
    const run = (r, today) => outWatch({ watched, today, read: r, marker: m, alert: () => {}, resolve: t => closed.push(t) });
    assert.deepEqual(run(reader(realLog), '2026-12-20').alerted, [TASK], name);
    assert.deepEqual(run(read, '2026-12-21').resolved, [], name);
    assert.equal(closed.length, 0, name);
    assert.ok(JSON.parse(readFileSync(m, 'utf8'))[TASK], `${name}: the open marker must stay`);
  }
  // ...and a real run line is what closes it.
  const m = marker();
  const closed = [];
  const run = (text, today) => outWatch({ watched, today, read: reader(text), marker: m, alert: () => {}, resolve: t => closed.push(t) });
  run(realLog, '2026-12-20');
  assert.deepEqual(run(`${realLog}\n${ran('2026-12-21')}`, '2026-12-21').resolved, [TASK]);
});

test('L122: the board line is not green for an empty log, an unreadable one or one that ends in an error', () => {
  const err = `${refusal('2026-12-04')}\n2026-12-05T15:16:00.000Z | tac-vu-gia: 2026-12-05: Codex không ra kết quả (rc=1); lượt đã tính`;
  for (const text of ['', 'node: command not found\n', err]) {
    const line = outHealth({ watched, today: '2026-12-05', read: reader(text) })[0];
    assert.match(line, /^- ⚠️/, text);
  }
  assert.match(outHealth({ watched, today: '2026-12-10', read: reader(ran('2026-12-10')) })[0], /^- ✅/);
  assert.deepEqual(outHealth({ watched, today: '2026-12-10', read: () => null }), []);
});

// P2: "in a row" means calendar-adjacent nights.
test('L122: refusals on 1, 4 and 7 December are not three nights in a row', () => {
  const gap = ['2026-12-01', '2026-12-04', '2026-12-07'].map(refusal).join('\n');
  assert.equal(skipStreak(gap, skip).nights, 1);
  assert.deepEqual(outProblems({ watched, today: '2026-12-07', read: reader(gap) }), []);
  const adjacent = ['2026-12-05', '2026-12-06', '2026-12-07'].map(refusal).join('\n');
  assert.equal(skipStreak(adjacent, skip).nights, 3);
  assert.equal(skipStreak(`${adjacent}\n${refusal('2026-12-07')}`, skip).nights, 3, 'two lines on one night count once');
});

// 02.01.2027: com.lalanh.codex-doi-soat was switched off for good (its approved.json v2 pinned the hash of
// ops/scripts, which change daily; the nightly cross-check is the M1-M10 night sweep). If it stayed in the
// table, from 05.01 the tick would open "không ghi dòng nào quá 2 ngày" for a task that is meant to be silent.
test('the switched-off codex-doi-soat is not watched: no read, no alert, no board line, even for its old log', () => {
  assert.deepEqual(Object.keys(outWatched), []);
  const oldLog = Array.from({ length: 28 }, (_, i) => refusal(new Date(Date.UTC(2026, 11, 5 + i)).toISOString().slice(0, 10))).join('\n'); // 05.12 to 01.01, the 28 nights
  const mustNotRead = () => { throw new Error('the table is empty: nothing may be read'); };
  assert.deepEqual(outProblems({ today: '2027-01-05', read: mustNotRead }), []);
  assert.deepEqual(outHealth({ today: '2027-01-05', read: mustNotRead }), []);
  assert.deepEqual(outHealth({ today: '2027-01-05', read: () => oldLog }), []);
  const sent = [];
  const out = outWatch({ today: '2027-01-05', read: () => oldLog, marker: marker(), alert: t => sent.push(t), resolve: t => sent.push(t) });
  assert.deepEqual(out, { alerted: [], resolved: [] });
  assert.deepEqual(sent, []);
});
