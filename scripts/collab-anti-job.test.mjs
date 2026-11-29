// One bounded Anti task run by the trusted host (Codex r1 on #955, P1). The transport is a fake;
// the repo is synthetic; nothing here talks to Antigravity or touches a real checkout.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { answerLimitMs, antiTaskBrief, checkAnswer, jobPath, maxBranchAttempts, openJob, readJob, stepJob, trailer } from './collab-anti-job.mjs';
import { fsIo, trustedGit } from './collab-anti-patch.mjs';

const plainGit = (cwd, args) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, env: { PATH: '/usr/bin:/bin', HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const setup = (files = { 'docs/product/a.md': 'Dòng cũ.\n', 'apps/web/src/b.ts': 'export const b = 1;\n' }) => {
  const repoRoot = mkdtempSync(join(tmpdir(), 'anti-job-repo-'));
  plainGit(repoRoot, ['init', '-q', '-b', 'main']);
  for (const [p, text] of Object.entries(files)) { mkdirSync(join(repoRoot, p, '..'), { recursive: true }); writeFileSync(join(repoRoot, p), text); }
  plainGit(repoRoot, ['add', '-A']);
  plainGit(repoRoot, ['commit', '-q', '-m', 'base']);
  const base = plainGit(repoRoot, ['rev-parse', 'HEAD']).trim();
  const home = mkdtempSync(join(tmpdir(), 'anti-job-home-'));
  return { repoRoot, base, home };
};
const uuid = '0123abcd-0123-4567-89ab-0123456789ab';
const fake = (answer = null) => {
  const t = { briefs: [], answer, start(brief) { t.briefs.push(brief); return uuid; }, read() { return t.answer; } };
  return t;
};
const ev = (...lines) => lines.map(l => JSON.stringify(l)).join('\n');
const patchEv = (path, find, replace) => ({ type: 'patch', text: `*** Edit: ${path}\n<<<<<<< FIND\n${find}\n=======\n${replace}\n>>>>>>> REPLACE` });
const opts = (s, transport, extra = {}) => ({ issue: 950, slug: 'copy-fix', scope: ['docs/product/'], task: 'Sửa câu trong a.md cho ngắn hơn.', base: s.base, repoRoot: s.repoRoot, transport, home: s.home, nowMs: 1000, ...extra });

test('anti job: no bridge on integration means blocked, nothing created', () => {
  const s = setup();
  const r = openJob(opts(s, null));
  assert.equal(r.status, 'blocked');
  assert.equal(existsSync(join(s.home, 'anti-jobs')), false);
});

test('anti job: a protected scope, a private task or a bad base is refused before any worktree', () => {
  const s = setup();
  const t = fake();
  for (const [extra, why] of [
    [{ scope: ['scripts/collab-merge.mjs'] }, /file cổng/],
    [{ scope: ['.github/'] }, /thư mục bị cấm/],
    [{ scope: [] }, /phạm vi/],
    [{ task: 'gửi cho ai.do@gmail.com' }, /email/],
    [{ base: 'main' }, /SHA đầy đủ/],
    [{ slug: 'Bad Slug' }, /slug/],
  ]) {
    const r = openJob(opts(s, t, extra));
    assert.equal(r.status, 'refused', JSON.stringify(extra));
    assert.match(r.reasons.join(' | '), why);
  }
  assert.equal(t.briefs.length, 0, 'Anti is never asked');
  assert.equal(existsSync(join(s.home, 'anti-jobs', '950-copy-fix')), false);
});

test('anti job: started → waiting → applied on its own branch; the main checkout is untouched', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  const r = openJob(opts(s, t));
  assert.equal(r.status, 'started', JSON.stringify(r));
  assert.deepEqual(r.files, ['docs/product/a.md']);
  assert.match(t.briefs[0], /Dòng cũ\./);
  assert.doesNotMatch(t.briefs[0], /export const b/, 'only files in scope go to Anti');
  assert.equal(openJob(opts(s, t, { slug: 'other' })).status, 'busy', 'one job at a time');
  assert.equal(stepJob({ transport: t, home: s.home, nowMs: 2000 }).status, 'waiting');
  t.answer = { done: true, text: ev({ type: 'message', text: 'Rút gọn câu.' }, patchEv('docs/product/a.md', 'Dòng cũ.', 'Dòng mới.')) };
  const done = stepJob({ transport: t, home: s.home, nowMs: 3000 });
  assert.equal(done.status, 'applied', JSON.stringify(done));
  assert.equal(done.branch, 'agent/anti/950-copy-fix');
  const dir = join(s.home, 'anti-jobs', '950-copy-fix');
  assert.equal(readFileSync(join(dir, 'docs/product/a.md'), 'utf8'), 'Dòng mới.\n');
  assert.match(trustedGit(['log', '-1', '--format=%B'], { cwd: dir }), new RegExp(trailer.replace(/[()]/g, '\\$&')));
  assert.equal(trustedGit(['rev-parse', 'HEAD~1'], { cwd: dir }).trim(), s.base);
  assert.equal(readFileSync(join(s.repoRoot, 'docs/product/a.md'), 'utf8'), 'Dòng cũ.\n', 'main checkout untouched');
  assert.equal(trustedGit(['status', '--porcelain'], { cwd: s.repoRoot }).trim(), '');
  assert.equal(stepJob({ transport: t, home: s.home, nowMs: 4000 }), null, 'a finished job is not stepped again');
});

