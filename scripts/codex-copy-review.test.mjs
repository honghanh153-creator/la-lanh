import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { reserveCall, noteCallResult } from './collab-agents.mjs';
import { applyOnce } from './collab-writer.mjs';
import { applyDecisions, cli, bundleOnly, heldPath, isHeld, readHeld, codeCoupled, failReason, batchBranch, commitArgs, batchFor, batchSize, approvedBundleCounts, bundleGap, rankOf, bundleTarget, lowestScoredSituations, readersMet, codexBin, readSaved, buildPrompt, digest, hasLearnLine, learnRedLinesDoc, main, pendingCount, readRejected, recordRejected, renderBody, runCopyBatch, selectPending, validateDecisions } from './codex-copy-review.mjs';
import { bodyProblems } from './collab-preflight.mjs';

// Synthetic sentences only.
const registry = {
  version: 'copy-registry/v1',
  entries: [
    { id: 'tarot.a', category: 'reading', text: 'Câu thử A.', status: 'pending' },
    { id: 'tarot.b', category: 'reading', text: 'Câu thử B.', status: 'pending' },
    { id: 'privacy.c', category: 'privacy', text: 'Câu thử C.', status: 'pending' },
  ],
};
const decisions = { decisions: [
  { id: 'tarot.a', decision: 'approve', reason: 'rõ' },
  { id: 'tarot.b', decision: 'reject', reason: 'khó hiểu' },
] };

// The worktree here is faked by `run`; the real preflight is tested in collab-dispatch.test.mjs.
// Like the real preflight, it returns the real path.
const passGate = { preflight: ({ dir }) => ({ status: 'PASS', reasons: [], dir: realpathSync(dir) }), lock: () => () => {} };

test('owner-only categories are never sent to Codex', () => {
  assert.deepEqual(selectPending(registry).map(e => e.id), ['tarot.a', 'tarot.b']);
  assert.ok(!buildPrompt(selectPending(registry)).includes('Câu thử C.'));
});

test('approve sets codex approver and digest; reject stays pending', () => {
  const next = applyDecisions(registry, validateDecisions(decisions, selectPending(registry)), '2026-11-06');
  const [a, b, c] = next.entries;
  assert.deepEqual(a, { ...registry.entries[0], status: 'approved', approver: 'codex', date: '2026-11-06', digest: digest('Câu thử A.') });
  assert.equal(b.status, 'pending');
  assert.equal(c.status, 'pending');
});

test('a decision for an owner-only or unknown entry is refused', () => {
  const pending = selectPending(registry);
  assert.throws(() => validateDecisions({ decisions: [{ id: 'privacy.c', decision: 'approve', reason: 'x' }] }, pending));
  assert.throws(() => validateDecisions({ decisions: [{ id: 'nope', decision: 'approve', reason: 'x' }] }, pending));
});

test('PR body never uses the owner reply words and carries the agent marker', () => {
  const body = renderBody([{ id: 'tarot.a', decision: 'approve', reason: 'Duyệt\nGiữ' }], '2026-11-06');
  assert.ok(!/^(Duyệt|Giữ|Bỏ)/m.test(body));
  assert.match(body, /<!-- la-lanh-agent copy-batch/);
});

test('the batch PR body passes the loop preflight, including "Người dùng thấy gì:" (owner 12.11)', () => {
  assert.deepEqual(bodyProblems(renderBody([{ id: 'tarot.a', decision: 'approve', reason: 'rõ' }], '2026-11-12')), []);
});

test('dry run with a fake Codex touches no git and returns the batch', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  writeFileSync(join(dir, 'fake.json'), JSON.stringify(decisions));
  const calls = [];
  const sink = { text: '', write(s) { this.text += s; } };
  const result = main(['--dry-run', '--fake-codex', join(dir, 'fake.json')],
    { run: (...args) => { calls.push(args); }, out: sink, registryPath: join(dir, 'reg.json') });
  assert.equal(result.status, 'dry-run');
  assert.deepEqual(calls, []);
  assert.equal(result.registry.entries[0].status, 'approved');
});

test('python and node digests agree', () => {
  assert.equal(digest('Câu thử A.'), digest('Câu thử A.'.normalize('NFD')));
});

test('generated batch PR body passes the preflight gate check at level M', async () => {
  const { bodyProblems } = await import('./collab-preflight.mjs');
  const body = renderBody([{ id: 'tarot.a', decision: 'approve', reason: 'rõ' }], '2026-11-06');
  assert.deepEqual(bodyProblems(body), []);
  assert.match(body, /^Mức: M/m);
});

test('an entry changed after review is not approved', () => {
  const pending = selectPending(registry);
  const reviewed = new Map(pending.map(e => [e.id, digest(e.text)]));
  const edited = { ...registry, entries: registry.entries.map(e => e.id === 'tarot.a' ? { ...e, text: 'Câu đã đổi.' } : e) };
  const next = applyDecisions(edited, decisions.decisions, '2026-11-06', reviewed);
  assert.equal(next.entries[0].status, 'pending');
});

test('a batch with no approvals publishes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  writeFileSync(join(dir, 'fake.json'), JSON.stringify({ decisions: [{ id: 'tarot.a', decision: 'reject', reason: 'x' }] }));
  const calls = [];
  const result = main(['--fake-codex', join(dir, 'fake.json')],
    { run: (...args) => { calls.push(args); }, out: { write() {} }, registryPath: join(dir, 'reg.json') });
  assert.equal(result.status, 'no-approvals');
  assert.deepEqual(calls, []);
});

test('publishing reviews and branches from the same pinned integration commit', () => {
  const sha = 'a'.repeat(40);
  const calls = [];
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (args[0] === 'rev-parse') return `${sha}\n`;
    if (args[0] === 'show') return JSON.stringify(registry);
    if (args[0] === 'worktree') mkdirSync(join(args[5], 'apps/api/app/domains/content'), { recursive: true });
    if (cmd === 'gh') return 'https://example.test/pr/1\n';
    return '';
  };
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  writeFileSync(join(dir, 'fake.json'), JSON.stringify(decisions));
  const result = main(['--fake-codex', join(dir, 'fake.json')], { run, out: { write() {} }, gate: passGate });
  assert.equal(result.status, 'opened');
  assert.ok(calls.some(c => c[1] === 'show' && c[2] === `${sha}:apps/api/app/domains/content/copy_registry.json`));
  const add = calls.find(c => c[1] === 'worktree');
  assert.equal(add.at(-1), sha);
  assert.ok(!calls.some(c => c[0] === 'git' && c[1] === 'fetch' && calls.indexOf(c) > calls.indexOf(add)));
  // The ops clone has no global git identity: the commit names the agent itself.
  const commit = calls.find(c => c[0] === 'git' && c.includes('commit'));
  assert.deepEqual(commit.slice(1, 5), ['-c', 'user.name=la-lanh-agent', '-c', 'user.email=la-lanh-agent@users.noreply.github.com']);
});

