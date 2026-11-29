import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import * as trust from './collab-trust.mjs';
import { carryProblem, dependencyClosure, isCarried, tryCarry } from './collab-carry.mjs';
import { renderCheck } from './collab-check.mjs';
import * as review from './codex-review.mjs';
import { freshUrl } from './collab-test-post.mjs';

// Synthetic repo and PR only: no real data, no network.
let clock = 0;
const posted = body => ({ authorAssociation: 'OWNER', createdAt: `2026-11-28T01:${String(clock++).padStart(2, '0')}:00Z`, body, url: freshUrl() });
const approval = (n, head, base, { p2 = 0, fix = null } = {}) => {
  const receipt = trust.signReceipt({ kind: 'verdict', pr: n, head, base, result: 'APPROVE', p2 });
  const c = posted([`Review verdict: APPROVE @ ${head}`, 'Reviewer: Codex (auto, scripts/codex-review.mjs)', '', ...(fix ? [`Fix-forward: #${fix}`, ''] : []), trust.verdictSeal({ head, p2, base, receipt })].join('\n'));
  trust.bindReceipt({ kind: 'verdict', pr: n, id: receipt, url: c.url });
  return c;
};
const passCheck = (n, head, base) => {
  const receipt = trust.signReceipt({ kind: 'check', pr: n, head, base, result: 'PASS' });
  const c = posted(renderCheck({ head, status: 'PASS', base, receipt, exitCode: 0, seconds: 1, date: 'x' }));
  trust.bindReceipt({ kind: 'check', pr: n, id: receipt, url: c.url });
  return c;
};
const body = ['- Mức: S — script vòng tự động',
  ...['G1 Tài liệu: #977', 'G2 UI/UX: không áp dụng', 'G3 Câu chữ: không có câu mới', 'G4 BE: không áp dụng', 'G5 FE: không áp dụng',
    'G6 QC: node --test', 'G7 Bảo mật: không đụng phiên, quyền, dữ liệu cá nhân hay log', 'G8 Data privacy: không thu dữ liệu', 'G9 Release: không áp dụng cho PR vào integration', 'G10 Chi phí / license: không'].map(l => `- ${l}`),
  'Người dùng thấy gì: không trực tiếp (vận hành)'].join('\n');
const makePr = (n, { head, tip }, comments) => ({ number: n, title: 'chore(collab): synthetic', author: { login: 'honghanh153-creator' }, isCrossRepository: false, state: 'OPEN', isDraft: false, baseRefName: 'collab/integration', headRefName: 'agent/claude/x', headRefOid: head, baseTipOid: tip, mergeable: 'MERGEABLE', labels: [], createdAt: '2026-11-28T00:00:00Z', comments, body });
const fakeGh = state => ({
  posts: [],
  pr: () => structuredClone(state.pr),
  json: () => [],
  raw: () => '',
  comment(kind, number, text) { trust.assertAgentBody(text); const c = posted(text); state.pr.comments.push(c); this.posts.push(text); return c.url; },
});

// A real git repo: base B0, the PR commit `from` (approved on B0), integration moves to `tip`, the
// branch merges it (the author-check sync) and becomes `head`.
const start = {
  'app/a.mjs': "import { b } from './b.mjs';\nexport const a = b + 1;\n",
  'app/b.mjs': 'export const b = 1;\n',
  'app/c.mjs': 'export const c = 1;\n',
  'pnpm-lock.yaml': 'lock: 1\n',
  'api/pkg/__init__.py': '',
  'api/pkg/util.py': 'X = 1\n',
  'api/pkg/svc.py': 'from .util import X\nY = X\n',
  'docs/note.md': 'v1\n',
};
function scenario(dir = mkdtempSync(join(tmpdir(), 'carry-')), { pr = { 'docs/note.md': 'v2\n' }, onBase = {}, after = null, seed = {} } = {}) {
  mkdirSync(dir, { recursive: true });
  const g = (...args) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8' }).trim();
  const put = files => { for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); if (typeof t === 'object') symlinkSync(t.link, join(dir, p)); else writeFileSync(join(dir, p), t); } g('add', '-A'); g('commit', '-qm', 'x'); return g('rev-parse', 'HEAD'); };
  g('init', '-q', '-b', 'main');
  const base = put({ ...start, ...seed });
  g('checkout', '-qb', 'pr');
  const from = put(pr);
  g('checkout', '-q', 'main');
  const tip = put({ 'app/c.mjs': 'export const c = 2;\n', ...onBase });
  g('checkout', '-q', 'pr');
  g('merge', '-q', '--no-edit', 'main');
  if (after) put(after);
  return { dir, base, from, tip, head: g('rev-parse', 'HEAD'), g };
}
const attempt = (s, n, opts = {}) => {
  const state = { pr: makePr(n, s, [approval(n, s.from, opts.approvedBase ?? s.base, opts)]) };
  const gh = fakeGh(state);
  const prior = trust.reviewState(state.pr).last;
  return { state, gh, result: tryCarry(state.pr, { prior, dir: s.dir, run: execFileSync, gh }) };
};

