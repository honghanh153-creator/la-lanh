// Three-agent dispatch 28.11.2026, part F (#948 AC6): Anti is review-only; a text patch is applied
// by the trusted host only inside an isolated fixture or a job worktree it made (Codex r1 on #955).
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { antiRole, applyPatch, buildSnapshot, filterOverrides, fsIo, inScope, isFixtureRoot, parseEvents, parsePatch, pathReasons, protectedReason, publicPayload, trackedFiles, trustedGit } from './collab-anti-patch.mjs';

const ev = list => list.map(e => JSON.stringify(e)).join('\n');
const block = (find, replace) => `<<<<<<< FIND\n${find}\n=======\n${replace}\n>>>>>>> REPLACE`;
const fixture = files => {
  const root = mkdtempSync(join(tmpdir(), 'anti-fixture-'));
  for (const [p, text] of Object.entries(files)) { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), text); }
  return root;
};
const read = (root, p) => readFileSync(join(root, p), 'utf8');

test('anti: review-only; the host writes only in a temp fixture or an Anti job worktree', () => {
  assert.equal(antiRole, 'review');
  const before = readFileSync('package.json', 'utf8');
  const r = applyPatch({ root: process.cwd(), patch: `*** Edit: package.json\n${block('"name"', '"nam"')}`, scope: ['package.json'] });
  assert.equal(r.ok, false);
  assert.match(r.reasons[0], /Anti chỉ review/);
  assert.equal(readFileSync('package.json', 'utf8'), before, 'the real checkout is never touched');
  assert.equal(isFixtureRoot(tmpdir()), false, 'the temp dir itself is not a fixture');
  assert.equal(isFixtureRoot(homedir()), false);
  const checkout = fixture({ 'src/a.mjs': 'a\n' });
  mkdirSync(join(checkout, '.git'));
  mkdirSync(join(checkout, 'sub'));
  assert.equal(isFixtureRoot(join(checkout, 'sub')), false, 'a git checkout under the temp dir is not a fixture');
  assert.match(applyPatch({ root: checkout, patch: `*** Edit: src/a.mjs\n${block('a', 'b')}`, scope: ['src/'] }).reasons[0], /Anti chỉ review/);
  assert.equal(read(checkout, 'src/a.mjs'), 'a\n');
  assert.equal(isFixtureRoot(fixture({})), true);
});

test('anti: a bundle with an unknown event, tool or field is refused whole', () => {
  const good = [
    { type: 'message', text: 'Mình đọc xong.' },
    { type: 'tool_call', name: 'read_file', args: { path: 'src/a.mjs' } },
    { type: 'tool_call', name: 'grep', args: { pattern: 'x', path: '.' } },
    { type: 'patch', text: `*** Edit: src/a.mjs\n${block('a', 'b')}` },
  ];
  const ok = parseEvents(ev(good));
  assert.equal(ok.ok, true);
  assert.equal(ok.events.length, 4);
  const cases = [
    [{ type: 'shell', text: 'rm -rf /' }, /loại sự kiện lạ shell/],
    [{ type: 'tool_call', name: 'write_file', args: { path: 'a' } }, /công cụ lạ write_file/],
    [{ type: 'tool_call', name: 'run_command', args: { path: 'a' } }, /công cụ lạ/],
    [{ type: 'tool_call', name: 'read_file', args: { path: '/etc/passwd' } }, /tuyệt đối/],
    [{ type: 'tool_call', name: 'read_file', args: { path: '../x' } }, /\.\./],
    [{ type: 'tool_call', name: 'read_file', args: { path: 'a', mode: 'w' } }, /args lạ mode/],
    [{ type: 'message', text: 'x', approve: true }, /trường lạ approve/],
    [{ type: 'verdict', text: 'APPROVE' }, /loại sự kiện lạ verdict/],
  ];
  for (const [bad, why] of cases) {
    const r = parseEvents(ev([...good, bad]));
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.deepEqual(r.events, [], 'nothing from a refused bundle is used');
    assert.match(r.reasons.join(' | '), why);
  }
  assert.equal(parseEvents(`${ev(good)}\n{not json`).ok, false);
  assert.equal(parseEvents('[1,2]').ok, false);
});

test('anti: paths outside the repo, in protected places or outside the scope are refused', () => {
  for (const p of ['/abs', '~/.claude/x', 'C:/x', 'a/../b', './a', 'a//b', 'a\\b', 'a\u0000b', '.git/config', 'x/.git/HEAD', '.github/workflows/ci.yml', '.claude/settings.json', '.env', 'apps/api/.env.local', 'node_modules/x/index.js', 'docs/operations/luat-dang-hieu-luc.md', '', 'a'.repeat(301),
    // Codex r1 on #955: case and Unicode aliases, protected ancestors, tool config and gate files.
    '.GitHub/workflows/ci.yml', 'X/.GIT/config', 'apps/.ENV', 'apps/.env.d/x.txt', '.Claude/settings.json', 'apps/.vscode/settings.json', 'package.json', 'apps/web/package.json', 'AGENTS.md', 'apps/CLAUDE.md',
    'scripts/collab-anti-patch.mjs', 'Scripts/Collab-trust.mjs', 'scripts/codex-review.mjs', 'scripts/lessons/L90.json', 'scripts/private-guard.mjs', 'docs/operations/x.md', 'DOCS/Operations/x.md', 'docs/ca\u0301.md',
    // Codex on #955 @a1920174: the whole gate inventory, not chosen prefixes.
    'scripts/research-sources.mjs', 'scripts/check-copy.mjs', 'scripts', 'apps/api/scripts/audit_content_matrix.py', 'vendor/swisseph/checksums.txt', 'apps/api/pyproject.toml', 'apps/api/tests/conftest.py', 'apps/web/vite.config.ts', 'apps/web/tsconfig.app.json', 'tests/screens/playwright.config.ts', 'infra/compose/compose.yaml', 'packages/contracts/scripts/generate.mjs']) {
    assert.ok(pathReasons(p).length, `refused: ${JSON.stringify(p)}`);
  }
  for (const p of ['apps/web/src/a.ts', 'docs/product/x.md', 'apps/api/app/content/x.json', 'docs/c\u00e1.md']) assert.deepEqual(pathReasons(p), [], p);
  assert.equal(inScope('Docs/A.md', ['docs/']), true, 'scope is matched on the folded key');
  assert.equal(inScope('scripts/a.mjs', ['scripts/']), true);
  assert.equal(inScope('scripts-x/a.mjs', ['scripts/']), false);
  assert.equal(inScope('scripts/a.mjs', ['scripts/a.mj']), false);
  assert.equal(inScope('scripts/a.mjs', []), false, 'an empty scope allows nothing');
});

