// Facts for the owner report that the writer used to count by hand (L128; the 22:00 report of 21.12 had two wrong
// points). Both are plain functions over data read elsewhere, so a failed read is "chưa đo được", never 0 or "im":
// - the 7-week plan: how many plan issues are closed per week and how many closed today, by the machine. A title
//   "Chạy nền tuần N" belongs to week N like "Tuần N"; an issue with no week is listed, never dropped;
// - LMS activity: the newest change in the folders the LMS Codex works in. The helper that answered "im từ 09:49,
//   hơn 12 giờ" read only the old agent-operations metadata, which LMS no longer writes, while Codex LMS kept writing
//   readbacks, verdicts and build evidence for 12 hours. The folders come from LA_LANH_LMS_ACTIVITY_DIRS (a list
//   separated by `:`), never from this file: the repo is public and the paths are the owner's.
import { readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { vnNow } from './collab-trust.mjs';

const weekOf = title => { const m = /^\s*(?:Tuần|Chạy nền tuần)\s+(\d)\b/iu.exec(String(title ?? '').normalize('NFC')); return m ? Number(m[1]) : null; };

/** issues: [{number, title, state, stateReason, closedAt}] (the `ke-hoach-7-tuan` label, every state). */
export function planWeeks(issues, { date }) {
  const weeks = {};
  const unsorted = [];
  let closedToday = 0;
  let notPlanned = 0;
  for (const i of issues) {
    const done = i.state === 'CLOSED' && i.stateReason !== 'NOT_PLANNED';
    if (i.state === 'CLOSED' && i.stateReason === 'NOT_PLANNED') { notPlanned += 1; continue; }
    const week = weekOf(i.title);
    const today = done && i.closedAt && vnNow(new Date(i.closedAt)).date === date;
    if (today) closedToday += 1;
    if (week === null) { unsorted.push(i.number); continue; }
    weeks[week] ??= { closed: 0, total: 0, today: 0 };
    weeks[week].total += 1;
    if (done) weeks[week].closed += 1;
    if (today) weeks[week].today += 1;
  }
  return { weeks, unsorted, closedToday, notPlanned };
}

export function renderPlanWeeks(p) {
  const nums = Object.keys(p.weeks).map(Number).sort((a, b) => a - b);
  const today = nums.filter(n => p.weeks[n].today).map(n => `tuần ${n}: ${p.weeks[n].today}`);
  const totals = nums.map(n => `tuần ${n} ${p.weeks[n].closed}/${p.weeks[n].total}`);
  return `Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng ${p.closedToday} việc${today.length ? ` (${today.join(', ')})` : ''}; đã đóng/tổng: ${totals.join(', ') || 'chưa có việc nào'}${p.unsorted.length ? `; ${p.unsorted.length} việc chưa gắn tuần (${p.unsorted.map(n => `#${n}`).join(', ')})` : ''}.`;
}

// #1512 (owner 26.12.2026): every report says what was promised and is still not done, from the lessons register
// (open and overdue) and the 7-week plan issues that are still open, so a promise cannot go quiet.
const ddmm = date => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
export function renderPromises(p) {
  const lines = ['Đã hứa — đã làm chưa:'];
  const l = p?.lessons;
  if (l) {
    lines.push(`- Bài học trong sổ: ${l.open} chưa xong${l.overdue ? `, **${l.overdue} quá hạn**` : ', không có mục quá hạn'}${l.owner ? `, ${l.owner} chờ owner` : ''}.`);
    for (const x of l.oldest ?? []) lines.push(`  - ${x.id} (hạn ${ddmm(x.due)}): ${x.title}`);
    if (l.overdue > (l.oldest ?? []).length) lines.push(`  - và ${l.overdue - l.oldest.length} bài quá hạn khác (cũ nhất ở trên)`);
  } else lines.push('- Bài học trong sổ: chưa đo được.');
  if (Array.isArray(p?.planOpen)) {
    const head = p.planOpen.slice(0, 8).map(n => `#${n}`).join(', ');
    lines.push(`- Việc kế hoạch 7 tuần còn mở: ${p.planOpen.length}${p.planOpen.length ? ` (${head}${p.planOpen.length > 8 ? ', …' : ''})` : ''}.`);
  } else lines.push('- Việc kế hoạch 7 tuần còn mở: chưa đo được.');
  return lines;
}

export const lmsQuietMinutes = 120;
const junk = new Set(['node_modules', '.git', '.next', '.cache']);

/** entries: [{name, mtimeMs}]. null when there is nothing to read (not "quiet"). */
export function lmsActivity(entries, nowMs, quietMinutes = lmsQuietMinutes) {
  if (!entries?.length) return null;
  const lastMs = Math.max(...entries.map(e => e.mtimeMs));
  const recent = entries.filter(e => nowMs - e.mtimeMs <= quietMinutes * 60000).length;
  return { lastMs, recent, quiet: nowMs - lastMs > quietMinutes * 60000, quietMinutes };
}

const hhmm = ms => { const t = vnNow(new Date(ms)); return `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`; };
export function renderLms(a, nowMs) {
  if (!a) return 'LMS: chưa đo được hoạt động (không đọc được thư mục việc của LMS); không kết luận LMS im.';
  if (!a.quiet) return `LMS: hoạt động mới nhất lúc ${hhmm(a.lastMs)}; ${a.recent} file đổi trong ${a.quietMinutes / 60} giờ qua.`;
  const minutes = Math.floor((nowMs - a.lastMs) / 60000);
  return `LMS: im từ ${hhmm(a.lastMs)}, ${minutes >= 120 ? `hơn ${Math.floor(minutes / 60)} giờ` : `${minutes} phút`} không file nào đổi.`;
}

/** Walks the folders (depth ≤ 6, junk folders skipped). A folder or file that cannot be read throws: it is unmeasured, not quiet. */
export function readActivity(dirs, { depth = 6, stat = statSync } = {}) {
  if (!dirs?.length) throw new Error('chưa cấu hình thư mục việc của LMS');
  const entries = [];
  const walk = (dir, left) => {
    let names;
    try { names = readdirSync(dir); } catch (error) { throw new Error(`không đọc được thư mục (${error.code ?? 'lỗi'})`); }
    for (const name of names) {
      if (junk.has(name)) continue;
      const path = join(dir, name);
      let st;
      // Only an entry that vanished mid-scan is skipped; any other failure hides a file or a whole folder (Codex r1 on #1366).
      try { st = stat(path); } catch (error) { if (error?.code === 'ENOENT') continue; throw new Error(`không đọc được thư mục (${error?.code ?? 'lỗi'})`); }
      if (st.isDirectory()) { if (left > 0) walk(path, left - 1); } else entries.push({ name: basename(path), mtimeMs: st.mtimeMs });
    }
  };
  for (const dir of dirs) walk(dir, depth);
  return { entries };
}
export const activityDirs = (env = process.env) => String(env.LA_LANH_LMS_ACTIVITY_DIRS ?? '').split(':').map(s => s.trim()).filter(Boolean);
