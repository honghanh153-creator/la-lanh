// The four controller contracts Codex found unmet on 01.12.2026 (audit "controller boundary"),
// as one in-repo boundary that any caller uses: the Node loop directly, a controller in another
// language through the CLI below (JSON in, JSON out). Nothing here starts work, claims a PR,
// merges or moves a task; each function only answers "may this happen" or records one count.
//
// R8-1  A Codex run is counted only below the day cap (dayCap minus the night-audit reserve).
//       At the cap, without the owner's words, the answer is "refused" and the count is unchanged.
// STATE-1  That count is one read-modify-write under the host writer lock (collab-writer.mjs), with
//       the cap check inside the lock, so no separate lock or stale read loses another writer's field.
// LEASE-1  A task moves to another holder only with proof the current holder stopped: its PID is
//       confirmed gone, or the holder wrote a stop record for this task and generation (both valid).
// NIGHT-1  Automatic work runs 06:50–23:35 (R9), and also inside a recorded overnight order that
//       carries the owner's own words and lasts at most 24 hours.
//
// Usage (JSON result on stdout; exit 0 when allowed or counted, 1 when refused, busy or fenced):
//   node scripts/collab-controller-contract.mjs count-codex-run --key K [--over-cap "<owner words>"]
//   node scripts/collab-controller-contract.mjs refund-codex-run --key K
//   node scripts/collab-controller-contract.mjs hand-over < {"task":{…},"stopRecords":[…]}
//   node scripts/collab-controller-contract.mjs night-window
//   node scripts/collab-controller-contract.mjs record-overnight --quote "<owner words>" --until ISO [--from ISO]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './is-main.mjs';
import { clean, cutoffMs, dayCap, dayStatePath, hhmmOf, lastStartAt, planOpensAt, readJson, stateDir, vnNow, withIntake } from './collab-trust.mjs';
import { auditReserve } from './collab-audit.mjs';
import { applyOnce, fencedWrite, opsKeep } from './collab-writer.mjs';

const keepOps = (ops, key, at) => Object.fromEntries(Object.entries({ ...ops, [key]: at }).sort((a, b) => a[1] - b[1]).slice(-opsKeep));

// Owner words for an over-cap run or an overnight order: text only, trimmed, never another option.
// Checked before shortening: clean() adds a truncation marker, so long blank input must not pass.
export function ownerWords(raw) {
  const text = clean(String(raw ?? ''), Infinity).trim();
  return !text || text.startsWith('--') ? '' : clean(text, 600);
}

// R8-1 + STATE-1. `key`: one idempotency key per run (a retry of the same run is "duplicate").
// Returns { status: 'counted' | 'duplicate' | 'refused' | 'busy' | 'fenced', count, cap, overCap, date, path }.
// R8-ACTUAL-DAY (Codex review of 9ca93b29, 02.12.2026): without an explicit `date` or `path`, the VN
// day is read by `dayOf` inside the writer lock, so a run whose prep crossed midnight counts against
// the new day's cap. The returned `path` is the reserved day; a refund must name it.
export function countCodexRun({ key, overCap = '', auto = false, pr = null, size = null, date = null, path = null, dayOf = () => vnNow().date, nowMs = Date.now(), writer = {} } = {}) {
  if (!key) throw new Error('countCodexRun needs an idempotency key');
  const words = auto ? '' : ownerWords(overCap);
  let outcome = null;
  let reserved = path ?? (date ? dayStatePath(date) : null);
  let reservedDate = date;
  const target = reserved ?? (() => { reservedDate = dayOf(); reserved = dayStatePath(reservedDate); return reserved; });
  const written = fencedWrite(target, raw => {
    // Workflow v3: the PR's size joins the day's intake in the same locked write that counts the run.
    const cur = size ? withIntake(raw, pr, size) : raw;
    const runs = Number(cur.codexRuns) || 0;
    const cap = dayCap(cur) - auditReserve;
    if (cur._ops?.[key]) { outcome = { status: 'duplicate', count: runs, cap, overCap: false }; return cur; }
    if (runs >= cap && !words) { outcome = { status: 'refused', count: runs, cap, overCap: false, reason: `hết ${cap} lượt Codex hôm nay; vượt trần cần lời owner` }; return cur; }
    const over = runs >= cap;
    outcome = { status: 'counted', count: runs + 1, cap, overCap: over };
    return {
      ...cur,
      codexRuns: runs + 1,
      ...(over ? { overCapLog: [...(cur.overCapLog ?? []), { at: new Date(nowMs).toISOString(), ...(pr === null ? { key } : { pr }), codexRuns: runs, quote: words }] } : {}),
      _ops: keepOps(cur._ops ?? {}, key, nowMs),
    };
  }, { ...writer, fallback: { codexRuns: 0, failures: 0 } });
  return written.status === 'applied' ? { ...outcome, date: reservedDate, path: reserved } : { status: written.status, count: null, cap: null, overCap: false };
}