test('an unchanged patch after a sync keeps the approval with a new signed receipt', () => {
  const s = scenario();
  const { state, gh, result } = attempt(s, 41);
  assert.equal(result.status, 'carried', result.reason);
  assert.equal(result.from, s.from);
  assert.equal(gh.posts.length, 1);
  assert.equal(trust.parseVerdict(gh.posts[0]).sha, s.head);
  assert.ok(isCarried(gh.posts[0]));
  const after = trust.reviewState(state.pr);
  assert.equal(after.last.verdict.sha, s.head);
  assert.equal(after.last.seal.base, s.tip);
  assert.ok(trust.sealValid(after.last, 41));
  assert.equal(after.stale, null);
  assert.ok(after.last.auto);
});

test('a code file in the PR refuses the carry, whatever integration changed; a Python file too', () => {
  const js = attempt(scenario(undefined, { pr: { 'app/a.mjs': "import { b } from './b.mjs';\nexport const a = b + 2;\n" }, onBase: { 'app/b.mjs': 'export const b = 5;\n' } }), 42).result;
  assert.equal(js.status, 'no-carry');
  assert.match(js.reason, /app\/a\.mjs là code/);
  const py = attempt(scenario(undefined, { pr: { 'api/pkg/svc.py': 'from .util import X\nY = X + 1\n' }, onBase: { 'api/pkg/util.py': 'X = 2\n' } }), 43).result;
  assert.equal(py.status, 'no-carry');
  assert.match(py.reason, /api\/pkg\/svc\.py là code/);
});

test('a shared part changed on integration refuses the carry', () => {
  for (const [n, file] of [[44, 'pnpm-lock.yaml'], [45, 'packages/contracts/x.json'], [46, 'apps/api/migrations/0099_x.sql']]) {
    const { gh, result } = attempt(scenario(undefined, { onBase: { [file]: 'changed\n' } }), n);
    assert.equal(result.status, 'no-carry', file);
    assert.match(result.reason, new RegExp(file.replace(/\./g, '\\.')));
    assert.equal(gh.posts.length, 0);
  }
});

test('a patch changed after the approval, an unknown base or a missing commit refuses the carry', () => {
  const edited = attempt(scenario(undefined, { after: { 'docs/note.md': 'v3\n' } }), 47).result;
  assert.deepEqual(edited, { status: 'no-carry', reason: 'phần sửa đã đổi so với lần duyệt' });
  const s = scenario();
  const side = (() => { s.g('checkout', '-q', '--orphan', 'side'); writeFileSync(join(s.dir, 'z.txt'), 'z\n'); s.g('add', '-A'); s.g('commit', '-qm', 'z'); const sha = s.g('rev-parse', 'HEAD'); s.g('checkout', '-qf', 'pr'); return sha; })();
  assert.equal(attempt(s, 48, { approvedBase: side }).result.status, 'no-carry');
  assert.match(attempt(s, 49, { approvedBase: 'f'.repeat(40) }).result.reason, /thiếu commit/);
});

