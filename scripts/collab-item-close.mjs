// Close a 7-week item whose criteria are all met (#1416, G1, owner 26.12.2026). The planner already said
// "đủ tiêu chí; cần đóng issue" for such an item, but no step closed it: 17 plan items stood still for
// five days. This step closes one with a comment that carries the evidence.
//
// An item is closed only when it is a 7-week task issue, has no open PR naming it and carries no
// needs-owner, incident or safety label, and the strict count agrees: every criterion is claimed by a
// merged PR that carries Codex's automatic APPROVE of its merged head (collab-work.mjs itemStatus,
// the same count the daily progress line uses). Anything unread, ambiguous or short is left open
// and named in the log. One close per issue: a closed issue the owner reopens is never closed again by
// the machine. The mark counts only from a trusted author, and a close that failed after the comment is
// remembered in the state file (`pending`) and retried, so it is never mistaken for an owner's reopening.
// At most `closeCap` closes a round, at most one round an hour. `LA_LANH_ITEM_CLOSE=off`
// switches the step off.
import { join } from 'node:path';
import { agentMarker, clean, isTrusted, readJson, repo, stateDir, writeJson } from './collab-trust.mjs';
import { label7w, serious } from './collab-quota.mjs';
import { claimedCriteria, ghFetch, itemStatus, workRef } from './collab-work.mjs';

export const closeCap = 5;
export const closeEveryMs = 60 * 60000;
export const closeStatePath = () => join(stateDir, 'state', 'item-close.json');
export const closeMarker = n => `${agentMarker} item-autoclose item=${n} -->`;
const names = labels => (labels ?? []).map(l => l?.name ?? l);

// The criterion → PR table of the closing comment: the first merged, reviewed PR that claims it.
export function evidenceOf(criteria, prs, reviewed) {
  const by = new Map();
  for (const pr of [...prs].filter(p => p.mergedAt).sort((a, b) => Date.parse(a.mergedAt) - Date.parse(b.mergedAt))) {
    if (!reviewed(pr)) continue;
    for (const id of claimedCriteria(pr.body)) if (criteria.includes(id) && !by.has(id)) by.set(id, pr.number);
  }
  return by;
}
export const closingComment = (item, criteria, by) => [
  `Đóng tự động: mọi tiêu chí của việc #${item} đã có PR gộp vào collab/integration, mỗi PR có Codex APPROVE ở đúng head đã gộp.`,
  '',
  '| Tiêu chí | PR |', '|---|---|',
  ...criteria.map(id => `| ${id} | #${by.get(id)} |`),
  '',
  'Thấy thiếu thì mở lại issue; máy không tự đóng lại lần thứ hai.',
  closeMarker(item),
].join('\n');

// `issues`: quotaIssues output (each issue's `startBlock` and `progress`), or a function that reads it, called
// only once the hour gate passes. Returns what each candidate did.
export function closeFinishedItems({ gh, issues, openPrs = [], now = Date.now(), cap = closeCap, fetch = ghFetch(gh), reviewed, statePath = closeStatePath(), log = () => {}, env = process.env } = {}) {
  if (String(env.LA_LANH_ITEM_CLOSE ?? '').toLowerCase() === 'off') return { status: 'off', closed: [], skipped: [] };
  const state = readJson(statePath, {});
  const last = Number(state.atMs) || 0;
  if (now - last < closeEveryMs) return { status: 'wait', closed: [], skipped: [] };
  const list = typeof issues === 'function' ? issues() : issues;
  const working = new Set(openPrs.map(p => workRef(p.body)).filter(Boolean));
  const closed = [];
  const skipped = [];
  const pending = { ...(state.pending ?? {}) };
  const closeIssue = n => gh.raw(['issue', 'close', String(n), '--repo', repo, '--reason', 'completed']);
  const skip = (item, why) => { skipped.push({ item, why }); log(`item close #${item}: ${why}`); };
  for (const i of list ?? []) {
    const n = names(i.labels);
    if (!n.includes(label7w) || !i.progress || i.progress.missing.length) continue;
    if (n.includes('needs-owner') || n.includes('incident') || n.includes('safety') || serious(i.labels)) { skip(i.number, 'việc của owner hoặc sự cố: không tự đóng'); continue; }
    if (working.has(i.number)) { skip(i.number, 'còn PR mở nêu việc này'); continue; }
    if (closed.length >= cap) { skip(i.number, `đã đóng ${cap} việc lượt này; lượt sau`); continue; }
    try {
      const { body, prs } = fetch(i.number);
      const s = itemStatus(body, prs, reviewed ? { reviewed } : {});
      if (s.ambiguous) { skip(i.number, `tiêu chí trùng mã (${s.ambiguous.join(', ')})`); continue; }
      if (!s.criteria.length || s.missing.length || !s.metAt) { skip(i.number, `chưa đủ bằng chứng có biên nhận${s.missing.length ? `: thiếu ${s.missing.join(', ')}` : ''}`); continue; }
      const seen = (gh.json(['issue', 'view', String(i.number), '--repo', repo, '--json', 'comments,state']) ?? {});
      if (seen.state === 'CLOSED') { skip(i.number, 'đã đóng'); continue; }
      const marked = (seen.comments ?? []).some(c => isTrusted(c) && String(c.body ?? '').includes(closeMarker(i.number)));
      if (marked && pending[i.number]) {
        // The comment is posted and the close failed last time: close now, without a second comment.
        closeIssue(i.number);
        delete pending[i.number];
        closed.push(i.number);
        log(`item close #${i.number}: đóng nốt lần trước còn dở`);
        continue;
      }
      if (marked) { skip(i.number, 'máy đã đóng một lần; owner mở lại thì để mở'); continue; }
      const by = evidenceOf(s.criteria, prs, reviewed ?? (x => s.prs.includes(x.number)));
      if (s.criteria.some(id => !by.has(id))) { skip(i.number, 'không dựng được bảng bằng chứng'); continue; }
      gh.comment('issue', i.number, closingComment(i.number, s.criteria, by));
      pending[i.number] = now;
      writeJson(statePath, { atMs: last, closed, pending });
      closeIssue(i.number);
      delete pending[i.number];
      closed.push(i.number);
      log(`item close #${i.number}: đã đóng, ${s.criteria.length} tiêu chí có PR`);
    } catch (error) { skip(i.number, `không đọc hoặc ghi được: ${clean(error.message, 160)}`); }
  }
  writeJson(statePath, { atMs: now, closed, pending });
  return { status: 'ran', closed, skipped };
}
