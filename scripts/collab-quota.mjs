// The day's work list with seats kept for the 7-week plan (owner 15.11.2026, "Bắt đầu": at least 2
// of the 10–12 daily items come from docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md; a serious
// incident may still go first). One list per day: the morning list is used when it passes the same
// rules, otherwise the machine picks with the same function and says why.
// Plan critiqued by Codex on 15.11 (SỬA), points taken:
// - seats are counted per work item (`Việc: #N`), not per PR: two PRs of one item take one seat;
// - one candidate set for every path: workable PRs and 7-week task issues with no PR yet;
// - the 7-week class comes from GitHub labels read here, never from what the morning list claims;
// - tracker issues (no "## Tiêu chí đạt") are not items; drafts, needs-owner and other holds are
//   not candidates;
// - a label read that fails leaves the quota unknown (said so), never "no 7-week items";
// - serious incidents (issue labelled `incident` without `severity:P2` or lower, or a PR doing such an issue)
//   go first and are listed apart, outside the 10–12 count, so they never take a kept seat; overload
//   is reported, not silently resolved.
import { join } from 'node:path';
import { agentMarker, isTrusted, readJson, repo, stateDir } from './collab-trust.mjs';
import { claimedCriteria, issueCriteria, workRef } from './collab-work.mjs';
import { isMain } from './is-main.mjs';

export const label7w = 'ke-hoach-7-tuan';
export const min7w = 2;
// #1418 (G3, owner 26.12.2026, "mỗi ngày làm ít nhất 10 việc"): the day's list is 10–12 items, not 3–5. With 3–5
// items and WIP 3 + 3 the loop could not reach ten finished items however well it ran.
export const planCap = 12;
export const planFloor = 10;
const names = labels => (labels ?? []).map(l => l?.name ?? l);
// L60 (21.11.2026): hotfix #863 had `incident` without a severity, so the loop did not take it first
// while collab/integration was red. An incident is serious unless it is explicitly marked lower
// (`severity:P2` or below): a missing severity fails safe, first in line.
// FIX-999 (review of #999, L92): with the PR's and the issue's labels read together, an explicit
// `severity:P0`/`severity:P1` on either side wins over a known lower severity on the other, so a real
// high incident is not demoted. A missing severity on one side never outweighs a P2 on the other (#996).
// A severity label outside P0..P9 is unknown and ignored, so it fails safe like a missing one.
const highSeverity = n => n.some(x => /^severity:P[01]$/.test(x));
const lowSeverity = n => n.some(x => /^severity:P[2-9]$/.test(x));
export const serious = labels => { const n = names(labels); return n.includes('incident') && (highSeverity(n) || !lowSeverity(n)); };

// Three-agent dispatch 28.11.2026, part D. Two reasons an open 7-week issue with no open PR must not
// start new work by itself (they never hide an incident, and never touch a unit that has an open PR):
// - a merged PR already names it (`Việc: #N`): #714 and #715 stayed open after #875/#876 merged, and
//   the planner kept starting them again. Whatever is left needs a person to close the issue or open
//   a follow-up, not a fresh start;
// - the hold on new UI and features: while the owner has not approved the master UI (host file
//   `state/ui-master-approval.json`, only its `status` is read), an issue-only unit starts only
//   when it is labelled ops, content, privacy or process. Unlabelled counts as held (fail safe).
export const uiApprovalPath = () => join(stateDir, 'state', 'ui-master-approval.json');
export const uiHoldOpen = ['area:ops', 'area:content', 'area:privacy'];
// A missing file means this host never set the hold; a file with any status other than approved holds.
// The owner's approval of 28.11 was recorded as `owner_approved_for_integration`; reading only
// `^approved` kept every feature issue held for eleven days after she approved. Approved means the
// status is `approved` or `owner_approved`, alone or followed by `_<scope>`; anything else holds.
export const uiApproved = status => /^(owner_)?approved(_|$)/i.test(String(status ?? ''));
export function uiHold({ path = uiApprovalPath() } = {}) {
  const s = readJson(path, null);
  if (!s) return false;
  return !uiApproved(s.status);
}
export const mergedBase = 'collab/integration';
// BT1 step 0 (owner 28.11.2026, 3-agent coordination): while `drainAt` or more PRs are open, the plan
// holds only work already in progress (units with an open PR) plus incidents and safety issues. No
// issue-only unit starts, so the open queue drains before new work opens.
// CJ1 (owner 03.12.2026): the drain counts only the PRs the machine can work on. A draft, a PR
// labelled needs-owner and a PR stacked on another PR (its base is not collab/integration) wait for
// someone else, so they do not hold new work. A PR whose base is unknown still counts (fail safe).
export const drainAt = 15;
export const drainHeld = pr => pr?.isDraft === true || names(pr?.labels).includes('needs-owner')
  || (typeof pr?.baseRefName === 'string' && pr.baseRefName !== mergedBase);