test('the carried comment keeps the P2 count and the fix-forward issue', () => {
  const { gh, result } = attempt(scenario(), 50, { p2: 1, fix: 912 });
  assert.equal(result.status, 'carried', result.reason);
  assert.match(gh.posts[0], /^Fix-forward: #912$/m);
  assert.match(gh.posts[0], / p2=1 base=[0-9a-f]{40} receipt=[0-9a-f]{32} -->$/);
});

test('no signed approval, or one already at head and base, posts nothing', () => {
  const s = scenario();
  const gh = fakeGh({ pr: makePr(51, s, []) });
  assert.equal(tryCarry(makePr(51, s, []), { prior: null, dir: s.dir, run: execFileSync, gh }).status, 'no-carry');
  const same = { ...s, from: s.head, base: s.tip };
  assert.match(attempt(same, 52).result.reason, /đã đúng head/);
});

test('carryProblem and dependencyClosure decide from the listed facts only', () => {
  const watch = new Set(['docs/a.md']);
  assert.equal(carryProblem({ samePatch: true, forward: true, changedOnBase: ['docs/x.md'], watch }), null);
  assert.match(carryProblem({ samePatch: true, forward: false, changedOnBase: [], watch }), /không nằm trên/);
  assert.match(carryProblem({ samePatch: true, forward: true, changedOnBase: null, watch }), /không đọc được/);
  assert.match(carryProblem({ samePatch: true, forward: true, changedOnBase: ['scripts/codex-review.mjs'], watch }), /codex-review/);
  assert.match(carryProblem({ samePatch: true, forward: true, changedOnBase: ['docs/a.md'], watch }), /docs\/a\.md/);
  const closure = (list, modes = {}) => dependencyClosure(list, { exists: p => !p.startsWith('gone/'), mode: p => modes[p] ?? '100644' });
  const ok = closure(['docs/a.md', 'docs/T.TXT', 'data/x.csv', 'web/public/i.png', 'web/public/i.webp', 'gone/old.mjs']);
  assert.equal(ok.problem, null, 'files that never run, and a deleted code file, are proven');
  assert.deepEqual([...ok.watch].sort(), ['data/x.csv', 'docs/T.TXT', 'docs/a.md', 'gone/old.mjs', 'web/public/i.png', 'web/public/i.webp']);
  // Positive proof only (Codex on #982 @67a892a): code, config, markup that can run, links and the
  // executable bit are UNKNOWN, whatever the file says.
  for (const f of ['a.mjs', 'a.ts', 'a.tsx', 'a.cjs', 'a.js', 'api/a.py', 'a.sh', 'tsconfig.json', 'x.json', 'a.yaml', 'i.svg', 'p.html', 'Makefile', 'a.md.mjs']) assert.match(closure([f]).problem, /là code hoặc cấu hình/, f);
  assert.match(closure(['docs/a.md'], { 'docs/a.md': '120000' }).problem, /link, submodule/);
  assert.match(closure(['vendor/x'], { 'vendor/x': '160000' }).problem, /submodule/);
  assert.match(closure(['docs/run.md'], { 'docs/run.md': '100755' }).problem, /file chạy được/);
});

test('Codex on #982: a whitespace edit inside a string, a transitive or unresolved import and a dynamic import refuse the carry', () => {
  const ws = attempt(scenario(undefined, { pr: { 'app/a.mjs': "export const a = 'read only';\n" }, after: { 'app/a.mjs': "export const a = 'readonly';\n" } }), 53).result;
  assert.deepEqual(ws, { status: 'no-carry', reason: 'phần sửa đã đổi so với lần duyệt' });
  const chain = attempt(scenario(undefined, { seed: { 'app/b.mjs': "export { d as b } from './d.mjs';\n", 'app/d.mjs': 'export const d = 1;\n' }, pr: { 'app/a.mjs': "import { b } from './b.mjs';\nexport const a = b + 2;\n" }, onBase: { 'app/d.mjs': 'export const d = 9;\n' } }), 54).result;
  assert.equal(chain.status, 'no-carry');
  assert.match(chain.reason, /app\/a\.mjs là code/);
  const gone = attempt(scenario(undefined, { pr: { 'app/a.mjs': "import { g } from './gone.mjs';\nexport const a = g;\n" } }), 55).result;
  assert.match(gone.reason, /app\/a\.mjs là code/);
  const dyn = attempt(scenario(undefined, { pr: { 'app/a.mjs': 'export const a = await import(process.env.X);\n' } }), 56).result;
  assert.match(dyn.reason, /app\/a\.mjs là code/);
});

test('the file modes are read from the head commit, not the working tree; a same-head approval uses the same proof', () => {
  const s = scenario();
  rmSync(join(s.dir, 'docs/note.md'));
  symlinkSync('../app/a.mjs', join(s.dir, 'docs/note.md'));
  assert.equal(attempt(s, 57).result.status, 'carried', 'an unchanged patch still carries');
  // Same head (no sync), integration moved: a code file refuses, a docs file nothing touched carries.
  const hit = scenario(undefined, { pr: { 'app/a.mjs': "import { b } from './b.mjs';\nexport const a = b + 2;\n" } });
  assert.match(attempt({ ...hit, head: hit.from }, 58).result.reason, /app\/a\.mjs là code/);
  const free = scenario();
  const kept = attempt({ ...free, head: free.from }, 59);
  assert.equal(kept.result.status, 'carried', kept.result.reason);
  assert.equal(trust.reviewState(kept.state.pr).last.seal.base, free.tip);
});

test('approvalDrift: any file changed on the base voids an approval of the same head, docs too (Codex on #982 @45fc952)', () => {
  const pr = { files: [{ path: 'app/a.mjs' }] };
  const drift = files => trust.approvalDrift(pr, 'a'.repeat(40), 'b'.repeat(40), () => files);
  assert.equal(drift([]), null);
  assert.match(drift(['docs/runtime-policy.json']), /docs\/runtime-policy\.json/);
  assert.match(drift(['pnpm-lock.yaml']), /pnpm-lock\.yaml/);
  assert.match(drift(['app/b.mjs']), /app\/b\.mjs/, 'Codex on #982: a direct import changed on the base');
  assert.match(drift(['docs/operations/luat-dang-hieu-luc.md']), /luat-dang-hieu-luc/);
});

test('train receipts sign and verify; a wrong result is refused', () => {
  const head = 'a'.repeat(40);
  const base = 'b'.repeat(40);
  const result = trust.trainResult('c'.repeat(40), `60@${head},61@${'d'.repeat(40)}`);
  const id = trust.signReceipt({ kind: 'train', pr: 60, head, base, result });
  const url = freshUrl();
  assert.ok(trust.bindReceipt({ kind: 'train', pr: 60, id, url }));
  assert.ok(trust.verifyReceipt({ kind: 'train', pr: 60, head, base, result }, id, url));
  assert.ok(!trust.verifyReceipt({ kind: 'train', pr: 60, head, base, result: trust.trainResult('e'.repeat(40), `60@${head},61@${'d'.repeat(40)}`) }, id, url), 'the tested commit is signed');
  for (const bad of ['APPROVE', 'PASS', `PASS:${'c'.repeat(40)}:`]) assert.throws(() => trust.signReceipt({ kind: 'train', pr: 60, head, base, result: bad }));
});

test('codex-review carries before Codex starts and spends no Codex run', () => {
  const s = scenario(join(trust.stateDir, 'review'));
  const state = { pr: makePr(61, s, [approval(61, s.from, s.base), passCheck(61, s.head, s.tip)]) };
  const gh = fakeGh(state);
  const run = (cmd, args, opts) => {
    if (cmd === review.codexBin) throw new Error('Codex must not run for a carried approval');
    if (cmd === '/usr/bin/git' && ['fetch', 'clone'].includes(args[0])) return '';
    return execFileSync(cmd, args, opts);
  };
  const result = review.runReview(61, { gh, run, now: { date: '2026-11-28', hour: 12, minute: 0 } });
  assert.equal(result.status, 'carried', result.reason);
  assert.equal(gh.posts.length, 1);
  assert.equal(trust.readJson(trust.dayStatePath('2026-11-28'), { codexRuns: 0 }).codexRuns ?? 0, 0);
  assert.equal(review.runReview(61, { gh, run, now: { date: '2026-11-28', hour: 12, minute: 1 } }).status, 'refused');
});

// Codex on #982 @45fc952 (carry-premise-decision): only a PROVEN closure keeps an approval. A form the
// walker cannot prove (alias, runtime file load, link, Python loader) is UNKNOWN and goes to review.
test('Codex on #982: an import alias, a runtime file load, a symlink or a Python module is UNKNOWN and refuses the carry', () => {
  const alias = attempt(scenario(undefined, {
    seed: { 'app/policy.mjs': 'export const p = 1;\n' },
    pr: { 'app/a.mjs': "import { p } from '#policy';\nexport const a = p + 2;\n" },
    onBase: { 'app/policy.mjs': 'export const p = 9;\n' } }), 62);
  assert.equal(alias.result.status, 'no-carry');
  assert.match(alias.result.reason, /app\/a\.mjs là code/);
  const data = attempt(scenario(undefined, {
    seed: { 'docs/runtime-policy.json': '{"v":1}\n' },
    pr: { 'app/a.mjs': "import { readFileSync } from 'node:fs';\nexport const a = readFileSync(new URL('../docs/runtime-policy.json', import.meta.url), 'utf8');\n" },
    onBase: { 'docs/runtime-policy.json': '{"v":2}\n' } }), 63);
  assert.equal(data.result.status, 'no-carry');
  assert.match(data.result.reason, /app\/a\.mjs là code/);
  const symlinked = scenario(undefined, { seed: { 'docs/real.md': 'r1\n' }, pr: { 'docs/link.md': { link: 'real.md' } }, onBase: { 'docs/real.md': 'r9\n' } });
  const linked = attempt(symlinked, 64).result;
  assert.equal(linked.status, 'no-carry');
  assert.match(linked.reason, /docs\/link\.md là link/);
  assert.match(dependencyClosure(['api/a.py'], { exists: () => true }).problem, /api\/a\.py là code/);
});

// Codex on #982 @67a892a: two valid spellings the import regexes missed (a comment after `from`, a
// computed `process['getBuiltinModule']`) still carried, and the merge gate took the kept approval
// while the runtime input changed. No regex list proves a code file's loads, so a code file is
// UNKNOWN; only files that never run (docs, text, images) keep an approval. Real caller + gate.
test('Codex on #982 @67a892a: a code file is UNKNOWN whatever its spelling; the gate keeps asking for review', async () => {
  const { mergeGate } = await import('./collab-merge.mjs');
  const loaders = [
    "import { readFileSync } from /* formatting comment */ 'node:fs';\nexport const a = readFileSync(new URL('../docs/runtime-policy.json', import.meta.url), 'utf8');\n",
    "const fs = process['getBuiltinModule']('fs');\nexport const a = fs.readFileSync(new URL('../docs/runtime-policy.json', import.meta.url), 'utf8');\n",
    "export const a = 2;\n",
  ];
  loaders.forEach((code, i) => {
    const n = 65 + i;
    const s = scenario(undefined, { seed: { 'docs/runtime-policy.json': '{"mode":"reader-v2"}\n' }, pr: { 'app/a.mjs': code }, onBase: { 'docs/runtime-policy.json': '{"mode":"editor-v2"}\n' } });
    const { state, result } = attempt(s, n);
    assert.equal(result.status, 'no-carry', `loader ${i}`);
    assert.match(result.reason, /app\/a\.mjs/);
    state.pr.comments.push(passCheck(n, s.head, s.tip));
    assert.equal(mergeGate(state.pr, { baseFiles: () => ['app/c.mjs', 'docs/runtime-policy.json'] }).ok, false, `gate ${i}`);
  });
  // Control: a docs-only patch that nothing on the base touched still carries and merges.
  const s = scenario(undefined, { seed: { 'docs/guide.md': 'v1\n' }, pr: { 'docs/guide.md': 'v2\n' } });
  const { state, result } = attempt(s, 68);
  assert.equal(result.status, 'carried', result.reason);
  state.pr.comments.push(passCheck(68, s.head, s.tip));
  assert.deepEqual(mergeGate(state.pr, { baseFiles: () => ['app/c.mjs'] }).reasons, []);
});
