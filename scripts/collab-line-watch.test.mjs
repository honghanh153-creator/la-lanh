import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { appendChannelLine, differingFiles, fixStallProblems, lineOf, lineProblems, lineWatch, lineWatchCheck, lineWatchProblems, makeRun, pendingFix, readLines } from './collab-line-watch.mjs';

const lines = [
  { id: 'L2', thread: 'khong-gio-sinh', branches: ['^l2-'], issues: [1116, 1117] },
  { id: 'L3', thread: 'nguoi-di-lam', branches: ['^l3-', 'nguoi-di-lam'], issues: [1118, 693] },
  { id: 'L7', thread: 'la-chon-goc', branches: ['^l7-'], issues: [1275] },
];
const NOW = Date.parse('2026-12-20T05:00:00Z');
const ago = minutes => new Date(NOW - minutes * 60000).toISOString();
const pr = (number, headRefName, extra = {}) => ({ number, headRefName, title: '', body: '', ...extra });
// What the remote looks like: merged PRs, open PRs, branches, and how far each branch is ahead of integration.
// `differing` is how many files of the branch differ in content from integration; unless a test says otherwise it equals `ahead`.
const remote = ({ merged = [], open = [], branches = [], ahead = {}, differing = {} } = {}) => ({ merged: () => merged, open: () => open, branches: () => branches, fixPrs: () => [], ahead: b => (b in ahead ? ahead[b] : 0), differing: b => (b in differing ? differing[b] : (b in ahead ? ahead[b] : 0)) });
const stoppedData = {
  merged: [pr(1280, 'agent/claude/l3-nguoi-di-lam-1', { mergedAt: ago(90) })],
  branches: ['agent/claude/l3-nguoi-di-lam-2'],
  ahead: { 'agent/claude/l3-nguoi-di-lam-2': 3 },
};
const stopped = remote(stoppedData);
const problems = (read, extra = {}) => lineProblems({ nowMs: NOW, lines, read, ...extra });

