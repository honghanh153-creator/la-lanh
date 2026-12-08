import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { addDispatch, sweepTaskClock, taskClockPath } from './collab-task-clock.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { argvHash, callCodex, callBatch, capability, codexBin, classifyRun, controlArgs, controlBatchMax, controlDailyMax, controlEnv, controlInputs, disabledFeatures, latestDecisions, mergePending, newestPerRef, overdueStages, renderPrompt, runControl, validDecisions } from './collab-codex-control.mjs';

const t0 = Date.parse('2026-12-06T03:00:00Z');
const date = '2026-12-06';
const open = { open: true };
const on = () => ({ on: true });
const H1 = 'a'.repeat(40);
const H2 = 'b'.repeat(40);
const TIP = 'c'.repeat(40);
const dispatchedAt = '2026-12-06T02:20:00.000Z';
const overdue = { clockWarnings: [{ id: 'T1', stage: 'pickup', recipient: 'writer-1', dispatchedAt, text: 'free text is never sent' }] };
const stopped = (head = H1) => ({ retryStopped: [{ pr: 975, family: 'ci:failure', head, tip: TIP }] });
const fresh = () => join(mkdtempSync(join(tmpdir(), 'control-')), 'codex-control.json');
const live = { headOf: () => H1, taskOf: () => ({ dispatchedAt, status: 'open' }) };
const fakes = () => {
  const calls = { codex: [], count: [], refund: [] };
  return {
    calls,
    gate: on,
    ...live,
    count: o => { calls.count.push(o.key); return { status: 'counted', path: 'day.json' }; },
    refund: o => { calls.refund.push(o.key); return { status: 'refunded' }; },
    codex: prompt => {
      calls.codex.push(prompt);
      const refs = [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
      return { status: 'ok', out: { decisions: refs.map(ref => ({ ref, action: 'nudge', reason: 'Người nhận cần có commit đầu.' })) } };
    },
  };
};
const go = (facts, f, extra = {}) => runControl(facts, { path: extra.path, nowMs: extra.nowMs ?? t0, date: extra.date ?? date, window: extra.window ?? open, ...f, ...extra });

test('CTRL-1 item 1/5: OFF until a capability receipt names this exact argv, Codex version, executable and a tool-registry proof; OFF counts and calls nothing', () => {
  const f = fakes();
  const path = fresh();
  const dir = mkdtempSync(join(tmpdir(), 'cap-'));
  const receipt = join(dir, 'cap.json');
  const real = () => capability({ path: receipt, version: 'codex-cli 9.9', executable: 'e'.repeat(64) });
  const full = { argvHash: argvHash(), codexVersion: 'codex-cli 9.9', executablePath: codexBin, executableSha256: 'e'.repeat(64), toolRegistryProof: true };
  assert.equal(go(overdue, { ...f, gate: real }, { path }).status, 'disabled', 'no receipt: disabled');
  for (const [field, value] of [['argvHash', 'other'], ['codexVersion', 'codex-cli 1.0'], ['executablePath', '/tmp/codex'], ['executableSha256', 'f'.repeat(64)], ['toolRegistryProof', false]]) {
    writeFileSync(receipt, JSON.stringify({ ...full, [field]: value }));
    assert.equal(go(overdue, { ...f, gate: real }, { path }).status, 'disabled', `receipt with another ${field}`);
  }
  assert.deepEqual([f.calls.count.length, f.calls.codex.length], [0, 0]);
  writeFileSync(receipt, JSON.stringify(full));
  assert.equal(go(overdue, { ...f, gate: real }, { path }).status, 'ok', 'matching receipt: on');
});

test('CTRL-1 item 1 (r2): a real overdue warning seen while OFF stays pending and is sent when the consumer is turned on; warned is not reset', () => {
  const t = Date.parse('2026-12-05T03:00:00Z');
  mkdirSync(dirname(taskClockPath()), { recursive: true });
  writeFileSync(taskClockPath(), JSON.stringify(addDispatch({ tasks: {} }, { id: 'R2-T', recipient: 'writer-9', at: new Date(t).toISOString() })));
  const f = fakes();
  const path = fresh();
  const taskOf = id => JSON.parse(readFileSync(taskClockPath(), 'utf8')).tasks[id];
  const off = go({ clockWarnings: sweepTaskClock({ nowMs: t + 31 * 60000 }) }, { ...f, taskOf, gate: () => ({ on: false }) }, { path, nowMs: t + 31 * 60000, date: '2026-12-05' });
  assert.deepEqual([off.status, off.pending], ['disabled', 1]);
  const second = sweepTaskClock({ nowMs: t + 41 * 60000 });
  assert.deepEqual(second, [], 'the clock does not warn the same stage again');
  const on = go({ clockWarnings: second }, { ...f, taskOf }, { path, nowMs: t + 41 * 60000, date: '2026-12-05' });
  assert.equal(on.status, 'ok');
  assert.deepEqual(on.decisions.map(d => d.ref), ['task:R2-T']);
  assert.ok(JSON.parse(readFileSync(taskClockPath(), 'utf8')).tasks['R2-T'].warned.pickup, 'warned stays set');
});

test('CTRL-1 item 2 (r2): with the real ledger a refunded attempt is resumed under a new key after the cooldown; a refund that fails stays pending and is retried; a crash is abandoned and stays counted', async () => {
  const { countCodexRun, refundCodexRun } = await import('./collab-controller-contract.mjs');
  const ledger = p => JSON.parse(readFileSync(p, 'utf8')).codexRuns;
  const now = Date.now();
  const logs = [];
  const base = { ...fakes(), count: countCodexRun, refund: refundCodexRun, log: l => logs.push(l) };
  // Limit -> refunded -> cooldown -> resume: counted again (new attempt key), not "duplicate".
  const path = fresh();
  const limited = go(overdue, { ...base, codex: () => ({ status: 'limit', untilMs: now + 60000 }) }, { path, nowMs: now });
  assert.deepEqual([limited.status, limited.refund], ['limit', 'refunded']);
  const day = JSON.parse(readFileSync(path, 'utf8')).attempt.path;
  assert.equal(ledger(day), 0, 'refunded');
  assert.equal(go({}, base, { path, nowMs: now + 30000 }).status, 'cooldown');
  const resumed = go({}, base, { path, nowMs: now + 61000 });
  assert.equal(resumed.status, 'ok', JSON.stringify(resumed));
  assert.equal(ledger(day), 1, 'the resumed attempt is counted once');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).attempt.n, 2);
  // Refund throws: the attempt stays refund-pending, the log does not claim a refund, the next round retries it.
  const p2 = fresh();
  const before = ledger(day);
  let fail = true;
  const flaky = { ...base, refund: o => { if (fail) { fail = false; throw new Error('busy'); } return refundCodexRun(o); }, codex: () => ({ status: 'limit', untilMs: now + 60000 }) };
  const r = go({ retryStopped: [{ pr: 7, family: 'exit:1', head: H1, tip: TIP }] }, flaky, { path: p2, nowMs: now });
  assert.equal(r.refund, 'refund-pending');
  assert.equal(ledger(day), before + 1, 'still counted: the refund did not land');
  assert.ok(!logs.at(-1).includes('đã trả lại'), 'no false refund claim');
  go({}, flaky, { path: p2, nowMs: now + 1000 });
  assert.equal(JSON.parse(readFileSync(p2, 'utf8')).attempt.status, 'refunded');
  assert.equal(ledger(day), before, 'the retried refund landed once');
  // Crash during the call: the next round sees it in flight; after the timeout it is abandoned (still counted) and a new attempt runs.
  const p3 = fresh();
  const crashing = { ...base, codex: () => { throw new Error('process died'); } };
  assert.throws(() => go({ retryStopped: [{ pr: 8, family: 'exit:1', head: H1, tip: TIP }] }, crashing, { path: p3, nowMs: now }));
  const afterCrash = ledger(day);
  assert.equal(go({ retryStopped: [{ pr: 8, family: 'exit:1', head: H1, tip: TIP }] }, base, { path: p3, nowMs: now + 60000 }).status, 'in-flight');
  const later = go({ retryStopped: [{ pr: 8, family: 'exit:1', head: H1, tip: TIP }] }, base, { path: p3, nowMs: now + 14 * 60000 });
  assert.equal(later.status, 'ok');
  assert.equal(ledger(day), afterCrash + 1, 'the crashed attempt stays counted; the new one is counted once');
});

