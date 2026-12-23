import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { changedIds, fitContext, handle, inScope, installRulesHook, metrics, projectRoots, r3Reason, recordRepeat, rulesHooks, verifyRulesHook } from './collab-rules-hook.mjs';
import { corePath, rulesVersion, sheetPath } from './collab-rules.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'collab-rules-hook.mjs');
const sheet = readFileSync(sheetPath(), 'utf8');

// A fresh state home with the sheet where the ops clone keeps it, and a la-lanh checkout to work in.
function fixture() {
  const home = mkdtempSync(join(tmpdir(), 'rules-hook-'));
  mkdirSync(join(home, 'ops', 'docs', 'operations'), { recursive: true });
  writeFileSync(join(home, 'ops', 'docs', 'operations', 'luat-dang-hieu-luc.md'), sheet);
  const repo = join(home, 'Documents', 'la-lanh-claude');
  mkdirSync(repo, { recursive: true });
  return { home, repo, publish: text => writeFileSync(join(home, 'ops', 'docs', 'operations', 'luat-dang-hieu-luc.md'), text) };
}
// The hook as Claude Code runs it: a real process, JSON on stdin, JSON (or nothing) on stdout.
function run(home, input) {
  const env = { ...process.env, LA_LANH_COLLAB_HOME: home };
  delete env.LA_LANH_RULES_SHEET;
  delete env.LA_LANH_RULES_CORE;
  const r = spawnSync(process.execPath, [script], { input: JSON.stringify(input), env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
}
const ctx = out => out?.hookSpecificOutput?.additionalContext ?? null;
const R9 = sheet.split('\n').find(l => l.startsWith('| R9 |'));

test('rules hook: a long session gets a changed rule on its next prompt or tool call, and only once', () => {
  const { home, repo, publish } = fixture();
  const start = run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo });
  assert.match(ctx(start), /Luật owner đang hiệu lực/);
  assert.match(ctx(start), /\| R3 \|/);
  // Same version: silent on prompts and tool calls.
  assert.equal(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: repo, prompt: 'x' }), null);
  assert.equal(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' }), null);
  // Another session lands a rule change: the next tool call of the long turn carries it, with the id.
  publish(sheet.replace(R9, R9.replace('Làm tới 23:59.', 'Làm tới 23:59, kể cả cuối tuần.')));
  const mid = run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' });
  assert.equal(mid.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.match(ctx(mid), /Luật owner vừa đổi .*dòng đổi: R9/);
  assert.match(ctx(mid), /kể cả cuối tuần/);
  assert.equal(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: repo, prompt: 'y' }), null);
  // A second session that never saw the old version gets the new one on its first prompt.
  assert.match(ctx(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's2', cwd: repo, prompt: 'z' })), /kể cả cuối tuần/);
});

// Codex P1 on #616: sub-agents share the session id. A child that sees a new version first must not
// mark it seen for the main context, which would then stay on the old rules.
test('rules hook: a sub-agent and its parent each get a changed rule, keyed by agent', () => {
  const { home, repo, publish } = fixture();
  run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo });
  assert.match(ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: 'a1', cwd: repo, tool_name: 'Bash' })), /^Luật owner bản [0-9a-f]+: docs\/operations\/luat-dang-hieu-luc\.md/);
  publish(sheet.replace(R9, R9.replace('Làm tới 23:59.', 'Làm tới 23:59, kể cả cuối tuần.')));
  assert.match(ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: 'a1', cwd: repo, tool_name: 'Bash' })), /vừa đổi: R9/);
  assert.equal(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: 'a1', cwd: repo, tool_name: 'Bash' }), null);
  const parent = run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' });
  assert.match(ctx(parent), /vừa đổi .*dòng đổi: R9/, 'the parent still gets the change after the child saw it');
  assert.match(ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: 'a2', cwd: repo, tool_name: 'Bash' })), new RegExp(`bản ${rulesVersion(sheet.replace(R9, R9.replace('Làm tới 23:59.', 'Làm tới 23:59, kể cả cuối tuần.')))}`));
  // An unsafe agent id never shares or overwrites the parent's record.
  assert.equal(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: '../s1', cwd: repo, tool_name: 'Bash' })?.hookSpecificOutput?.hookEventName ?? 'PostToolUse', 'PostToolUse');
  assert.equal(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' }), null);
});

