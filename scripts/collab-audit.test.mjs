import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { collectFacts, readOutputs, receipt, saveFacts } from './collab-audit.mjs';
import * as trust from './collab-trust.mjs';
import { asPosted } from './collab-test-post.mjs';
import { renderCarry } from './collab-carry.mjs';

const head = 'e'.repeat(40);
const output = JSON.stringify({ verdict: 'APPROVE', sha: head, complete: true, summary: 'ok', findings: [] });
const digest = createHash('sha256').update(output).digest('hex');
const verdict = (body, at = '2026-11-16T03:00:00Z') => ({ authorAssociation: 'OWNER', createdAt: at, body });
// #456 P1-B: a verdict counts only with a local receipt bound to its comment, as codex-review.mjs
// posts it. `auto(n, d)` is that signed APPROVE for PR n with Output SHA-256 d. Synthetic ids only.
const auto = (n, d, at) => asPosted(trust, verdict(`Review verdict: APPROVE @ ${head}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n\nok\n\nOutput SHA-256: \`${d}\`\n${trust.verdictSeal({ head, p2: 0, base: null, receipt: trust.signReceipt({ kind: 'verdict', pr: n, head, base: null, result: 'APPROVE', p2: 0 }) })}`, at));
const real = auto(7, digest);
const pr = (n, comments, extra = {}) => ({ number: n, title: `fix: ${n}`, headRefOid: head, createdAt: '2026-11-16T01:00:00Z', mergedAt: '2026-11-16T04:00:00Z', comments, ...extra });
const outputs = [{ pr: 7, head12: head.slice(0, 12), digest, out: JSON.parse(output) }];

test('forged marker is not a real receipt', () => {
  assert.deepEqual(receipt(pr(7, [real]), outputs), { ok: true });
  const forged = verdict(`Review verdict: APPROVE @ ${head}\nReviewer: Codex\n\nOutput SHA-256: \`${'0'.repeat(64)}\`\n<!-- la-lanh-agent codex-auto-review sha=${head} -->`);
  assert.match(receipt(pr(7, [forged]), outputs).why, /không có verdict/, 'an unsigned APPROVE never counts (#456)');
  assert.match(receipt(pr(7, [verdict(`Review verdict: APPROVE @ ${head}`)]), outputs).why, /không có verdict/);
  assert.match(receipt(pr(7, [auto(7, '0'.repeat(64))]), outputs).why, /không có file output Codex khớp/, 'a signed verdict still needs a matching output file');
  assert.match(receipt(pr(8, [real]), outputs).why, /không có verdict/, 'a receipt signed for another PR does not count');
  assert.match(receipt(pr(8, [auto(8, digest)]), outputs).why, /không có file output Codex khớp/, 'a real output of another PR does not count');
  const late = { ...real, createdAt: '2026-11-16T05:00:00Z' };
  assert.match(receipt(pr(7, [late]), outputs).why, /không có verdict/, 'a verdict posted after the merge does not count');
  const then = verdict(`Review verdict: REQUEST_CHANGES @ ${head}\nReviewer: Codex\n<!-- la-lanh-agent codex-auto-review sha=${head} -->`, '2026-11-16T03:30:00Z');
  assert.match(receipt(pr(7, [real, then]), outputs).why, /REQUEST_CHANGES/);
});