test('CTRL-1 item 4 (r2): the latest decisions stay visible to the reader on the idle rounds after them', () => {
  const path = fresh();
  const f = fakes();
  assert.deepEqual(go(overdue, f, { path }).latest.map(d => d.ref), ['task:T1']);
  const idle = go({}, f, { path, nowMs: t0 + 600000 });
  assert.equal(idle.status, 'idle');
  assert.deepEqual(idle.latest.map(d => [d.ref, d.delivered]), [['task:T1', false]]);
});

test('CTRL-1 item 1: the run ignores user config and rules, disables every tool family, inherits no shell env and passes no secrets', () => {
  const args = controlArgs({ dir: '/x', outPath: '/x/o.json' });
  for (const flag of ['--ignore-user-config', '--ignore-rules', '--ephemeral', '--skip-git-repo-check']) assert.ok(args.includes(flag), flag);
  assert.deepEqual(args.slice(args.indexOf('-s'), args.indexOf('-s') + 2), ['-s', 'read-only']);
  assert.ok(args.includes('shell_environment_policy.inherit="none"'));
  for (const f of ['shell_tool', 'unified_exec', 'apps', 'plugins', 'computer_use', 'browser_use', 'hooks', 'multi_agent']) assert.ok(disabledFeatures.includes(f), f);
  for (const f of disabledFeatures) assert.ok(args.indexOf(f) > 0 && args[args.indexOf(f) - 1] === '--disable' && args.indexOf(f) < args.indexOf('exec'), `${f} disabled as a global flag`);
  assert.ok(!args.some(a => /danger|bypass|approve-for-me|--trust|--add-dir|workspace-write/.test(a)));
  const env = controlEnv({ HOME: '/h', CODEX_HOME: '/h/.codex', GH_TOKEN: 'x', GITHUB_TOKEN: 'x', OPENAI_API_KEY: 'x', SSH_AUTH_SOCK: '/s', PATH: '/opt/bin' });
  assert.deepEqual(Object.keys(env).sort(), ['CODEX_HOME', 'HOME', 'LANG', 'PATH']);
  assert.equal(env.PATH, '/usr/bin:/bin:/usr/sbin:/sbin');
  // The real call hands that env and an empty directory to the process.
  let seen = null;
  callCodex('p', { env: { HOME: '/h', GH_TOKEN: 'x' }, run: (cmd, argv, opts) => { seen = { argv, opts }; return { status: 0, stdout: '', stderr: '' }; } });
  assert.deepEqual(Object.keys(seen.opts.env).sort(), ['HOME', 'LANG', 'PATH']);
  assert.equal(seen.opts.cwd, seen.argv[seen.argv.indexOf('-C') + 1]);
});

test('CTRL-1 item 2: a limit is read from the exit and stderr only; "quota" in the answer with a schema failure is an ordinary failure and stays counted', () => {
  assert.equal(classifyRun({ status: 1, stderr: 'error: output schema validation failed', outputWritten: false }), 'error');
  assert.equal(classifyRun({ status: 1, stderr: 'rate limit: try again later; output schema', outputWritten: false }), 'error', 'a schema failure is never a limit');
  assert.equal(classifyRun({ status: 1, stderr: 'You have hit your usage limit. Try again at Dec 6th, 2026 1:00 PM.', outputWritten: false }), 'limit');
  assert.equal(classifyRun({ status: 1, stderr: 'usage limit', outputWritten: true }), 'error', 'a written answer means the run was used');
  assert.equal(classifyRun({ status: 124, stderr: 'usage limit', outputWritten: false }), 'error', 'a timeout is not a limit');
  // The counterexample end to end: stdout says quota, stderr is a schema error, exit 1.
  const r = callCodex('p', { run: () => ({ status: 1, stdout: 'I cannot answer: quota reasons', stderr: 'error: output schema validation failed' }) });
  assert.equal(r.status, 'error');
  const f = fakes();
  const path = fresh();
  const res = go(overdue, { ...f, codex: () => callCodex('p', { run: () => ({ status: 1, stdout: 'quota', stderr: 'error: output schema validation failed' }) }) }, { path });
  assert.equal(res.status, 'error');
  assert.deepEqual([f.calls.count.length, f.calls.refund.length], [1, 0], 'counted and not refunded');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).count, 1);
});

test('CTRL-1 item 2: a provider limit refunds, keeps the facts pending through the cooldown and sends them after it, even a one-shot warning', () => {
  const f = fakes();
  const path = fresh();
  const limited = { ...f, codex: () => ({ status: 'limit', untilMs: t0 + 20 * 60000 }) };
  assert.equal(go(overdue, limited, { path }).status, 'limit');
  assert.deepEqual([f.calls.count.length, f.calls.refund.length], [1, 1]);
  // The overdue warning is emitted once; the next rounds carry no facts, the warning stays pending.
  assert.equal(go({}, f, { path, nowMs: t0 + 10 * 60000 }).status, 'cooldown');
  assert.equal(f.calls.count.length, 1, 'no count during the cooldown');
  const after = go({}, f, { path, nowMs: t0 + 21 * 60000 });
  assert.equal(after.status, 'ok');
  assert.deepEqual(after.decisions.map(d => d.ref), ['task:T1'], 'the pending warning was not lost');
  assert.equal(go({}, f, { path, nowMs: t0 + 22 * 60000 }).status, 'idle', 'decided: nothing pending');
});

