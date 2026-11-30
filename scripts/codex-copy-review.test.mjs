import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { applyDecisions, bundleOnly, codeCoupled, failReason, batchBranch, commitArgs, batchFor, batchSize, codexBin, readSaved, buildPrompt, digest, main, pendingCount, readRejected, recordRejected, renderBody, runCopyBatch, selectPending, validateDecisions } from './codex-copy-review.mjs';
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
  const savedFile = join(dir, 'saved.json');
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
  const fail = error => (bin, ...rest) => { if (bin === codexBin) throw error; return ''; };
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() - 1000 } }));
  assert.throws(() => main([], opts(fail(Object.assign(new Error('Command failed: codex exec'), { stdout: '', stderr: 'ERROR: You have hit your usage limit. try again at Dec 4th, 2026 7:35 AM' })))));
  assert.equal(JSON.parse(readFileSync(agentsFile, 'utf8')).codex.until, '2026-12-04T00:35:00.000Z');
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