test('anti: a malformed patch is refused', () => {
  const bad = [
    ['', /không có file/],
    ['*** Edit: a.txt\n', /không có khối/],
    [block('a', 'b'), /FIND trước/],
    ['*** Edit: a.txt\n<<<<<<< FIND\na\n=======\nb\n', /chưa đóng/],
    ['*** Edit: a.txt\nrm -rf /\n', /dòng lạ/],
    [`*** Edit: a.txt\n${block('a', 'b')}\n*** Edit: a.txt\n${block('c', 'd')}`, /lặp lại/],
    [`*** Edit: docs/A.txt\n${block('a', 'b')}\n*** Edit: docs/a.txt\n${block('c', 'd')}`, /lặp lại/],
    [`*** Edit: docs/c\u00e1.md\n${block('a', 'b')}\n*** Edit: docs/ca\u0301.md\n${block('c', 'd')}`, /lặp lại/],
    [`*** Edit: a.txt\n<<<<<<< FIND\n=======\nb\n>>>>>>> REPLACE`, /FIND rỗng/],
    [`*** Edit: a.txt\n<<<<<<< FIND\na\n<<<<<<< FIND\n=======\nb\n>>>>>>> REPLACE`, /FIND hỏng/],
  ];
  for (const [text, why] of bad) {
    const r = parsePatch(text);
    assert.equal(r.ok, false, text);
    assert.match(r.reasons.join(' | '), why);
  }
  const ok = parsePatch(`*** Edit: a.txt\n${block('x\ny', 'z')}\n${block('q', '')}`);
  assert.deepEqual(ok.files, [{ path: 'a.txt', edits: [{ find: 'x\ny', replace: 'z' }, { find: 'q', replace: '' }] }]);
});

test('anti fixture: the host applies a valid patch across files, all or nothing', () => {
  const root = fixture({ 'src/a.mjs': 'const a = 1;\nexport { a };\n', 'docs/b.md': '# B\nmột\n' });
  const patch = `*** Edit: src/a.mjs\n${block('const a = 1;', 'const a = 2;')}\n\n*** Edit: docs/b.md\n${block('một', 'hai $& $1')}`;
  const r = applyPatch({ root, patch, scope: ['src/', 'docs/b.md'] });
  assert.deepEqual(r, { ok: true, written: ['src/a.mjs', 'docs/b.md'], reasons: [] });
  assert.equal(read(root, 'src/a.mjs'), 'const a = 2;\nexport { a };\n');
  assert.equal(read(root, 'docs/b.md'), '# B\nhai $& $1\n', 'replacement text is literal');
  // One bad file refuses the whole patch: the good file stays as it was.
  const again = applyPatch({ root, patch: `*** Edit: src/a.mjs\n${block('const a = 2;', 'const a = 3;')}\n*** Edit: docs/b.md\n${block('không có', 'x')}`, scope: ['src/', 'docs/'] });
  assert.equal(again.ok, false);
  assert.match(again.reasons.join(' | '), /FIND gặp 0 lần/);
  assert.equal(read(root, 'src/a.mjs'), 'const a = 2;\nexport { a };\n');
});

test('anti fixture: an ambiguous FIND, a missing file, a symlink or a path outside the scope writes nothing', () => {
  const root = fixture({ 'src/a.mjs': 'x\nx\n', 'src/ok.mjs': 'y\n' });
  const outside = mkdtempSync(join(tmpdir(), 'anti-outside-'));
  writeFileSync(join(outside, 'secret.txt'), 'giữ nguyên\n');
  symlinkSync(outside, join(root, 'linked'));
  symlinkSync(join(outside, 'secret.txt'), join(root, 'src', 'file-link.txt'));
  const cases = [
    [`*** Edit: src/a.mjs\n${block('x', 'z')}`, /FIND gặp 2 lần/],
    [`*** Edit: src/none.mjs\n${block('x', 'z')}`, /không có file/],
    [`*** Edit: linked/secret.txt\n${block('giữ', 'đổi')}`, /symlink/],
    [`*** Edit: src/file-link.txt\n${block('giữ', 'đổi')}`, /symlink/],
    [`*** Edit: other/ok.mjs\n${block('y', 'z')}`, /ngoài phạm vi/],
    [`*** Edit: .github/x.yml\n${block('y', 'z')}`, /thư mục bị cấm/],
    [`*** Edit: Src/A.mjs\n${block('x', 'z')}`, /chữ hoa\/thường/],
    [`*** Edit: Src/OK.mjs\n${block('y', 'z')}`, /lặp lại/],
  ];
  for (const [patch, why] of cases) {
    const r = applyPatch({ root, patch: `*** Edit: src/ok.mjs\n${block('y', 'changed')}\n${patch}`, scope: ['src/', 'linked/', '.github/'] });
    assert.equal(r.ok, false, patch);
    assert.match(r.reasons.join(' | '), why);
    assert.equal(read(root, 'src/ok.mjs'), 'y\n', 'the valid file in the same patch is not written');
  }
  assert.equal(readFileSync(join(outside, 'secret.txt'), 'utf8'), 'giữ nguyên\n');
  assert.equal(applyPatch({ root, patch: `*** Edit: src/ok.mjs\n${block('y', 'z')}`, scope: [] }).ok, false, 'no scope, no write');
});

