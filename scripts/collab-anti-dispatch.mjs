// Bounded hand-over of Anti's fix items to Anti's own path (Anti review C, #1074, 05.12.2026).
// The tick splits fix items by their real writer (partitionFixes); Anti's part is under
// writers.anti in the one queue file. This step moves at most one of those items through the native
// admitted path, collab-anti-job.mjs: open (the host makes its own worktree from the PR head and
// sends Anti a text-only brief) → step (read the answer; the host applies the patch and commits it
// on agent/anti/<pr>-fix-pr<pr>). One job at a time, one open or one step per round.
// It never pushes, comments, labels or merges. Putting that commit on the PR needs a general
// publication permission for Anti fixes, which does not exist (only #950 has its own), so an applied
// job is held with that gate named, and no new job opens while it is held.
// DEFAULT OFF. Each gate is named when it is missing:
//   switch  <stateDir>/state/anti-dispatch.json { "on": true }, written by a person, never by code;
//   bridge  scripts/collab-antigravity.mjs on this checkout (PR #894/#899, owner: cost/access);
//   publish a general publication permission for Anti fixes (none yet).
// With the switch or the bridge missing nothing is fetched, opened or read: the round reports
// `blocked` with what is missing. It adds no queue and starts no CLI, RPC or agent by itself.
import { join } from 'node:path';
import { openJob, readJob, stepJob, taskChars } from './collab-anti-job.mjs';
import { trustedGit } from './collab-anti-patch.mjs';
import { clean, readJson, stateDir } from './collab-trust.mjs';

export const switchPath = (home = stateDir) => join(home, 'state', 'anti-dispatch.json');
export const maxScopeFiles = 20;
export const gates = {
  switch: 'bộ giao việc Anti đang tắt (mặc định; chỉ người bật bằng state/anti-dispatch.json)',
  bridge: 'chưa có cầu nối Antigravity trên collab/integration (PR #894/#899 chờ owner: chi phí/quyền)',
  publish: 'chưa có quyền đăng chung bản sửa của Anti lên PR (quyền riêng chỉ cho #950); commit giữ trên nhánh việc',
};
const isSha = v => /^[0-9a-f]{40}$/.test(String(v ?? ''));

// On only for an object whose `on` is exactly true. Anything else (no file, unreadable, other value) is off.
export function readSwitch(home = stateDir) {
  const s = readJson(switchPath(home), null);
  return s !== null && typeof s === 'object' && s.on === true;
}

// What is missing to open or read a job, and what is missing to publish its commit.
export function missingGates({ switchOn = false, transport = null, publication = false } = {}) {
  return {
    run: [...(switchOn ? [] : [gates.switch]), ...(transport ? [] : [gates.bridge])],
    publish: publication ? [] : [gates.publish],
  };
}

// The latest REQUEST_CHANGES text from a trusted comment, clipped; machine text only, no names.
export function latestFindings(pr) {
  const c = [...(pr?.comments ?? [])].reverse().find(x => x?.authorAssociation === 'OWNER' && /^Review verdict: REQUEST_CHANGES\b/.test(String(x.body ?? '')));
  return c ? clean(String(c.body), 1400) : '';
}

// The brief for one Anti fix item, or the reasons it cannot go out.
export function antiFixBrief(item, pr) {
  const reasons = [];
  const files = [...new Set((item?.files ?? []).filter(f => typeof f === 'string' && f && !f.endsWith('/')))];
  if (!Number.isInteger(item?.number) || item.number < 1) reasons.push('thiếu số PR');
  if (!isSha(item?.head)) reasons.push('thiếu head đầy đủ của PR');
  if (!files.length) reasons.push('PR không có file để cho Anti xem');
  if (files.length > maxScopeFiles) reasons.push(`PR có ${files.length} file, quá ${maxScopeFiles}`);
  if (reasons.length) return { ok: false, reasons };
  const findings = latestFindings(pr);
  const task = clean([
    `Sửa PR #${item.number} (head ${item.head.slice(0, 12)}) theo phản hồi review mới nhất. Chỉ sửa các file được cho xem.`,
    `Lý do máy ghi: ${clean(item.reason ?? '', 200)}`,
    findings ? `Phản hồi review: ${findings}` : 'Không đọc được phản hồi review; chỉ sửa khi lý do đã rõ.',
  ].join('\n'), taskChars);
  return { ok: true, issue: item.number, slug: `fix-pr${item.number}`, scope: files, task, base: item.head };
}

// One round. `part` is the tick's Anti fix items (full turns); `prs` the open PRs they come from.
// Returns { status, missing?, ... }. Injected: job/open/step (collab-anti-job), fetchHead, repoRoot.
export function antiDispatchStep({ part = [], prs = [], switchOn = false, transport = null, publication = false, home = stateDir,
  job = readJob, open = openJob, step = stepJob, repoRoot = () => trustedGit(['rev-parse', '--show-toplevel'], { cwd: process.cwd() }).trim(),
  fetchHead = (root, n) => trustedGit(['fetch', '-q', '--no-tags', 'origin', `refs/pull/${n}/head`], { cwd: root, timeout: 60000 }) } = {}) {
  const missing = missingGates({ switchOn, transport, publication });
  if (missing.run.length) return { status: 'blocked', missing: [...missing.run, ...missing.publish], items: part.length };
  const live = job(home);
  if (live?.status === 'applied') {
    // Held until a person publishes it or drops it: nothing new opens meanwhile (bounded: one job).
    return { status: 'held', job: `${live.issue}-${live.slug}`, branch: live.branch, commit: live.commit, missing: missing.publish };
  }
  if (live && ['asked', 'opening', 'unreadable', 'held-cleanup'].includes(live.status)) {
    const r = step({ transport, home }) ?? { status: 'none' };
    return r.status === 'applied' ? { ...r, status: 'held', missing: missing.publish } : r;
  }
  const item = part[0];
  if (!item) return { status: 'idle' };
  const brief = antiFixBrief(item, prs.find(p => p.number === item.number));
  if (!brief.ok) return { status: 'refused', pr: item.number ?? null, reasons: brief.reasons };
  const root = repoRoot();
  try { fetchHead(root, item.number); } catch { return { status: 'refused', pr: item.number, reasons: ['không lấy được head của PR'] }; }
  const r = open({ issue: brief.issue, slug: brief.slug, scope: brief.scope, task: brief.task, base: brief.base, repoRoot: root, transport, home });
  return { ...r, pr: item.number };
}