export const drainState = prs => {
  const all = Array.isArray(prs) ? prs : [];
  const open = all.filter(pr => !drainHeld(pr)).length;
  return { on: open >= drainAt, open, at: drainAt, total: all.length, held: all.length - open };
};
export const drainReason = d => `đang dọn PR mở (${d.open} PR máy làm tiếp được ≥ ${d.at})`;
// Codex r1 on #978: the exemption has to be reachable. Any incident (also `severity:P2`) and any issue
// labelled `safety` is read by `quotaIssues` and is a unit in `workUnits`, with or without the 7-week label.
export const safetyLabel = 'safety';
export const drainExempt = labels => { const n = names(labels); return serious(labels) || n.includes('incident') || n.includes(safetyLabel); };
// R7 (owner 16.11: incidents and safety work go first). #978 follow-up: a unit labelled `safety` (on
// the PR or on its item issue) goes first and apart like a serious incident, also while the queue
// drains; before, a standalone safety issue was admitted but 15 ordinary PRs took every seat. Being
// drain-exempt is wider than being urgent: an incident marked `severity:P2` or lower is exempt only.
export const urgent = labels => serious(labels) || names(labels).includes(safetyLabel);
// #996 (L92): a PR's urgency reads its own labels and its item issue's labels together, as workUnits
// does, so `incident` on one side and `severity:P2` on the other is a P2 incident, not urgent. Before,
// the file gate and the lanes read each side alone and let such a PR hold a safety PR. `itemLabels`
// maps each read item issue to its label names (the file gate and the lanes read it); unread facts
// (null) give an empty map, so only the PR's own labels count.
// `withItem` is that joined list; fileRank reads `incident` from it too, so a P2 incident ranks the same
// whichever side carries the label.
export const itemLabels = issues => new Map((issues ?? []).map(i => [i.number, names(i.labels)]));
export const withItem = (prLabels, items, item) => [...names(prLabels), ...(items?.get(item) ?? [])];
export const urgentWith = (prLabels, items, item) => urgent(withItem(prLabels, items, item));
// The criteria a PR claims, ranges included ("#714 AC1–AC5" names AC1 to AC5): one reader, in collab-work.mjs.
export const claimedIds = claimedCriteria;
// Item number → { pr: the first merged PR that names it, claimed: every criterion those PRs claim }.
export function mergedItems(prs) {
  const out = new Map();
  if (!Array.isArray(prs)) throw new Error('danh sách PR đã merge không đọc được');
  for (const p of [...prs].sort((a, b) => a.number - b.number)) {
    const n = workRef(p.body);
    if (!n) continue;
    const e = out.get(n) ?? { pr: p.number, claimed: new Set(), by: new Map() };
    // #1416: which merged PR first took each criterion, for the follow-up note and the closing comment.
    for (const id of claimedIds(p.body)) { e.claimed.add(id); if (!e.by.has(id)) e.by.set(id, p.number); }
    out.set(n, e);
  }
  return out;
}
// #1416 (G1, owner 26.12.2026): what the merged PRs of an item left. `missing` is the criteria no merged PR
// claims; `by` maps each claimed criterion to the PR that took it. Null when no merged PR names the item.
export function itemProgress(issue, merged = new Map()) {
  const done = merged.get(issue.number);
  if (!done) return null;
  return { pr: done.pr, missing: issueCriteria(issue.body).filter(id => !done.claimed.has(id)), by: Object.fromEntries(done.by ?? []) };
}
// Why an issue may not start by itself, or null.
// #1416: a criterion left over after a merged PR is no longer a lock ("cần mở việc tiếp" with no step
// that opened it left 17 plan items still for five days). It is a follow-up: the issue is ready, ahead
// of new issues, and takes only the criteria still missing (workUnits). A fully met issue stays blocked
// until the tick closes it with the evidence (collab-item-close.mjs).
export function startBlock(issue, { merged = new Map(), hold = false, mergedKnown = true } = {}) {
  const n = names(issue.labels);
  if (serious(issue.labels)) return null;
  if (!mergedKnown) return 'chưa đọc được PR đã merge';
  const progress = itemProgress(issue, merged);
  if (progress && !progress.missing.length) return `đã có PR #${progress.pr} merge, đủ tiêu chí; cần đóng issue`;
  // The UI hold is about new screens and features; an incident or safety issue is neither.
  if (hold && !drainExempt(issue.labels) && !n.some(l => uiHoldOpen.includes(l))) return 'đang giữ UI và tính năng mới';
  return null;
}

