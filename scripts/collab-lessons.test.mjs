import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as lessons from './collab-lessons.mjs';
import { ciTestFiles, confirmClosed, lessonsLine, problems, readRegister, renderLessons, summarize, verify } from './collab-lessons.mjs';
import * as trust from './collab-trust.mjs';
import { asPosted } from './collab-test-post.mjs';

const sha = 'c'.repeat(40);
const N = 7;
// Since #456 a verdict counts only with a local receipt bound to its comment, as the scripted
// review path posts it.
const sealed = (verdict, createdAt) => asPosted(trust, { authorAssociation: 'OWNER', createdAt, body: `Review verdict: ${verdict} @ ${sha}\nReviewer: Codex\n${trust.verdictSeal({ head: sha, p2: 0, base: null, receipt: trust.signReceipt({ kind: 'verdict', pr: N, head: sha, base: null, result: verdict, p2: 0 }) })}` });
const approve = sealed('APPROVE', '2026-11-14T01:00:00Z');

function fixture() {
  const base = mkdtempSync(join(tmpdir(), 'lessons-test-'));
  mkdirSync(join(base, 'scripts'), { recursive: true });
  writeFileSync(join(base, 'scripts/x.test.mjs'), "test('retries a failed batch', () => {});\n// test('only a comment')\n");
  writeFileSync(join(base, 'scripts/x.mjs'), 'export const attempts = 3;\n');
  return base;
}
const done = extra => ({ id: 'L01', title: 'Thử lại lô lỗi', who: 'claude', due: '2026-11-15', status: 'done',
  test: { file: 'scripts/x.test.mjs', name: 'retries a failed batch' }, caller: { file: 'scripts/x.mjs', contains: 'attempts' }, closedBy: { pr: 7 }, ...extra });
const ci = new Set(['scripts/x.test.mjs']);

test('the real register is valid and every done lesson has its evidence in this checkout', () => {
  const reg = readRegister();
  assert.deepEqual(problems(reg), []);
  assert.ok(reg.lessons.length >= 12, 'the 12.11 agreement is carried over');
});

// lessons.lessonSource through the namespace, so the test fails on its assertions, not on a missing export.
const lessonSource = l => lessons.lessonSource?.(l);
test('L65: lessons in scripts/lessons/ and the old file form one register; a duplicate id or a misnamed file is a problem, and due dates and Codex-confirmed closes cover both', () => {
  const base = fixture();
  const old = join(base, 'scripts', 'collab-lessons.json');
  const dir = join(base, 'scripts', 'lessons');
  mkdirSync(dir);
  writeFileSync(old, JSON.stringify({ lessons: [{ id: 'L02', title: 'cũ', who: 'claude', due: '2026-11-12', status: 'open' }] }));
  writeFileSync(join(dir, 'L01.json'), JSON.stringify(done()));
  writeFileSync(join(dir, 'L03.json'), JSON.stringify({ id: 'L03', title: 'mới', who: 'claude', due: '2026-11-13', status: 'open' }));
  writeFileSync(join(dir, 'notes.txt'), 'not a lesson');
  const reg = readRegister(old, dir);
  assert.deepEqual(reg.lessons.map(l => l.id), ['L02', 'L01', 'L03'], 'the old file first, then the folder in name order');
  assert.deepEqual(reg.lessons.map(lessonSource), ['collab-lessons.json', 'lessons/L01.json', 'lessons/L03.json']);
  assert.deepEqual(problems(reg, { base, ciFiles: ci }), []);
  // Due dates and the Codex-confirmed close run over both sources.
  const cachePath = join(mkdtempSync(join(tmpdir(), 'lessons-cache-')), 'v.json');
  const notYet = verify(reg, { view: () => ({ number: N, state: 'OPEN', baseRefName: 'collab/integration', headRefOid: sha, comments: [] }), cachePath });
  const s = summarize(reg, { today: '2026-11-14', verified: notYet });
  assert.deepEqual({ overdue: s.overdue, unconfirmed: s.unconfirmed, done: s.done }, { overdue: ['L02', 'L03'], unconfirmed: ['L01'], done: 0 },
    'a folder lesson past its date is overdue like an old one; a folder lesson marked done without a merged, Codex-approved PR is not done');
  const ok = verify(reg, { view: () => ({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [approve] }), cachePath });
  assert.equal(summarize(reg, { today: '2026-11-14', verified: ok }).done, 1);
  // The same id in both places, or a file not named after its id, fails loudly.
  writeFileSync(join(dir, 'L02.json'), JSON.stringify({ id: 'L02', title: 'trùng', who: 'claude', due: '2026-11-30', status: 'open' }));
  writeFileSync(join(dir, 'L09.json'), JSON.stringify({ id: 'L04', title: 'sai tên', who: 'claude', due: '2026-11-30', status: 'open' }));
  const bad = problems(readRegister(old, dir), { base, ciFiles: ci });
  assert.ok(bad.includes('lesson L02: duplicate id (collab-lessons.json and lessons/L02.json)'), bad.join('; '));
  assert.ok(bad.includes('lesson L04: lessons/L09.json must be named lessons/L04.json'), bad.join('; '));
  writeFileSync(join(dir, 'L05.json'), '[]');
  assert.throws(() => readRegister(old, dir), /lessons\/L05\.json: must hold one lesson object/);
  writeFileSync(join(dir, 'L05.json'), '{');
  assert.throws(() => readRegister(old, dir), /lessons\/L05\.json:/);
  rmSync(base, { recursive: true, force: true });
  // The real checkout reads the folder too.
  assert.ok(readRegister().lessons.some(l => lessonSource(l) === 'lessons/L65.json'));
});

