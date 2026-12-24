// L121 (R17, 20.12.2026): a "line" is one parallel thread of the 7-week plan (docs: kế hoạch ngày, R7).
// The app archived the L2 and L3 sessions when their PRs merged; reopening them asked for folder trust,
// so no message reached them and the next piece of work stopped. Two lines were lost until a person
// noticed. This watches for the sign of it, without AI and without touching the app:
//
//   (a line may carry `hold: {until, reason}` in collab-lines.json: on purpose, no report until then)
//   a line had a PR merged at least `minutes` ago (and not longer than `maxHours` ago), it has no
//   open PR, and a branch that belongs to it is on the remote with commits integration does not have.
//
// That is a line that stopped between two PRs. It only detects and reports (the watchdog turns it into an
// ops-alert and one line in the coordination channel). It never opens a session or changes app settings.
// Limit, on purpose: a line that pushed no branch leaves nothing on the remote to see.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, integration, repo, stateDir, vnNow } from './collab-trust.mjs';

export const lineWatch = { minutes: 60, maxHours: 72, fixLabel: 'st: cần sửa', fixMinutes: 30 };
const here = dirname(fileURLToPath(import.meta.url));
export const linesPath = () => process.env.LA_LANH_LINES_FILE || join(here, 'collab-lines.json');
// Throws when the file cannot be read or parsed: the callers turn that into "unknown", never into "no lines".
export const readLines = (read = () => readFileSync(linesPath(), 'utf8')) => JSON.parse(read()).lines ?? [];

const stripPrefix = branch => String(branch ?? '').replace(/^agent\/(claude|codex)\//, '');
const mentions = (text, issue) => new RegExp(`(^|[^\\w/])#${issue}(?!\\d)`).test(String(text ?? ''));

/** The line a branch or PR belongs to: a branch pattern first (all lines), then an issue number. `null` when none or unclear. */
export function lineOf(lines, { branch, text = '' }) {
  const name = stripPrefix(branch);
  const byName = lines.filter(line => (line.branches ?? []).some(p => { try { return new RegExp(p).test(name); } catch { return false; } }));
  if (byName.length === 1) return byName[0];
  if (byName.length > 1) return null;
  const byIssue = lines.filter(line => (line.issues ?? []).some(n => new RegExp(`^${n}-`).test(name) || mentions(text, n)));
  return byIssue.length === 1 ? byIssue[0] : null;
}

// 22.12.2026 (#1366 follow-up): the reader asks GitHub for every changed file and a new file is a plain HTTP 404. With no
// stdio set, gh's stderr went straight into the tick log: 1,835 lines of "Not Found (HTTP 404)" in one day, about 19 a
// round, which looked like a failing tick. Now stderr is captured: a 404 is an answer and prints nothing; any other
// failure prints one short line (the command and the status, never gh's text) and still throws, so callers see null.
export function makeRun(exec = execFileSync, log = line => process.stderr.write(`${line}\n`)) {
  return args => {
    try { return String(exec('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] })); }
    catch (error) {
      const text = `${error?.stderr ?? ''} ${error?.message ?? ''}`;
      if (!/HTTP 404/.test(text)) log(`line-watch: gh ${args.slice(0, 2).map(a => clean(String(a), 60)).join(' ')} lỗi (${/HTTP \d{3}/.exec(text)?.[0] ?? error?.code ?? 'không rõ'})`);
      throw error;
    }
  };
}
const run = makeRun();
export const readers = {
  merged: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'merged', '--base', integration, '--limit', '100', '--json', 'number,headRefName,mergedAt,title,body'])),
  open: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'number,headRefName,title,body'])),
  branches: () => run(['api', '--paginate', `repos/${repo}/git/matching-refs/heads/agent/`, '--jq', '.[].ref']).split('\n').map(s => s.replace(/^refs\/heads\//, '').trim()).filter(Boolean),
  // PRs that carry the "needs a fix" label now, each with when the label was put on and the time of the last commit and the last body edit.
  fixPrs: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'open', '--label', lineWatch.fixLabel, '--limit', '50', '--json', 'number,headRefName,title,body,labels'])).map(pr => {
    const [owner, name] = repo.split('/');
    const query = 'query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){commits(last:1){nodes{commit{committedDate}}} userContentEdits(first:1){nodes{createdAt}} timelineItems(last:50,itemTypes:[LABELED_EVENT]){nodes{... on LabeledEvent{createdAt label{name}}}}}}}';
    const node = JSON.parse(run(['api', 'graphql', '-f', `query=${query}`, '-f', `o=${owner}`, '-f', `r=${name}`, '-F', `n=${pr.number}`])).data.repository.pullRequest;
    const labeled = node.timelineItems.nodes.filter(e => e.label?.name === lineWatch.fixLabel).map(e => Date.parse(e.createdAt)).sort((a, b) => b - a)[0];
    return { ...pr, labels: (pr.labels ?? []).map(l => l.name ?? l), labeledAtMs: labeled ?? null, lastCommitMs: Date.parse(node.commits.nodes[0]?.commit?.committedDate) || 0, lastBodyEditMs: Date.parse(node.userContentEdits.nodes[0]?.createdAt) || 0 };
  }),
  // Open, non-draft PRs with what the fix watch needs without the label: the first line and time of the last comments
  // (only the owner's own account counts), the last commit and the last body edit. One call per PR, bodies cut to a line.
  verdictPrs: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '50', '--json', 'number,headRefName,headRefOid,title,body,isDraft,labels'])).filter(pr => !pr.isDraft).map(pr => {
    const [owner, name] = repo.split('/');
    const query = 'query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){commits(last:1){nodes{commit{committedDate}}} userContentEdits(first:1){nodes{createdAt}} comments(last:30){nodes{createdAt authorAssociation body}}}}}';
    const node = JSON.parse(run(['api', 'graphql', '-f', `query=${query}`, '-f', `o=${owner}`, '-f', `r=${name}`, '-F', `n=${pr.number}`])).data.repository.pullRequest;
    return { ...pr, labels: (pr.labels ?? []).map(l => l.name ?? l), lastCommitMs: Date.parse(node.commits.nodes[0]?.commit?.committedDate) || 0, lastBodyEditMs: Date.parse(node.userContentEdits.nodes[0]?.createdAt) || 0,
      comments: node.comments.nodes.map(c => ({ atMs: Date.parse(c.createdAt), owner: c.authorAssociation === 'OWNER', firstLine: String(c.body ?? '').split('\n')[0].slice(0, 200) })) };
  }),
  ahead: branch => { try { return Number(run(['api', `repos/${repo}/compare/${integration}...${branch}`, '--jq', '.ahead_by']).trim()); } catch { return null; } },
  // How many files of the branch differ in content from integration right now (#1350). `ahead` counts commits, and a
  // branch whose work was merged through another branch (#1332 came from the "-l6" branch) stays "ahead" for ever
  // with files that are already in integration unchanged. A file differs when its blob is not the one on integration
  // (a file the branch deleted differs when integration still has it). null when GitHub could not be read.
  differing: branch => differingFiles(run, repo, integration, branch),
};