test('owner-only copy stays pending even if a decision for it slips past validation', () => {
  const forced = applyDecisions(registry, [{ id: 'privacy.c', decision: 'approve', reason: 'x' }], '2026-11-12');
  assert.equal(forced.entries[2].status, 'pending');
  for (const category of ['privacy', 'consent', 'crisis', 'safety']) {
    const reg = { entries: [{ id: `${category}.x`, category, text: 'Câu thử.', status: 'pending' }] };
    assert.equal(pendingCount(reg), 0, `${category} is never counted as Codex work`);
    assert.equal(applyDecisions(reg, [{ id: `${category}.x`, decision: 'approve' }], '2026-11-12').entries[0].status, 'pending');
  }
});

test('rejected copy does not fill every later batch; edited text is reviewed again (Codex #451 P1)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  const file = join(dir, 'rejected.json');
  const big = { entries: Array.from({ length: batchSize + 1 }, (_, i) => ({ id: `q.${i}`, category: 'reading', text: `Câu thử ${i}.`, status: 'pending' })) };
  const first = batchFor(big, readRejected(file));
  recordRejected(first.map(e => ({ id: e.id, decision: 'reject', reason: 'x' })), new Map(first.map(e => [e.id, digest(e.text)])), file);
  const next = batchFor(big, readRejected(file));
  assert.deepEqual(next.map(e => e.id), [`q.${batchSize}`], 'the day after, the unread entry is reviewed');
  assert.equal(pendingCount(big, readRejected(file)), 1);
  const edited = { entries: big.entries.map(e => e.id === 'q.0' ? { ...e, text: 'Câu đã sửa.' } : e) };
  assert.ok(batchFor(edited, readRejected(file)).some(e => e.id === 'q.0'), 'an edited sentence comes back for review');
});

test('copy a finished feature waits on (lighter actions) goes first, the rest keeps registry order', () => {
  const big = { version: 'copy-registry/v1', entries: [
    ...Array.from({ length: batchSize + 5 }, (_, i) => ({ id: `daily.bundle.q.${i}.headline`, category: 'reading', text: `Câu thử ${i}.`, status: 'pending' })),
    { id: 'lighter.action.01', category: 'reading', text: 'Câu nhẹ thử một.', status: 'pending' },
    { id: 'lighter.issue.q.01', category: 'reading', text: 'Câu nhẹ thử hai.', status: 'pending' },
    { id: 'rewrite.headline.q.01.direct', category: 'reading', text: 'Câu viết lại thử.', status: 'pending' },
  ] };
  const batch = batchFor(big).map(e => e.id);
  assert.deepEqual(batch.slice(0, 4), ['lighter.action.01', 'lighter.issue.q.01', 'rewrite.headline.q.01.direct', 'daily.bundle.q.0.headline']);
  assert.equal(batch.length, batchSize);
  assert.equal(batch.at(-1), `daily.bundle.q.${batchSize - 4}.headline`);
});

test('month.* and insight.everyday|watch.* copy that hidden features wait on goes first; owner-only month copy never enters', () => {
  const big = { version: 'copy-registry/v1', entries: [
    ...Array.from({ length: batchSize + 5 }, (_, i) => ({ id: `daily.bundle.q.${i}.headline`, category: 'reading', text: `Câu thử ${i}.`, status: 'pending' })),
    { id: 'month.theme.work.sun', category: 'reading', text: 'Câu tháng thử.', status: 'pending' },
    { id: 'month.ui.entry', category: 'reading', text: 'Nhãn thử.', status: 'pending' },
    { id: 'insight.watch.jupiter.pisces', category: 'reading', text: 'Câu Khám phá thử.', status: 'pending' },
    { id: 'insight.other.q.01', category: 'reading', text: 'Câu Khám phá khác.', status: 'pending' },
    { id: 'consent.month.typed_question', category: 'consent', text: 'Câu đồng ý thử.', status: 'pending' },
    { id: 'crisis.self_harm.notice.month', category: 'crisis', text: 'Câu an toàn thử.', status: 'pending' },
  ] };
  const batch = batchFor(big).map(e => e.id);
  assert.deepEqual(batch.slice(0, 4), ['month.theme.work.sun', 'month.ui.entry', 'insight.watch.jupiter.pisces', 'daily.bundle.q.0.headline']);
  assert.ok(!batch.includes('consent.month.typed_question') && !batch.includes('crisis.self_harm.notice.month'));
  assert.ok(batch.indexOf('insight.other.q.01') === -1 || batch.indexOf('insight.other.q.01') > 3, 'other insight.* keeps registry order');
});

test('copy the no-repeat Daily edition waits on goes ahead of ordinary bundles', () => {
  const waiting = ['meaning.daily.q.01', 'situation.wheel.leo.q', 'la.issue.q.05.direct', 'lighter.day.slow.01'];
  const retired = ['takeaway.roast.q.01', 'la.issue.q.05.roast'];
  const big = { version: 'copy-registry/v1', entries: [
    ...Array.from({ length: batchSize + 5 }, (_, i) => ({ id: `daily.bundle.q.${i}.headline`, category: 'reading', text: `Câu thử ${i}.`, status: 'pending' })),
    ...[...retired, ...waiting].map((id, i) => ({ id, category: 'reading', text: `Câu chống lặp thử ${i}.`, status: 'pending' })),
  ] };
  const batch = batchFor(big).map(e => e.id);
  assert.deepEqual(batch.slice(0, waiting.length).sort(), [...waiting].sort());
  // Roast copy (retired 26.12.2026, #1431) does not jump the queue.
  for (const id of retired) assert.ok(!batch.includes(id) || batch.indexOf(id) >= waiting.length);
});

