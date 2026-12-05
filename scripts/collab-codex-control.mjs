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
// - No call without new facts. Nothing pending: no call. The same pending set whose last call failed
//   is not sent again. Decided facts are never sent again.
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

// ON only with a capability receipt for this exact argv and Codex version (fail-closed).
export function capability({ path = capabilityPath(), version = codexVersion } = {}) {
  const receipt = readJson(path, null);
  if (!receipt) return { on: false, reason: 'chưa có biên nhận kiểm năng lực' };
  if (receipt.argvHash !== argvHash()) return { on: false, reason: 'biên nhận cho argv khác' };
  const v = typeof version === 'function' ? version() : version;
  if (!v || receipt.codexVersion !== v) return { on: false, reason: 'biên nhận cho phiên bản Codex khác' };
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
// facts stay only while they are still true; decided keys never come back.
export function mergePending(previous = [], current = [], { decided = {}, nowMs = Date.now() } = {}) {
  const now = new Set(current.map(i => i.key));
  const kept = previous.filter(i => !decided[i.key] && (i.kind === 'overdue' ? nowMs - Date.parse(i.firstSeenAt) < overdueKeepMs : now.has(i.key)));
  const have = new Set(kept.map(i => i.key));
  const added = current.filter(i => !decided[i.key] && !have.has(i.key)).map(i => ({ ...i, firstSeenAt: new Date(nowMs).toISOString() }));
  return [...kept, ...added].sort((a, b) => a.key.localeCompare(b.key));
}

// Pure: may this round call Codex? Returns { call, reason, hash }.
export function shouldCall(pending, { state = {}, date, window = { open: true }, nowMs = Date.now() } = {}) {
  if (!pending.length) return { call: false, reason: 'idle', hash: null };
  const hash = inputHash(pending);
  if (Date.parse(state.cooldownUntil ?? '') > nowMs) return { call: false, reason: 'cooldown', hash };
  if (state.last?.hash === hash && ['error', 'invalid'].includes(state.last?.status)) return { call: false, reason: 'unchanged', hash };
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
  return list.filter(d => d && refs.has(d.ref) && controlActions.includes(d.action)).slice(0, 20)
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

// Re-check one decided fact against the live state just before it is used.
function stillCurrent(item, { headOf, taskOf }) {
  // Fail-closed: no way to read the live state, or a read that failed, makes the decision stale.
  if (item.kind === 'retry-stopped') {
    let head = null;
    try { head = headOf ? headOf(Number(item.ref.slice(3))) : null; } catch {}
    return Boolean(head) && short(head) === item.head;
  }
  if (item.kind === 'overdue') {
    let task = null;
    try { task = taskOf ? taskOf(item.ref.slice(5)) : null; } catch {}
    return Boolean(task) && !['done', 'cancelled'].includes(task.status) && code(task.dispatchedAt) === item.dispatchedAt;
  }
  return true;
}

// One control step for a tick round. Returns { status, reason?, hash?, decisions? }.
export function runControl(facts, { path = controlPath(), nowMs = Date.now(), date = vnNow(new Date(nowMs)).date, window = nightWindow({ nowMs }), gate = () => capability(),
  count = countCodexRun, refund = refundCodexRun, codex = callCodex, headOf, taskOf, log = () => {}, writer = {} } = {}) {
  const cap = gate();
  if (!cap?.on) return { status: 'disabled', reason: cap?.reason ?? 'chưa bật' };
  const current = controlInputs(facts, { date });
  return withFileLock(`${path}.lock`, { busy: { status: 'busy' }, staleMs: controlTimeoutMs + 5 * 60000 }, () => {
    const state = readJson(path, {});
    const decided = state.decided ?? {};
    const pending = mergePending(state.pending ?? [], current, { decided, nowMs });
    const save = patch => { const cur = readJson(path, {}); writeJson(path, { ...cur, pending, ...patch }); };
    save({});
    const decision = shouldCall(pending, { state, date, window, nowMs });
    if (!decision.call) return { status: decision.reason, hash: decision.hash };
    const { hash } = decision;
    const used = state.date === date ? Number(state.count) || 0 : 0;
    const finish = (status, extra = {}, patch = {}) => {
      const entry = { at: new Date(nowMs).toISOString(), hash, status, items: pending.length, ...extra };
      const cur = readJson(path, {});
      writeJson(path, { ...cur, ...patch, last: entry, history: [...(cur.history ?? []), entry].slice(-historyKeep) });
      return entry;
    };
    const key = `control:${date}:${hash.slice(0, 16)}`;
    const counted = count({ key, auto: true, nowMs, writer });
    if (counted?.status !== 'counted') {
      log(`codex control: không gọi (${counted?.status ?? 'unknown'}${counted?.reason ? `: ${counted.reason}` : ''})`);
      return { status: `count-${counted?.status ?? 'unknown'}`, hash };
    }
    const spent = { date, count: used + 1 };
    const result = codex(renderPrompt(pending));
    if (result.status === 'limit') {
      try { refund({ key, path: counted.path, nowMs, writer }); } catch {}
      const until = new Date(Number.isFinite(result.untilMs) && result.untilMs > nowMs ? result.untilMs : nowMs + limitCooldownMs).toISOString();
      finish('limit', { until }, { cooldownUntil: until });
      log(`codex control: nhà cung cấp hết lượt, trả lại lượt đếm, giữ ${pending.length} việc chờ tới ${until}`);
      return { status: 'limit', hash, until };
    }
    if (result.status !== 'ok') { finish('error', { error: result.error }, spent); log(`codex control: lỗi (${result.error})`); return { status: 'error', hash }; }
    const decisions = validDecisions(result.out, pending);
    if (!decisions.length) { finish('invalid', {}, spent); log('codex control: Codex không trả quyết định hợp lệ'); return { status: 'invalid', hash }; }
    const byRef = new Map();
    for (const item of pending) byRef.set(item.ref, [...(byRef.get(item.ref) ?? []), item]);
    const checked = decisions.map(d => ({ ...d, stale: !(byRef.get(d.ref) ?? []).every(item => stillCurrent(item, { headOf, taskOf })), delivered: false }));
    const published = checked.filter(d => !d.stale);
    // Every sent fact is decided now (an omitted one counts as "wait"); a stale one comes back only
    // as a new fact with its new generation.
    const nowIso = new Date(nowMs).toISOString();
    const nextDecided = Object.fromEntries(Object.entries({ ...decided, ...Object.fromEntries(pending.map(i => [i.key, nowIso])) }).sort((a, b) => a[1].localeCompare(b[1])).slice(-decidedKeep));
    finish('ok', { decisions: checked }, { ...spent, decided: nextDecided, pending: [] });
    for (const d of checked) log(`codex control: ${d.stale ? '(cũ, bỏ) ' : ''}${d.action} ${d.ref}: ${d.reason}`);
    return { status: 'ok', hash, decisions: published, stale: checked.length - published.length };
  });
}

// The latest published decisions (empty when the last call is older than a day).
export function latestDecisions({ path = controlPath(), nowMs = Date.now() } = {}) {
  const last = readJson(path, {})?.last;
  if (!last || last.status !== 'ok' || nowMs - Date.parse(last.at) > 24 * 3600000) return [];
  return (last.decisions ?? []).filter(d => !d.stale);
}

// CLI: --status (default) prints the state and whether the consumer is on; --dry-run reads facts on stdin.
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--dry-run')) {
    const facts = JSON.parse(readFileSync(0, 'utf8'));
    const state = readJson(controlPath(), {});
    const pending = mergePending(state.pending ?? [], controlInputs(facts), { decided: state.decided ?? {} });
    console.log(JSON.stringify({ capability: capability(), pending, decision: shouldCall(pending, { state, date: vnNow().date, window: nightWindow() }) }, null, 2));
  } else {
    console.log(JSON.stringify({ capability: capability(), argvHash: argvHash(), state: readJson(controlPath(), {}) }, null, 2));
  }
}