// A run the provider refused before it started (a limit answer) gives its count back, once, to the
// day it was counted on (`path` from countCodexRun); a key that day never counted is "not-counted".
export function refundCodexRun({ key, date = vnNow().date, path = dayStatePath(date), nowMs = Date.now(), writer = {} } = {}) {
  if (!key) throw new Error('refundCodexRun needs the key the run was counted with');
  let counted = false;
  const result = applyOnce(path, `${key}:refund`, cur => {
    counted = Boolean(cur._ops?.[key]);
    return counted ? { ...cur, codexRuns: Math.max(0, (Number(cur.codexRuns) || 0) - 1) } : cur;
  }, { ...writer, nowMs, fallback: { codexRuns: 0, failures: 0 } });
  if (result.status === 'applied' && !counted) return { status: 'not-counted' };
  return { status: result.status === 'applied' ? 'refunded' : result.status, count: result.value?.codexRuns ?? null };
}

// LEASE-1. `task`: { id, holder, generation, pid? }. `stopRecords`: [{ taskId, holder, generation, at }]
// written by the holder when it stopped. Returns { move, proof, reason }; never moves anything itself.
// Proof must be positive (Codex auto-1 on #1015): a generation is a non-negative integer on both the
// task and the record (two missing generations are not a match), and a PID counts as gone only when
// the probe confirms it (ESRCH). An out-of-range PID or any other probe error is "unknown": no move.
export const maxPid = 2147483647;
const isGeneration = g => Number.isSafeInteger(g) && g >= 0;
// true: running; false: confirmed gone; null: cannot tell.
export function probePid(pid) {
  if (!Number.isInteger(pid) || pid <= 0 || pid > maxPid) return null;
  try { process.kill(pid, 0); return true; } catch (error) {
    if (error?.code === 'ESRCH') return false;
    return error?.code === 'EPERM' ? true : null;
  }
}

export function handOverDecision({ task, stopRecords = [], pidAlive = probePid } = {}) {
  if (!task?.id || !task?.holder) return { move: false, proof: null, reason: 'việc thiếu mã hoặc người giữ' };
  const record = isGeneration(task.generation)
    ? stopRecords.find(r => r?.taskId === task.id && r?.holder === task.holder && isGeneration(r?.generation) && r.generation === task.generation && Number.isFinite(Date.parse(r?.at)))
    : null;
  if (record) return { move: true, proof: { kind: 'stop-record', at: record.at }, reason: 'người giữ đã ghi dừng' };
  const pid = Number(task.pid);
  if (!Number.isInteger(pid) || pid <= 0 || pid > maxPid) return { move: false, proof: null, reason: 'chưa có bằng chứng người giữ đã dừng (không có PID hợp lệ, không có bản ghi dừng khớp thế hệ)' };
  let alive;
  try { alive = pidAlive(pid); } catch { alive = null; }
  if (alive === false) return { move: true, proof: { kind: 'pid-gone', pid }, reason: `PID ${pid} đã dừng` };
  if (alive === true) return { move: false, proof: null, reason: `người giữ còn chạy (PID ${pid})` };
  return { move: false, proof: null, reason: `không kiểm được PID ${pid}; chưa có bằng chứng người giữ đã dừng` };
}

// NIGHT-1. The recorded overnight order (owner's words, from, until) lives in the host state folder.
export const overnightOrderPath = () => join(stateDir, 'state', 'overnight-order.json');
export const overnightMaxMs = 24 * 3600000;
export const readOvernightOrder = (path = overnightOrderPath()) => readJson(path, null);