test('CTRL-1: no facts, no call; the same failed facts are not resent; budget and hours hold', () => {
  const f = fakes();
  const path = fresh();
  assert.equal(go({ lanes: { plan7w: { inProgress: 1, inReview: 0 } } }, f, { path }).status, 'idle');
  assert.deepEqual([f.calls.codex.length, f.calls.count.length], [0, 0]);
  const failing = { ...f, codex: () => { f.calls.codex.push('x'); return { status: 'error', error: 'synthetic' }; } };
  assert.equal(go(stopped(), failing, { path }).status, 'error');
  assert.equal(go(stopped(), failing, { path, nowMs: t0 + 6e5 }).status, 'unchanged');
  assert.equal(f.calls.codex.length, 1);
  const p2 = fresh();
  for (let i = 0; i < controlDailyMax; i++) assert.equal(go({ retryStopped: [{ pr: 1000 + i, family: 'exit:1', head: H1, tip: TIP }] }, { ...f, headOf: () => H1 }, { path: p2, nowMs: t0 + i }).status, 'ok');
  assert.equal(go({ retryStopped: [{ pr: 2000, family: 'exit:1', head: H1, tip: TIP }] }, f, { path: p2, nowMs: t0 + 99 }).status, 'control-budget');
  assert.equal(go({ retryStopped: [{ pr: 2000, family: 'exit:1', head: H1, tip: TIP }] }, f, { path: p2, nowMs: t0 + 86400000, date: '2026-12-07' }).status, 'ok', 'a new day has a new budget');
  assert.equal(go(overdue, f, { path: fresh(), window: { open: false } }).status, 'outside-hours');
});

test('CTRL-1 item 3: each fact is pinned to its generation; a new head is a new fact; a decision whose head or task moved during the call is stale', () => {
  const [a] = controlInputs(stopped(H1), { date });
  const [b] = controlInputs(stopped(H2), { date });
  assert.notEqual(a.key, b.key, 'same PR and family, new head: a new fact');
  assert.equal(a.base, TIP.slice(0, 12));
  const f = fakes();
  const path = fresh();
  assert.equal(go(stopped(H1), f, { path }).status, 'ok');
  assert.equal(go(stopped(H1), f, { path, nowMs: t0 + 1 }).status, 'idle', 'decided at this head: no second call');
  const moved = go(stopped(H2), { ...f, headOf: () => 'd'.repeat(40) }, { path, nowMs: t0 + 2 });
  assert.equal(moved.status, 'ok');
  assert.deepEqual([moved.decisions.length, moved.stale], [0, 1], 'the head moved again during the call: stale, not published');
  const redispatched = go(overdue, { ...f, taskOf: () => ({ dispatchedAt: '2026-12-06T02:50:00.000Z' }) }, { path: fresh() });
  assert.deepEqual([redispatched.decisions.length, redispatched.stale], [0, 1]);
  const unreadable = go(overdue, { ...f, taskOf: () => { throw new Error('io'); } }, { path: fresh() });
  assert.deepEqual([unreadable.decisions.length, unreadable.stale, unreadable.held], [0, 0, 1], 'a failed re-check is held for a re-check, not published (Anti P1-1)');
});

test('CTRL-1 item 4 and data: only machine codes reach Codex; unknown refs or actions are dropped; decisions are recorded as not delivered', () => {
  const items = controlInputs({ ...overdue, ...stopped(), lanes: { plan7w: { inProgress: 0, inReview: 0 } } }, { date });
  assert.deepEqual(items.map(i => i.kind), ['plan-lane-idle', 'retry-stopped', 'overdue']);
  const prompt = renderPrompt(items);
  assert.ok(!prompt.includes('free text is never sent'));
  assert.ok(!prompt.includes('"key"'), 'the internal key is not sent');
  const out = { decisions: [{ ref: 'task:T1', action: 'nudge', reason: 'ok' }, { ref: 'pr:1', action: 'nudge', reason: 'x' }, { ref: 'pr:975', action: 'merge', reason: 'x' }] };
  assert.deepEqual(validDecisions(out, items).map(d => d.ref), ['task:T1']);
  const path = fresh();
  const r = go(overdue, fakes(), { path });
  assert.deepEqual(r.decisions.map(d => [d.action, d.delivered]), [['nudge', false]]);
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 1, ...live }).map(d => d.action), ['nudge']);
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 1 }).map(d => d.action), ['nudge'], 'no reader: what the last round kept');
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 1, taskOf: () => { throw new Error('io'); } }), [], 'a reader whose re-check fails sees nothing');
  assert.deepEqual(latestDecisions({ path, nowMs: t0 + 2 * 86400000, ...live }), []);
});

// Each r3 test has its own facts: the tests share one real ledger, and the same facts on the same day give the same key.
const own = id => ({ clockWarnings: [{ ...overdue.clockWarnings[0], id }] });

test('CTRL-1 r3 A: a refund that stays busy for many rounds, past the cooldown, blocks every new attempt and keeps its key; when it lands the budget comes back and the facts are sent', async () => {
  const { countCodexRun } = await import('./collab-controller-contract.mjs');
  const { refundCodexRun } = await import('./collab-controller-contract.mjs');
  const now = t0;
  const path = fresh();
  let modelCalls = 0;
  let busy = true;
  const opts = { ...fakes(), count: countCodexRun, refund: o => (busy ? { status: 'busy' } : refundCodexRun(o)),
    codex: () => { modelCalls++; return modelCalls === 1 ? { status: 'limit', untilMs: now + 60000 } : { status: 'ok', out: { decisions: [{ ref: 'task:T-r3a', action: 'wait', reason: 'x' }] } }; } };
  const limited = go(own('T-r3a'), opts, { path, nowMs: now });
  assert.deepEqual([limited.status, limited.refund], ['limit', 'refund-pending'], JSON.stringify(limited));
  const first = JSON.parse(readFileSync(path, 'utf8')).attempt;
  const day = first.path;
  const runs = () => JSON.parse(readFileSync(day, 'utf8')).codexRuns;
  const counted = runs();
  for (const m of [1, 2, 5, 30, 90]) {
    const r = go({}, opts, { path, nowMs: now + m * 60000 });
    assert.equal(r.status, 'refund-pending', `minute ${m}`);
    const a = JSON.parse(readFileSync(path, 'utf8')).attempt;
    assert.deepEqual([a.key, a.path, a.status], [first.key, day, 'refund-pending'], 'the obligation is not overwritten');
  }
  assert.equal(modelCalls, 1, 'no new call while the refund is pending');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).count, 1, 'the budget stays spent until the refund lands');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).pending.length, 1, 'the fact is still pending');
  busy = false;
  const landed = go({}, opts, { path, nowMs: now + 91 * 60000 });
  assert.equal(landed.status, 'ok', 'refund landed, cooldown over: the pending fact is sent');
  assert.equal(modelCalls, 2);
  assert.equal(runs(), counted, 'ledger: the refunded run comes off, the new one goes on');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).count, 1, 'local budget: refunded one given back, new one spent');
});

