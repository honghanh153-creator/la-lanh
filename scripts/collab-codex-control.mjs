// Short Codex control turns (owner-approved 7-day plan of 05.12.2026, step 2; unified plan §1).
//
// Codex is the one controlling agent, but not as a long chat thread: both Codex coordinator threads
// stopped for more than 14 hours on 05.12 and nobody noticed. The machine (this file, called by the
// collab tick) keeps the rhythm and the ledger; it calls Codex once, read-only and short, only when
// a round has new input that needs a judgment, and records the decision where the sessions read it.
//
// Rules this file enforces (each has a test in collab-codex-control.test.mjs):
// - No input, no call. An empty round (nothing overdue, nothing stopped, the plan lane busy) costs
//   no model turn. Counting, deadlines, hashes and the eligible-work filter stay machine work.
// - Same input, no second call. The input is hashed; a hash that was already sent (also one whose
//   call failed) is not sent again, so an unchanged failure never re-calls Codex.
// - Own budget inside the day cap. At most `controlDailyMax` control turns a day, and each one is
//   counted by countCodexRun (R8: the same 80-a-day cap and night reserve as reviews), so control can
//   never spend the turns the reviews need. A provider limit refunds the count.
// - Hours. Only inside nightWindow (R9 06:50–23:35, or a recorded overnight order).
// - Read-only, no data beyond the ledger. The prompt carries task ids, session names, PR numbers,
//   stage and failure-family codes only: no message text, no file content, no personal data (R14).
// - Decisions are recorded, never executed as writes here. The decision list goes to
//   <stateDir>/state/codex-control.json and the tick's claude-queue.json; it never moves a claim,
//   merges, labels, comments or reassigns a task. A handover still needs LEASE-1 proof.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFileLock } from './collab-lock.mjs';
import { clean, readJson, stateDir, vnNow, writeJson } from './collab-trust.mjs';
import { countCodexRun, nightWindow, refundCodexRun } from './collab-controller-contract.mjs';
import { groupExec } from './collab-heal.mjs';
import { isMain } from './is-main.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const controlSchemaPath = join(here, 'codex-control-schema.json');
export const controlPath = () => join(stateDir, 'state', 'codex-control.json');
export const controlDailyMax = 12;
export const controlTimeoutMs = 8 * 60000;
export const controlActions = ['wait', 'nudge', 'handoff-check', 'keep-stopped', 'owner-item'];
const historyKeep = 30;

