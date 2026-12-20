// Codex approves the daily batch of pending copy (owner decision 06.11.2026).
// Usage: node scripts/codex-copy-review.mjs [--dry-run] [--fake-codex decisions.json]
// The scheduled tick (collab-turn.mjs) runs it once a day from copyBatchAt (08:00, apart from the plan start) through runCopyBatch (12.11.2026).
// Codex runs read-only, the same way scripts/codex-review.mjs calls it. Privacy, consent, crisis
// and safety copy is never sent: it stays owner-only. The result goes into a PR on
// agent/claude/copy-batch-YYYYMMDD; the script never writes main or collab/integration and
// never posts owner reply words.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireLock } from './collab-lock.mjs';
import { dispatch } from './collab-dispatch.mjs';
import { agentMarker, assertAgentBody, clean, dayCap, dayStatePath, integration, repo, stateDir, vnNow } from './collab-trust.mjs';
import { auditReserve } from './collab-audit.mjs';
import { isMain } from './is-main.mjs';
import { agentsPath, cancelCall, limitOf, noteCallResult, reserveCall } from './collab-agents.mjs';
import { applyOnce, leaseHolds } from './collab-writer.mjs';
import { isLimit } from './codex-review.mjs';
import { calibrationExamples, judgeLogPath, readLog, recordJudgements, renderExamples } from './codex-copy-calibration.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '..');
export const registryRel = 'apps/api/app/domains/content/copy_registry.json';
export const schemaPath = join(here, 'codex-copy-review-schema.json');
export const codexBin = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
export const codexModel = 'gpt-6.1-sol';
export const ownerOnly = new Set(['privacy', 'consent', 'crisis', 'safety']);
// 16.11.2026: approving a Daily direct headline changes its served text, but the roast voice pairs in
// apps/api/app/domains/readings/voice.py are keyed by that exact text, and the module refuses to load
// when they no longer cover every direct headline. The batch of 16.11 approved 20 such headlines, the
// API import failed in scripts.fallback_approval, and the loop stayed red all day. These entries change
// together with their roast pair in a code PR, so the daily Codex batch neither sends nor approves them.
export const codeCoupled = id => /^daily\.headline\./.test(String(id ?? ''));
// 19.11.2026 (Codex review of #685): a Daily situation without an approved bundle rotates its scenes
// and its actions independently (daily_psychology.py), so a loose scene that names a concrete moment
// ("a coworker's document") lands next to unrelated advice ("cooking"). Scenes ship only inside a whole
// bundle (headline, scene, action written together; owner 10.11.2026), never as loose variants: the
// batch neither sends nor approves `daily.scene.*`. tests/content/test_daily_scene_bundles.py checks
// the registry.
export const bundleOnly = id => /^daily\.scene\./.test(String(id ?? ''));
const notInBatch = id => codeCoupled(id) || bundleOnly(id);
export const ruleDocs = [
  'docs/foundation/la-lanh-plain-vietnamese-content-standard.md',
  'docs/operations/decision-checklist.md',
];
// #693: a Học line is reviewed against the red lines list (decision-checklist.md, "Bài Học"), so the
// prompt names it only when the batch holds a `learn.*` line; other copy is not judged by it.
export const learnRedLinesDoc = 'docs/content/learn-red-lines.md';
export const hasLearnLine = pending => pending.some(e => String(e.id).startsWith('learn.'));

// Same digest as app/domains/content/copy_approval.py (sha256 of the NFC text).
export const digest = text => createHash('sha256').update(String(text).normalize('NFC')).digest('hex');

export function selectPending(registry) {
  return (registry.entries ?? []).filter(e => e.status === 'pending' && !ownerOnly.has(e.category) && !notInBatch(e.id));
}

