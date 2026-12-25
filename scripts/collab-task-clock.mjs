// Task clock (owner-accepted unified plan 05.12.2026, §4 and §7 row 2): two checks the machine makes
// itself so a dispatched task or a failing PR is never forgotten and never silently retried forever.
//
// 1. Actual-recipient deadline. A coordinator ACK is not pickup. Within 30 minutes of the dispatch
//    the recipient named on the task must show pickup with its own turn, claim or branch. Within 60
//    minutes it must show a useful artifact: a commit, a red test, a review verdict, or a blocker
//    with a job id and a re-check time. An empty branch or a new ACK is not progress. Each overdue
//    stage is warned once, on the task record itself. The sweep never changes the recipient, never
//    touches a claim and never hands the task to another writer: a handover needs evidence that the
//    holder stopped, which is a person's or the controller's step, not this clock's.
// 2. Retry rounds that never reset. A failing item (the PR number, not its head, a file name or the
//    day) counts its rounds per failure family. A new commit, a new day, an ACK or a renamed file
//    never resets the count; the same head failing twice counts once. At three rounds of one family
//    the automatic retry for that item stops. `resume` lets one more round run without resetting the
//    total, so the next failure of that family stops it again. R4 (two rounds of disagreement
//    between Claude and Codex) is a different counter and is not changed here.
//
// State lives on this Mac only (<stateDir>/state/task-clock.json and retry-rounds.json): task ids,
// session ids, PR numbers, times and fixed reason codes. No message text, no personal data.
import { join } from 'node:path';
import { withFileLock } from './collab-lock.mjs';
import { clean, readJson, stateDir, writeJson } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const pickupLimitMs = 30 * 60000;
export const artifactLimitMs = 60 * 60000;
export const retryStopAt = 3;
export const taskClockPath = () => join(stateDir, 'state', 'task-clock.json');
export const retryRoundsPath = () => join(stateDir, 'state', 'retry-rounds.json');

// Pickup: the recipient's own turn, claim or branch. Artifacts imply pickup. An ACK is neither.
export const pickupKinds = new Set(['turn', 'claim', 'branch']);
export const artifactKinds = new Set(['commit', 'red-test', 'verdict', 'blocker']);
export const eventKinds = new Set([...pickupKinds, ...artifactKinds, 'ack']);
const ms = v => { const t = Date.parse(String(v ?? '')); return Number.isFinite(t) ? t : null; };
// A blocker is useful only with the job it waits on and when it will be looked at again.
export const usefulArtifact = e => artifactKinds.has(e?.kind) && (e.kind !== 'blocker' || (Boolean(String(e.jobId ?? '').trim()) && ms(e.recheckAt) !== null));

// Events that count for a task: those of its recipient, plus a PR claim the recipient holds on the
// task's PR (collab-pr-claim.mjs, one session per PR). Nobody else's event counts for the recipient.
export function ownEvents(task, claims = {}) {
  const own = (Array.isArray(task?.events) ? task.events : []).filter(e => e?.actor === task.recipient && ms(e.at) !== null);
  const claim = task?.pr ? claims[String(task.pr)] : null;
  if (claim && claim.session === task.recipient && ms(claim.at) !== null) own.push({ actor: task.recipient, kind: 'claim', at: claim.at });
  return own;
}

// Pure: where one task stands at `nowMs`. 'waiting' = still inside its limit, 'ok' = shown, 'overdue'.
export function clockState(task, nowMs, claims = {}) {
  const from = ms(task?.dispatchedAt);
  if (from === null || !task?.recipient) return { pickup: 'unknown', artifact: 'unknown' };
  const own = ownEvents(task, claims).filter(e => ms(e.at) >= from);
  const picked = own.some(e => pickupKinds.has(e.kind) || usefulArtifact(e));
  const made = own.some(usefulArtifact);
  const age = nowMs - from;
  return {
    pickup: picked ? 'ok' : age > pickupLimitMs ? 'overdue' : 'waiting',
    artifact: made ? 'ok' : age > artifactLimitMs ? 'overdue' : 'waiting',
  };
}

const stageText = {
  pickup: (t, mins) => `việc ${t.id}: ${t.recipient} chưa nhận thật sau ${mins} phút (cần lượt, claim hoặc nhánh của chính người nhận; ACK điều phối không tính)`,
  artifact: (t, mins) => `việc ${t.id}: ${t.recipient} chưa có kết quả trung gian sau ${mins} phút (commit, ca đỏ, phiếu review, hoặc blocker có job và giờ kiểm lại)`,
};

