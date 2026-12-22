// Liveness watchdog for the unattended Claude runs (owner 03.11.2026). A scheduled run that waits
// on a permission prompt never ends, and runs after it never start: autopilot sat 2.5 days and the
// server check a week before anyone saw it. Each run writes a start and a done beat; the tick,
// which needs no AI and no prompt, reports a task whose done beat is older than its schedule allows.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { deliverPendingAlerts } from './collab-heal.mjs';
import { appendChannelLine, lineWatchCheck } from './collab-line-watch.mjs';
import { clean, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

// maxMinutes = schedule interval + jitter + a normal run. activeFrom: autopilot only runs 7–23
// (owner 14.11.2026, was 9–23), so the overnight gap is not a miss; from 09:00 its 07:37 and 08:37
// runs should have finished.
export const watched = {
  'la-lanh-autopilot': { label: 'Autopilot (mỗi giờ)', maxMinutes: 120, activeFrom: 9 * 60 },
  'la-lanh-ops-watch': { label: 'Kiểm tra server (6 giờ/lần)', maxMinutes: 7 * 60 },
  'la-lanh-retro': { label: 'Báo cáo cuối ngày (23:35)', maxMinutes: 26 * 60 },
};

// L117 (20.12.2026, R17): the coordination channel is a log of lines "<time> [|] <sender> -> <receiver>: ...".
// From 10.12 to 19.12 other sessions wrote over 200 lines to the coordinator head and it wrote none, and
// nobody was alerted. A line counts as the head's only when the head is the sender: lines addressed to it do not.
export const coordinatorChannel = {
  label: 'Kênh điều phối',
  task: 'dieu-phoi',
  heads: ['codex-root', 'coordinator-claude'],
  maxMinutes: 24 * 60,
};
export const coordinatorLogPath = () => join(stateDir, 'state', 'dieu-phoi-codex.log');
const LINE_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))\s*\|?\s*([\w.-]+)\s*->/;
// Latest time (ms) of a line sent by a head; 0 when the log has none; null when there is no log text.
export function lastHeadLineMs(text, heads = coordinatorChannel.heads) {
  if (text == null) return null;
  let last = 0;
  for (const line of String(text).split('\n')) {
    const m = LINE_RE.exec(line);
    if (!m || !heads.includes(m[2])) continue;
    const at = Date.parse(m[1].replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
    if (at > last) last = at;
  }
  return last;
}
export function coordinatorState(nowMs = Date.now(), read = () => readFileSync(coordinatorLogPath(), 'utf8')) {
  let text = null;
  try { text = read(); } catch {}
  const lastMs = lastHeadLineMs(text);
  if (lastMs === null) return null; // no channel on this machine: nothing to watch
  return { lastMs, silent: nowMs - lastMs > coordinatorChannel.maxMinutes * 60000 };
}

// L118 (R17, 20.12.2026): at 03:39 on 20.12 the 16 GB machine ran out of memory and the kernel watchdog
// panicked. The Jetsam reports show why it was no surprise: fseventsd grew from 8.8 GB (13.12) to 25.7 GB,
// Google Drive held 7-12 GB, there were 198 worktrees (75 GB), and one git process grew from 26 to 30 GB.
// Eight reports in a week, and nothing looked at them. This reads the machine the same way every tick
// (no AI) and alerts once per problem; it never kills a process or deletes a worktree.
export const machineLimits = {
  worktrees: 60,
  freePercentMin: 8,
  // Resident memory per process name, in MB. A normal git process stays far below this.
  processMB: { git: 4096, fseventsd: 8192 },
};
const machineLabels = {
  'may-worktree': 'Máy: quá nhiều worktree',
  'may-bo-nho': 'Máy: bộ nhớ trống quá thấp',
  'may-git': 'Máy: một tiến trình git phình to',
  'may-fseventsd': 'Máy: fseventsd phình to',
};
const machineFix = {
  'may-worktree': 'Cách xử lý: dọn worktree của nhánh đã gộp và sạch (đề xuất ở issue về dọn worktree); không xóa worktree còn thay đổi chưa đẩy. Watchdog không tự xóa gì.',
  'may-bo-nho': 'Cách xử lý: đóng bớt phiên và ứng dụng nặng; xem tiến trình lớn nhất trong Activity Monitor. Watchdog không tự dừng gì.',
  'may-git': 'Cách xử lý: tìm lệnh git đó (tên lệnh con ghi ở trên), dừng nó nếu không phải việc đang chạy có chủ ý, rồi sửa bước đã gọi nó.',
  'may-fseventsd': 'Cách xử lý: việc của chị trên máy (khởi động lại máy hoặc dịch vụ fseventsd, giảm số worktree và thư mục đồng bộ); fseventsd không thu bộ nhớ lại khi thư mục có quá nhiều tệp đổi.',
};
const worktreesDir = () => process.env.LA_LANH_WORKTREES_DIR || join(process.env.HOME ?? '', 'Documents', 'New project', 'la-lanh', '.claude', 'worktrees');
const readWorktreeCount = () => { try { return readdirSync(worktreesDir()).length; } catch { return null; } };
const readProcesses = () => {
  try {
    return String(execFileSync('/bin/ps', ['-axo', 'pid=,rss=,args='], { encoding: 'utf8', timeout: 15000, maxBuffer: 16 * 1024 * 1024 }))
      .split('\n').map(line => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line)).filter(Boolean)
      .map(m => ({ pid: Number(m[1]), rssMB: Math.round(Number(m[2]) / 1024), args: m[3] }));
  } catch { return null; }
};
const readFreePercent = () => {
  try {
    const m = /free percentage:\s*(\d+)%/.exec(String(execFileSync('/usr/bin/memory_pressure', ['-Q'], { encoding: 'utf8', timeout: 15000 })));
    return m ? Number(m[1]) : null;
  } catch { return null; }
};
// The public alert names a git subcommand from this list only: no paths, no option values, no other word
// of the command line (the repository is public). Anything else, or anything ambiguous, prints "unknown".
export const knownGitCommands = new Set(['add', 'am', 'apply', 'archive', 'bisect', 'blame', 'branch', 'bundle', 'cat-file', 'checkout', 'cherry-pick', 'clean', 'clone',
  'commit', 'commit-graph', 'config', 'count-objects', 'credential', 'describe', 'diff', 'diff-tree', 'fetch', 'for-each-ref', 'format-patch', 'fsck', 'gc', 'grep',
  'hash-object', 'index-pack', 'init', 'log', 'ls-files', 'ls-remote', 'ls-tree', 'maintenance', 'merge', 'merge-base', 'mv', 'name-rev', 'notes', 'pack-objects',
  'pack-refs', 'prune', 'pull', 'push', 'read-tree', 'rebase', 'receive-pack', 'reflog', 'remote', 'repack', 'reset', 'restore', 'rev-list', 'rev-parse', 'revert',
  'rm', 'shortlog', 'show', 'show-ref', 'sparse-checkout', 'stash', 'status', 'submodule', 'switch', 'symbolic-ref', 'tag', 'unpack-objects', 'update-index',
  'update-ref', 'upload-pack', 'worktree', 'write-tree']);