// Codex auto-2 on #955, P2: a conditional include can define a filter driver only for linked
// worktrees, so the main checkout's config does not show it. A tracked .gitattributes then selects
// it. The job worktree must be filled, staged and committed without that program ever running.
test('anti job: a filter that only a linked worktree\'s config defines never runs', () => {
  const s = setup({ 'docs/product/a.md': 'Dòng cũ.\n', '.gitattributes': '*.md filter=evil\n' });
  const marker = join(s.home, 'filter-ran');
  const prog = join(s.home, 'filter.sh');
  writeFileSync(prog, `#!/bin/sh\necho ran >> "${marker}"\ncat\n`, { mode: 0o755 });
  writeFileSync(join(s.repoRoot, '.git', 'linked.cfg'), `[filter "evil"]\n\tsmudge = ${prog}\n\tclean = ${prog}\n\trequired = true\n`);
  plainGit(s.repoRoot, ['config', 'includeIf.gitdir:**/worktrees/**.path', 'linked.cfg']);
  assert.doesNotMatch(plainGit(s.repoRoot, ['config', '--list', '--name-only']), /filter\.evil/, 'hidden from the main checkout');
  // Control: plain git runs the hidden filter while it fills a new worktree.
  const ctl = join(mkdtempSync(join(tmpdir(), 'anti-job-ctl-')), 'w');
  plainGit(s.repoRoot, ['worktree', 'add', '-q', '--detach', ctl, s.base]);
  assert.ok(existsSync(marker), 'control: the hidden filter runs under plain git');
  rmSync(ctl, { recursive: true, force: true });
  plainGit(s.repoRoot, ['worktree', 'prune']);
  rmSync(marker);
  const t = fake({ done: true, text: ev(patchEv('docs/product/a.md', 'Dòng cũ.', 'Dòng mới.')) });
  const r = openJob(opts(s, t));
  assert.equal(r.status, 'started', JSON.stringify(r));
  const dir = join(s.home, 'anti-jobs', '950-copy-fix');
  assert.equal(readFileSync(join(dir, 'docs/product/a.md'), 'utf8'), 'Dòng cũ.\n', 'the worktree has its files');
  const done = stepJob({ transport: t, home: s.home, nowMs: 2000 });
  assert.equal(done.status, 'applied', JSON.stringify(done));
  assert.equal(existsSync(marker), false, 'the hidden filter never ran (checkout, status, add, commit)');
  // Dropping a job removes its worktree, again without the filter.
  const t2 = fake({ done: true, text: 'not json' });
  assert.equal(openJob(opts(s, t2, { slug: 'second' })).status, 'started');
  assert.equal(stepJob({ transport: t2, home: s.home, nowMs: 2000 }).status, 'dropped');
  assert.equal(existsSync(join(s.home, 'anti-jobs', '950-second')), false);
  assert.equal(existsSync(marker), false, 'nor while a job was dropped');
});

