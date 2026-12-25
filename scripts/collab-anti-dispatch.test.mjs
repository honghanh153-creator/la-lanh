// Anti review C (#1074): Anti's fix items go through Anti's own job path, bounded and DEFAULT OFF.
// The transport is a fake and the repo is synthetic: nothing here talks to Antigravity, GitHub or a
// real checkout, and nothing turns the switch on outside a temp home.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { antiDispatchStep, antiFixBrief, dispatchSession, gates, latestFindings, maxScopeFiles, missingGates, readSwitch, switchPath } from './collab-anti-dispatch.mjs';
import { readJob } from './collab-anti-job.mjs';
import { trustedGit } from './collab-anti-patch.mjs';
import { claimPr, readClaim, releasePr } from './collab-pr-claim.mjs';
import * as trust from './collab-trust.mjs';

const H = 'a'.repeat(40);
const NEW = 'b'.repeat(40);
const TIP = 'c'.repeat(40);
let commentId = 7000;
// A real sealed verdict: signed receipt and binding under the test home's key (collab-trust).
const sealedVerdict = ({ pr, head = H, base = TIP, verdict = 'REQUEST_CHANGES', text = 'P1 a.md dòng 1 quá dài' }) => {
  const receipt = trust.signReceipt({ kind: 'verdict', pr, head, base, result: verdict, p2: 0 });
  const url = `https://github.com/synthetic/repo/pull/${pr}#issuecomment-${++commentId}`;
  assert.ok(trust.bindReceipt({ kind: 'verdict', pr, id: receipt, url }));
  return { authorAssociation: 'OWNER', url, createdAt: new Date(Date.UTC(2026, 11, 6, 3, 0, commentId % 60)).toISOString(),
    body: [`Review verdict: ${verdict} @ ${head}`, 'Reviewer: Codex (auto, scripts/codex-review.mjs)', '', text, '', trust.verdictSeal({ head, p2: 0, base, receipt })].join('\n') };
};
const livePr = (number, extra = {}) => ({ number, headRefName: `agent/anti/${number}-fix`, headRefOid: H, baseTipOid: TIP, body: 'Agent thực hiện: Anti', comments: [sealedVerdict({ pr: number })], ...extra });
const item = (extra = {}) => ({ number: 1071, head: H, reason: 'REQUEST_CHANGES mới nhất', files: ['docs/product/a.md'], turn: 'claude-fix', writer: 'anti', ...extra });
const spy = (extra = {}) => {
  const calls = { job: 0, open: [], step: 0, fetch: [], root: 0 };
  return { calls, headOf: () => H, job: () => { calls.job++; return null; }, open: o => { calls.open.push(o); return { status: 'started', job: `${o.issue}-${o.slug}` }; },
    step: () => { calls.step++; return { status: 'waiting' }; }, fetchHead: (root, n) => { calls.fetch.push(n); return H; }, repoRoot: () => { calls.root++; return '/synthetic/repo'; }, ...extra };
};
const transport = { start: () => '0123abcd-0123-4567-89ab-0123456789ab', read: () => ({ done: false, text: '' }) };
const free = n => releasePr(n, { session: dispatchSession });

test('ANTI-C: default OFF; each missing gate is named; nothing is claimed, fetched, opened or read', () => {
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-'));
  assert.equal(readSwitch(home), false, 'no switch file: off');
  const s = spy();
  const off = antiDispatchStep({ part: [item()], prs: [livePr(1071)], home, ...s });
  assert.equal(off.status, 'blocked');
  assert.deepEqual(off.missing, [gates.switch, gates.adapter, gates.publish]);
  const noAdapter = antiDispatchStep({ part: [item()], prs: [livePr(1071)], home, switchOn: true, ...s });
  assert.deepEqual(noAdapter.missing, [gates.adapter, gates.publish], 'switch on, no adapter: still blocked, adapter named');
  const noSwitch = antiDispatchStep({ part: [item()], prs: [livePr(1071)], home, transport, ...s });
  assert.deepEqual(noSwitch.missing, [gates.switch, gates.publish]);
  assert.deepEqual([s.calls.job, s.calls.open.length, s.calls.step, s.calls.fetch.length, s.calls.root], [0, 0, 0, 0, 0]);
  assert.equal(readClaim(1071), null, 'no claim taken while blocked');
  assert.deepEqual(missingGates({ switchOn: true, transport, publication: true }), { run: [], publish: [] });
});