// #977 AC3: a kept approval has no Codex output of its own; the audit follows it to the review it kept.
test('a kept approval counts only through the signed Codex review it names', () => {
  const head2 = 'f'.repeat(40);
  const tip = 'b'.repeat(40);
  const keep = (from, at) => asPosted(trust, verdict(renderCarry({ head: head2, from, base: 'a'.repeat(40), tip, p2: 0,
    receipt: trust.signReceipt({ kind: 'verdict', pr: 7, head: head2, base: tip, result: 'APPROVE', p2: 0 }) }), at));
  const kept = keep(head, '2026-11-16T03:30:00Z');
  assert.deepEqual(receipt(pr(7, [real, kept], { headRefOid: head2 }), outputs), { ok: true });
  assert.match(receipt(pr(7, [kept], { headRefOid: head2 }), outputs).why, /không trỏ tới review Codex/, 'nothing to follow');
  const unsigned = verdict(real.body.replace(/receipt=[0-9a-f]{32}/, `receipt=${'0'.repeat(32)}`));
  assert.match(receipt(pr(7, [unsigned, kept], { headRefOid: head2 }), outputs).why, /không trỏ tới review Codex/, 'an unsigned review is not followed');
  assert.match(receipt(pr(7, [real, keep('c'.repeat(40), '2026-11-16T03:30:00Z')], { headRefOid: head2 }), outputs).why, /không trỏ tới review Codex/, 'the named head must match');
});

// L55 (#828): the night audit judged the merges of 15.11 by the signed-receipt rule of #456, which
// came in at 03:09:42Z that day. 23 merges made earlier under the old gate were counted as unreviewed.
test('L55: a merge before signed receipts is judged by the rule of its time; after it an unsigned APPROVE still does not count', () => {
  const legacy = (at, extra = '') => verdict(`Review verdict: APPROVE @ ${head}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n\nOutput SHA-256: \`${digest}\`\n<!-- la-lanh-agent codex-auto-review sha=${head} p2=0 -->${extra}`, at);
  const early = { createdAt: '2026-11-14T22:00:00Z', mergedAt: '2026-11-14T23:15:45Z' };
  assert.deepEqual(receipt(pr(7, [legacy('2026-11-14T23:15:41Z')], early), outputs), { ok: true }, 'an automatic APPROVE of the merged head with its output counts before #456');
  const changes = verdict(`Review verdict: REQUEST_CHANGES @ ${head}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n<!-- la-lanh-agent codex-auto-review sha=${head} p2=0 -->`, '2026-11-14T23:01:08Z');
  assert.deepEqual(receipt(pr(7, [changes, legacy('2026-11-14T23:15:41Z')], early), outputs), { ok: true }, 'an earlier REQUEST_CHANGES followed by the APPROVE of the merged head');
  assert.match(receipt(pr(7, [legacy('2026-11-14T23:15:41Z'), { ...changes, createdAt: '2026-11-14T23:15:43Z' }], early), outputs).why, /REQUEST_CHANGES/, 'the last verdict still decides');
  assert.match(receipt(pr(7, [verdict(`Review verdict: APPROVE @ ${head}`, '2026-11-14T23:15:41Z')], early), outputs).why, /không phải review tự động/, 'a hand-written verdict is still not a receipt');
  const forged = verdict(`Review verdict: APPROVE @ ${head}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n\nOutput SHA-256: \`${'0'.repeat(64)}\`\n<!-- la-lanh-agent codex-auto-review sha=${head} p2=0 -->`, '2026-11-14T23:15:41Z');
  assert.match(receipt(pr(7, [forged], early), outputs).why, /không có file output Codex khớp/, 'the output file is still required');
  const atRule = { createdAt: '2026-11-15T02:00:00Z', mergedAt: trust.signedReceiptsFrom };
  assert.deepEqual(receipt(pr(7, [legacy('2026-11-15T03:09:00Z')], atRule), outputs), { ok: true }, '#456 itself merged under the old gate');
  const after = { createdAt: '2026-11-15T03:00:00Z', mergedAt: '2026-11-15T03:16:57Z' };
  assert.match(receipt(pr(7, [legacy('2026-11-15T03:16:00Z')], after), outputs).why, /không có verdict/, 'after #456 an unsigned APPROVE never counts');
});