test('rules hook: clear and compact deliver the full sheet again; a resume of the same version gets one line', () => {
  const { home, repo, publish } = fixture();
  run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo });
  for (const source of ['clear', 'compact']) {
    assert.match(ctx(run(home, { hook_event_name: 'SessionStart', source, session_id: 's1', cwd: repo })), /\| R1 \|/, source);
  }
  const resumed = ctx(run(home, { hook_event_name: 'SessionStart', source: 'resume', session_id: 's1', cwd: repo }));
  assert.equal(resumed.split('\n').length, 1);
  assert.match(resumed, new RegExp(`^Luật owner bản ${rulesVersion(sheet)}: `));
  // A resume after the hash moved gets the full new sheet.
  publish(sheet.replace(R9, R9.replace('Làm tới 23:59.', 'Làm tới 23:59, kể cả cuối tuần.')));
  assert.match(ctx(run(home, { hook_event_name: 'SessionStart', source: 'resume', session_id: 's1', cwd: repo })), /vừa đổi .*R9[\s\S]*kể cả cuối tuần/);
});

// L66 (22.11.2026): one session received up to 20 full copies, mostly one per sub-agent.
test('L66: a session with many sub-agents gets the full sheet once; the rest are one-line pointers', () => {
  const { home, repo } = fixture();
  const outs = [run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo })];
  for (let i = 0; i < 12; i++) outs.push(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: `a${i}`, cwd: repo, tool_name: 'Bash' }));
  outs.push(run(home, { hook_event_name: 'SessionStart', source: 'resume', session_id: 's1', cwd: repo }));
  outs.push(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: repo, prompt: 'x' }));
  const texts = outs.map(ctx).filter(Boolean);
  assert.equal(texts.filter(t => t.includes('| R3 |')).length, 1, 'one full copy');
  for (const t of texts.slice(1)) { assert.equal(t.split('\n').length, 1); assert.ok(t.length < 200, t); }
  const log = readFileSync(join(home, 'rules', 'deliveries.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.deepEqual(log.map(d => d.kind), ['full', ...Array(12).fill('pointer'), 'pointer']);
});

test('rules hook: missing or unsafe session ids never share one "seen" key', () => {
  const { home, repo } = fixture();
  for (const session_id of [undefined, '../../etc/passwd', 'a/b', '']) {
    run(home, { hook_event_name: 'UserPromptSubmit', session_id, cwd: repo, prompt: 'x' });
    assert.match(ctx(run(home, { hook_event_name: 'UserPromptSubmit', session_id, cwd: repo, prompt: 'x' })), /\| R1 \|/, String(session_id));
  }
});

test('rules hook: only la-lanh folders (real path), and a missing sheet says so without blocking', () => {
  const { home, repo } = fixture();
  const elsewhere = mkdtempSync(join(tmpdir(), 'other-project-'));
  assert.equal(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: elsewhere, prompt: 'x' }), null);
  assert.equal(run(home, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: elsewhere, tool_name: 'AskUserQuestion', tool_input: {} }), null);
  const link = join(mkdtempSync(join(tmpdir(), 'link-')), 'work');
  symlinkSync(repo, link);
  assert.equal(inScope(link), true);
  assert.equal(inScope(join(repo, '.claude', 'worktrees', 'w1')), true);
  const empty = mkdtempSync(join(tmpdir(), 'rules-hook-nosheet-'));
  assert.match(ctx(run(empty, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: repo, prompt: 'x' })), /không đọc được/);
});

