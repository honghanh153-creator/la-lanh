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

export const lineWatch = { minutes: 60, maxHours: 72 };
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
  ahead: branch => { try { return Number(run(['api', `repos/${repo}/compare/${integration}...${branch}`, '--jq', '.ahead_by']).trim()); } catch { return null; } },
};

/**
 * Lines that stopped between two PRs. Each is one watched thing: the episode is the line's last merged
 * PR, so a new PR (merged or open) or no branch left ends it and the next stop alerts again.
 */
export function lineProblems({ nowMs = Date.now(), lines = readLines(), read = readers, minutes = lineWatch.minutes, maxHours = lineWatch.maxHours } = {}) {
  if (process.env.LA_LANH_LINE_WATCH === 'off' || !lines.length) return [];
  let merged; let open; let branches;
  try { merged = read.merged(); open = read.open(); branches = read.branches(); } catch { return []; }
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