// One daily batch: a PR body with one row per entry must stay well under GitHub's 65 536-character
// limit, and one Codex run must finish inside its 20 minutes. The rest waits for the next days.
export const batchSize = 200;
// Rejected copy stays pending (it must not be served), so the next batch skips entries whose
// current text Codex already rejected; an edited text has a new digest and is reviewed again.
// Without this, 200 rejected entries would fill every later batch and nothing after them is read.
export const rejectedPath = join(stateDir, 'copy-rejected.json');
export const readRejected = (path = rejectedPath) => { try { return JSON.parse(readFileSync(path, 'utf8')) ?? {}; } catch { return {}; } };
// L123 (21.12.2026): Codex says "approve" in the batch, but the entry can still stay pending: the API
// and content gates (Author check) refuse some lines once approved, and the line is then returned to
// pending by hand. Nothing recorded that, the next batch sent the same text to Codex again, and the
// judge log shows 911 of 2106 judgements (01-20.12) were repeats of the same id and text (318 pairs;
// 274 approved every time, 44 flipped between approve and reject). Two skips, both keyed by the text's
// digest so an edited line is judged again:
//  - held-by-gate: docs/operations/copy-held-by-gate.json, written by `--hold <ids> --gate "<reason>"`
//    when a line is returned to pending on purpose; it is reviewed in the PR like any file;
//  - judged-approve: the last judgement for the same text was "approve" within judgedApproveDays
//    and the registry is still pending (an open batch PR, or a hold nobody recorded).
export const heldPath = join(root, 'docs', 'operations', 'copy-held-by-gate.json');
export const readHeld = (path = heldPath) => { try { return JSON.parse(readFileSync(path, 'utf8'))?.held ?? {}; } catch { return {}; } };
export const judgedApproveDays = 7;
export function skipMap(registry, held = {}, log = [], today = vnNow().date) {
  const skip = {};
  const pending = new Map(selectPending(registry).map(e => [e.id, digest(e.text)]));
  const last = new Map();
  for (const j of log) last.set(j.id, j);
  for (const [id, now] of pending) {
    const j = last.get(id);
    const age = (Date.parse(today) - Date.parse(j?.date)) / 86400000;
    if (j?.decision === 'approve' && j.digest === now && age >= 0 && age <= judgedApproveDays) skip[id] = now;
    if (held[id]?.digest === now) skip[id] = now;
  }
  return skip;
}
// Shape and freshness of the held file against the registry: a held line must still be pending with
// the same text, or the entry is stale and must be removed (the gate was lifted or the text changed).
export function heldProblems(held, registry) {
  const entries = new Map((registry.entries ?? []).map(e => [e.id, e]));
  const out = [];
  for (const [id, h] of Object.entries(held ?? {})) {
    const e = entries.get(id);
    if (!e) out.push(`${id}: không còn trong registry`);
    else if (e.status !== 'pending') out.push(`${id}: đang ${e.status}, bỏ khỏi danh sách giữ`);
    else if (h?.digest !== digest(e.text)) out.push(`${id}: chữ đã đổi sau khi ghi giữ, bỏ khỏi danh sách giữ để chấm lại`);
    if (!String(h?.gate ?? '').trim()) out.push(`${id}: thiếu lý do cổng`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h?.since ?? '')) out.push(`${id}: thiếu ngày ghi giữ`);
  }
  return out;
}
// `--hold`: record that these pending lines were approved by Codex and are kept pending on purpose.
export function holdEntries(registry, held, ids, gate, date) {
  const entries = new Map((registry.entries ?? []).map(e => [e.id, e]));
  const next = { ...held };
  for (const id of ids) {
    const e = entries.get(id);
    if (!e) throw new Error(`${id}: không có trong registry`);
    if (e.status !== 'pending') throw new Error(`${id}: không phải pending, không cần giữ`);
    if (ownerOnly.has(e.category)) throw new Error(`${id}: chữ của owner, không ghi giữ ở đây`);
    next[id] = { digest: digest(e.text), gate: clean(String(gate), 200), since: date };
  }
  if (!String(gate ?? '').trim()) throw new Error('thiếu --gate "<lý do cổng>"');
  return next;
}
export function writeHeld(held, path = heldPath) {
  writeFileSync(path, `${JSON.stringify({ version: 1, held: Object.fromEntries(Object.entries(held).sort(([a], [b]) => a.localeCompare(b))) }, null, 1)}\n`);
}
const unreviewed = (registry, rejected, skip = {}) => selectPending(registry).filter(e => rejected[e.id] !== digest(e.text) && skip[e.id] !== digest(e.text));
// 20.11.2026 (returning-user persona run, #777): the batch read pending copy in registry order, so
// the lighter Daily actions for a "Đuối" day (lighter.*, #627/#699: built, served as soon as they are
// approved) sat behind about 500 bundle lines and no persona ever saw one. Copy that a finished
// feature waits on goes first; the rest keeps registry order. The same holds for the rewrites of the
// Daily headlines that say the reader is tired (rewrite.headline.*, #788): code waits only on them.
// 20.11.2026: "Hỏi về tháng này" (US-25, #794) stays hidden until all of its month.* sentences
// (answers and screen labels) are approved, and the Khám phá planet lines (insight.everyday.* and insight.watch.*, #775) wait the
// same way; both go first too. Owner-only copy never enters the batch (selectPending).
export const firstInBatch = [/^lighter\./, /^rewrite\.headline\./, /^month\./, /^insight\.(everyday|watch)\./];
const rank = e => (firstInBatch.some(re => re.test(String(e.id ?? ''))) ? 0 : 1);
export const batchFor = (registry, rejected = {}, skip = {}) =>
  unreviewed(registry, rejected, skip).map((e, i) => [rank(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , e]) => e).slice(0, batchSize);