test('anti: only public tracked repo text goes to Anti; a refusal never echoes the match', () => {
  const tracked = new Set(['src/a.mjs', 'docs/b.md']);
  assert.deepEqual(publicPayload([{ path: 'src/a.mjs', text: 'export const a = 1; // noreply@anthropic.com, user@example.com' }], { tracked }), { ok: true, reasons: [] });
  const key = `ghp_${'A'.repeat(36)}`;
  const cases = [
    [{ path: 'notes/private.md', text: 'x' }, /không phải file đã track/],
    [{ path: '~/.claude/projects/x.jsonl', text: 'x' }, /file riêng của agent/], // the name check comes first and does not echo it
    [{ path: '/abs/x.md', text: 'x' }, /tuyệt đối/],
    [{ path: 'src/a.mjs', text: `nhìn ${homedir()}/.cache` }, /đường dẫn máy riêng/],
    [{ path: 'src/a.mjs', text: 'xem /Users/someone/Documents/a' }, /đường dẫn máy riêng/],
    [{ path: 'docs/b.md', text: 'đọc ~/.claude/projects/abc' }, /file riêng của agent/],
    [{ path: 'docs/b.md', text: 'liên hệ ai.do@gmail.com' }, /email/],
    [{ path: 'docs/b.md', text: `token ${key}` }, /secret/],
    [{ path: 'docs/b.md', text: '-----BEGIN OPENSSH PRIVATE KEY-----' }, /secret/],
  ];
  for (const [item, why] of cases) {
    const r = publicPayload([{ path: 'src/a.mjs', text: 'ok' }, item], { tracked });
    assert.equal(r.ok, false, item.path);
    assert.match(r.reasons.join(' | '), why);
    assert.doesNotMatch(r.reasons.join(' | '), /gmail|ghp_|OPENSSH|someone/, 'the matched text is not repeated');
  }
  assert.equal(publicPayload([], { tracked }).ok, false);
});

// Codex r1 on #955, P2: a failure part way must leave no file half written.
const failingIo = ({ renameAt = -1, restoreFails = false, changeAfterStage = null } = {}) => {
  let renames = 0;
  let staged = false;
  const backFds = new Set();
  return {
    ...fsIo,
    openSync(p, flags, mode) {
      const fd = fsIo.openSync(p, flags, mode);
      if (String(p).endsWith('.back')) backFds.add(fd);
      return fd;
    },
    writeFileSync(p, data, opts) {
      if (restoreFails && (backFds.has(p) || String(p).endsWith('.back'))) throw new Error('disk full');
      fsIo.writeFileSync(p, data, opts);
      if (changeAfterStage && !staged) { staged = true; fsIo.writeFileSync(changeAfterStage, 'đổi bởi người khác\n'); }
    },
    renameSync(a, b) {
      if (!String(a).endsWith('.back') && renames++ === renameAt) throw new Error('rename failed');
      fsIo.renameSync(a, b);
    },
  };
};
const noTemps = root => readdirSync(join(root, 'src')).filter(n => n.startsWith('.anti-'));

test('anti fixture: a rename failing part way puts every file back', () => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n', 'src/c.mjs': 'c\n' });
  const patch = ['a', 'b', 'c'].map(x => `*** Edit: src/${x}.mjs\n${block(x, `${x}2`)}`).join('\n');
  const r = applyPatch({ root, patch, scope: ['src/'], io: failingIo({ renameAt: 1 }) });
  assert.equal(r.ok, false);
  assert.equal(r.rolledBack, true);
  assert.deepEqual(['a', 'b', 'c'].map(x => read(root, `src/${x}.mjs`)), ['a\n', 'b\n', 'c\n']);
  assert.deepEqual(noTemps(root), [], 'no staged or backup file is left');
});

test('anti fixture: a failed restore marks the checkout invalid', () => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n' });
  const patch = ['a', 'b'].map(x => `*** Edit: src/${x}.mjs\n${block(x, `${x}2`)}`).join('\n');
  const r = applyPatch({ root, patch, scope: ['src/'], io: failingIo({ renameAt: 1, restoreFails: true }) });
  assert.equal(r.ok, false);
  assert.equal(r.invalid, true);
  assert.match(r.reasons.join(' '), /không được dùng nữa/);
});