// Global options that take their value as the next word. A value with spaces leaves its tail as the next word,
// which is not on the list and so prints "unknown"; a value that equals a command name prints only that name.
const gitValueOptions = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--super-prefix', '--config-env', '--attr-source']);
export const gitSubcommand = args => {
  const words = String(args).split(/\s+/).slice(1).filter(Boolean);
  for (let i = 0; i < words.length; i += 1) {
    if (gitValueOptions.has(words[i])) { i += 1; continue; }
    if (words[i].startsWith('-')) continue; // --opt=value, --no-pager and the like
    return knownGitCommands.has(words[i]) ? words[i] : 'unknown';
  }
  return 'unknown';
};
// Each problem is one watched thing: `episode` ends only when the condition ends (a fixed key, never a date,
// so it does not change at midnight), and the next time it is over the limit alerts again.
// A reading that failed is not a recovery: machineCheck lists those tasks in `unknown` so the watch keeps the
// alert that is open for them (a failed read is not "back under the limit").
export function machineCheck({ worktrees = readWorktreeCount, processes = readProcesses, free = readFreePercent, limits = machineLimits } = {}) {
  const out = [];
  const unknown = [];
  // Rollback and test switch: LA_LANH_MACHINE_WATCH=off reads nothing from the machine.
  if (process.env.LA_LANH_MACHINE_WATCH === 'off') return { problems: out, unknown };
  const count = worktrees();
  if (count == null) unknown.push('may-worktree');
  if (count != null && count > limits.worktrees) out.push({ task: 'may-worktree', episode: 'over', message: `${machineLabels['may-worktree']}: ${count} worktree (ngưỡng ${limits.worktrees}). Mỗi worktree kèm node_modules; số lớn làm fseventsd và dịch vụ đồng bộ phình bộ nhớ.` });
  const percent = free();
  if (percent == null) unknown.push('may-bo-nho');
  if (percent != null && percent < limits.freePercentMin) out.push({ task: 'may-bo-nho', episode: 'low', message: `${machineLabels['may-bo-nho']}: còn ${percent}% (ngưỡng ${limits.freePercentMin}%). Máy 16 GB đã sập vì hết bộ nhớ lúc 03:39 ngày 20.12.` });
  const read = processes();
  if (read == null) unknown.push('may-git', 'may-fseventsd');
  const procs = read ?? [];
  const big = name => procs.filter(proc => basename(proc.args.split(/\s+/)[0]) === name && proc.rssMB > limits.processMB[name]).sort((a, b) => b.rssMB - a.rssMB)[0];
  const git = big('git');
  if (git) out.push({ task: 'may-git', episode: `pid:${git.pid}`, message: `${machineLabels['may-git']}: pid ${git.pid} dùng ${(git.rssMB / 1024).toFixed(1)} GB (ngưỡng ${(limits.processMB.git / 1024).toFixed(0)} GB), lệnh con: ${gitSubcommand(git.args)}.` });
  const fsev = big('fseventsd');
  if (fsev) out.push({ task: 'may-fseventsd', episode: 'over', message: `${machineLabels['may-fseventsd']}: ${(fsev.rssMB / 1024).toFixed(1)} GB (ngưỡng ${(limits.processMB.fseventsd / 1024).toFixed(0)} GB). Ngày 13.12 là 8,8 GB, ngày 20.12 là 25,7 GB.` });
  return { problems: out, unknown };
}
export const machineProblems = options => machineCheck(options).problems;