// Open issues that matter to the quota: 7-week items and serious incidents. Throws on a failed issue
// read. Each issue carries `startBlock` (part D); a failed merged-PR read blocks every non-incident start.
// Codex r1 on #954: the merged history must be read whole (517 PRs on 28.11, past the old 300). A page
// that reaches `mergedLimit` may hide older PRs, so it counts as unread (fail safe), never as complete.
// `readMerged: false` skips that read for a caller that only keeps incidents, which it never blocks.
export const mergedLimit = 5000;
export function readMergedItems(gh, { limit = mergedLimit } = {}) {
  const prs = gh.json(['pr', 'list', '--repo', repo, '--state', 'merged', '--base', mergedBase, '--limit', String(limit), '--json', 'number,body']);
  if (!Array.isArray(prs)) throw new Error('danh sách PR đã merge không đọc được');
  if (prs.length >= limit) throw new Error(`có từ ${limit} PR đã merge, chưa đọc hết`);
  return mergedItems(prs);
}
export function quotaIssues(gh, { hold = uiHold(), readMerged = true, limit = mergedLimit } = {}) {
  const read = label => gh.json(['issue', 'list', '--repo', repo, '--state', 'open', '--label', label, '--limit', '200', '--json', 'number,title,labels,body']);
  const byNumber = new Map();
  for (const label of [label7w, 'incident', safetyLabel]) for (const i of read(label) ?? []) byNumber.set(i.number, i);
  let merged = new Map();
  let mergedKnown = true;
  if (readMerged) { try { merged = readMergedItems(gh, { limit }); } catch { mergedKnown = false; } } else mergedKnown = false;
  return [...byNumber.values()].map(i => {
    const progress = mergedKnown ? itemProgress(i, merged) : null;
    return { ...i, startBlock: startBlock(i, { merged, hold, mergedKnown }), ...(progress ? { progress } : {}) };
  });
}