test('a lesson cannot be closed by editing the register', () => {
  const base = fixture();
  assert.deepEqual(problems({ lessons: [done()] }, { base, ciFiles: ci }), []);
  const cases = [
    [done({ test: undefined }), /without a regression test/],
    [done({ test: { file: 'scripts/missing.test.mjs', name: 'x' } }), /does not exist/],
    [done({ test: { file: 'scripts/x.test.mjs', name: 'only a comment' } }), /no test named/],
    [done({ caller: { file: 'scripts/x.mjs', contains: 'nowhere' } }), /does not contain/],
    [done({ caller: undefined }), /without a caller/],
    [done({ closedBy: undefined }), /without the PR/],
    [done({ due: undefined, status: 'open' }), /due date/],
    [done({ status: 'finished' }), /status must be/],
  ];
  for (const [lesson, pattern] of cases) assert.match(problems({ lessons: [lesson] }, { base, ciFiles: ci }).join('\n'), pattern);
  assert.match(problems({ lessons: [done()] }, { base, ciFiles: new Set() }).join('\n'), /not in pnpm collab:test/, 'a test CI never runs does not count');
  assert.match(problems({ lessons: [done(), done()] }, { base, ciFiles: ci }).join('\n'), /duplicate/);
});

test('only a PR merged into integration with a trusted Codex APPROVE confirms a lesson', () => {
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [approve] }), true);
  assert.equal(confirmClosed({ number: N, state: 'OPEN', baseRefName: 'collab/integration', headRefOid: sha, comments: [approve] }), false, 'not merged');
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'main', headRefOid: sha, comments: [approve] }), false, 'other base');
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [{ ...approve, authorAssociation: 'NONE' }] }), false, 'untrusted commenter');
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [{ ...approve, body: `Review verdict: APPROVE @ ${sha}` }] }), false, 'a hand-written verdict is not the Codex review');
  const unsigned = { ...approve, body: `Review verdict: APPROVE @ ${sha}\nReviewer: Codex\n<!-- la-lanh-agent codex-auto-review sha=${sha} -->` };
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [unsigned] }), false, 'an APPROVE without a receipt does not confirm');
  // Codex 13.11: an APPROVE of an older head, or one followed by REQUEST_CHANGES, does not close.
  const other = 'd'.repeat(40);
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: other, comments: [approve] }), false, 'APPROVE of another head');
  const later = sealed('REQUEST_CHANGES', '2026-11-14T02:00:00Z');
  assert.equal(confirmClosed({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [approve, later] }), false, 'the last verdict counts');
});