test('L37 (R3): a question to the owner in chat is refused and points to the decisions file', () => {
  const { home, repo } = fixture();
  const ask = run(home, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: repo, tool_name: 'AskUserQuestion', tool_input: { questions: [] } });
  assert.equal(ask.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(ask.hookSpecificOutput.permissionDecisionReason, /viec-cho-chi-duyet\.md/);
  assert.match(ask.hookSpecificOutput.permissionDecisionReason, /5 phần/);
  const box = run(home, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: repo, tool_name: 'mcp__ccd_turn__wrap_up', tool_input: { recap: 'xong', ask: 'Chị chọn A hay B?' } });
  assert.equal(box.hookSpecificOutput.permissionDecision, 'deny');
  // A recap without a question, and other tools, pass.
  assert.equal(run(home, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: repo, tool_name: 'mcp__ccd_turn__wrap_up', tool_input: { recap: 'xong' } }), null);
  assert.equal(run(home, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash', tool_input: { command: 'ls' } }), null);
  // The deny does not depend on the sheet: with no sheet at all it still refuses.
  const empty = mkdtempSync(join(tmpdir(), 'rules-hook-nosheet-'));
  assert.equal(run(empty, { hook_event_name: 'PreToolUse', session_id: 's1', cwd: repo, tool_name: 'AskUserQuestion', tool_input: {} }).hookSpecificOutput.permissionDecision, 'deny');
  // Every attempt is counted for the repeat-error metric, without the question text.
  const log = readFileSync(join(home, 'rules', 'violations.jsonl'), 'utf8');
  assert.equal(log.trim().split('\n').length, 2);
  assert.doesNotMatch(log, /Chị chọn/);
  assert.deepEqual(metrics({ home }).attemptsBlocked, { R3: 2 });
});

