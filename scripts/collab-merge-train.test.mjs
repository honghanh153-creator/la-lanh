import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as trust from './collab-trust.mjs';
import { renderCheck } from './collab-check.mjs';
import { auditMerges, mergeGate } from './collab-merge.mjs';
import { planTitle } from './collab-plan.mjs';
import { onIntegration, runTrain, trainCars } from './collab-merge-train.mjs';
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
  return { checks, opts: { gh, env: { LA_LANH_MERGE_TRAIN: '1' }, disputes: {}, owner: () => ({ held: false, dropped: [] }), busy: () => null, waitGuard: () => null, budget: () => 3600000,
    landed: sha => { try { execFileSync('/usr/bin/git', ['merge-base', '--is-ancestor', sha, 'refs/heads/collab/integration'], { cwd: w.origin, stdio: 'ignore' }); return true; } catch { return false; } },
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
    assert.deepEqual([c.train?.status, c.train?.sha, c.train?.base, c.train?.tested], ['PASS', pr.headRefOid, w.tip, result.sha]);
    assert.equal(c.train.cars, w.prs.map(p => `${p.number}@${p.headRefOid}`).join(','), 'the signed manifest lists every car at its head');
    assert.ok(trust.sealValid(c, pr.number), 'the train receipt is signed and bound');
    assert.ok(!trust.sealValid(c, pr.number === 31 ? 32 : 31), 'and only for its own PR');
  }
  const merged = w.prs.map(p => ({ ...p, mergedAt: '2026-11-28T03:00:00Z' }));
  const audit = status => auditMerges({ gh: { json: () => merged, raw: () => status }, nowMs: Date.parse('2026-11-28T04:00:00Z'), since: 0 });
  assert.deepEqual(audit('ahead\n'), [], 'the receipt audit accepts a train merge');
  assert.deepEqual(audit('diverged').map(f => f.missing), [['train commit'], ['train commit']], 'a tested commit outside integration is listed');
  const c = trust.trustedComments(w.prs[0].comments).at(-1);
  const forged = { ...c, body: c.body.replace(`tested=${result.sha}`, `tested=${w.tip}`) };
  assert.ok(!trust.sealValid(trust.trustedComments([forged])[0], 31), 'the tested commit is under the MAC');
  const dropCar = { ...c, body: c.body.replace(/,32@[0-9a-f]{40}/, '') };
  assert.ok(!trust.sealValid(trust.trustedComments([dropCar])[0], 31), 'the car manifest is under the MAC');
});