test('the second shelf of the no-repeat edition waits behind the edition, ahead of bundles', () => {
  const edition = ['takeaway.daily.quick-reply.07', 'meaning.daily.quick-reply.10',
    'la.issue.missing-context.05.direct', 'la.issue.quick-reply.04.direct', 'lighter.day.light.06', 'lighter.day.slow.24'];
  const second = ['takeaway.daily.quick-reply.08', 'meaning.daily.quick-reply.11',
    'la.issue.quick-reply.05.direct', 'la.issue.missing-context.11.direct', 'lighter.day.light.07', 'lighter.day.clear.30'];
  const rank = id => rankOf({ id });
  for (const id of edition) assert.ok(rank(id)[0] < 1 || rank(id)[1] === 0, id);
  for (const id of second) assert.deepEqual(rank(id), [1, 1], id);
  assert.ok(rank('daily.bundle.decision-fatigue.99.scene')[0] > 1);
});

const entry = (id, status = 'pending') => ({ id, category: 'reading', text: 'Câu thử.', status });
const bundle = (situation, n, status = 'pending') => ['headline', 'scene', 'action'].map(part => entry(`daily.bundle.${situation}.${String(n).padStart(2, '0')}.${part}`, status));

test('batch order (21.12.2026): takeaway variants, finished-feature copy, lowest-scored situations, biggest bundle gap, then the rest', () => {
  const reg = { version: 'copy-registry/v1', entries: [
    entry('radar.rest.01'),
    ...bundle('comparison-loop', 1),
    ...bundle('quick-reply', 1),
    ...bundle('missing-context', 1),
    ...bundle('automatic-caretaking', 1),
    ...bundle('decision-fatigue', 1),
    entry('lighter.action.01'),
    entry('takeaway.daily.quick-reply.01'),
  ] };
  const ids = batchFor(reg).map(e => e.id);
  const at = id => ids.indexOf(id);
  assert.equal(ids[0], 'takeaway.daily.quick-reply.01', 'the explanation variants go first');
  assert.equal(ids[1], 'lighter.action.01', 'copy a finished feature waits on stays ahead of bundles');
  assert.ok(at('daily.bundle.decision-fatigue.01.headline') < at('daily.bundle.automatic-caretaking.01.headline'), 'lowest scored first, in the listed order');
  assert.ok(at('daily.bundle.automatic-caretaking.01.action') < at('daily.bundle.quick-reply.01.headline'), 'lowest-scored situations before the gap rule');
  assert.ok(at('daily.bundle.quick-reply.01.headline') < at('daily.bundle.missing-context.01.headline'), 'more readers x same gap goes first');
  assert.ok(at('daily.bundle.missing-context.01.headline') < at('daily.bundle.comparison-loop.01.headline'), 'few readers goes late');
  assert.ok(at('daily.bundle.comparison-loop.01.action') < at('radar.rest.01'), 'any bundle with a gap is ahead of the rest');
});

test('the gap of a situation is readers met x bundles missing against the target, from whole approved bundles only', () => {
  const reg = { entries: [
    ...bundle('quick-reply', 1, 'approved'), ...bundle('quick-reply', 2, 'approved'),
    entry('daily.bundle.quick-reply.03.headline', 'approved'), entry('daily.bundle.quick-reply.03.scene', 'approved'), entry('daily.bundle.quick-reply.03.action'),
  ] };
  const counts = approvedBundleCounts(reg);
  assert.deepEqual(counts, { 'quick-reply': 2 }, 'a bundle counts only when all three parts are approved');
  assert.equal(bundleGap('quick-reply', counts), readersMet['quick-reply'] * (bundleTarget - 2));
  assert.equal(bundleGap('quick-reply', { 'quick-reply': bundleTarget }), 0, 'a situation at the target has no gap');
  assert.equal(bundleGap('unknown-situation', {}), 0, 'a situation outside the table keeps registry order');
  assert.deepEqual(lowestScoredSituations, ['decision-fatigue', 'automatic-caretaking']);
});

test('the order changes neither the batch size nor the exclusions (loose scenes, headlines, owner-only copy)', () => {
  const reg = { entries: [
    entry('daily.scene.quick-reply.01'), entry('daily.headline.quick-reply.01'),
    { id: 'consent.x', category: 'consent', text: 'Câu đồng ý thử.', status: 'pending' },
    ...Array.from({ length: batchSize + 20 }, (_, i) => entry(`takeaway.daily.q.${i}`)),
  ] };
  const ids = batchFor(reg).map(e => e.id);
  assert.equal(ids.length, batchSize);
  assert.ok(!ids.includes('daily.scene.quick-reply.01') && !ids.includes('daily.headline.quick-reply.01') && !ids.includes('consent.x'));
});

test('one daily batch holds at most batchSize entries, so the PR body stays readable', () => {
  const big = { entries: Array.from({ length: batchSize + 30 }, (_, i) => ({ id: `r.${i}`, category: 'reading', text: `Câu thử ${i}.`, status: 'pending' })) };
  assert.equal(batchFor(big).length, batchSize);
  assert.equal(pendingCount(big), batchSize + 30);
  assert.ok(renderBody(batchFor(big).map(e => ({ id: e.id, decision: 'reject', reason: 'chưa rõ chủ thể trong câu' })), '2026-11-12').length < 60000, 'under the GitHub body limit');
  assert.match(renderBody([], '2026-11-12'), /^Size-exception: /m, 'a generated registry batch is not split by the size cap');
});

test('the tick runner takes the review lock and reports busy without starting Codex', () => {
  let started = 0;
  assert.deepEqual(runCopyBatch({ lock: () => null, run: () => { started += 1; } }), { status: 'busy' });
  assert.equal(started, 0);
  let released = 0;
  const out = runCopyBatch({ lock: () => () => { released += 1; }, run: () => ({ status: 'opened', url: 'https://example.invalid/pr/1' }) });
  assert.deepEqual(out, { status: 'opened', codex: false, url: 'https://example.invalid/pr/1' });
  assert.equal(released, 1);
  assert.equal(runCopyBatch({ lock: () => () => { released += 1; }, run: () => { throw new Error('push refused'); } }).status, 'error');
  assert.equal(released, 2, 'the lock is released after an error');
});

