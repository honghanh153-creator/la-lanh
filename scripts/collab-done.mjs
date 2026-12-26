// "Việc xong" of the day (#1420, G6, owner 26.12.2026: "mỗi ngày làm ít nhất 10 việc cho tôi").
// The old numbers counted PRs ("Đã gộp") or the items the morning plan picked ("Việc đạt tiêu chí"). Neither says
// whether ten finished items reached the owner. One item is finished when:
// - a PR merged into integration on that Vietnam day (up to the cut-off) names it with "Việc: #N";
// - the PR claims at least one criterion ("Tiêu chí đạt: AC…");
// - there is evidence: Codex's automatic APPROVE of the head that was merged (confirmClosed, the same proof
//   the lessons register and the item count use);
// - the PR is not a report, a retro or a registry update (the loop writing about itself is not an item);
// - the PR is not in the process lane (coordinator 26.12.2026, as in the plan sent to the owner: a PR that only
//   fixes the process is not an item for the owner). The lane is the one collab-buffer.laneOf gives; a PR whose
//   task issue is a 7-week plan item is a plan item, whatever its own labels. Process PRs are counted on their own line.
// Several PRs for one item count once. Separately, the plan items (label ke-hoach-7-tuan) whose every criterion
// was met on that day are listed: "xong" is one slice of an item, "đóng đủ" is the whole item.
// A source that cannot be read leaves the number unmeasured; it is never read as zero.
import { laneOf } from './collab-buffer.mjs';
import { confirmClosed } from './collab-lessons.mjs';
import { vnNow } from './collab-trust.mjs';
import { claimedCriteria, itemStatus, workRef } from './collab-work.mjs';

export const dailyGoal = 10;
export const planLabel = 'ke-hoach-7-tuan';

const labelsOf = p => (p?.labels ?? []).map(l => String(l?.name ?? l));
// The loop writing about itself: review/report/retro/registry/status docs, or a PR labelled so.
export const reportLike = p => /^[a-z]+\((?:review|report|reports|retro|registry|status)\)/i.test(String(p?.title ?? '').trim())
  || labelsOf(p).some(l => ['retro', 'report', 'daily-report'].includes(l));

// merged: PRs merged into integration (number, title, mergedAt, body, labels), the day's list.
// evidence(n): the PR with state, baseRefName, headRefOid and comments (confirmClosed's input).
// itemInfo(n): { body, labels, prs } of task issue n, with its merged PRs.
export function countDone({ date, at = null, merged = [], evidence, itemInfo, goal = dailyGoal, reviewed = confirmClosed }) {
  const cutoff = at ? at.getTime() : Infinity;
  const day = merged.filter(p => p.mergedAt && Date.parse(p.mergedAt) <= cutoff && vnNow(new Date(p.mergedAt)).date === date);
  const skipped = { report: [], noItem: [], noCriteria: [], noEvidence: [] };
  const items = new Map();
  const process = [];
  const infos = new Map();
  const info = item => { if (!infos.has(item)) infos.set(item, itemInfo(item)); return infos.get(item); };
  for (const p of [...day].sort((a, b) => Date.parse(a.mergedAt) - Date.parse(b.mergedAt))) {
    if (reportLike(p)) { skipped.report.push(p.number); continue; }
    const item = workRef(p.body);
    const own = laneOf(p);
    if (!item) { (own === 'process' ? process : skipped.noItem).push(p.number); continue; }
    if (own === 'process' && !labelsOf(info(item)).includes(planLabel)) { process.push(p.number); continue; }
    if (!claimedCriteria(p.body).size) { skipped.noCriteria.push(p.number); continue; }
    if (!reviewed(evidence(p.number))) { skipped.noEvidence.push(p.number); continue; }
    items.set(item, [...(items.get(item) ?? []), p.number]);
  }
  const closed = [];
  for (const item of items.keys()) {
    const found = info(item);
    if (!labelsOf(found).includes(planLabel)) continue;
    const s = itemStatus(found.body, found.prs, { reviewed });
    if (s.metAt && Date.parse(s.metAt) <= cutoff && vnNow(new Date(s.metAt)).date === date) closed.push(item);
  }
  return { goal, count: items.size, items: [...items].map(([item, prs]) => ({ item, prs })), closed, process, skipped };
}

export function renderDone(d) {
  if (!d) return null;
  const left = d.count >= d.goal ? 'đủ mục tiêu' : `còn ${d.goal - d.count}`;
  const out = [`Việc xong hôm nay: ${d.count}/${d.goal} (${left}); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình.`];
  out.push(d.items.length ? `Đã xong: ${d.items.map(i => `#${i.item}`).join(', ')}.` : 'Chưa có việc nào xong.');
  out.push(`Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: ${d.closed.length}${d.closed.length ? ` (${d.closed.map(n => `#${n}`).join(', ')})` : ''}.`);
  out.push(`PR quy trình gộp hôm nay: ${d.process?.length ?? 0}${d.process?.length ? ` (${d.process.map(n => `#${n}`).join(', ')})` : ''}, không tính vào số việc xong.`);
  const s = d.skipped ?? {};
  const why = [[s.noItem, 'chưa ghi việc'], [s.noCriteria, 'chưa ghi tiêu chí'], [s.noEvidence, 'chưa có Codex APPROVE ở head đã gộp']].filter(([l]) => l?.length)
    .map(([l, t]) => `${l.length} PR ${t} (${l.map(n => `#${n}`).join(', ')})`);
  if (why.length) out.push(`Không tính: ${why.join('; ')}.`);
  return out.join(' ');
}