export function recordRejected(decisions, reviewed, path = rejectedPath) {
  const rejected = readRejected(path);
  for (const d of decisions) if (d.decision === 'reject' && reviewed.has(d.id)) rejected[d.id] = reviewed.get(d.id);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(rejected, null, 1)}\n`);
  return rejected;
}

// The tick's cheap check: pending entries Codex may approve, read from this checkout (the ops clone
// is pinned to collab/integration before each tick).
// 13.11.2026: the first live batch failed at the commit, after Codex had already decided, and the
// tick then skipped the rest of the day, so a whole Codex run was lost and nobody was told. Codex's
// decisions are now saved before anything is published; a later run publishes the saved decisions
// without calling Codex again. The digest check in applyDecisions still leaves any text that
// changed since the review untouched. Saved decisions older than savedMaxDays are dropped.
export const savedPath = join(stateDir, 'copy-decisions.json');
export const savedMaxDays = 3;
export function readSaved(path, today) {
  let saved;
  try { saved = JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
  if (!saved || !Array.isArray(saved.decisions) || !Array.isArray(saved.reviewed) || !/^\d{4}-\d{2}-\d{2}$/.test(saved.date ?? '')) return null;
  const age = (Date.parse(today) - Date.parse(saved.date)) / 86400000;
  return age >= 0 && age <= savedMaxDays ? saved : null;
}
export function writeSaved(path, saved) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(saved)}\n`);
}
export const dropSaved = path => { try { rmSync(path, { force: true }); } catch {} };

export const readLocalRegistry = () => JSON.parse(readFileSync(join(root, registryRel), 'utf8'));
export const pendingCount = (registry = readLocalRegistry(), rejected = readRejected(), skip = skipMap(registry, readHeld(), readLog(judgeLogPath()))) => unreviewed(registry, rejected, skip).length;

