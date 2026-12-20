import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { maxSkipNights, outHealth, outProblems, outSubject, outWatch, outWatched, skipStreak } from './collab-task-out-watch.mjs';

const skip = outWatched['codex-doi-soat'].skip;
const refusal = day => `${day}T15:15:05.925Z | codex-doi-soat: chưa chạy model, chưa tính lượt: chưa có bản kê đã nghiệm thu (approved.json v2)`;
// The real file from 20.12.2026: two old-format lines on 04.12, then one refusal each night to 20.12 (16 nights).
const days = Array.from({ length: 16 }, (_, i) => `2026-12-${String(5 + i).padStart(2, '0')}`);
const realLog = ['2026-12-04: chưa chạy model, bản mã chưa được Codex nghiệm thu (hash chưa khớp)', '2026-12-04: bỏ kết quả, Codex đã dùng công cụ (error); lượt đã tính', ...days.map(refusal)].join('\n');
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
  assert.equal(outProblems({ today: '2026-12-07', read: reader(log(2)) }).length, 0);
  const three = outProblems({ today: '2026-12-08', read: reader(log(3)) });
  assert.equal(three.length, 1);
  assert.equal(three[0].nights, 3);
  assert.match(three[0].text, /3 đêm liền \(từ 05\.12\)/);
});

test('L122: a real run line after the refusals ends the problem', () => {
  const log = `${days.slice(0, 5).map(refusal).join('\n')}\n2026-12-10T15:16:00.000Z | codex-doi-soat: đã đối soát 12 mục`;
  assert.equal(outProblems({ today: '2026-12-10', read: reader(log) }).length, 0);
});

test('L122: a task that wrote nothing for more than two days is reported; a missing file is not', () => {
  const quiet = outProblems({ today: '2026-12-20', read: reader('2026-12-16T15:16:00.000Z | codex-doi-soat: đã đối soát 12 mục') });
  assert.equal(quiet.length, 1);
  assert.match(quiet[0].text, /không ghi dòng nào từ 16\.12/);
  assert.deepEqual(outProblems({ today: '2026-12-20', read: () => null }), []);
});

test('L122: the alert opens once, the text has no path or approval content, and it closes when the task runs again', () => {
  const sent = [];
  const closed = [];
  const m = marker();
  const run = (text, today) => outWatch({ today, read: reader(text), marker: m, alert: t => sent.push(t), resolve: t => closed.push(t) });
  assert.deepEqual(run(realLog, '2026-12-20').alerted, ['codex-doi-soat']);
  assert.deepEqual(run(realLog, '2026-12-21').alerted, []);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /16 đêm liền/);
  assert.match(sent[0], /Việc của Codex/);
  assert.doesNotMatch(sent[0], /\/Users\/|\.cache|\.json|sha256/);
  assert.equal(closed.length, 0);
  const recovered = `${realLog}\n2026-12-21T15:16:00.000Z | codex-doi-soat: đã đối soát 12 mục`;
  assert.deepEqual(run(recovered, '2026-12-21').resolved, ['codex-doi-soat']);
  assert.equal(closed.length, 1);
  assert.deepEqual(run(recovered, '2026-12-22').resolved, []);
  // The next streak opens a new alert.
  const again = `${recovered}\n${[22, 23, 24].map(d => refusal(`2026-12-${d}`)).join('\n')}`;
  assert.deepEqual(run(again, '2026-12-24').alerted, ['codex-doi-soat']);
});

test('L122: the board line shows the warning for the real log and a tick wires the watch with its own alert subject', () => {
  assert.match(outHealth({ today: '2026-12-20', read: reader(realLog) })[0], /^- ⚠️ .*16 đêm liền/);
  assert.match(outHealth({ today: '2026-12-05', read: reader(refusal(days[0])) })[0], /^- ✅/);
  const tick = readFileSync(new URL('./collab-tick.mjs', import.meta.url), 'utf8');
  assert.ok(tick.includes('outWatch({ alert: text => opsAlert(gh, text, outSubject)'), 'collab-tick.mjs must call outWatch in the watchdog step');
  assert.ok(tick.includes('return outHealth();'), 'the morning board must carry the outHealth lines');
  assert.equal(outSubject, 'tác vụ hẹn giờ không chạy');
});
