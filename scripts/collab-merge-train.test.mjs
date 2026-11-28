import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as trust from './collab-trust.mjs';
import { renderCheck } from './collab-check.mjs';
import { auditMerges, mergeGate } from './collab-merge.mjs';
import { runTrain, trainCars } from './collab-merge-train.mjs';
import { freshUrl } from './collab-test-post.mjs';

// Synthetic repo and PRs only: no real data, no network.
const OLD = 'b'.repeat(40);
let clock = 0;
const posted = body => ({ authorAssociation: 'OWNER', createdAt: `2026-11-28T02:${String(clock++).padStart(2, '0')}:00Z`, body, url: freshUrl() });
const signed = (kind, n, head, base, result, body) => {
  const receipt = trust.signReceipt({ kind, pr: n, head, base, result, p2: kind === 'verdict' ? 0 : undefined });
  const c = posted(body(receipt));
  trust.bindReceipt({ kind, pr: n, id: receipt, url: c.url });
  return c;
};
const approve = (n, head, base) => signed('verdict', n, head, base, 'APPROVE', receipt => [`Review verdict: APPROVE @ ${head}`, 'Reviewer: Codex (auto, scripts/codex-review.mjs)', '', trust.verdictSeal({ head, p2: 0, base, receipt })].join('\n'));
const check = (n, head, base, status = 'PASS') => signed('check', n, head, base, status, receipt => renderCheck({ head, status, base, receipt, exitCode: status === 'PASS' ? 0 : 1, seconds: 1, date: 'x' }));
const makePr = (n, head, tip, files, comments) => ({ number: n, title: `chore(collab): synthetic ${n}`, author: { login: 'honghanh153-creator' }, isCrossRepository: false, state: 'OPEN', isDraft: false,
  baseRefName: 'collab/integration', headRefName: `agent/claude/t${n}`, headRefOid: head, baseTipOid: tip, mergeable: 'MERGEABLE', labels: [], createdAt: `2026-11-28T00:0${n % 10}:00Z`,
  files: files.map(path => ({ path, additions: 1, deletions: 0 })), comments });

// origin (bare) with collab/integration at `tip` and refs/pull/N/head per PR; each PR adds its files.
function world(prFiles) {
  const root = mkdtempSync(join(tmpdir(), 'train-'));
  const work = join(root, 'work');
  const origin = join(root, 'origin.git');
  const g = (cwd, ...args) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, encoding: 'utf8' }).trim();
  execFileSync('/usr/bin/git', ['init', '-q', '--bare', '-b', 'collab/integration', origin]);
  execFileSync('/usr/bin/git', ['init', '-q', '-b', 'collab/integration', work]);
  writeFileSync(join(work, 'README'), 'x\n');
  g(work, 'add', '-A'); g(work, 'commit', '-qm', 'base');
  const tip = g(work, 'rev-parse', 'HEAD');
  const heads = {};
  for (const [n, files] of Object.entries(prFiles)) {
    g(work, 'checkout', '-q', '-b', `pr${n}`, tip);
    for (const f of files) writeFileSync(join(work, f), `${n}\n`);
    g(work, 'add', '-A'); g(work, 'commit', '-qm', `pr ${n}`);
    heads[n] = g(work, 'rev-parse', 'HEAD');
    g(work, 'push', '-q', origin, `HEAD:refs/pull/${n}/head`);
  }
  g(work, 'push', '-q', origin, `${tip}:refs/heads/collab/integration`);
  const prs = Object.entries(prFiles).map(([n, files]) => makePr(Number(n), heads[n], tip, files, [check(Number(n), heads[n], OLD), approve(Number(n), heads[n], tip)]));
  const originTip = () => g(origin, 'rev-parse', 'refs/heads/collab/integration');
  const ls = sha => g(origin, 'ls-tree', '--name-only', sha).split('\n');
  return { root, origin, tip, heads, prs, originTip, ls };
}
const fakeGh = prs => ({
  posts: [],
  openPrs: () => prs.map(p => structuredClone(p)),
  pr: n => structuredClone(prs.find(p => p.number === n)),
  compareFiles: () => [],
  raw: () => '',
  json: () => [],
  comment(kind, n, text) { trust.assertAgentBody(text); const c = posted(text); prs.find(p => p.number === n).comments.push(c); this.posts.push({ n, text }); return c.url; },
});
// The fake clone: a plain clone of origin at the tip. `pnpm check` fails when a file `bad` is in the tree.
const deps = (w, gh, extra = {}) => {
  const checks = [];
  return { checks, opts: { gh, env: { LA_LANH_MERGE_TRAIN: '1' }, disputes: {}, busy: () => null, waitGuard: () => null, budget: () => 3600000,
    prepare: (n, tip) => { const dir = join(w.root, `clone-${clock++}`); execFileSync('/usr/bin/git', ['clone', '-q', w.origin, dir]); execFileSync('/usr/bin/git', ['checkout', '-q', '--detach', tip], { cwd: dir }); return dir; },
    group: (cmd, args, { cwd }) => { if (args[0] !== 'check') return { status: 0 }; checks.push(cwd); return { status: existsSync(join(cwd, 'bad')) ? 1 : 0 }; },
    run: (cmd, args, o) => execFileSync(cmd, ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], o), ...extra } };
};