// L55 (#828): #456 and #496 merged before signed receipts existed, so L11 and L13 stayed
// "unconfirmed" and overdue every night although Codex had approved the merged head.
test('L55: a lesson PR merged before signed receipts is confirmed by the automatic APPROVE of its time', () => {
  const legacy = (verdict, createdAt) => ({ authorAssociation: 'OWNER', createdAt, body: `Review verdict: ${verdict} @ ${sha}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n<!-- la-lanh-agent codex-auto-review sha=${sha} p2=0 -->` });
  const merged = mergedAt => ({ number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, mergedAt });
  assert.equal(confirmClosed({ ...merged('2026-11-14T21:04:30Z'), comments: [legacy('APPROVE', '2026-11-14T21:04:00Z')] }), true, '#496 merged at 21:04Z on 14.11');
  assert.equal(confirmClosed({ ...merged('2026-11-14T21:04:30Z'), comments: [legacy('APPROVE', '2026-11-14T21:04:00Z'), legacy('REQUEST_CHANGES', '2026-11-14T21:04:10Z')] }), false, 'the last verdict at the merge decides');
  assert.equal(confirmClosed({ ...merged('2026-11-14T21:04:30Z'), comments: [{ ...legacy('APPROVE', '2026-11-14T21:04:00Z'), body: `Review verdict: APPROVE @ ${sha}` }] }), false, 'a hand-written verdict is not the Codex review');
  assert.equal(confirmClosed({ ...merged('2026-11-16T00:00:00Z'), comments: [legacy('APPROVE', '2026-11-15T23:59:00Z')] }), false, 'after #456 an unsigned APPROVE does not confirm');
});

test('overdue and unconfirmed lessons are reported, not hidden', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lessons-cache-'));
  const reg = { lessons: [
    done(),
    { id: 'L02', title: 'a', who: 'claude', due: '2026-11-12', status: 'open' },
    { id: 'L03', title: 'b', who: 'claude', due: '2026-11-20', status: 'open' },
    { id: 'L04', title: 'c', who: 'owner', status: 'waiting-owner' },
  ] };
  let views = 0;
  const cachePath = join(dir, 'v.json');
  const notYet = verify(reg, { view: () => { views += 1; return { number: N, state: 'OPEN', baseRefName: 'collab/integration', headRefOid: sha, comments: [] }; }, cachePath });
  const s = summarize(reg, { today: '2026-11-14', verified: notYet });
  assert.deepEqual({ done: s.done, open: s.open, owner: s.owner, overdue: s.overdue, unconfirmed: s.unconfirmed }, { done: 0, open: 3, owner: 1, overdue: ['L02'], unconfirmed: ['L01'] });
  const line = renderLessons(s);
  assert.match(line, /0\/4 đã chạy thật/);
  assert.match(line, /\*\*1 quá hạn\*\* \(L02\)/);
  assert.match(line, /chưa có bằng chứng merge \+ Codex duyệt: L01/);
  const ok = verify(reg, { view: () => { views += 1; return { number: N, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha, comments: [approve] }; }, cachePath });
  assert.equal(summarize(reg, { today: '2026-11-14', verified: ok }).done, 1);
  verify(reg, { view: () => { views += 1; throw new Error('no network'); }, cachePath });
  assert.equal(views, 2, 'a confirmed PR is read from GitHub once');
});

test('the board line never throws and says when the register is broken', () => {
  assert.match(lessonsLine({ register: () => { throw new Error('bad json'); } }), /chưa đo được \(bad json\)/);
  assert.match(lessonsLine({ register: () => ({ lessons: [{ id: 'X' }] }), online: false }), /sổ đang sai 1 chỗ/);
  assert.match(lessonsLine({ online: false }), /^Lời hứa sửa quy trình: /);
});

test('owner 14.11: a lesson the owner declined is neither done nor open, and keeps its risk in view', () => {
  const declined = extra => ({ id: 'L05', title: 'Người gác cổng riêng', who: 'owner', status: 'declined-owner', declined: { on: '2026-11-14', reason: 'owner không cài', risk: 'Claude vẫn tự merge được' }, ...extra });
  assert.deepEqual(problems({ lessons: [declined()] }, { base: fixture(), ciFiles: ci }), []);
  assert.deepEqual(problems({ lessons: [declined({ declined: { on: '2026-11-14', reason: 'owner không cài' } })] }, { base: fixture(), ciFiles: ci }), ['lesson L05: declined-owner needs the risk that stays']);
  assert.equal(problems({ lessons: [declined({ declined: undefined })] }, { base: fixture(), ciFiles: ci }).length, 3);
  const reg = { lessons: [declined(), { id: 'L06', title: 'b', who: 'claude', due: '2026-11-20', status: 'open' }] };
  const s = summarize(reg, { today: '2026-11-21', verified: {} });
  assert.deepEqual({ open: s.open, done: s.done, declined: s.declined, overdue: s.overdue }, { open: 1, done: 0, declined: ['L05'], overdue: ['L06'] });
  assert.match(renderLessons(s), /1 owner quyết không làm, rủi ro vẫn còn \(L05\)/);
});