test('L37 (R3): the installed hook keeps other hooks, routes the question tools to the deny and fails closed', () => {
  let { home } = fixture();
  const settings = join(mkdtempSync(join(tmpdir(), 'settings-')), 'settings.json');
  const other = { matcher: 'Bash', hooks: [{ type: 'command', command: 'node guard.mjs' }] };
  writeFileSync(settings, JSON.stringify({ model: 'x', hooks: { PreToolUse: [other] } }));
  assert.ok(verifyRulesHook({ home, settings, projects: [] }).length > 0, 'not installed yet');
  installRulesHook({ home, settings });
  installRulesHook({ home, settings });
  const data = JSON.parse(readFileSync(settings, 'utf8'));
  assert.equal(data.model, 'x');
  assert.deepEqual(data.hooks.PreToolUse[0], other);
  assert.equal(data.hooks.PreToolUse.length, 2, 'installing twice does not duplicate');
  const pre = rulesHooks(home).PreToolUse;
  assert.match(pre.matcher, /(^|\|)AskUserQuestion(\||$)/);
  assert.match(pre.matcher, /(^|\|)mcp__ccd_turn__wrap_up(\||$)/);
  assert.equal(pre.hooks[0].onFailure, 'block');
  for (const event of ['SessionStart', 'UserPromptSubmit', 'PostToolUse']) assert.ok(data.hooks[event]?.length === 1, event);
  // verify needs a script in the ops clone that really refuses a question: an empty file fails.
  mkdirSync(join(home, 'ops', 'scripts'), { recursive: true });
  writeFileSync(join(home, 'ops', 'scripts', 'collab-rules-hook.mjs'), '');
  assert.match(verifyRulesHook({ home, settings, projects: [] }).join('\n'), /selftest trượt/);
  const real = mkdtempSync(join(tmpdir(), 'ops-real-'));
  mkdirSync(join(real, 'ops'), { recursive: true });
  symlinkSync(dirname(script), join(real, 'ops', 'scripts'));
  installRulesHook({ home: real, settings });
  assert.deepEqual(verifyRulesHook({ home: real, settings, projects: [] }), []);
  data.hooks = JSON.parse(readFileSync(settings, 'utf8')).hooks;
  home = real;
  // Removing the R3 route, or switching hooks off, is detected.
  data.hooks.PreToolUse = data.hooks.PreToolUse.filter(e => e === other || JSON.stringify(e) === JSON.stringify(other));
  writeFileSync(settings, JSON.stringify(data));
  assert.match(verifyRulesHook({ home, settings, projects: [] }).join('\n'), /PreToolUse/);
  writeFileSync(settings, JSON.stringify({ ...data, disableAllHooks: true }));
  assert.match(verifyRulesHook({ home, settings, projects: [] }).join('\n'), /disableAllHooks/);
  // Codex P2 on #616: a project's own settings can switch hooks off too.
  writeFileSync(settings, JSON.stringify(data));
  installRulesHook({ home, settings });
  assert.deepEqual(verifyRulesHook({ home, settings, projects: [] }), []);
  const project = mkdtempSync(join(tmpdir(), 'la-lanh-proj-'));
  mkdirSync(join(project, '.claude'));
  writeFileSync(join(project, '.claude', 'settings.local.json'), JSON.stringify({ disableAllHooks: true }));
  assert.match(verifyRulesHook({ home, settings, projects: [project] }).join('\n'), /disableAllHooks đang bật trong .*la-lanh-proj-.*settings\.local\.json/);
  const fakeHome = mkdtempSync(join(tmpdir(), 'home-'));
  const checkout = join(fakeHome, 'Documents', 'New project', 'la-lanh');
  mkdirSync(join(checkout, '.claude', 'worktrees', 'w1', '.claude'), { recursive: true });
  assert.deepEqual(projectRoots(fakeHome), [checkout, join(checkout, '.claude', 'worktrees', 'w1')]);
  writeFileSync(join(checkout, '.claude', 'worktrees', 'w1', '.claude', 'settings.json'), JSON.stringify({ disableAllHooks: true }));
  assert.match(verifyRulesHook({ home, settings, projects: projectRoots(fakeHome) }).join('\n'), /worktrees\/w1\/\.claude\/settings\.json/);
  assert.match(r3Reason, /R3/);
});

test('rules hook: metrics give the delay from commit to each session, blocked attempts and owner repeats', () => {
  const { home, repo, publish } = fixture();
  const clock = iso => () => new Date(iso);
  handle({ hook_event_name: 'UserPromptSubmit', session_id: 'old', cwd: repo }, { home, now: clock('2026-11-16T15:00:00Z') });
  publish(sheet.replace(R9, `${R9} `));
  handle({ hook_event_name: 'UserPromptSubmit', session_id: 'a', cwd: repo }, { home, now: clock('2026-11-16T16:02:00Z') });
  handle({ hook_event_name: 'PostToolUse', session_id: 'b', cwd: repo }, { home, now: clock('2026-11-16T16:10:00Z') });
  // A broken line is skipped alone; the rotated generation still counts.
  appendFileSync(join(home, 'rules', 'deliveries.jsonl'), '{broken\n');
  writeFileSync(join(home, 'rules', 'violations.jsonl.1'), `${JSON.stringify({ at: '2026-11-16T10:00:00Z', session: 'x', rule: 'R3' })}\n`);
  const m = metrics({ home, committedAt: '2026-11-16T16:00:00Z' });
  assert.equal(m.sessionsReached, 2);
  assert.equal(m.firstSeenAt, '2026-11-16T16:02:00.000Z');
  assert.deepEqual(m.lagMinutes, { median: 10, max: 10 });
  assert.deepEqual(m.attemptsBlocked, { R3: 1 });
  // The owner repeats R3: counted once per session and hour, unknown ids refused, no words stored.
  assert.equal(recordRepeat({ home, rule: 'R3', session: 'a', now: clock('2026-11-16T17:00:00Z') }), true);
  assert.equal(recordRepeat({ home, rule: 'R3', session: 'a', now: clock('2026-11-16T17:20:00Z') }), false);
  assert.equal(recordRepeat({ home, rule: 'R3', session: 'a', now: clock('2026-11-16T18:30:00Z') }), true);
  assert.throws(() => recordRepeat({ home, rule: 'R99', session: 'a' }), /không có luật R99/);
  assert.deepEqual(metrics({ home }).ownerRepeats, { R3: 2 });
  // No hook, no log: "not measurable", never zero.
  assert.deepEqual(metrics({ home, hookOk: false }), { measurable: false, reason: 'hook luật chưa cài hoặc hỏng' });
  assert.deepEqual(changedIds(sheet, sheet.replace(R9, `${R9} `)), ['R9']);
});

