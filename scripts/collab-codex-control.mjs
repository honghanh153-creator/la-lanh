// Short Codex control turns (owner-approved 7-day plan of 05.12.2026, step 2; unified plan §1).
//
// Codex is the one controlling agent, but not as a long chat thread: both Codex coordinator threads
// stopped for more than 14 hours on 05.12 and nobody noticed. The machine (this file, called by the
// collab tick) keeps the rhythm and the ledger; it calls Codex once, read-only and short, only when
// there are undecided facts that need a judgment, and records the decision.
//
// Rules this file enforces (each has a test in collab-codex-control.test.mjs):
// - OFF until proven (Codex r1 on #1073, item 1). The consumer runs only when a capability receipt
//   (<stateDir>/state/codex-control-capability.json) names the exact argv hash and Codex version this
//   file would run. Without it every call is "disabled": nothing is counted, nothing is called. This
//   PR does not write that receipt; it comes from a separate, approved capability run.
// - Locked-down runtime. `controlArgs` ignores the user config and rules, disables every tool family
//   (shell, apps, plugins, MCP-backed tools, browser, computer use, hooks, multi-agent, exec, images)
//   and sets the shell environment policy to inherit nothing. `controlEnv` passes only PATH, HOME,
//   LANG and CODEX_HOME (auth): no tokens or other secrets. The working directory is empty.
// - Pending facts, never lost. A fact (an overdue stage, a stopped PR at its head, an idle 7-week
//   lane on a day) is kept as pending until a decision covers it. A one-shot fact (an overdue warning)
//   stays pending after its round; a standing fact (a stopped PR, an idle lane) is dropped when it is
//   no longer true. Each fact is pinned to its generation: the task's dispatch time, the PR head and
//   base, the day. A new head is a new fact; the retry total is not reset (collab-task-clock owns it).
// - No call without new facts. Nothing pending: no call. A batch whose call failed is not sent again
//   as it was, and its facts go behind the facts never sent, so a failed batch never blocks a waiting
//   or new fact. Decided facts are never sent again.
// - Own budget inside the day cap. At most `controlDailyMax` control turns a day, each counted by
//   countCodexRun (R8: the same cap and night reserve as reviews). Hours: nightWindow (R9).
// - Provider limit by channel and exit, not by any word anywhere (item 2). Only a non-zero exit whose
//   stderr carries a provider limit, with no final message written, is a limit: the count is refunded,
//   the facts stay pending and nothing is called until the reset time (or 30 minutes). A schema error
//   or a model answer that mentions "quota" is an ordinary failure: the run stays counted.
// - Re-check before use (item 3). After the call, a decision on a PR whose head moved, or on a task
//   that was re-dispatched, is stale: it is recorded as such and not published.
// - Decisions are recorded, not delivered (item 4). They go to <stateDir>/state/codex-control.json
//   and the tick's claude-queue.json with `delivered: false`. No reader delivers them to the
//   recipient yet; nothing here merges, labels, comments, moves a claim or reassigns a task.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFileLock } from './collab-lock.mjs';
import { clean, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';
import { countCodexRun, nightWindow, refundCodexRun } from './collab-controller-contract.mjs';
import { runGroup } from './collab-heal.mjs';
import { fencedWrite, leaseHolds } from './collab-writer.mjs';

// A control-state write that a stale coordinator epoch (or a busy writer lock) refused: the round
// stops there and writes nothing more (Codex fence review of 94e5283e, STATE1).
class RefusedWrite extends Error { constructor(status) { super(`control write ${status}`); this.status = status; } }
import { parseResetAt } from './collab-agents.mjs';
import { isMain } from './is-main.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const controlSchemaPath = join(here, 'codex-control-schema.json');
export const controlPath = () => join(stateDir, 'state', 'codex-control.json');
export const capabilityPath = () => join(stateDir, 'state', 'codex-control-capability.json');
export const codexBin = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
export const codexModel = 'gpt-6.1-sol';
export const controlDailyMax = 12;
export const controlTimeoutMs = 8 * 60000;
export const limitCooldownMs = 30 * 60000;
export const overdueKeepMs = 24 * 3600000;
export const controlActions = ['wait', 'nudge', 'handoff-check', 'keep-stopped', 'owner-item'];
// Every tool family this Codex build lists (`codex features list`, 0.171): all off for a control turn.
export const disabledFeatures = ['shell_tool', 'shell_snapshot', 'unified_exec', 'unified_exec_tty', 'write_stdin_approval', 'apps', 'plugins', 'remote_plugin',
  'plugin_sharing', 'skill_search', 'skill_mcp_dependency_install', 'tool_suggest', 'tool_call_mcp_elicitation', 'computer_use', 'browser_use', 'browser_use_external',
  'browser_use_full_cdp_access', 'browser_annotation_api', 'in_app_browser', 'in_app_local_automation', 'image_generation', 'view_image', 'multi_agent', 'hooks',
  'goals', 'code_mode_host', 'code_mode_host_grpc', 'workspace_dependencies', 'worktrees', 'sleep_tool', 'daemon_auto_start'];
const historyKeep = 30;
const decidedKeep = 300;

// The argv of a control run. `dir`, `outPath` are placeholders in the hash (they differ per run).
export function controlArgs({ dir = '<dir>', outPath = '<out>', schema = controlSchemaPath, model = codexModel } = {}) {
  return [...disabledFeatures.flatMap(f => ['--disable', f]),
    'exec', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check', '-s', 'read-only', '--ephemeral', '-m', model,
    '-c', 'model_reasoning_effort="medium"', '-c', 'shell_environment_policy.inherit="none"',
    '-C', dir, '--output-schema', schema, '-o', outPath, '--color', 'never', '-'];
}
export const argvHash = () => createHash('sha256').update(JSON.stringify(controlArgs({ schema: '<schema>' }))).digest('hex');

// Only what Codex needs to start and authenticate; no tokens, keys or other inherited variables.
export function controlEnv(env = process.env) {
  const keep = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8' };
  if (env.HOME) keep.HOME = env.HOME;
  if (env.CODEX_HOME) keep.CODEX_HOME = env.CODEX_HOME;
  return keep;
}

export function codexVersion(run = execFileSync) {
  try { return String(run(codexBin, ['--version'], { encoding: 'utf8', timeout: 20000 })).trim(); } catch { return null; }
}

// ON only with a capability receipt for this exact argv, Codex version and executable (fail-closed).
// Codex r2 on #1073: `--disable` and `features list` do not prove the tool registry (a family such as
// unified_exec still lists as on), so a receipt must come from a separate capability run that proves
// tool access, coordinated with the root controller. This file never writes the receipt.
export function executableHash(file = codexBin) {
  try { return createHash('sha256').update(readFileSync(file)).digest('hex'); } catch { return null; }
}
export function capability({ path = capabilityPath(), version = codexVersion, executable = () => executableHash() } = {}) {
  const receipt = readJson(path, null);
  if (!receipt) return { on: false, reason: 'chưa có biên nhận kiểm năng lực' };
  if (receipt.argvHash !== argvHash()) return { on: false, reason: 'biên nhận cho argv khác' };
  const v = typeof version === 'function' ? version() : version;
  if (!v || receipt.codexVersion !== v) return { on: false, reason: 'biên nhận cho phiên bản Codex khác' };
  const exe = typeof executable === 'function' ? executable() : executable;
  if (!exe || receipt.executablePath !== codexBin || receipt.executableSha256 !== exe) return { on: false, reason: 'biên nhận cho tệp chạy Codex khác' };
  if (receipt.toolRegistryProof !== true) return { on: false, reason: 'biên nhận chưa chứng minh danh sách công cụ' };
  return { on: true, reason: 'đã kiểm năng lực' };
}

const code = v => clean(String(v ?? ''), 80).replace(/[^\w.#:@/-]/g, '_');
const short = v => (code(v) || 'none').slice(0, 12);

// Pure: this round's facts, as fixed codes, each pinned to its generation (`key`).
export function controlInputs({ clockWarnings = [], retryStopped = [], lanes = {} } = {}, { date = vnNow().date } = {}) {
  const items = [];
  for (const w of clockWarnings) {
    const gen = code(w.dispatchedAt);
    items.push({ kind: 'overdue', ref: `task:${code(w.id)}`, key: `task:${code(w.id)}@${gen}#${code(w.stage)}`, stage: code(w.stage), recipient: code(w.recipient), dispatchedAt: gen });
  }
  for (const r of retryStopped) {
    const pr = Number(r.pr);
    items.push({ kind: 'retry-stopped', ref: `pr:${pr}`, key: `pr:${pr}@${short(r.head)}:${short(r.tip)}#${code(r.family)}`, family: code(r.family), head: short(r.head), base: short(r.tip) });
  }
  const plan = lanes?.plan7w;
  if (plan && !plan.inProgress && !plan.inReview) items.push({ kind: 'plan-lane-idle', ref: 'lane:plan7w', key: `lane:plan7w@${code(date)}` });
  return items.sort((a, b) => a.key.localeCompare(b.key));
}

const sendable = items => items.map(({ firstSeenAt, ...item }) => item);
export const inputHash = items => createHash('sha256').update(JSON.stringify(sendable(items))).digest('hex');

// Pure: pending facts after this round. One-shot facts stay until decided (at most a day); standing
// facts stay only while they are still true; decided keys never come back; keys held for a re-check
// (`skip`) are not sent again. Anti on #1073 (P1-3): one fact per ref, the newest generation wins
// (an overdue task redispatched later replaces its older warning; the task clock is not touched).
// Codex auto-2/3 on #1073: inside one dispatch the stages escalate in the task clock's own order
// (pickup at 30 minutes, artifact at 60). The later stage replaces the earlier one for the same task
// and dispatch; the order is this list, never the spelling of the key.
const generation = i => (i.kind === 'overdue' ? String(i.dispatchedAt ?? '') : String(i.firstSeenAt ?? ''));
export const overdueStages = ['pickup', 'artifact'];
const stageRank = i => (i.kind === 'overdue' ? overdueStages.indexOf(i.stage) : -1);
// True when fact `a` replaces fact `b` of the same ref: a newer generation, or a later stage of the same one.
const supersedes = (a, b) => generation(a) > generation(b) || (generation(a) === generation(b) && stageRank(a) > stageRank(b));
export function newestPerRef(items = []) {
  const best = new Map();
  for (const i of items) { const b = best.get(i.ref); if (!b || supersedes(i, b) || (!supersedes(b, i) && i.key > b.key)) best.set(i.ref, i); }
  return [...best.values()];
}
export function mergePending(previous = [], current = [], { decided = {}, skip = {}, nowMs = Date.now() } = {}) {
  const now = new Set(current.map(i => i.key));
  const out = i => decided[i.key] || skip[i.key];
  const seen = new Set();
  const kept = previous.filter(i => !out(i) && !seen.has(i.key) && seen.add(i.key) && (i.kind === 'overdue' ? nowMs - Date.parse(i.firstSeenAt) < overdueKeepMs : now.has(i.key)));
  const have = new Set(kept.map(i => i.key));
  const added = current.filter(i => !out(i) && !have.has(i.key)).map(i => ({ ...i, firstSeenAt: new Date(nowMs).toISOString() }));
  return newestPerRef([...kept, ...added]).sort((a, b) => a.key.localeCompare(b.key));
}

// Pure: the facts one call carries. The answer holds at most `controlBatchMax` decisions (the schema's
// maxItems), so a call never carries more facts than it can answer; the oldest go first and the rest
// stay pending for a later call (Codex auto-2/3 on #1073).
// Codex auto-4 on #1073: a batch whose call failed (error or invalid reply) must not block the facts
// behind it. Facts that were in a failed call (`failedKeys`) go after the facts never sent, so a
// waiting or new fact is always in the next batch; the failed ones fill the rest, oldest first.
export const controlBatchMax = 20;
export function callBatch(pending = [], { failedKeys = {} } = {}) {
  const failed = i => (failedKeys[i.key] ? 1 : 0);
  return [...pending].sort((a, b) => failed(a) - failed(b) || String(a.firstSeenAt ?? '').localeCompare(String(b.firstSeenAt ?? '')) || a.key.localeCompare(b.key)).slice(0, controlBatchMax);
}

// Every batch whose call failed, not only the last one: with more than one batch of failed facts the
// selection must not alternate between them and call again with nothing new.
const failedKeep = 50;
const failedHashes = state => new Set([...(state.failedBatches ?? []), ...(['error', 'invalid'].includes(state.last?.status) ? [state.last.hash] : [])]);
const withFailed = (cur, hash, batch, at) => ({
  failedBatches: [...(cur.failedBatches ?? []).filter(h => h !== hash), hash].slice(-failedKeep),
  failedKeys: { ...(cur.failedKeys ?? {}), ...Object.fromEntries(batch.map(i => [i.key, at])) },
});

// Pure: may this round call Codex? `pending` is the batch one call would carry. Returns { call, reason, hash }.
export function shouldCall(pending, { state = {}, date, window = { open: true }, nowMs = Date.now() } = {}) {
  if (!pending.length) return { call: false, reason: 'idle', hash: null };
  const hash = inputHash(pending);
  if (Date.parse(state.cooldownUntil ?? '') > nowMs) return { call: false, reason: 'cooldown', hash };
  if (failedHashes(state).has(hash)) return { call: false, reason: 'unchanged', hash };
  // Claude probe on 6e975f26: after a failed call, a batch made only of facts that were already in a
  // failed call carries nothing new, whatever its hash. A standing fact that goes away shifts the
  // batch to a new combination of the same failed facts; that is not a reason to call again. After a
  // successful call the remaining failed facts may go (the provider answers again).
  // #1081: the episode is the failure history itself, not the last call's status. A provider limit
  // neither records nor clears it, so a limit in the middle of an episode must not reopen the calls;
  // only a valid answer (which clears `failedKeys`) or a fact never sent does.
  const failedKeys = state.failedKeys ?? {};
  if (pending.every(i => failedKeys[i.key])) return { call: false, reason: 'unchanged', hash };
  if (!window.open) return { call: false, reason: 'outside-hours', hash };
  const used = state.date === date ? Number(state.count) || 0 : 0;
  if (used >= controlDailyMax) return { call: false, reason: 'control-budget', hash };
  return { call: true, reason: 'new-input', hash };
}

export function renderPrompt(items) {
  return [
    'You are the single controller of a two-project agent workflow (Claude and Anti write, you review and decide).',
    'The machine keeps the ledger. It calls you only when there are undecided facts that need a judgment.',
    'Decide one action per fact (by its ref). Allowed actions:',
    '- wait: nothing to do yet; the clock or the normal gates will handle it.',
    '- nudge: the named recipient should act on this task now (say what the next useful artifact is).',
    '- handoff-check: the holder may have stopped; a handover needs proof the holder stopped (never steal a live claim).',
    '- keep-stopped: the automatic retry stays stopped until someone writes a root cause and a reproducing case.',
    '- owner-item: this needs the owner, and only for cost/access, release, sensitive copy, or new personal-data collection.',
    'Never propose merging, deploying, removing holds, raising caps, or changing scope. You have no tools.',
    'Write each reason in short plain Vietnamese (one sentence, no code names beyond the ref).',
    'Facts (JSON, machine codes only):',
    JSON.stringify(sendable(items).map(({ key, ...item }) => item), null, 1),
  ].join('\n');
}

// Pure: keep only well-formed decisions on refs that were sent.
export function validDecisions(out, items) {
  const refs = new Set(items.map(i => i.ref));
  const list = Array.isArray(out?.decisions) ? out.decisions : [];
  return list.filter(d => d && refs.has(d.ref) && controlActions.includes(d.action)).slice(0, controlBatchMax)
    .map(d => ({ ref: d.ref, action: d.action, reason: clean(String(d.reason ?? ''), 300) }));
}

// Pure: a provider limit is read from the exit and stderr only, and only when no final message was
// written. stdout carries the model's own text, which may say anything, including "quota".
const limitText = /usage limit|rate limit|rate_limit_exceeded|insufficient_quota|too many requests|\b429\b/i;
export function classifyRun({ status, stderr = '', outputWritten = false }) {
  if (status === 0) return outputWritten ? 'ok' : 'error';
  if (!outputWritten && status !== 124 && limitText.test(String(stderr)) && !/schema/i.test(String(stderr))) return 'limit';
  return 'error';
}

// The real call: one locked-down, read-only, ephemeral Codex run in an empty directory.
export function callCodex(prompt, { run = runGroup, timeoutMs = controlTimeoutMs, env = process.env } = {}) {
  const dir = join(stateDir, 'control-run');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const outPath = join(dir, 'out.json');
  const result = run(codexBin, controlArgs({ dir, outPath }), { cwd: dir, env: controlEnv(env), stdio: 'pipe', encoding: 'utf8', input: prompt, timeoutMs, maxBuffer: 16 * 1024 * 1024 });
  const outputWritten = existsSync(outPath);
  const kind = classifyRun({ status: result?.status, stderr: result?.stderr, outputWritten });
  if (kind === 'ok') {
    try { return { status: 'ok', out: JSON.parse(readFileSync(outPath, 'utf8')) }; } catch { return { status: 'error', error: 'kết quả không phải JSON' }; }
  }
  const stderr = String(result?.stderr ?? '');
  return { status: kind, error: clean(stderr.trim().split('\n').slice(-3).join(' '), 300) || `exit ${result?.status}`, untilMs: kind === 'limit' ? parseResetAt(stderr) : null };
}

// Re-check one fact against the live state: 'current', 'moved' (confirmed: another head or generation,
// or the task is done/cancelled) or 'unknown' (no reader, a read that failed, nothing returned).
// Anti on #1073 (P1-1): only a confirmed move retires a fact; an unknown one is held and re-checked,
// never decided and never sent to the model again just because a read failed.
export function liveStatus(item, { headOf, taskOf } = {}) {
  if (item.kind === 'retry-stopped') {
    let head = null;
    try { head = headOf ? headOf(Number(item.ref.slice(3))) : null; } catch { return 'unknown'; }
    if (!/^[0-9a-f]{40}$/.test(String(head ?? ''))) return 'unknown';
    return short(head) === item.head ? 'current' : 'moved';
  }
  if (item.kind === 'overdue') {
    let task = null;
    try { task = taskOf ? taskOf(item.ref.slice(5)) : null; } catch { return 'unknown'; }
    if (!task || typeof task !== 'object') return 'unknown';
    if (['done', 'cancelled'].includes(task.status) || code(task.dispatchedAt) !== item.dispatchedAt) return 'moved';
    return 'current';
  }
  return 'current';
}

// One durable attempt per call (Codex r2 on #1073, item 2). The canonical ledger keeps every key it
// counted, also after a refund, so a resumed call needs a new key: control:<date>:<hash16>:<n>. The
// attempt is written before the count and updated after each step, so a crash or a failed refund
// is seen by the next round: a refund that did not land stays "refund-pending" and is retried, never
// reported as done; a call that never finished is "abandoned" after the timeout and stays counted.
// Codex r3 on #1073: (A) while a refund is pending no new attempt starts, so the obligation (its key
// and ledger path) is never overwritten, through any number of busy rounds and past the cooldown;
// (B) the control budget (12 a day) is spent with the reservation, in the same write, before the
// ledger can count the run, so a crash at any point after it (also between the ledger count and the
// next write) or an abandoned call still uses it. Only a ledger answer that it did not count, or a
// refund that really landed, gives it back; a count that throws is unknown and stays spent.
const inFlightMs = controlTimeoutMs + 5 * 60000;
// A refund that landed gives back one unit of the control budget of the day the attempt counted on.
const giveBack = (state, attempt) => (state.date && state.date === attempt.date ? { count: Math.max(0, (Number(state.count) || 0) - 1) } : {});
function reconcileAttempt(attempt, { refund, nowMs, writer, log }) {
  if (!attempt) return attempt;
  if (attempt.status === 'refund-pending') {
    let r = null;
    try { r = refund({ key: attempt.key, path: attempt.path, nowMs, writer }); } catch (error) { r = { status: 'error', error: clean(error.message, 120) }; }
    if (['refunded', 'duplicate', 'not-counted'].includes(r?.status)) { log(`codex control: đã trả lại lượt ${attempt.key}`); return { ...attempt, status: 'refunded', refundedAt: new Date(nowMs).toISOString() }; }
    return { ...attempt, refundTries: (attempt.refundTries ?? 0) + 1 };
  }
  if (['reserving', 'calling'].includes(attempt.status) && nowMs - Date.parse(attempt.at) > inFlightMs) return { ...attempt, status: 'abandoned' };
  return attempt;
}

// One control step for a tick round. Returns { status, reason?, hash?, decisions?, latest }.
// Facts are merged into the pending list on every round, also while the consumer is OFF (Codex r2,
// item 1): a one-shot overdue warning seen while OFF is still pending when it is turned on.
export function runControl(facts, { path = controlPath(), nowMs = Date.now(), date = vnNow(new Date(nowMs)).date, window = nightWindow({ nowMs }), gate = () => capability(),
  count = countCodexRun, refund = refundCodexRun, codex = callCodex, headOf, taskOf, log = () => {}, writer = {}, persistOnly = false } = {}) {
  const current = controlInputs(facts, { date });
  // Every write of the control state goes through fencedWrite under the writer lock: the epoch is
  // checked and the file written in one step, so a tick that lost the lease changes nothing.
  const fence = { epoch: writer.epoch ?? null, ...(writer.lease ? { lease: writer.lease } : {}), waitMs: writer.waitMs ?? 10000 };
  const put = mutate => { const r = fencedWrite(path, cur => mutate(cur ?? {}), { ...fence, fallback: {} }); if (r?.status !== 'applied') throw new RefusedWrite(r?.status ?? 'busy'); };
  const body = () => {
    const state = readJson(path, {});
    const decided = { ...(state.decided ?? {}) };
    // Facts held for a re-check (P1-1) and undelivered decisions (P1-2) are re-checked every round.
    const live = item => liveStatus(item, { headOf, taskOf });
    const freshest = newestPerRef([...current, ...(state.pending ?? [])]);
    const superseded = item => freshest.some(f => f.ref === item.ref && f.key !== item.key && supersedes(f, item));
    // Codex auto-2/3 on #1073 (finding 3): the tick calls this right after the task-clock sweep, before
    // the plan gate, so a one-shot warning first seen while the plan is being made, held, waiting or
    // closed is pending when the plan opens. It only adds the round's warnings to the pending list:
    // no gate, no count, no model call, no GitHub read; standing facts and decisions are left alone.
    if (persistOnly) {
      const out = { ...decided, ...Object.fromEntries((state.held ?? []).map(h => [h.item.key, true])) };
      const standing = (state.pending ?? []).filter(i => i.kind !== 'overdue');
      const pending = mergePending(state.pending ?? [], [...current.filter(i => i.kind === 'overdue'), ...standing], { decided: out, nowMs });
      put(cur => ({ ...cur, pending }));
      return { status: 'kept', pending: pending.length };
    }
    const held = [];
    // Held facts that no decision covers go back to pending (finding 1): only an answer or a confirmed
    // move retires a fact.
    const returned = [];
    const opened = [...(state.open ?? [])].filter(o => nowMs - Date.parse(o.at) < overdueKeepMs);
    for (const h of state.held ?? []) {
      const st = superseded(h.item) ? 'moved' : live(h.item);
      if (st === 'unknown' && nowMs - Date.parse(h.at) < overdueKeepMs) { held.push(h); continue; }
      if (!h.decision && st !== 'moved') { returned.push(h.item); continue; }
      decided[h.item.key] = h.at;
      if (st === 'current' && h.decision) opened.push({ ...h.decision, key: h.item.key, item: h.item, at: h.at, delivered: false });
    }
    const open = keepOpen(opened.filter(o => !superseded(o.item) && live(o.item) !== 'moved'));
    const pending = mergePending([...(state.pending ?? []), ...returned], current, { decided, skip: Object.fromEntries(held.map(h => [h.item.key, true])), nowMs });
    const write = patch => put(cur => ({ ...cur, ...patch }));
    const attempt = reconcileAttempt(state.attempt, { refund, nowMs, writer, log });
    const refundedNow = state.attempt?.status === 'refund-pending' && attempt?.status === 'refunded';
    // A failed mark lives only as long as its fact is pending.
    const pendingKeys = new Set(pending.map(i => i.key));
    const failedKeys = Object.fromEntries(Object.entries(state.failedKeys ?? {}).filter(([k]) => pendingKeys.has(k)));
    write({ pending, held, open, failedKeys, decided: trimDecided(decided), ...(attempt ? { attempt } : {}), ...(refundedNow ? giveBack(state, attempt) : {}) });
    // The budget and the attempt numbers are read again after that write, so a unit given back
    // just now is not spent again from the stale copy.
    Object.assign(state, readJson(path, {}));
    const cap = gate();
    if (!cap?.on) return { status: 'disabled', reason: cap?.reason ?? 'chưa bật', pending: pending.length };
    if (attempt && ['reserving', 'calling'].includes(attempt.status)) return { status: 'in-flight', hash: attempt.hash };
    if (attempt?.status === 'refund-pending') return { status: 'refund-pending', hash: attempt.hash, key: attempt.key };
    // One call carries at most controlBatchMax facts; the hash, the prompt and the answer are about
    // that batch only. Facts outside it are untouched and wait for a later call. Facts of a failed
    // call go last, so they never keep an unsent fact out of the batch (auto-4).
    const batch = callBatch(pending, { failedKeys });
    const decision = shouldCall(batch, { state, date, window, nowMs });
    if (!decision.call) return { status: decision.reason, hash: decision.hash };
    const { hash } = decision;
    const used = state.date === date ? Number(state.count) || 0 : 0;
    const n = (Number(state.attempts?.[hash]) || 0) + 1;
    const key = `control:${date}:${hash.slice(0, 16)}:${n}`;
    const at = new Date(nowMs).toISOString();
    // Codex review of afa182b6: the local unit is spent in the same write as the reservation, before
    // the ledger can count, so a process that dies between the count and the next write loses nothing.
    write({ attempts: Object.fromEntries([...Object.entries(state.attempts ?? {}).filter(([h]) => h !== hash), [hash, n]].slice(-50)), date, count: used + 1, attempt: { key, hash, n, status: 'reserving', at, date } });
    const finish = (status, extra = {}, patch = {}) => {
      const entry = { at, hash, attempt: n, status, items: batch.length, waiting: pending.length - batch.length, ...extra };
      // A valid answer ends the failure history (independent check of 8254c592): Codex answers again,
      // so facts held back by an earlier failed batch may go once more. A new failure records it again,
      // so repeated failures stay deduplicated. A provider limit neither records nor clears it.
      put(cur => ({ ...cur, ...patch, ...(['error', 'invalid'].includes(status) ? withFailed(cur, hash, batch, at) : status === 'ok' ? { failedBatches: [], failedKeys: {} } : {}), last: entry, history: [...(cur.history ?? []), entry].slice(-historyKeep) }));
      return entry;
    };
    let counted = null;
    try { counted = count({ key, auto: true, nowMs, writer }); } catch (error) {
      // Unknown whether the ledger counted: the unit stays spent (conservative), never "not-counted".
      write({ attempt: { key, hash, n, status: 'count-unknown', at, date, reason: clean(error.message, 120) } });
      log(`codex control: không rõ đã đếm chưa (${clean(error.message, 120)}); giữ lượt đã trừ`);
      return { status: 'count-unknown', hash };
    }
    if (counted?.status !== 'counted') {
      // The ledger answered that it did not count: the reserved unit comes back.
      write({ attempt: { key, hash, n, status: 'not-counted', at, date, reason: counted?.status ?? 'unknown' }, ...giveBack(readJson(path, {}), { date }) });
      log(`codex control: không gọi (${counted?.status ?? 'unknown'}${counted?.reason ? `: ${counted.reason}` : ''})`);
      return { status: `count-${counted?.status ?? 'unknown'}`, hash };
    }
    // The unit was spent with the reservation above; the attempt now records the ledger day.
    write({ attempt: { key, hash, n, status: 'calling', at, date, path: counted.path } });
    const run = codex(renderPrompt(batch));
    // The model turn can take minutes. A tick that lost the lease meanwhile stops here, before any
    // outcome, refund or write: pending, the attempt ("calling") and the spent unit stay as they were
    // for the new holder (it sees the attempt in flight, then abandoned, and resumes the facts).
    if (!leaseHolds(fence.epoch, writer.lease)) { log('codex control: mất lease trong lúc gọi; không ghi gì'); return { status: 'fenced', hash }; }
    if (run.status === 'limit') {
      const until = new Date(Number.isFinite(run.untilMs) && run.untilMs > nowMs ? run.untilMs : nowMs + limitCooldownMs).toISOString();
      const settled = reconcileAttempt({ key, hash, n, status: 'refund-pending', at, date, path: counted.path }, { refund, nowMs, writer, log });
      finish('limit', { until, refund: settled.status }, { cooldownUntil: until, attempt: settled, ...(settled.status === 'refunded' ? giveBack(readJson(path, {}), settled) : {}) });
      log(`codex control: nhà cung cấp hết lượt; ${settled.status === 'refunded' ? 'đã trả lại lượt đếm' : 'chưa trả được lượt đếm, sẽ thử lại'}; giữ ${pending.length} việc chờ tới ${until}`);
      return { status: 'limit', hash, until, refund: settled.status };
    }
    if (run.status !== 'ok') { finish('error', { error: run.error }, { attempt: { key, hash, n, status: 'spent', at, date } }); log(`codex control: lỗi (${run.error})`); return { status: 'error', hash }; }
    const decisions = validDecisions(run.out, batch);
    if (!decisions.length) { finish('invalid', {}, { attempt: { key, hash, n, status: 'spent', at, date } }); log('codex control: Codex không trả quyết định hợp lệ'); return { status: 'invalid', hash }; }
    // One decision per ref, applied to the newest generation of that ref (pending has one per ref).
    // current → decided and published; moved (confirmed) → decided, the decision is stale; unknown →
    // held with its decision for a re-check, neither decided nor sent again.
    // A fact the answer does not cover (a partial reply) stays pending and is sent again, unless the
    // re-check confirms it is obsolete (finding 1). Only answered or confirmed-obsolete facts retire.
    const byRef = new Map(decisions.map(d => [d.ref, d]));
    const nextHeld = [...held];
    const nextOpen = [...open];
    const checked = [];
    const settled = new Set();
    let unanswered = 0;
    for (const item of batch) {
      const d = byRef.get(item.ref) ?? null;
      const st = live(item);
      if (!d && st !== 'moved') { unanswered++; continue; }
      settled.add(item.key);
      if (st === 'unknown') { nextHeld.push({ item, decision: d, at }); checked.push({ ...d, key: item.key, stale: false, held: true, delivered: false }); continue; }
      decided[item.key] = at;
      if (!d) continue;
      checked.push({ ...d, key: item.key, stale: st !== 'current', delivered: false });
      if (st === 'current') nextOpen.push({ ...d, key: item.key, item, at, delivered: false });
    }
    const published = checked.filter(d => !d.stale && !d.held);
    finish('ok', { decisions: checked, unanswered }, { decided: trimDecided(decided), pending: pending.filter(i => !settled.has(i.key)), held: nextHeld.slice(-decidedKeep), open: keepOpen(nextOpen), attempt: { key, hash, n, status: 'spent', at, date } });
    for (const d of checked) log(`codex control: ${d.stale ? '(cũ, bỏ) ' : d.held ? '(chờ kiểm lại) ' : ''}${d.action} ${d.ref}: ${d.reason}`);
    return { status: 'ok', hash, decisions: published, stale: checked.filter(d => d.stale).length, held: checked.filter(d => d.held).length, unanswered, waiting: pending.length - batch.length };
  };
  const result = withFileLock(`${path}.lock`, { busy: { status: 'busy' }, staleMs: inFlightMs }, () => {
    try { return body(); } catch (error) {
      if (!(error instanceof RefusedWrite)) throw error;
      log(`codex control: không ghi (${error.status})`);
      return { status: error.status === 'fenced' ? 'fenced' : 'write-busy' };
    }
  });
  if (persistOnly) return result;
  // Item 4: the reader always sees the undelivered decisions, also on the idle rounds after them.
  return { ...result, latest: latestDecisions({ path, nowMs, headOf, taskOf }) };
}

// Undelivered decisions are kept apart from last/history (Anti P1-2 on #1073): one per ref (the
// newest), pinned to the key of the fact they decided, at most a day, at most openKeep.
const openKeep = 50;
function keepOpen(list) {
  const byRef = new Map();
  for (const o of list) { const b = byRef.get(o.ref); if (!b || String(o.at) >= String(b.at)) byRef.set(o.ref, o); }
  return [...byRef.values()].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-openKeep);
}
const trimDecided = d => Object.fromEntries(Object.entries(d).sort((a, b) => String(a[1]).localeCompare(String(b[1]))).slice(-decidedKeep));

// The undelivered decisions a reader may act on, under a day old. Each round re-checks them and drops
// the ones whose head moved or whose task closed. A reader that passes headOf/taskOf (the tick does)
// gets them re-checked again at read time (Anti P2): only 'current' ones are shown; an unreadable
// one stays stored for the next round. A reader without them sees what the last round kept.
export function latestDecisions({ path = controlPath(), nowMs = Date.now(), headOf, taskOf } = {}) {
  const open = readJson(path, {})?.open ?? [];
  const check = headOf || taskOf;
  return open.filter(o => nowMs - Date.parse(o.at) < overdueKeepMs && (!check || liveStatus(o.item ?? {}, { headOf, taskOf }) === 'current'))
    .map(({ item, ...d }) => ({ ...d, delivered: false }));
}

// CLI: --status (default) prints the state and whether the consumer is on; --dry-run reads facts on stdin.
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--dry-run')) {
    const facts = JSON.parse(readFileSync(0, 'utf8'));
    const state = readJson(controlPath(), {});
    const pending = mergePending(state.pending ?? [], controlInputs(facts), { decided: state.decided ?? {}, skip: Object.fromEntries((state.held ?? []).map(h => [h.item.key, true])) });
    console.log(JSON.stringify({ capability: capability(), pending, decision: shouldCall(callBatch(pending, { failedKeys: state.failedKeys ?? {} }), { state, date: vnNow().date, window: nightWindow() }) }, null, 2));
  } else {
    console.log(JSON.stringify({ capability: capability(), argvHash: argvHash(), state: readJson(controlPath(), {}) }, null, 2));
  }
}