// L128 (22:10 on 21.12): the 22:00 report said 11 overdue; L112 was due that same day and still open, so it is the 12th.
// The last report of a day is the 22:00 one, so a lesson due today and still open counts; one due tomorrow does not.
test('L128: an open lesson due today counts as overdue in the report line, one due tomorrow does not', () => {
  const reg = { lessons: [
    { id: 'L110', title: 'a', who: 'claude', due: '2026-12-20', status: 'open' },
    { id: 'L112', title: 'b', who: 'claude', due: '2026-12-21', status: 'open' },
    { id: 'L130', title: 'c', who: 'claude', due: '2026-12-22', status: 'open' },
  ] };
  const s = summarize(reg, { today: '2026-12-21', verified: {} });
  assert.deepEqual(s.overdue, ['L110', 'L112']);
  assert.match(renderLessons(s), /\*\*2 quá hạn\*\* \(L110, L112\)/);
});

test('the lessons test itself runs in CI', () => {
  assert.ok(ciTestFiles().has('scripts/collab-lessons.test.mjs'));
});

// L08 (Codex 14.11): a Playwright spec counts only through the chain CI runs, and only unskipped.
test('#661: an API pytest is accepted as a lesson test only when CI runs it, by its exact function name', () => {
  const pkg = JSON.parse(readFileSync(join(lessons.root, 'package.json'), 'utf8'));
  assert.ok(lessons.ciTestFiles(pkg).has('apps/api/tests/scripts/test_persona_runs.py'), 'the real chain: check -> api:test -> pytest -> tests');
  assert.deepEqual(lessons.pytestCiFiles({ scripts: { ...pkg.scripts, check: 'pnpm collab:test' } }), [], 'not run by pnpm check: not counted');
  assert.deepEqual(lessons.pytestCiFiles({ scripts: { ...pkg.scripts, 'api:test': 'uv run --directory apps/api pytest tests/daily' } }), [], 'a filtered api:test proves nothing');
  const base = mkdtempSync(join(tmpdir(), 'lessons-py-'));
  mkdirSync(join(base, 'apps/api/tests/scripts'), { recursive: true });
  writeFileSync(join(base, 'apps/api/pyproject.toml'), '[tool.pytest.ini_options]\naddopts = "-q --strict-markers"\ntestpaths = ["tests"]\n');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), 'def test_sim_uses_production_rotation() -> None:\n    assert True\n');
  writeFileSync(join(base, 'apps/api/caller.py'), 'daily_variety_from=PRODUCTION\n');
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), ['apps/api/tests/scripts/test_runs.py']);
  const lesson = name => ({ lessons: [{ id: 'L99', title: 't', who: 'claude', due: '2026-11-20', status: 'done',
    test: { file: 'apps/api/tests/scripts/test_runs.py', name }, caller: { file: 'apps/api/caller.py', contains: 'daily_variety_from' }, closedBy: { pr: 1 } }] });
  const ciFiles = lessons.ciTestFiles(pkg, { base });
  assert.deepEqual(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles }), []);
  assert.match(lessons.problems(lesson('test_sim_uses'), { base, ciFiles })[0], /no test named/, 'a prefix of a name is not the test');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), '# def test_sim_uses_production_rotation():\n');
  assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles })[0], /no test named/, 'a commented-out test does not count');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), '@pytest.mark.skip(reason="x")\ndef test_sim_uses_production_rotation() -> None:\n    pass\n');
  assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles })[0], /skipped or xfail/);
  writeFileSync(join(base, 'apps/api/pyproject.toml'), '[tool.pytest.ini_options]\naddopts = "-q --deselect tests/x"\ntestpaths = ["tests"]\n');
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), [], 'a config that can drop tests proves nothing');
  // #667: a filter as the first option, and markers that span lines.
  for (const opts of ['"-k other_test"', '"-m slow"', '"-q -m=slow"', '["-k", "x"]']) {
    writeFileSync(join(base, 'apps/api/pyproject.toml'), `[tool.pytest.ini_options]\naddopts = ${opts}\ntestpaths = ["tests"]\n`);
    assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), [], `addopts ${opts} can drop tests`);
  }
  writeFileSync(join(base, 'apps/api/pyproject.toml'), '[tool.pytest.ini_options]\naddopts = "-q --strict-markers"\ntestpaths = ["tests"]\n');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), '@pytest.mark.skipif(\n    not ENABLED,\n    reason="opt-in",\n)\ndef test_sim_uses_production_rotation() -> None:\n    pass\n');
  assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles })[0], /skipped or xfail/, 'a multiline skip decorator');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), 'pytestmark = [\n    pytest.mark.skipif(not ENABLED, reason="x"),\n]\n\n\ndef test_sim_uses_production_rotation() -> None:\n    pass\n');
  assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles })[0], /skipped or xfail/, 'a multiline module marker');
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), '@pytest.mark.parametrize(\n    "x", [1, 2],\n)\ndef test_sim_uses_production_rotation(x: int) -> None:\n    pass\n');
  assert.deepEqual(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles }), [], 'other multiline decorators are fine');

  // #672: the full TOML value and the full marker expressions are read by real parsers.
  const config = body => writeFileSync(join(base, 'apps/api/pyproject.toml'), `[tool.pytest.ini_options]\n${body}\ntestpaths = ["tests"]\n`);
  for (const opts of ['addopts = """\n-k other_test\n"""', 'addopts = [\n  "-q",\n  "-k", "x",\n]', 'addopts = "-q -kfoo"', 'addopts = "--deselect=tests/x"', 'addopts = "--lf"']) {
    config(opts);
    assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), [], `${opts} can drop tests`);
  }
  config('addopts = """\n-q\n--strict-markers\n"""');
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), ['apps/api/tests/scripts/test_runs.py'], 'a multiline addopts without filters is fine');
  config('addopts = "-q"\npython_functions = ["check_*"]');
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), [], 'a changed collection pattern proves nothing');
  config('addopts = "-q"');
  writeFileSync(join(base, 'apps/api/pytest.ini'), '[pytest]\naddopts = -k other\n');
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base }), [], 'pytest.ini overrides pyproject.toml');
  rmSync(join(base, 'apps/api/pytest.ini'));
  const skippedBy = (source, why) => {
    writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), source);
    assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles }).join(), /skipped or xfail/, why);
  };
  const fn = '\n\ndef test_sim_uses_production_rotation() -> None:\n    pass\n';
  skippedBy(`pytestmark = [\n    pytest.mark.parametrize("x", [1]),\n\n    pytest.mark.skip(reason="x"),\n]${fn}`, 'a blank line inside the module marker list');
  skippedBy(`pytestmark = [\n    # comment\n    pytest.mark.skip(reason="x"),\n]${fn}`, 'a comment inside the module marker list');
  skippedBy(`pytestmark = []\npytestmark = pytest.mark.skip(reason="x")${fn}`, 'a second pytestmark assignment');
  skippedBy(`pytestmark: list = []\npytestmark += [pytest.mark.xfail]${fn}`, 'an augmented pytestmark');
  skippedBy('@pytest.mark.skipif(\n    not ENABLED,\n\n    reason="opt-in",\n)\ndef test_sim_uses_production_rotation() -> None:\n    pass\n', 'a blank line inside a multiline skipif');
  skippedBy(`from pytest import mark\n\n@mark.xfail${fn}`, 'a mark imported from pytest');
  skippedBy(`if not ENABLED:\n    pytest.skip("off", allow_module_level=True)${fn}`, 'a module-level skip call');
  skippedBy('def test_sim_uses_production_rotation() -> None:\n    pytest.skip("later")\n', 'a skip call in the test');
  // Fail closed: no Python 3.11+ (or a failing scan) proves nothing.
  writeFileSync(join(base, 'apps/api/tests/scripts/test_runs.py'), fn.trimStart());
  assert.deepEqual(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles }), [], 'the clean test still passes');
  const none = () => null;
  assert.deepEqual(lessons.pytestCiFiles(pkg, { base, scan: none }), [], 'no scan: no pytest file counts');
  assert.match(lessons.problems(lesson('test_sim_uses_production_rotation'), { base, ciFiles, scan: none }).join(), /could not be checked/, 'no scan: the test proves nothing');
  assert.equal(lessons.findPython(['/nonexistent/python3']), null);
});