test('anti job: tools, an unseen file, a bad answer or a timeout drop the job and its worktree', () => {
  for (const [answer, nowMs, why] of [
    [{ done: false, text: '', tools: ['run_command'] }, 2000, /công cụ/],
    [{ done: true, text: ev(patchEv('apps/web/src/b.ts', 'b = 1', 'b = 2')) }, 2000, /không được xem/],
    [{ done: true, text: ev({ type: 'tool_call', name: 'read_file', args: { path: 'docs/product/a.md' } }, patchEv('docs/product/a.md', 'Dòng cũ.', 'x')) }, 2000, /tool_call/],
    [{ done: true, text: ev({ type: 'message', text: 'không có patch' }) }, 2000, /đúng 1 patch/],
    [{ done: true, text: 'không phải JSON' }, 2000, /./],
    [{ done: false, text: '' }, 1000 + answerLimitMs + 1, /20 phút/],
  ]) {
    const s = setup();
    const t = fake(answer);
    assert.equal(openJob(opts(s, t)).status, 'started');
    const r = stepJob({ transport: t, home: s.home, nowMs });
    assert.equal(r.status, 'dropped', JSON.stringify(answer));
    assert.match(r.reasons.join(' | '), why);
    assert.equal(existsSync(join(s.home, 'anti-jobs', '950-copy-fix')), false, 'worktree removed');
    // Cleanup keeps the branch at the base (it never deletes one); the next attempt takes a new name.
    assert.equal(plainGit(s.repoRoot, ['rev-parse', 'agent/anti/950-copy-fix']).trim(), s.base, 'branch kept at the base');
    const next = openJob(opts(s, t));
    assert.equal(next.status, 'started', 'a dropped job does not block the next one');
    assert.equal(next.branch, 'agent/anti/950-copy-fix-r2');
  }
});

test('anti job: a write that cannot be undone marks the job invalid and keeps it out of use', () => {
  const s = setup({ 'docs/product/a.md': 'a\n', 'docs/product/b.md': 'b\n' });
  const t = fake({ done: true, text: ev({ type: 'patch', text: ['a', 'b'].map(x => `*** Edit: docs/product/${x}.md\n<<<<<<< FIND\n${x}\n=======\n${x}2\n>>>>>>> REPLACE`).join('\n') }) });
  assert.equal(openJob(opts(s, t)).status, 'started');
  let renames = 0;
  const io = { ...fsIo, renameSync(a, b) { if (renames++ === 1) throw new Error('fail'); fsIo.renameSync(a, b); }, writeFileSync(p, d, o) { if (String(p).endsWith('.back')) throw new Error('fail'); fsIo.writeFileSync(p, d, o); } };
  const r = stepJob({ transport: t, home: s.home, nowMs: 2000, io });
  assert.equal(r.status, 'invalid');
  assert.equal(JSON.parse(readFileSync(jobPath(s.home), 'utf8')).status, 'invalid');
  assert.equal(openJob(opts(s, t)).status, 'refused', 'the invalid worktree is never reused');
});

test('anti job: the brief and the answer check are text only', () => {
  const brief = antiTaskBrief({ issue: 1, task: 'x', items: [{ path: 'docs/a.md', text: 'nội dung' }] });
  assert.match(brief, /Không chạy lệnh/);
  assert.match(brief, /===== FILE docs\/a\.md =====/);
  assert.equal(checkAnswer(null, []).ok, false);
  assert.equal(checkAnswer({ done: true, text: ev(patchEv('docs/a.md', 'x', 'y')) }, ['docs/a.md']).ok, true);
});

// Codex on #955 @a1920174, P2 1: an answer shaped by Anti must not crash the trusted host.
test('anti job: an answer with inherited keys or wrong types is dropped, never thrown', () => {
  for (const answer of [
    { done: true, tools: 'x', text: '' },
    { done: true, text: ev({ type: 'constructor' }) },
    { done: true, text: ev({ type: 'tool_call', name: 'toString' }) },
    { done: true, text: 42 },
    null, 'x', [],
  ]) {
    let r;
    assert.doesNotThrow(() => { r = checkAnswer(answer, { shown: ['docs/product/a.md'] }); }, JSON.stringify(answer));
    assert.equal(r.ok, false, JSON.stringify(answer));
  }
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  t.answer = { done: true, text: ev({ type: 'constructor' }, { type: 'tool_call', name: 'hasOwnProperty' }) };
  let r;
  assert.doesNotThrow(() => { r = stepJob({ transport: t, home: s.home, nowMs: 2000 }); });
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.equal(existsSync(join(s.home, 'anti-jobs', '950-copy-fix')), false);
});