// Fix-forward #647: a failed sheet read is never a delivery, and with no sheet nothing is measurable.
test('#647: rules metrics never count a failed sheet read as a delivery', () => {
  const { home, repo, publish } = fixture();
  rmSync(join(home, 'ops', 'docs', 'operations', 'luat-dang-hieu-luc.md'));
  assert.match(ctx(run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo })), /không đọc được/);
  assert.match(readFileSync(join(home, 'rules', 'deliveries.jsonl'), 'utf8'), /"error":"sheet unreadable"/);
  assert.deepEqual(metrics({ home }), { measurable: false, reason: 'không đọc được bảng luật' });
  publish(sheet);
  // An error record carrying the current version (hand-edited or from an older writer) still does not count.
  appendFileSync(join(home, 'rules', 'deliveries.jsonl'), `${JSON.stringify({ at: '2026-11-17T01:00:00Z', session: 's9', version: rulesVersion(sheet), error: 'sheet unreadable' })}\n`);
  const m = metrics({ home });
  assert.equal(m.measurable, true);
  assert.equal(m.sessionsReached, 0);
});

test('rules hook: the context stays under the 10,000-character hook limit as the sheet grows', () => {
  const { home, repo, publish } = fixture();
  const filler = Array.from({ length: 40 }, (_, i) => `| R${18 + i} | Mọi phiên | Luật thử số ${18 + i} ${'rất dài '.repeat(20)} | owner, nguồn rất dài ${'x'.repeat(200)} | 17.11.2026 | — | chạy |`).join('\n');
  const big = sheet.replace(/(\| R17 \|.*\n)/, `$1${filler}\n`);
  assert.ok(big.length > 20000);
  publish(big);
  const out = ctx(run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo }));
  assert.ok(out.length < 10000, String(out.length));
  assert.match(out, /Bản rút gọn/);
  assert.match(out, /- R3 \(Mọi phiên Claude\): Không hỏi owner trong chat/);
  assert.equal(fitContext(sheet), sheet, 'today\'s sheet goes whole');
});

// Workflow v3, đợt 1 (owner 21.12.2026): with the core in AGENTS.md the full delivery is the 12 core
// rules and one line to the sheet, not the 9,000-character sheet; a change to either file still reaches
// a running session, with the changed id.
const agents = readFileSync(corePath(), 'utf8');
function coreFixture() {
  const f = fixture();
  writeFileSync(join(f.home, 'ops', 'AGENTS.md'), agents);
  return { ...f, publishCore: text => writeFileSync(join(f.home, 'ops', 'AGENTS.md'), text) };
}
const K7 = agents.split('\n').find(l => l.startsWith('| K7 |'));

