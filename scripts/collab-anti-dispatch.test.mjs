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
import { antiDispatchStep, antiFixBrief, gates, maxScopeFiles, missingGates, readSwitch, switchPath } from './collab-anti-dispatch.mjs';
import { readJob } from './collab-anti-job.mjs';
import { trustedGit } from './collab-anti-patch.mjs';

const H = 'a'.repeat(40);
const item = (extra = {}) => ({ number: 1071, head: H, reason: 'REQUEST_CHANGES mới nhất', files: ['docs/product/a.md'], turn: 'claude-fix', writer: 'anti', ...extra });
const verdict = body => ({ authorAssociation: 'OWNER', body });
const spy = () => {
  const calls = { job: 0, open: [], step: 0, fetch: [], root: 0 };
  return { calls, job: () => { calls.job++; return null; }, open: o => { calls.open.push(o); return { status: 'started', job: `${o.issue}-${o.slug}` }; },
    step: () => { calls.step++; return { status: 'waiting' }; }, fetchHead: (root, n) => calls.fetch.push(n), repoRoot: () => { calls.root++; return '/synthetic/repo'; } };
};
const transport = { start: () => '0123abcd-0123-4567-89ab-0123456789ab', read: () => ({ done: false, text: '' }) };

test('ANTI-C: default OFF; each missing gate is named; nothing is fetched, opened or read', () => {
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-'));
  assert.equal(readSwitch(home), false, 'no switch file: off');
  const s = spy();
  const off = antiDispatchStep({ part: [item()], home, ...s });
  assert.equal(off.status, 'blocked');
  assert.deepEqual(off.missing, [gates.switch, gates.bridge, gates.publish]);
  const noBridge = antiDispatchStep({ part: [item()], home, switchOn: true, ...s });
  assert.deepEqual(noBridge.missing, [gates.bridge, gates.publish], 'switch on, no bridge: still blocked, bridge named');
  const noSwitch = antiDispatchStep({ part: [item()], home, transport, ...s });
  assert.deepEqual(noSwitch.missing, [gates.switch, gates.publish]);
  assert.deepEqual([s.calls.job, s.calls.open.length, s.calls.step, s.calls.fetch.length, s.calls.root], [0, 0, 0, 0, 0]);
  assert.deepEqual(missingGates({ switchOn: true, transport, publication: true }), { run: [], publish: [] });
});

test('ANTI-C: only { "on": true } turns the switch on; anything else is off', () => {
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-'));
  mkdirSync(join(home, 'state'), { recursive: true });
  for (const [text, on] of [['{"on":"true"}', false], ['{"on":1}', false], ['not json', false], ['[true]', false], ['{"on":true}', true]]) {
    writeFileSync(switchPath(home), text);
    assert.equal(readSwitch(home), on, text);
  }
});

test('ANTI-C: with the run gates present one item opens one job from the PR head, scoped to its files, with the latest trusted findings', () => {
  const s = spy();
  const prs = [{ number: 1071, comments: [verdict(`Review verdict: REQUEST_CHANGES @ ${H}\nP1 cũ`), { authorAssociation: 'NONE', body: 'Review verdict: REQUEST_CHANGES giả' }, verdict(`Review verdict: REQUEST_CHANGES @ ${H}\nP1 a.md dòng 1 quá dài`)] }];
  const r = antiDispatchStep({ part: [item(), item({ number: 1080 })], prs, switchOn: true, transport, ...s });
  assert.equal(r.status, 'started');
  assert.equal(s.calls.open.length, 1, 'one job per round');
  const o = s.calls.open[0];
  assert.deepEqual([o.issue, o.slug, o.base, o.scope, o.repoRoot], [1071, 'fix-pr1071', H, ['docs/product/a.md'], '/synthetic/repo']);
  assert.match(o.task, /quá dài/);
  assert.doesNotMatch(o.task, /P1 cũ|giả/, 'only the latest trusted verdict');
  assert.deepEqual(s.calls.fetch, [1071]);
});