// P2 2: every file a CI gate runs is outside what Anti may be shown, not only scripts/collab-*.
test('anti job: a scope on any gate or tool-config file is refused before any worktree', () => {
  const s = setup({ 'docs/product/a.md': 'x\n', 'scripts/research-sources.mjs': 'x\n', 'apps/api/scripts/audit.py': 'x\n', 'apps/web/vite.config.ts': 'x\n' });
  const t = fake();
  for (const scope of [['scripts/research-sources.mjs'], ['scripts/'], ['apps/api/scripts/audit.py'], ['apps/web/vite.config.ts'], ['vendor/'], ['apps/api/pyproject.toml']]) {
    const r = openJob(opts(s, t, { scope }));
    assert.equal(r.status, 'refused', JSON.stringify(scope));
  }
  assert.equal(t.briefs.length, 0, 'Anti is never shown a gate file');
});

// P2 3: the patch lands only on the exact files and head Anti was shown.
test('anti job: a branch that moved after the snapshot drops the patch', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const dir = join(s.home, 'anti-jobs', '950-copy-fix');
  writeFileSync(join(dir, 'docs/product/a.md'), 'Dòng cũ.\nThêm.\n');
  plainGit(dir, ['commit', '-q', '-am', 'moved']);
  t.answer = { done: true, text: ev(patchEv('docs/product/a.md', 'Dòng cũ.', 'Dòng mới.')) };
  const r = stepJob({ transport: t, home: s.home, nowMs: 2000 });
  assert.equal(r.status, 'held-cleanup', JSON.stringify(r));
  assert.match(r.reasons.join(' | '), /head-moved/);
  assert.equal(existsSync(dir), true, 'the unexpected commit and worktree are preserved');
  assert.doesNotMatch(plainGit(s.repoRoot, ['log', '--all', '--format=%B']), new RegExp(trailer.replace(/[()]/g, '\\$&')), 'no Anti commit anywhere');
});

test('anti job: a file edited after the snapshot drops the patch (hash differs)', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const job = JSON.parse(readFileSync(jobPath(s.home), 'utf8'));
  assert.match(job.hashes['docs/product/a.md'], /^[0-9a-f]{64}$/, 'the job pins what Anti saw');
  writeFileSync(jobPath(s.home), JSON.stringify({ ...job, hashes: { 'docs/product/a.md': '0'.repeat(64) } }));
  t.answer = { done: true, text: ev(patchEv('docs/product/a.md', 'Dòng cũ.', 'Dòng mới.')) };
  const r = stepJob({ transport: t, home: s.home, nowMs: 2000 });
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.match(r.reasons.join(' | '), /khác bản Anti đã xem/);
});

// P2 4: one job lock across open and step, so a transport that re-enters cannot start a second job.
test('anti job: a re-entrant open or step while a job is opening is busy', () => {
  const s = setup();
  const inner = [];
  const t = fake({ done: false, text: '' });
  const start = t.start;
  t.start = brief => {
    inner.push(openJob(opts(s, fake(), { slug: 'other' })).status);
    inner.push(stepJob({ transport: t, home: s.home, nowMs: 1500 }).status);
    return start(brief);
  };
  const r = openJob(opts(s, t));
  assert.equal(r.status, 'started', JSON.stringify(r));
  assert.deepEqual(inner, ['busy', 'busy']);
  assert.equal(existsSync(join(s.home, 'anti-jobs', '950-other')), false);
  assert.equal(JSON.parse(readFileSync(jobPath(s.home), 'utf8')).status, 'asked', 'the first job state is intact');
});