test('the train is off by default and in CI mode, and needs two cars', () => {
  const w = world({ 11: ['a'] });
  const gh = fakeGh(w.prs);
  assert.equal(runTrain({ gh, env: {} }).status, 'off');
  assert.equal(runTrain({ gh, env: { LA_LANH_MERGE_TRAIN: '1', LA_LANH_CHECK_SOURCE: 'ci' } }).status, 'off');
  assert.equal(runTrain(deps(w, gh).opts).status, 'idle');
  assert.equal(gh.posts.length, 0);
});

test('train mode accepts an own signed PASS on an older base; a later FAIL or none keeps the PR out', () => {
  const w = world({ 12: ['a'] });
  const [pr] = w.prs;
  assert.ok(!mergeGate(pr, { disputes: {} }).ok, 'one-by-one merge still needs a PASS on the live tip');
  assert.ok(mergeGate(pr, { disputes: {}, train: true }).ok);
  assert.ok(!mergeGate({ ...pr, comments: [...pr.comments, check(12, pr.headRefOid, OLD, 'FAIL')] }, { disputes: {}, train: true }).ok);
  assert.ok(!mergeGate({ ...pr, comments: pr.comments.slice(1) }, { disputes: {}, train: true }).ok);
});

test('cars share no file and at most one touches shared parts', () => {
  const w = world({ 21: ['a'], 22: ['a', 'b'], 23: ['pnpm-lock.yaml'], 24: ['package.json'], 25: ['c'] });
  assert.deepEqual(trainCars(w.prs, { disputes: {} }).map(p => p.number), [21, 23, 25]);
});

test('green: one check for the stack, integration fast-forwards to the tested commit, each PR gets a signed train PASS the audit accepts', () => {
  const w = world({ 31: ['a'], 32: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts, checks } = deps(w, gh);
  const result = runTrain(opts);
  assert.equal(result.status, 'merged', JSON.stringify(result));
  assert.deepEqual(result.merged, [31, 32]);
  assert.equal(checks.length, 1, 'the full check runs once');
  assert.equal(w.originTip(), result.sha, 'integration is the exact tested commit');
  assert.ok(['a', 'b', 'README'].every(f => w.ls(result.sha).includes(f)));
  for (const pr of w.prs) {
    const c = trust.trustedComments(pr.comments).at(-1);
    assert.deepEqual([c.train?.status, c.train?.sha, c.train?.base], ['PASS', pr.headRefOid, w.tip]);
    assert.ok(trust.sealValid(c, pr.number), 'the train receipt is signed and bound');
    assert.ok(!trust.sealValid(c, pr.number === 31 ? 32 : 31), 'and only for its own PR');
  }
  const merged = w.prs.map(p => ({ ...p, mergedAt: '2026-11-28T03:00:00Z' }));
  assert.deepEqual(auditMerges({ gh: { json: () => merged }, nowMs: Date.parse('2026-11-28T04:00:00Z'), since: 0 }), [], 'the receipt audit accepts a train merge');
});

test('red: bisect blames the first car that turns the stack red, ships the green prefix, the rest wait', () => {
  const w = world({ 41: ['a'], 42: ['bad'], 43: ['c'] });
  const gh = fakeGh(w.prs);
  const { opts, checks } = deps(w, gh);
  const result = runTrain(opts);
  assert.equal(result.culprit, 42);
  assert.equal(result.status, 'merged');
  assert.deepEqual(result.merged, [41]);
  assert.equal(checks.length, 3, 'full stack, then prefixes [41] and [41, 42]');
  assert.deepEqual(w.ls(w.originTip()).sort(), ['README', 'a']);
  const blamed = trust.trustedComments(w.prs[1].comments).at(-1);
  assert.equal(blamed.check?.status, 'FAIL');
  assert.ok(trust.sealValid(blamed, 42));
  assert.match(blamed.body, /Tàu merge: `pnpm check` đỏ .* sau #41/);
  assert.ok(!mergeGate(gh.pr(42), { disputes: {}, train: true }).ok, 'the culprit goes back to its writer');
  assert.ok(mergeGate(gh.pr(43), { disputes: {}, train: true }).ok, 'the car behind it rides the next train');
});

test('nothing ships when a car moved during the check, and nothing is force-pushed over a moved tip', () => {
  const w = world({ 51: ['a'], 52: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh, {});
  const group = opts.group;
  opts.group = (cmd, args, o) => { const r = group(cmd, args, o); if (args[0] === 'check') w.prs[1].headRefOid = 'c'.repeat(40); return r; };
  const result = runTrain(opts);
  assert.equal(result.status, 'stale');
  assert.equal(w.originTip(), w.tip);
  assert.equal(gh.posts.length, 0);
});