test('ANTI-C r1 item 1: OFF has no loader; the tick and the dispatcher never import the old Antigravity bridge', () => {
  for (const f of ['collab-tick.mjs', 'collab-anti-dispatch.mjs']) {
    const src = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /antigravityTransport|collab-antigravity|import\(/, `${f} loads no bridge`);
  }
  assert.match(readFileSync(new URL('./collab-tick.mjs', import.meta.url), 'utf8'), /antiDispatchStep\(\{ part, prs, switchOn: readSwitch\(\), transport: null/);
});

test('ANTI-C: only { "on": true } turns the switch on; anything else is off', () => {
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-'));
  mkdirSync(join(home, 'state'), { recursive: true });
  for (const [text, on] of [['{"on":"true"}', false], ['{"on":1}', false], ['not json', false], ['[true]', false], ['{"on":true}', true]]) {
    writeFileSync(switchPath(home), text);
    assert.equal(readSwitch(home), on, text);
  }
});

test('ANTI-C r1 item 3: findings only from a sealed verdict on the exact live head and base; association or text alone never counts', () => {
  const sealed = sealedVerdict({ pr: 1101, text: 'P1 đúng head' });
  assert.match(latestFindings(livePr(1101, { comments: [sealed] })), /đúng head/);
  const unsealed = { authorAssociation: 'OWNER', url: 'https://github.com/synthetic/repo/pull/1101#issuecomment-1', body: `Review verdict: REQUEST_CHANGES @ ${H}\nP1 không có biên nhận` };
  assert.equal(latestFindings(livePr(1101, { comments: [unsealed] })), '', 'OWNER without a receipt');
  assert.equal(latestFindings(livePr(1101, { headRefOid: NEW, comments: [sealedVerdict({ pr: 1101 })] })), '', 'sealed, but for an old head');
  assert.equal(latestFindings(livePr(1101, { comments: [sealedVerdict({ pr: 1101, base: NEW })] })), '', 'sealed on another base');
  assert.equal(latestFindings(livePr(1101, { comments: [sealedVerdict({ pr: 999 })] })), '', 'receipt of another PR');
  assert.equal(latestFindings(livePr(1101, { comments: [{ ...sealed, authorAssociation: 'NONE' }] })), '', 'not the owner account');
  assert.equal(latestFindings(livePr(1101, { comments: [sealedVerdict({ pr: 1101 }), sealedVerdict({ pr: 1101, verdict: 'APPROVE' })] })), '', 'a later APPROVE on the head wins');
  const copied = { ...sealed, url: 'https://github.com/synthetic/repo/pull/1101#issuecomment-99999' };
  assert.equal(latestFindings(livePr(1101, { comments: [copied] })), '', 'a copied comment is not the bound one');
  // No trusted findings: blocked with that reason, nothing claimed or opened.
  const s = spy();
  const r = antiDispatchStep({ part: [item({ number: 1102 })], prs: [livePr(1102, { comments: [unsealed] })], switchOn: true, transport, ...s });
  assert.equal(r.status, 'blocked');
  assert.match(r.missing[0], /biên nhận hợp lệ trên đúng head và base/);
  assert.deepEqual([s.calls.open.length, s.calls.fetch.length], [0, 0]);
  assert.equal(readClaim(1102), null);
});

test('ANTI-C r1 item 2: a PR another session holds, a stale queue head, a head that moves while fetching, or an unknown writer: no job; the claim is released', () => {
  // Held by another session: refused before any fetch, the other claim untouched.
  assert.ok(claimPr(1201, { session: 'other-native-writer' }).ok);
  let s = spy();
  const held = antiDispatchStep({ part: [item({ number: 1201 })], prs: [livePr(1201)], switchOn: true, transport, ...s });
  assert.deepEqual([held.status, held.holder], ['held-by-other', 'other-native-writer']);
  assert.equal(readClaim(1201).session, 'other-native-writer');
  // Queue head A, live PR head B.
  s = spy();
  const stale = antiDispatchStep({ part: [item({ number: 1202 })], prs: [livePr(1202, { headRefOid: NEW })], switchOn: true, transport, ...s });
  assert.equal(stale.status, 'refused');
  // Live head read again after the claim moved, or cannot be read.
  for (const headOf of [() => NEW, () => null, () => { throw new Error('gh'); }]) {
    s = spy({ headOf });
    assert.equal(antiDispatchStep({ part: [item({ number: 1203 })], prs: [livePr(1203)], switchOn: true, transport, ...s }).status, 'refused');
    assert.equal(readClaim(1203), null, 'released');
  }
  // The fetched head is not the pinned head.
  s = spy({ fetchHead: () => NEW });
  assert.equal(antiDispatchStep({ part: [item({ number: 1204 })], prs: [livePr(1204)], switchOn: true, transport, ...s }).status, 'refused');
  assert.equal(readClaim(1204), null);
  // Branch and body disagree, or the body names another writer: fail closed.
  for (const pr of [livePr(1205, { headRefName: 'agent/claude/x' }), livePr(1205, { body: 'Agent thực hiện: Claude' }), livePr(1205, { body: '' })]) {
    s = spy();
    assert.equal(antiDispatchStep({ part: [item({ number: 1205 })], prs: [pr], switchOn: true, transport, ...s }).status, 'refused', JSON.stringify(pr.headRefName + pr.body));
  }
  assert.equal(s.calls.open.length + s.calls.fetch.length, 0);
});

test('ANTI-C: with every run gate present one item opens one job from the pinned head, holds the PR claim, and sends the sealed findings', () => {
  const s = spy();
  const r = antiDispatchStep({ part: [item({ number: 1301 }), item({ number: 1302 })], prs: [livePr(1301), livePr(1302)], switchOn: true, transport, ...s });
  assert.equal(r.status, 'started');
  assert.equal(s.calls.open.length, 1, 'one job per round');
  const o = s.calls.open[0];
  assert.deepEqual([o.issue, o.slug, o.base, o.scope, o.repoRoot], [1301, 'fix-pr1301', H, ['docs/product/a.md'], '/synthetic/repo']);
  assert.match(o.task, /quá dài/);
  assert.equal(readClaim(1301).session, dispatchSession, 'the dispatcher holds the PR while the job runs');
  // An open that does not start releases the claim.
  const s2 = spy({ open: () => ({ status: 'busy' }) });
  antiDispatchStep({ part: [item({ number: 1303 })], prs: [livePr(1303)], switchOn: true, transport, ...s2 });
  assert.equal(readClaim(1303), null);
  free(1301);
});

test('ANTI-C: an open job is stepped with the claim/head guard; an applied job is held for the publish gate; an ended job releases the claim', () => {
  assert.ok(claimPr(1401, { session: dispatchSession }).ok);
  let guardSeen = null;
  const s = spy({ job: () => ({ status: 'asked', issue: 1401, slug: 'fix-pr1401', base: H }), step: o => { guardSeen = o.guard; return { status: 'waiting' }; } });
  assert.equal(antiDispatchStep({ part: [], switchOn: true, transport, ...s }).status, 'waiting');
  assert.deepEqual(guardSeen({ issue: 1401, base: H }), [], 'own claim, same head: apply');
  assert.equal(guardSeen({ issue: 1401, base: NEW }).length, 1, 'head moved: no apply');
  free(1401);
  assert.ok(claimPr(1401, { session: 'other-native-writer' }).ok);
  assert.equal(guardSeen({ issue: 1401, base: H }).length, 1, 'claim lost: no apply');
  releasePr(1401, { session: 'other-native-writer' });
  assert.ok(claimPr(1402, { session: dispatchSession }).ok);
  const applied = antiDispatchStep({ part: [], switchOn: true, transport, ...spy({ job: () => ({ status: 'asked', issue: 1402 }), step: () => ({ status: 'applied', job: '1402-fix-pr1402', commit: H }) }) });
  assert.deepEqual([applied.status, applied.missing], ['held', [gates.publish]]);
  assert.equal(readClaim(1402).session, dispatchSession, 'a held commit keeps the claim');
  const held = antiDispatchStep({ part: [item({ number: 1403 })], prs: [livePr(1403)], switchOn: true, transport, ...spy({ job: () => ({ status: 'applied', issue: 1402, slug: 'fix-pr1402', branch: 'agent/anti/1402-fix-pr1402', commit: H }) }) });
  assert.deepEqual([held.status, held.job], ['held', '1402-fix-pr1402']);
  assert.equal(readClaim(1403), null, 'nothing new is claimed while a job is held');
  const dropped = antiDispatchStep({ part: [], switchOn: true, transport, ...spy({ job: () => ({ status: 'asked', issue: 1402 }), step: () => ({ status: 'dropped' }) }) });
  assert.equal(dropped.status, 'dropped');
  assert.equal(readClaim(1402), null, 'an ended job releases the claim');
});

test('ANTI-C: a short head, no files or too many files refuse before any claim or fetch', () => {
  const s = spy();
  const many = Array.from({ length: maxScopeFiles + 1 }, (_, i) => `docs/f${i}.md`);
  for (const bad of [item({ number: 1501, head: 'abc' }), item({ number: 1501, files: [] }), item({ number: 1501, files: many }), item({ number: 1501, files: ['docs/'] })]) {
    const r = antiDispatchStep({ part: [bad], prs: [livePr(1501)], switchOn: true, transport, ...s });
    assert.equal(r.status, 'refused', JSON.stringify(bad));
  }
  assert.deepEqual([s.calls.fetch.length, s.calls.open.length], [0, 0]);
  assert.equal(readClaim(1501), null);
  assert.equal(antiFixBrief(item({ number: 1502 }), livePr(1502)).ok, true);
  assert.equal(antiDispatchStep({ part: [], switchOn: true, transport, ...s }).status, 'idle');
});

// Integration with the real job path: a synthetic repo, the real openJob/stepJob, a fake Anti.
const plainGit = (cwd, args) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, env: { PATH: '/usr/bin:/bin', HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

const synthRepo = text => {
  const repo = mkdtempSync(join(tmpdir(), 'anti-dispatch-repo-'));
  plainGit(repo, ['init', '-q', '-b', 'main']);
  mkdirSync(join(repo, 'docs/product'), { recursive: true });
  writeFileSync(join(repo, 'docs/product/a.md'), text);
  plainGit(repo, ['add', '-A']);
  plainGit(repo, ['commit', '-q', '-m', 'base']);
  return { repo, head: plainGit(repo, ['rev-parse', 'HEAD']).trim() };
};
const fakeAnti = () => {
  const anti = { briefs: [], answer: { done: false, text: '' }, start(brief) { anti.briefs.push(brief); return '0123abcd-0123-4567-89ab-0123456789ab'; }, read() { return anti.answer; } };
  return anti;
};
const answer = '*** Edit: docs/product/a.md\n<<<<<<< FIND\nDòng cũ quá dài.\n=======\nDòng ngắn.\n>>>>>>> REPLACE';
const done = { done: true, text: [{ type: 'message', text: 'Rút gọn.' }, { type: 'patch', text: answer }].map(l => JSON.stringify(l)).join('\n') };

test('ANTI-C integration: real job path open → waiting → applied → held; the claim is held; the commit stays on the job branch, the repo is untouched', () => {
  const { repo, head } = synthRepo('Dòng cũ quá dài.\n');
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-home-'));
  const anti = fakeAnti();
  const prs = [livePr(1601, { headRefOid: head, comments: [sealedVerdict({ pr: 1601, head, text: 'P1 câu quá dài' })] })];
  const round = () => antiDispatchStep({ part: [item({ number: 1601, head })], prs, switchOn: true, transport: anti, home, headOf: () => head, repoRoot: () => repo, fetchHead: () => head });
  assert.equal(round().status, 'started');
  assert.match(anti.briefs[0], /câu quá dài/);
  assert.equal(readClaim(1601).session, dispatchSession);
  assert.equal(round().status, 'waiting');
  anti.answer = done;
  const r = round();
  assert.deepEqual([r.status, r.missing], ['held', [gates.publish]], JSON.stringify(r));
  assert.equal(round().status, 'held', 'the applied job keeps the slot');
  assert.equal(anti.briefs.length, 1, 'no second job');
  const job = readJob(home);
  assert.equal(job.branch, 'agent/anti/1601-fix-pr1601');
  assert.equal(readFileSync(join(job.dir, 'docs/product/a.md'), 'utf8'), 'Dòng ngắn.\n');
  assert.equal(trustedGit(['rev-parse', 'HEAD~1'], { cwd: job.dir }).trim(), head);
  assert.equal(readFileSync(join(repo, 'docs/product/a.md'), 'utf8'), 'Dòng cũ quá dài.\n', 'repo checkout untouched');
  assert.equal(plainGit(repo, ['remote']).trim(), '', 'no remote: nothing can be pushed');
  assert.equal(readClaim(1601).session, dispatchSession, 'held commit keeps the claim');
  free(1601);
});

test('ANTI-C integration: the PR head moves after Anti is asked: the host does not apply, the job is dropped and the claim released', () => {
  const { repo, head } = synthRepo('Dòng cũ quá dài.\n');
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-home-'));
  const anti = fakeAnti();
  let live = head;
  const prs = [livePr(1602, { headRefOid: head, comments: [sealedVerdict({ pr: 1602, head })] })];
  const round = () => antiDispatchStep({ part: [item({ number: 1602, head })], prs, switchOn: true, transport: anti, home, headOf: () => live, repoRoot: () => repo, fetchHead: () => head });
  assert.equal(round().status, 'started');
  live = NEW;
  anti.answer = done;
  const r = round();
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.match(r.reasons.join(' '), /head của PR đã đổi/);
  assert.equal(readClaim(1602), null, 'claim released');
  assert.equal(readJob(home).status, 'dropped');
  assert.equal(plainGit(repo, ['branch', '--list', 'agent/anti/*']).includes('1602'), true, 'the job branch is kept (never deleted) but holds no new commit');
  assert.equal(plainGit(repo, ['rev-parse', 'agent/anti/1602-fix-pr1602']).trim(), head);
});

test('ANTI-C fetch (root finding on 70acc3a0): the pinned fetch allows only https from the pinned URL into its own ref; a wrong origin or a URL rewrite refuses before any fetch', async () => {
  const { fetchPrHead, fetchRef, pinnedRemote } = await import('./collab-anti-dispatch.mjs');
  const { repo } = await import('./collab-trust.mjs');
  assert.equal(pinnedRemote, `https://github.com/${repo}.git`);
  const { repo: dir, head } = synthRepo('x\n');
  // The bug: trustedGit forbids every protocol, so a plain fetch through it can never work.
  const bare = mkdtempSync(join(tmpdir(), 'anti-dispatch-bare-'));
  plainGit(bare, ['init', '-q', '--bare']);
  assert.throws(() => trustedGit(['fetch', '-q', `file://${bare}`], { cwd: dir }), 'protocol.allow=never blocks the old default');
  const seen = [];
  const record = (fake = {}) => (args, o) => {
    seen.push(args);
    if (args.includes('fetch')) { plainGit(dir, ['update-ref', fetchRef(1071), head]); return ''; }
    if (fake[args[0]]) return fake[args[0]](args, o);
    return trustedGit(args, o);
  };
  // Wrong origin: refused before any fetch.
  plainGit(dir, ['remote', 'add', 'origin', 'https://example.invalid/other.git']);
  seen.length = 0;
  assert.throws(() => fetchPrHead(dir, 1071, { git: record() }), /origin/);
  assert.equal(seen.some(a => a.includes('fetch')), false);
  // Pinned origin, but a URL rewrite in the repo config: refused before any fetch.
  plainGit(dir, ['remote', 'set-url', 'origin', pinnedRemote]);
  plainGit(dir, ['config', `url.https://example.invalid/.insteadOf`, 'https://github.com/']);
  seen.length = 0;
  assert.throws(() => fetchPrHead(dir, 1071, { git: record() }), /origin|insteadOf/);
  assert.equal(seen.some(a => a.includes('fetch')), false);
  plainGit(dir, ['config', '--unset', `url.https://example.invalid/.insteadOf`]);
  plainGit(dir, ['config', `url.https://example.invalid/.pushInsteadOf`, 'https://github.com/']);
  seen.length = 0;
  assert.throws(() => fetchPrHead(dir, 1071, { git: record() }), /insteadOf/, 'a push rewrite is refused too');
  assert.equal(seen.some(a => a.includes('fetch')), false);
  plainGit(dir, ['config', '--unset', `url.https://example.invalid/.pushInsteadOf`]);
  // Clean: one fetch from the pinned URL, https only, credentials blanked, only its own ref; returns the SHA.
  seen.length = 0;
  assert.equal(fetchPrHead(dir, 1071, { git: record() }), head);
  const fetch = seen.find(a => a.includes('fetch'));
  assert.deepEqual(fetch, ['-c', 'protocol.https.allow=always', '-c', 'credential.helper=', 'fetch', '-q', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', pinnedRemote, `+refs/pull/1071/head:${fetchRef(1071)}`]);
  assert.equal(fetch.filter(x => /^protocol\./.test(x)).length, 1, 'no other protocol is opened');
  assert.throws(() => fetchPrHead(dir, 0, { git: record() }));
  // The dispatcher uses it by default.
  const src = readFileSync(new URL('./collab-anti-dispatch.mjs', import.meta.url), 'utf8');
  assert.match(src, /fetchHead = \(root, n\) => fetchPrHead\(root, n\)/);
});

// Anti interim review of 70acc3a0 (#1075), checked on adf083ee.
test('ANTI-C P1-A: a throw after the claim (repo root, open) releases this dispatcher\'s claim; another holder\'s claim is never released', () => {
  for (const [n, extra] of [[1701, { repoRoot: () => { throw new Error('git: not a repository'); } }], [1702, { open: () => { throw new Error('io'); } }], [1703, { fetchHead: () => { throw new Error('net'); } }]]) {
    const r = antiDispatchStep({ part: [item({ number: n })], prs: [livePr(n)], switchOn: true, transport, ...spy(extra) });
    assert.ok(['error', 'refused'].includes(r.status), JSON.stringify(r));
    assert.equal(readClaim(n), null, `#${n}: released`);
  }
  assert.ok(claimPr(1704, { session: 'other-native-writer' }).ok);
  antiDispatchStep({ part: [item({ number: 1704 })], prs: [livePr(1704)], switchOn: true, transport, ...spy({ open: () => { throw new Error('io'); } }) });
  assert.equal(readClaim(1704).session, 'other-native-writer', 'never released by the dispatcher');
  releasePr(1704, { session: 'other-native-writer' });
});

test('ANTI-C P1-B: a closing window starts no new job but a running job still continues; a tick that lost the lease changes nothing', () => {
  const s = spy();
  const late = antiDispatchStep({ part: [item({ number: 1801 })], prs: [livePr(1801)], switchOn: true, transport, late: true, ...s });
  assert.equal(late.status, 'late');
  assert.deepEqual([s.calls.open.length, s.calls.fetch.length, readClaim(1801)], [0, 0, null]);
  let stepped = 0;
  const running = antiDispatchStep({ part: [item({ number: 1801 })], prs: [livePr(1801)], switchOn: true, transport, late: true, ...spy({ job: () => ({ status: 'asked', issue: 1802, base: H }), step: () => { stepped++; return { status: 'waiting' }; } }) });
  assert.deepEqual([running.status, stepped], ['waiting', 1], 'a running job is not abandoned');
  // Lost lease: the lease file names another epoch.
  const leaseDir = mkdtempSync(join(tmpdir(), 'anti-lease-'));
  const lease = join(leaseDir, 'lease.json');
  writeFileSync(lease, JSON.stringify({ epoch: 'new' }));
  const s2 = spy({ job: () => ({ status: 'asked', issue: 1803, base: H }), step: () => { stepped++; return { status: 'waiting' }; } });
  const fenced = antiDispatchStep({ part: [item({ number: 1804 })], prs: [livePr(1804)], switchOn: true, transport, epoch: 'old', lease, ...s2 });
  assert.equal(fenced.status, 'fenced');
  assert.equal(stepped, 1, 'no step from a stale epoch');
  const s3 = spy();
  assert.equal(antiDispatchStep({ part: [item({ number: 1804 })], prs: [livePr(1804)], switchOn: true, transport, epoch: 'old', lease, ...s3 }).status, 'fenced');
  assert.deepEqual([s3.calls.open.length, s3.calls.fetch.length, readClaim(1804)], [0, 0, null], 'no claim, fetch or open');
  // The lease moves while fetching: no open, the claim is released.
  writeFileSync(lease, JSON.stringify({ epoch: 'old' }));
  const s4 = spy({ fetchHead: () => { writeFileSync(lease, JSON.stringify({ epoch: 'new' })); return H; } });
  assert.equal(antiDispatchStep({ part: [item({ number: 1805 })], prs: [livePr(1805)], switchOn: true, transport, epoch: 'old', lease, ...s4 }).status, 'fenced');
  assert.deepEqual([s4.calls.open.length, readClaim(1805)], [0, null]);
  // The pre-apply guard refuses after the lease moved.
  let guard = null;
  writeFileSync(lease, JSON.stringify({ epoch: 'old' }));
  assert.ok(claimPr(1806, { session: dispatchSession }).ok);
  antiDispatchStep({ part: [], switchOn: true, transport, epoch: 'old', lease, ...spy({ job: () => ({ status: 'asked', issue: 1806, base: H }), step: o => { guard = o.guard; return { status: 'waiting' }; } }) });
  assert.deepEqual(guard({ issue: 1806, base: H }), []);
  writeFileSync(lease, JSON.stringify({ epoch: 'new' }));
  assert.match(guard({ issue: 1806, base: H }).join(' '), /mất lease/);
  free(1806);
});

test('ANTI-C P2-A: a blocked item at the head of the queue does not stop an eligible one after it; at most one job starts', () => {
  const s = spy();
  const unsealed = { authorAssociation: 'OWNER', url: 'https://github.com/synthetic/repo/pull/401#issuecomment-1', body: `Review verdict: REQUEST_CHANGES @ ${H}\nkhông biên nhận` };
  const r = antiDispatchStep({ part: [item({ number: 1901 }), item({ number: 1902 }), item({ number: 1903 })], prs: [livePr(1901, { comments: [unsealed] }), livePr(1902), livePr(1903)], switchOn: true, transport, ...s });
  assert.deepEqual([r.status, r.pr], ['started', 1902]);
  assert.deepEqual(r.skipped.map(x => [x.pr, x.status]), [[1901, 'blocked']], 'the blocker is kept and named');
  assert.deepEqual(s.calls.open.map(o => o.issue), [1902], 'one job, the first eligible');
  assert.equal(readClaim(1901), null);
  free(1902);
  // Held by another session at the head: the next eligible item starts.
  assert.ok(claimPr(1911, { session: 'other-native-writer' }).ok);
  const s2 = spy();
  const r2 = antiDispatchStep({ part: [item({ number: 1911 }), item({ number: 1912 })], prs: [livePr(1911), livePr(1912)], switchOn: true, transport, ...s2 });
  assert.deepEqual([r2.status, r2.pr, r2.skipped[0].status], ['started', 1912, 'held-by-other']);
  releasePr(1911, { session: 'other-native-writer' });
  free(1912);
  // Bounded: at most maxTries items are looked at in one round.
  const many = Array.from({ length: 8 }, (_, i) => 1921 + i);
  const s3 = spy();
  const r3 = antiDispatchStep({ part: many.map(n => item({ number: n })), prs: many.map(n => livePr(n, { comments: [unsealed] })), switchOn: true, transport, ...s3 });
  assert.equal(r3.status, 'blocked');
  assert.equal(r3.skipped.length, 5);
});

test('ANTI-C P2-B: the Anti read view shows the dispatch status and missing gates of its own part', async () => {
  const { queueView } = await import('./collab-queue-view.mjs');
  const dispatch = { status: 'blocked', missing: [gates.switch, gates.adapter, gates.publish] };
  const queue = { at: 'x', items: [], writers: { anti: { items: [{ number: 1071 }], blocked: 'b', dispatch }, codex: { items: [] } } };
  assert.deepEqual(queueView(queue, 'anti').dispatch, dispatch);
  assert.equal(queueView(queue, 'codex').dispatch, undefined, 'only the part that has one');
});