test('anti job: a corrupt state file blocks open and step; a left-over opening is cleaned first', () => {
  const s = setup();
  mkdirSync(join(jobPath(s.home), '..'), { recursive: true });
  writeFileSync(jobPath(s.home), '{not json');
  assert.equal(openJob(opts(s, fake())).status, 'busy');
  assert.equal(stepJob({ transport: fake(), home: s.home, nowMs: 2000 }).status, 'busy');
  // A crash between "opening" and "asked" leaves a worktree; the next open removes it and starts.
  rmSync(jobPath(s.home));
  assert.equal(openJob(opts(s, fake({ done: false, text: '' }))).status, 'started');
  const left = JSON.parse(readFileSync(jobPath(s.home), 'utf8'));
  writeFileSync(jobPath(s.home), JSON.stringify({ ...left, status: 'opening' }));
  assert.equal(existsSync(left.dir), true);
  const t2 = fake({ done: false, text: '' });
  assert.equal(stepJob({ transport: t2, home: s.home, nowMs: 2000 }).status, 'dropped', 'step cleans a half-open job too');
  assert.equal(existsSync(left.dir), false, 'the left-over worktree is removed');
  writeFileSync(jobPath(s.home), JSON.stringify({ ...left, status: 'opening' }));
  plainGit(s.repoRoot, ['worktree', 'add', '-q', '-b', 'tmp-left', left.dir, s.base]);
  assert.equal(openJob(opts(s, t2, { slug: 'next' })).status, 'held-cleanup', 'the unexpected branch holds cleanup');
  assert.equal(existsSync(left.dir), true, 'the foreign worktree is preserved');
  assert.equal(t2.briefs.length, 0);
});

// Codex auto-1 on #955, P1: a branch that was there before the job (unpublished commits from an
// earlier job, or a person's work) survives every refusal and failure.
test('anti job: an existing agent/anti branch is refused and never deleted', () => {
  const s = setup();
  const branch = 'agent/anti/950-copy-fix';
  plainGit(s.repoRoot, ['branch', branch, s.base]);
  const scratch = mkdtempSync(join(tmpdir(), 'anti-job-wt-'));
  plainGit(s.repoRoot, ['worktree', 'add', '-q', join(scratch, 'w'), branch]);
  writeFileSync(join(scratch, 'w', 'docs/product/a.md'), 'Việc chưa đẩy.\n');
  plainGit(join(scratch, 'w'), ['commit', '-q', '-am', 'unpublished']);
  plainGit(s.repoRoot, ['worktree', 'remove', '--force', join(scratch, 'w')]);
  const tip = plainGit(s.repoRoot, ['rev-parse', branch]).trim();
  const t = fake();
  const r = openJob(opts(s, t));
  assert.equal(r.status, 'refused', JSON.stringify(r));
  assert.match(r.reasons.join(' | '), /đã có/);
  assert.equal(plainGit(s.repoRoot, ['rev-parse', branch]).trim(), tip, 'the branch and its commit survive');
  assert.equal(t.briefs.length, 0);
  // A race the pre-check misses: `git branch` itself refuses, and cleanup leaves the branch alone.
  const racing = (args, o) => (args[0] === 'rev-parse' && String(args.at(-1)).startsWith('refs/heads/') ? (() => { throw new Error('hidden'); })() : trustedGit(args, o));
  const r2 = openJob(opts(s, fake(), { git: racing }));
  assert.equal(r2.status, 'refused', JSON.stringify(r2));
  assert.equal(plainGit(s.repoRoot, ['rev-parse', branch]).trim(), tip, 'still there after the race');
  // A failed worktree add removes only the branch this attempt made.
  const failAdd = (args, o) => { if (args[0] === 'worktree' && args[1] === 'add') throw new Error('add failed'); return trustedGit(args, o); };
  const r3 = openJob(opts(s, fake(), { slug: 'fresh', git: failAdd }));
  assert.equal(r3.status, 'refused', JSON.stringify(r3));
  // Its worktree is gone; the branch is kept at the base (cleanup never deletes a branch).
  assert.equal(plainGit(s.repoRoot, ['rev-parse', '--verify', '-q', 'refs/heads/agent/anti/950-fresh']).trim(), s.base, 'the branch this attempt made stays at the base');
  assert.equal(plainGit(s.repoRoot, ['rev-parse', branch]).trim(), tip);
  // A recovered half-open record without `ownBranch` (or with a moved branch) keeps the branch.
  mkdirSync(join(jobPath(s.home), '..'), { recursive: true });
  writeFileSync(jobPath(s.home), JSON.stringify({ issue: 950, slug: 'copy-fix', base: s.base, branch, dir: join(s.home, 'anti-jobs', '950-copy-fix'), repoRoot: s.repoRoot, status: 'opening', ownBranch: true }));
  assert.equal(stepJob({ transport: fake(), home: s.home, nowMs: 2000 }).status, 'held-cleanup');
  assert.equal(plainGit(s.repoRoot, ['rev-parse', branch]).trim(), tip, 'a branch with commits past the base is kept');
});