const code = v => clean(String(v ?? ''), 80).replace(/[^\w.#:@/-]/g, '_');

// Pure: the round's facts that need a judgment, as fixed codes only, in a stable order.
// `clockWarnings`: this round's new overdue stages (each is warned once by the task clock).
// `retryStopped`: PRs whose automatic check is stopped after three rounds of one failure family.
// `lanes`: the admitted lane counts; an idle 7-week lane is worth a decision, the others are not.
export function controlInputs({ clockWarnings = [], retryStopped = [], lanes = {} } = {}) {
  const items = [];
  for (const w of clockWarnings) items.push({ kind: 'overdue', ref: `task:${code(w.id)}`, stage: code(w.stage), recipient: code(w.recipient) });
  for (const r of retryStopped) items.push({ kind: 'retry-stopped', ref: `pr:${Number(r.pr)}`, family: code(r.family) });
  const plan = lanes?.plan7w;
  if (plan && !plan.inProgress && !plan.inReview) items.push({ kind: 'plan-lane-idle', ref: 'lane:plan7w' });
  return items.sort((a, b) => a.ref.localeCompare(b.ref) || a.kind.localeCompare(b.kind));
}

export const inputHash = items => createHash('sha256').update(JSON.stringify(items)).digest('hex');

// Pure: may this round call Codex? Returns { call, reason, hash }.
export function shouldCall(items, { state = {}, date, window = { open: true } } = {}) {
  if (!items.length) return { call: false, reason: 'idle', hash: null };
  const hash = inputHash(items);
  if ((state.sent ?? []).includes(hash)) return { call: false, reason: 'unchanged', hash };
  if (!window.open) return { call: false, reason: 'outside-hours', hash };
  const used = state.date === date ? Number(state.count) || 0 : 0;
  if (used >= controlDailyMax) return { call: false, reason: 'control-budget', hash };
  return { call: true, reason: 'new-input', hash };
}

export function renderPrompt(items) {
  return [
    'You are the single controller of a two-project agent workflow (Claude and Anti write, you review and decide).',
    'The machine keeps the ledger. It calls you only when this round has new facts that need a judgment.',
    'Decide one action per fact. Allowed actions:',
    '- wait: nothing to do yet; the clock or the normal gates will handle it.',
    '- nudge: the named recipient should act on this task now (say what the next useful artifact is).',
    '- handoff-check: the holder may have stopped; a handover needs proof the holder stopped (never steal a live claim).',
    '- keep-stopped: the automatic retry stays stopped until someone writes a root cause and a reproducing case.',
    '- owner-item: this needs the owner, and only for cost/access, release, sensitive copy, or new personal-data collection.',
    'Never propose merging, deploying, removing holds, raising caps, or changing scope. You cannot run commands.',
    'Write each reason in short plain Vietnamese (one sentence, no code names beyond the ref).',
    'Facts (JSON, machine codes only):',
    JSON.stringify(items, null, 1),
  ].join('\n');
}

// Pure: keep only well-formed decisions on refs that were sent.
export function validDecisions(out, items) {
  const refs = new Set(items.map(i => i.ref));
  const list = Array.isArray(out?.decisions) ? out.decisions : [];
  return list.filter(d => d && refs.has(d.ref) && controlActions.includes(d.action)).slice(0, 20)
    .map(d => ({ ref: d.ref, action: d.action, reason: clean(String(d.reason ?? ''), 300) }));
}

export const isLimit = text => /usage limit|rate limit|quota|too many requests|\b429\b/i.test(text);

// The real call: one read-only, ephemeral Codex run in an empty directory, JSON out by schema.
export function callCodex(prompt, { run = groupExec, codexBin = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex', model = 'gpt-6.1-sol', timeoutMs = controlTimeoutMs } = {}) {
  const dir = join(stateDir, 'control-run');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const outPath = join(dir, 'out.json');
  try {
    run(codexBin, ['exec', '--skip-git-repo-check', '-s', 'read-only', '--ephemeral', '-m', model, '-c', 'model_reasoning_effort="medium"',
      '-C', dir, '--output-schema', controlSchemaPath, '-o', outPath, '--color', 'never', '-'],
    { input: prompt, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 });
    return { status: 'ok', out: JSON.parse(readFileSync(outPath, 'utf8')) };
  } catch (error) {
    const text = `${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`;
    return { status: isLimit(text) ? 'limit' : 'error', error: clean(text.trim().split('\n').slice(-3).join(' '), 300) };
  }
}

// One control step for a tick round. Returns { status, reason?, hash?, decisions? }. Never throws for
// a model failure; the hash is recorded either way, so the same failed input is not sent again.
export function runControl(facts, { path = controlPath(), nowMs = Date.now(), date = vnNow(new Date(nowMs)).date, window = nightWindow({ nowMs }), count = countCodexRun, refund = refundCodexRun, codex = callCodex, log = () => {}, writer = {} } = {}) {
  const items = controlInputs(facts);
  const busy = { status: 'busy' };
  return withFileLock(`${path}.lock`, { busy, staleMs: controlTimeoutMs + 5 * 60000 }, () => {
    const state = readJson(path, {});
    const decision = shouldCall(items, { state, date, window });
    if (!decision.call) return { status: decision.reason, hash: decision.hash };
    const { hash } = decision;
    const record = (status, extra = {}) => {
      const cur = readJson(path, {});
      const used = cur.date === date ? Number(cur.count) || 0 : 0;
      const spent = ['ok', 'error', 'invalid'].includes(status);
      const entry = { at: new Date(nowMs).toISOString(), hash, status, items: items.length, ...extra };
      writeJson(path, { ...cur, date, count: used + (spent ? 1 : 0), sent: [...(cur.sent ?? []), hash].slice(-historyKeep), last: entry, history: [...(cur.history ?? []), entry].slice(-historyKeep) });
      return entry;
    };
    const key = `control:${date}:${hash.slice(0, 16)}`;
    const counted = count({ key, auto: true, nowMs, writer });
    if (counted?.status !== 'counted') {
      // A refused or busy count is not a sent input: the next round may try again with the same facts.
      log(`codex control: không gọi (${counted?.status ?? 'unknown'}${counted?.reason ? `: ${counted.reason}` : ''})`);
      return { status: `count-${counted?.status ?? 'unknown'}`, hash };
    }
    const result = codex(renderPrompt(items));
    if (result.status === 'limit') {
      try { refund({ key, path: counted.path, nowMs, writer }); } catch {}
      log('codex control: nhà cung cấp hết lượt, đã trả lại lượt đếm');
      return { status: 'limit', hash };
    }
    if (result.status !== 'ok') { record('error', { error: result.error }); log(`codex control: lỗi (${result.error})`); return { status: 'error', hash }; }
    const decisions = validDecisions(result.out, items);
    if (!decisions.length) { record('invalid'); log('codex control: Codex không trả quyết định hợp lệ'); return { status: 'invalid', hash }; }
    record('ok', { decisions });
    for (const d of decisions) log(`codex control: ${d.action} ${d.ref}: ${d.reason}`);
    return { status: 'ok', hash, decisions };
  });
}

// The latest decisions for the queue and the reports (empty when the last call is older than a day).
export function latestDecisions({ path = controlPath(), nowMs = Date.now() } = {}) {
  const last = readJson(path, {})?.last;
  if (!last || last.status !== 'ok' || nowMs - Date.parse(last.at) > 24 * 3600000) return [];
  return last.decisions ?? [];
}

// CLI: --status prints the state; --dry-run reads a JSON of facts on stdin and prints the decision.
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--dry-run')) {
    const facts = JSON.parse(readFileSync(0, 'utf8'));
    const items = controlInputs(facts);
    console.log(JSON.stringify({ items, decision: shouldCall(items, { state: readJson(controlPath(), {}), date: vnNow().date, window: nightWindow() }) }, null, 2));
  } else {
    console.log(JSON.stringify(readJson(controlPath(), {}), null, 2));
  }
}
