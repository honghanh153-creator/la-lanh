// Approval carry-over (#977 AC3, rule R1). The author check merges collab/integration into the PR
// branch before it tests (collab-check.mjs: "branch must contain the latest integration"), so every
// sync makes a new head and the signed APPROVE of the old head stops counting. A full Codex review of
// an unchanged patch then costs a turn for nothing. The machine keeps the approval, with a new signed
// receipt for the new head ("giữ từ lần trước"), only when ALL of these hold:
//   1. the patch is unchanged byte for byte: the raw diff (modes, full blob ids) of the PR against its
//      merge base is the same at the approved head and at the new head;
//   2. the approved base is an ancestor of the current tip (integration only moved forward);
//   3. no file changed on integration since the approved base is one of the PR's files, a file
//      they load directly or through other files (dependencyClosure), or a shared part (contracts,
//      migrations, lockfiles, package manifests, review rules and the reviewer itself).
// Anything unknown (missing commit, unreadable file or diff, a load the closure cannot prove, empty
// patch) is a refusal, and Codex reviews.
// The check gate is unchanged: the new head still needs its own author check on the current tip.
import { join, posix } from 'node:path';
import { bindReceipt, boundedTimeout, fixForwardIssue, integration, isSha, isShared, signReceipt, stateDir, verdictSeal, writeJson } from './collab-trust.mjs';

export { isShared, sharedPatterns } from './collab-trust.mjs';

const jsExts = ['', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json', '.d.ts'];
const jsCandidates = base => {
  const stems = [base, ...(/\.(m|c)?js$/.test(base) ? [base.replace(/\.(m|c)?js$/, '')] : [])];
  return stems.flatMap(s => [...jsExts.map(e => s + e), ...jsExts.slice(1).map(e => `${s}/index${e}`)]);
};
// The repo files a set of files loads, followed to the end (#977 AC3; Codex on #982: a imports b,
// b re-exports c). `read(path)` is the text at the PR head, `exists(path)` whether the head has it,
// `mode(path)` its tree mode. `watch` holds every name an import could resolve to, existing or not.
// Only a PROVEN closure counts (carry-premise decision, Codex on #982 @45fc952): every load is a
// relative JS import that resolves to a regular file, or a builtin that reads no file. Anything else
// is UNKNOWN and returned as `problem`, so Codex reviews: an alias or package name (`#policy`,
// `react`, a workspace package), a file-reading builtin (`node:fs`), a runtime load (fetch, eval,
// a dynamic import), a link or submodule, a Python module (its loaders are not followed), a file
// type that may load others, an unreadable file or more than `cap` files. This walker is not a
// full analyser; it only refuses what it cannot prove.
const codeRe = /\.(m|c)?[jt]sx?$/;
const leafRe = /\.(md|txt|csv|json|png|jpe?g|gif|webp|ico)$/;
const pureBuiltins = new Set(['assert', 'assert/strict', 'buffer', 'crypto', 'events', 'path', 'path/posix', 'querystring', 'string_decoder', 'timers', 'timers/promises', 'url', 'util'].map(m => `node:${m}`));
const jsRe = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"\n]+)['"]/g;
const jsDynamic = /(?<![\w$.])(?:import|require)\s*\((?!\s*['"][^'"\n]*['"]\s*[,)])/;
const jsRuntime = /\b(?:fetch|eval|Function|importScripts|Worker|SharedWorker)\s*\(|\bprocess\s*\.\s*(?:getBuiltinModule|binding|_linkedBinding|dlopen)\b|\bimport\.meta\.resolve\b|\bXMLHttpRequest\b|\bWebAssembly\b/;
function importGroups(file, text) {
  if (jsDynamic.test(text)) return 'import động';
  if (jsRuntime.test(text)) return 'đọc file lúc chạy';
  const out = [];
  for (const [, spec] of text.matchAll(jsRe)) {
    if (pureBuiltins.has(spec)) continue;
    if (!spec.startsWith('.')) return `không chứng minh được import ${spec}`;
    out.push({ spec, names: jsCandidates(posix.normalize(posix.join(posix.dirname(file), spec.replace(/[?#].*$/, '')))) });
  }
  return out;
}
export function dependencyClosure(files, { read, exists, mode = () => '100644', cap = 2000 }) {
  const watch = new Set(files);
  const seen = new Set();
  const queue = [...files];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file) || !exists(file)) continue;
    seen.add(file);
    if (seen.size > cap) return { watch, problem: `quá ${cap} file phụ thuộc` };
    if (!['100644', '100755'].includes(mode(file))) return { watch, problem: `${file} là link hoặc submodule` };
    if (/\.py$/.test(file)) return { watch, problem: `chưa chứng minh được file Python ${file} tải gì` };
    if (!codeRe.test(file)) {
      if (!leafRe.test(file)) return { watch, problem: `không biết file ${file} tải gì` };
      continue;
    }
    let text = null;
    try { text = read(file); } catch { text = null; }
    if (typeof text !== 'string') return { watch, problem: `không đọc được ${file}` };
    const groups = importGroups(file, text);
    if (typeof groups === 'string') return { watch, problem: `${groups} trong ${file}` };
    for (const { spec, names } of groups) {
      names.forEach(p => watch.add(p));
      const found = names.filter(exists);
      if (!found.length) return { watch, problem: `không giải được import ${spec} trong ${file}` };
      queue.push(...found);
    }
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
    // Read from the head commit, not the working tree, so what is checked is what merges.
    // Modes too (Codex on #982: a symlink's blob is its target path, not the code it points to).
    const tree = new Map(names(['ls-tree', '-r', head]).map(line => { const [meta, path] = line.split('\t'); return [path, meta.split(' ')[0]]; }));
    const deps = samePatch && forward ? dependencyClosure(mine, { exists: p => tree.has(p), mode: p => tree.get(p), read: p => git(['cat-file', 'blob', `${head}:${p}`]) }) : { watch: new Set(), problem: null };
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