// Codex r1 on #486 (P1): after a real REQUEST_CHANGES, a forged OWNER APPROVE copied that review's
// digest and marker, the file matched and M2 counted a receipt.
test('a forged APPROVE that copies the digest of a real REQUEST_CHANGES output is not a receipt', () => {
  const file = (o, pr = 7) => { const text = JSON.stringify(o); return { pr, head12: head.slice(0, 12), digest: createHash('sha256').update(text).digest('hex'), out: JSON.parse(text) }; };
  // Since #456 an unsigned forgery is already refused; the output check stays as a second layer.
  const forgedOn = o => auto(7, o.digest);
  assert.match(receipt(pr(7, [verdict(`Review verdict: APPROVE @ ${head}\nReviewer: Codex (auto, scripts/codex-review.mjs)\n\nOutput SHA-256: \`${digest}\`\n<!-- la-lanh-agent codex-auto-review sha=${head} p2=0 -->`)]), outputs).why, /không có verdict/);
  const changes = file({ verdict: 'REQUEST_CHANGES', sha: head, complete: true, summary: 'x', findings: [{ severity: 'P1', category: 'correctness', file: 'a.mjs', title: 't' }] });
  assert.match(receipt(pr(7, [forgedOn(changes)]), [changes]).why, /không cho APPROVE/);
  const blocking = file({ verdict: 'APPROVE', sha: head, complete: true, summary: 'x', findings: [{ severity: 'P2', category: 'privacy', file: 'a.mjs', title: 't' }] });
  assert.match(receipt(pr(7, [forgedOn(blocking)]), [blocking]).why, /không cho APPROVE/, 'the policy turns a blocking P2 into REQUEST_CHANGES');
  const partial = file({ verdict: 'APPROVE', sha: head, complete: false, summary: 'x', findings: [] });
  assert.match(receipt(pr(7, [forgedOn(partial)]), [partial]).why, /không cho APPROVE/, 'an incomplete review is not an approval');
  const other = file({ verdict: 'APPROVE', sha: 'f'.repeat(40), complete: true, summary: 'x', findings: [] });
  assert.match(receipt(pr(7, [forgedOn(other)]), [other]).why, /không hợp lệ hoặc không phải của head này/, 'an output of another head is not a receipt for this one');
  const broken = { pr: 7, head12: head.slice(0, 12), digest: '1'.repeat(64), out: null };
  assert.match(receipt(pr(7, [forgedOn(broken)]), [broken]).why, /không hợp lệ/);
  assert.deepEqual(receipt(pr(7, [real]), outputs), { ok: true }, 'a real APPROVE still counts');
});

// Codex r1 on #486 (P2): a back-dated audit read today's register, so a lesson closed later counted
// as done on an earlier day, and re-running a finished day changed its M4.
test('a day that has ended does not take M4 from today\'s register; the value measured that day is kept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-m4-'));
  const gh = { json: args => (args[0] === 'pr' ? [] : []) };
  const lessons = () => ({ done: 9, open: 1, overdue: [], owner: 0, unconfirmed: [] });
  const during = collectFacts({ date: '2026-11-14', gh, now: new Date('2026-11-14T16:05:00Z'), outputs: () => [], lessons });
  assert.equal(during.metrics.M4.value.done, 9, 'measured on the day itself (23:05 in Vietnam)');
  saveFacts(during, dir);
  const after = collectFacts({ date: '2026-11-14', gh, now: new Date('2026-11-14T17:20:00Z'), outputs: () => [], lessons: () => ({ done: 12, open: 0, overdue: [], owner: 0, unconfirmed: [] }) });
  assert.equal(after.metrics.M4.value, null, 'after midnight the current register is not used');
  saveFacts(after, dir);
  const kept = JSON.parse(readFileSync(join(dir, '2026-11-14.json'), 'utf8'));
  assert.equal(kept.final, true);
  assert.equal(kept.metrics.M4.value.done, 9, 'the value measured that day is kept');
  assert.equal(kept.metrics.M4.measuredAt, '23:05 2026-11-14');
  const old = collectFacts({ date: '2026-11-11', gh, now: new Date('2026-11-14T16:05:00Z'), outputs: () => [], lessons });
  assert.equal(old.metrics.M4.value, null, 'a baseline day is unmeasured, not today\'s state');
});