export function orderActive(order, nowMs = Date.now()) {
  if (!order || !ownerWords(order.quote)) return false;
  const from = Date.parse(order.from);
  const until = Date.parse(order.until);
  return Number.isFinite(from) && Number.isFinite(until) && until > from && until - from <= overnightMaxMs && from <= nowMs && nowMs < until;
}

// Returns { open, deadlineMs, byOrder, reason }: open means an automatic caller may start work now
// and must finish by deadlineMs. Without an active order this is exactly R9 (06:50–23:35, end 23:59).
export function nightWindow({ clock = vnNow, nowMs = Date.now(), order = readOvernightOrder() } = {}) {
  if (orderActive(order, nowMs)) return { open: true, deadlineMs: Date.parse(order.until), byOrder: true, reason: 'lệnh làm qua đêm của owner' };
  const t = clock(new Date(nowMs));
  const minute = t.hour * 60 + t.minute;
  if (minute >= planOpensAt && minute < lastStartAt) return { open: true, deadlineMs: cutoffMs(t.date), byOrder: false, reason: 'trong giờ chạy' };
  return { open: false, deadlineMs: null, byOrder: false, reason: `ngoài giờ chạy tự động (${hhmmOf(planOpensAt)}–${hhmmOf(lastStartAt)}) và không có lệnh làm qua đêm` };
}

// Records an overnight order. Refuses without the owner's words, with a window over 24 hours,
// or one that already ended. The order is data for nightWindow; it starts nothing.
export function recordOvernightOrder({ quote, from, until, by = 'unknown', nowMs = Date.now(), path = overnightOrderPath(), writer = {} } = {}) {
  const words = ownerWords(quote);
  if (!words) return { status: 'refused', reason: 'cần lời owner nguyên văn' };
  const start = from ? Date.parse(from) : nowMs;
  const end = Date.parse(until);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return { status: 'refused', reason: 'giờ bắt đầu hoặc kết thúc không hợp lệ' };
  if (end - start > overnightMaxMs) return { status: 'refused', reason: 'lệnh làm qua đêm dài tối đa 24 giờ' };
  if (end <= nowMs) return { status: 'refused', reason: 'lệnh đã hết hạn' };
  const order = { quote: words, from: new Date(start).toISOString(), until: new Date(end).toISOString(), recordedBy: clean(by, 80), recordedAt: new Date(nowMs).toISOString() };
  const result = applyOnce(path, `overnight:${order.from}:${order.until}`, () => order, { ...writer, nowMs, fallback: {} });
  return { status: result.status, order };
}

const option = (args, name) => (args.includes(name) ? args[args.indexOf(name) + 1] ?? '' : null);

export function main(args = process.argv.slice(2), { stdin = () => readFileSync(0, 'utf8') } = {}) {
  const [command] = args;
  if (command === 'count-codex-run') {
    const r = countCodexRun({ key: option(args, '--key'), overCap: option(args, '--over-cap') ?? '' });
    return { result: r, ok: ['counted', 'duplicate'].includes(r.status) };
  }
  if (command === 'refund-codex-run') {
    const r = refundCodexRun({ key: option(args, '--key') });
    return { result: r, ok: ['refunded', 'duplicate', 'not-counted'].includes(r.status) };
  }
  if (command === 'hand-over') {
    const input = JSON.parse(stdin() || '{}');
    const r = handOverDecision({ task: input.task, stopRecords: input.stopRecords ?? [] });
    return { result: r, ok: r.move };
  }
  if (command === 'night-window') {
    const r = nightWindow();
    return { result: r, ok: r.open };
  }
  if (command === 'record-overnight') {
    const r = recordOvernightOrder({ quote: option(args, '--quote'), from: option(args, '--from') ?? undefined, until: option(args, '--until'), by: option(args, '--by') ?? 'cli' });
    return { result: r, ok: r.status === 'applied' };
  }
  return { result: { status: 'usage', reason: 'count-codex-run | refund-codex-run | hand-over | night-window | record-overnight' }, ok: false, usage: true };
}

if (isMain(import.meta.url)) {
  try {
    const { result, ok, usage } = main();
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exit(usage ? 2 : ok ? 0 : 1);
  } catch (error) {
    process.stderr.write(`${clean(error.message, 300)}\n`);
    process.exit(2);
  }
}