// Work units in priority order (turns are already sorted). One unit per `Việc: #N` (else per PR);
// a unit is 7-week or an incident when any of its PRs or its item issue carries the label.
// Issue-only units (7-week task issues with criteria, no open PR, not needs-owner) come after PRs;
// one with a `startBlock` (part D) is listed as not ready, with the reason, so it is never picked.
export function workUnits({ turns, prs, issues }) {
  const drain = drainState(prs);
  const prLabels = new Map((prs ?? []).map(p => [p.number, names(p.labels)]));
  const issueBy = new Map((issues ?? []).map(i => [i.number, i]));
  const units = new Map();
  for (const t of turns) {
    const key = t.item ? `item:${t.item}` : `pr:${t.number}`;
    const labels = [...(prLabels.get(t.number) ?? []), ...names(issueBy.get(t.item)?.labels)];
    const u = units.get(key) ?? { key, item: t.item ?? null, prs: [], turns: [], plan7w: false, incident: false, area: t.area, title: t.title };
    u.prs.push(t.number);
    u.turns.push(t);
    u.plan7w ||= labels.includes(label7w);
    u.incident ||= urgent(labels);
    units.set(key, u);
  }
  const out = [...units.values()].map(u => ({ ...u, ready: u.turns.some(t => t.turn !== 'hold') }));
  const named = new Set(out.filter(u => u.item).map(u => u.item));
  const issueUnits = [];
  for (const i of issues ?? []) {
    const n = names(i.labels);
    if (named.has(i.number) || n.includes('needs-owner') || !issueCriteria(i.body).length) continue;
    if (!n.includes(label7w) && !drainExempt(i.labels)) continue;
    const block = i.startBlock ?? (drain.on && !drainExempt(i.labels) ? drainReason(drain) : null);
    const followUp = i.progress?.missing?.length ? { pr: i.progress.pr, missing: i.progress.missing, by: i.progress.by ?? {} } : null;
    issueUnits.push({ key: `item:${i.number}`, item: i.number, prs: [], turns: [], plan7w: n.includes(label7w), incident: urgent(i.labels), area: 'feature', title: i.title, ready: !block, start: !block, ...(followUp ? { followUp } : {}), ...(block ? { skip: block } : {}) });
  }
  // #1416: an item a merged PR left unfinished goes before an issue nobody has started.
  out.push(...issueUnits.filter(u => u.followUp), ...issueUnits.filter(u => !u.followUp));
  return out;
}

// The day's list. Incidents first and apart; then min(2, ready 7-week units) kept seats; then the
// rest by priority, up to the cap. `fixed` (keys already picked, e.g. after `Bỏ #N`) stay first.
export function pickPlan(units, { cap = planCap, need = min7w, fixed = [] } = {}) {
  const ready = units.filter(u => u.ready);
  const incidents = ready.filter(u => u.incident);
  const pool = ready.filter(u => !u.incident);
  const keep = pool.filter(u => fixed.includes(u.key));
  const rest = pool.filter(u => !fixed.includes(u.key));
  const available7w = pool.filter(u => u.plan7w).length;
  const want = Math.min(need, available7w);
  const picked = [...keep];
  for (const u of rest.filter(u => u.plan7w)) if (picked.filter(p => p.plan7w).length < want && picked.length < cap) picked.push(u);
  for (const u of rest) if (!picked.includes(u) && picked.length < cap) picked.push(u);
  const order = new Map(pool.map((u, i) => [u.key, i]));
  picked.sort((a, b) => order.get(a.key) - order.get(b.key));
  // Shortage is against the owner's target (2), not the feasible count (Codex r1 on #544).
  return { items: picked, incidents, available7w, want, short7w: Math.max(0, need - picked.filter(p => p.plan7w).length) };
}

// The morning list (trusted comment with `morning-prep date=D` and `items=pr:N,item:M,...`), checked
// against the same units: every ref resolves to a ready unit, no unit twice, within the cap, and at
// least min(2, ready 7-week units) 7-week units by the labels read here.
export function prepRefs(comments, date) {
  const c = (comments ?? []).filter(x => isTrusted(x) && String(x.body ?? '').includes(`${agentMarker} morning-prep date=${date}`)).at(-1);
  if (!c) return null;
  const m = /items=([\w:,]+)/.exec(String(c.body));
  if (!m) return { refs: null };
  return { refs: m[1].split(',').filter(Boolean) };
}