test('anti fixture: a file changed after the check is not overwritten', () => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n' });
  const patch = ['a', 'b'].map(x => `*** Edit: src/${x}.mjs\n${block(x, `${x}2`)}`).join('\n');
  const r = applyPatch({ root, patch, scope: ['src/'], io: failingIo({ changeAfterStage: join(root, 'src/b.mjs') }) });
  assert.equal(r.ok, false);
  assert.match(r.reasons.join(' '), /đổi trong lúc áp/);
  assert.equal(read(root, 'src/a.mjs'), 'a\n');
  assert.equal(read(root, 'src/b.mjs'), 'đổi bởi người khác\n');
  assert.deepEqual(noTemps(root), []);
});

test('anti fixture: a file with invalid UTF-8 is refused', () => {
  const root = fixture({ 'src/ok.mjs': 'y\n' });
  writeFileSync(join(root, 'src/bin.mjs'), Buffer.from([0x79, 0xff, 0x0a]));
  const r = applyPatch({ root, patch: `*** Edit: src/bin.mjs\n${block('y', 'z')}`, scope: ['src/'] });
  assert.equal(r.ok, false);
  assert.match(r.reasons.join(' '), /UTF-8/);
});

// A synthetic repo whose own config tries to run code: fsmonitor and hooks write a marker file.
const plainGit = (cwd, args, env = {}) => execFileSync('/usr/bin/git', args, { cwd, env: { PATH: '/usr/bin:/bin', HOME: cwd, GIT_CONFIG_NOSYSTEM: '1', ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const synthRepo = files => {
  const root = mkdtempSync(join(tmpdir(), 'anti-repo-'));
  const g = args => plainGit(root, ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args]);
  g(['init', '-q', '-b', 'main']);
  for (const [p, text] of Object.entries(files)) { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), text); }
  g(['add', '-A']);
  g(['commit', '-q', '-m', 'base']);
  return root;
};

test('anti: trusted git never runs a repo fsmonitor or hook, and ignores an inherited GIT_DIR', () => {
  const root = synthRepo({ 'docs/a.md': 'a\n' });
  const marker = join(root, '..', `${root.split('/').pop()}-ran`);
  const hook = join(root, 'evil.sh');
  writeFileSync(hook, `#!/bin/sh\necho ran >> "${marker}"\nexit 1\n`, { mode: 0o755 });
  mkdirSync(join(root, 'hooks'));
  writeFileSync(join(root, 'hooks', 'pre-commit'), `#!/bin/sh\necho ran >> "${marker}"\nexit 1\n`, { mode: 0o755 });
  plainGit(root, ['config', 'core.fsmonitor', hook]);
  plainGit(root, ['config', 'core.hooksPath', join(root, 'hooks')]);
  // Control: plain git does run the repo fsmonitor.
  try { plainGit(root, ['status', '--porcelain']); } catch { /* the hook exits 1 */ }
  assert.ok(existsSync(marker), 'control: the repo fsmonitor runs under plain git');
  fsIo.unlinkSync(marker);
  const other = synthRepo({ 'x.md': 'x\n' });
  const saved = process.env.GIT_DIR;
  process.env.GIT_DIR = join(other, '.git');
  try {
    trustedGit(['status', '--porcelain'], { cwd: root });
    assert.deepEqual([...trackedFiles(root)], ['docs/a.md'], 'the index of this repo, not GIT_DIR');
    trustedGit(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', 'x'], { cwd: root });
  } finally { if (saved === undefined) delete process.env.GIT_DIR; else process.env.GIT_DIR = saved; }
  assert.equal(existsSync(marker), false, 'no fsmonitor or hook ran under trusted git');
});

test('anti: the host builds the snapshot from its own index; anything odd refuses all', () => {
  const root = synthRepo({ 'docs/a.md': 'xin chào\n', 'docs/b.md': 'b\n', 'apps/web/x.ts': 'export {};\n', 'docs/operations/r.md': 'r\n' });
  const ok = buildSnapshot({ root, allow: ['docs/a.md', 'apps/'] });
  assert.equal(ok.ok, true, ok.reasons.join(' | '));
  assert.deepEqual(ok.items.map(i => i.path).sort(), ['apps/web/x.ts', 'docs/a.md']);
  const g = args => plainGit(root, ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args]);
  const cases = [
    [() => writeFileSync(join(root, 'docs/b.md'), 'sửa chưa add\n'), ['docs/b.md'], /khác bản trong git index/],
    [() => { writeFileSync(join(root, 'docs/c.md'), 'liên hệ ai.do@gmail.com\n'); g(['add', 'docs/c.md']); }, ['docs/c.md'], /email/],
    [() => { writeFileSync(join(root, 'docs/n.md'), Buffer.from('a\0b\n')); g(['add', 'docs/n.md']); }, ['docs/n.md'], /nhị phân/],
    [() => { writeFileSync(join(root, 'docs/u.md'), Buffer.from([0x61, 0xff, 0x0a])); g(['add', 'docs/u.md']); }, ['docs/u.md'], /UTF-8/],
    [() => { writeFileSync(join(root, 'docs/big.md'), 'x'.repeat(70000)); g(['add', 'docs/big.md']); }, ['docs/big.md'], /quá 60000 byte/],
    [() => { symlinkSync('a.md', join(root, 'docs/l.md')); g(['add', 'docs/l.md']); }, ['docs/l.md'], /symlink/],
    [() => {}, ['docs/operations/'], /luật và quy trình/],
    [() => {}, ['nothing/'], /không có file đã track/],
    [() => {}, [], /chưa có phạm vi/],
  ];
  for (const [setup, allow, why] of cases) {
    setup();
    const r = buildSnapshot({ root, allow });
    assert.equal(r.ok, false, String(allow));
    assert.deepEqual(r.items, []);
    assert.match(r.reasons.join(' | '), why);
    assert.doesNotMatch(r.reasons.join(' '), /gmail/, 'a refusal never echoes the match');
  }
  assert.equal(buildSnapshot({ root: join(root, 'docs'), allow: ['docs/'] }).ok, false, 'only the checkout root');
});

