// Approval carry-over (#977 AC3, rule R1). The author check merges collab/integration into the PR
// branch before it tests (collab-check.mjs: "branch must contain the latest integration"), so every
// sync makes a new head and the signed APPROVE of the old head stops counting. A full Codex review of
// an unchanged patch then costs a turn for nothing. The machine keeps the approval, with a new signed
// receipt for the new head ("giữ từ lần trước"), only when ALL of these hold:
//   1. the patch is unchanged byte for byte: the raw diff (modes, full blob ids) of the PR against its
//      merge base is the same at the approved head and at the new head;
//   2. the approved base is an ancestor of the current tip (integration only moved forward);
//   3. every PR file is a plain file that never runs (dependencyClosure), and no file changed on
//      integration since the approved base is one of them or a shared part (contracts, migrations,
//      lockfiles, package manifests, review rules and the reviewer itself).
// Anything unknown (missing commit, unreadable diff, a code or config file, empty patch) is a
// refusal, and Codex reviews.
// The check gate is unchanged: the new head still needs its own author check on the current tip.
import { join } from 'node:path';
import { bindReceipt, boundedTimeout, fixForwardIssue, integration, isSha, isShared, signReceipt, stateDir, verdictSeal, writeJson } from './collab-trust.mjs';

export { isShared, sharedPatterns } from './collab-trust.mjs';

// What the PR's files load (#977 AC3, rule R1). Only a POSITIVE proof keeps an approval
// (carry-premise decision; Codex on #982 @45fc952 and @67a892a): a file whose type never runs and
// loads nothing (docs, plain text, CSV, raster images), stored as a plain file. Code is UNKNOWN in any
// spelling: a static reader of import lines cannot prove what JavaScript reads at run time (a comment
// after `from`, a computed `process['getBuiltinModule']`, a constructor chain), so it is not tried.
// So are JSON and other config (consumers follow `extends`, `$ref`), SVG, links, submodules, an
// executable bit and every type not on the list. `exists`/`mode` read the head tree; `watch` is
// the PR's own files.
const inertRe = /\.(md|txt|csv|png|jpe?g|gif|webp|ico)$/i;
export function dependencyClosure(files, { exists, mode = () => '100644' } = {}) {
  const watch = new Set(files);
  for (const file of files) {
    if (!exists(file)) continue;
    if (mode(file) !== '100644') return { watch, problem: `${file} là link, submodule hoặc file chạy được` };
    if (!inertRe.test(file)) return { watch, problem: `${file} là code hoặc cấu hình, không chứng minh được nó tải gì` };
  }
  return { watch, problem: null };
}

// Pure decision: null when the approval may be kept, else the reason it may not.
export function carryProblem({ samePatch, forward, changedOnBase, watch }) {
  if (!samePatch) return 'phần sửa đã đổi so với lần duyệt';
  if (!forward) return `base lúc duyệt không nằm trên ${integration} hiện tại`;
  if (!Array.isArray(changedOnBase)) return 'không đọc được file đã đổi trên bản chung';
  const hit = changedOnBase.filter(p => watch.has(p) || isShared(p));
  return hit.length ? `bản chung đổi file PR dùng tới: ${hit.slice(0, 5).join(', ')}${hit.length > 5 ? ', …' : ''}` : null;
}

const short = sha => String(sha).slice(0, 12);
export function renderCarry({ head, from, base, tip, p2, fixIssue, receipt }) {
  return [
    `Review verdict: APPROVE @ ${head}`,
    `Reviewer: máy (giữ từ lần trước @ ${from}, scripts/collab-carry.mjs)`,
    '',
    `Lời duyệt lần trước vẫn được tính: PR chỉ có tài liệu/ảnh, phần sửa y nguyên; từ \`${short(base)}\` tới \`${short(tip)}\` bản chung không đổi file của PR hay phần dùng chung (luật R1).`,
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
  const names = args => git([...args, '-z']).split('\0').filter(Boolean);
  let problem;
  try {
    if (![from, base, head, tip].every(sha => ok(['cat-file', '-e', `${sha}^{commit}`]))) return { status: 'no-carry', reason: 'thiếu commit cũ trong bản review' };
    const before = rawDiff(base, from);
    const samePatch = before !== '' && before === rawDiff(tip, head);
    const forward = ok(['merge-base', '--is-ancestor', base, tip]);
    const changedOnBase = samePatch && forward ? names(['diff', '--name-only', '--no-renames', base, tip]) : [];
    const mine = names(['diff', '--name-only', '--no-renames', git(['merge-base', tip, head]).trim(), head]);
    // File modes from the head commit, not the working tree, so what is checked is what merges
    // (Codex on #982: a symlink's blob is its target path, not what it points to).
    const tree = new Map(names(['ls-tree', '-r', head]).map(line => { const [meta, path] = line.split('\t'); return [path, meta.split(' ')[0]]; }));
    const deps = samePatch && forward ? dependencyClosure(mine, { exists: p => tree.has(p), mode: p => tree.get(p) }) : { watch: new Set(), problem: null };
    problem = carryProblem({ samePatch, forward, changedOnBase, watch: deps.watch }) ?? (deps.problem && `không chắc file PR dùng tới (${deps.problem})`);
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