test('ANTI-C: an open job is stepped, not reopened; an applied job is held for the publish gate and blocks new jobs', () => {
  const s = spy();
  const asked = antiDispatchStep({ part: [item()], switchOn: true, transport, ...s, job: () => ({ status: 'asked', issue: 1071, slug: 'fix-pr1071' }) });
  assert.equal(asked.status, 'waiting');
  const applied = antiDispatchStep({ part: [item()], switchOn: true, transport, ...s, job: () => ({ status: 'asked' }), step: () => ({ status: 'applied', job: '1071-fix-pr1071', commit: H }) });
  assert.deepEqual([applied.status, applied.missing], ['held', [gates.publish]]);
  const held = antiDispatchStep({ part: [item({ number: 1080 })], switchOn: true, transport, ...s, job: () => ({ status: 'applied', issue: 1071, slug: 'fix-pr1071', branch: 'agent/anti/1071-fix-pr1071', commit: H }) });
  assert.deepEqual([held.status, held.job, held.missing], ['held', '1071-fix-pr1071', [gates.publish]]);
  assert.equal(s.calls.open.length, 0, 'nothing new opens while a job waits for publication');
  assert.equal(s.calls.step, 1);
});

test('ANTI-C: a short head, no files or too many files refuse before any fetch or job', () => {
  const s = spy();
  const many = Array.from({ length: maxScopeFiles + 1 }, (_, i) => `docs/f${i}.md`);
  for (const bad of [item({ head: 'abc' }), item({ files: [] }), item({ files: many }), item({ files: ['docs/'] })]) {
    const r = antiDispatchStep({ part: [bad], switchOn: true, transport, ...s });
    assert.equal(r.status, 'refused', JSON.stringify(bad));
  }
  assert.deepEqual([s.calls.fetch.length, s.calls.open.length], [0, 0]);
  assert.equal(antiFixBrief(item(), null).ok, true);
  assert.equal(antiDispatchStep({ part: [], switchOn: true, transport, ...s }).status, 'idle');
});

// Integration with the real job path: a synthetic repo, the real openJob/stepJob, a fake Anti.
const plainGit = (cwd, args) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, env: { PATH: '/usr/bin:/bin', HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

test('ANTI-C integration: real job path open → waiting → applied → held; the commit stays on the job branch, the repo is untouched', () => {
  const repo = mkdtempSync(join(tmpdir(), 'anti-dispatch-repo-'));
  plainGit(repo, ['init', '-q', '-b', 'main']);
  mkdirSync(join(repo, 'docs/product'), { recursive: true });
  writeFileSync(join(repo, 'docs/product/a.md'), 'Dòng cũ quá dài.\n');
  plainGit(repo, ['add', '-A']);
  plainGit(repo, ['commit', '-q', '-m', 'base']);
  const head = plainGit(repo, ['rev-parse', 'HEAD']).trim();
  const home = mkdtempSync(join(tmpdir(), 'anti-dispatch-home-'));
  const briefs = [];
  const anti = { answer: { done: false, text: '' }, start(brief) { briefs.push(brief); return '0123abcd-0123-4567-89ab-0123456789ab'; }, read() { return anti.answer; } };
  const round = () => antiDispatchStep({ part: [item({ head })], prs: [{ number: 1071, comments: [verdict(`Review verdict: REQUEST_CHANGES @ ${head}\nP1 câu quá dài`)] }],
    switchOn: true, transport: anti, home, repoRoot: () => repo, fetchHead: () => {} });
  assert.equal(round().status, 'started');
  assert.match(briefs[0], /câu quá dài/);
  assert.equal(round().status, 'waiting');
  const patch = '*** Edit: docs/product/a.md\n<<<<<<< FIND\nDòng cũ quá dài.\n=======\nDòng ngắn.\n>>>>>>> REPLACE';
  anti.answer = { done: true, text: [{ type: 'message', text: 'Rút gọn.' }, { type: 'patch', text: patch }].map(l => JSON.stringify(l)).join('\n') };
  const done = round();
  assert.deepEqual([done.status, done.missing], ['held', [gates.publish]], JSON.stringify(done));
  const again = round();
  assert.equal(again.status, 'held', 'the applied job keeps the slot');
  assert.equal(briefs.length, 1, 'no second job');
  const job = readJob(home);
  assert.equal(job.branch, 'agent/anti/1071-fix-pr1071');
  assert.equal(readFileSync(join(job.dir, 'docs/product/a.md'), 'utf8'), 'Dòng ngắn.\n');
  assert.equal(trustedGit(['rev-parse', 'HEAD~1'], { cwd: job.dir }).trim(), head);
  assert.equal(readFileSync(join(repo, 'docs/product/a.md'), 'utf8'), 'Dòng cũ quá dài.\n', 'repo checkout untouched');
  assert.equal(plainGit(repo, ['remote']).trim(), '', 'no remote: nothing can be pushed');
});
