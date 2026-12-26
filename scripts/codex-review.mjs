// Run one Codex review of a PR head, apply the owner's P2 policy, and post the verdict.
// Usage: node scripts/codex-review.mjs --pr N [--auto] [--over-cap "<owner words>"]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireLock } from './collab-lock.mjs';
import { agentMarker, parseVerdict, parseVerdictSeal, bindReceipt, boundedTimeout, clean, cutoffAt, cutoffMs, dayStatePath, DeadlineError, hhmmOf, integration, isOwnPr, isSha, lastStartAt, makeGh, planOpensAt, readJson, repo, reviewState, signReceipt, stateDir, trustedComments, verdictSeal, vnNow, writeJson } from './collab-trust.mjs';
import { prTurn } from './collab-turn.mjs';
import { prSize, reviewCap } from './collab-trust.mjs';
import { groupExec } from './collab-heal.mjs';
import { applyPolicy, isBlocking, ownerHolds, validateOutput } from './collab-review-policy.mjs';
import { answerStillHolds, coveredKinds, sealedAnswers } from './collab-owner-answer.mjs';
import { isMain } from './is-main.mjs';
import { auditReserve } from './collab-audit.mjs';
import { agentsPath, cancelCall, implementerOf, mayApprove, noteCallResult, parseResetAt, reserveCall, waitIndependent } from './collab-agents.mjs';
import { leaseHolds } from './collab-writer.mjs';
import { countCodexRun, orderActive, readOvernightOrder, refundCodexRun } from './collab-controller-contract.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const promptPath = join(here, '..', 'docs', 'operations', 'codex-review-prompt.md');
export const schemaPath = join(here, 'codex-review-schema.json');
export const codexBin = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
export const codexModel = 'gpt-6.1-sol';
// The policy lives in collab-review-policy.mjs so the night audit checks receipts with the same rule.
export { applyPolicy, isBlocking, ownerHolds, validateOutput } from './collab-review-policy.mjs';
export const releaseLabel = 'owner-release-check';

export function fillPrompt(template, values) {
  // Single pass, so a placeholder inside PR text is never expanded.
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => values[key] ?? '');
}

// #208: the S/M/L and gate-evidence check starts with PRs created on 01.11.2026 (Vietnam time). The
// reviewer has no network, so the script states the trusted creation time and the rule that applies.
export const gateCutoff = Date.parse('2026-11-01T00:00:00+07:00');
export function gateRule(createdAt) {
  const at = Date.parse(createdAt ?? '');
  if (!Number.isFinite(at)) return 'The PR creation time is unknown: apply the S/M/L and gate-evidence check.';
  const when = `This PR was created at ${new Date(at).toISOString()} (from GitHub, trusted).`;
  return at < gateCutoff
    ? `${when} It was created before 2026-11-01 (Vietnam time), so it is exempt from the S/M/L and gate-evidence check; review it against the AGENTS.md gates as before.`
    : `${when} It was created on or after 2026-11-01 (Vietnam time), so the S/M/L and gate-evidence check applies.`;
}

const cell = (text, limit = 900) => clean(text, limit).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' ');
// A detail may list every occurrence of one class (prompt rule S2); keep the whole list (fix-forward #238).
const detailCell = text => cell(text, 6000);