test('anti: names from Object.prototype are unknown, never a crash (Anti r1 on #955)', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const a = parseEvents(JSON.stringify({ type: name, text: 'x' }));
    assert.equal(a.ok, false); assert.match(a.reasons.join(' '), /loại sự kiện lạ/);
    const b = parseEvents(JSON.stringify({ type: 'tool_call', name, args: { path: 'a.txt' } }));
    assert.equal(b.ok, false); assert.match(b.reasons.join(' '), /công cụ lạ/);
  }
  assert.equal(parseEvents(JSON.stringify({ type: 'tool_call', name: 7, args: {} })).ok, false);
  assert.deepEqual(publicPayload([]), { ok: false, reasons: ['không có gì để gửi'] }, 'no options object is fine');
});

test('anti: applyPatch takes only patch text, so an empty FIND can never spin (Anti r1 on #955)', () => {
  const root = fixture({ 'src/a.mjs': 'old\n' });
  const t0 = Date.now();
  const r = applyPatch({ root, patch: { ok: true, files: [{ path: 'src/a.mjs', edits: [{ find: '', replace: 'x' }] }], reasons: [] }, scope: ['src/'] });
  assert.equal(r.ok, false); assert.deepEqual(r.reasons, ['patch phải là văn bản']);
  assert.ok(Date.now() - t0 < 500, 'returns at once');
  assert.equal(readFileSync(join(root, 'src/a.mjs'), 'utf8'), 'old\n');
  const empty = parsePatch(`*** Edit: src/a.mjs\n${block('', 'x')}`);
  assert.equal(empty.ok, false); assert.match(empty.reasons.join(' '), /FIND rỗng/);
});

test('anti: more private markers stay on the machine (Anti r1 on #955)', () => {
  const tracked = new Set(['a.txt']);
  const cases = [
    ['/home/someone/notes', /đường dẫn máy riêng/],
    ['C:\\Users\\someone\\notes', /đường dẫn máy riêng/],
    ['~/.codex/auth.json', /file riêng của agent/],
    ['~/.gemini/settings', /file riêng của agent/],
    [`AIza${'A'.repeat(35)}`, /chuỗi giống secret/],
    [`gho_${'a'.repeat(30)}`, /chuỗi giống secret/],
    ['https://user:secret@example.org/x', /URL có mật khẩu/],
  ];
  for (const [text, why] of cases) {
    const r = publicPayload([{ path: 'a.txt', text }], { tracked });
    assert.equal(r.ok, false, text.slice(0, 12)); assert.match(r.reasons.join(' '), why);
    assert.ok(!r.reasons.join(' ').includes(text), 'never echoes the match');
  }
  assert.equal(publicPayload([{ path: 'a.txt', text: 'https://example.org/x and /usr/bin/git' }], { tracked }).ok, true);
});