const beatsDir = () => join(stateDir, 'beats');
const beatPath = task => join(beatsDir(), `${task}.json`);
const alertPath = () => join(beatsDir(), 'alerts.json');
const hhmm = ms => { const t = vnNow(new Date(ms)); return `${t.date.slice(8)}.${t.date.slice(5, 7)} ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`; };

export function beat(task, phase, nowMs = Date.now()) {
  if (!watched[task]) throw new Error(`unknown task: ${task}`);
  if (!['start', 'done', 'stuck'].includes(phase)) throw new Error(`phase must be start, done or stuck: ${phase}`);
  const prev = readJson(beatPath(task), {});
  const next = { ...prev, task, [{ start: 'startedAt', done: 'doneAt', stuck: 'stuckAt' }[phase]]: new Date(nowMs).toISOString() };
  writeJson(beatPath(task), next);
  return next;
}

// Fix D (04.11.2026): a start beat with no done beat for more than 30 minutes is a stuck run. The
// watchdog records a stuck beat, so a run that asks "is the last one still going?" (--running) is
// not blocked by it, and alerts as for any stale task. It never kills a process.
export const stuckMinutes = 30;
const ms = value => Date.parse(value ?? 0) || 0;
export const isStuck = (b = {}, nowMs = Date.now()) => ms(b.startedAt) > Math.max(ms(b.doneAt), ms(b.stuckAt)) && nowMs - ms(b.startedAt) > stuckMinutes * 60000;
export const isRunning = (b = {}) => ms(b.startedAt) > Math.max(ms(b.doneAt), ms(b.stuckAt));
export function markStuck(beats, nowMs = Date.now()) {
  return Object.keys(beats).filter(task => watched[task] && isStuck(beats[task], nowMs)).map(task => {
    beats[task] = beat(task, 'stuck', nowMs);
    return task;
  });
}

// A task with no beat file starts its clock when the watchdog first sees it, so installing the
// watchdog does not alert on every task at once.
export function readBeats(nowMs = Date.now()) {
  return Object.fromEntries(Object.keys(watched).map(task => {
    let b = readJson(beatPath(task), null);
    // A file with only a start beat (the run began before the first tick) gets the same grace.
    if (!b?.doneAt && !b?.baselineAt) { b = { task, ...b, baselineAt: new Date(nowMs).toISOString() }; writeJson(beatPath(task), b); }
    return [task, b];
  }));
}

export function staleTasks(beats, nowMs = Date.now(), vn = vnNow(new Date(nowMs))) {
  const at = vn.hour * 60 + vn.minute;
  return Object.entries(watched).flatMap(([task, rule]) => {
    const b = beats[task] ?? {};
    const lastMs = Date.parse(b.doneAt ?? b.baselineAt ?? 0) || 0;
    const startedMs = Date.parse(b.startedAt ?? 0) || 0;
    // A run stuck for 30 minutes is reported at any hour, before its schedule limit. #229: an
    // unfinished start is judged against the done beat only; the first-sight baseline is later
    // than a start that was already running, and markStuck releases that run anyway.
    const doneMs = ms(b.doneAt);
    const stuckRun = startedMs > doneMs && nowMs - startedMs > stuckMinutes * 60000;
    if (!stuckRun && rule.activeFrom && at < rule.activeFrom) return [];
    if (!stuckRun && nowMs - lastMs <= rule.maxMinutes * 60000) return [];
    // Started after the last done and never finished: the usual shape of a permission prompt.
    const stuckSince = startedMs > doneMs ? startedMs : null;
    return [{ task, label: rule.label, lastDoneAt: b.doneAt ?? null, stuckSince: stuckSince ? new Date(stuckSince).toISOString() : null }];
  });
}