test('an e2e spec is accepted as a lesson test only when CI runs it, and rejected otherwise', () => {
  const pkg = JSON.parse(readFileSync(join(lessons.root, 'package.json'), 'utf8'));
  const files = lessons.ciTestFiles(pkg);
  assert.ok(files.has('apps/web/tests/e2e/kham-pha-portrait.spec.ts'), 'the real chain: check -> web:e2e -> playwright test -> tests/e2e');
  assert.ok(files.has('scripts/collab-lessons.test.mjs'));
  assert.deepEqual(lessons.playwrightCiFiles({ scripts: { ...pkg.scripts, check: 'pnpm collab:test' } }), [], 'not run by pnpm check: not counted');
  const base = mkdtempSync(join(tmpdir(), 'lessons-pw-'));
  mkdirSync(join(base, 'apps/web/tests/e2e'), { recursive: true });
  writeFileSync(join(base, 'apps/web/package.json'), JSON.stringify({ scripts: { e2e: 'playwright test' } }));
  writeFileSync(join(base, 'apps/web/playwright.config.ts'), 'export default { testDir: "./tests/e2e" };');
  writeFileSync(join(base, 'apps/web/tests/e2e/a.spec.ts'), 'test("works at 360px", async () => {});\n');
  assert.deepEqual(lessons.playwrightCiFiles(pkg, { base }), ['apps/web/tests/e2e/a.spec.ts']);
  writeFileSync(join(base, 'apps/web/playwright.config.ts'), 'export default { testDir: "./tests/e2e", testIgnore: "a.spec.ts" };');
  assert.deepEqual(lessons.playwrightCiFiles(pkg, { base }), [], 'a config that can drop specs proves nothing');
  writeFileSync(join(base, 'apps/web/playwright.config.ts'), 'export default { testDir: "./tests/e2e" };');
  const done = { lessons: [{ id: 'L99', title: 't', who: 'claude', due: '2026-11-20', status: 'done',
    test: { file: 'apps/web/tests/e2e/a.spec.ts', name: 'works at 360px' }, caller: { file: 'apps/web/playwright.config.ts', contains: 'tests/e2e' }, closedBy: { pr: 1 } }] };
  assert.deepEqual(lessons.problems(done, { base, ciFiles: lessons.ciTestFiles(pkg, { base }) }), []);
  const noE2e = { scripts: { ...pkg.scripts, check: 'pnpm collab:test' } };
  assert.match(lessons.problems(done, { base, ciFiles: lessons.ciTestFiles(noE2e, { base }) })[0], /CI never runs it/, 'a spec CI does not run is rejected');
  writeFileSync(join(base, 'apps/web/tests/e2e/a.spec.ts'), 'test.skip("works at 360px", async () => {});\ntest("works at 360px", async () => {});\n');
  assert.match(lessons.problems(done, { base, ciFiles: lessons.ciTestFiles(pkg, { base }) })[0], /skips, marks fixme or focuses a test/);
});