// 13.11.2026: the first live batch failed at the commit after Codex had decided; the decisions
// were lost and the day was skipped. A retry must publish the saved decisions without Codex.
test('a batch that fails after Codex decided is published on retry without a second Codex run', () => {
  const sha = 'b'.repeat(40);
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  const savedFile = join(dir, 'decisions-saved.json');
  let failCommit = true;
  const calls = [];
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (cmd === codexBin) { writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify(decisions)); return ''; }
    if (args[0] === 'rev-parse') return `${sha}\n`;
    if (args[0] === 'show') return JSON.stringify(registry);
    if (args[0] === 'worktree' && args[1] === 'add') mkdirSync(join(args[5], 'apps/api/app/domains/content'), { recursive: true });
    if (args.includes('commit') && failCommit) throw new Error('Author identity unknown');
    if (cmd === 'gh') return 'https://example.test/pr/2\n';
    return '';
  };
  const opts = { run, out: { write() {} }, rejectedFile: join(dir, 'rejected.json'), savedFile, gate: passGate };
  const first = {};
  assert.throws(() => main([], { ...opts, progress: first, at: { date: '2026-11-13', hour: 10, minute: 48 } }), /Author identity/);
  assert.equal(first.codexRan, true);
  assert.ok(readSaved(savedFile, '2026-11-13'), 'Codex decisions survive the failed publish');
  const codexCalls = () => calls.filter(c => c[0] === codexBin).length;
  assert.equal(codexCalls(), 1);
  assert.ok(calls.some(c => c[1] === 'branch' && c[2] === '-D'), 'the failed attempt drops its local branch');

  failCommit = false;
  const second = {};
  // Codex 13.11 on #480: the retry runs the next day at the same clock time as the failed attempt.
  const result = main([], { ...opts, progress: second, at: { date: '2026-11-14', hour: 10, minute: 48 } });
  assert.equal(result.status, 'opened');
  assert.equal(codexCalls(), 1, 'the retry does not call Codex again');
  assert.equal(second.reused, true);
  assert.ok(!existsSync(savedFile), 'saved decisions are dropped once published');
  const branches = calls.filter(c => c[1] === 'worktree' && c[2] === 'add').map(c => c[5]);
  assert.match(branches[0], /^agent\/claude\/copy-batch-20261113-1048-[0-9a-f]{6}$/);
  assert.match(branches[1], /^agent\/claude\/copy-batch-20261114-1048-[0-9a-f]{6}$/, 'a retry is named by its own day, not the saved decisions\' day');
  assert.notEqual(branches[0], branches[1], 'a retry never reuses the failed attempt\'s branch');
  const same = { date: '2026-11-14', hour: 10, minute: 48 };
  assert.notEqual(batchBranch(same), batchBranch(same), 'two attempts in the same minute still get different branches');
  assert.match(branches[0], /^agent\/claude\/copy-batch-/, 'the tick still sees the batch PR as open');
});

test('saved decisions expire and an edited sentence is still left pending', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-test-'));
  const file = join(dir, 'saved.json');
  writeFileSync(file, JSON.stringify({ date: '2026-11-01', decisions: [], reviewed: [] }));
  assert.equal(readSaved(file, '2026-11-13'), null, 'older than the limit: Codex reviews afresh');
  writeFileSync(file, '{ not json');
  assert.equal(readSaved(file, '2026-11-13'), null);
});

test('runCopyBatch says whether Codex was called, also when the run fails', () => {
  const lock = () => () => {};
  assert.deepEqual(runCopyBatch({ lock, run: p => { p.codexRan = true; throw new Error('push rejected'); } }),
    { status: 'error', codex: true, reason: 'push rejected' });
  assert.deepEqual(runCopyBatch({ lock, run: p => { p.reused = true; return { status: 'opened', url: 'https://example.invalid/pr/3' }; } }),
    { status: 'opened', codex: false, url: 'https://example.invalid/pr/3' });
});

// Codex 13.11 on #462: the identity fix was only tested against a fake git. This commits with the
// exact arguments in a real repository whose git has no user name or email at all.
test('the batch commit works in a real git with no configured identity', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-git-'));
  const home = mkdtempSync(join(tmpdir(), 'copy-home-'));
  // useConfigOnly: git may not guess a name from the machine, as on the ops clone where it failed.
  writeFileSync(join(home, 'gitconfig'), '[user]\n\tuseConfigOnly = true\n');
  const env = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(home, 'gitconfig') };
  const git = args => execFileSync('/usr/bin/git', args, { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init', '-q']);
  writeFileSync(join(dir, 'f.txt'), 'x\n');
  git(['add', 'f.txt']);
  assert.throws(() => git(['commit', '-q', '-m', 'plain']), /identity|empty ident|user\.email|Please tell me who you are/i, 'this git really has no identity');
  git(commitArgs('2026-11-13'));
  assert.equal(git(['log', '-1', '--format=%an <%ae>']).trim(), 'la-lanh-agent <la-lanh-agent@users.noreply.github.com>');
});

// 16.11.2026: the batch approved Daily direct headlines whose roast pairs in voice.py are keyed by
// the old text; the API refused to load and the loop stayed red all day.
test('16.11: Daily direct headlines are never sent to or approved by the copy batch; the failure says why', () => {
  const reg = { entries: [
    { id: 'daily.headline.synthetic-key.01', category: 'reading', status: 'pending', text: 'Câu tiêu đề thử.' },
    { id: 'daily.action.synthetic-key.01', category: 'reading', status: 'pending', text: 'Câu việc làm thử.' },
    { id: 'daily.bundle.synthetic-key.01.headline', category: 'reading', status: 'pending', text: 'Câu gói thử.' },
  ] };
  assert.deepEqual(selectPending(reg).map(e => e.id), ['daily.action.synthetic-key.01', 'daily.bundle.synthetic-key.01.headline']);
  const next = applyDecisions(reg, reg.entries.map(e => ({ id: e.id, decision: 'approve' })), '2026-11-16');
  assert.deepEqual(next.entries.map(e => e.status), ['pending', 'approved', 'approved'], 'a direct headline stays pending even if a decision approves it');
  assert.equal(codeCoupled('daily.headline.x.02'), true);
  assert.equal(codeCoupled('daily.action.x.02'), false);
  const error = Object.assign(new Error('Command failed: uv run python -m scripts.fallback_approval\nUsing CPython 3.13.13\nTraceback (most recent call last):\n  File "voice.py", line 599, in _validate_catalog\nValueError: Roast headlines for synthetic-key must cover every direct headline'), { stderr: '' });
  assert.equal(failReason(error), 'Command failed: uv run python -m scripts.fallback_approval — ValueError: Roast headlines for synthetic-key must cover every direct headline');
  assert.equal(failReason(new Error('gh: timeout')), 'gh: timeout');
});