test('red: bisect blames the first car that turns the stack red, ships the green prefix, the rest wait', () => {
  const w = world({ 41: ['a'], 42: ['bad'], 43: ['c'] });
  const gh = fakeGh(w.prs);
  const { opts, checks } = deps(w, gh);
  const result = runTrain(opts);
  assert.equal(result.culprit, 42);
  assert.equal(result.status, 'merged');
  assert.deepEqual(result.merged, [41]);
  assert.equal(checks.length, 4, 'full stack, the bare tip, then prefixes [41] and [41, 42]');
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

// Owner plan replies (#983, Codex): synthetic plan issue, 09:00 Vietnam time on 28.11.
const planGh = (prs, replies) => Object.assign(fakeGh(prs), { json: args => (args[1] === 'list' ? [{ number: 9, title: planTitle }]
  : { comments: [{ authorAssociation: 'OWNER', createdAt: '2026-11-28T00:00:00Z', body: `${trust.agentMarker} daily-plan date=2026-11-28 -->` },
    ...replies.map((body, i) => ({ authorAssociation: 'OWNER', createdAt: `2026-11-28T01:0${i}:00Z`, body }))] }) });

test('owner Bỏ #N keeps that PR off the train by default (the CLI path), and unreadable owner words stop it', () => {
  const w = world({ 61: ['a'], 62: ['b'], 63: ['c'] });
  const gh = planGh(w.prs, ['Bỏ #61']);
  const { opts } = deps(w, gh, { nowMs: () => Date.parse('2026-11-28T02:00:00Z') });
  delete opts.owner;
  const result = runTrain(opts);
  assert.equal(result.status, 'merged', JSON.stringify(result));
  assert.deepEqual(result.merged, [62, 63]);
  assert.ok(!gh.posts.some(p => p.n === 61), 'nothing is posted on the dropped PR');
  assert.ok(!w.ls(w.originTip()).includes('a'));
  const held = planGh(w.prs, ['Giữ']);
  assert.equal(runTrain({ ...opts, gh: held }).status, 'held');
  const broken = Object.assign(fakeGh(w.prs), { json: () => { throw new Error('offline'); } });
  assert.equal(runTrain({ ...opts, gh: broken }).status, 'refused');
  assert.equal(held.posts.length + broken.posts.length, 0);
});

test('owner words that change during the check, or after the receipts are posted, stop the push', () => {
  for (const [changeAt, posts] of [[2, 0], [3, 2]]) {
    const w = world({ 71: ['a'], 72: ['b'] });
    const gh = fakeGh(w.prs);
    let calls = 0;
    const { opts } = deps(w, gh, { owner: () => (++calls >= changeAt ? { held: false, dropped: [99] } : { held: false, dropped: [] }) });
    const result = runTrain(opts);
    assert.equal(result.status, 'held', JSON.stringify(result));
    assert.equal(w.originTip(), w.tip, 'integration did not move');
    assert.equal(gh.posts.length, posts);
  }
});

test('a head that moves after the receipts are posted does not ship', () => {
  const w = world({ 81: ['a'], 82: ['b'] });
  const gh = fakeGh(w.prs);
  const comment = gh.comment;
  gh.comment = function (kind, n, text) { const url = comment.call(this, kind, n, text); w.prs[1].headRefOid = 'c'.repeat(40); return url; };
  const result = runTrain(deps(w, gh).opts);
  assert.equal(result.status, 'stale', JSON.stringify(result));
  assert.equal(w.originTip(), w.tip);
});

test('a red tip on its own is inconclusive: nobody is blamed and nothing ships', () => {
  const w = world({ 91: ['a'], 92: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts, checks } = deps(w, gh);
  const group = opts.group;
  opts.group = (cmd, args, o) => (args[0] === 'check' ? (group(cmd, args, o), { status: 1 }) : group(cmd, args, o));
  const result = runTrain(opts);
  assert.equal(result.status, 'inconclusive', JSON.stringify(result));
  assert.equal(checks.length, 2, 'the full stack, then the bare tip');
  assert.equal(gh.posts.length, 0, 'no FAIL receipt');
  assert.equal(w.originTip(), w.tip);
});

// Codex on #983 @3c403d0: a late Giữ, the drop universe, finalization after the push, exact-base CAS.
test('an owner Giữ after 23:35, while the check runs, still stops the push before 23:59', () => {
  const w = world({ 101: ['a'], 102: ['b'] });
  const replies = [];
  const gh = planGh(w.prs, replies);
  let at = Date.parse('2026-11-28T16:30:00Z'); // 23:30 in Vietnam
  const { opts } = deps(w, gh, { nowMs: () => at });
  delete opts.owner;
  const group = opts.group;
  opts.group = (cmd, args, o) => { const r = group(cmd, args, o); if (args[0] === 'check') { at = Date.parse('2026-11-28T16:40:00Z'); replies.push('Giữ'); } return r; };
  const result = runTrain(opts);
  assert.equal(result.status, 'held', JSON.stringify(result));
  assert.equal(w.originTip(), w.tip, 'integration did not move');
});

test('a drop by item number or a saved drop key is compared on the same PR list: no false hold', () => {
  for (const [replies, saved] of [[['Bỏ #100'], []], [[], ['pr:111']]]) {
    const w = world({ 111: ['a'], 112: ['b'], 113: ['c'] });
    w.prs[0].body = '- Việc: #100';
    trust.writeJson(trust.dayStatePath('2026-11-28'), { droppedKeys: saved });
    const gh = planGh(w.prs, replies);
    const { opts } = deps(w, gh, { nowMs: () => Date.parse('2026-11-28T02:00:00Z') });
    delete opts.owner;
    const result = runTrain(opts);
    assert.equal(result.status, 'merged', JSON.stringify(result));
    assert.deepEqual(result.merged, [112, 113]);
  }
  trust.writeJson(trust.dayStatePath('2026-11-28'), {});
});

test('after a successful push, an unreadable PR is pending, not moved, and a later run finishes it', () => {
  const w = world({ 121: ['a'], 122: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  let pushed = false;
  const run = opts.run;
  opts.run = (cmd, args, o) => { const r = run(cmd, args, o); if (args.includes('push')) pushed = true; return r; };
  const pr = gh.pr;
  gh.pr = n => { if (pushed && n === 122) throw new Error('offline'); return pr(n); };
  const result = runTrain(opts);
  assert.equal(result.status, 'finalization-pending', JSON.stringify(result));
  assert.equal(w.originTip(), result.sha, 'the push itself went through');
  assert.deepEqual([result.base, result.merged, result.pending, result.movedAfterPush], [w.tip, [121], [122], undefined]);
  assert.match(result.manifest, /^121@[0-9a-f]{40},122@[0-9a-f]{40}$/);
  gh.pr = pr;
  const again = runTrain(opts);
  assert.equal(again.status, 'finalized', JSON.stringify(again));
  assert.deepEqual(again.merged, [122]);
  assert.ok(existsSync(join(trust.stateDir, 'logs', `merge-pr122-${w.heads[122].slice(0, 12)}.json`)));
  assert.equal(runTrain({ ...opts, dryRun: true }).status, 'would-run', 'nothing is left pending');
});

test('a finalization error after the push is pending with the publication, not lost', () => {
  const w = world({ 131: ['a'], 132: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  let pushed = false;
  const run = opts.run;
  opts.run = (cmd, args, o) => { const r = run(cmd, args, o); if (args.includes('push')) pushed = true; return r; };
  const openPrs = gh.openPrs;
  gh.openPrs = () => { if (pushed) throw new Error('rate limited'); return openPrs(); };
  const result = runTrain(opts);
  assert.equal(result.status, 'finalization-pending', JSON.stringify(result));
  assert.deepEqual([result.sha, result.base, result.pending], [w.originTip(), w.tip, [131, 132]]);
  gh.openPrs = openPrs;
  assert.deepEqual(runTrain(opts).merged, [131, 132]);
});

test('the push asserts integration is still exactly the tested base (compare-and-swap)', () => {
  const w = world({ 141: ['a'], 142: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  const run = opts.run;
  // Integration moves to a commit the stack contains: a plain fast-forward push would still land.
  opts.run = (cmd, args, o) => { if (args.includes('push')) execFileSync('/usr/bin/git', ['update-ref', 'refs/heads/collab/integration', w.heads[141]], { cwd: w.origin }); return run(cmd, args, o); };
  const result = runTrain(opts);
  assert.equal(result.status, 'stale', JSON.stringify(result));
  assert.equal(w.originTip(), w.heads[141], 'the moved integration was not overwritten');
});

// Codex on #983 @102afdc: a pending record that cannot be read or written is never "no pending work".
const pendingFile = () => join(trust.stateDir, 'state', 'train-pending.json');
const clearPending = () => rmSync(pendingFile(), { recursive: true, force: true });

test('a train record that cannot be written before the push stops the train: nothing is pushed', () => {
  clearPending();
  const w = world({ 151: ['a'], 152: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  const dir = join(trust.stateDir, 'state');
  mkdirSync(dir, { recursive: true });
  const group = opts.group;
  // The state folder turns read-only once the check has run: the record before the push cannot be saved.
  opts.group = (cmd, args, o) => { const r = group(cmd, args, o); if (args[0] === 'check') chmodSync(dir, 0o500); return r; };
  let result;
  try { result = runTrain(opts); } finally { chmodSync(dir, 0o700); clearPending(); }
  assert.equal(result.status, 'refused', JSON.stringify(result));
  assert.match(result.reason, /không ghi được bản ghi tàu trước khi push/);
  assert.equal(w.originTip(), w.tip, 'integration did not move');
});

test('a record write that fails after the push is an explicit error with the publication; the next run finishes it', () => {
  clearPending();
  const w = world({ 161: ['a'], 162: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  const dir = join(trust.stateDir, 'state');
  const run = opts.run;
  opts.run = (cmd, args, o) => { const r = run(cmd, args, o); if (args.includes('push')) chmodSync(dir, 0o500); return r; };
  let result;
  try { result = runTrain(opts); } finally { chmodSync(dir, 0o700); }
  assert.equal(result.status, 'unrecorded-publication', JSON.stringify(result));
  assert.equal(w.originTip(), result.sha, 'the push went through');
  assert.equal(result.base, w.tip);
  assert.match(result.manifest, /^161@[0-9a-f]{40},162@[0-9a-f]{40}$/);
  assert.deepEqual(result.cars.map(c => c.number), [161, 162]);
  const again = runTrain(opts);
  assert.equal(again.status, 'finalized', JSON.stringify(again));
  assert.deepEqual(again.merged, [161, 162]);
  assert.equal(runTrain({ ...opts, dryRun: true }).status, 'would-run', 'nothing is left pending');
});

test('an unreadable or malformed train record blocks new trains', () => {
  for (const text of ['dir', '{', '{"sha":"x"}', '{"sha":"' + 'c'.repeat(40) + '","cars":"161"}']) {
    clearPending();
    const w = world({ 171: ['a'], 172: ['b'] });
    const gh = fakeGh(w.prs);
    mkdirSync(join(trust.stateDir, 'state'), { recursive: true });
    if (text === 'dir') mkdirSync(pendingFile()); else writeFileSync(pendingFile(), text);
    const result = runTrain(deps(w, gh).opts);
    assert.equal(result.status, 'refused', `${text}: ${JSON.stringify(result)}`);
    assert.match(result.reason, /bản ghi tàu dở/);
    assert.equal(w.originTip(), w.tip, 'integration did not move');
    assert.equal(gh.posts.length, 0);
  }
  clearPending();
});

test('a record left before the push is checked on the remote: not landed is cleared, landed is finished', () => {
  clearPending();
  const w = world({ 181: ['a'], 182: ['b'] });
  const gh = fakeGh(w.prs);
  const { opts } = deps(w, gh);
  const cars = [{ number: 181, head: w.heads[181] }, { number: 182, head: w.heads[182] }];
  trust.writeJson(pendingFile(), { sha: 'c'.repeat(40), base: w.tip, manifest: 'x', cars, phase: 'intent' });
  const result = runTrain(opts);
  assert.equal(result.status, 'merged', JSON.stringify(result));
  assert.deepEqual(result.merged, [181, 182]);
  // A crash right after a landed push: the record still says intent, the remote has the sha.
  const w2 = world({ 191: ['a'], 192: ['b'] });
  const gh2 = fakeGh(w2.prs);
  const d2 = deps(w2, gh2).opts;
  const g = (...args) => execFileSync('/usr/bin/git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: w2.origin, encoding: 'utf8' }).trim();
  g('update-ref', 'refs/heads/collab/integration', w2.heads[191]);
  trust.writeJson(pendingFile(), { sha: w2.heads[191], base: w2.tip, manifest: `191@${w2.heads[191]}`, cars: [{ number: 191, head: w2.heads[191] }], phase: 'intent' });
  const done = runTrain(d2);
  assert.equal(done.status, 'finalized', JSON.stringify(done));
  assert.deepEqual(done.merged, [191]);
  clearPending();
});

test('the remote check: the ref first, the compare only when integration moved on, an error is never a guess', () => {
  const [sha, base, other] = ['1', '2', '3'].map(c => c.repeat(40));
  const fake = (tip, status) => (cmd, args) => (cmd === 'gh' ? `${status}\n` : `${tip}\trefs/heads/collab/integration\n`);
  assert.equal(onIntegration(sha, base, fake(sha)), true);
  assert.equal(onIntegration(sha, base, fake(base)), false);
  assert.equal(onIntegration(sha, base, fake(other, 'ahead')), true);
  assert.equal(onIntegration(sha, base, fake(other, 'diverged')), false);
  assert.throws(() => onIntegration(sha, base, fake(other, 'Not Found')), /compare/);
  assert.throws(() => onIntegration(sha, base, () => { throw new Error('offline'); }), /offline/);
});
