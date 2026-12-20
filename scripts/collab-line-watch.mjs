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
export const readLines = (read = () => readFileSync(linesPath(), 'utf8')) => { try { return JSON.parse(read()).lines ?? []; } catch { return []; } };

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

const run = args => String(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 60000 }));
export const readers = {
  merged: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'merged', '--base', integration, '--limit', '100', '--json', 'number,headRefName,mergedAt,title,body'])),
  open: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'number,headRefName,title,body'])),
  branches: () => run(['api', '--paginate', `repos/${repo}/git/matching-refs/heads/agent/`, '--jq', '.[].ref']).split('\n').map(s => s.replace(/^refs\/heads\//, '').trim()).filter(Boolean),
  // PRs that carry the "needs a fix" label now, each with when the label was put on and the time of the last commit and the last body edit.
  fixPrs: () => JSON.parse(run(['pr', 'list', '--repo', repo, '--state', 'open', '--label', lineWatch.fixLabel, '--limit', '50', '--json', 'number,headRefName,title,body'])).map(pr => {
    const [owner, name] = repo.split('/');
    const query = 'query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){commits(last:1){nodes{commit{committedDate}}} userContentEdits(first:1){nodes{createdAt}} timelineItems(last:50,itemTypes:[LABELED_EVENT]){nodes{... on LabeledEvent{createdAt label{name}}}}}}}';
    const node = JSON.parse(run(['api', 'graphql', '-f', `query=${query}`, '-f', `o=${owner}`, '-f', `r=${name}`, '-F', `n=${pr.number}`])).data.repository.pullRequest;
    const labeled = node.timelineItems.nodes.filter(e => e.label?.name === lineWatch.fixLabel).map(e => Date.parse(e.createdAt)).sort((a, b) => b - a)[0];
    return { ...pr, labeledAtMs: labeled ?? null, lastCommitMs: Date.parse(node.commits.nodes[0]?.commit?.committedDate) || 0, lastBodyEditMs: Date.parse(node.userContentEdits.nodes[0]?.createdAt) || 0 };
  }),
  ahead: branch => { try { return Number(run(['api', `repos/${repo}/compare/${integration}...${branch}`, '--jq', '.ahead_by']).trim()); } catch { return null; } },
};

/**
 * Lines that stopped between two PRs. Each is one watched thing: the episode is the line's last merged
 * PR, so a new PR (merged or open) or no branch left ends it and the next stop alerts again.
 */
// `unknown` (optional array) receives the task prefix of a reading that failed: a failed read is not "all well",
// so the watchdog keeps an alert that is open for it instead of closing it.
export function lineProblems({ nowMs = Date.now(), lines = readLines(), read = readers, minutes = lineWatch.minutes, maxHours = lineWatch.maxHours, unknown = [] } = {}) {
  if (process.env.LA_LANH_LINE_WATCH === 'off' || !lines.length) return [];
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
    const next = branches.filter(b => lineOf(lines, { branch: b })?.id === line.id).find(b => { const n = read.ahead(b); return n != null && n > 0; });
    if (!next) continue;
    const at = vnNow(new Date(Date.parse(last.mergedAt)));
    const since = `${String(at.hour).padStart(2, '0')}:${String(at.minute).padStart(2, '0')}`;
    out.push({
      task: `line-${line.id}`, label: `Line ${line.id} (${line.thread}) đứng`, episode: `pr:${last.number}`,
      message: `Line ${line.id} (${line.thread}) đứng: PR #${last.number} đã gộp lúc ${since}, đã hơn ${Math.floor(age / 3600000) > 0 ? `${Math.floor(age / 3600000)} giờ` : `${Math.floor(age / 60000)} phút`}, nhưng nhánh ${clean(next, 120)} còn trên remote có commit chưa gộp và line không có PR mở.`,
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

/**
 * A PR that has carried the "needs a fix" label for `fixMinutes` with no new commit and no body edit since the label
 * was put on is waiting for nobody (#1308 and #1309 sat two hours on 20.12 and nobody saw it). The episode is the
 * time the label went on, so the next label starts a new alert. The message names the line when it can be found.
 */
export function fixStallProblems({ nowMs = Date.now(), lines = readLines(), read = readers, minutes = lineWatch.fixMinutes, unknown = [] } = {}) {
  if (process.env.LA_LANH_LINE_WATCH === 'off') return [];
  let prs; try { prs = read.fixPrs(); } catch { unknown.push('sua-'); return []; }
  const out = [];
  for (const pr of prs) {
    if (!pr.labeledAtMs || nowMs - pr.labeledAtMs < minutes * 60000) continue;
    if (pr.lastCommitMs > pr.labeledAtMs || pr.lastBodyEditMs > pr.labeledAtMs) continue;
    const line = lineOf(lines, { branch: pr.headRefName, text: `${pr.title}\n${pr.body}` });
    const waited = Math.floor((nowMs - pr.labeledAtMs) / 60000);
    out.push({
      task: `sua-${pr.number}`, label: `PR #${pr.number} chờ sửa`, episode: `label:${pr.labeledAtMs}`,
      message: `PR #${pr.number} (${line ? `line ${line.id} ${line.thread}` : 'chưa rõ line'}) có nhãn "${lineWatch.fixLabel}" đã ${waited >= 120 ? `${Math.floor(waited / 60)} giờ` : `${waited} phút`}, chưa có commit hay sửa thân PR nào sau đó.`,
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