// L114 (#1270, 18.12.2026): after the weekly release the canonical runbook still named the previous
// build, schema and rollback target. Its "Current production" section must match the newest entry of
// the release history, so an operator following it in a recovery picks the right rollback anchor.
test('L114 (#1270): the runbook current-production section names the release, schema and rollback of the newest history entry', () => {
  const runbook = readFileSync(join(lessons.root, 'docs/operations/hetzner-supabase-release-runbook.md'), 'utf8');
  const history = readFileSync(join(lessons.root, 'docs/operations/lich-su-phat-hanh.md'), 'utf8');
  const section = /^## Current production — [\d-]+\n([\s\S]*?)(?=\n## )/m.exec(runbook)?.[1] ?? '';
  const entry = /^### [\d.]+ — [^\n]*`([0-9a-f]{12})`\n([\s\S]*?)(?=\n### |\n## |(?![\s\S]))/m.exec(history.slice(history.indexOf('## Đã phát hành')));
  assert.ok(section && entry, 'both documents have the section');
  const [, id, body] = entry;
  assert.match(section, new RegExp(`Release \`${id}\` is live`), 'the runbook names the newest released build');
  const schema = /→ `(\d{8}_\d{4})`/.exec(body)?.[1];
  assert.ok(schema, 'the history entry has a schema head');
  assert.ok(section.includes(`\`${schema}\``), `the runbook names schema head ${schema}`);
  const rollback = /Quay lại \| `la-lanh:([0-9a-f]{12})`/.exec(body)?.[1];
  assert.ok(rollback, 'the history entry has a rollback target');
  assert.ok(section.includes(`la-lanh:${rollback}`), `the runbook names rollback target ${rollback}`);
});