test('CTRL-1 r3 B: crashed or abandoned calls spend the control budget at count time; the thirteenth is held; a new day has a new budget', async () => {
  const { countCodexRun, refundCodexRun } = await import('./collab-controller-contract.mjs');
  const start = t0;
  const path = fresh();
  let modelCalls = 0;
  const results = [];
  const opts = { ...fakes(), count: countCodexRun, refund: refundCodexRun, codex: () => { modelCalls++; throw new Error('synthetic process crash'); } };
  for (let i = 0; i < 13; i++) {
    try { results.push(go(own('T-r3b'), opts, { path, nowMs: start + i * 14 * 60000, date: '2026-12-06' }).status); } catch { results.push('crashed'); }
  }
  assert.equal(modelCalls, 12, 'the thirteenth call is held by the 12/day control budget');
  assert.equal(results.at(-1), 'control-budget');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).count, 12);
  let next = null;
  try { next = go(own('T-r3b'), opts, { path, nowMs: start + 24 * 3600000, date: '2026-12-07' }).status; } catch { next = 'crashed'; }
  assert.equal(next, 'crashed', 'the next day calls again');
  assert.equal(modelCalls, 13);
});

test('CTRL-1 r4: a process that exits between the ledger count and the next write loses no control budget; an unknown count stays spent; a refused count gives the unit back', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { countCodexRun } = await import('./collab-controller-contract.mjs');
  const path = fresh();
  // A real child process: the real runControl, the real ledger count, then process.exit inside count.
  const child = join(dirname(path), 'crash-child.mjs');
  const mod = new URL('./collab-codex-control.mjs', import.meta.url).href;
  const contract = new URL('./collab-controller-contract.mjs', import.meta.url).href;
  writeFileSync(child, `import { runControl } from ${JSON.stringify(mod)};
import { countCodexRun } from ${JSON.stringify(contract)};
const [path, nowMs, dispatchedAt] = [process.argv[2], Number(process.argv[3]), process.argv[4]];
runControl({ clockWarnings: [{ id: 'T-r4', stage: 'pickup', recipient: 'writer-1', dispatchedAt }] }, { path, nowMs, date: '2026-12-06', window: { open: true }, gate: () => ({ on: true }),
  taskOf: () => ({ dispatchedAt, status: 'open' }), count: o => { if (countCodexRun(o).status !== 'counted') process.exit(21); process.exit(19); }, codex: () => { throw new Error('must not reach the model'); } });
process.exit(20);
`);
  const r = spawnSync(process.execPath, [child, path, String(t0), dispatchedAt], { encoding: 'utf8', env: process.env });
  assert.equal(r.status, 19, `the child really exited at the count/write boundary: ${r.stderr}`);
  const before = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual([before.attempt.status, before.count, before.date], ['reserving', 1, '2026-12-06'], 'the unit was spent with the reservation');
  const resumed = go(own('T-r4'), { ...fakes(), count: countCodexRun }, { path, nowMs: t0 + 14 * 60000 });
  assert.equal(resumed.status, 'ok', JSON.stringify(resumed));
  const after = JSON.parse(readFileSync(path, 'utf8'));
  assert.notEqual(after.attempt.key, before.attempt.key);
  assert.equal(after.count, 2, 'the abandoned reservation and the resumed run both use the budget');
  // A count that throws: unknown, the unit stays spent and the round says so.
  const p2 = fresh();
  const unknown = go(own('T-r4b'), { ...fakes(), count: () => { throw new Error('ledger lock lost'); } }, { path: p2 });
  assert.equal(unknown.status, 'count-unknown');
  assert.deepEqual([JSON.parse(readFileSync(p2, 'utf8')).count, JSON.parse(readFileSync(p2, 'utf8')).attempt.status], [1, 'count-unknown']);
  // A ledger that answers "not counted" (cap, duplicate): the unit comes back.
  const p3 = fresh();
  const refused = go(own('T-r4c'), { ...fakes(), count: () => ({ status: 'over-cap' }) }, { path: p3 });
  assert.equal(refused.status, 'count-over-cap');
  assert.deepEqual([JSON.parse(readFileSync(p3, 'utf8')).count, JSON.parse(readFileSync(p3, 'utf8')).attempt.status], [0, 'not-counted']);
});

// Anti native review of c79c5cce (#1073): three P1 and three P2.
test('CTRL-1 Anti P1-1: a head read that fails once holds the fact and its decision; the next healthy round publishes it; no new model call', () => {
  const path = fresh();
  let calls = 0;
  let fail = true;
  const f = { ...fakes(), headOf: () => { if (fail) throw new Error('gh timeout'); return H1; },
    codex: prompt => { calls++; return { status: 'ok', out: { decisions: [{ ref: 'pr:975', action: 'keep-stopped', reason: 'Cần nguyên nhân gốc.' }] } }; } };
  const first = go(stopped(H1), f, { path });
  assert.deepEqual([first.status, first.held, first.decisions.length], ['ok', 1, 0]);
  const st = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(st.decided?.[st.held[0].item.key], undefined, 'not decided while unreadable');
  fail = false;
  const second = go(stopped(H1), f, { path, nowMs: t0 + 600000 });
  assert.equal(second.status, 'idle', 'nothing new to send');
  assert.deepEqual(second.latest.map(d => [d.ref, d.action]), [['pr:975', 'keep-stopped']], 'published after the healthy re-check');
  assert.equal(calls, 1, 'no second model call just because a read failed');
  // A confirmed move retires a held fact without publishing it.
  const p2 = fresh();
  let head = () => { throw new Error('io'); };
  const g = { ...f, headOf: n => head(n) };
  go(stopped(H1), g, { path: p2 });
  head = () => H2;
  const moved = go({}, g, { path: p2, nowMs: t0 + 600000 });
  assert.deepEqual(moved.latest, []);
  const st2 = JSON.parse(readFileSync(p2, 'utf8'));
  assert.deepEqual([st2.held.length, st2.open.length], [0, 0]);
});