// 19.11.2026 (Codex review of #685): loose Daily scenes rotate apart from the advice when a situation
// has no approved bundle, so a concrete scene met unrelated advice. Scenes ship only in whole bundles.
test('19.11: loose Daily scenes are never sent to or approved by the copy batch; bundle scenes are', () => {
  const reg = { entries: [
    { id: 'daily.scene.synthetic-key.01', category: 'reading', status: 'pending', text: 'Câu cảnh thử.' },
    { id: 'daily.action.synthetic-key.01', category: 'reading', status: 'pending', text: 'Câu việc thử.' },
    { id: 'daily.bundle.synthetic-key.01.scene', category: 'reading', status: 'pending', text: 'Câu cảnh trong gói thử.' },
  ] };
  assert.deepEqual(selectPending(reg).map(e => e.id), ['daily.action.synthetic-key.01', 'daily.bundle.synthetic-key.01.scene']);
  const next = applyDecisions(reg, reg.entries.map(e => ({ id: e.id, decision: 'approve' })), '2026-11-19');
  assert.deepEqual(next.entries.map(e => e.status), ['pending', 'approved', 'approved'], 'a loose scene stays pending even if a decision approves it');
  assert.equal(bundleOnly('daily.scene.x.02'), true);
  assert.equal(bundleOnly('daily.bundle.x.02.scene'), false);
});

// Research item 7 (owner 21.11.2026): the judge is calibrated with the owner's own decisions.
test('item 7: the judge prompt carries the owner\'s labelled examples; the batch writes the local judge log', async () => {
  const { calibrationExamples, standardExamples, standardDoc, agreement, renderAgreement, minLabels } = await import('./codex-copy-calibration.mjs');
  const { readFileSync } = await import('node:fs');
  const doc = readFileSync(join(import.meta.dirname, '..', standardDoc), 'utf8');
  for (const x of standardExamples) assert.ok(doc.includes(x.text), `the standard still holds "${x.text}"`);
  const withOwner = { ...registry, entries: [...registry.entries,
    { id: 'tarot.owner', category: 'reading', text: 'Câu thử chị duyệt.', status: 'approved', approver: 'owner' },
    { id: 'privacy.owner', category: 'privacy', text: 'Câu riêng tư thử.', status: 'approved', approver: 'owner' }] };
  const examples = calibrationExamples(withOwner);
  assert.ok(examples.some(x => x.text === 'Câu thử chị duyệt.'), 'a sentence the owner approved is an example');
  assert.ok(!examples.some(x => x.text === 'Câu riêng tư thử.'), 'owner-only groups stay out of the batch prompt');

  // The real batch path: the prompt Codex receives holds the examples, and the judge log gets one line per decision.
  const dir = mkdtempSync(join(tmpdir(), 'judge-'));
  const registryPath = join(dir, 'registry.json');
  writeFileSync(registryPath, JSON.stringify(registry));
  const judgeLog = join(dir, 'copy-judge-log.jsonl');
  const prompts = [];
  const run = (bin, args, opts) => {
    if (bin !== codexBin) throw new Error(`unexpected ${bin}`);
    prompts.push(opts.input);
    writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify({ decisions: [{ id: 'tarot.a', decision: 'reject', reason: 'khó hiểu' }, { id: 'tarot.b', decision: 'reject', reason: 'ẩn dụ' }] }));
    return '';
  };
  const result = main([], { run, out: { write: () => {} }, registryPath, judgeLog, at: { date: '2026-11-21', hour: 9, minute: 0 } });
  assert.equal(result.status, 'no-approvals');
  assert.match(prompts[0], /Ví dụ người duyệt đã chấm/);
  assert.match(prompts[0], /LOẠI: "Ý kiến đông người dễ nghe giống ý kiến đúng"/);
  const lines = readFileSync(judgeLog, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.deepEqual(lines.map(l => [l.id, l.decision, l.digest === digest(registry.entries.find(e => e.id === l.id).text)]), [['tarot.a', 'reject', true], ['tarot.b', 'reject', true]]);

  // Agreement: few labels give no percentage; enough labels give one.
  const few = agreement(lines, { entries: [{ ...registry.entries[0], status: 'approved', approver: 'owner' }] });
  assert.deepEqual([few.labels, few.agreed, few.share], [1, 0, null]);
  assert.match(renderAgreement(few), /chưa đủ nhãn \(1\/20/);
  const many = Array.from({ length: minLabels }, (_, i) => ({ id: `x.${i}`, category: 'reading', text: `Câu ${i}.`, status: 'approved', approver: 'owner' }));
  const log = many.map((e, i) => ({ id: e.id, digest: i < 15 ? digest(e.text) : digest('bản cũ'), decision: i < 12 ? 'approve' : i < 15 ? 'reject' : 'approve' }));
  const a = agreement(log, { entries: many });
  assert.deepEqual([a.labels, a.agreed, a.share, a.byKind['Codex chặt hơn chị'], a.byKind['chị duyệt câu khác câu Codex đã duyệt']], [20, 12, 60, 3, 5]);
  const agentEdit = agreement([{ id: 'x.0', digest: digest('bản cũ'), decision: 'approve' }], { entries: [{ ...many[0], approver: 'codex' }] });
  assert.equal(agentEdit.labels, 0, 'an agent edit after Codex is not the owner\'s label');
});

// #949 r1 (C4): a Codex limit kept until a later reset: the copy batch calls nothing.
test('a kept Codex limit stops the copy batch before Codex', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-limit-'));
  const agentsFile = join(dir, 'agents.json');
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() + 3600000 } }));
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  const calls = [];
  const result = main([], { run: (...args) => { calls.push(args); return ''; }, out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile });
  assert.equal(result.status, 'limited');
  assert.equal(calls.filter(c => c[0] === codexBin).length, 0);
});

