// Independent review by a Claude session of a PR that Codex wrote (K7, owner 26.12.2026, #1414).
// Codex never approves its own work, so such a PR (#975) used to wait for ever for a second reviewer and
// kept one review slot. A Claude session that did not write it reads the change and posts the verdict
// through the same path as Codex: the same output schema and P2 policy, a signed receipt bound to the
// comment id, and the output file the night audit checks by its SHA-256.
// Usage: LA_LANH_SESSION=<line> node scripts/claude-review.mjs --pr N --review-file F
// F is JSON: { "base": "<full SHA of collab/integration the review was made against>", "read": ["what was read"],
// "ran": ["command and its result"], "output": { verdict, sha,
// reviewed_range, complete, summary, findings, owner_actions } } with the same fields Codex returns.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { acquireLock } from './collab-lock.mjs';
import { clean, isOwnPr, isSha, makeGh, stateDir, trustedComments, vnNow } from './collab-trust.mjs';
import { applyPolicy, validateOutput } from './collab-review-policy.mjs';
import { implementerOf, mayApprove, waitIndependent } from './collab-agents.mjs';
import { publishVerdict, prepareClone } from './codex-review.mjs';
import { prTurn } from './collab-turn.mjs';
import { readClaim, sessionHint, sessionId } from './collab-pr-claim.mjs';
import { isMain } from './is-main.mjs';

export const minSummary = 40;
const refuse = reason => ({ status: 'refused', reason });
const lines = value => (Array.isArray(value) ? value : []).map(x => clean(String(x ?? ''), 400).trim()).filter(Boolean);

// The reviewer's evidence: what it read and ran. A verdict without both is a rubber stamp.
export function parseInput(raw, head) {
  let input;
  try { input = JSON.parse(raw); } catch { throw new Error('file review không phải JSON'); }
  // The base the reviewer read the diff against (Codex r1 on #1415, P1). The receipt signs this base, never the tip at
  // publish time: a review made on an older base must not be stamped with a newer one it did not see.
  const base = String(input?.base ?? '').trim().toLowerCase();
  if (!isSha(base)) throw new Error('thiếu "base": SHA đầy đủ của collab/integration lúc duyệt');
  const read = lines(input?.read);
  const ran = lines(input?.ran);
  if (!read.length) throw new Error('thiếu "read": những gì đã đọc (spec và diff)');
  if (!ran.length) throw new Error('thiếu "ran": lệnh đã chạy và kết quả');
  const out = validateOutput(input?.output, head, { requireOwnerActions: true });
  if (String(out.summary).trim().length < minSummary) throw new Error(`summary quá ngắn (dưới ${minSummary} ký tự): ghi review ra sao`);
  return { base, read, ran, out };
}

export function claudeReviewOnce(number, { raw, gh = makeGh(), run = execFileSync, now = vnNow(), session = sessionId(), claimOf = readClaim, nowMs = Date.now } = {}) {
  if (!session) return refuse(sessionHint);
  const pr = gh.pr(number);
  const head = pr.headRefOid;
  if (!isSha(head)) throw new Error('PR head SHA unavailable.');
  if (!isSha(pr.baseTipOid)) return refuse(`không đọc được SHA hiện tại của collab/integration`);
  if (!isOwnPr(pr)) return refuse('PR không phải của owner hoặc từ fork');
  const author = implementerOf(pr);
  if (!author) return refuse(`${waitIndependent}: PR không ghi rõ agent thực hiện (dòng "Agent thực hiện" và tên branch phải khớp)`);
  // K7: Claude approves only a PR Codex wrote; its own PRs and Anti's go to Codex.
  if (!mayApprove('claude', author)) return refuse(`PR do ${author} làm: Claude chỉ duyệt PR do Codex làm (K7); PR này do Codex duyệt`);
  // The reviewer is not the session that edits it: a live claim, mine or another's, means someone is writing.
  const claim = claimOf(number);
  if (claim) return refuse(claim.unreadable ? 'không đọc được claim của PR; không duyệt khi chưa rõ ai đang sửa' : `PR đang có claim của phiên ${clean(claim.session, 64)}: người duyệt không phải phiên đang sửa; chờ nhả claim`);
  const turn = prTurn(pr, { purpose: 'review' });
  if (turn.turn !== 'codex-review') return refuse(`lượt hiện tại là ${turn.turn}: ${turn.reason}`);
  const { base, read, ran, out } = parseInput(raw, head);
  // Codex signs the tip it read before it ran; a file made on another base is not signed with this one.
  if (base !== pr.baseTipOid) return { status: 'stale', reason: `file review làm trên base ${base.slice(0, 7)}, collab/integration nay ở ${pr.baseTipOid.slice(0, 7)}; duyệt lại trên base mới` };
  const policy = applyPolicy(out);
  const rawOut = `${JSON.stringify(out, null, 2)}\n`;
  const digest = createHash('sha256').update(rawOut).digest('hex');
  const stamp = `${now.date}-pr${pr.number}-${head.slice(0, 12)}-${Date.now()}`;
  const outPath = join(stateDir, 'logs', `claude-${stamp}.json`);
  const dir = prepareClone(number, head, run);
  const after = gh.pr(number);
  if (after.headRefOid !== head) return { status: 'stale', reason: 'head đổi trong lúc review; review lại đúng head mới' };
  if (after.baseTipOid !== base) return { status: 'stale', reason: 'collab/integration đổi trong lúc review; review lại trên base mới' };
  if (claimOf(number)) return refuse('PR vừa có claim: phiên khác đang sửa');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, rawOut);
  return publishVerdict({
    gh, pr, after, out, policy, digest, author, reviewedBase: base, trusted: trustedComments(pr.comments), dir, run, left: () => Infinity, stamp,
    range: clean(out.reviewed_range, 80),
    reviewer: `Claude (phiên ${session}, khác tác giả Codex; scripts/claude-review.mjs)`,
    extra: [`Đã đọc: ${read.join('; ')}`, `Đã chạy: ${ran.join('; ')}`], kind: 'claude',
  });
}

export function runClaudeReview(number, options = {}) {
  mkdirSync(stateDir, { recursive: true });
  // The review clone is shared with codex-review.mjs: one review at a time.
  const release = acquireLock(join(stateDir, 'review.lock'), { staleMs: 45 * 60000 });
  if (!release) return { status: 'busy', reason: 'một review khác đang chạy' };
  try { return claudeReviewOnce(number, options); } finally { release(); }
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const number = Number(args[args.indexOf('--pr') + 1]);
  const file = args.includes('--review-file') ? args[args.indexOf('--review-file') + 1] : null;
  if (!args.includes('--pr') || !Number.isInteger(number) || number <= 0 || !file) {
    process.stderr.write('Usage: LA_LANH_SESSION=<line> node scripts/claude-review.mjs --pr N --review-file F\n'); process.exit(2);
  }
  try {
    const result = runClaudeReview(number, { raw: readFileSync(file, 'utf8') });
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (result.status !== 'posted') process.exitCode = 3;
  } catch (error) { process.stderr.write(`claude-review failed: ${clean(error.message, 500)}\n`); process.exitCode = 1; }
}