test('CTRL-1 Anti P1-2: an undelivered decision survives a later failure and a later unrelated success', () => {
  const path = fresh();
  const reply = refs => ({ status: 'ok', out: { decisions: refs.map(ref => ({ ref, action: 'nudge', reason: 'Cần commit đầu.' })) } });
  let next = () => reply(['task:T1']);
  const f = { ...fakes(), codex: () => next() };
  assert.equal(go(overdue, f, { path }).status, 'ok');
  next = () => ({ status: 'error', error: 'x' });
  const failed = go(stopped(H1), f, { path, nowMs: t0 + 600000 });
  assert.equal(failed.status, 'error');
  assert.deepEqual(failed.latest.map(d => d.ref), ['task:T1'], 'kept through a failed round');
  next = () => reply(['lane:plan7w']);
  const other = go({ lanes: { plan7w: { inProgress: 0, inReview: 0 } } }, f, { path, nowMs: t0 + 1200000 });
  assert.equal(other.status, 'ok');
  assert.deepEqual(other.latest.map(d => d.ref).sort(), ['lane:plan7w', 'task:T1'], 'kept through an unrelated success');
  assert.deepEqual(go({}, f, { path, nowMs: t0 + 1800000 }).latest.map(d => d.ref).sort(), ['lane:plan7w', 'task:T1'], 'and through idle');
  const key = JSON.parse(readFileSync(path, 'utf8')).open.find(o => o.ref === 'task:T1').key;
  assert.match(key, /^task:T1@2026-12-06T02:20:00.000Z#pickup$/, 'pinned to the generation it decided');
});

test('CTRL-1 Anti P1-3: a newer generation of the same task replaces the old one; only it is sent and decided', () => {
  const path = fresh();
  const gen2 = '2026-12-06T02:50:00.000Z';
  let prompts = [];
  const f = { ...fakes(), taskOf: () => ({ dispatchedAt: gen2, status: 'open' }), codex: prompt => { prompts.push(prompt); const refs = [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]); return { status: 'ok', out: { decisions: refs.map(ref => ({ ref, action: 'nudge', reason: 'x' })) } }; } };
  // gen1 seen while OFF, then gen2 within the day; then turned on.
  go(overdue, { ...f, gate: () => ({ on: false }) }, { path });
  go({ clockWarnings: [{ ...overdue.clockWarnings[0], dispatchedAt: gen2 }] }, { ...f, gate: () => ({ on: false }) }, { path, nowMs: t0 + 600000 });
  const pend = JSON.parse(readFileSync(path, 'utf8')).pending;
  assert.deepEqual(pend.map(i => i.dispatchedAt), [gen2], 'only the newest generation is pending');
  const r = go({}, f, { path, nowMs: t0 + 1200000 });
  assert.deepEqual([r.status, r.decisions.length, r.stale], ['ok', 1, 0], 'the new generation is not filtered out by the old one');
  assert.equal(prompts.length, 1);
  assert.ok(prompts[0].includes(gen2) && !prompts[0].includes(dispatchedAt), 'only gen2 sent');
  assert.equal(r.latest[0].key, `task:T1@${gen2}#pickup`);
});

test('CTRL-1 Anti P2 (fence, STATE1): a tick that loses the lease during the model turn changes no control state for any outcome; a stale epoch from the start writes nothing; the new holder resumes the facts', async () => {
  const leaseDir = mkdtempSync(join(tmpdir(), 'control-lease-'));
  const lease = join(leaseDir, 'lease.json');
  const replies = {
    ok: () => ({ status: 'ok', out: { decisions: [{ ref: 'task:T1', action: 'wait', reason: 'x' }] } }),
    error: () => ({ status: 'error', error: 'x' }),
    limit: () => ({ status: 'limit', untilMs: t0 + 60000 }),
    invalid: () => ({ status: 'ok', out: { decisions: [] } }),
  };
  for (const [name, reply] of Object.entries(replies)) {
    writeFileSync(lease, JSON.stringify({ epoch: 'old' }));
    const path = fresh();
    const f = fakes();
    let before = null;
    const r = go(overdue, { ...f, writer: { epoch: 'old', lease }, codex: () => { writeFileSync(lease, JSON.stringify({ epoch: 'new' })); before = readFileSync(path, 'utf8'); return reply(); } }, { path });
    assert.equal(r.status, 'fenced', name);
    assert.equal(readFileSync(path, 'utf8'), before, `${name}: the control file is byte for byte unchanged after the lease moved`);
    assert.deepEqual(f.calls.refund, [], `${name}: no refund from a stale epoch`);
    const st = JSON.parse(before);
    assert.deepEqual([st.pending.length, st.attempt.status, st.count], [1, 'calling', 1], `${name}: facts, attempt and spent unit stay for the new holder`);
    if (name === 'ok') {
      // The new holder: the attempt is in flight, then abandoned (still counted), and the facts are sent.
      const holder = { ...fakes(), writer: { epoch: 'new', lease } };
      assert.equal(go({}, holder, { path, nowMs: t0 + 60000 }).status, 'in-flight');
      const resumed = go({}, holder, { path, nowMs: t0 + 14 * 60000 });
      assert.equal(resumed.status, 'ok');
      assert.deepEqual(resumed.latest.map(d => d.ref), ['task:T1']);
      assert.equal(JSON.parse(readFileSync(path, 'utf8')).count, 2);
    }
  }
  // Stale from the start: not even the pending list is written.
  writeFileSync(lease, JSON.stringify({ epoch: 'new' }));
  const p0 = fresh();
  const f0 = fakes();
  assert.equal(go(overdue, { ...f0, writer: { epoch: 'old', lease } }, { path: p0 }).status, 'fenced');
  assert.equal(existsSync(p0), false, 'nothing written');
  assert.deepEqual([f0.calls.count, f0.calls.codex], [[], []]);
  // Closing window: the caller passes { open: false }; no call.
  const p2 = fresh();
  const f = fakes();
  assert.equal(go(overdue, f, { path: p2, window: { open: false } }).status, 'outside-hours');
  assert.equal(f.calls.codex.length, 0);
  // The reader re-checks: a task closed since is not shown.
  const p3 = fresh();
  go(overdue, fakes(), { path: p3 });
  assert.equal(latestDecisions({ path: p3, nowMs: t0 + 1, ...live }).length, 1);
  assert.equal(latestDecisions({ path: p3, nowMs: t0 + 1, headOf: live.headOf, taskOf: () => ({ dispatchedAt, status: 'done' }) }).length, 0);
});

// Codex auto-2 and auto-3 on #1073: three P1.
test('CTRL-1 auto-3 (1): a partial reply retires only the answered fact; the unanswered one stays pending and is sent again; a held fact without a decision goes back to pending', () => {
  const path = fresh();
  const two = { clockWarnings: [overdue.clockWarnings[0], { ...overdue.clockWarnings[0], id: 'T2' }] };
  const prompts = [];
  let answer = ['task:T1'];
  const f = { ...fakes(), codex: prompt => { prompts.push(prompt); return { status: 'ok', out: { decisions: answer.map(ref => ({ ref, action: 'nudge', reason: 'Cần commit đầu.' })) } }; } };
  const first = go(two, f, { path });
  assert.deepEqual([first.status, first.decisions.map(d => d.ref), first.unanswered], ['ok', ['task:T1'], 1]);
  const st = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual(st.pending.map(i => i.ref), ['task:T2'], 'the unanswered fact is still pending');
  assert.deepEqual(Object.keys(st.decided), [`task:T1@${dispatchedAt}#pickup`], 'only the answered fact is decided');
  answer = ['task:T2'];
  const second = go({}, f, { path, nowMs: t0 + 600000 });
  assert.deepEqual([second.status, second.decisions.map(d => d.ref)], ['ok', ['task:T2']]);
  assert.ok(prompts[1].includes('task:T2') && !prompts[1].includes('task:T1'), 'only the unanswered fact is sent again');
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending, []);
  assert.deepEqual(second.latest.map(d => d.ref).sort(), ['task:T1', 'task:T2']);
  // An unanswered fact whose re-check fails is not held and not decided: it stays pending.
  const p2 = fresh();
  answer = ['task:T1'];
  const unread = go(two, { ...f, taskOf: id => { if (id === 'T2') throw new Error('io'); return { dispatchedAt, status: 'open' }; } }, { path: p2 });
  const s2 = JSON.parse(readFileSync(p2, 'utf8'));
  assert.deepEqual([unread.held, s2.held.length, s2.pending.map(i => i.ref)], [0, 0, ['task:T2']]);
  // An unanswered fact confirmed obsolete (task done) retires without a decision.
  const p3 = fresh();
  go(two, { ...f, taskOf: id => ({ dispatchedAt, status: id === 'T2' ? 'done' : 'open' }) }, { path: p3 });
  const s3 = JSON.parse(readFileSync(p3, 'utf8'));
  assert.deepEqual([s3.pending, Object.keys(s3.decided).length], [[], 2]);
  // A held record without a decision (state written before this fix) goes back to pending, not to decided.
  const p4 = fresh();
  const [item] = controlInputs(own('LEG-1'), { date });
  writeFileSync(p4, JSON.stringify({ held: [{ item: { ...item, firstSeenAt: new Date(t0).toISOString() }, decision: null, at: new Date(t0).toISOString() }], pending: [] }));
  const back = go({}, { ...f, gate: () => ({ on: false }) }, { path: p4, nowMs: t0 + 60000 });
  const s4 = JSON.parse(readFileSync(p4, 'utf8'));
  assert.deepEqual([back.pending, s4.held.length, s4.pending.map(i => i.ref), Object.keys(s4.decided ?? {})], [1, 0, ['task:LEG-1'], []]);
});

