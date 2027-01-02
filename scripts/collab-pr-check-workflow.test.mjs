// Regression checks for .github/workflows/pr-check.yml (#351, follow-up to #164 / PR #338):
// a retargeted PR must start the workflow, and a rename must be classified by both its old
// and new path. The scope step is inline shell, so the test runs that exact block against a
// throwaway git repo. PR_CHECK_WORKFLOW points the test at another copy of the file (used to
// show the pre-#338 version fails).
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const workflowPath = process.env.PR_CHECK_WORKFLOW || join(root, '.github/workflows/pr-check.yml');
const workflow = readFileSync(workflowPath, 'utf8');
const lines = workflow.split('\n');

function triggerTypes() {
  const on = lines.indexOf('on:');
  const pr = lines.findIndex((l, i) => i > on && l === '  pull_request:');
  assert.ok(on >= 0 && pr > on, 'on.pull_request not found');
  for (const l of lines.slice(pr + 1)) {
    if (/^\S/.test(l) || /^ {2}\S/.test(l)) break;
    const match = l.match(/^ {4}types:\s*\[([^\]]*)\]/);
    if (match) return match[1].split(',').map(s => s.trim()).filter(Boolean);
  }
  assert.fail('pull_request.types not found');
}

// Lines of the `run: |` block of the step with `id: scope`, de-indented.
function scopeScript() {
  const start = lines.findIndex(l => /^\s+- id: scope\s*$/.test(l));
  assert.ok(start >= 0, 'scope step not found');
  const run = lines.findIndex((l, i) => i > start && /^\s+run: \|\s*$/.test(l));
  assert.ok(run > start, 'scope run block not found');
  const body = [];
  let indent = null;
  for (const l of lines.slice(run + 1)) {
    if (l.trim() === '') { body.push(''); continue; }
    const n = l.match(/^ */)[0].length;
    indent ??= n;
    if (n < indent) break;
    body.push(l.slice(indent));
  }
  return body.join('\n');
}

const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();

// Builds base -> head in a fresh repo and returns the level the scope step writes.
function classify(change, setup = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pr-check-scope-'));
  git(dir, 'init', '-q');
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'docs'));
  const content = Array.from({ length: 40 }, (_, i) => `export const line${i} = ${i};`).join('\n') + '\n';
  writeFileSync(join(dir, 'scripts/qa-server.mjs'), content);
  writeFileSync(join(dir, 'scripts/collab-x.mjs'), content.replace('line0', 'x0'));
  writeFileSync(join(dir, 'docs/a.md'), '# a\n');
  setup(dir);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  const base = git(dir, 'rev-parse', 'HEAD');
  change(dir);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'head');
  const head = git(dir, 'rev-parse', 'HEAD');
  const output = join(dir, '.gh-output');
  writeFileSync(output, '');
  execFileSync('bash', ['-c', scopeScript()], { cwd: dir, env: { ...gitEnv, BASE_SHA: base, HEAD_SHA: head, GITHUB_OUTPUT: output }, encoding: 'utf8' });
  return readFileSync(output, 'utf8').match(/^level=(\w+)$/m)?.[1];
}

test('a retargeted PR (pull_request edited) starts the workflow', () => {
  const types = triggerTypes();
  assert.ok(types.includes('edited'), `types: ${types.join(', ')}`);
  for (const t of ['opened', 'synchronize', 'reopened']) assert.ok(types.includes(t), t);
  assert.match(workflow, /^\s+branches:\s*\[collab\/integration\]/m);
});

test('no job-level condition skips the edited event', () => {
  const jobs = lines.findIndex(l => l === 'jobs:');
  const jobIfs = lines.slice(jobs).filter(l => /^ {4}if:/.test(l));
  for (const l of jobIfs) assert.doesNotMatch(l, /github\.event\.action|edited|changes\.base/, l);
});