test('anti job: a scope entry with a private marker is refused without echoing it', () => {
  const s = setup();
  const r = openJob(opts(s, fake(), { scope: ['docs/ai.do@gmail.com/'] }));
  assert.equal(r.status, 'refused');
  assert.match(r.reasons.join(' | '), /dữ liệu riêng/);
  assert.doesNotMatch(r.reasons.join(' | '), /gmail/);
});

// Cleanup preserves unexpected work instead of destroying it while refusing a patch.
for (const kind of ['tracked', 'untracked', 'ignored', 'moved-head', 'unreadable-status', 'remove-failed', 'unknown-owner']) {
  test(`anti job cleanup: ${kind} is held and preserved`, () => {
    const s = setup({ 'docs/product/a.md': 'Dòng cũ.\n', '.gitignore': '*.scratch\n' });
    const t = fake({ done: false, text: '' });
    assert.equal(openJob(opts(s, t)).status, 'started');
    const dir = join(s.home, 'anti-jobs', '950-copy-fix');
    let target = join(dir, 'docs/product/a.md');
    if (kind === 'tracked') writeFileSync(target, 'Uncommitted work.\n');
    if (kind === 'untracked' || kind === 'ignored') {
      target = join(dir, kind === 'ignored' ? 'saved.scratch' : 'saved.txt');
      writeFileSync(target, 'Untracked work.\n');
    }
    if (kind === 'moved-head') {
      writeFileSync(target, 'Unpublished commit.\n');
      plainGit(dir, ['commit', '-qam', 'unpublished']);
    }
    if (kind === 'unknown-owner') {
      const record = JSON.parse(readFileSync(jobPath(s.home), 'utf8'));
      writeFileSync(jobPath(s.home), JSON.stringify({ ...record, status: 'opening', ownBranch: false }));
    }
    const before = readFileSync(target, 'utf8');
    const tip = plainGit(dir, ['rev-parse', 'HEAD']).trim();
    const git = (args, options) => {
      if (kind === 'unreadable-status' && args[0] === 'status') throw new Error('synthetic inspection failure');
      if (kind === 'remove-failed' && args[0] === 'worktree' && args[1] === 'remove') throw new Error('synthetic removal failure');
      return trustedGit(args, options);
    };
    const result = stepJob({ transport: t, home: s.home, git, nowMs: 1000 + answerLimitMs + 1 });
    assert.equal(result.status, 'held-cleanup', JSON.stringify(result));
    assert.equal(readFileSync(target, 'utf8'), before, 'all work survives cleanup refusal');
    assert.equal(plainGit(s.repoRoot, ['rev-parse', 'agent/anti/950-copy-fix']).trim(), tip);
    assert.equal(JSON.parse(readFileSync(jobPath(s.home), 'utf8')).status, 'held-cleanup');
    const next = fake();
    assert.equal(openJob(opts(s, next, { slug: 'next' })).status, 'held-cleanup');
    assert.equal(next.briefs.length, 0, 'a held cleanup keeps its slot');
    assert.equal(stepJob({ transport: t, home: s.home, nowMs: 99999999 }).status, 'held-cleanup');
  });
}

test('anti job cleanup: an owned clean base still drops normally', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const result = stepJob({ transport: t, home: s.home, nowMs: 1000 + answerLimitMs + 1 });
  assert.equal(result.status, 'dropped', JSON.stringify(result));
  assert.equal(existsSync(join(s.home, 'anti-jobs', '950-copy-fix')), false);
  assert.equal(plainGit(s.repoRoot, ['rev-parse', '--verify', 'refs/heads/agent/anti/950-copy-fix']).trim(), s.base, 'the branch is kept at the base');
});

// A worktree lock held by another process holds cleanup; it never throws out of the cleanup.
test('anti job cleanup: a busy worktree lock is held, not crashed through', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const dir = join(s.home, 'anti-jobs', '950-copy-fix');
  let asked = 0;
  const busyLock = () => { asked += 1; return null; };
  const r = stepJob({ transport: t, home: s.home, nowMs: 1000 + answerLimitMs + 1, workspaceLock: busyLock });
  assert.equal(r.status, 'held-cleanup', JSON.stringify(r));
  assert.match(r.reasons.join(' | '), /cleanup-worktree-busy/);
  assert.equal(asked, 1);
  assert.equal(existsSync(dir), true, 'the worktree is kept');
  assert.equal(JSON.parse(readFileSync(jobPath(s.home), 'utf8')).status, 'held-cleanup');
});

