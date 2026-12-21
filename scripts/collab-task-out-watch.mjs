// L122 (20.12.2026): a scheduled task that keeps refusing to run must not stay silent.
// Incident: the 22:15 task com.lalanh.codex-doi-soat wrote "chưa chạy model ... approved.json v2" to
// its .out file every night from 05.12 (16 nights by 20.12): it was refusing to run because the
// Codex sign-off file was never written, and nobody was told. The task code lives outside the repo, so
// the repo cannot fix its cause; it can make the tick read the task's own output file and open one
// ops-alert as soon as the same refusal repeats for more than two nights, and close it when the task
// runs again. Read only: it never writes, signs or starts anything the task owns.
// An alert closes only on positive evidence (a dated line that says the task really ran); a log that is
// missing, unreadable, empty or ends in an error keeps it open (Codex review of #1313).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clean, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';

// The line a task writes when it declines to run (this is not a crash), and the line it writes when it
// really ran (from the task's own lib: "<date>: xong, ..." or "<date>: đã có kết quả hôm nay").
// Another task can be added here with its own output file and wording.
export const outWatched = {
  'codex-doi-soat': {
    label: 'Codex đối soát 22:15 (codex-doi-soat)',
    file: ['state', 'codex-doi-soat.out'],
    skip: /chưa chạy model/,
    ran: /codex-doi-soat: \d{4}-\d{2}-\d{2}: (xong,|đã có kết quả hôm nay)/,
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
// refused to run. "In a row" means calendar-adjacent nights: a gap of a day or more ends the streak.
// A line of any other kind (a real run, an error) ends it too. Lines with no date are ignored.
export function skipStreak(text, skip) {
  const rows = String(text ?? '').split('\n').map(l => ({ date: dateOf(l), skipped: skip.test(l) })).filter(r => r.date);
  const days = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    if (!rows[i].skipped) break;
    const d = rows[i].date;
    if (days.at(-1) === d) continue; // two lines on one night count once
    if (days.length && dayNum(days.at(-1)) - dayNum(d) !== 1) break; // not the night before
    days.push(d);
  }
  return { nights: days.length, since: days.at(-1) ?? null, last: days[0] ?? null, lastLine: rows.at(-1)?.date ?? null };
}

const readOut = file => readFileSync(join(stateDir, ...file), 'utf8');
// A read that fails for any reason is "no evidence", never an exception and never "recovered".
const look = (rule, read) => { try { const t = read(rule.file); return t == null ? null : String(t); } catch { return null; } };
const dm = d => `${d.slice(8)}.${d.slice(5, 7)}`;

// One reading per watched task. kind: missing (no evidence either way), problem (alert), ran (positive
// evidence: the last dated line says the task really ran), refusing (a refusal streak not over the limit),
// unknown (empty, undated, or the last dated line is neither a refusal nor a run, e.g. an error).
export function outReadings({ today = vnNow().date, read = readOut, watched = outWatched } = {}) {
  return Object.entries(watched).map(([task, rule]) => {
    const text = look(rule, read);
    if (text == null) return { task, rule, kind: 'missing' };
    const s = skipStreak(text, rule.skip);
    if (s.nights > maxSkipNights) {
      return { task, rule, kind: 'problem', nights: s.nights, since: s.since, text: `${rule.label} từ chối chạy ${s.nights} đêm liền (từ ${dm(s.since)}), chưa có lượt thật nào. ${rule.who}` };
    }
    // No line at all for more than two days: the task itself is not running.
    if (s.lastLine && dayNum(today) - dayNum(s.lastLine) > maxSkipNights) {
      return { task, rule, kind: 'problem', nights: 0, since: s.lastLine, text: `${rule.label} không ghi dòng nào từ ${dm(s.lastLine)}: tác vụ có thể bị tắt hoặc không chạy được.` };
    }
    if (!s.lastLine) return { task, rule, kind: 'unknown' };
    if (s.nights > 0) return { task, rule, kind: 'refusing', nights: s.nights };
    const last = text.split('\n').filter(l => dateOf(l)).at(-1) ?? '';
    return { task, rule, kind: rule.ran.test(last) ? 'ran' : 'unknown' };
  });
}

// Problems for one tick. A missing output file is not a problem (the task may not be installed here).
export function outProblems(opts = {}) {
  return outReadings(opts).filter(r => r.kind === 'problem').map(({ task, nights, since, text }) => ({ task, nights, since, text }));
}

// One alert per episode (a task stays in `open` until it recovers), then one note when it runs
// again. alert/resolve go to the shared ops-alert issue with this file's subject.
export function outWatch({ alert, resolve, today = vnNow().date, read = readOut, watched = outWatched, marker = join(stateDir, 'task-out-alerts.json') }) {
  const open = readJson(marker, {});
  const readings = outReadings({ today, read, watched });
  const out = { alerted: [], resolved: [] };
  for (const r of readings.filter(x => x.kind === 'problem')) {
    if (open[r.task]) continue;
    alert(`${r.text}\n\nBáo tự động từ tick (scripts/collab-task-out-watch.mjs), chỉ đọc file kết quả của tác vụ.`);
    open[r.task] = { since: r.since, alertedOn: today };
    out.alerted.push(r.task);
  }
  // Close only on positive evidence that the task ran; anything unsure keeps the alert open.
  for (const r of readings.filter(x => x.kind === 'ran')) {
    if (!open[r.task]) continue;
    resolve(`${r.rule.label}: đã chạy lại, có dòng kết quả thật, không còn từ chối nhiều đêm liền.`);
    delete open[r.task];
    out.resolved.push(r.task);
  }
  writeJson(marker, open);
  return out;
}

// A line for the morning board, one per watched task whose file can be read, plus one for every task
// with an open incident even when its file can no longer be read (deleted, EACCES): a warning that
// is open stays visible until a real run line closes it (#1352). An uninstalled task, never alerted
// and with no file, stays omitted.
export function outHealth({ marker = join(stateDir, 'task-out-alerts.json'), ...opts } = {}) {
  const open = readJson(marker, {});
  return outReadings(opts).filter(r => r.kind !== 'missing' || open[r.task]).map(r => {
    if (r.kind === 'problem') return `- ⚠️ ${clean(r.text, 320)}`;
    if (r.kind === 'missing') return `- ⚠️ ${r.rule.label}: cảnh báo còn mở nhưng không đọc được file kết quả của tác vụ`;
    if (open[r.task] && r.kind !== 'ran') return `- ⚠️ ${r.rule.label}: cảnh báo còn mở, chưa có dòng chạy thật`;
    if (r.kind === 'ran') return `- ✅ ${r.rule.label}: dòng cuối cho thấy đã chạy thật`;
    if (r.kind === 'refusing') return `- ✅ ${r.rule.label}: từ chối ${r.nights} đêm liền (chưa quá ${maxSkipNights})`;
    return `- ⚠️ ${r.rule.label}: chưa có bằng chứng đã chạy thật (file rỗng hoặc dòng cuối là lỗi)`;
  });
}