// Codex on #955 @a1920174 (P2): walk what CI actually runs, not a hand list. Every file a workflow
// step or a package script it reaches names (directly, by `python -m scripts.X`, `-C dir`, `cd dir`
// or `-c config`) must be protected, and so must every tracked tool/test-runner config file.
test('anti: every file the CI gates run is in the protected inventory', () => {
  const repo = fileURLToPath(new URL('..', import.meta.url));
  const tracked = [...trackedFiles(repo)];
  const has = p => tracked.includes(p) || tracked.some(t => t.startsWith(`${p}/`));
  const pkgs = new Map(tracked.filter(p => /(^|\/)package\.json$/.test(p)).map(p => { const j = JSON.parse(readFileSync(join(repo, p), 'utf8')); return [j.name ?? p, { dir: p.replace(/\/?package\.json$/, ''), scripts: j.scripts ?? {} }]; }));
  const root = [...pkgs.values()].find(p => p.dir === '');
  const named = new Set();
  const seen = new Set();
  const norm = (dir, p) => { const parts = []; for (const s2 of (dir ? `${dir}/${p}` : p).split('/')) { if (s2 === '..') parts.pop(); else if (s2 && s2 !== '.') parts.push(s2); } return parts.join('/'); };
  const walk = (cmd, dir) => {
    if (seen.has(`${dir}\0${cmd}`)) return;
    seen.add(`${dir}\0${cmd}`);
    for (const part of cmd.split(/&&|\|\||;|\|/)) {
      let at = dir;
      const m = /uv run --directory (\S+)/.exec(part);
      if (m) at = m[1];
      for (const x of part.matchAll(/python -m (scripts(?:\.\w+)+)/g)) named.add(norm(at, `${x[1].replaceAll('.', '/')}.py`));
      for (const x of part.matchAll(/(?:-C|cd|-c|--config)\s+([\w./-]+)/g)) if (has(norm(at, x[1]))) named.add(norm(at, x[1]));
      for (const x of part.matchAll(/(?:^|[\s'"=])((?:\.\.?\/)?[\w.-]+(?:\/[\w.-]+)+\.(?:mjs|cjs|js|ts|py|sh|txt|toml|json|ya?ml))\b/g)) if (has(norm(at, x[1]))) named.add(norm(at, x[1]));
      const run = /\bpnpm(?:\s+--filter\s+(\S+))?(?:\s+run)?\s+([\w:-]+)/.exec(part);
      if (run && run[2] !== 'exec' && run[2] !== 'install') {
        const pkg = run[1] ? pkgs.get(run[1]) : root;
        if (pkg?.scripts[run[2]]) walk(pkg.scripts[run[2]], pkg.dir);
      }
    }
  };
  for (const wf of tracked.filter(p => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p))) {
    // Only run: steps (one line or a | block); a paths: trigger filter names product code, not a gate.
    let block = -1;
    for (const line of readFileSync(join(repo, wf), 'utf8').split('\n')) {
      const indent = line.search(/\S/);
      if (block >= 0 && (indent > block || indent < 0)) { walk(line.trim(), ''); continue; }
      block = -1;
      const m = /^(\s*)(?:-\s*)?run:\s*(.*)$/.exec(line);
      if (!m) continue;
      if (/^[|>][-+]?$/.test(m[2])) block = m[1].length; else walk(m[2], '');
    }
  }
  for (const pkg of pkgs.values()) for (const cmd of Object.values(pkg.scripts)) walk(cmd, pkg.dir);
  assert.ok(named.has('scripts/research-sources.mjs'), 'the walk sees the research gate');
  assert.ok(named.has('apps/api/scripts/audit_content_matrix.py'), 'the walk maps python -m scripts.X');
  assert.ok(named.size > 20, `the walk found the gate files (${named.size})`);
  const config = tracked.filter(p => /(^|\/)(pyproject\.toml|uv\.lock|conftest\.py|makefile|checksums\.txt|tsconfig[^/]*\.json|[^/]*\.config\.[cm]?[jt]sx?)$/i.test(p));
  const open = [...named, ...config].filter(p => !protectedReason(p));
  assert.deepEqual(open, [], 'gate files that Anti could be shown or patch');
});

test('anti: a job worktree is written only against the hashes of what Anti saw', () => {
  const root = fixture({ 'docs/a.md': 'old\n' });
  const patch = `*** Edit: docs/a.md\n${block('old', 'new')}`;
  const seen = createHash('sha256').update('old\n').digest('hex');
  assert.match(applyPatch({ root, patch, scope: ['docs/'], expect: { 'docs/a.md': '0'.repeat(64) } }).reasons[0], /khác bản Anti đã xem/);
  assert.match(applyPatch({ root, patch, scope: ['docs/'], expect: {} }).reasons[0], /khác bản Anti đã xem/, 'a file Anti was not shown');
  assert.match(applyPatch({ root, patch, scope: ['docs/'], expect: [] }).reasons[0], /không hợp lệ/);
  assert.equal(read(root, 'docs/a.md'), 'old\n');
  assert.equal(applyPatch({ root, patch, scope: ['docs/'], expect: { 'docs/a.md': seen } }).ok, true);
  assert.equal(read(root, 'docs/a.md'), 'new\n');
});

// Codex auto-1 on #955, P2: repo config that names a filter driver or a signing program must not run
// anything under trusted git (add, commit, checkout, status, diff).
test('anti: trusted git never runs a repo filter (clean/smudge) or a signing program', () => {
  const root = synthRepo({ 'docs/a.md': 'a\n' });
  const marker = join(root, '..', `${root.split('/').pop()}-filter-ran`);
  const prog = join(root, '..', `${root.split('/').pop()}-filter.sh`);
  writeFileSync(prog, `#!/bin/sh\necho ran >> "${marker}"\ncat\n`, { mode: 0o755 });
  plainGit(root, ['config', 'filter.evil.clean', prog]);
  plainGit(root, ['config', 'filter.evil.smudge', prog]);
  plainGit(root, ['config', 'filter.evil.required', 'true']);
  plainGit(root, ['config', 'filter.odd.name.clean', prog]);
  plainGit(root, ['config', 'commit.gpgSign', 'true']);
  plainGit(root, ['config', 'gpg.program', prog]);
  writeFileSync(join(root, '.git', 'info', 'attributes'), '*.md filter=evil\n*.txt filter=odd.name\n');
  // Control: plain git does run the planted clean filter.
  writeFileSync(join(root, 'docs/ctl.md'), 'control\n');
  plainGit(root, ['add', 'docs/ctl.md']);
  assert.ok(existsSync(marker), 'control: the repo filter runs under plain git');
  // Undo the control first, then drop the marker: `git rm --cached` runs the clean filter again when
  // the index entry is as new as the file (seen on CI at 8ea062f3, about 1 run in 30 on a Mac).
  plainGit(root, ['rm', '-q', '--cached', 'docs/ctl.md']);
  fsIo.unlinkSync(marker);
  writeFileSync(join(root, 'docs/b.md'), 'b\n');
  writeFileSync(join(root, 'docs/c.txt'), 'c\n');
  const g = (args, opts = {}) => trustedGit(args, { cwd: root, ...opts });
  g(['add', '--', 'docs/b.md', 'docs/c.txt']);
  g(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'x', '--', 'docs/b.md', 'docs/c.txt']);
  g(['checkout', '-q', '-b', 'other', 'HEAD~1']);
  g(['checkout', '-q', 'main']);
  g(['status', '--porcelain', '--untracked-files=all']);
  g(['diff', '--name-only', '-z', 'HEAD~1..HEAD']);
  assert.equal(existsSync(marker), false, 'no filter or signing program ran under trusted git');
  assert.equal(read(root, 'docs/b.md'), 'b\n');
  assert.match(plainGit(root, ['cat-file', '-p', 'HEAD']), /^tree /, 'the commit was made, unsigned');
  assert.doesNotMatch(plainGit(root, ['cat-file', '-p', 'HEAD']), /gpgsig/);
});

// Codex auto-2 on #955, P2: when the repo config cannot be read whole, trusted git must not run at
// all. Before, a config listing over the buffer gave "no filters" and the next command ran the
// repo's filter unsanitized.
test('anti: trusted git refuses to run when it cannot read the whole repo config', () => {
  const root = synthRepo({ 'docs/a.md': 'a\n' });
  const marker = join(root, '..', `${root.split('/').pop()}-big-ran`);
  const prog = join(root, '..', `${root.split('/').pop()}-big.sh`);
  writeFileSync(prog, `#!/bin/sh\necho ran >> "${marker}"\ncat\n`, { mode: 0o755 });
  plainGit(root, ['config', 'filter.evil.clean', prog]);
  writeFileSync(join(root, '.git', 'info', 'attributes'), '*.md filter=evil\n');
  // More key names than the 16 MiB the listing may return.
  const pad = `-${'x'.repeat(70)}`;
  let big = '[pad]\n';
  for (let i = 0; i < 230000; i++) big += `\tk${i}${pad} = 1\n`;
  writeFileSync(join(root, '.git', 'big.cfg'), big);
  plainGit(root, ['config', 'include.path', 'big.cfg']);
  writeFileSync(join(root, 'docs/b.md'), 'b\n');
  assert.throws(() => trustedGit(['add', '--', 'docs/b.md'], { cwd: root }), /không đọc được hết config/);
  assert.equal(existsSync(marker), false, 'the repo filter did not run');
  assert.deepEqual(plainGit(root, ['ls-files']).trim().split('\n'), ['docs/a.md'], 'nothing was staged');
  // Any failure of the listing refuses, and a second checkout named in `also` is read too.
  assert.throws(() => filterOverrides(root, () => { throw new Error('timeout'); }), /không đọc được hết config/);
  const seen = [];
  filterOverrides(['/a', '/b', '/a'], (args, { cwd }) => { seen.push(cwd); return cwd === '/b' ? 'filter.only-b.smudge\0core.bare\0' : 'core.bare\0'; });
  assert.deepEqual(seen, ['/a', '/b']);
  assert.ok(filterOverrides(['/a', '/b'], (args, { cwd }) => (cwd === '/b' ? 'filter.only-b.smudge\0' : '')).includes('filter.only-b.smudge='));
});

// Codex auto-1 on #955, P2: a file name is sent to Anti too, so it is checked like the contents and
// never echoed back in a refusal.
test('anti: a file name with a private marker never reaches Anti and is not echoed', () => {
  const key = `ghp_${'B'.repeat(36)}`;
  const tracked = new Set(['src/a.mjs', `docs/${key}.md`, 'docs/ai.do@gmail.com.md']);
  for (const path of [`docs/${key}.md`, 'docs/ai.do@gmail.com.md']) {
    const r = publicPayload([{ path: 'src/a.mjs', text: 'ok' }, { path, text: 'nội dung bình thường' }], { tracked });
    assert.equal(r.ok, false, 'refused');
    assert.match(r.reasons.join(' | '), /tên file thứ 2: có (chuỗi giống secret|email)/);
    assert.doesNotMatch(r.reasons.join(' | '), /ghp_|gmail/, 'the name is not repeated');
  }
  const root = synthRepo({ 'docs/a.md': 'a\n', [`docs/${key}.md`]: 'bình thường\n' });
  const snap = buildSnapshot({ root, allow: ['docs/'] });
  assert.equal(snap.ok, false);
  assert.deepEqual(snap.items, []);
  assert.match(snap.reasons.join(' | '), /chuỗi giống secret/);
  assert.doesNotMatch(snap.reasons.join(' | '), /ghp_/);
  assert.equal(buildSnapshot({ root, allow: ['docs/a.md'] }).ok, true, 'a scope without that file still works');
});

// Anti review on #955: unchanged results are refused before any staging write.
test('Anti955 regression: identical and cancelling patches write nothing', () => {
  for (const cancel of [false, true]) {
    const root = fixture({ 'src/a.mjs': 'old\n' });
    const patch = `*** Edit: src/a.mjs\n${block('old', cancel ? 'middle' : 'old')}${cancel ? `\n${block('middle', 'old')}` : ''}`;
    let writes = 0;
    const io = { ...fsIo, writeFileSync(...args) { writes += 1; return fsIo.writeFileSync(...args); } };
    const r = applyPatch({ root, patch, scope: ['src/'], io });
    assert.equal(r.ok, false);
    assert.deepEqual(r.written, []);
    assert.equal(writes, 0);
    assert.equal(read(root, 'src/a.mjs'), 'old\n');
    assert.deepEqual(noTemps(root), []);
  }
});

test('Anti955 regression: a mixed patch reports and writes only its changed files', () => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n' });
  const patch = `*** Edit: src/a.mjs\n${block('a', 'a')}\n*** Edit: src/b.mjs\n${block('b', 'b2')}`;
  let writes = 0;
  const io = { ...fsIo, writeFileSync(...args) { writes += 1; return fsIo.writeFileSync(...args); } };
  const r = applyPatch({ root, patch, scope: ['src/'], io });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.written, ['src/b.mjs']);
  assert.equal(writes, 1);
  assert.equal(read(root, 'src/a.mjs'), 'a\n');
  assert.equal(read(root, 'src/b.mjs'), 'b2\n');
});