// The branch stays while another worktree has it checked out, even at the base.
test('anti job cleanup: a branch checked out elsewhere is kept and its checkout still works', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const branch = 'agent/anti/950-copy-fix';
  plainGit(s.repoRoot, ['worktree', 'remove', join(s.home, 'anti-jobs', '950-copy-fix')]);
  const other = join(mkdtempSync(join(tmpdir(), 'anti-job-other-')), 'w');
  plainGit(s.repoRoot, ['worktree', 'add', '-q', other, branch]);
  writeFileSync(join(other, 'notes.txt'), 'Someone else works here.\n');
  const r = stepJob({ transport: t, home: s.home, nowMs: 1000 + answerLimitMs + 1 });
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.equal(plainGit(s.repoRoot, ['rev-parse', branch]).trim(), s.base);
  assert.equal(plainGit(other, ['rev-parse', 'HEAD']).trim(), s.base, 'the other checkout still resolves HEAD');
  assert.equal(readFileSync(join(other, 'notes.txt'), 'utf8'), 'Someone else works here.\n');
});

// An opener that stopped before it made its branch left nothing behind; the slot is freed.
test('anti job cleanup: an opening record that made nothing is dropped and the next job starts', () => {
  const s = setup();
  mkdirSync(join(jobPath(s.home), '..'), { recursive: true });
  writeFileSync(jobPath(s.home), JSON.stringify({ issue: 950, slug: 'early', base: s.base, branch: 'agent/anti/950-early', dir: join(s.home, 'anti-jobs', '950-early'), repoRoot: s.repoRoot, status: 'opening' }));
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  assert.equal(t.briefs.length, 1);
});

// Codex follow-up on #955 @1bd5f924, P2: Git cannot delete a ref only while no worktree uses it, so
// a checkout that starts after any "in use" check would lose its branch. Cleanup never deletes it.
test('anti job cleanup: a checkout that starts during cleanup keeps its branch and HEAD', () => {
  const s = setup();
  const t = fake({ done: false, text: '' });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const branch = 'agent/anti/950-copy-fix';
  const other = join(mkdtempSync(join(tmpdir(), 'anti-job-late-')), 'w');
  let removed = false;
  let late = false;
  const git = (args, o) => {
    // Once the job worktree is gone, someone checks the unchanged branch out right before the next
    // ref command, whatever that command is.
    if (removed && !late && (args[0] === 'update-ref' || args[0] === 'for-each-ref' || args[0] === 'branch')) {
      late = true;
      plainGit(s.repoRoot, ['worktree', 'add', '-q', other, branch]);
      writeFileSync(join(other, 'note.txt'), 'Late work.\n');
    }
    const out = trustedGit(args, o);
    if (args[0] === 'worktree' && args[1] === 'remove') removed = true;
    return out;
  };
  const r = stepJob({ transport: t, home: s.home, git, nowMs: 1000 + answerLimitMs + 1 });
  assert.equal(late, true, 'the late checkout happened inside cleanup');
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.equal(plainGit(s.repoRoot, ['rev-parse', '--verify', `refs/heads/${branch}`]).trim(), s.base, 'the branch survives');
  assert.equal(plainGit(other, ['rev-parse', 'HEAD']).trim(), s.base, 'the other checkout still resolves HEAD');
  assert.equal(readFileSync(join(other, 'note.txt'), 'utf8'), 'Late work.\n');
});

