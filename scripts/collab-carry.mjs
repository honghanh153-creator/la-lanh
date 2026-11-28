// Approval carry-over (#977 AC3, rule R1). The author check merges collab/integration into the PR
// branch before it tests (collab-check.mjs: "branch must contain the latest integration"), so every
// sync makes a new head and the signed APPROVE of the old head stops counting. A full Codex review of
// an unchanged patch then costs a turn for nothing. The machine keeps the approval, with a new signed
// receipt for the new head ("giữ từ lần trước"), only when ALL of these hold:
//   1. the patch is unchanged: `git patch-id --stable` of the PR's own diff against its base is the
//      same at the approved head (on the approved base) and at the new head (on the current tip);
//   2. the approved base is an ancestor of the current tip (integration only moved forward);
//   3. no file changed on integration since the approved base is one of the PR's files, a file
//      those files import (JS/TS relative imports, Python imports), or a shared part (contracts,
//      migrations, lockfiles, package manifests, review rules and the reviewer itself).
// Anything unknown (missing commit, unreadable diff, empty patch) is a refusal, and Codex reviews.
// The check gate is unchanged: the new head still needs its own author check on the current tip.
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { bindReceipt, boundedTimeout, fixForwardIssue, integration, isSha, isShared, signReceipt, stateDir, verdictSeal, writeJson } from './collab-trust.mjs';

export { isShared, sharedPatterns } from './collab-trust.mjs';

const jsExts = ['', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json', '.d.ts'];
const jsRe = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g;
const jsCandidates = base => {
  const stems = [base, ...(/\.(m|c)?js$/.test(base) ? [base.replace(/\.(m|c)?js$/, '')] : [])];
  return stems.flatMap(s => [...jsExts.map(e => s + e), ...jsExts.slice(1).map(e => `${s}/index${e}`)]);
};
const pyCandidates = (root, mod) => {
  const base = posix.join(root, ...mod.split('.').filter(Boolean));
  return [`${base}.py`, `${base}/__init__.py`];
};
const ancestors = file => {
  const out = [];
  for (let d = posix.dirname(file); ; d = posix.dirname(d)) { out.push(d === '.' ? '' : d); if (d === '.' || d === '/') break; }
  return out;
};

// Every path a file could load from the repo, over-approximated: a name that does not exist only
// widens the watch list, which can only refuse a carry. `read(path)` returns the text or null.
export function importsOf(files, read) {
  const out = new Set();
  for (const file of files) {
    let text = null;
    try { text = read(file); } catch { text = null; }
    if (typeof text !== 'string') continue;
    if (/\.(m|c)?[jt]sx?$/.test(file)) {
      for (const m of text.matchAll(jsRe)) jsCandidates(posix.normalize(posix.join(posix.dirname(file), m[1]))).forEach(p => out.add(p));
    } else if (/\.py$/.test(file)) {
      for (const m of text.matchAll(/^\s*from\s+(\.*)([\w.]*)\s+import\s+\(?([^\n#]*)/gm)) {
        const names = m[3].split(',').map(n => n.trim().split(/\s+/)[0].replace(/[()]/g, '')).filter(n => /^\w+$/.test(n));
        const mods = [m[2], ...names.map(n => (m[2] ? `${m[2]}.${n}` : n))];
        let roots = ancestors(file);
        if (m[1]) { let d = posix.dirname(file); for (let i = 1; i < m[1].length; i += 1) d = posix.dirname(d); roots = [d === '.' ? '' : d]; }
        for (const root of roots) for (const mod of mods) if (mod) pyCandidates(root, mod).forEach(p => out.add(p));
      }
      for (const m of text.matchAll(/^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)/gm)) {
        for (const mod of m[1].split(',').map(s => s.trim())) for (const root of ancestors(file)) pyCandidates(root, mod).forEach(p => out.add(p));
      }
    }
  }
  return out;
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
    `Lời duyệt lần trước vẫn được tính: phần sửa y nguyên; từ \`${short(base)}\` tới \`${short(tip)}\` bản chung không đổi file của PR, file nó gọi tới hay phần dùng chung (luật R1).`,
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
  const patchId = (b, h) => {
    const diff = git(['diff', '--no-color', '--no-ext-diff', git(['merge-base', b, h]).trim(), h]);
    return diff.trim() ? git(['patch-id', '--stable'], diff).trim().split(/\s+/)[0] || null : null;
  };
  const names = args => git([...args, '-z']).split('\0').filter(Boolean);
  let problem;
  try {
    if (![from, base, head, tip].every(sha => ok(['cat-file', '-e', `${sha}^{commit}`]))) return { status: 'no-carry', reason: 'thiếu commit cũ trong bản review' };
    const before = patchId(base, from);
    const samePatch = Boolean(before) && before === patchId(tip, head);
    const forward = ok(['merge-base', '--is-ancestor', base, tip]);
    const changedOnBase = samePatch && forward ? names(['diff', '--name-only', base, tip]) : [];
    const mine = names(['diff', '--name-only', git(['merge-base', tip, head]).trim(), head]);
    const watch = new Set([...mine, ...importsOf(mine, p => readFileSync(join(dir, p), 'utf8'))]);
    problem = carryProblem({ samePatch, forward, changedOnBase, watch });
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