// #949 r2 (N2, A1): through the real caller. The reset only in stderr is kept; a failed probe that
// is not a limit leaves Codex limited, so the batch does not call again at once.
test('copy batch: a limit reset found only in stderr is kept; a network failure keeps the probe backoff', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-n2-'));
  const agentsFile = join(dir, 'agents.json');
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  const opts = (run) => ({ run, out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile });
  // The reset must lie ahead of the real clock: a fixed date (it was 04.12.2026 07:35) turned this
  // test red for every PR once that moment passed. Codex prints Vietnam time (+07:00).
  const reset = new Date(Math.ceil((Date.now() + 2 * 86400000) / 60000) * 60000);
  const vn = new Date(reset.getTime() + 7 * 3600000);
  const h = vn.getUTCHours();
  const resetText = `${vn.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${vn.getUTCDate()}th, ${vn.getUTCFullYear()} ${h % 12 || 12}:${String(vn.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const resetIso = reset.toISOString();
  const fail = error => (bin, ...rest) => { if (bin === codexBin) throw error; return ''; };
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() - 1000 } }));
  assert.throws(() => main([], opts(fail(Object.assign(new Error('Command failed: codex exec'), { stdout: '', stderr: `ERROR: You have hit your usage limit. try again at ${resetText}` })))));
  assert.equal(JSON.parse(readFileSync(agentsFile, 'utf8')).codex.until, resetIso);
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() - 1000 } }));
  assert.throws(() => main([], opts(fail(Object.assign(new Error('connect ECONNREFUSED'), { stderr: '' })))));
  const after = JSON.parse(readFileSync(agentsFile, 'utf8')).codex;
  assert.equal(after.status, 'limited', 'not marked available by a failure');
  assert.ok(after.probedAtMs, 'the probe is noted, so the next call waits an hour');
});

// #949 r5 (count before call), through the real copy caller: the Codex run is counted in the day
// state before Codex starts. A busy or fenced writer means no Codex call; a failed call stays counted
// once; a limit gives its count back and keeps the cooldown.
test('copy batch: Codex is counted before the call; busy or fenced writer calls nothing; a failed call stays counted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-r5-'));
  const agentsFile = join(dir, 'agents.json');
  const lock = join(dir, 'writer.lock');
  const lease = join(dir, 'lease.json');
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  const runs = file => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).codexRuns ?? 0 : 0);
  const go = (name, run, extra = {}) => {
    const calls = [];
    const countPath = join(dir, `${name}.json`);
    const wrapped = (bin, ...rest) => { calls.push(bin); return run(bin, ...rest); };
    let result; let threw = null;
    try { result = main([], { run: wrapped, out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile, countPath, writer: { lock, lease, waitMs: 20 }, ...extra }); }
    catch (error) { threw = error; }
    return { result, threw, codexCalls: calls.filter(c => c === codexBin).length, runs: runs(countPath) };
  };
  const fail = error => bin => { if (bin === codexBin) throw error; return ''; };

  // Writer lock held by a live run: no call, no count, the reset probe is given back.
  writeFileSync(lock, `${process.pid} live-holder`);
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() - 1000 } }));
  const busy = go('busy', () => '');
  assert.equal(busy.result?.status, 'busy');
  assert.equal(busy.codexCalls, 0, 'busy writer: zero model calls');
  assert.equal(busy.runs, 0);
  const probe = JSON.parse(readFileSync(agentsFile, 'utf8')).codex;
  assert.equal(probe.probeId, undefined, 'the reserved reset probe is given back');
  assert.equal(probe.probedAtMs ?? null, null);
  rmSync(lock, { force: true });
  rmSync(agentsFile, { force: true });

  // Lease held by another coordinator epoch: fenced, no call, no count.
  writeFileSync(lease, JSON.stringify({ holder: 'codex', epoch: 2 }));
  const fenced = go('fenced', () => '', { epoch: 1 });
  assert.equal(fenced.result?.status, 'fenced');
  assert.equal(fenced.codexCalls, 0, 'fenced writer: zero model calls');
  assert.equal(fenced.runs, 0);

  // A call that failed (not a limit) was made: counted once.
  writeFileSync(lease, JSON.stringify({ holder: 'claude', epoch: 1 }));
  const failed = go('failed', fail(Object.assign(new Error('connect ECONNREFUSED'), { stderr: '' })), { epoch: 1 });
  assert.ok(failed.threw, 'the failure reaches the tick runner');
  assert.equal(failed.codexCalls, 1);
  assert.equal(failed.runs, 1, 'attempted failed model call is counted 1');

  // A limit answer: count taken back, cooldown kept.
  rmSync(agentsFile, { force: true });
  const limited = go('limited', fail(Object.assign(new Error('fail'), { stderr: 'You have hit your usage limit' })), { epoch: 1 });
  assert.ok(limited.threw);
  assert.equal(limited.codexCalls, 1);
  assert.equal(limited.runs, 0, 'a limit does not use a daily run');
  assert.equal(JSON.parse(readFileSync(agentsFile, 'utf8')).codex.status, 'limited', 'known-limit cooldown kept');

  // Through the tick runner a limit is "limited" (a known wait), not an error that spends an attempt.
  rmSync(agentsFile, { force: true });
  const calls = [];
  const viaTick = runCopyBatch({ epoch: 1, writer: { lock, lease, waitMs: 20 }, lock: () => () => {},
    run: progress => main([], { progress, run: bin => { calls.push(bin); if (bin === codexBin) throw Object.assign(new Error('fail'), { stderr: 'You have hit your usage limit' }); return ''; },
      out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile, countPath: join(dir, 'tick.json'), epoch: 1, writer: { lock, lease, waitMs: 20 } }) });
  assert.equal(viaTick.status, 'limited');
  assert.equal(calls.filter(c => c === codexBin).length, 1);
  assert.equal(runs(join(dir, 'tick.json')), 0);
});

// #949 r6 (result generation), through the real copy caller: the batch's Codex call is slow; a newer
// call hits the limit while it runs. The batch's late success must keep that limit, its reset and the
// probe; the next batch then makes no model call before the reset. Both orders, and probe recovery.
test('copy batch r6: a late success keeps a newer limit and its reset; no call before the reset; probe recovery', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-r6-gen-'));
  const agentsFile = join(dir, 'agents.json');
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  const reset = Date.now() + 5 * 3600000;
  const read = () => JSON.parse(readFileSync(agentsFile, 'utf8')).codex;
  const go = (name, during) => {
    let calls = 0;
    const run = (bin, args) => {
      if (bin !== codexBin) return '';
      calls++;
      during?.();
      writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify(decisions));
      return '';
    };
    const result = main(['--dry-run'], { run, out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile, countPath: join(dir, `${name}.json`), writer: { lock: join(dir, 'w.lock'), lease: join(dir, 'lease.json'), waitMs: 20 } });
    return { result, calls };
  };
  const newerLimit = () => {
    const other = reserveCall('codex', { path: agentsFile });
    noteCallResult('codex', { limited: true, reason: 'usage limit', untilMs: reset, slot: other, path: agentsFile });
  };
  // Order 1: the newer limit lands while the batch runs; the batch's success comes after it.
  const first = go('one', newerLimit);
  assert.equal(first.result.status, 'dry-run');
  assert.equal(first.calls, 1);
  assert.equal(read().status, 'limited', 'the late success does not clear the newer limit');
  assert.equal(read().untilMs, reset, 'its reset time stays');
  const held = go('held');
  assert.equal(held.result.status, 'limited');
  assert.equal(held.calls, 0, 'no model call before the reset');
  // Order 2: another call's success lands first, then a limit: the limit stands.
  rmSync(agentsFile, { force: true });
  const second = go('two', () => {
    const ok = reserveCall('codex', { path: agentsFile });
    noteCallResult('codex', { ok: true, slot: ok, path: agentsFile });
    newerLimit();
  });
  assert.equal(second.calls, 1);
  assert.equal(read().status, 'limited');
  assert.equal(read().untilMs, reset);
  // After the reset the batch is the one probe, and its own success brings Codex back.
  writeFileSync(agentsFile, JSON.stringify({ codex: { ...read(), untilMs: Date.now() - 1000 } }));
  const probe = go('probe', () => assert.ok(read().probeId, 'the batch holds the probe while it runs'));
  assert.equal(probe.calls, 1);
  assert.equal(read().status, 'available', 'normal probe recovery');
});

// #949 r6 (direct-copy-cap): the day cap is checked on the locked day state in the write that counts
// the run. A direct run stops at dayCap (80, or the owner's grant); a capped run makes no model call.
test('copy batch r6: the day cap holds in the locked count; grants raise it; a saved retry calls nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-r6-cap-'));
  const agentsFile = join(dir, 'agents.json');
  writeFileSync(join(dir, 'reg.json'), JSON.stringify(registry));
  const day = file => JSON.parse(readFileSync(file, 'utf8'));
  const go = (name, start, { count = applyOnce, savedFile = null, epoch = null, argv = ['--dry-run'] } = {}) => {
    const countPath = join(dir, `${name}.json`);
    if (start && !existsSync(countPath)) writeFileSync(countPath, JSON.stringify(start));
    let calls = 0;
    const run = (bin, args) => { if (bin !== codexBin) return ''; calls++; writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify(decisions)); return ''; };
    let result; let threw = null;
    try { result = main(argv, { run, out: { write() {} }, registryPath: join(dir, 'reg.json'), agentsFile, countPath, savedFile, at: { date: '2027-05-01' }, count, epoch, writer: { lock: join(dir, 'w.lock'), lease: join(dir, 'lease.json'), waitMs: 20 } }); }
    catch (error) { threw = error; }
    return { result, threw, calls, runs: day(countPath).codexRuns };
  };
  const at79 = go('c79', { codexRuns: 79 });
  assert.equal(at79.calls, 1);
  assert.equal(at79.runs, 80, '79 -> 80');
  const at80 = go('c79');
  assert.equal(at80.result.status, 'capped');
  assert.equal(at80.calls, 0, 'at 80: zero model calls');
  assert.equal(at80.runs, 80);
  const grant = { granted: 10, base: 80 };
  const g89 = go('g89', { codexRuns: 89, ownerExtraCodex: grant });
  assert.equal(g89.calls, 1);
  assert.equal(g89.runs, 90, 'grant: 89 -> 90');
  const g90 = go('g89');
  assert.equal(g90.result.status, 'capped');
  assert.equal(g90.calls, 0, 'at 90 with the grant: held');
  // The tick's batch (lease epoch) also keeps the audit's reserved run: 79 is its cap.
  writeFileSync(join(dir, 'lease.json'), JSON.stringify({ holder: 'claude', epoch: 1 }));
  const tick78 = go('tick78', { codexRuns: 78 }, { epoch: 1 });
  assert.equal(tick78.calls, 1);
  assert.equal(tick78.runs, 79);
  const tick = go('tick79', { codexRuns: 79 }, { epoch: 1 });
  assert.equal(tick.result.status, 'capped');
  assert.equal(tick.calls, 0);
  // Concurrent: another run reaches 80 after this run read the day but before its locked count.
  const racing = (path, ...rest) => { writeFileSync(path, JSON.stringify({ ...day(path), codexRuns: 80 })); return applyOnce(path, ...rest); };
  const race = go('race', { codexRuns: 79 }, { count: racing });
  assert.equal(race.result.status, 'capped', 'the cap is read inside the locked write');
  assert.equal(race.calls, 0);
  assert.equal(race.runs, 80, 'never 81');
  // Saved decisions: the retry publishes what Codex decided, with no new call and no count, even at the cap.
  const savedFile = join(dir, 'decisions-saved.json');
  const first = go('saved', { codexRuns: 79 }, { savedFile, argv: [] });
  assert.equal(first.calls, 1);
  assert.match(String(first.threw?.message), /integration snapshot/, 'publishing stops in the fixture, after saving');
  assert.ok(existsSync(savedFile));
  const retry = go('saved', null, { savedFile, argv: [] });
  assert.equal(retry.calls, 0, 'saved retry: no model call');
  assert.equal(retry.runs, 80, 'saved retry: no count');
  assert.notEqual(retry.result?.status, 'capped');
});

// #949 r6 (direct-copy-cap): a direct CLI run that may call Codex holds review.lock; busy means no run.
test('copy cli r6: a direct run (also --dry-run) takes review.lock; only --fake-codex skips it', () => {
  const seen = [];
  const run = argv => { seen.push(argv); return { status: 'ran' }; };
  let held = 0;
  const free = () => { held++; return () => { held--; }; };
  assert.equal(cli([], { lock: free, out: { write() {} }, run }).status, 'ran');
  assert.equal(held, 0, 'the lock is released');
  const busyOut = [];
  assert.equal(cli(['--dry-run'], { lock: () => null, out: { write: s => busyOut.push(s) }, run }).status, 'busy');
  assert.equal(seen.length, 1, 'busy: main is not run, so no model call');
  assert.match(busyOut.join(''), /review\.lock/);
  assert.equal(cli(['--fake-codex', 'x.json'], { lock: () => null, out: { write() {} }, run }).status, 'ran', 'a fake run needs no lock');
});

test('#693: the prompt names the Học red lines only when the batch holds a learn.* line', () => {
  const learn = { id: 'learn.tan-crush.01.mo-bai', category: 'learn', text: 'Câu thử L.', status: 'pending' };
  const plain = buildPrompt(selectPending(registry));
  assert.ok(!plain.includes(learnRedLinesDoc));
  assert.equal(hasLearnLine([learn]), true);
  assert.equal(hasLearnLine(selectPending(registry)), false);
  const withLearn = buildPrompt([...selectPending(registry), learn]);
  assert.ok(withLearn.includes(learnRedLinesDoc));
  assert.ok(withLearn.includes('lằn ranh đỏ'));
  // The file the prompt points at exists, so Codex can read it.
  assert.ok(existsSync(new URL(`../${learnRedLinesDoc}`, import.meta.url)));
});

// #1395: sentences that were approved, broke the ratchet or a content test and went back to pending are
// held. #1392 set 7 takeaways back to pending and the next batch approved the same 7 again.
test('#1395: a held sentence is neither sent nor approved until its text changes', () => {
  const reg = { version: 'copy-registry/v1', entries: [
    { id: 'tarot.a', category: 'reading', text: 'Câu thử A.', status: 'pending' },
    { id: 'tarot.b', category: 'reading', text: 'Câu thử B.', status: 'pending' },
  ] };
  const held = { 'tarot.a': { digest: digest('Câu thử A.'), reason: 'thử' } };
  assert.equal(isHeld(reg.entries[0], held), true);
  assert.equal(isHeld(reg.entries[1], held), false);
  assert.equal(isHeld({ ...reg.entries[0], text: 'Câu thử A, viết lại.' }, held), false, 'an edited text is no longer held');
  // Held through the committed file the batch really reads: write one for these ids.
  const dir = mkdtempSync(join(tmpdir(), 'held-'));
  try {
    const file = join(dir, 'held.json');
    writeFileSync(file, JSON.stringify({ held }));
    assert.deepEqual(readHeld(file), held);
    assert.deepEqual(readHeld(join(dir, 'missing.json')), {}, 'no file means nothing held');
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const decisionsAll = [{ id: 'tarot.a', decision: 'approve', reason: 'rõ' }, { id: 'tarot.b', decision: 'approve', reason: 'rõ' }];
  const next = applyDecisions(reg, decisionsAll, '2026-12-25', new Map([['tarot.a', digest('Câu thử A.')], ['tarot.b', digest('Câu thử B.')]]), held);
  assert.deepEqual(next.entries.map(e => e.status), ['pending', 'approved'], 'Codex saying yes does not release a hold');
});

// #1395 auto-1 (Codex P2): the test above never went through batchFor or main, so removing the filter
// from `unreviewed` left it green. These two drive the batch the way the loop does.
test('#1395: batchFor leaves a held sentence out, and takes it back once its text changes', () => {
  const reg = { version: 'copy-registry/v1', entries: [
    { id: 'tarot.a', category: 'reading', text: 'Câu thử A.', status: 'pending' },
    { id: 'tarot.b', category: 'reading', text: 'Câu thử B.', status: 'pending' },
  ] };
  const held = { 'tarot.a': { digest: digest('Câu thử A.'), reason: 'thử' } };
  assert.deepEqual(batchFor(reg, {}, held).map(e => e.id), ['tarot.b']);
  const edited = { ...reg, entries: reg.entries.map(e => e.id === 'tarot.a' ? { ...e, text: 'Câu thử A, viết lại.' } : e) };
  assert.deepEqual(batchFor(edited, {}, held).map(e => e.id).sort(), ['tarot.a', 'tarot.b'], 'changed text is no longer held');
  assert.deepEqual(batchFor(reg, {}, {}).map(e => e.id).sort(), ['tarot.a', 'tarot.b'], 'no hold, both go');
});

test('#1395: main never sends or approves a held sentence, and a rewritten one is approved again', () => {
  const dir = mkdtempSync(join(tmpdir(), 'copy-review-held-'));
  try {
    const reg = { version: 'copy-registry/v1', entries: [
      { id: 'tarot.a', category: 'reading', text: 'Câu thử A.', status: 'pending' },
      { id: 'tarot.b', category: 'reading', text: 'Câu thử B.', status: 'pending' },
    ] };
    const held = { 'tarot.a': { digest: digest('Câu thử A.'), reason: 'thử' } };
    const approveBoth = join(dir, 'both.json');
    writeFileSync(approveBoth, JSON.stringify({ decisions: [
      { id: 'tarot.a', decision: 'approve', reason: 'rõ' }, { id: 'tarot.b', decision: 'approve', reason: 'rõ' }] }));
    const approveB = join(dir, 'b.json');
    writeFileSync(approveB, JSON.stringify({ decisions: [{ id: 'tarot.b', decision: 'approve', reason: 'rõ' }] }));
    const go = (file, entries, extra = {}) => {
      writeFileSync(join(dir, 'reg.json'), JSON.stringify({ ...reg, entries }));
      return main(['--dry-run', '--fake-codex', file], { run: () => {}, out: { write() {} }, registryPath: join(dir, 'reg.json'), held, ...extra });
    };
    // The batch main builds has no tarot.a, so a decision on it is an unexpected id.
    assert.throws(() => go(approveBoth, reg.entries), /unexpected decision id: tarot\.a/);
    const result = go(approveB, reg.entries);
    assert.deepEqual(result.registry.entries.map(e => e.status), ['pending', 'approved']);
    // Rewritten text: the hold no longer fits, so it is sent and Codex can approve it.
    const rewritten = reg.entries.map(e => e.id === 'tarot.a' ? { ...e, text: 'Câu thử A, viết lại.' } : e);
    const again = go(approveBoth, rewritten);
    assert.deepEqual(again.registry.entries.map(e => e.status), ['approved', 'approved']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('#1395: the committed hold file lists only pending sentences whose text it was written for', () => {
  const file = JSON.parse(readFileSync(heldPath, 'utf8'));
  const registryFile = JSON.parse(readFileSync(new URL('../apps/api/app/domains/content/copy_registry.json', import.meta.url), 'utf8'));
  const byId = new Map(registryFile.entries.map(e => [e.id, e]));
  assert.ok(Object.keys(file.held).length > 0);
  for (const [id, hold] of Object.entries(file.held)) {
    const entry = byId.get(id);
    assert.ok(entry, `${id} is in the registry`);
    assert.equal(entry.status, 'pending', `${id} is held, so it must not be approved`);
    assert.equal(hold.digest, digest(entry.text), `${id}: the text changed, remove its hold`);
    assert.ok(String(hold.reason ?? '').length > 10, `${id} says why`);
  }
});