test('local Codex outputs are read by PR, head and digest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-logs-'));
  writeFileSync(join(dir, `codex-2026-11-14-pr7-${head.slice(0, 12)}-1.json`), output);
  writeFileSync(join(dir, 'review-2026-11-14-pr7.json'), '{}');
  assert.deepEqual(readOutputs(dir), outputs);
});

const fakeGh = ({ merged, alerts = [] }) => ({ json: args => {
  if (args[0] === 'pr') { if (merged instanceof Error) throw merged; return merged; }
  if (args[0] === 'issue') return alerts;
  throw new Error(`unexpected ${args.join(' ')}`);
} });

test('missing source stays unmeasured, never zero', () => {
  const f = collectFacts({ date: '2026-11-14', now: new Date('2026-11-14T16:00:00Z'), gh: fakeGh({ merged: new Error('gh: HTTP 502') }), outputs: () => outputs, day: () => null });
  for (const m of ['M2', 'M6', 'M7', 'M9', 'M1', 'M5', 'M10']) {
    assert.equal(f.metrics[m].value, null, `${m} has no value`);
    assert.ok(f.metrics[m].missing, `${m} says why`);
  }
  assert.match(f.metrics.M2.missing, /HTTP 502/);
});

test('two PRs completing one AC count once: work items are not counted from PRs', () => {
  const f = collectFacts({ date: '2026-11-14', now: new Date('2026-11-14T16:00:00Z'), gh: fakeGh({ merged: [pr(7, [real]), pr(9, [auto(9, digest)])] }), outputs: () => outputs, day: () => ({ codexRuns: 12 }) });
  assert.equal(f.metrics.M5.value, null, 'M5 stays unmeasured until the plan has task ids and criteria');
  assert.deepEqual({ v: f.metrics.M2.value, of: f.metrics.M2.of, items: f.metrics.M2.items }, { v: 1, of: 2, items: [{ pr: 9, why: 'không có file output Codex khớp mã băm' }] });
  assert.equal(f.metrics.M6.value, 3);
  assert.equal(f.metrics.M7.value, 1);
  assert.equal(f.metrics.M9.value, 12);
});

test('late events enter the finalized day; a retry after a failure does not duplicate', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-exp-'));
  const gh = fakeGh({ merged: [pr(7, [real])] });
  const provisional = collectFacts({ date: '2026-11-14', now: new Date('2026-11-14T16:00:00Z'), gh, outputs: () => outputs, day: () => null });
  assert.equal(provisional.final, false, '23:00 VN is provisional');
  saveFacts(provisional, dir);
  saveFacts(provisional, dir);
  assert.deepEqual(readdirSync(dir), ['2026-11-14.json'], 'one file per day');
  const lateGh = fakeGh({ merged: [pr(7, [real]), pr(11, [auto(11, digest)], { mergedAt: '2026-11-14T16:40:00Z' })] });
  const final = collectFacts({ date: '2026-11-14', now: new Date('2026-11-14T17:30:00Z'), gh: lateGh, outputs: () => outputs, day: () => null });
  assert.equal(final.final, true, 'after midnight VN the day is final');
  saveFacts(final, dir);
  assert.equal(JSON.parse(readFileSync(join(dir, '2026-11-14.json'), 'utf8')).metrics.M2.of, 2, 'the 23:40 merge is in the final record');
  assert.equal(saveFacts(provisional, dir).kept, true, 'a provisional re-run never replaces the final record');
});

test('disagreements and owner overrides are counted for the day', () => {
  const log = [
    { date: '2026-11-14', pr: 7, winner: 'codex' }, { date: '2026-11-14', task: 'L21', winner: 'claude' },
    { date: '2026-11-14', type: 'override', of: 'x', winner: 'claude' }, { date: '2026-11-13', pr: 1, winner: 'codex' },
  ];
  const f = collectFacts({ date: '2026-11-14', now: new Date('2026-11-14T16:00:00Z'), gh: fakeGh({ merged: [] }), outputs: () => [], day: () => null, disagreements: () => log });
  assert.deepEqual(f.metrics.M8, { value: 2, codex: 1, claude: 1, owner: 0, overrides: 1 });
});