test('v3 core: a new session gets the 12 core rules and a pointer to the sheet, under 3,000 characters', () => {
  const { home, repo } = coreFixture();
  const out = ctx(run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo }));
  assert.match(out, /12 câu lõi/);
  for (let i = 1; i <= 12; i++) assert.match(out, new RegExp(`\\| K${i} \\|`));
  assert.doesNotMatch(out, /\| R3 \|/, 'the sheet rows stay in the file');
  assert.match(out, /docs\/operations\/luat-dang-hieu-luc\.md \(R1–R17\)/);
  assert.ok(out.length < 3000, String(out.length));
  // A sub-agent gets the one-line pointer naming the core.
  assert.match(ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', agent_id: 'a1', cwd: repo, tool_name: 'Bash' })), /^Luật owner bản [0-9a-f]+: lõi K1–K12 trong AGENTS\.md/);
});

test('v3 core: a changed core rule or a changed sheet row reaches a running session once, with its id', () => {
  const { home, repo, publish, publishCore } = coreFixture();
  run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo });
  publishCore(agents.replace(K7, K7.replace('đọc spec trước diff', 'đọc spec và AC trước diff')));
  const mid = ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' }));
  assert.match(mid, /Luật owner vừa đổi .*dòng đổi: K7/);
  assert.match(mid, /đọc spec và AC trước diff/);
  assert.equal(run(home, { hook_event_name: 'UserPromptSubmit', session_id: 's1', cwd: repo, prompt: 'x' }), null);
  publish(sheet.replace(R9, R9.replace('Làm tới 23:59.', 'Làm tới 23:59, kể cả cuối tuần.')));
  assert.match(ctx(run(home, { hook_event_name: 'PostToolUse', session_id: 's1', cwd: repo, tool_name: 'Bash' })), /dòng đổi: R9/);
});

test('v3 core: AGENTS.md without the markers falls back to the full sheet (quay lại = bỏ khối lõi)', () => {
  const { home, repo, publishCore } = coreFixture();
  publishCore('# AGENTS.md without a core\n');
  const out = ctx(run(home, { hook_event_name: 'SessionStart', source: 'startup', session_id: 's1', cwd: repo }));
  assert.match(out, /\| R3 \|/);
  assert.doesNotMatch(out, /\| K1 \|/);
});

// Fix-forward #1380 (Codex P2 on #1377): metrics, repeats and reports count the version that was
// delivered (core + sheet), not the sheet alone.
test('#1380: with the core present, metrics count the delivered version and a repeat of a K rule is known', () => {
  const { home, repo, publishCore } = coreFixture();
  const clock = iso => () => new Date(iso);
  handle({ hook_event_name: 'SessionStart', source: 'startup', session_id: 'a', cwd: repo }, { home, now: clock('2026-12-23T01:05:00Z') });
  handle({ hook_event_name: 'UserPromptSubmit', session_id: 'b', cwd: repo, prompt: 'x' }, { home, now: clock('2026-12-23T01:10:00Z') });
  const m = metrics({ home, committedAt: '2026-12-23T01:00:00Z' });
  assert.equal(m.sessionsReached, 2);
  assert.deepEqual(m.lagMinutes, { median: 10, max: 10 });
  assert.notEqual(m.version, rulesVersion(sheet), 'the version is core + sheet');
  // A changed core rule is a new version: deliveries of the old one no longer count as current.
  publishCore(agents.replace(K7, K7.replace('đọc spec trước diff', 'đọc spec và AC trước diff')));
  assert.equal(metrics({ home }).sessionsReached, 0);
  handle({ hook_event_name: 'PostToolUse', session_id: 'a', cwd: repo, tool_name: 'Bash' }, { home, now: clock('2026-12-23T02:00:00Z') });
  assert.equal(metrics({ home }).sessionsReached, 1);
  // The owner repeating a core rule is recorded under its K id, with the delivered version.
  assert.equal(recordRepeat({ home, rule: 'K7', session: 'a', now: clock('2026-12-23T03:00:00Z') }), true);
  const last = readFileSync(join(home, 'rules', 'repeats.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).at(-1);
  assert.equal(last.version, metrics({ home }).version);
  assert.throws(() => recordRepeat({ home, rule: 'K13', session: 'a' }), /không có luật K13/);
});
