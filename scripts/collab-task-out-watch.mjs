// L122 (20.12.2026): a scheduled task that keeps refusing to run must not stay silent.
// Incident: the 22:15 task com.lalanh.codex-doi-soat wrote "chưa chạy model ... approved.json v2" to
// its .out file every night from 05.12 to 19.12 (15 nights): it was refusing to run because the
// Codex sign-off file was never written, and nobody was told. The task code lives outside the repo, so
// the repo cannot fix its cause; it can make the tick read the task's own output file and open one
// ops-alert as soon as the same refusal repeats for more than two nights, and close it when the task
// runs again. Read only: it never writes, signs or starts anything the task owns.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clean, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';

// The line a task writes when it declines to run (this is not a crash). Another task can be added
// here with its own output file and wording.
export const outWatched = {
  'codex-doi-soat': {
    label: 'Codex đối soát 22:15 (codex-doi-soat)',
    file: ['state', 'codex-doi-soat.out'],
    skip: /chưa chạy model/,
    // Who must act, in plain words, without a path.
    who: 'Việc của Codex: nghiệm thu bản kê chạy rồi ghi phiếu của tác vụ. Claude không tạo phiếu này.',
  },
};
export const maxSkipNights = 2;
export const outSubject = 'tác vụ hẹn giờ không chạy';

const dateOf = line => {
  const m = /^(\d{4}-\d{2}-\d{2})(T[\d:.]+Z)?/.exec(line);
  if (!m) return null;
  return m[2] ? vnNow(new Date(`${m[1]}${m[2]}`)).date : m[1];
};
const dayNum = d => Date.parse(`${d}T00:00:00Z`) / 86400000;

// Reads the output text and says how many nights in a row, ending at the last line, the task
// refused to run. A line of any other kind (a real run, an error) ends the streak. Lines with no
// date are ignored.
export function skipStreak(text, skip) {
  const rows = String(text ?? '').split('\n').map(l => ({ date: dateOf(l), skipped: skip.test(l) })).filter(r => r.date);
  const days = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    if (!rows[i].skipped) break;
    if (!days.includes(rows[i].date)) days.push(rows[i].date);
  }
  return { nights: days.length, since: days.at(-1) ?? null, last: days[0] ?? null, lastLine: rows.at(-1)?.date ?? null };
}

const readOut = file => { try { return readFileSync(join(stateDir, ...file), 'utf8'); } catch { return null; } };
const dm = d => `${d.slice(8)}.${d.slice(5, 7)}`;

// Problems for one tick. A missing output file is not a problem (the task may not be installed here).
export function outProblems({ today = vnNow().date, read = readOut, watched = outWatched } = {}) {
  return Object.entries(watched).flatMap(([task, rule]) => {
    const text = read(rule.file);
    if (text == null) return [];
    const s = skipStreak(text, rule.skip);
    if (s.nights > maxSkipNights) {
      return [{ task, nights: s.nights, since: s.since, text: `${rule.label} từ chối chạy ${s.nights} đêm liền (từ ${dm(s.since)}), chưa có lượt thật nào. ${rule.who}` }];
    }
    // No line at all for more than two days: the task itself is not running.
    if (s.lastLine && dayNum(today) - dayNum(s.lastLine) > maxSkipNights) {
      return [{ task, nights: 0, since: s.lastLine, text: `${rule.label} không ghi dòng nào từ ${dm(s.lastLine)}: tác vụ có thể bị tắt hoặc không chạy được.` }];
    }
    return [];
  });
}

// One alert per episode (a task stays in `open` until it recovers), then one note when it runs
// again. alert/resolve go to the shared ops-alert issue with this file's subject.
export function outWatch({ alert, resolve, today = vnNow().date, read = readOut, watched = outWatched, marker = join(stateDir, 'task-out-alerts.json') }) {
  const open = readJson(marker, {});
  const problems = outProblems({ today, read, watched });
  const bad = new Set(problems.map(p => p.task));
  const out = { alerted: [], resolved: [] };
  for (const p of problems) {
    if (open[p.task]) continue;
    alert(`${p.text}\n\nBáo tự động từ tick (scripts/collab-task-out-watch.mjs), chỉ đọc file kết quả của tác vụ.`);
    open[p.task] = { since: p.since, alertedOn: today };
    out.alerted.push(p.task);
  }
  for (const task of Object.keys(open)) {
    if (bad.has(task)) continue;
    resolve(`${watched[task]?.label ?? task}: đã chạy lại, không còn từ chối nhiều đêm liền.`);
    delete open[task];
    out.resolved.push(task);
  }
  writeJson(marker, open);
  return out;
}

// A line for the morning board, one per watched task.
export function outHealth({ today = vnNow().date, read = readOut, watched = outWatched } = {}) {
  const bad = new Map(outProblems({ today, read, watched }).map(p => [p.task, p]));
  return Object.entries(watched).filter(([, rule]) => read(rule.file) != null).map(([task, rule]) =>
    bad.has(task) ? `- ⚠️ ${clean(bad.get(task).text, 320)}` : `- ✅ ${rule.label}: không từ chối nhiều đêm liền`);
}