test('CTRL-1 auto-3 (1): a call carries at most 20 facts, the oldest first; 21 facts are never recorded as 21 decided; the rest goes in the next call', () => {
  const path = fresh();
  const ids = Array.from({ length: 21 }, (_, n) => `B${String(n).padStart(2, '0')}`);
  const many = { clockWarnings: ids.map(id => ({ ...overdue.clockWarnings[0], id })) };
  const f = fakes();
  const first = go(many, f, { path });
  assert.equal(controlBatchMax, 20);
  assert.deepEqual([first.status, first.decisions.length, first.waiting], ['ok', 20, 1]);
  assert.equal((f.calls.codex[0].match(/"ref":/g) ?? []).length, 20, 'the prompt carries 20 facts');
  const st = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual([Object.keys(st.decided).length, st.pending.map(i => i.ref)], [20, ['task:B20']], 'the 21st is pending, not decided');
  const second = go({}, f, { path, nowMs: t0 + 600000 });
  assert.deepEqual([second.status, second.decisions.map(d => d.ref)], ['ok', ['task:B20']]);
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).pending.length, 0);
  // The batch is the oldest facts, whatever their keys.
  const old = { ...controlInputs(own('ZZ'), { date })[0], firstSeenAt: '2026-12-06T01:00:00.000Z' };
  const young = Array.from({ length: 20 }, (_, n) => ({ ...controlInputs(own(`A${String(n).padStart(2, '0')}`), { date })[0], firstSeenAt: '2026-12-06T02:00:00.000Z' }));
  assert.equal(callBatch([...young, old])[0].ref, 'task:ZZ');
  assert.equal(callBatch([...young, old]).length, 20);
});

test('CTRL-1 auto-4: a failed or invalid batch of 20 does not block the 21st fact or a later one; nothing new means no call; every fact is sent and decided in the end', () => {
  const ids = Array.from({ length: 21 }, (_, n) => `F${String(n).padStart(2, '0')}`);
  const many = { clockWarnings: ids.map(id => ({ ...overdue.clockWarnings[0], id })) };
  const refsOf = prompt => [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
  const bad = { error: { status: 'error', error: 'synthetic' }, invalid: { status: 'ok', out: { decisions: [] } } };
  for (const [name, reply] of Object.entries(bad)) {
    const path = fresh();
    const f = fakes();
    const sent = [];
    const failing = { ...f, codex: prompt => { sent.push(refsOf(prompt)); return reply; } };
    assert.equal(go(many, failing, { path }).status, name);
    assert.deepEqual([sent[0].length, sent[0].includes('task:F20')], [20, false], `${name}: the first call carries the oldest 20`);
    // The 21st fact was never sent: it goes in the next call, ahead of the failed ones.
    assert.equal(go({}, failing, { path, nowMs: t0 + 6e5 }).status, name);
    assert.deepEqual([sent.length, sent[1].length, sent[1][0]], [2, 20, 'task:F20'], `${name}: the waiting fact is sent after the failed batch`);
    // Every fact has been in a failed call and nothing is new: no call, also not the first batch again.
    assert.equal(go({}, failing, { path, nowMs: t0 + 12e5 }).status, 'unchanged');
    assert.equal(go({}, failing, { path, nowMs: t0 + 18e5 }).status, 'unchanged');
    assert.equal(sent.length, 2, `${name}: no call without a new fact`);
    // A 22nd fact arrives while 21 failed ones are pending: it is sent.
    assert.equal(go(own('G00'), failing, { path, nowMs: t0 + 24e5 }).status, name);
    assert.deepEqual([sent.length, sent[2].includes('task:G00')], [3, true], `${name}: a later fact is not blocked`);
    assert.equal(go({}, failing, { path, nowMs: t0 + 30e5 }).status, 'unchanged');
    // Codex answers again: a new fact opens a call, then the rest follows; all 23 are decided, none lost.
    const first = go(own('G01'), f, { path, nowMs: t0 + 36e5 });
    assert.deepEqual([first.status, first.decisions.length, first.waiting], ['ok', 20, 3]);
    assert.equal(refsOf(f.calls.codex[0])[0], 'task:G01');
    const rest = go({}, f, { path, nowMs: t0 + 42e5 });
    assert.deepEqual([rest.status, rest.decisions.length], ['ok', 3]);
    const st = JSON.parse(readFileSync(path, 'utf8'));
    assert.deepEqual([st.pending.length, Object.keys(st.decided).length], [0, 23], `${name}: every fact was sent and decided`);
    assert.equal(go({}, f, { path, nowMs: t0 + 48e5 }).status, 'idle');
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).failedKeys, {}, `${name}: failed marks go when their facts leave pending`);
  }
  // Pure: facts of a failed call go behind unsent facts, whatever their age.
  const item = (id, at) => ({ ...controlInputs(own(id), { date })[0], firstSeenAt: at });
  const olds = Array.from({ length: 20 }, (_, n) => item(`O${String(n).padStart(2, '0')}`, '2026-12-06T01:00:00.000Z'));
  const late = item('N00', '2026-12-06T02:00:00.000Z');
  const failedKeys = Object.fromEntries(olds.map(i => [i.key, 'x']));
  assert.equal(callBatch([...olds, late])[0].ref, 'task:O00');
  assert.deepEqual([callBatch([...olds, late], { failedKeys })[0].ref, callBatch([...olds, late], { failedKeys }).length], ['task:N00', 20]);
});