// Research item 7 (owner 21.11): the owner's own decisions as labelled examples (codex-copy-calibration.mjs).
export function buildPrompt(pending, examples = []) {
  const rows = pending.map(e => JSON.stringify({ id: e.id, category: e.category, text: e.text })).join('\n');
  return [
    'Bạn duyệt câu chữ mới của Lá Lành cho người dùng. Chỉ đọc, không sửa file.',
    `Đọc luật trong: ${ruleDocs.join(', ')}.`,
    'Duyệt (approve) chỉ khi câu: êm, rõ, dễ hiểu ngay lần đầu; tiếng Việt đời thường; có chủ thể;',
    'không dự đoán sự kiện đời sống; không giải thích cơ chế kỹ thuật; không đụng quyền riêng tư,',
    'đồng ý, khủng hoảng hay an toàn. Nghi ngờ thì reject và nêu lý do ngắn.',
    ...(hasLearnLine(pending) ? [`Câu có id bắt đầu bằng learn. là câu bài Học: đọc thêm ${learnRedLinesDoc}; câu chạm một lằn ranh đỏ (kể cả diễn đạt lại) thì reject và nêu lằn ranh nào.`] : []),
    ...renderExamples(examples),
    'Trả về đúng schema: một quyết định cho mỗi id dưới đây.',
    rows,
  ].join('\n');
}

export function validateDecisions(out, pending) {
  const ids = new Set(pending.map(e => e.id));
  const seen = new Set();
  for (const d of out?.decisions ?? []) {
    if (!ids.has(d.id) || seen.has(d.id)) throw new Error(`unexpected decision id: ${d.id}`);
    if (d.decision !== 'approve' && d.decision !== 'reject') throw new Error(`bad decision for ${d.id}`);
    seen.add(d.id);
  }
  return (out?.decisions ?? []);
}

// `reviewed` maps id -> digest of the text Codex saw; an entry whose text changed since is left alone.
// The step and its cause, not the first 300 characters of a traceback: a failed command's message
// starts with "Command failed: <cmd>" and its last error line says why (16.11.2026: the log showed only
// "Traceback ... [...truncated]").
export function failReason(error) {
  const text = [error?.message, error?.stderr].filter(Boolean).map(String).join('\n');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const head = lines[0] ?? 'không rõ lỗi';
  const cause = [...lines].reverse().find(l => /^[A-Za-z_.]*(Error|Exception)\b|^error:|^fatal:/.test(l));
  return clean(cause && cause !== head ? `${head} — ${cause}` : head, 300);
}

export function applyDecisions(registry, decisions, date, reviewed = null) {
  const approve = new Set(decisions.filter(d => d.decision === 'approve').map(d => d.id));
  const entries = registry.entries.map(e =>
    e.status === 'pending' && !ownerOnly.has(e.category) && !bundleOnly(e.id) && !codeCoupled(e.id) && approve.has(e.id)
      && (!reviewed || reviewed.get(e.id) === digest(e.text))
      ? { ...e, status: 'approved', approver: 'codex', date, digest: digest(e.text) }
      : e);
  return { ...registry, entries };
}