// `base`: the collab/integration tip when the review started (P1-A); `receipt`: the local receipt id (P1-B).
export function renderVerdict({ pr, out, policy, round, range, digest, fixIssue, base = null, receipt = null, answeredBy = new Map(), reviewer = 'Codex (auto, scripts/codex-review.mjs)', extra = [] }) {
  const rows = out.findings.map(f => `| ${f.severity} | ${f.category} | \`${cell(f.file)}${f.line ? `:${f.line}` : ''}\` | ${cell(f.title)}: ${detailCell(f.detail)} | ${isBlocking(f) ? 'có' : 'không'} |`);
  return [
    `Review verdict: ${policy.verdict} @ ${pr.headRefOid}`,
    `Reviewer: ${reviewer}`,
    `Round: auto-${round} · range \`${cell(range)}\`${out.complete ? '' : ' · **review chưa đủ, Claude tách PR cho đủ review**'}${policy.escalated ? ' · verdict được script nâng theo chính sách P2' : ''}`,
    '',
    clean(out.summary, 3000),
    '',
    ...(extra.length ? [...extra, ''] : []),
    ...(rows.length ? ['| Mức | Loại | Vị trí | Vấn đề | Chặn merge |', '|---|---|---|---|---|', ...rows, ''] : ['Không có phát hiện.', '']),
    ...ownerRows(out, answeredBy),
    ...(fixIssue ? [`Fix-forward: #${fixIssue}`, ''] : []),
    `Output SHA-256: \`${digest}\``,
    `Base lúc review: \`${integration}\` @ ${isSha(base) ? `\`${base.slice(0, 12)}\`` : 'không rõ'}`,
    verdictSeal({ head: pr.headRefOid, p2: policy.fixForward.length, base, receipt }),
  ].join('\n');
}

const kindText = { cost_access: 'chi phí, dịch vụ hoặc quyền truy cập mới', release: 'phát hành', sensitive_copy: 'chữ privacy/consent/crisis/safety', data_collection: 'bật thu dữ liệu cá nhân mới' };
function ownerRows(out, answeredBy = new Map()) {
  const { actions } = ownerHolds(out);
  if (!actions.length) return [];
  const when = a => {
    const by = answeredBy.get(a.kind);
    return by ? `đã có câu trả lời của owner: ${cell(by.answer)} @ \`${by.sha.slice(0, 12)}\`` : a.hold === 'merge' ? 'merge' : 'phát hành';
  };
  return ['**Cần owner** (4 loại việc của owner):', '', '| Loại | Bằng chứng | Chờ owner trước |', '|---|---|---|',
    ...actions.map(a => `| ${kindText[a.kind]} | ${cell(a.evidence)} | ${when(a)} |`), ''];
}

function git(args, cwd, run, left = () => Infinity) {
  return String(run('/usr/bin/git', args, { cwd, encoding: 'utf8', timeout: boundedTimeout(300000, left), maxBuffer: 64 * 1024 * 1024 })).trim();
}

export function prepareClone(number, head, run = execFileSync, left = () => Infinity) {
  const dir = join(stateDir, 'review');
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(stateDir, { recursive: true });
    git(['clone', '--quiet', '--no-checkout', `https://github.com/${repo}.git`, dir], stateDir, run, left);
  }
  git(['fetch', '--quiet', '--force', 'origin', `+refs/heads/${integration}:refs/remotes/origin/${integration}`, `+refs/pull/${Number(number)}/head:refs/remotes/pr/${Number(number)}`], dir, run, left);
  git(['checkout', '--quiet', '--force', '--detach', head], dir, run, left);
  git(['clean', '-fdxq'], dir, run, left);
  const actual = git(['rev-parse', 'HEAD'], dir, run, left);
  if (actual !== head) throw new Error(`Review clone is at ${actual}, not ${head}.`);
  return dir;
}

export const isLimit = text => /usage limit|rate limit|quota|too many requests|\b429\b/i.test(text);