/**
 * How many files of `branch` differ in content from `base` (#1350). `exec(args)` is `gh api` and throws on failure.
 * null whenever the answer is not complete (Codex r1 and r2 on #1366), because the watchdog closes an open alert when a
 * run reports no unknown reading: only HTTP 404 on a file is an answer ("not on base"); a timeout, a 5xx, a compare
 * list that may be cut at 300 files (the compare API stops there) or that has no list, and any count taken before such
 * a failure are unknown. A rename counts both paths: the new file by content, and the old path as a deletion that is
 * still pending when base keeps the old file.
 */
export const compareFileLimit = 300;
export function differingFiles(exec, repoName, base, branch) {
  const notFound = error => /HTTP 404/.test(`${error?.stderr ?? ''} ${error?.message ?? ''}`);
  try {
    const out = JSON.parse(exec(['api', `repos/${repoName}/compare/${base}...${branch}`, '--jq', '{n: (.files | length), files: [.files[] | {path: .filename, sha: .sha, status: .status, previous: .previous_filename}]}']));
    if (!Array.isArray(out?.files) || !(Number(out.n) < compareFileLimit) || out.files.length !== Number(out.n)) return null;
    const changes = out.files.flatMap(f => [{ path: f.path, sha: f.sha, removed: f.status === 'removed' }, ...(f.previous ? [{ path: f.previous, removed: true }] : [])]);
    let n = 0;
    for (const f of changes) {
      let onBase = null;
      try { onBase = String(exec(['api', `repos/${repoName}/contents/${encodeURI(f.path)}?ref=${base}`, '--jq', '.sha'])).trim(); } catch (error) { if (!notFound(error)) return null; }
      if (f.removed ? onBase !== null : onBase !== f.sha) n += 1;
    }
    return n;
  } catch { return null; }
}

/**
 * Lines that stopped between two PRs. Each is one watched thing: the episode is the line's last merged
 * PR, so a new PR (merged or open) or no branch left ends it and the next stop alerts again.
 */