test('CTRL-1 auto-3 (2): inside one dispatch the artifact warning replaces the pickup warning, also while OFF; turning on sends the escalation', () => {
  assert.deepEqual(overdueStages, ['pickup', 'artifact']);
  const pickup = overdue.clockWarnings[0];
  const artifact = { ...pickup, stage: 'artifact' };
  const [p] = controlInputs({ clockWarnings: [pickup] }, { date });
  const [a] = controlInputs({ clockWarnings: [artifact] }, { date });
  assert.ok(p.key > a.key, 'the spelling of the keys would keep pickup');
  assert.deepEqual(newestPerRef([p, a]).map(i => i.stage), ['artifact']);
  assert.deepEqual(newestPerRef([a, p]).map(i => i.stage), ['artifact']);
  assert.deepEqual(mergePending([{ ...p, firstSeenAt: new Date(t0).toISOString() }], [a], { nowMs: t0 + 30 * 60000 }).map(i => i.stage), ['artifact']);
  // A newer dispatch still wins over a later stage of the old one.
  const gen2 = { ...controlInputs({ clockWarnings: [{ ...pickup, dispatchedAt: '2026-12-06T02:50:00.000Z' }] }, { date })[0] };
  assert.deepEqual(newestPerRef([a, gen2]).map(i => i.dispatchedAt), ['2026-12-06T02:50:00.000Z']);
  // Through runControl: minute 31 pickup and minute 61 artifact while OFF, then ON.
  const path = fresh();
  const f = fakes();
  const off = { ...f, gate: () => ({ on: false }) };
  go({ clockWarnings: [pickup] }, off, { path, nowMs: t0 });
  go({ clockWarnings: [artifact] }, off, { path, nowMs: t0 + 30 * 60000 });
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending.map(i => i.stage), ['artifact'], 'the escalation is what stays pending');
  const r = go({}, f, { path, nowMs: t0 + 40 * 60000 });
  assert.deepEqual([r.status, r.decisions.map(d => d.key)], ['ok', [`task:T1@${dispatchedAt}#artifact`]]);
  assert.ok(f.calls.codex[0].includes('"stage": "artifact"') && !f.calls.codex[0].includes('"stage": "pickup"'));
  // ON all along: pickup decided at minute 31; the artifact warning at minute 61 is a new fact and replaces the open decision.
  const p2 = fresh();
  const g = fakes();
  go({ clockWarnings: [pickup] }, g, { path: p2, nowMs: t0 });
  const later = go({ clockWarnings: [artifact] }, g, { path: p2, nowMs: t0 + 30 * 60000 });
  assert.deepEqual([later.status, later.latest.map(d => d.key)], ['ok', [`task:T1@${dispatchedAt}#artifact`]]);
});

test('CTRL-1 auto-3 (3): persistOnly keeps a one-shot warning as pending with no gate, count, model call or live read, and leaves standing facts and decisions alone', () => {
  const path = fresh();
  const f = fakes();
  const idle = { lanes: { plan7w: { inProgress: 0, inReview: 0 } } };
  go(idle, { ...f, gate: () => ({ on: false }) }, { path });
  const boom = () => { throw new Error('no read on this path'); };
  const kept = go(overdue, { ...f, gate: boom, headOf: boom, taskOf: boom }, { path, nowMs: t0 + 60000, persistOnly: true });
  assert.deepEqual([kept.status, kept.pending, 'latest' in kept], ['kept', 2, false]);
  assert.deepEqual([f.calls.codex.length, f.calls.count.length], [0, 0]);
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending.map(i => i.kind).sort(), ['overdue', 'plan-lane-idle'], 'the standing fact is not dropped by a warnings-only call');
  go(overdue, { ...f, gate: boom, headOf: boom, taskOf: boom }, { path, nowMs: t0 + 120000, persistOnly: true });
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).pending.length, 2, 'the same warning is kept once');
  const sent = go(idle, f, { path, nowMs: t0 + 180000 });
  assert.deepEqual([sent.status, sent.decisions.map(d => d.ref).sort()], ['ok', ['lane:plan7w', 'task:T1']]);
  go(overdue, f, { path, nowMs: t0 + 240000, persistOnly: true });
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending, [], 'a decided warning does not come back');
});

test('CTRL-1 probe 06.12: once every pending fact has been in a failed call, a standing fact that goes away starts no call; a new fact or a healthy answer still moves the rest', () => {
  const path = fresh();
  const f = fakes();
  const sent = [];
  const refsOf = prompt => [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
  const failing = { ...f, codex: prompt => { sent.push(refsOf(prompt)); return { status: 'error', error: 'synthetic' }; } };
  const many = { clockWarnings: Array.from({ length: 21 }, (_, n) => ({ ...overdue.clockWarnings[0], id: `S${String(n).padStart(2, '0')}` })) };
  assert.equal(go({ ...many, ...stopped() }, failing, { path }).status, 'error');
  assert.equal(go(stopped(), failing, { path, nowMs: t0 + 6e5 }).status, 'error');
  assert.equal(go(stopped(), failing, { path, nowMs: t0 + 12e5 }).status, 'unchanged');
  // The PR is no longer stuck: its standing fact leaves and the batch shifts. Nothing new: no call.
  assert.equal(go({}, failing, { path, nowMs: t0 + 18e5 }).status, 'unchanged');
  assert.equal(sent.length, 2, 'no call with nothing new');
  // A new fact still opens a call, and once Codex answers the failed rest follows.
  const first = go(own('S99'), f, { path, nowMs: t0 + 24e5 });
  assert.deepEqual([first.status, first.waiting], ['ok', 2]);
  assert.equal(go({}, f, { path, nowMs: t0 + 30e5 }).status, 'ok');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).pending.length, 0);
});

test('CTRL-1 independent 06.12: a healthy partial answer ends the failure history, so a fact held by an old failed batch is sent again; a new failure is deduplicated again', () => {
  for (const kind of ['error', 'invalid']) {
    const path = fresh();
    const f = fakes();
    const sent = [];
    const refsOf = prompt => [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
    const failing = prompt => { sent.push(refsOf(prompt)); return kind === 'error' ? { status: 'error', error: 'synthetic' } : { status: 'ok', out: { decisions: [] } }; };
    const only = ref => prompt => { sent.push(refsOf(prompt)); return { status: 'ok', out: { decisions: [{ ref, action: 'wait', reason: 'Chờ thêm.' }] } }; };
    assert.equal(go(own('RA'), { ...f, codex: failing }, { path }).status, kind);
    // A new fact: the call carries both; Codex answers only the new one.
    const second = go(own('RB'), { ...f, codex: only('task:RB') }, { path, nowMs: t0 + 6e4 });
    assert.deepEqual([second.status, second.unanswered], ['ok', 1], kind);
    // Nothing new, Codex healthy: the unanswered fact goes again, even though its old batch failed.
    const third = go({}, { ...f, codex: only('task:RA') }, { path, nowMs: t0 + 12e4 });
    assert.equal(third.status, 'ok', `${kind}: ${JSON.stringify(third)}`);
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending, []);
    // A later fact fails twice in a row: sent once, then held, not retried on every round.
    assert.equal(go(own('RC'), { ...f, codex: failing }, { path, nowMs: t0 + 18e4 }).status, kind);
    assert.equal(go({}, { ...f, codex: failing }, { path, nowMs: t0 + 24e4 }).status, 'unchanged');
    assert.deepEqual(sent.map(s => s.join(',')), ['task:RA', 'task:RB,task:RA', 'task:RA', 'task:RC'], kind);
  }
});