test('L121: a line with a merged PR, no open PR and an unmerged branch on the remote after 60 minutes is reported once per last merge', () => {
  const [p, ...rest] = problems(stopped);
  assert.equal(rest.length, 0);
  assert.equal(p.task, 'line-L3');
  assert.equal(p.episode, 'pr:1280');
  assert.match(p.message, /Line L3 \(nguoi-di-lam\) đứng/);
  assert.match(p.message, /#1280/);
  assert.match(p.message, /l3-nguoi-di-lam-2/);
  assert.match(p.fix, /không mở phiên/, 'it reports only: no session is opened, no app setting is changed');
  assert.doesNotMatch(`${p.message} ${p.fix}`, /\/Users|\/private|~\//, 'public text has no paths');
  // A newer PR of the line ends the episode: the next stop is a new alert.
  const newer = remote({ ...stoppedData, merged: [pr(1290, 'agent/claude/l3-x', { mergedAt: ago(70) }), pr(1280, 'agent/claude/l3-y', { mergedAt: ago(500) })], branches: ['agent/claude/l3-z'], ahead: { 'agent/claude/l3-z': 1 } });
  assert.equal(problems(newer)[0].episode, 'pr:1290');
});

test('L121: each condition keeps the line quiet when it fails', () => {
  const base = { ...stoppedData };
  assert.equal(problems(remote({ ...base, merged: [pr(1280, 'agent/claude/l3-a', { mergedAt: ago(30) })], branches: ['agent/claude/l3-b'], ahead: { 'agent/claude/l3-b': 3 } })).length, 0, 'merged under 60 minutes ago: the next PR is still being opened');
  assert.equal(problems(remote({ ...base, merged: [pr(1280, 'agent/claude/l3-a', { mergedAt: ago(4 * 24 * 60) })], branches: ['agent/claude/l3-b'], ahead: { 'agent/claude/l3-b': 3 } })).length, 0, 'merged over 72 hours ago: not a fresh stop');
  assert.equal(problems(remote({ ...base, open: [pr(1281, 'agent/claude/l3-nguoi-di-lam-2')] })).length, 0, 'the line has an open PR');
  assert.equal(problems(remote({ ...base, ahead: { 'agent/claude/l3-nguoi-di-lam-2': 0 } })).length, 0, 'the branch has nothing new: it is merged');
  assert.equal(problems(remote({ ...base, branches: [] })).length, 0, 'no branch on the remote: nothing to see (the stated limit)');
  assert.equal(problems(remote({ ...base, ahead: { 'agent/claude/l3-nguoi-di-lam-2': null } })).length, 0, 'unknown distance is not a report');
  assert.equal(problems(remote({ merged: [], branches: ['agent/claude/l3-b'], ahead: { 'agent/claude/l3-b': 3 } })).length, 0, 'no merged PR: the line has not had a stop yet');
  assert.equal(problems({ merged: () => { throw new Error('gh down'); } }).length, 0, 'a failed read reports nothing');
});

test('L121: a branch or PR is matched to its line by name, then by issue number; an unclear match belongs to no line', () => {
  assert.equal(lineOf(lines, { branch: 'agent/claude/l7-la-chon-goc' }).id, 'L7');
  assert.equal(lineOf(lines, { branch: 'agent/claude/1275-lens-cards-copy' }).id, 'L7', 'branch starting with the line issue number');
  assert.equal(lineOf(lines, { branch: 'agent/claude/copy-batch', text: 'Related: #1117' }).id, 'L2', 'PR text naming the line issue');
  assert.equal(lineOf(lines, { branch: 'agent/claude/copy-batch', text: 'Related: #11170' }), null, 'a longer number is not the issue');
  assert.equal(lineOf(lines, { branch: 'agent/claude/l3-nguoi-di-lam', text: '#1116' }).id, 'L3', 'the branch name wins over text');
  assert.equal(lineOf(lines, { branch: 'agent/claude/l2-nguoi-di-lam' }), null, 'two lines match: none');
  assert.equal(lineOf(lines, { branch: 'agent/claude/other' }), null);
  // Issue fallback finds a line whose branch name does not match.
  const viaIssue = remote({ merged: [pr(1280, 'agent/claude/copy-a', { body: 'Related: #1118', mergedAt: ago(90) })], branches: ['agent/claude/1118-more'], ahead: { 'agent/claude/1118-more': 2 } });
  assert.equal(problems(viaIssue)[0]?.task, 'line-L3');
});

test('L121: a line on hold is not reported until the hold ends, then it is reported again', () => {
  const held = [{ ...lines[1], hold: { until: new Date(NOW + 60 * 60000).toISOString(), reason: 'chờ S2' } }, lines[0], lines[2]];
  assert.equal(lineProblems({ nowMs: NOW, lines: held, read: stopped }).length, 0, 'hold still in force: quiet');
  assert.equal(lineProblems({ nowMs: NOW + 61 * 60000, lines: held, read: stopped }).length, 1, 'hold over: reported again');
  assert.equal(lineProblems({ nowMs: NOW, lines: [{ ...lines[0] }, { ...lines[1], hold: { until: 'khong-phai-ngay', reason: 'x' } }, lines[2]], read: stopped }).length, 1, 'an unreadable hold date holds nothing');
  // The real file: L4 is held until after S2; a line taken over by another line is matched by name to the new one.
  const real = readLines();
  assert.equal(real.find(l => l.id === 'L4').hold.until, '2026-12-21T14:00:00+07:00');
  assert.ok(real.every(l => !l.hold || (Number.isFinite(Date.parse(l.hold.until)) && l.hold.reason)), 'every hold has a valid date and a reason');
  assert.equal(lineOf(real, { branch: 'agent/claude/693-learn-codex-prompt' }).id, 'L6', 'L3 work taken over by L6: its branch is now L6');
});

test('L121: a PR left 30 minutes with the fix label and no commit or body edit after it is reported with its line; a fix or a short wait is not', () => {
  const labeled = ago(45);
  const base = { number: 1308, headRefName: 'agent/claude/l3-nguoi-di-lam-9', title: '', body: '', labeledAtMs: Date.parse(labeled), lastCommitMs: Date.parse(labeled) - 3600000, lastBodyEditMs: 0 };
  const fix = (extra, now = NOW) => fixStallProblems({ nowMs: now, lines, read: { fixPrs: () => [{ ...base, ...extra }] } });
  const [p] = fix({});
  assert.equal(p.task, 'sua-1308');
  assert.equal(p.episode, `label:${base.labeledAtMs}`);
  assert.match(p.message, /line L3 nguoi-di-lam/);
  assert.match(p.message, /45 phút/);
  assert.match(fix({ headRefName: 'agent/claude/other' })[0].message, /chưa rõ line/);
  assert.equal(fix({}, Date.parse(labeled) + 20 * 60000).length, 0, 'under 30 minutes: still being read');
  assert.equal(fix({ lastCommitMs: Date.parse(labeled) + 1000 }).length, 0, 'a commit after the label: being fixed');
  assert.equal(fix({ lastBodyEditMs: Date.parse(labeled) + 1000 }).length, 0, 'a body edit after the label: being fixed');
  assert.equal(fixStallProblems({ nowMs: NOW, lines, read: { fixPrs: () => { throw new Error('gh down'); } } }).length, 0);
  // Both kinds go through one call, and the one switch turns both off.
  assert.equal(lineWatchProblems({ nowMs: NOW, lines, read: { ...stopped, fixPrs: () => [{ ...base }] } }).map(x => x.task).sort().join(), 'line-L3,sua-1308');
  process.env.LA_LANH_LINE_WATCH = 'off';
  try { assert.equal(fix({}).length, 0); } finally { delete process.env.LA_LANH_LINE_WATCH; }
});

test('L121: LA_LANH_LINE_WATCH=off reads nothing; the line file is valid and has no shared issue', () => {
  process.env.LA_LANH_LINE_WATCH = 'off';
  try {
    const never = () => { throw new Error('must not read the remote'); };
    assert.deepEqual(lineProblems({ nowMs: NOW, lines, read: { merged: never, open: never, branches: never, ahead: never } }), []);
  } finally { delete process.env.LA_LANH_LINE_WATCH; }
  const real = readLines();
  assert.ok(real.length >= 9, 'L1 to L9');
  assert.equal(new Set(real.map(l => l.id)).size, real.length, 'ids are unique');
  const issues = real.flatMap(l => l.issues);
  assert.equal(new Set(issues).size, issues.length, 'an issue belongs to one line');
  for (const l of real) {
    assert.match(l.id, /^L\d+$/); assert.ok(l.thread);
    for (const p of l.branches) assert.doesNotThrow(() => new RegExp(p));
    for (const n of l.issues) assert.ok(Number.isInteger(n) && n > 0);
  }
  assert.equal(lineOf(real, { branch: 'agent/claude/l8-tired-rewrites' }).id, 'L8', 'the real file matches a real branch');
  assert.throws(() => readLines(() => 'not json'), 'an unreadable file is an error, not an empty list');
});

test('L121: the channel line is sent by the watchdog, so it never counts as a head line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'line-watch-'));
  const file = join(dir, 'dieu-phoi-codex.log');
  writeFileSync(file, '');
  appendChannelLine('Line L3 đứng: PR #1280\nxuống dòng', NOW, file);
  const text = readFileSync(file, 'utf8');
  assert.equal(text.trim().split('\n').length, 1, 'one line, even if the text had a line break');
  assert.match(text, /^2026-12-20T12:00:00\+07:00 \| la-lanh-watchdog -> coordinator-claude: Line L3 đứng/);
  assert.equal(lineWatch.minutes, 60);
});

// Codex lesson on #1308 applied here: a failed read of GitHub is "unknown", not "no problem".
test('L121: a failed GitHub reading is listed as unknown, so the watchdog keeps an open alert instead of closing it', async () => {
  const { lineWatchCheck } = await import('./collab-line-watch.mjs');
  const broken = { merged: () => { throw new Error('gh down'); }, open: () => [], branches: () => [], fixPrs: () => { throw new Error('gh down'); }, ahead: () => 0 };
  const result = lineWatchCheck({ nowMs: NOW, lines, read: broken });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.unknown.sort(), ['line-', 'sua-']);
  const fine = lineWatchCheck({ nowMs: NOW, lines, read: stopped });
  assert.deepEqual(fine.unknown, []);
  assert.equal(fine.problems.length, 1);
});