// `unknown` (optional array) receives the task prefix of a reading that failed: a failed read is not "all well",
// so the watchdog keeps an alert that is open for it instead of closing it.
export function lineProblems({ nowMs = Date.now(), lines: given, read = readers, minutes = lineWatch.minutes, maxHours = lineWatch.maxHours, unknown = [] } = {}) {
  if (process.env.LA_LANH_LINE_WATCH === 'off') return [];
  // An unreadable lines file is not "no lines": an alert that is open must stay open (Codex r1 on #1328).
  let lines;
  try { lines = given ?? readLines(); } catch { unknown.push('line-'); return []; }
  if (!lines.length) return [];
  let merged; let open; let branches;
  try { merged = read.merged(); open = read.open(); branches = read.branches(); } catch { unknown.push('line-'); return []; }
  const own = prs => { const m = new Map(lines.map(line => [line.id, []])); for (const pr of prs) { const line = lineOf(lines, { branch: pr.headRefName, text: `${pr.title}\n${pr.body}` }); if (line) m.get(line.id).push(pr); } return m; };
  const mergedBy = own(merged);
  const openBy = own(open);
  const out = [];
  for (const line of lines) {
    if (openBy.get(line.id).length) continue;
    // A deliberate hold (`hold.until`, ISO time) keeps the line quiet; once it has passed the line is reported again.
    if (line.hold && nowMs < Date.parse(line.hold.until)) continue;
    const last = mergedBy.get(line.id).filter(pr => pr.mergedAt).sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt))[0];
    if (!last) continue;
    const age = nowMs - Date.parse(last.mergedAt);
    if (!(age >= minutes * 60000 && age <= maxHours * 3600000)) continue;
    // A comparison that failed (null) is unknown, not "nothing ahead": if no other branch of the line is ahead,
    // the line is neither reported nor cleared, and the watchdog keeps an alert that is already open.
    let unread = false;
    // Ahead by commits is not enough (#1350): a branch is waiting only when some file of it differs from integration.
    let files = 0;
    const next = branches.filter(b => lineOf(lines, { branch: b })?.id === line.id).find(b => {
      const n = read.ahead(b);
      if (n == null || Number.isNaN(n)) { unread = true; return false; }
      if (!(n > 0)) return false;
      const d = read.differing ? read.differing(b) : n;
      if (d == null || Number.isNaN(d)) { unread = true; return false; }
      files = d;
      return d > 0;
    });
    if (!next) { if (unread && !unknown.includes('line-')) unknown.push('line-'); continue; }
    const at = vnNow(new Date(Date.parse(last.mergedAt)));
    const since = `${String(at.hour).padStart(2, '0')}:${String(at.minute).padStart(2, '0')}`;
    out.push({
      task: `line-${line.id}`, label: `Line ${line.id} (${line.thread}) đứng`, episode: `pr:${last.number}`,
      message: `Line ${line.id} (${line.thread}) đứng: PR #${last.number} đã gộp lúc ${since}, đã hơn ${Math.floor(age / 3600000) > 0 ? `${Math.floor(age / 3600000)} giờ` : `${Math.floor(age / 60000)} phút`}, nhưng nhánh ${clean(next, 120)} còn trên remote có ${files} file khác bản đã gộp và line không có PR mở.`,
      fix: 'Cách xử lý: phiên điều phối mở lại line (kiểm phiên có bị app tự lưu trữ không) hoặc giao nhánh đó cho line khác mở PR. Watchdog chỉ báo, không mở phiên và không đổi cài đặt app.',
    });
  }
  return out;
}

export const channelLogPath = () => join(stateDir, 'state', 'dieu-phoi-codex.log');
/** One line in the coordination channel, sent by the watchdog (not a head, so it never ends a silence alert). */
export function appendChannelLine(text, nowMs = Date.now(), path = channelLogPath()) {
  const t = vnNow(new Date(nowMs));
  const stamp = `${t.date}T${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}:00+07:00`;
  appendFileSync(path, `${stamp} | la-lanh-watchdog -> coordinator-claude: ${clean(String(text).replace(/\s+/g, ' '), 400)}\n`);
}

const reading = /^(?:Review verdict: (APPROVE|REQUEST_CHANGES)|Author check: (PASS|FAIL)) @ ([0-9a-f]{40})\b/;
/**
 * The fix a PR is waiting for, read from the PR's own comments and not from its label: the newest owner comment
 * `Review verdict: ... @ <head>` or `Author check: ... @ <head>` for the CURRENT head. REQUEST_CHANGES at this head
 * (a later PASS of the check does not lift it) or, with no verdict, an Author check FAIL at this head means the
 * line has to fix. A new commit changes the head, so a fixed PR no longer matches. null when nothing is owed.
 * #1287 sat in REQUEST_CHANGES from 11:31 to 21:20 on 20.12 while the machine labelled it "chờ PR khác" (it shares
 * a file with another PR), so the label path below never saw it.
 */