export function renderBody(decisions, date, { skipped = 0 } = {}) {
  const rows = decisions.map(d => `| \`${d.id}\` | ${d.decision} | ${String(d.reason).replace(/[|\n]/g, ' ')} |`);
  return assertAgentBody([
    `Lô copy chờ duyệt ngày ${date}, do Codex (read-only) chấm theo chuẩn tiếng Việt dễ hiểu.`,
    'Câu bị reject vẫn ở trạng thái pending; app vẫn dùng câu đã duyệt hiện tại.',
    ...(skipped ? [`Không chấm lại ${skipped} câu Codex đã duyệt trong 7 ngày qua mà registry vẫn pending (đang chờ PR lô, hoặc bị cổng giữ: docs/operations/copy-held-by-gate.json). Chữ đổi thì được chấm lại.`] : []),
    'Copy về quyền riêng tư, đồng ý, khủng hoảng, an toàn không có trong lô này (chỉ owner duyệt).',
    '', '| Mục | Kết quả | Lý do |', '| --- | --- | --- |', ...rows, '',
    '## Cổng (docs/operations/product-development-process.md §3–4)', '',
    'Mức: M — câu đã duyệt sẽ hiện cho người dùng.', '',
    'Size-exception: lô sinh tự động, chỉ đổi trạng thái duyệt trong copy_registry.json và hash đi kèm.', '',
    'Người dùng thấy gì: một số câu đọc đã được duyệt sẽ hiện thay cho câu cũ.', '',
    '- G1 Tài liệu / US-AC: luật cờ chờ duyệt trong docs/operations/decision-checklist.md (owner 06.11.2026).',
    '- G2 UI/UX: không đổi giao diện; chỉ đổi câu đã có chỗ hiển thị.',
    '- G3 Câu chữ (owner duyệt nếu có câu mới): Codex duyệt lô theo quyết định owner 06.11; không có nhóm owner-only.',
    '- G4 BE + kiến trúc: chỉ đổi copy_registry.json và hash trong fallback-approval.json.',
    '- G5 FE: không áp dụng.',
    '- G6 QC (test đỏ→xanh, author check): scripts.fallback_approval --check chạy trong author check.',
    '- G7 Bảo mật: không đụng phiên, quyền, secret hay log; Codex chạy read-only.',
    '- G8 Data privacy: không có dữ liệu cá nhân; chỉ câu mẫu trong repo.',
    '- G9 Release: không áp dụng cho PR vào integration',
    '- G10 Chi phí / license: một lượt Codex CLI có sẵn, không thêm chi phí.', '',
    `${agentMarker} copy-batch date=${date} -->`, '',
    '🤖 Generated with [Claude Code](https://claude.com/claude-code)',
  ].join('\n'));
}