export function runCodex({ dir, prompt, outPath, timeoutMs, run = execFileSync }) {
  // The real run is a process group: the timeout kills Codex and everything it started (05.11.2026).
  const exec = run === execFileSync ? groupExec : run;
  try {
    exec(codexBin, ['exec', '-s', 'read-only', '--ephemeral', '-m', codexModel, '-c', 'model_reasoning_effort="high"',
      '-C', dir, '--output-schema', schemaPath, '-o', outPath, '--color', 'never', '-'],
    { input: prompt, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    const text = `${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`;
    // #949 r2 (N2): the reset time is read from the whole output before the error is cut short.
    return { status: isLimit(text) ? 'limit' : 'error', error: clean(text.trim().split('\n').slice(-5).join(' '), 400), untilMs: parseResetAt(text) };
  }
  return { status: 'ok' };
}

function ensureLabel(gh, name, color, description) {
  gh.raw(['label', 'create', name, '--repo', repo, '--color', color, '--description', description, '--force']);
}

// One review at a time: every review shares the clone, so a second caller waits for the next run.
export function runReview(number, options = {}) {
  mkdirSync(stateDir, { recursive: true });
  // Reclaim of a dead or 45-minute-old lock runs under the reclaim mutex (collab-lock.mjs, Codex #258).
  const release = acquireLock(join(stateDir, 'review.lock'), { staleMs: 45 * 60000 });
  if (!release) return { status: 'busy', reason: 'một review khác đang chạy' };
  // The cost record is written only when Codex really started, not for refusals (approved, held, budget).
  let codexStarted = null;
  let result;
  try { result = reviewOnce(number, { ...options, onCodexStart: () => { codexStarted = Date.now(); } }); return result; }
  catch (error) { if (error instanceof DeadlineError) return { status: 'refused', reason: `hết giờ (${hhmmOf(cutoffAt)}) trong lúc review` }; throw error; }
  finally {
    release();
    // Per-PR cost proxy for collab-pr-metrics.mjs (owner 08.11.2026): one line per Codex invocation.
    if (codexStarted !== null) try { appendFileSync(join(stateDir, 'review-runs.jsonl'), `${JSON.stringify({ pr: Number(number), at: new Date(codexStarted).toISOString(), ms: Date.now() - codexStarted, status: result?.status ?? 'error' })}\n`); } catch {}
  }
}

// #586: the owner's words for --over-cap. Empty, blank (also after control characters are removed)
// or another option ("--over-cap --pr 7") is no quote; the text is trimmed before it is shortened,
// with no length cut before the check (#588: a 100 001-blank value became the truncation marker).
export function overCapWords(raw) {
  const text = String(raw ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '').trim();
  return !text || text.startsWith('--') ? '' : clean(text, 300);
}

// P1 on #590 (16.11.2026): an incomplete review is never the baseline of a delta re-review. Once a
// review stopped short, the next one reads the whole change; otherwise splitting a PR by removing half
// would leave the kept, never-read half to a delta review that only checks what changed. The local
// review log (keyed by the verdict's receipt) is the only trusted record. Without it (a review logged
// before the field existed, or on another machine) the review counts as incomplete: the posted text is
// editable and the receipt does not cover it (Codex r2 on #590), so the cost is one full review.
export const incompleteMark = 'review chưa đủ';
export function reviewWasComplete(comment, logs = readReviewLogs()) {
  const sha = comment?.verdict?.sha ?? parseVerdict(comment?.body)?.sha;
  const receipt = sha ? parseVerdictSeal(comment?.body, sha)?.receipt : null;
  const record = receipt ? logs.find(l => l?.receipt === receipt) : null;
  return record?.complete === true;
}
function readReviewLogs(dir = join(stateDir, 'logs')) {
  let names = [];
  try { names = readdirSync(dir).filter(n => /^review-.*\.json$/.test(n)); } catch { return []; }
  return names.map(n => readJson(join(dir, n), null)).filter(Boolean);
}

// Time kept after Codex for the git check and up to five gh calls (60 s each) that publish the result.
export const reviewFinalizeReserveMs = 5 * 60000;

function reviewOnce(number, { auto = false, overCap = null, gh: ghIn = makeGh(), run = execFileSync, now = vnNow(), clock = vnNow, readOut, nowMs = Date.now, onCodexStart = () => {}, agentsFile = agentsPath(), epoch = null, writer = {} } = {}) {
  // Scheduled runs: every gh and git call ends by cutoffAt (minus 15 s cleanup); direct runs keep fixed caps.
  // NIGHT-1 (01.12.2026): a recorded overnight order with the owner's words moves the end to its until.
  const night = auto ? readOvernightOrder() : null;
  const byOrder = orderActive(night, nowMs());
  const cutoff = (byOrder ? Date.parse(night.until) : cutoffMs(now.date)) - 15000;
  const left = auto && Number.isFinite(cutoff) ? () => cutoff - nowMs() : () => Infinity;
  const gh = ghIn.withDeadline?.(left) ?? ghIn;
  const pr = gh.pr(number);
  const head = pr.headRefOid;
  if (!isSha(head)) throw new Error('PR head SHA unavailable.');
  // P1-A: the verdict records the integration tip it was reviewed against; without it the APPROVE
  // could never be compared with a later base, so no review starts.
  const reviewedBase = pr.baseTipOid;
  if (!isSha(reviewedBase)) return { status: 'refused', reason: `không đọc được SHA hiện tại của ${integration}` };
  // prTurn holds fork/outside PRs; checked here too so a direct call never reviews one.
  if (!isOwnPr(pr)) return { status: 'refused', reason: 'PR không phải của owner hoặc từ fork' };
  // #949 r1 (C3): Codex is the approver (R1) and never approves its own work. The implementing
  // agent comes from the PR itself, so the tick, a manual run and the CLI all hit this check.
  const author = implementerOf(pr);
  if (!author) return { status: 'refused', reason: `${waitIndependent}: PR không ghi rõ agent thực hiện (dòng "Agent thực hiện" và tên branch phải khớp)` };
  if (!mayApprove('codex', author)) return { status: 'refused', reason: `${waitIndependent}: PR do ${author} làm, Codex không duyệt việc của chính mình` };
  // R2 deadlock (30.11.2026): this command only reads, so it may review a PR that carries
  // needs-owner; the label and the merge gate stay as they are.
  const turn = prTurn(pr, { purpose: 'review' });
  if (turn.turn !== 'codex-review') return { status: 'refused', reason: `lượt hiện tại là ${turn.turn}: ${turn.reason}` };
  const dayPath = dayStatePath(now.date);
  const day = readJson(dayPath, { codexRuns: 0, failures: 0 });
  // #571 (16.11.2026): a manual run counts against the same cap as the loop. On 15.11 two manual
  // reviews took the day to 81 of 80 and spent the night audit's reserve. Past the cap only an
  // explicit --over-cap with the owner's words runs, and those words are kept in the day state.
  const size = prSize(pr);
  const cap = reviewCap(day, pr) - auditReserve;
  if (day.codexRuns >= cap) {
    const words = auto ? '' : overCapWords(overCap);
    if (!words) return { status: 'refused', reason: auto ? `hết ${cap} lượt Codex tự động hôm nay (1 lượt giữ cho soát đêm)` : `hết ${cap} lượt Codex hôm nay (1 lượt giữ cho soát đêm); chạy tay vượt trần cần --over-cap "<lời owner>"` };
    // The owner's words are logged with the count itself (countCodexRun, one locked write).
  }

  const trusted = trustedComments(pr.comments);
  // Only a signed earlier review narrows the re-review to a delta: an unsigned one could be forged to
  // point Codex at a harmless range (P1-B).
  const priorAuto = reviewState(pr).sealed.filter(c => c.auto && c.verdict).at(-1);
  const priorIncomplete = Boolean(priorAuto) && !reviewWasComplete(priorAuto);
  const dir = prepareClone(number, head, run, left);
  let deltaFrom = null;
  if (priorAuto && !priorIncomplete && priorAuto.verdict.sha !== head) {
    try { git(['merge-base', '--is-ancestor', priorAuto.verdict.sha, head], dir, run, left); deltaFrom = priorAuto.verdict.sha; } catch {}
  }
  const mergeBase = git(['merge-base', `origin/${integration}`, head], dir, run, left);
  // A delta that merges collab/integration in carries every other PR's files; on 02.11 Codex marked the
  // #117 re-review incomplete over 230 such files (K25). Limit the delta to the PR's own files.
  const mergesBase = deltaFrom && git(['rev-list', '--merges', `${deltaFrom}..${head}`], dir, run, left).trim() !== '';
  // The script writes the scoped delta itself: NUL-separated names passed as literal paths keep
  // filenames with spaces or quoting intact, which a shell substitution in the prompt would not.
  const deltaPath = join(dir, '.git', 'la-lanh-review-delta.patch');
  if (mergesBase) {
    const own = String(run('/usr/bin/git', ['diff', '-z', '--name-only', `${mergeBase}..${head}`], { cwd: dir, encoding: 'utf8', timeout: boundedTimeout(300000, left), maxBuffer: 64 * 1024 * 1024 })).split('\0').filter(Boolean);
    const patch = own.length ? String(run('/usr/bin/git', ['diff', `${deltaFrom}..${head}`, '--', ...own.map(f => `:(literal)${f}`)], { cwd: dir, encoding: 'utf8', timeout: boundedTimeout(300000, left), maxBuffer: 64 * 1024 * 1024 })) : '';
    mkdirSync(dirname(deltaPath), { recursive: true });
    writeFileSync(deltaPath, patch);
  }
  const prompt = fillPrompt(readFileSync(promptPath, 'utf8'), {
    PR: String(pr.number), HEAD: head, BASE_REF: pr.baseRefName, MERGE_BASE: mergeBase, GATE_RULE: gateRule(pr.createdAt),
    DELTA_LINE: deltaFrom
      ? mergesBase
        ? `Re-review: the previous automatic review was at \`${deltaFrom}\`, and the delta merges \`${integration}\` in. Read \`.git/la-lanh-review-delta.patch\` closely: it is \`git diff ${deltaFrom}..${head}\` limited to this PR's own files, including conflict resolutions and confirm each earlier blocking finding is fixed. Files changed only by the merged \`${integration}\` were reviewed in their own PRs: do not read them and do not mark the review incomplete because of them.`
        : `Re-review: the previous automatic review was at \`${deltaFrom}\`. Read \`git diff ${deltaFrom}..${head}\` closely and confirm each earlier blocking finding is fixed; skim the rest.`
      : priorIncomplete
        ? 'The previous automatic review did not read the whole change: read the full change now, not only what changed since.'
        : 'First automatic review of this PR: read the full change.',
    TITLE: clean(pr.title, 300), BODY: clean(pr.body, 12000), PRIOR: priorAuto ? clean(priorAuto.body, 8000) : 'None.',
  });

  const stamp = `${now.date}-pr${pr.number}-${head.slice(0, 12)}-${Date.now()}`;
  const outPath = join(stateDir, 'logs', `codex-${stamp}.json`);
  mkdirSync(dirname(outPath), { recursive: true });
  // Fetching can be slow, so read the clock again right before Codex starts (fix-forward #131).
  // Scheduled runs start nothing from lastStartAt and stop by cutoffAt; direct runs get 30 minutes.
  const startAt = clock();
  const startMinute = startAt.hour * 60 + startAt.minute;
  if (auto && !byOrder && (startMinute < planOpensAt || startMinute >= lastStartAt)) return { status: 'refused', reason: `ngoài giờ chạy tự động (sau ${hhmmOf(lastStartAt)})` };
  // Codex must end early enough that the verdict, labels and fix-forward issue still fit before
  // the Git/GitHub cutoff (#243); without that room, it does not start.
  const untilCutoff = (byOrder ? left() : Math.min((cutoffAt - startMinute) * 60000, left())) - reviewFinalizeReserveMs;
  if (auto && untilCutoff < 60000) return { status: 'refused', reason: `không đủ thời gian để đăng kết quả trước ${hhmmOf(cutoffAt)}` };
  // Three-agent dispatch A (28.11): a Codex limit is kept with its reset time, so the tick does
  // not call Codex again before it; after the reset one probe call is noted.
  // #949 r1 (C4): the availability check and the probe note are one step under the agents lock.
  const slot = reserveCall('codex', { path: agentsFile, nowMs: nowMs() });
  if (!slot.ok) return { status: slot.status, reason: `${waitIndependent}: ${slot.reason}` };
  // #949 r5 (count before call): the run is counted through the host writer BEFORE Codex starts,
  // keyed by its stamp, so a retry never counts it twice. A busy or fenced writer stops here with no
  // Codex call and gives the reset probe back; nothing writes around the lock or the lease.
  const runKey = `codex-run:${stamp}`;
  // #949 r6 (F3): the change reads only the locked state; a missing file starts from the writer's
  // fallback, so a field another writer removed after the first read is not brought back.
  // R8-1/STATE-1 (01.12.2026): the cap is checked again inside the same locked write that counts
  // (collab-controller-contract.mjs), so two runs started at 79 cannot both count to 81.
  let counted = { status: 'busy' };
  // R8-ACTUAL-DAY (02.12.2026): the day is read again inside the locked count, not taken from the
  // start of prep, so a review whose fetch crossed midnight counts (and is capped) on the new day.
  for (let i = 0; i < 3 && counted.status === 'busy'; i++) counted = countCodexRun({ key: runKey, overCap: overCapWords(overCap), auto, pr: number, size, dayOf: () => clock().date, nowMs: nowMs(), writer: { waitMs: 20000, ...writer, epoch } });
  if (!['counted', 'duplicate'].includes(counted.status)) {
    cancelCall(slot, { path: agentsFile });
    if (counted.status === 'refused') return { status: 'refused', reason: `hết ${counted.cap} lượt Codex hôm nay (1 lượt giữ cho soát đêm); chưa gọi Codex` };
    return counted.status === 'fenced'
      ? { status: 'fenced', reason: 'mất lease điều phối; chưa gọi Codex' }
      : { status: 'busy', reason: 'chưa ghi được lượt Codex vào trạng thái ngày (khóa đang bận); chưa gọi Codex' };
  }
  onCodexStart();
  const result = runCodex({ dir, prompt, outPath, timeoutMs: auto ? Math.min(30 * 60000, untilCutoff) : 30 * 60000, run });
  if (result.status === 'limit') {
    noteCallResult('codex', { limited: true, reason: result.error, untilMs: result.untilMs, slot, path: agentsFile, nowMs: nowMs() });
    // A limit answer was not a run: its count is taken back once, on the day it was counted
    // (counted.path). A busy or fenced writer keeps one count too many, the safe side of the cap.
    refundCodexRun({ key: runKey, path: counted.path, nowMs: nowMs(), writer: { waitMs: 20000, ...writer, epoch } });
    return { status: 'limit', reason: result.error };
  }
  // #949 r2 (A1): only a run that finished says Codex is back; an error keeps the probe's backoff.
  // A failed run stays counted: Codex was called.
  noteCallResult('codex', { ok: result.status === 'ok', slot, path: agentsFile, nowMs: nowMs() });
  // A coordinator fenced out of the lease while Codex read posts nothing.
  if (!leaseHolds(epoch, writer.lease)) return { status: 'fenced', reason: 'mất lease điều phối trong lúc Codex đọc; không đăng verdict' };
  if (result.status !== 'ok') return { status: 'error', reason: result.error };
  // The verdict must describe what Codex actually read.
  if (git(['rev-parse', 'HEAD'], dir, run, left) !== head) throw new Error('Review clone moved while Codex was reading; verdict not posted.');

  const rawOut = readOut ? readOut(outPath) : readFileSync(outPath, 'utf8');
  const out = validateOutput(JSON.parse(rawOut), head, { requireOwnerActions: true });
  const policy = applyPolicy(out);
  const digest = createHash('sha256').update(rawOut).digest('hex');

  // Head must not have moved while Codex was reading.
  // Codex r2 on #637: the owner answers are read from this fresh copy too, so an answer edited or
  // deleted while Codex was reading no longer counts.
  const after = gh.pr(number);
  if (after.headRefOid !== head) return { status: 'stale', reason: 'head đổi trong lúc review; lượt sau review lại' };

  return publishVerdict({ gh, pr, after, out, policy, digest, author, reviewedBase, trusted, dir, run, left, stamp, range: deltaFrom ? `${deltaFrom.slice(0, 7)}..${head.slice(0, 7)}` : `${mergeBase.slice(0, 7)}..${head.slice(0, 7)}` });
}

// The tail of a review, shared by Codex (reviewOnce) and an independent Claude session (claude-review.mjs,
// K7): fix-forward issue, owner holds and labels, the signed receipt, the verdict comment and the local log.
// `reviewer` is the line under the verdict, `extra` any lines kept above the seal (what was read and run).
export function publishVerdict({ gh, pr, after, out, policy, digest, author, reviewedBase, trusted, dir, run, left, stamp, range, reviewer = 'Codex (auto, scripts/codex-review.mjs)', extra = [], kind = 'codex' }) {
  const number = pr.number;
  const head = pr.headRefOid;
  let fixIssue = null;
  if (policy.fixForward.length) {
    ensureLabel(gh, 'fix-forward', 'FBCA04', 'P2 không chặn, sửa tiếp sau merge');
    const list = policy.fixForward.map(f => `- [ ] ${f.severity} ${f.category} \`${cell(f.file)}${f.line ? `:${f.line}` : ''}\`: ${cell(f.title)}. ${detailCell(f.detail)}`);
    const url = gh.raw(['issue', 'create', '--repo', repo, '--label', 'fix-forward', '--title', `[fix-forward] PR #${pr.number} @ ${head.slice(0, 7)}: ${policy.fixForward.length} P2`, '--body-file', '-'],
      [`Từ review tự động của PR #${pr.number} @ \`${head}\`. Theo chính sách P2 ngày 30.10.2026 những mục này không chặn merge.`, '', ...list, '', `${agentMarker} fix-forward pr=${pr.number} -->`].join('\n'));
    fixIssue = Number(/\/issues\/(\d+)/.exec(url)?.[1]) || null;
    if (!fixIssue) throw new Error('Fix-forward issue was not created; verdict not posted.');
  }

  // Owner 16.11.2026 (5-fix package, item 1): a review never sends a PR to the owner by itself. A
  // second REQUEST_CHANGES stays claude-fix (Claude fixes, checks, Codex re-reviews; the proportionality
  // stop defers, splits or closes work, never bypasses a blocking finding), and an incomplete review is
  // REQUEST_CHANGES for Claude to split the PR. needs-owner is only for the owner's four kinds, which
  // Codex names in owner_actions (A2): a merge hold adds needs-owner (the merge gate refuses it), a
  // release hold for sensitive copy (R2: always release, never merge) adds owner-release-check and
  // lets the PR merge.
  // P1 on #591: the labels go on before the verdict is posted, so a failed label call never leaves a
  // usable APPROVE without its hold; it throws and nothing is posted. A label without a verdict only
  // holds more.
  // #611 (17.11.2026): a kind the owner has answered on this PR (a sealed owner-answer comment whose
  // content is unchanged since) adds no label; a kind she has not answered still holds.
  const holdsAll = ownerHolds(out);
  const answeredBy = holdsAll.actions.length
    ? coveredKinds(sealedAnswers({ ...after, number: pr.number }), sha => answerStillHolds({ sha, head, dir, git: (args, cwd) => git(args, cwd, run, left) }))
    : new Map();
  const isOpen = a => !answeredBy.has(a.kind);
  const holdsNow = { actions: holdsAll.actions, merge: holdsAll.merge.filter(isOpen), release: holdsAll.release.filter(isOpen) };
  const answered = holdsAll.actions.filter(a => !isOpen(a)).map(a => ({ kind: a.kind, answer: answeredBy.get(a.kind).answer, sha: answeredBy.get(a.kind).sha, url: answeredBy.get(a.kind).url }));
  const needsOwner = holdsNow.merge.length > 0;
  if (needsOwner) {
    ensureLabel(gh, 'needs-owner', 'D93F0B', 'Chờ owner: 4 loại việc của owner');
    gh.raw(['pr', 'edit', String(pr.number), '--repo', repo, '--add-label', 'needs-owner']);
  }
  if (holdsNow.release.length) {
    ensureLabel(gh, releaseLabel, 'C5DEF5', 'Chữ privacy/consent/crisis/safety chờ owner duyệt trước phát hành');
    gh.raw(['pr', 'edit', String(pr.number), '--repo', repo, '--add-label', releaseLabel]);
  }

  // C3 at signing: the identity checked before Codex ran is checked again on the fresh copy.
  if (implementerOf(after) !== author) return { status: 'refused', reason: `${waitIndependent}: agent thực hiện của PR đổi trong lúc review` };
  const round = trusted.filter(c => c.auto && c.verdict).length + 1;
  // P1-B: the receipt is written before the comment, so every posted verdict has one.
  const receipt = signReceipt({ kind: 'verdict', pr: pr.number, head, base: reviewedBase, result: policy.verdict, p2: policy.fixForward.length });
  const body = renderVerdict({ pr, out, policy, round, answeredBy, range, digest, fixIssue, base: reviewedBase, receipt, reviewer, extra });
  const posted = gh.comment('pr', pr.number, body);
  // Bound to the new comment's id: a later copy of this verdict never counts (replay, #456 auto-1).
  if (!bindReceipt({ kind: 'verdict', pr: pr.number, id: receipt, url: posted })) process.stderr.write(`codex-review: receipt ${receipt} not bound to a comment id; the verdict will not count\n`);
  writeJson(join(stateDir, 'logs', `review-${stamp}.json`), { pr: pr.number, head, base: reviewedBase, reviewer: kind, verdict: policy.verdict, complete: out.complete, ownerActions: holdsNow.actions, answered, receipt, digest, fixIssue, needsOwner, at: new Date().toISOString() });
  return { status: 'posted', verdict: policy.verdict, blocking: policy.blocking.length, fixIssue, needsOwner, ownerRelease: holdsNow.release.length > 0, answered: answered.map(a => a.kind) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const number = Number(args[args.indexOf('--pr') + 1]);
  if (!args.includes('--pr') || !Number.isInteger(number) || number <= 0) {
    process.stderr.write('Usage: node scripts/codex-review.mjs --pr N [--auto] [--over-cap "<owner words>"]\n'); process.exit(2);
  }
  const overCap = args.includes('--over-cap') ? args[args.indexOf('--over-cap') + 1] ?? '' : null;
  try {
    const result = runReview(number, { auto: args.includes('--auto'), overCap });
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (result.status !== 'posted') process.exitCode = 3;
  } catch (error) { process.stderr.write(`codex-review failed: ${clean(error.message, 500)}\n`); process.exitCode = 1; }
}