// #719: the concurrency group is evaluated as GitHub would, against event payloads. A tiny evaluator
// for the subset the group uses: github.* paths, string literals, ==, !=, !, &&, || and parentheses.
// GitHub semantics: a missing property is null, == on strings ignores case, && and || return an
// operand, and null renders as an empty string.
function evalExpr(src, ctx) {
  const tokens = src.match(/'(?:[^']|'')*'|&&|\|\||==|!=|[()!]|[A-Za-z_][\w.-]*/g) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const take = t => { if (t && tokens[i] !== t) throw new Error(`expected ${t} at ${tokens[i]}`); return tokens[i++]; };
  const truthy = v => !(v === false || v === null || v === undefined || v === 0 || v === '' || Number.isNaN(v));
  const eq = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : (a ?? null) === (b ?? null));
  const primary = () => {
    const t = take();
    if (t === '(') { const v = or(); take(')'); return v; }
    if (t === '!') return !truthy(primary());
    if (t.startsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
    if (t === 'true' || t === 'false') return t === 'true';
    if (t === 'null') return null;
    return t.split('.').reduce((o, k) => (o == null ? null : (o[k] ?? null)), ctx);
  };
  const cmp = () => { let v = primary(); while (peek() === '==' || peek() === '!=') { const op = take(); const r = primary(); v = op === '==' ? eq(v, r) : !eq(v, r); } return v; };
  const and = () => { let v = cmp(); while (peek() === '&&') { take(); const r = cmp(); v = truthy(v) ? r : v; } return v; };
  const or = () => { let v = and(); while (peek() === '||') { take(); const r = and(); v = truthy(v) ? v : r; } return v; };
  const v = or();
  if (i !== tokens.length) throw new Error(`trailing ${tokens.slice(i).join(' ')}`);
  return v;
}
function concurrency() {
  const at = lines.indexOf('concurrency:');
  assert.ok(at >= 0, 'top-level concurrency not found');
  const group = lines.slice(at + 1).find(l => /^ {2}group:/.test(l))?.replace(/^ {2}group:\s*/, '');
  const cancel = lines.slice(at + 1).find(l => /^ {2}cancel-in-progress:/.test(l))?.replace(/^ {2}cancel-in-progress:\s*/, '');
  return { group, cancel };
}
const groupFor = event => concurrency().group.replace(/\$\{\{(.*?)\}\}(?=\$\{\{|$|[^}])/g, (_, e) => String(evalExpr(e, { github: { event } }) ?? ''));

test('#719: label changes and body edits never cancel the main run; code, retarget and the deletion label do', () => {
  const pr = { number: 7 };
  const main = 'pr-check-7';
  const meta = 'pr-check-7-meta';
  assert.equal(concurrency().cancel, 'true');
  for (const action of ['opened', 'synchronize', 'reopened', 'ready_for_review']) assert.equal(groupFor({ action, pull_request: pr }), main, action);
  assert.equal(groupFor({ action: 'edited', pull_request: pr, changes: { base: { ref: { from: 'x' } } } }), main, 'a retarget');
  assert.equal(groupFor({ action: 'edited', pull_request: pr, changes: { body: { from: 'x' } } }), meta, 'a body edit');
  assert.equal(groupFor({ action: 'edited', pull_request: pr, changes: { title: { from: 'x' } } }), meta, 'a title edit');
  assert.equal(groupFor({ action: 'edited', pull_request: pr }), meta, 'an edit without changes');
  for (const action of ['labeled', 'unlabeled']) {
    assert.equal(groupFor({ action, pull_request: pr, label: { name: 'owner-ok-deletion' } }), main, `${action} owner-ok-deletion`);
    assert.equal(groupFor({ action, pull_request: pr, label: { name: 'st: đang kiểm tra' } }), meta, `${action} a status label`);
    assert.equal(groupFor({ action, pull_request: pr, label: { name: 'needs-owner' } }), meta, `${action} needs-owner`);
    assert.equal(groupFor({ action, pull_request: pr }), meta, `${action} without a label field`);
  }
  assert.equal(groupFor({ action: 'labeled', pull_request: { number: 8 }, label: { name: 'x' } }), 'pr-check-8-meta', 'another PR has its own groups');
  // The evaluator itself follows GitHub: case-insensitive strings, operand-returning && and ||.
  assert.equal(evalExpr("'A' == 'a'", {}), true);
  assert.equal(evalExpr("github.x && 'y' || ''", { github: {} }), '');
  // The old single group would put the status label in the main group (the 18.11 cancellations).
  assert.notEqual(meta, main);
});

// #1667: a slow runner needed up to 75 minutes and the old 60 minute limit cancelled it with no failing test.
test('the check job timeout leaves room for a full run on a slow runner', () => {
  const job = lines.slice(lines.findIndex(l => l === '  check:') + 1);
  const end = job.findIndex(l => /^ {0,2}\S/.test(l));
  const limits = (end < 0 ? job : job.slice(0, end)).filter(l => /^ {4}timeout-minutes:/.test(l));
  assert.deepEqual(limits, ['    timeout-minutes: 90']);
});

test('renaming scripts/qa-server.mjs to scripts/collab-qa-server.mjs is classified full', () => {
  assert.equal(classify(dir => git(dir, 'mv', 'scripts/qa-server.mjs', 'scripts/collab-qa-server.mjs')), 'full');
});

test('scope sanity: docs-only stays docs, loop-only stays loop', () => {
  assert.equal(classify(dir => writeFileSync(join(dir, 'docs/a.md'), '# b\n')), 'docs');
  assert.equal(classify(dir => writeFileSync(join(dir, 'scripts/collab-x.mjs'), 'export const y = 1;\n')), 'loop');
});

// P1-A (12.11.2026): the check job records the base it really tested, from the merge commit.
function stepScript(name) {
  const start = lines.findIndex(l => l.trim() === `- name: ${name}`);
  assert.ok(start >= 0, `${name} step not found`);
  const run = lines.findIndex((l, i) => i > start && /^\s+run: \|\s*$/.test(l));
  const body = [];
  let indent = null;
  for (const l of lines.slice(run + 1)) {
    if (l.trim() === '') { body.push(''); continue; }
    const n = l.match(/^ */)[0].length;
    indent ??= n;
    if (n < indent) break;
    body.push(l.slice(indent));
  }
  return body.join('\n');
}

test('the check job annotates the tested base from the merge commit, also in a shallow checkout', () => {
  const checkJob = lines.findIndex(l => l === '  check:');
  const step = lines.findIndex(l => l.trim() === '- name: Record the tested base');
  const pnpmCheck = lines.findIndex(l => l.trim() === 'pnpm check');
  assert.ok(checkJob > 0 && step > checkJob && step < pnpmCheck, 'runs in the check job before pnpm check');
  const dir = mkdtempSync(join(tmpdir(), 'pr-check-base-'));
  git(dir, 'init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'a.txt'), 'a\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'pr');
  writeFileSync(join(dir, 'b.txt'), 'b\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'pr');
  const head = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'checkout', '-q', 'main');
  writeFileSync(join(dir, 'c.txt'), 'c\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'integration moved');
  const base = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'merge', '-q', '--no-ff', '-m', `Merge ${head} into ${base}`, 'pr');
  const shallow = mkdtempSync(join(tmpdir(), 'pr-check-shallow-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${dir}`, shallow], { env: gitEnv });
  const run = (cwd, headSha) => execFileSync('bash', ['-c', stepScript('Record the tested base')], { cwd, env: { ...gitEnv, HEAD_SHA: headSha }, encoding: 'utf8' });
  assert.match(run(shallow, head), new RegExp(`^::notice title=pr-check-tested-base::base=${base} head=${head}$`, 'm'));
  assert.doesNotMatch(run(shallow, 'f'.repeat(40)), /::notice/, 'another head: nothing recorded');
  git(dir, 'checkout', '-q', 'pr');
  assert.doesNotMatch(run(dir, head), /::notice/, 'not a merge commit: nothing recorded');
});

// L59 (21.11.2026): #747 changed only docs/operations/luat-dang-hieu-luc.md, the scope step said
// "docs", no test ran, and the merged sheet broke four rules-hook tests on collab/integration.
test('L59: a doc that a script reads runs the loop tests; other docs stay docs-only', () => {
  const sheet = 'docs/operations/luat-dang-hieu-luc.md';
  const withReader = dir => {
    mkdirSync(join(dir, 'docs/operations'), { recursive: true });
    writeFileSync(join(dir, 'scripts/collab-rules.mjs'), `export const sheetRel = '${sheet}';\n`);
  };
  // The reader is already in the base: the PR changes the sheet alone, as #747 did.
  assert.equal(classify(dir => writeFileSync(join(dir, sheet), '# luật mới\n'), dir => { withReader(dir); writeFileSync(join(dir, sheet), '# luật\n'); }), 'loop', 'the rules sheet is loop input');
  const prompt = dir => { mkdirSync(join(dir, 'docs/operations'), { recursive: true }); writeFileSync(join(dir, 'scripts/codex-review.mjs'), "export const p = join('docs', 'operations', 'codex-review-prompt.md');\n"); writeFileSync(join(dir, 'docs/operations/codex-review-prompt.md'), '# p\n'); };
  assert.equal(classify(dir => writeFileSync(join(dir, 'docs/operations/codex-review-prompt.md'), '# p2\n'), prompt), 'loop', 'a path built from parts still counts');
  assert.equal(classify(dir => writeFileSync(join(dir, 'docs/a.md'), '# c\n')), 'docs', 'prose nobody reads stays docs-only');
  assert.equal(classify(dir => { writeFileSync(join(dir, 'docs/a.md'), '# d\n'); writeFileSync(join(dir, 'apps.txt'), 'x\n'); }), 'full', 'a doc never lowers a full level');
});

// #1156 (P2 from the review of #1151): tests/content ran only by hand, so a draft lesson could be
// flipped to approved and still pass the author check. CI runs `pnpm check`; keep the suite in it.
// Files are listed by name on purpose: on Node 24 an unmatched glob exits 0 with zero tests, while a
// missing literal path exits 1.
test('#1156: pnpm check runs every tests/content test file by name', () => {
  const scripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts;
  assert.ok(scripts.check.split(' && ').includes('pnpm content:drafts'), 'check chains content:drafts');
  assert.ok(lines.some(l => l.trim() === 'pnpm check'), 'the workflow still runs pnpm check');
  const listed = (scripts['content:drafts'] || '').split(/\s+/);
  assert.deepEqual(listed.slice(0, 2), ['node', '--test'], 'content:drafts is a node --test run');
  assert.ok(!listed.some(a => /[*?{}]/.test(a)), 'no glob: an unmatched glob would pass with zero tests');
  const onDisk = readdirSync(join(root, 'tests/content')).filter(f => f.endsWith('.test.mjs')).map(f => `tests/content/${f}`);
  assert.ok(onDisk.length > 0, 'tests/content has test files');
  for (const f of onDisk) assert.ok(listed.includes(f), `content:drafts lists ${f}`);
  for (const f of listed.slice(2)) assert.ok(existsSync(join(root, f)), `${f} exists`);
});