// Incident 20.12.2026: #1287 stayed in REQUEST_CHANGES from 11:31 to 21:20 while the machine labelled it
// "chờ PR khác" (it shares a file with another PR), so a watch that only reads the "cần sửa" label never saw it.
test('L121: a PR whose newest verdict at its current head is REQUEST_CHANGES is reported although its label says it waits for another PR', () => {
  const head = 'a'.repeat(40);
  const old = 'b'.repeat(40);
  const at = ago(600);
  const c = (firstLine, minutesAgo, owner = true) => ({ atMs: Date.parse(ago(minutesAgo)), owner, firstLine });
  const base = { number: 1287, headRefName: 'agent/claude/l3-nguoi-di-lam-9', title: '', body: '', headRefOid: head, labels: ['area:feature', 'st: chờ PR khác'], lastCommitMs: Date.parse(at) - 3600000, lastBodyEditMs: 0,
    comments: [c(`Author check: PASS @ ${head}`, 605), c(`Review verdict: REQUEST_CHANGES @ ${head}`, 600)] };
  const run = (extra, now = NOW) => fixStallProblems({ nowMs: now, lines, read: { fixPrs: () => [], verdictPrs: () => [{ ...base, ...extra }] } });
  const [p] = run({});
  assert.equal(p.task, 'sua-1287');
  assert.equal(p.episode, `verdict:${Date.parse(at)}`);
  assert.match(p.message, /REQUEST_CHANGES/);
  assert.match(p.message, /nhãn trạng thái đang là "st: chờ PR khác"/);
  assert.match(p.message, /10 giờ/);
  // A PR that already carries the fix label for the same wait gives one alert, the comment's.
  const both = fixStallProblems({ nowMs: NOW, lines, read: { fixPrs: () => [{ number: 1287, headRefName: base.headRefName, title: '', body: '', labeledAtMs: Date.parse(ago(300)), lastCommitMs: 0, lastBodyEditMs: 0 }], verdictPrs: () => [base] } });
  assert.deepEqual(both.map(x => [x.task, x.episode.split(':')[0]]), [['sua-1287', 'verdict']]);
  // Not owed: a verdict for an older head (the line pushed a fix), a commit or body edit after it, under 30 minutes,
  // APPROVE, a draft's needs-owner label, a comment from someone who is not the owner.
  assert.equal(run({ comments: [c(`Review verdict: REQUEST_CHANGES @ ${old}`, 600)] }).length, 0, 'verdict for an older head');
  assert.equal(run({ lastCommitMs: Date.parse(at) + 1000 }).length, 0, 'commit after the verdict');
  assert.equal(run({ lastBodyEditMs: Date.parse(at) + 1000 }).length, 0, 'body edit after the verdict');
  assert.equal(run({}, Date.parse(at) + 20 * 60000).length, 0, 'under 30 minutes');
  assert.equal(run({ comments: [c(`Review verdict: REQUEST_CHANGES @ ${head}`, 600), c(`Review verdict: APPROVE @ ${head}`, 100)] }).length, 0, 'a later APPROVE at the same head');
  assert.equal(run({ labels: ['needs-owner'] }).length, 0, 'waiting for the owner, not a line');
  assert.equal(run({ comments: [c(`Review verdict: REQUEST_CHANGES @ ${head}`, 600, false)] }).length, 0, 'not the owner account');
  // The check alone: a FAIL at this head is owed; a later PASS at the same head is not; a verdict decides when there is one.
  assert.equal(run({ comments: [c(`Author check: FAIL @ ${head}`, 600)] })[0].message.includes('Author check đỏ'), true);
  assert.equal(run({ comments: [c(`Author check: FAIL @ ${head}`, 600), c(`Author check: PASS @ ${head}`, 500)] }).length, 0);
  assert.equal(pendingFix({ ...base, comments: [c(`Review verdict: REQUEST_CHANGES @ ${head}`, 600), c(`Author check: PASS @ ${head}`, 500)] }).kind, 'verdict', 'a later PASS does not lift REQUEST_CHANGES');
  // A failed reading holds the alert instead of reporting nothing.
  const unknown = [];
  assert.deepEqual(fixStallProblems({ nowMs: NOW, lines, unknown, read: { fixPrs: () => [], verdictPrs: () => { throw new Error('gh down'); } } }), []);
  assert.deepEqual(unknown, ['sua-']);
});