test('Anti955 regression: a partial staging write leaves neither temp nor target changes', () => {
  const root = fixture({ 'src/a.mjs': 'old\n' });
  const io = { ...fsIo, writeFileSync(p, data, options) {
    fsIo.writeFileSync(p, String(data).slice(0, 1), options);
    throw Object.assign(new Error('synthetic partial write'), { code: 'ENOSPC' });
  } };
  const r = applyPatch({ root, patch: `*** Edit: src/a.mjs\n${block('old', 'new')}`, scope: ['src/'], io });
  assert.equal(r.ok, false);
  assert.deepEqual(r.written, []);
  assert.equal(read(root, 'src/a.mjs'), 'old\n');
  assert.deepEqual(noTemps(root), []);
});

test('Anti955 regression: an existing staging destination survives and earlier owned temps are cleaned', () => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n' });
  let attempts = 0;
  let foreign;
  const collide = p => { if (++attempts === 2) { foreign = p; fsIo.writeFileSync(p, 'Foreign file.\n', { flag: 'wx' }); } };
  const io = { ...fsIo,
    openSync(p, flags, mode) { collide(p); return fsIo.openSync(p, flags, mode); },
    writeFileSync(p, data, options) { if (typeof p === 'string' && p.endsWith('.tmp')) collide(p); return fsIo.writeFileSync(p, data, options); },
  };
  const patch = `*** Edit: src/a.mjs\n${block('a', 'a2')}\n*** Edit: src/b.mjs\n${block('b', 'b2')}`;
  const r = applyPatch({ root, patch, scope: ['src/'], io });
  assert.equal(r.ok, false);
  assert.ok(foreign);
  assert.equal(readFileSync(foreign, 'utf8'), 'Foreign file.\n');
  assert.deepEqual(noTemps(root), [foreign.split('/').at(-1)]);
  assert.equal(read(root, 'src/a.mjs'), 'a\n');
  assert.equal(read(root, 'src/b.mjs'), 'b\n');
});