export function checkPrep(refs, units, { cap = planCap, need = min7w, min = planFloor } = {}) {
  const reasons = [];
  if (!Array.isArray(refs) || !refs.length) return { ok: false, reasons: ['danh sách sáng không có phần máy đọc được (items=)'] };
  const picked = [];
  for (const ref of refs) {
    const m = /^(pr|item):(\d+)$/.exec(ref);
    if (!m) { reasons.push(`không hiểu "${ref}"`); continue; }
    const n = Number(m[2]);
    const u = m[1] === 'pr' ? units.find(x => x.prs.includes(n)) : units.find(x => x.item === n);
    if (!u) { reasons.push(`${ref} không có trong danh sách việc mở`); continue; }
    if (!u.ready) { reasons.push(`${ref} đang giữ${u.skip ? ` (${u.skip})` : ''}, chưa làm được`); continue; }
    if (picked.includes(u)) { reasons.push(`${ref} trùng việc ${u.key}`); continue; }
    picked.push(u);
  }
  const counted = picked.filter(u => !u.incident);
  if (counted.length > cap) reasons.push(`quá ${cap} việc`);
  // At least 3 items when 3 are ready (Codex r1 on #544).
  const readyCount = units.filter(u => u.ready && !u.incident).length;
  if (counted.length < Math.min(min, readyCount)) reasons.push(`chỉ có ${counted.length} việc, cần ${Math.min(min, readyCount)}`);
  const available7w = units.filter(u => u.ready && !u.incident && u.plan7w).length;
  const want = Math.min(need, available7w);
  const have = counted.filter(u => u.plan7w).length;
  if (have < want) reasons.push(`chỉ có ${have} việc kế hoạch 7 tuần, cần ${want}`);
  // Every ready serious incident goes first, listed or not (Codex r1 on #544).
  return { ok: reasons.length === 0, reasons, items: counted, incidents: units.filter(u => u.ready && u.incident), available7w, want, short7w: Math.max(0, need - have) };
}

// The one list of the day: the morning list when it passes, else the machine's pick, with a note.
// Part D: issues that may not start by themselves are named in the note, with the reason.
export const skipNote = units => {
  const skipped = units.filter(u => u.skip);
  if (!skipped.length) return '';
  const shown = skipped.slice(0, 5).map(u => `#${u.item} (${u.skip})`).join(', ');
  return ` Không mở việc mới: ${shown}${skipped.length > 5 ? ` và ${skipped.length - 5} việc khác` : ''}.`;
};
// `size`: { cap, floor } of the day's list; the default is the 10–12 of #1418.
export function dayList({ units, comments, date, size = {} }) {
  const cap = size.cap ?? planCap;
  const prep = prepRefs(comments, date);
  const skipped = skipNote(units);
  if (prep) {
    const c = checkPrep(prep.refs, units, { cap, min: size.floor ?? planFloor });
    if (c.ok) return { source: 'prep', note: `Theo danh sách chuẩn bị buổi sáng.${skipped}`, ...c };
    return { source: 'machine', note: `Máy chọn lại vì danh sách buổi sáng chưa đạt: ${c.reasons.join('; ')}.${skipped}`, ...pickPlan(units, { cap }) };
  }
  return { source: 'machine', note: `Chưa có danh sách buổi sáng; máy chọn theo cùng luật.${skipped}`, ...pickPlan(units, { cap }) };
}

// What is recorded in the day state (L11: fixed at plan time).
// A unit's stable key (item:N, or pr:N when the PR names no item).
export const unitKey = t => (t.item ? `item:${t.item}` : `pr:${t.number}`);
export const plannedEntry = u => ({ ...(u.item ? { item: u.item } : { pr: u.prs[0] }), plan7w: Boolean(u.plan7w), ...(u.incident ? { incident: true } : {}), ...(u.start ? { start: true } : {}), ...(u.followUp ? { remaining: u.followUp.missing } : {}) });

if (isMain(import.meta.url)) {
  // Morning-prep self-check: node scripts/collab-quota.mjs --check "pr:491,item:512"
  const at = process.argv.indexOf('--check');
  if (at < 0) { process.stderr.write('Usage: node scripts/collab-quota.mjs --check "pr:N,item:M,..."\n'); process.exit(2); }
  const { makeGh } = await import('./collab-trust.mjs');
  const { turnsFor } = await import('./collab-turn.mjs');
  try {
    const gh = makeGh();
    const prs = gh.openPrs();
    const issues = quotaIssues(gh);
    const units = workUnits({ turns: turnsFor(prs, { baseFiles: gh.compareFiles, issues }), prs, issues });
    const r = checkPrep(String(process.argv[at + 1] ?? '').split(',').filter(Boolean), units);
    process.stdout.write(`${JSON.stringify({ ok: r.ok, reasons: r.reasons, plan7w: r.items?.filter(u => u.plan7w).map(u => u.key), want: r.want })}\n`);
    process.exitCode = r.ok ? 0 : 3;
  } catch (error) { process.stderr.write(`chưa xác định được quota: ${String(error.message).slice(0, 200)}\n`); process.exitCode = 1; }
}