test('L121 unknown: a failed comparison or an unreadable lines file is "unknown", never "all well"; a needs-owner PR is no stall by either path', () => {
  // The comparison of the only branch failed: not reported, but the watchdog is told the reading is unknown.
  const unknown = [];
  assert.deepEqual(lineProblems({ nowMs: NOW, lines, read: remote({ ...stoppedData, ahead: { 'agent/claude/l3-nguoi-di-lam-2': null } }), unknown }), []);
  assert.deepEqual(unknown, ['line-']);
  // Another branch of the line that is clearly ahead still reports, so a failed one does not hide it.
  const two = [];
  const found = lineProblems({ nowMs: NOW, lines, read: remote({ ...stoppedData, branches: ['agent/claude/l3-a', 'agent/claude/l3-b'], ahead: { 'agent/claude/l3-a': null, 'agent/claude/l3-b': 2 } }), unknown: two });
  assert.equal(found.length, 1);
  assert.deepEqual(two, []);
  // An unreadable lines file, for either watch.
  const file = join(mkdtempSync(join(tmpdir(), 'line-watch-')), 'lines.json');
  writeFileSync(file, '{ not json');
  const old = process.env.LA_LANH_LINES_FILE;
  process.env.LA_LANH_LINES_FILE = file;
  try {
    const result = lineWatchCheck({ nowMs: NOW, read: stopped });
    assert.deepEqual(result.problems, [], 'nothing is reported on a guess');
    assert.deepEqual(result.unknown, ['line-'], 'and the line alerts are held');
  } finally { if (old === undefined) delete process.env.LA_LANH_LINES_FILE; else process.env.LA_LANH_LINES_FILE = old; }
  // needs-owner on the label path: a PR held for the owner is not waiting for a line.
  const labelled = { number: 1308, headRefName: 'agent/claude/l9-x', title: '', body: '', labeledAtMs: NOW - 3 * 3600000, lastCommitMs: 0, lastBodyEditMs: 0 };
  const stalled = labels => fixStallProblems({ nowMs: NOW, lines, read: { fixPrs: () => [{ ...labelled, labels }], verdictPrs: () => [] } });
  assert.equal(stalled(['st: cần sửa']).length, 1);
  assert.equal(stalled(['st: cần sửa', 'needs-owner']).length, 0);
});