// Kept branches never block a retry: a leftover at this base or an older one is skipped for the next
// name and left as it is; one with commits past the base still refuses; the names run out cleanly.
test('anti job: a retry skips kept branches with no work past its base and never touches them', () => {
  const s = setup();
  const t = fake();
  const old = s.base;
  plainGit(s.repoRoot, ['branch', 'agent/anti/950-copy-fix', old]);
  writeFileSync(join(s.repoRoot, 'docs/product/a.md'), 'Dòng mới.\n');
  plainGit(s.repoRoot, ['commit', '-qam', 'newer base']);
  const base = plainGit(s.repoRoot, ['rev-parse', 'HEAD']).trim();
  plainGit(s.repoRoot, ['branch', 'agent/anti/950-copy-fix-r2', base]);
  const r = openJob(opts(s, t, { base }));
  assert.equal(r.status, 'started', JSON.stringify(r));
  assert.equal(r.branch, 'agent/anti/950-copy-fix-r3');
  assert.equal(plainGit(s.repoRoot, ['rev-parse', 'agent/anti/950-copy-fix']).trim(), old, 'the older leftover is untouched');
  assert.equal(plainGit(s.repoRoot, ['rev-parse', 'agent/anti/950-copy-fix-r2']).trim(), base, 'the leftover at the base is untouched');

  const s2 = setup();
  for (let i = 1; i <= maxBranchAttempts; i += 1) plainGit(s2.repoRoot, ['branch', `agent/anti/950-copy-fix${i > 1 ? `-r${i}` : ''}`, s2.base]);
  const full = openJob(opts(s2, fake()));
  assert.equal(full.status, 'refused', JSON.stringify(full));
  assert.match(full.reasons.join(' | '), /cần người dọn nhánh cũ/);
  assert.equal(existsSync(join(s2.home, 'anti-jobs', '950-copy-fix')), false);
});

// Anti review on #955: unknown states keep their record until a person inspects them.
for (const status of ['unknown', 'future-paused', '']) {
  test(`Anti955 regression: unknown state ${JSON.stringify(status)} stays unreadable and cannot be overwritten`, () => {
    const s = setup();
    const t = fake();
    assert.equal(openJob(opts(s, t)).status, 'started');
    const job = readJob(s.home);
    const saved = JSON.stringify({ ...job, status });
    writeFileSync(jobPath(s.home), saved);
    writeFileSync(join(job.dir, 'saved.txt'), 'Keep this work.\n');
    assert.deepEqual(readJob(s.home), { status: 'unreadable' });
    assert.equal(stepJob({ home: s.home, transport: t }).status, 'busy');
    assert.equal(openJob(opts(s, t, { issue: 951, slug: 'next' })).status, 'busy');
    assert.equal(readFileSync(jobPath(s.home), 'utf8'), saved);
    assert.equal(readFileSync(join(job.dir, 'saved.txt'), 'utf8'), 'Keep this work.\n');
    assert.equal(t.briefs.length, 1);
  });
}

for (const cancel of [false, true]) {
  test(`Anti955 regression: a ${cancel ? 'cancelling' : 'byte-identical'} answer drops cleanly and the same task can retry`, () => {
    const s = setup({ 'docs/product/a.md': 'old\n' });
    const p = patchEv('docs/product/a.md', 'old', cancel ? 'middle' : 'old');
    if (cancel) p.text += '\n<<<<<<< FIND\nmiddle\n=======\nold\n>>>>>>> REPLACE';
    const t = fake({ done: true, tools: [], text: ev(p) });
    assert.equal(openJob(opts(s, t)).status, 'started');
    const job = readJob(s.home);
    const r = stepJob({ home: s.home, transport: t, nowMs: 2000 });
    assert.equal(r.status, 'dropped', JSON.stringify(r));
    assert.equal(existsSync(job.dir), false);
    assert.equal(plainGit(s.repoRoot, ['rev-parse', job.branch]).trim(), s.base);
    assert.equal(readFileSync(join(s.repoRoot, 'docs/product/a.md'), 'utf8'), 'old\n');
    const retry = openJob(opts(s, t));
    assert.equal(retry.status, 'started');
    assert.equal(retry.branch, 'agent/anti/950-copy-fix-r2');
  });
}

test('Anti955 regression: a partially written staging file is removed before clean job cleanup', () => {
  const s = setup({ 'docs/product/a.md': 'old\n' });
  const t = fake({ done: true, tools: [], text: ev(patchEv('docs/product/a.md', 'old', 'new')) });
  assert.equal(openJob(opts(s, t)).status, 'started');
  const job = readJob(s.home);
  const io = { ...fsIo, writeFileSync(p, data, options) {
    fsIo.writeFileSync(p, String(data).slice(0, 1), options);
    throw Object.assign(new Error('synthetic disk full after creation'), { code: 'ENOSPC' });
  } };
  const r = stepJob({ home: s.home, transport: t, nowMs: 2000, io });
  assert.equal(r.status, 'dropped', JSON.stringify(r));
  assert.equal(existsSync(job.dir), false);
  assert.equal(readFileSync(join(s.repoRoot, 'docs/product/a.md'), 'utf8'), 'old\n');
  assert.equal(openJob(opts(s, t)).status, 'started');
});