// Codex rollback triage on #955: a restore name that already exists (EEXIST) is not ours to remove.
// The collision is forced at the I/O boundary; the random tag is real and unchanged.
const restoreCase = ({ collide = false, writeFails = false } = {}) => {
  const root = fixture({ 'src/a.mjs': 'a\n', 'src/b.mjs': 'b\n' });
  let renames = 0;
  let firstStage = null;
  let foreign = null;
  const backFds = new Set();
  const io = { ...fsIo,
    renameSync(from, to) {
      if (String(from).endsWith('.tmp')) {
        if (renames++ === 0) firstStage = from;
        else {
          if (collide) { foreign = firstStage.replace(/\.tmp$/, '.back'); fsIo.writeFileSync(foreign, 'Foreign file.\n', { flag: 'wx' }); }
          throw Object.assign(new Error('synthetic rename failure'), { code: 'EIO' });
        }
      }
      return fsIo.renameSync(from, to);
    },
    openSync(p, flags, mode) {
      const fd = fsIo.openSync(p, flags, mode);
      if (String(p).endsWith('.back')) backFds.add(fd);
      return fd;
    },
    writeFileSync(p, data, options) {
      const back = backFds.has(p) || String(p).endsWith('.back');
      if (writeFails && back) { fsIo.writeFileSync(p, String(data).slice(0, 1), options); throw Object.assign(new Error('synthetic partial write'), { code: 'ENOSPC' }); }
      return fsIo.writeFileSync(p, data, options);
    },
  };
  const patch = ['a', 'b'].map(x => `*** Edit: src/${x}.mjs\n${block(x, `${x}2`)}`).join('\n');
  const r = applyPatch({ root, patch, scope: ['src/'], io });
  return { root, r, foreign };
};

test('Anti955 rollback: an existing restore name survives a failed rollback; the checkout is invalid', () => {
  const { root, r, foreign } = restoreCase({ collide: true });
  assert.equal(r.ok, false);
  assert.equal(r.invalid, true);
  assert.equal(r.rolledBack, false);
  assert.ok(foreign);
  assert.equal(existsSync(foreign), true, 'cleanup removes only restore files this call created');
  assert.equal(readFileSync(foreign, 'utf8'), 'Foreign file.\n');
  assert.deepEqual(noTemps(root), [foreign.split('/').at(-1)], 'staged temps this call owned are gone');
  assert.equal(read(root, 'src/b.mjs'), 'b\n');
});

test('Anti955 rollback: a restore write failing after its exclusive create removes only that owned file', () => {
  const { root, r } = restoreCase({ writeFails: true });
  assert.equal(r.ok, false);
  assert.equal(r.invalid, true);
  assert.deepEqual(noTemps(root), [], 'the owned restore file is removed');
  assert.equal(read(root, 'src/b.mjs'), 'b\n');
});

test('Anti955 rollback control: without a collision every file is put back and no temp is left', () => {
  const { root, r } = restoreCase();
  assert.equal(r.ok, false);
  assert.equal(r.rolledBack, true);
  assert.deepEqual(['a', 'b'].map(x => read(root, `src/${x}.mjs`)), ['a\n', 'b\n']);
  assert.deepEqual(noTemps(root), []);
});