export function pendingFix(pr) {
  if ((pr.labels ?? []).includes('needs-owner')) return null;
  const mine = (pr.comments ?? []).filter(c => c.owner).map(c => ({ ...c, m: reading.exec(c.firstLine) })).filter(c => c.m && c.m[3] === pr.headRefOid).sort((a, b) => a.atMs - b.atMs);
  const verdict = mine.filter(c => c.m[1]).at(-1);
  if (verdict?.m[1] === 'REQUEST_CHANGES') return { sinceMs: verdict.atMs, kind: 'verdict' };
  const check = mine.filter(c => c.m[2]).at(-1);
  if (!verdict && check?.m[2] === 'FAIL') return { sinceMs: check.atMs, kind: 'check' };
  return null;
}

const howLong = minutes => (minutes >= 120 ? `${Math.floor(minutes / 60)} giờ` : `${minutes} phút`);
/**
 * A PR waiting for a fix with no new commit and no body edit for `fixMinutes` is waiting for nobody (#1308 and #1309
 * sat two hours on 20.12 and nobody saw it). Two ways to see it: the PR carries the "needs a fix" label (the time the
 * label went on starts the clock), or its newest verdict or check at the current head says so whatever the label
 * says (`pendingFix`; that clock starts at the comment). One alert per PR, the comment first. The episode is that
 * start time, so a new round starts a new alert. The message names the line when it can be found.
 */
export function fixStallProblems({ nowMs = Date.now(), lines: given, read = readers, minutes = lineWatch.fixMinutes, unknown = [] } = {}) {
  if (process.env.LA_LANH_LINE_WATCH === 'off') return [];
  // Lines are only used to name the line in the message; a file that cannot be read leaves "chưa rõ line".
  let lines;
  try { lines = given ?? readLines(); } catch { lines = []; }
  let labelled; let verdicts;
  try { labelled = read.fixPrs(); verdicts = read.verdictPrs ? read.verdictPrs() : []; } catch { unknown.push('sua-'); return []; }
  const found = new Map();
  // A PR held for the owner is not waiting for a line, by either way of seeing it (Codex r1 on #1328).
  const heldForOwner = pr => (pr.labels ?? []).includes('needs-owner');
  for (const pr of labelled) {
    if (heldForOwner(pr)) continue;
    if (!pr.labeledAtMs || pr.lastCommitMs > pr.labeledAtMs || pr.lastBodyEditMs > pr.labeledAtMs) continue;
    found.set(pr.number, { pr, sinceMs: pr.labeledAtMs, episode: `label:${pr.labeledAtMs}`, what: `có nhãn "${lineWatch.fixLabel}"` });
  }
  for (const pr of verdicts) {
    const owed = pendingFix(pr);
    if (!owed || pr.lastCommitMs > owed.sinceMs || pr.lastBodyEditMs > owed.sinceMs) continue;
    const status = (pr.labels ?? []).find(l => /^st: /.test(l));
    const note = status && status !== lineWatch.fixLabel ? `, nhãn trạng thái đang là "${clean(status, 40)}"` : '';
    found.set(pr.number, { pr, sinceMs: owed.sinceMs, episode: `${owed.kind}:${owed.sinceMs}`, what: `${owed.kind === 'verdict' ? 'bị Codex trả REQUEST_CHANGES' : 'có Author check đỏ'} ở head hiện tại${note}` });
  }
  const out = [];
  for (const { pr, sinceMs, episode, what } of found.values()) {
    if (nowMs - sinceMs < minutes * 60000) continue;
    const line = lineOf(lines, { branch: pr.headRefName, text: `${pr.title}\n${pr.body}` });
    out.push({
      task: `sua-${pr.number}`, label: `PR #${pr.number} chờ sửa`, episode,
      message: `PR #${pr.number} (${line ? `line ${line.id} ${line.thread}` : 'chưa rõ line'}) ${what} đã ${howLong(Math.floor((nowMs - sinceMs) / 60000))}, chưa có commit hay sửa thân PR nào sau đó.`,
      fix: 'Cách xử lý: line của PR đọc lý do kiểm FAIL hoặc REQUEST_CHANGES trên PR, sửa rồi đẩy commit hoặc sửa thân PR; nếu line đã mất thì phiên điều phối giao PR cho line khác.',
    });
  }
  return out;
}

/** Everything this watch reports: lines that stopped between PRs, and PRs left waiting for a fix. */
export const lineWatchProblems = options => [...lineProblems(options), ...fixStallProblems(options)];
/** The same, with the readings that failed: {problems, unknown: ['line-' and/or 'sua-']}. */
export function lineWatchCheck(options = {}) {
  const unknown = [];
  const problems = [...lineProblems({ ...options, unknown }), ...fixStallProblems({ ...options, unknown })];
  return { problems, unknown };
}