test('L128 (#1350): a branch ahead by commits whose files are already in integration under the same content is merged, not a stopped line', () => {
  // #1332 was merged from the branch ...-l6; the older branch ...-scan kept one commit with the very same test file.
  const sameContent = remote({ ...stoppedData, ahead: { 'agent/claude/l3-nguoi-di-lam-2': 2 }, differing: { 'agent/claude/l3-nguoi-di-lam-2': 0 } });
  assert.deepEqual(problems(sameContent), [], 'commits ahead but no file differs: nothing is waiting to be merged');
  const differs = remote({ ...stoppedData, ahead: { 'agent/claude/l3-nguoi-di-lam-2': 2 }, differing: { 'agent/claude/l3-nguoi-di-lam-2': 2 } });
  const [p] = problems(differs);
  assert.match(p.message, /2 file khác/, 'the message says how many files differ, not that commits are unmerged');
  assert.doesNotMatch(p.message, /commit chưa gộp/);
  const unreadable = [];
  assert.deepEqual(problems(remote({ ...stoppedData, differing: { 'agent/claude/l3-nguoi-di-lam-2': null } }), { unknown: unreadable }), [], 'an unreadable comparison is not a report');
  assert.deepEqual(unreadable, ['line-'], 'and it keeps an open alert open');
});