// Pure: warn each overdue stage once, on the task itself. Recipient, events and claims are never
// changed; done or cancelled tasks are skipped.
export function sweepTasks(store, { nowMs = Date.now(), claims = {} } = {}) {
  const tasks = store?.tasks && typeof store.tasks === 'object' ? store.tasks : {};
  const warnings = [];
  const next = {};
  for (const [id, task] of Object.entries(tasks)) {
    if (!task || ['done', 'cancelled'].includes(task.status)) { next[id] = task; continue; }
    const state = clockState({ ...task, id }, nowMs, claims);
    const warned = { ...(task.warned ?? {}) };
    for (const stage of ['pickup', 'artifact']) {
      if (state[stage] !== 'overdue' || warned[stage]) continue;
      warned[stage] = new Date(nowMs).toISOString();
      const mins = Math.round((nowMs - ms(task.dispatchedAt)) / 60000);
      warnings.push({ id, stage, recipient: task.recipient, dispatchedAt: task.dispatchedAt, text: stageText[stage]({ ...task, id }, mins) });
    }
    next[id] = { ...task, warned, state };
  }
  return { store: { ...store, tasks: next }, warnings };
}

const validId = v => /^[\w.#:-]{1,80}$/.test(String(v ?? ''));
export function addDispatch(store, { id, recipient, at, pr = null, by = null }) {
  if (!validId(id) || !validId(recipient)) throw new Error('mã việc hoặc người nhận không hợp lệ');
  if (ms(at) === null) throw new Error('thời điểm giao không hợp lệ');
  const tasks = { ...(store?.tasks ?? {}) };
  // A dispatch on file keeps its first time: sending it again does not reset the clock.
  if (tasks[id]) return { ...store, tasks };
  tasks[id] = { recipient, dispatchedAt: new Date(ms(at)).toISOString(), pr: pr ? Number(pr) : null, by, events: [], warned: {} };
  return { ...store, tasks };
}
export function addEvent(store, { id, actor, kind, at, jobId = null, recheckAt = null, ref = null }) {
  const task = store?.tasks?.[id];
  if (!task) throw new Error(`không có việc ${clean(id, 80)}`);
  if (!eventKinds.has(kind) || !validId(actor) || ms(at) === null) throw new Error('sự kiện không hợp lệ');
  const event = { actor, kind, at: new Date(ms(at)).toISOString(), ...(jobId ? { jobId: clean(jobId, 80) } : {}), ...(recheckAt ? { recheckAt } : {}), ...(ref ? { ref: clean(ref, 80) } : {}) };
  return { ...store, tasks: { ...store.tasks, [id]: { ...task, events: [...(task.events ?? []), event] } } };
}

// --- Retry rounds -------------------------------------------------------------------------------

// The family of an author-check failure: what failed, not where. CI gives its conclusion; a local
// run gives the guard, a dirty tree or a non-zero exit.
export function failFamily(result) {
  if (result?.guard) return 'guard';
  if (result?.ci) return `ci:${clean(result.ci, 30)}`;
  if (result?.dirty) return 'dirty';
  return `exit:${clean(String(result?.exitCode ?? 'unknown'), 20)}`;
}

// Pure: one failed round of `family` for item `key`, identified by `id` (the head SHA). The same id
// twice counts once. Returns the new state and whether this round stopped the automatic retry.
export function recordRound(state, key, family, { id, nowMs = Date.now() } = {}) {
  const k = String(key);
  const prev = state?.[k] ?? { firstSeenAt: new Date(nowMs).toISOString(), families: {} };
  const fam = prev.families?.[family] ?? { ids: [], allowed: 0, stoppedAt: null };
  // Codex r1 on #1066: a resume gives one more attempt, not one more head. The attempt is spent by
  // the next failure of the family even when the head did not change (the round count stays, as the
  // same head is one round), so an unchanged head cannot fail again and again after a resume.
  if (fam.ids.includes(id) && !fam.resumePending) return { state, entry: prev, rounds: fam.ids.length, stopped: Boolean(fam.stoppedAt), newlyStopped: false };
  const ids = fam.ids.includes(id) ? fam.ids : [...fam.ids, id];
  const over = Boolean(fam.resumePending) || ids.length >= retryStopAt + (fam.allowed ?? 0);
  const stoppedAt = over ? (fam.stoppedAt ?? new Date(nowMs).toISOString()) : null;
  const entry = { ...prev, lastAt: new Date(nowMs).toISOString(), families: { ...prev.families, [family]: { ...fam, ids, stoppedAt, resumePending: false } } };
  return { state: { ...state, [k]: entry }, entry, rounds: ids.length, stopped: Boolean(stoppedAt), newlyStopped: Boolean(stoppedAt) && !fam.stoppedAt };
}

// The family whose automatic retry is stopped for `key`, or null.
export function stoppedFamily(state, key) {
  const fams = state?.[String(key)]?.families ?? {};
  return Object.entries(fams).find(([, f]) => f?.stoppedAt)?.[0] ?? null;
}

// One more round after a root-cause note, never a reset: the total stays and the next failure of
// the family stops the retry again.
export function resumeOnce(state, key, family, { reason, nowMs = Date.now() } = {}) {
  const k = String(key);
  const fam = state?.[k]?.families?.[family];
  if (!fam?.stoppedAt) throw new Error('việc này không bị ngắt tự thử ở họ lỗi đó');
  if (String(reason ?? '').trim().length < 10) throw new Error('cần ghi nguyên nhân và ca tái hiện trước khi cho thử thêm');
  const resumes = [...(fam.resumes ?? []), { at: new Date(nowMs).toISOString(), reason: clean(reason, 300) }];
  return { ...state, [k]: { ...state[k], families: { ...state[k].families, [family]: { ...fam, allowed: fam.ids.length - retryStopAt + 1, stoppedAt: null, resumePending: true, resumes } } } };
}

const locked = (path, fn, busy = { status: 'busy' }) => withFileLock(`${path}.lock`, { staleMs: 60000, waitMs: 10000, busy }, fn);

// The tick's view of the retry rounds (collab-turn.mjs): read the stop, record a failed check.
export function retryRounds({ path = retryRoundsPath(), now = () => Date.now() } = {}) {
  return {
    stopped: key => stoppedFamily(readJson(path, {}), key),
    record: (key, family, id) => locked(path, () => {
      const step = recordRound(readJson(path, {}), key, family, { id, nowMs: now() });
      writeJson(path, step.state);
      return { rounds: step.rounds, stopped: step.stopped, newlyStopped: step.newlyStopped };
    }),
  };
}

// The tick's sweep (collab-turn.mjs): warn once per overdue stage and keep the warning on the task.
export function sweepTaskClock({ path = taskClockPath(), nowMs = Date.now(), claims = {} } = {}) {
  return locked(path, () => {
    const { store, warnings } = sweepTasks(readJson(path, { tasks: {} }), { nowMs, claims });
    if (warnings.length) writeJson(path, store);
    return warnings;
  }, []);
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const val = flag => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
  const nowIso = new Date().toISOString();
  try {
    if (args.includes('--dispatch')) {
      const path = taskClockPath();
      locked(path, () => writeJson(path, addDispatch(readJson(path, { tasks: {} }), { id: val('--dispatch'), recipient: val('--to'), at: val('--at') ?? nowIso, pr: val('--pr'), by: val('--by') })));
    } else if (args.includes('--event')) {
      const path = taskClockPath();
      locked(path, () => writeJson(path, addEvent(readJson(path, { tasks: {} }), { id: val('--event'), actor: val('--actor'), kind: val('--kind'), at: val('--at') ?? nowIso, jobId: val('--job'), recheckAt: val('--recheck'), ref: val('--ref') })));
    } else if (args.includes('--resume')) {
      const path = retryRoundsPath();
      locked(path, () => writeJson(path, resumeOnce(readJson(path, {}), val('--resume'), val('--family'), { reason: val('--reason') })));
    } else if (args.includes('--sweep')) {
      process.stdout.write(`${JSON.stringify(sweepTaskClock())}\n`);
    } else {
      process.stderr.write('Usage: node scripts/collab-task-clock.mjs --dispatch ID --to SESSION [--pr N] [--at ISO] [--by WHO]\n'
        + '       node scripts/collab-task-clock.mjs --event ID --actor SESSION --kind turn|claim|branch|ack|commit|red-test|verdict|blocker [--job J --recheck ISO] [--ref R]\n'
        + '       node scripts/collab-task-clock.mjs --sweep\n'
        + '       node scripts/collab-task-clock.mjs --resume PR --family F --reason "nguyên nhân + ca tái hiện"\n');
      process.exitCode = 2;
    }
  } catch (error) { process.stderr.write(`collab-task-clock: ${clean(error.message, 300)}\n`); process.exitCode = 1; }
}
