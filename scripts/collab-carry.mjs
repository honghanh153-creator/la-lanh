// Approval carry-over (#977 AC3, rule R1). The author check merges collab/integration into the PR
// branch before it tests (collab-check.mjs: "branch must contain the latest integration"), so every
// sync makes a new head and the signed APPROVE of the old head stops counting. A full Codex review of
// an unchanged artifact then costs a turn for nothing. The machine keeps the approval, with a new
// signed receipt for the new head ("giữ từ lần trước"), only when ALL of these hold:
//   1. the whole artifact is unchanged: the tree of the new head is the tree of the approved head,
//      and the tree of the current tip is the tree of the approved base (BT1 ruling on #982: no file
//      type, extension or import list proves that a change elsewhere does not reach the PR — a .txt
//      can run as CommonJS, a deleted module can gain an importer, a doc can gain a reader — so only
//      "nothing changed at all" is a proof);
//   2. the patch is unchanged byte for byte: the raw diff (modes, full blob ids) of the PR against its
//      merge base is the same at the approved head and at the new head, and not empty;
//   3. the approved base is an ancestor of the current tip (integration only moved forward).
// Anything else (missing commit, unreadable tree or diff, any change on either side) is UNKNOWN, and
// Codex reviews as usual. Limit: this only saves syncs where integration moved without changing its
// content (empty or reverted commits); a sync that brings real changes is reviewed again.
// The check gate is unchanged: the new head still needs its own author check on the current tip.
import { join } from 'node:path';
import { bindReceipt, boundedTimeout, fixForwardIssue, integration, isSha, signReceipt, stateDir, verdictSeal, writeJson } from './collab-trust.mjs';

const list = files => `${files.slice(0, 5).join(', ')}${files.length > 5 ? ', …' : ''}`;
// Pure decision: null when the approval may be kept, else the reason it may not. `baseChanged` is the
// list of paths that differ between the approved base and the tip (null when unreadable).
export function carryProblem({ samePatch, forward, sameBase, sameHead, baseChanged = [] }) {
  if (!samePatch) return 'phần sửa đã đổi so với lần duyệt';
  if (!forward) return `base lúc duyệt không nằm trên ${integration} hiện tại`;
  if (!sameBase) return Array.isArray(baseChanged) && baseChanged.length ? `bản chung đã đổi nội dung từ lần duyệt: ${list(baseChanged)}` : 'bản chung đã đổi nội dung từ lần duyệt';
  if (!sameHead) return 'nội dung PR khác lần duyệt';
  return null;
}

const short = sha => String(sha).slice(0, 12);
export function renderCarry({ head, from, base, tip, p2, fixIssue, receipt }) {
  return [
    `Review verdict: APPROVE @ ${head}`,
    `Reviewer: máy (giữ từ lần trước @ ${from}, scripts/collab-carry.mjs)`,
    '',
    `Lời duyệt lần trước vẫn được tính: nội dung PR y nguyên, và từ \`${short(base)}\` tới \`${short(tip)}\` nội dung bản chung không đổi (luật R1).`,
    '',
    ...(fixIssue ? [`Fix-forward: #${fixIssue}`, ''] : []),
    `Base lúc review: \`${integration}\` @ \`${short(tip)}\``,
    verdictSeal({ head, p2, base: tip, receipt }),
  ].join('\n');
}
export const isCarried = body => /^Reviewer: máy \(giữ từ lần trước/m.test(String(body ?? ''));
// The full head whose approval was kept, so audits can follow it back to the Codex review.
export const carriedFrom = body => /^Reviewer: máy \(giữ từ lần trước @ ([0-9a-f]{40})\b/m.exec(String(body ?? ''))?.[1] ?? null;

// `prior`: the latest counted verdict from reviewState (signed, with `seal`). `dir`: a clone with
// both heads, both bases and the PR head checked out (codex-review.mjs prepareClone). Returns
// { status: 'carried', … } after posting, or { status: 'no-carry', reason } and posts nothing.
export function tryCarry(pr, { prior, dir, run, gh, left = () => Infinity }) {
  const head = pr.headRefOid;
  const tip = pr.baseTipOid;
  const from = prior?.verdict?.sha;
  const base = prior?.seal?.base;
  if (prior?.verdict?.verdict !== 'APPROVE' || !prior.seal || !isSha(from) || !isSha(base) || !isSha(head) || !isSha(tip)) return { status: 'no-carry', reason: 'không có lời duyệt đã ký để giữ' };
  if (from === head && base === tip) return { status: 'no-carry', reason: 'lời duyệt đã đúng head và base' };
  const git = (args, input) => String(run('/usr/bin/git', args, { cwd: dir, encoding: 'utf8', input, timeout: boundedTimeout(120000, left), maxBuffer: 64 * 1024 * 1024 }));
  const ok = args => { try { git(args); return true; } catch { return false; } };
  // Byte-exact (Codex on #982: patch-id ignores whitespace, so 'read only' → 'readonly' kept the
  // approval): the raw diff lists mode and full blob id of every path on both sides.
  const rawDiff = (b, h) => git(['diff', '--raw', '--no-renames', '--no-abbrev', '-z', git(['merge-base', b, h]).trim(), h]);
  const tree = sha => git(['rev-parse', '--verify', `${sha}^{tree}`]).trim();
  let problem;
  try {
    if (![from, base, head, tip].every(sha => ok(['cat-file', '-e', `${sha}^{commit}`]))) return { status: 'no-carry', reason: 'thiếu commit cũ trong bản review' };
    const before = rawDiff(base, from);
    const samePatch = before !== '' && before === rawDiff(tip, head);
    const forward = ok(['merge-base', '--is-ancestor', base, tip]);
    const sameBase = tree(base) === tree(tip);
    const sameHead = tree(from) === tree(head);
    const baseChanged = samePatch && forward && !sameBase ? git(['diff', '--name-only', '--no-renames', '-z', base, tip]).split('\0').filter(Boolean) : [];
    problem = carryProblem({ samePatch, forward, sameBase, sameHead, baseChanged });
  } catch (error) { problem = `không so được phần sửa (${String(error?.message ?? error).slice(0, 120)})`; }
  if (problem) return { status: 'no-carry', reason: problem };
  const p2 = prior.seal.p2;
  const fixIssue = fixForwardIssue(prior.body);
  const receipt = signReceipt({ kind: 'verdict', pr: pr.number, head, base: tip, result: 'APPROVE', p2 });
  const posted = gh.comment('pr', pr.number, renderCarry({ head, from, base, tip, p2, fixIssue, receipt }));
  const bound = bindReceipt({ kind: 'verdict', pr: pr.number, id: receipt, url: posted });
  writeJson(join(stateDir, 'logs', `carry-${new Date().toISOString().replace(/[:.]/g, '-')}-pr${pr.number}.json`), { pr: pr.number, head, from, base, tip, receipt, bound, fixIssue, at: new Date().toISOString() });
  return { status: 'carried', verdict: 'APPROVE', from, bound };
}