// Codex r1 on #1366 (P1): the reader itself, with GitHub answering through a fake `gh`. A lookup that failed is not a missing file.
const ghError = (status, text = 'x') => Object.assign(new Error('Command failed: gh api'), { stderr: `gh: ${text} (HTTP ${status})` });
const fakeGh = ({ files, n = files.length, contents = {} }) => args => {
  const url = args.find(a => String(a).startsWith('repos/'));
  if (url.includes('/compare/')) return JSON.stringify({ n, files });
  const path = decodeURI(url.split('/contents/')[1].split('?')[0]);
  const answer = contents[path];
  if (answer instanceof Error) throw answer;
  if (answer === undefined) throw ghError(404, 'Not Found');
  return `${answer}\n`;
};
const diff = gh => differingFiles(gh, 'o/r', 'collab/integration', 'agent/claude/x');

test('L128 (#1366 P1): a lookup that fails is unknown (null), never "the file is absent" and never a false difference', () => {
  const removed = [{ path: 'a.txt', sha: 'aaa', status: 'removed' }];
  const modified = [{ path: 'a.txt', sha: 'aaa', status: 'modified' }];
  // The file is really gone from integration: a removal of it differs from nothing.
  assert.equal(diff(fakeGh({ files: removed })), 0, 'HTTP 404 on a removed file: confirmed absent, nothing differs');
  assert.equal(diff(fakeGh({ files: removed, contents: { 'a.txt': 'aaa' } })), 1, 'integration still has the removed file: it differs');
  // A timeout or HTTP 503 must not look like absence: it would clear an open alert (collab-watchdog treats a null-free run as recovered).
  assert.equal(diff(fakeGh({ files: removed, contents: { 'a.txt': ghError(503) } })), null, 'HTTP 503 on a removed file is unknown');
  assert.equal(diff(fakeGh({ files: removed, contents: { 'a.txt': Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' }) } })), null, 'a timeout is unknown');
  assert.equal(diff(fakeGh({ files: modified, contents: { 'a.txt': ghError(503) } })), null, 'HTTP 503 on a modified file is unknown, not a difference');
  assert.equal(diff(fakeGh({ files: modified, contents: { 'a.txt': 'aaa' } })), 0, 'same blob: nothing differs');
  assert.equal(diff(fakeGh({ files: modified })), 1, 'a new file integration does not have differs (404 is a real answer)');
  // A failure after a difference was already counted is still unknown: the count is not trustworthy.
  const two = [{ path: 'b.txt', sha: 'bbb', status: 'modified' }, { path: 'a.txt', sha: 'aaa', status: 'modified' }];
  assert.equal(diff(fakeGh({ files: two, contents: { 'b.txt': 'zzz', 'a.txt': ghError(503) } })), null);
  // The compare call failing is unknown too (as before).
  assert.equal(differingFiles(() => { throw ghError(500); }, 'o/r', 'collab/integration', 'b'), null);
});

test('L128 (#1366 P1): an unknown difference keeps an open alert open instead of clearing it', () => {
  const unknown = [];
  const out = lineProblems({ nowMs: NOW, lines, read: remote({ ...stoppedData, differing: { 'agent/claude/l3-nguoi-di-lam-2': null } }), unknown });
  assert.equal(out.length, 0);
  assert.deepEqual(unknown, ['line-']);
});

// Codex r2 on #1366 (P1): an incomplete comparison is unknown, never "nothing differs".
test('L128 (#1366 P1 r2): a rename whose old path integration still has differs; a list cut at 300 files is unknown', () => {
  // old.txt -> new.txt on the branch, while integration added the same new.txt on its own and still has old.txt.
  const renamed = [{ path: 'new.txt', sha: 'nnn', status: 'renamed', previous: 'old.txt' }];
  assert.equal(diff(fakeGh({ files: renamed, contents: { 'new.txt': 'nnn', 'old.txt': 'ooo' } })), 1, 'the deletion of old.txt is still pending');
  assert.equal(diff(fakeGh({ files: renamed, contents: { 'new.txt': 'nnn' } })), 0, 'integration also dropped old.txt: really nothing differs');
  assert.equal(diff(fakeGh({ files: renamed, contents: { 'new.txt': 'zzz' } })), 1, 'the new path differs by content (old.txt is gone on integration)');
  assert.equal(diff(fakeGh({ files: renamed, contents: { 'new.txt': 'nnn', 'old.txt': ghError(503) } })), null, 'the old path cannot be read: unknown');
  // 300 matching files returned: a differing file may sit beyond the API limit.
  const many = Array.from({ length: 300 }, (_, i) => ({ path: `f${i}.txt`, sha: 's', status: 'modified' }));
  const same = Object.fromEntries(many.map(f => [f.path, 's']));
  assert.equal(diff(fakeGh({ files: many, contents: same })), null, '300 files is the cut-off: not a complete list');
  const almost = many.slice(0, 299);
  assert.equal(diff(fakeGh({ files: almost, contents: same })), 0, '299 files is complete and all equal');
  assert.equal(diff(fakeGh({ files: almost, n: 301, contents: same })), null, 'a count that does not match the list is unknown');
  assert.equal(differingFiles(() => JSON.stringify({ n: null, files: null }), 'o/r', 'collab/integration', 'b'), null, 'no file list at all is unknown');
});

// 22.12.2026: 1,835 lines of "gh: Not Found (HTTP 404)" in the tick log in one day. A file the branch adds is a 404 on integration,
// the reader handles it, but gh's stderr was inherited and flowed into the log.
test('L131: gh stderr is captured; a 404 prints nothing, any other failure prints one short line and still throws', () => {
  const seen = [];
  const make = error => makeRun((cmd, args, opts) => { seen.push({ cmd, opts }); throw error; }, line => seen.push(line));
  assert.throws(() => make(ghError(404, 'Not Found'))(['api', 'repos/o/r/contents/a.txt?ref=x']));
  assert.deepEqual(seen.map(s => typeof s === 'string' ? s : null).filter(Boolean), [], 'a 404 prints nothing');
  assert.deepEqual(seen[0].opts.stdio, ['ignore', 'pipe', 'pipe'], 'stderr is piped, never inherited');
  seen.length = 0;
  assert.throws(() => make(ghError(503, 'Service Unavailable'))(['api', 'repos/o/r/contents/a.txt?ref=x']));
  const lines = seen.filter(s => typeof s === 'string');
  assert.equal(lines.length, 1, 'one line for a failure that is not a 404');
  assert.match(lines[0], /^line-watch: gh api repos\/o\/r\/contents\/a\.txt\?ref=x lỗi \(HTTP 503\)$/);
  assert.doesNotMatch(lines[0], /Service Unavailable/, 'the line names the command and status, not gh\'s text');
  seen.length = 0;
  assert.throws(() => make(Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' }))(['pr', 'list']));
  assert.match(seen.filter(s => typeof s === 'string')[0], /gh pr list lỗi \(ETIMEDOUT\)/);
});

test('L131: in a real process a 404 from gh leaves the process stderr empty and the count unchanged; a 503 is one short line and null', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fake-gh-'));
  // A fake `gh`: the compare call lists one new file, the contents call answers with the status in FAKE_GH_STATUS.
  writeFileSync(join(dir, 'gh'), `#!/bin/bash
case "$*" in
  *compare*) echo '{"n":1,"files":[{"path":"new.txt","sha":"aaa","status":"added","previous":null}]}' ;;
  *) echo "gh: Not Found (HTTP $FAKE_GH_STATUS)" >&2; exit 1 ;;
esac
`);
  chmodSync(join(dir, 'gh'), 0o755);
  const probe = status => spawnSync(process.execPath, ['--input-type=module', '-e', "import { readers } from './scripts/collab-line-watch.mjs'; console.log(JSON.stringify(readers.differing('agent/claude/x')));"], {
    cwd: join(import.meta.dirname, '..'), encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_GH_STATUS: String(status) },
  });
  const missing = probe(404);
  assert.equal(missing.status, 0, missing.stderr);
  assert.equal(missing.stderr, '', 'a file that is not on integration is an answer, not a log line');
  assert.equal(missing.stdout.trim(), '1', 'the new file differs, as before');
  const down = probe(503);
  assert.equal(down.stdout.trim(), 'null', 'any other failure is unknown, as before');
  assert.equal(down.stderr.trim().split('\n').length, 1, 'and prints one short line');
  assert.match(down.stderr, /^line-watch: gh api repos\/.* lỗi \(HTTP 503\)\n$/);
});