export function describeStale(s) {
  const last = s.lastDoneAt ? `lần xong cuối ${hhmm(Date.parse(s.lastDoneAt))}` : 'chưa có lần nào báo xong';
  const stuck = s.stuckSince
    ? ` Lần chạy bắt đầu lúc ${hhmm(Date.parse(s.stuckSince))} chưa xong: thường là đang chờ bấm "cho phép".`
    : ' Không có lần chạy nào bắt đầu: tác vụ có thể bị tắt, hoặc lần chạy trước còn treo.';
  return `${s.label}: quá hạn, ${last}.${stuck}`;
}

// Plan line: the owner sees the health of every unattended run each morning, alert or not.
export function healthLines(beats, nowMs = Date.now(), vn = vnNow(new Date(nowMs))) {
  const stale = new Set(staleTasks(beats, nowMs, vn).map(s => s.task));
  return Object.entries(watched).map(([task, rule]) => {
    const done = beats[task]?.doneAt;
    return `- ${stale.has(task) ? '⚠️' : '✅'} ${rule.label}: ${done ? `xong lần cuối ${hhmm(Date.parse(done))}` : 'chưa báo xong lần nào'}`;
  });
}

const osNotify = text => execFileSync('/usr/bin/osascript', ['-e', `display notification ${JSON.stringify(clean(text, 200))} with title "Lá Lành: tác vụ hẹn giờ bị treo"`], { stdio: 'ignore', timeout: 10000 });