function runCodex(prompt, outPath, run) {
  run(codexBin, ['exec', '-s', 'read-only', '--ephemeral', '-m', codexModel, '-C', root,
    '--output-schema', schemaPath, '-o', outPath, '--color', 'never', '-'],
  { input: prompt, encoding: 'utf8', timeout: 20 * 60000, maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(readFileSync(outPath, 'utf8'));
}

// Writes the batch on its own branch from the reviewed integration commit and opens a PR, so a
// newer integration change to the registry is merged by git, never overwritten.
// One branch per attempt, named by the attempt's own date and time plus a random suffix, so a
// retry never collides with the local or remote branch a failed attempt left behind, also when
// saved decisions from an earlier day are retried at the same clock time (Codex 13.11 on #480).
// The tick's open-batch check matches the prefix.
export const batchBranch = (at = vnNow(), nonce = randomBytes(3).toString('hex')) =>
  `agent/claude/copy-batch-${at.date.replaceAll('-', '')}-${String(at.hour).padStart(2, '0')}${String(at.minute).padStart(2, '0')}-${nonce}`;

function openBatchPr(registry, body, date, base, run, at, gate = {}) {
  const branch = batchBranch(at);
  const dir = mkdtempSync(join(tmpdir(), 'copy-batch-'));
  const git = args => run('git', args, { cwd: root, encoding: 'utf8' });
  git(['worktree', 'add', '-q', '-b', branch, join(dir, 'w'), base]);
  const work = join(dir, 'w');
  // The tick runs this daily from the ops clone: drop the worktree (and its venv) when done.
  try { return publishBatch(registry, body, date, branch, work, dir, run, { base, gate }); }
  finally {
    try { git(['worktree', 'remove', '--force', work]); } catch {}
    try { git(['branch', '-D', branch]); } catch {}
  }
}

// The ops clone has no git identity; name the agent as the auto-sync merge does (13.11: the first
// batch failed here). Exported so a test commits with these exact arguments in a real repository.
export const commitArgs = date => ['-c', 'user.name=la-lanh-agent', '-c', 'user.email=la-lanh-agent@users.noreply.github.com', 'commit', '-q', '-m', `content(copy): Codex copy batch ${date}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`];

// L06: the batch worktree is checked before the first write (its own branch, on the reviewed
// commit, clean, not a shared clone, tools present, nobody else in it); a failed check writes
// nothing and the tick reports the error. `gate` is for tests.
export function publishBatch(registry, body, date, branch, work, dir, run, { base = null, gate = {} } = {}) {
  const pass = dispatch({ dir: work, branch, profile: 'batch', expectHead: base, ...gate, worker: () => writeBatch(registry, body, date, branch, work, dir, run) });
  if (pass.status !== 'PASS') throw new Error(`kiểm trước khi ghi trượt: ${pass.reasons.join(', ')}`);
  return pass.result;
}

function writeBatch(registry, body, date, branch, work, dir, run) {
  writeFileSync(join(work, registryRel), `${JSON.stringify(registry, null, 1)}\n`);
  run('uv', ['run', 'python', '-m', 'scripts.fallback_approval'], { cwd: join(work, 'apps/api'), encoding: 'utf8' });
  const at = args => run('git', args, { cwd: work, encoding: 'utf8' });
  at(['add', registryRel, 'docs/operations/fallback-approval.json']);
  at(commitArgs(date));
  at(['push', '-q', 'origin', `HEAD:${branch}`]);
  const bodyPath = join(dir, 'body.md');
  writeFileSync(bodyPath, body);
  return run('gh', ['pr', 'create', '--repo', repo, '--base', integration, '--head', branch,
    '--title', `content(copy): Codex copy batch ${date}`, '--label', 'area:content', '--body-file', bodyPath],
  { cwd: work, encoding: 'utf8' }).trim();
}

export function main(argv, { run = execFileSync, out = process.stdout, registryPath = null, rejectedFile = registryPath ? null : rejectedPath,
  savedFile = registryPath ? null : savedPath, judgeLog = registryPath ? null : judgeLogPath(), progress = {}, at = vnNow(), gate = {}, agentsFile = agentsPath(),
  epoch = null, writer = {}, count = applyOnce, countPath = dayStatePath(at.date) } = {}) {
  const dryRun = argv.includes('--dry-run');
  const fakeAt = argv.indexOf('--fake-codex');
  // Review a pinned integration snapshot unless a test passes its own registry file.
  let base = null;
  let registry;
  if (registryPath) {
    registry = JSON.parse(readFileSync(registryPath, 'utf8'));
  } else {
    const git = args => String(run('git', args, { cwd: root, encoding: 'utf8' }) ?? '').trim();
    git(['fetch', '-q', 'origin', integration]);
    base = git(['rev-parse', `origin/${integration}`]);
    registry = JSON.parse(git(['show', `${base}:${registryRel}`]));
  }
  const saved = dryRun || !savedFile ? null : readSaved(savedFile, at.date);
  let date, decisions, reviewed;
  let skipped = {};
  if (saved) {
    // Publish what Codex already decided; no new Codex run.
    progress.reused = true;
    ({ date, decisions } = saved);
    reviewed = new Map(saved.reviewed);
  } else {
    skipped = skipMap(registry, readHeld(), judgeLog ? readLog(judgeLog) : [], at.date);
    const pending = batchFor(registry, rejectedFile ? readRejected(rejectedFile) : {}, skipped);
    if (!pending.length) { out.write('no pending copy\n'); return { status: 'empty' }; }
    date = at.date;
    // #949 r1 (C4): the slot is reserved under the agents lock; a kept limit calls nothing.
    // #949 r5 (count before call): the Codex call is counted in the day state through the host
    // writer BEFORE it starts (R8: manual and scheduled runs share one cap). A busy or fenced writer
    // stops here with no call and gives the reset probe back; a call that ran or failed stays counted.
    // #949 r6 (direct-copy-cap): the day cap is checked on the locked day state, in the same write
    // that counts the run, so two runs at 79 cannot both start. An owner grant (ownerExtraCodex)
    // raises it through dayCap. A run the tick starts (it has a lease epoch) also keeps the audit's
    // reserved run, as the tick's own check does; a direct run stops at dayCap.
    let countKey = null;
    let slot = null;
    let capped = null;
    const capOf = d => dayCap(d) - (epoch !== null ? auditReserve : 0);
    const change = by => d => ({ ...d, codexRuns: Math.max(0, (d.codexRuns ?? 0) + by) });
    const reserve = d => {
      if ((d.codexRuns ?? 0) >= capOf(d)) { capped = { runs: d.codexRuns ?? 0, cap: capOf(d) }; return d; }
      return change(1)(d);
    };
    if (fakeAt < 0) {
      slot = reserveCall('codex', { path: agentsFile });
      if (!slot.ok) { out.write(`codex limited: ${slot.reason}\n`); return { status: 'limited', reason: slot.reason }; }
      countKey = `codex-copy:${date}:${randomBytes(8).toString('hex')}`;
      let counted = { status: 'busy' };
      for (let i = 0; i < 3 && counted?.status === 'busy'; i++) counted = count(countPath, countKey, reserve, { waitMs: 20000, ...writer, epoch, fallback: { codexRuns: 0, failures: 0 } });
      if (capped) {
        cancelCall(slot, { path: agentsFile });
        const reason = `hết lượt Codex hôm nay (${capped.runs}/${capped.cap}); chưa gọi Codex`;
        out.write(`${reason}\n`);
        return { status: 'capped', reason };
      }
      if (!['applied', 'duplicate'].includes(counted?.status)) {
        cancelCall(slot, { path: agentsFile });
        const fenced = counted?.status === 'fenced';
        const reason = fenced ? 'mất lease điều phối; chưa gọi Codex' : 'chưa ghi được lượt Codex vào trạng thái ngày; chưa gọi Codex';
        out.write(`${reason}\n`);
        return { status: fenced ? 'fenced' : 'busy', reason };
      }
      progress.codexRan = true;
    }
    let result;
    try {
      result = fakeAt >= 0
        ? JSON.parse(readFileSync(argv[fakeAt + 1], 'utf8'))
        : runCodex(buildPrompt(pending, calibrationExamples(registry)), join(mkdtempSync(join(tmpdir(), 'copy-codex-')), 'out.json'), run);
    } catch (error) {
      // #949 r2 (N2, A1): limit and reset come from stdout, stderr and message together; a failure
      // that is not a limit leaves the agent state alone.
      if (fakeAt < 0) {
        const seen = limitOf(error, isLimit);
        noteCallResult('codex', { ...seen, slot, path: agentsFile });
        // A limit answer was not a run: its count is taken back under its own key (a busy writer
        // keeps one count too many, the safe side of the cap). Any other failure stays counted.
        if (seen.limited) {
          count(countPath, `${countKey}:limit`, change(-1), { waitMs: 20000, ...writer, epoch, fallback: { codexRuns: 0, failures: 0 } });
          progress.codexLimited = true;
        }
      }
      throw error;
    }
    if (fakeAt < 0) noteCallResult('codex', { ok: true, slot, path: agentsFile });
    decisions = validateDecisions(result, pending);
    reviewed = new Map(pending.map(e => [e.id, digest(e.text)]));
    if (!dryRun && savedFile) writeSaved(savedFile, { date, decisions, reviewed: [...reviewed] });
    // Item 7: the judge log for the agreement measure; local only, never in git.
    if (!dryRun && judgeLog) recordJudgements(decisions, reviewed, date, judgeLog);
  }
  const next = applyDecisions(registry, decisions, date, reviewed);
  const changed = next.entries.some((e, i) => e !== registry.entries[i]);
  const body = renderBody(decisions, date, { skipped: Object.keys(skipped).length });
  if (!dryRun && rejectedFile) recordRejected(decisions, reviewed, rejectedFile);
  if (dryRun) { out.write(`${JSON.stringify({ registry: next, body }, null, 1)}\n`); return { status: 'dry-run', registry: next, body }; }
  if (!changed) {
    if (savedFile) dropSaved(savedFile);
    out.write('no copy approved in this batch\n'); return { status: 'no-approvals', registry: next, body };
  }
  if (!base) throw new Error('publishing needs the integration snapshot (no --registry file)');
  // A coordinator that lost the lease publishes nothing; the saved decisions stay for the next round.
  if (!leaseHolds(epoch, writer.lease)) { out.write('lease lost; batch not published\n'); return { status: 'fenced', reason: 'mất lease điều phối; chưa mở PR lô câu chữ' }; }
  const url = openBatchPr(next, body, date, base, run, at, gate);
  if (savedFile) dropSaved(savedFile);
  out.write(`${url}\n`);
  return { status: 'opened', url };
}

// The tick's entry: shares review.lock with codex-review.mjs (one Codex job on the machine at a
// time). Busy means nothing started; the tick retries on its next run.
// `codex` says whether this run spent a Codex call, so the tick counts the daily cap honestly,
// also when the run failed after Codex answered.
// #949 r5: `epoch`/`writer` fence the count and the publish to the tick's coordinator lease.
const reviewLock = () => { mkdirSync(stateDir, { recursive: true }); return acquireLock(join(stateDir, 'review.lock'), { staleMs: 45 * 60000 }); };
export function runCopyBatch({ epoch = null, writer = {}, lock = reviewLock,
  run = progress => main([], { out: { write: () => {} }, progress, epoch, writer }) } = {}) {
  const release = lock();
  if (!release) return { status: 'busy' };
  const progress = {};
  try {
    const result = run(progress);
    return { status: result.status, codex: Boolean(progress.codexRan), ...(result.url ? { url: result.url } : {}) };
  } catch (error) {
    // A Codex limit is a known wait (its reset time is kept), not a failure: the tick retries later
    // without spending an attempt or alerting.
    if (progress.codexLimited) return { status: 'limited', codex: true, reason: failReason(error) };
    return { status: 'error', codex: Boolean(progress.codexRan), reason: failReason(error) };
  }
  finally { release(); }
}

// `--hold id1,id2 --gate "<reason>"`: no Codex call. Records lines kept pending on purpose in the
// held file of this checkout; the change goes into the batch PR (or its own PR) and is reviewed.
export function holdCli(argv, { out = process.stdout, registry = readLocalRegistry(), path = heldPath, date = vnNow().date } = {}) {
  const value = flag => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
  const ids = String(value('--hold') ?? '').split(',').map(x => x.trim()).filter(Boolean);
  if (!ids.length) throw new Error('--hold needs ids separated by commas');
  const next = holdEntries(registry, readHeld(path), ids, value('--gate'), date);
  writeHeld(next, path);
  out.write(`held ${ids.length} line(s) in ${path}\n`);
  return { status: 'held', ids };
}

// #949 r6 (direct-copy-cap): a direct run that may call Codex holds review.lock like every other
// Codex caller (review, audit, personas, the tick's batch), so it never runs beside them. A
// --dry-run still calls Codex (it only skips publishing), so it takes the lock too; only a
// --fake-codex run calls no model and needs no lock.
export function cli(argv, { lock = reviewLock, out = process.stdout, run = (a, o) => main(a, o) } = {}) {
  if (argv.includes('--hold')) return holdCli(argv, { out });
  if (argv.includes('--fake-codex')) return run(argv, { out });
  const release = lock();
  if (!release) { out.write('review.lock đang bận (một lượt Codex khác đang chạy); chưa gọi Codex\n'); return { status: 'busy' }; }
  try { return run(argv, { out }); } finally { release(); }
}

if (isMain(import.meta.url)) {
  try { if (cli(process.argv.slice(2))?.status === 'busy') process.exitCode = 1; } catch (error) { process.stderr.write(`codex-copy-review failed: ${error.message}\n`); process.exitCode = 1; }
}