test('CTRL-1 outage (L110): one path through a controller outage: all unanswered, overflow, repeated failure, a failed subset, a healthy partial answer, recovery of the rest, then a new outage', () => {
  const path = fresh();
  const f = fakes();
  const sent = [];
  const refsOf = prompt => [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
  const reply = r => prompt => { sent.push(refsOf(prompt)); return typeof r === 'function' ? r(refsOf(prompt)) : r; };
  const error = reply({ status: 'error', error: 'synthetic outage' });
  const answer = pick => reply(refs => ({ status: 'ok', out: { decisions: refs.filter(pick).map(ref => ({ ref, action: 'wait', reason: 'Chờ thêm.' })) } }));
  const step = (facts, codex, minutes) => go(facts, { ...f, codex }, { path, nowMs: t0 + minutes * 6e4 });
  const ids = Array.from({ length: 21 }, (_, n) => `O${String(n).padStart(2, '0')}`);
  const many = { clockWarnings: ids.map(id => ({ ...overdue.clockWarnings[0], id })) };
  // 1. All unanswered: a reply that answers none of the batch (only an unknown ref) is a failed call.
  assert.equal(step({ ...many, ...stopped() }, reply({ status: 'ok', out: { decisions: [{ ref: 'task:NOT-SENT', action: 'wait', reason: 'x' }] } }), 0).status, 'invalid');
  assert.equal(sent[0].length, 20, 'at most 20 facts per call');
  // 2. Overflow: the fact left out goes first in the next call, ahead of the failed ones.
  assert.equal(step(stopped(), error, 1).status, 'error');
  assert.deepEqual([sent[0].includes('pr:975'), sent[1].slice(0, 2)], [true, ['task:O19', 'task:O20']], 'the two facts left out go first');
  // 3. Repeated failure: every fact has failed and nothing is new: no call.
  assert.equal(step(stopped(), error, 2).status, 'unchanged');
  // 4. Failed subset: the standing fact leaves, the batch shifts, still nothing new: no call.
  assert.equal(step({}, error, 3).status, 'unchanged');
  assert.equal(sent.length, 2);
  // 5. Healthy partial: a new fact opens a call; Codex answers only it. The failure history ends.
  const partial = step(own('NEW'), answer(ref => ref === 'task:NEW'), 4);
  assert.deepEqual([partial.status, partial.decisions.map(d => d.ref), partial.unanswered], ['ok', ['task:NEW'], 19]);
  // 6. Recovery: with nothing new the rest goes, 20 then 1; every fact is decided, none lost.
  assert.equal(step({}, answer(() => true), 5).status, 'ok');
  assert.equal(step({}, answer(() => true), 6).status, 'ok');
  let st = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual([st.pending.length, Object.keys(st.decided).length, st.failedBatches, st.failedKeys], [0, 22, [], {}]);
  // 7. A new outage: the new fact is sent once, then held until something new or a healthy answer.
  assert.equal(step(own('LATE'), error, 7).status, 'error');
  assert.equal(step({}, error, 8).status, 'unchanged');
  assert.deepEqual(sent.map(s => s.length), [20, 20, 20, 20, 1, 1], 'outage 20, overflow 20, partial 20, recovery 20 + 1, new outage 1');
  st = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(st.count, 6, 'six calls, each counted once');
});

test('CTRL-1 episode (#1081, L111): a provider limit neither opens nor ends a failure episode; standing facts that leave during the cooldown start no call until a new fact or a healthy answer', () => {
  const path = fresh();
  const f = fakes();
  const sent = [];
  const refsOf = prompt => [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]);
  const reply = r => prompt => { sent.push(refsOf(prompt)); return typeof r === 'function' ? r(refsOf(prompt)) : r; };
  const error = reply({ status: 'error', error: 'synthetic outage' });
  const limit = reply({ status: 'limit', untilMs: t0 + 20 * 6e4 });
  const answer = reply(refs => ({ status: 'ok', out: { decisions: refs.map(ref => ({ ref, action: 'wait', reason: 'Chờ thêm.' })) } }));
  const step = (facts, codex, minutes) => go(facts, { ...f, codex }, { path, nowMs: t0 + minutes * 6e4 });
  const many = { clockWarnings: Array.from({ length: 21 }, (_, n) => ({ ...overdue.clockWarnings[0], id: `E${String(n).padStart(2, '0')}` })) };
  const stoppedA = stopped();
  const stoppedAB = { retryStopped: [...stoppedA.retryStopped, { ...stoppedA.retryStopped[0], pr: 976 }] };
  // 21 overdue facts and stopped PR A: two failed batches cover all 22 facts.
  assert.equal(step({ ...many, ...stoppedA }, error, 0).status, 'error');
  assert.equal(step(stoppedA, error, 1).status, 'error');
  // Stopped PR B is new, so a call goes; the provider answers with a limit (neutral: no reply).
  const limited = step(stoppedAB, limit, 2);
  assert.equal(limited.status, 'limit');
  // Both stopped PRs leave before the cooldown ends.
  assert.equal(step({}, error, 3).status, 'cooldown');
  // After the cooldown only already-failed facts remain, in a combination never sent: no call.
  const after = step({}, error, 25);
  assert.equal(after.status, 'unchanged', JSON.stringify(after));
  assert.equal(step({}, error, 30).status, 'unchanged');
  assert.equal(sent.length, 3, 'two failures and the limit; nothing after');
  const st = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(st.last.status, 'limit', 'the limit is still the last call');
  assert.equal(Object.keys(st.failedKeys).length, 21, 'the episode keeps the 21 failed overdue facts');
  // A new fact opens a call; the healthy answer ends the episode and the failed rest go again.
  assert.equal(step(own('E99'), answer, 31).status, 'ok');
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).failedKeys, {});
  assert.equal(step({}, answer, 32).status, 'ok');
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).pending.length, 0);
  assert.equal(sent.length, 5);
});

test('CTRL-1 episode (#1081): a provider limit with no failure episode holds nothing back; the same facts go again after the cooldown', () => {
  const path = fresh();
  const f = fakes();
  let calls = 0;
  const limit = () => { calls++; return { status: 'limit', untilMs: t0 + 20 * 6e4 }; };
  const ok = prompt => { calls++; const refs = [...prompt.matchAll(/"ref": "([^"]+)"/g)].map(m => m[1]); return { status: 'ok', out: { decisions: refs.map(ref => ({ ref, action: 'wait', reason: 'Chờ thêm.' })) } }; };
  assert.equal(go(overdue, { ...f, codex: limit }, { path }).status, 'limit');
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).failedKeys ?? {}, {}, 'a limit records no failure');
  assert.equal(go({}, { ...f, codex: ok }, { path, nowMs: t0 + 25 * 6e4 }).status, 'ok');
  assert.equal(calls, 2);
});