// One alert per stale episode and channel. A channel that failed is retried on the next tick; a
// new done beat ends the episode, so the next stall alerts again. Hours when a task is not watched
// (autopilot before 09:00) keep the marker, so one stall does not alert again every morning.
// S8 part 2 (retro 08.11, K35): every task shares one ops-alert issue, so it is resolved only when
// a task whose alert reached GitHub has a new done beat AND no task is stale or has a queued alert
// this tick. One task recovering while another still stalls keeps the issue open.
const isLineTask = task => /^(line|sua)-/.test(task);
export function watch({ nowMs = Date.now(), alert = () => {}, notify = osNotify, resolve = () => {}, machine = machineCheck, lines = lineWatchCheck, postChannel = appendChannelLine } = {}) {
  const beats = readBeats(nowMs);
  const stale = staleTasks(beats, nowMs);
  const stuck = markStuck(beats, nowMs);
  const sent = readJson(alertPath(), {});
  // The channel is one more watched thing: its episode is the time of the head's last line, so a new
  // line from the head ends the episode and the next silence alerts again.
  const channel = coordinatorState(nowMs);
  if (channel?.silent) {
    const last = channel.lastMs ? hhmm(channel.lastMs) : 'không có dòng nào';
    stale.push({ task: coordinatorChannel.task, label: coordinatorChannel.label, lastDoneAt: channel.lastMs ? new Date(channel.lastMs).toISOString() : null, stuckSince: null,
      message: `${coordinatorChannel.label}: đầu điều phối không có dòng mới quá 24 giờ (dòng cuối của đầu điều phối: ${last}). Các phiên khác vẫn có thể ghi vào kênh; việc nằm chờ ở đó không ai đọc.` });
  }
  // L118: machine problems are watched the same way; an episode ends when the condition ends.
  // The provider returns {problems, unknown}; a plain list of problems means every reading succeeded.
  const reading = machine({ nowMs });
  const machineList = Array.isArray(reading) ? reading : reading.problems;
  const unreadable = new Set([...(Array.isArray(reading) ? [] : reading.unknown ?? []), ...(channel === null ? [coordinatorChannel.task] : [])]);
  // L121: lines that stopped between PRs and PRs left waiting for a fix. Same rule: a failed reading holds the alert.
  let lineReading;
  try { lineReading = lines({ nowMs }); } catch { lineReading = { problems: [], unknown: ['line-', 'sua-'] }; }
  const lineList = Array.isArray(lineReading) ? lineReading : lineReading.problems;
  const lineUnknown = Array.isArray(lineReading) ? [] : lineReading.unknown ?? [];
  const problems = Object.fromEntries([...machineList, ...lineList].map(p => [p.task, p]));
  for (const p of Object.values(problems)) stale.push({ task: p.task, label: machineLabels[p.task] ?? p.label, lastDoneAt: null, stuckSince: null, message: p.message, fix: p.fix });
  const episode = task => (task === coordinatorChannel.task ? String(channel?.lastMs ?? 'none') : problems[task] ? problems[task].episode : machineLabels[task] || isLineTask(task) ? 'none' : beats[task]?.doneAt ?? 'none');
  const recovered = [];
  // A reading that failed is "unknown", not "recovered": the open alert and its marker stay as they are.
  const held = [];
  for (const task of Object.keys(sent)) {
    if ((unreadable.has(task) || lineUnknown.some(prefix => task.startsWith(prefix))) && !problems[task]) { held.push(task); continue; }
    if (sent[task]?.episode === episode(task)) continue;
    if (sent[task]?.alert) recovered.push(task);
    delete sent[task];
  }
  const alerted = [];
  for (const s of stale) {
    const mark = sent[s.task] ?? { episode: episode(s.task), notify: isLineTask(s.task), alert: false };
    const text = s.message ?? describeStale(s);
    // A line or a stalled fix is reported to the ops-alert issue and to the coordination channel (L121); the
    // banner on the Mac is about stuck scheduled runs, so these two do not use it.
    const channels = {
      ...(isLineTask(s.task) ? {} : { notify: () => notify(text) }),
      alert: () => alert(`${text}\n\n${machineFix[s.task] ?? s.fix ?? (s.task === coordinatorChannel.task ? 'Cách xử lý: đầu điều phối (Codex hoặc Claude điều phối) ghi một dòng nhận việc vào kênh, hoặc phiên điều phối mới tiếp quản và ghi vào đó.' : 'Cách xử lý: mở Claude → Scheduled → mở tác vụ này, dừng hoặc duyệt lần chạy đang treo.')} Watchdog: scripts/collab-watchdog.mjs (tick 10 phút, không dùng AI).`),
      ...(isLineTask(s.task) ? { channel: () => postChannel(text, nowMs) } : {}),
    };
    if (Object.keys(channels).every(name => mark[name])) continue;
    for (const [name, send] of Object.entries(channels)) {
      if (mark[name]) continue;
      try { send(); mark[name] = true; } catch {}
    }
    sent[s.task] = mark;
    alerted.push(s.task);
  }
  // Stuck-step alerts queued by runGroup during a check (never sent inline).
  const queued = deliverPendingAlerts({ alert });
  let resolved = [];
  if (recovered.length) {
    if (!stale.length && !queued.sent && !queued.left && !held.length) {
      const labels = recovered.map(task => watched[task]?.label ?? machineLabels[task] ?? coordinatorChannel.label).join(', ');
      try { resolve(`${labels}: đã chạy xong lại lúc ${hhmm(nowMs)}, không còn tác vụ hẹn giờ nào bị treo, kênh điều phối đã có dòng mới và máy không còn vượt ngưỡng.`); resolved = recovered; } catch {}
    }
    // #373: closing was deferred (another task stalls, or an alert was queued) or GitHub was down.
    // Keep the marker so a later healthy tick closes the issue; a task stalled again keeps its new mark.
    if (!resolved.length) for (const task of recovered) sent[task] ??= { episode: 'resolve-pending', notify: true, alert: true };
  }
  writeJson(alertPath(), sent);
  return { stale: stale.map(s => s.task), alerted, stuck, queued, resolved };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    if (args[0] === '--beat') process.stdout.write(`${JSON.stringify(beat(args[1], args[2]))}\n`);
    // Exit 0 while a run is in progress; a stuck run (stuck beat recorded) does not count.
    else if (args[0] === '--running') { if (!watched[args[1]]) throw new Error(`unknown task: ${args[1]}`); const on = isRunning(readJson(beatPath(args[1]), {})); process.stdout.write(`${on ? 'running' : 'free'}\n`); process.exitCode = on ? 0 : 1; }
    else if (args[0] === '--report') process.stdout.write(`${healthLines(readBeats()).join('\n')}\n`);
    else { process.stderr.write('Use: node scripts/collab-watchdog.mjs --beat <task> start|done|stuck | --running <task> | --report\n'); process.exitCode = 2; }
  } catch (error) { process.stderr.write(`collab-watchdog failed: ${clean(error.message, 300)}\n`); process.exitCode = 1; }
}
