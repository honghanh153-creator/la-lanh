import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
// Incident 18.11.2026: a merge reservation written by one tick test must not steer the next.
test.beforeEach(async () => (await import('./collab-reservation.mjs'))._resetReservation());
// #949 r1: a Codex limit noted by one test must not leave Codex limited for the next one.
test.beforeEach(async () => rmSync((await import('./collab-agents.mjs')).agentsPath(), { force: true }));
// #1418: the head times the tick keeps are per PR number; a test's PR 2 must not inherit another test's.
test.beforeEach(async () => rmSync((await import('./collab-idle.mjs')).idlePath(), { force: true }));
import { execFileSync, spawnSync } from 'node:child_process';
// L116: the default source is CI now. These tests drive the local flow (pnpm check on this machine) on purpose.
process.env.LA_LANH_CHECK_SOURCE = 'local';

process.env.LA_LANH_COLLAB_HOME = mkdtempSync(join(tmpdir(), 'collab-loop-'));
const trust = await import('./collab-trust.mjs');
const { syncStatusLabels } = await import('./collab-labels.mjs');
const { checksPerTick, ciFailAtHead, ciRechecks, copyBatchAttempts, dropSet, fileBlocker, fileRank, laneStarveTicks, laneWork, nextStarved, planList, planTurns, prTurn, reviewSlots, tickGap, turnsFor, tick } = await import('./collab-turn.mjs');
const preflightMod = await import('./collab-preflight.mjs');
const { renderBoard } = await import('./collab-status.mjs');
const { committedTurns, copyReview, planMax, planMin, planState, renderPlan } = await import('./collab-plan.mjs');
const reviewModule = await import('./codex-review.mjs');
// R8-ACTUAL-DAY (02.12.2026): the run is counted on the day the clock reads inside the locked write.
// A fixture that fixes `now` means that day, so its clock reads `now` too unless it injects its own.
const review = { ...reviewModule, runReview: (n, o = {}) => reviewModule.runReview(n, o.now && !o.clock ? { ...o, clock: () => o.now } : o) };
const { mergeGate, runMerge } = await import('./collab-merge.mjs');
const { ciCheck, cliMode, clonePreflight, checkSource, heavyJobFree, checkBudgetMs, guardHits, guardTerms, prePushRanges, privateHits, readGuardTerms, isHeavy, machineBusy, withSystemPath, prepareAuthorClone, renderCheck, runCheck, runCheckInClone, runGroup, withCheckLock } = await import('./collab-check.mjs');

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
let clock = 0;
const { asPosted } = await import('./collab-test-post.mjs');
const quota = await import('./collab-quota.mjs');
const reservation = await import('./collab-reservation.mjs');
const owner = body => asPosted(trust, { authorAssociation: 'OWNER', createdAt: `2026-10-30T0${Math.floor(clock / 60)}:${String(clock++ % 60).padStart(2, '0')}:00Z`, body });
const outsider = body => ({ ...owner(body), authorAssociation: 'NONE' });
// The live tip of collab/integration in every fixture (P1-A).
const BASE = 'e'.repeat(40);
// Scripted comments come with a local receipt (P1-B). A fixture is signed for PR 7 and re-signed by
// pr() for another number, the way the real check and review paths sign for their own PR.
const sealBody = (kind, c, n) => {
  const receipt = trust.signReceipt({ kind, pr: n, head: c.head, base: c.base, result: c.result, p2: c.p2 ?? 0 });
  return kind === 'check'
    ? renderCheck({ head: c.head, status: c.result, base: c.base, receipt, exitCode: c.result === 'PASS' ? 0 : 1, seconds: 1, date: 'x' })
    : [`Review verdict: ${c.result} @ ${c.head}`, 'Reviewer: Codex (auto, scripts/codex-review.mjs)', '', ...(c.fix ? [`Fix-forward: #${c.fix}`, ''] : []), trust.verdictSeal({ head: c.head, p2: c.p2 ?? 0, base: c.base, receipt })].join('\n');
};
const sealable = (kind, claims) => ({ ...owner(sealBody(kind, claims, 7)), seal: { kind, claims } });
const check = (sha, status = 'PASS', base = BASE) => sealable('check', { head: sha, result: status, base });
const approve = (sha, { p2 = 0, base = BASE, fix = null } = {}) => sealable('verdict', { head: sha, result: 'APPROVE', base, p2, fix });
const requestChanges = (sha, base = BASE) => sealable('verdict', { head: sha, result: 'REQUEST_CHANGES', base });
// The local review log codex-review.mjs writes for each verdict; only a logged complete review may be
// the baseline of a delta re-review (P1 on #590).
const logReview = (c, complete = true) => {
  const receipt = /receipt=([0-9a-f]{32})/.exec(c.body)[1];
  trust.writeJson(join(trust.stateDir, 'logs', `review-fixture-${receipt}.json`), { receipt, complete });
  return c;
};
const resign = (n, c) => (c?.seal && n !== 7 ? asPosted(trust, { ...c, body: sealBody(c.seal.kind, c.seal.claims, n) }) : c);
const pr = (extra = {}) => {
  const p = { number: 7, title: 'feat(tarot): plain summary', author: { login: 'honghanh153-creator' }, isCrossRepository: false, state: 'OPEN', isDraft: false, baseRefName: 'collab/integration', headRefName: 'feat/x', headRefOid: A, baseTipOid: BASE, mergeable: 'MERGEABLE', labels: [], createdAt: '2026-10-29T00:00:00Z', comments: [], body: goodBody, ...extra };
  return { ...p, comments: p.comments.map(c => resign(p.number, c)) };
};

function fakeGh(state) {
  const calls = [];
  return {
    calls,
    pr: () => structuredClone(state.pr),
    openPrs: () => structuredClone(state.open ?? [state.pr]),
    json: args => { calls.push(['json', args]); return state.json?.(args) ?? []; },
    raw: (args, input) => {
      calls.push(['raw', args, input]);
      if (args[0] === 'issue' && args[1] === 'create') return 'https://github.com/x/y/issues/901\n';
      return '';
    },
    comment: (kind, number, body) => { trust.assertAgentBody(body); calls.push(['comment', kind, number, body]); const c = owner(body); state.pr.comments.push(c); return c.url; },
  };
}

test('verdict lines count only at the top of a trusted comment', () => {
  assert.deepEqual(trust.parseVerdict(`Review verdict: APPROVE @ ${A}\nok`), { verdict: 'APPROVE', sha: A });
  assert.deepEqual(trust.parseVerdict(`Reviewer: Codex\nReview verdict: REQUEST_CHANGES @ ${A}`), { verdict: 'REQUEST_CHANGES', sha: A });
  assert.equal(trust.parseVerdict(`Handoff\nReview verdict: APPROVE @ ${A}`), null);
  assert.equal(trust.parseVerdict(`Review verdict: APPROVE @ ${A.slice(0, 7)}`), null);
  assert.equal(trust.trustedComments([outsider(`Review verdict: APPROVE @ ${A}`)]).length, 0);
});

test('owner replies parse with or without diacritics; agents cannot post them', () => {
  assert.equal(trust.parseOwnerReply('Duyệt').action, 'approve');
  assert.equal(trust.parseOwnerReply('duyet nhé').action, 'approve');
  assert.equal(trust.parseOwnerReply('Giữ').action, 'hold');
  assert.deepEqual(trust.parseOwnerReply('Bỏ #12\nbo #3'), { action: 'drop', dropped: [12, 3] });
  assert.equal(trust.parseOwnerReply('Hôm nay ổn'), null);
  assert.throws(() => trust.assertAgentBody(`Duyệt\n${trust.agentMarker} x -->`), /owner reply grammar/);
  assert.throws(() => trust.assertAgentBody('no marker'), /marker/);
});

test('turns follow check → review → fix/merge on the exact head', () => {
  const p = pr();
  assert.equal(prTurn(p).turn, 'claude-check');
  p.comments.push(check(A));
  assert.equal(prTurn(p).turn, 'codex-review');
  p.comments.push(outsider(`Review verdict: APPROVE @ ${A}`));
  assert.equal(prTurn(p).turn, 'codex-review', 'an outsider cannot approve');
  p.comments.push(owner(`Review verdict: REQUEST_CHANGES @ ${A}`));
  assert.equal(prTurn(p).turn, 'claude-fix');
  p.headRefOid = B;
  assert.equal(prTurn(p).turn, 'claude-check', 'a new head needs a new author check');
  p.comments.push(check(B, 'FAIL'));
  assert.equal(prTurn(p).turn, 'claude-fix');
  p.comments.push(check(B));
  assert.equal(prTurn(p).turn, 'codex-review');
  p.comments.push(approve(B));
  assert.equal(prTurn(p).turn, 'merge');
  assert.equal(prTurn({ ...p, baseRefName: 'feat/parent' }).turn, 'hold');
  assert.equal(prTurn({ ...p, baseRefName: 'main' }).turn, 'hold');
  assert.equal(prTurn({ ...p, labels: [{ name: 'needs-owner' }] }).turn, 'hold');
  assert.equal(prTurn(p, { dropped: [7] }).turn, 'hold');
  assert.equal(prTurn({ ...p, mergeable: 'CONFLICTING' }).turn, 'claude-fix', 'an approved PR in conflict goes to Claude, not to merge');
  assert.equal(prTurn({ ...p, comments: [], mergeable: 'CONFLICTING' }).turn, 'claude-fix', 'no check on a head that cannot merge');
  assert.equal(prTurn({ ...p, mergeable: 'UNKNOWN' }).turn, 'merge', 'GitHub still computing: collab-merge decides');
});

test('queue order is ops → content → privacy → feature, oldest first', () => {
  const order = turnsFor([
    pr({ number: 1, title: 'docs(registry): r33' }),
    pr({ number: 2, title: 'feat(prototype): game lab 14' }),
    pr({ number: 3, title: 'feat(privacy): data export' }),
    pr({ number: 4, title: 'feat(tarot): pass 2', createdAt: '2026-10-29T02:00:00Z' }),
    pr({ number: 5, title: 'feat(radar): readable Hợp gu', createdAt: '2026-10-29T01:00:00Z' }),
    pr({ number: 6, title: 'anything', labels: [{ name: 'area:content' }], createdAt: '2026-10-30T00:00:00Z' }),
  ]).map(t => t.number);
  assert.deepEqual(order, [1, 5, 4, 6, 3, 2]);
});

test('daily gate (owner 16.11): 06:50 plan runs as soon as it is posted, Giữ stops it at any time, nothing new from 23:35', () => {
  const date = '2026-10-30';
  const at = (hour, minute) => ({ date, hour, minute });
  const plan = { authorAssociation: 'OWNER', createdAt: '2026-10-30T01:50:00Z', body: `${trust.agentMarker} daily-plan date=${date} -->` };
  const reply = (body, createdAt = '2026-10-30T02:05:00Z', extra = {}) => ({ authorAssociation: 'OWNER', createdAt, body, ...extra });
  assert.equal(planState(at(6, 40), []).state, 'closed');
  assert.equal(planState(at(6, 55), []).state, 'not-made');
  assert.deepEqual([planState(at(6, 51), [plan]).state, planState(at(6, 51), [plan]).reason], ['open', 'auto-start'], 'no owner window: open as soon as posted');
  assert.equal(planState(at(7, 10), [plan, reply('Duyệt')]).state, 'open');
  assert.equal(planState(at(8, 30), [plan, reply('Giữ')]).state, 'held');
  assert.equal(planState(at(15, 0), [plan, reply('Giữ', '2026-10-30T07:55:00Z')]).state, 'held', 'Giữ stops the plan at any time of day');
  assert.equal(planState(at(16, 0), [plan, reply('Giữ', '2026-10-30T07:55:00Z'), reply('Duyệt', '2026-10-30T08:30:00Z')]).state, 'open', 'Duyệt after Giữ runs again');
  assert.equal(planState(at(7, 10), [plan, reply(`Giữ\n${trust.agentMarker} x -->`)]).state, 'open', 'agent-marked text is not the owner');
  assert.equal(planState(at(7, 10), [reply('Giữ', '2026-10-30T01:00:00Z'), plan]).state, 'open', 'replies before the plan do not count');
  assert.equal(planState(at(7, 10), [plan, reply('Giữ', undefined, { authorAssociation: 'NONE' })]).state, 'open');
  assert.deepEqual(planState(at(8, 5), [plan, reply('Bỏ #5')]).dropped, [5]);
  assert.equal(planState(at(23, 34), [plan, reply('Duyệt')]).state, 'open', 'the day now runs until 23:35');
  assert.equal(planState(at(23, 35), [plan, reply('Duyệt')]).state, 'closed');
  assert.equal(trust.autoStartAt, trust.planOpensAt, 'one start time: the plan time');
  assert.doesNotThrow(() => trust.assertAgentBody(renderPlan(at(8, 50), turnsFor([pr()]), { codexLeft: 12 })));
});

const finding = (severity, category) => ({ severity, category, file: 'apps/web/x.ts', line: 3, title: 't', detail: 'd' });
const output = (extra = {}) => ({ verdict: 'APPROVE', sha: A, reviewed_range: 'x..y', complete: true, summary: 'ok', findings: [], owner_actions: [], ...extra });

test('P2 policy blocks privacy/security/copy only, and the script never lowers a verdict', () => {
  assert.deepEqual(review.applyPolicy(output({ findings: [finding('P2', 'docs')] })).verdict, 'APPROVE');
  assert.equal(review.applyPolicy(output({ findings: [finding('P2', 'docs')] })).fixForward.length, 1);
  for (const category of ['privacy', 'security', 'user_copy']) assert.equal(review.applyPolicy(output({ findings: [finding('P2', category)] })).verdict, 'REQUEST_CHANGES');
  assert.equal(review.applyPolicy(output({ findings: [finding('P1', 'test')] })).verdict, 'REQUEST_CHANGES');
  assert.equal(review.applyPolicy(output({ verdict: 'REQUEST_CHANGES', findings: [finding('P3', 'other')] })).verdict, 'REQUEST_CHANGES');
  assert.equal(review.applyPolicy(output({ complete: false })).verdict, 'REQUEST_CHANGES');
  assert.throws(() => review.validateOutput(output({ sha: B }), A), /not head/);
  assert.throws(() => review.validateOutput(output({ findings: [{ severity: 'P9' }] }), A), /finding/);
  assert.equal(review.fillPrompt('{{HEAD}} {{BODY}}', { HEAD: A, BODY: '{{HEAD}}' }), `${A} {{HEAD}}`);
});

function fakeRun({ head = A, codex = () => '' } = {}) {
  const calls = [];
  return {
    calls,
    run: (cmd, args, opts) => {
      calls.push([cmd, args, opts]);
      if (cmd === '/usr/bin/git' && args[0] === 'rev-parse') return `${head}\n`;
      if (cmd === '/usr/bin/git' && args[0] === 'merge-base' && args[1] !== '--is-ancestor') return `${C}\n`;
      if (cmd === review.codexBin) return codex(args, opts);
      return '';
    },
  };
}

test('review posts verdict, files fix-forward first, and records the output hash', () => {
  const state = { pr: pr({ comments: [check(A)] }) };
  const gh = fakeGh(state);
  const runner = fakeRun();
  const raw = JSON.stringify(output({ findings: [finding('P2', 'docs'), finding('P3', 'other')] }));
  const result = review.runReview(7, { gh, run: runner.run, readOut: () => raw, now: { date: '2026-10-30', hour: 11, minute: 0 } });
  assert.equal(result.status, 'posted');
  assert.equal(result.verdict, 'APPROVE');
  const codexCall = runner.calls.find(c => c[0] === review.codexBin);
  assert.ok(codexCall[1].includes('read-only') && codexCall[1].includes('gpt-6.1-sol') && codexCall[1].includes('model_reasoning_effort="high"'));
  assert.match(codexCall[2].input, new RegExp(`git diff ${C}\\.\\.${A}`));
  const order = gh.calls.filter(c => c[0] === 'comment' || (c[0] === 'raw' && c[1][1] === 'create' && c[1][0] === 'issue')).map(c => c[0]);
  assert.deepEqual(order, ['raw', 'comment']);
  const body = gh.calls.find(c => c[0] === 'comment')[3];
  assert.equal(trust.parseVerdict(body).sha, A);
  assert.match(body, /Fix-forward: #901/);
  assert.match(body, new RegExp(`p2=1 base=${BASE} receipt=[0-9a-f]{32} -->$`));
  assert.match(body, /Output SHA-256: `[0-9a-f]{64}`/);
  assert.equal(prTurn(state.pr).turn, 'merge');
  // Cost records (Codex #354 P2): the real run wrote one line; a refusal writes none.
  const runsLog = () => { try { return readFileSync(join(trust.stateDir, 'review-runs.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
  const logged = runsLog();
  assert.equal(logged.at(-1).pr, 7);
  assert.equal(logged.at(-1).status, 'posted');
  assert.equal(review.runReview(7, { gh, run: runner.run, readOut: () => raw }).status, 'refused', 'no second verdict for the same head');
  assert.equal(runsLog().length, logged.length, 'a refused review is not a Codex run');
});

test('fix-forward #238: a finding that lists 30 places keeps all of them in the verdict and the issue', () => {
  const places = Array.from({ length: 30 }, (_, i) => `apps/web/src/features/synthetic/place${String(i).padStart(2, '0')}.tsx:${100 + i}`);
  const detail = `Same pattern at: ${places.join(', ')}.`;
  assert.ok(detail.length > 1200);
  const state = { pr: pr({ comments: [check(A)] }) };
  const gh = fakeGh(state);
  const raw = JSON.stringify(output({ findings: [{ ...finding('P2', 'docs'), detail }] }));
  assert.equal(review.runReview(7, { gh, run: fakeRun().run, readOut: () => raw, now: { date: '2026-11-05', hour: 11, minute: 0 } }).status, 'posted');
  const body = gh.calls.find(c => c[0] === 'comment')[3];
  const issue = gh.calls.find(c => c[0] === 'raw' && c[1][0] === 'issue' && c[1][1] === 'create')[2];
  for (const text of [body, issue]) {
    for (const place of places) assert.ok(text.includes(place), `${place} kept`);
    assert.ok(!text.includes('[...truncated]'));
  }
});

test('the scheduled PR list asks GitHub for mergeability (K24 needs it)', () => {
  let asked;
  trust.makeGh((cmd, args) => { asked = args; return '[]'; }).openPrs();
  assert.ok(asked.at(-1).split(',').includes('mergeable'));
});

test('a re-review across an integration merge reads only the PR files (K25)', () => {
  const prior = logReview(requestChanges(B));
  const raw = JSON.stringify(output());
  for (const [merges, scoped] of [['d'.repeat(40), true], ['', false]]) {
    const runner = fakeRun();
    const base = runner.run;
    const run = (cmd, args, opts) => {
      if (cmd === '/usr/bin/git' && args[0] === 'rev-list' && args[1] === '--merges') return merges;
      if (cmd === '/usr/bin/git' && args[0] === 'diff' && args[1] === '-z') return 'Open QA.command\0a"b.txt\0';
      return base(cmd, args, opts);
    };
    review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [prior, check(A)] }) }), run, readOut: () => raw, now: { date: '2026-11-02', hour: 11, minute: 0 } });
    const input = runner.calls.find(c => c[0] === review.codexBin)[2].input;
    assert.match(input, new RegExp(`git diff ${B}\\.\\.${A}`));
    assert.equal(input.includes('la-lanh-review-delta.patch'), scoped);
    const scopedDiff = runner.calls.find(c => c[0] === '/usr/bin/git' && c[1][0] === 'diff' && c[1].includes('--'));
    assert.deepEqual(scopedDiff?.[1].slice(-2), scoped ? [':(literal)Open QA.command', ':(literal)a"b.txt'] : undefined, 'names reach git as literal paths');
  }
});

test('review refuses without an author check, stops on limits, and escalates to the owner', () => {
  const now = { date: '2026-10-31', hour: 11, minute: 0 };
  assert.equal(review.runReview(7, { gh: fakeGh({ pr: pr() }), run: fakeRun().run, now }).status, 'refused');

  const limited = fakeRun({ codex: () => { const e = new Error('fail'); e.stderr = 'You have hit your usage limit'; throw e; } });
  const limitedGh = fakeGh({ pr: pr({ comments: [check(A)] }) });
  assert.equal(review.runReview(7, { gh: limitedGh, run: limited.run, now }).status, 'limit');
  assert.equal(limitedGh.calls.filter(c => c[0] === 'comment').length, 0);
  assert.equal(trust.readJson(trust.dayStatePath(now.date), {}).codexRuns ?? 0, 0, 'limits do not use a daily run');
  // #949 r1 (C4): the limit is kept, so the next review does not call Codex again before the reset.
  const again = fakeRun();
  assert.equal(review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: again.run, now }).status, 'limited');
  assert.equal(again.calls.filter(c => c[0] === review.codexBin).length, 0, 'no Codex call while limited');
  rmSync(join(trust.stateDir, 'state', 'agents.json'), { force: true });

  const blocking = JSON.stringify(output({ verdict: 'REQUEST_CHANGES', findings: [finding('P1', 'correctness')] }));
  const state = { pr: pr({ headRefOid: B, comments: [check(A), logReview(requestChanges(A)), check(B)] }) };
  const gh = fakeGh(state);
  const runner = fakeRun({ head: B });
  const result = review.runReview(7, { gh, run: runner.run, readOut: () => blocking.replace(A, B), now });
  assert.equal(result.verdict, 'REQUEST_CHANGES');
  // Owner 16.11.2026: a second REQUEST_CHANGES stays with Claude; no review adds needs-owner by itself.
  assert.equal(result.needsOwner, false);
  assert.ok(!gh.calls.some(c => c[0] === 'raw' && c[1].includes('needs-owner')), 'no needs-owner label on round 2');
  assert.equal(prTurn({ ...state.pr, comments: [...state.pr.comments, requestChanges(B)] }).turn, 'claude-fix', 'round 2 goes back to Claude');
  assert.match(runner.calls.find(c => c[0] === review.codexBin)[2].input, new RegExp(`git diff ${A}\\.\\.${B}`), 're-review reads the delta');
});

test('5-fix A: an incomplete review is REQUEST_CHANGES for Claude to split, never needs-owner', () => {
  const now = { date: '2027-01-14', hour: 12, minute: 0 };
  const gh = fakeGh({ pr: pr({ comments: [check(A)] }) });
  const partial = JSON.stringify(output({ verdict: 'APPROVE', complete: false }));
  const result = review.runReview(7, { gh, run: fakeRun().run, readOut: () => partial, now });
  assert.equal(result.verdict, 'REQUEST_CHANGES', 'a review that did not read everything never approves');
  assert.equal(result.needsOwner, false);
  assert.ok(!gh.calls.some(c => c[0] === 'raw' && c[1].includes('needs-owner')));
  const posted = gh.calls.find(c => c[0] === 'comment')[3];
  assert.match(posted, /Claude tách PR cho đủ review/);
  assert.doesNotMatch(posted, /chuyển owner/);
});

test('5-fix A, P1 on #590: after an incomplete review the next review reads the whole change, not a delta', () => {
  const now = { date: '2027-01-15', hour: 12, minute: 0 };
  const markIncomplete = c => ({ ...c, body: c.body.replace('Reviewer: Codex', `Round: auto-1 · range \`x\` · **${review.incompleteMark}, Claude tách PR cho đủ review**\nReviewer: Codex`) });
  const approveB = JSON.stringify(output({ sha: B }));
  const rerun = prior => {
    const state = { pr: pr({ headRefOid: B, comments: [check(A), prior, check(B)] }) };
    const runner = fakeRun({ head: B });
    review.runReview(7, { gh: fakeGh(state), run: runner.run, readOut: () => approveB, now });
    return runner.calls.find(c => c[0] === review.codexBin)[2].input;
  };
  // Logged incomplete: a full review, whatever the posted text says.
  const quiet = logReview(requestChanges(A), false);
  assert.equal(review.reviewWasComplete(quiet), false);
  const full = rerun(quiet);
  assert.doesNotMatch(full, new RegExp(`git diff ${A}\\.\\.${B}`), 'no delta from an incomplete review');
  assert.match(full, /read the full change now/);
  // Codex r2 on #590: no trusted record (an older review whose text was edited to drop the mark) is
  // treated as incomplete, so an edited legacy verdict never unlocks a delta.
  const legacyEdited = requestChanges(A);
  assert.doesNotMatch(legacyEdited.body, new RegExp(review.incompleteMark));
  assert.equal(review.reviewWasComplete(legacyEdited), false);
  assert.match(rerun(legacyEdited), /read the full change now/);
  assert.match(rerun(markIncomplete(requestChanges(A))), /read the full change now/);
  // Logged complete: the re-review still narrows to the delta.
  assert.match(rerun(logReview(requestChanges(A))), new RegExp(`git diff ${A}\\.\\.${B}`));
});

test('5-fix A2: only the owner\'s four kinds wait on her; a merge hold adds needs-owner, pending sensitive copy waits for release', () => {
  const act = (kind, blocks = 'merge') => ({ kind, evidence: 'apps/api/x.py:3 synthetic', blocks });
  // Validation: the live path needs the field; the audit of older outputs does not.
  assert.throws(() => review.validateOutput({ ...output(), owner_actions: undefined }, A, { requireOwnerActions: true }), /owner_actions missing/);
  assert.doesNotThrow(() => review.validateOutput({ ...output(), owner_actions: undefined }, A));
  assert.throws(() => review.validateOutput(output({ owner_actions: [act('roadmap')] }), A), /owner action shape/);
  assert.throws(() => review.validateOutput(output({ owner_actions: [{ ...act('release'), evidence: ' ' }] }), A), /owner action shape/);
  // Only sensitive copy may wait for release; every other kind holds the merge whatever Codex wrote.
  const h = review.ownerHolds(output({ owner_actions: [act('sensitive_copy', 'release'), act('cost_access', 'release'), act('data_collection')] }));
  assert.deepEqual(h.actions.map(a => [a.kind, a.hold]), [['sensitive_copy', 'release'], ['cost_access', 'merge'], ['data_collection', 'merge']]);

  const run = owner_actions => {
    const gh = fakeGh({ pr: pr({ comments: [check(A)] }) });
    const result = review.runReview(7, { gh, run: fakeRun().run, readOut: () => JSON.stringify(output({ owner_actions })), now: { date: '2027-01-16', hour: 12, minute: 0 } });
    const labels = gh.calls.filter(c => c[0] === 'raw' && c[1].includes('--add-label')).map(c => c[1].at(-1));
    return { result, labels, body: gh.calls.find(c => c[0] === 'comment')[3] };
  };
  const none = run([]);
  assert.deepEqual([none.result.verdict, none.result.needsOwner, none.labels], ['APPROVE', false, []], 'ordinary work goes to Codex only');
  const cost = run([act('cost_access')]);
  assert.deepEqual([cost.result.verdict, cost.result.needsOwner, cost.labels], ['APPROVE', true, ['needs-owner']], 'a correct PR can still need the owner');
  assert.match(cost.body, /Cần owner/);
  assert.ok(!mergeGate({ ...pr({ comments: [check(A), approve(A)] }), labels: [{ name: 'needs-owner' }] }).ok, 'the merge gate refuses a merge hold');
  const copy = run([act('sensitive_copy', 'release')]);
  assert.deepEqual([copy.result.needsOwner, copy.result.ownerRelease, copy.labels], [false, true, [review.releaseLabel]], 'pending sensitive copy merges and waits for release');
  assert.match(copy.body, /phát hành/);
});

// 30.11.2026 (R2 review deadlock; adapted from Codex's unapplied stage-1 proposal): Codex could name
// sensitive copy with blocks=merge, the script then added needs-owner, and a labelled PR could never be
// reviewed again, so the wrong hold stayed for good. Stage 1 only: the label is never removed here.
test('R2 deadlock: sensitive copy never holds the merge; a read-only review may cross needs-owner, nothing else may', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const act = (kind, blocks) => ({ kind, evidence: 'apps/api/x.py:3 synthetic', blocks });
  // Policy: sensitive copy waits for release whatever Codex wrote; the other three kinds hold the merge whatever Codex wrote.
  const h = review.ownerHolds(output({ owner_actions: [act('sensitive_copy', 'merge'), act('sensitive_copy', 'release'), act('cost_access', 'release'), act('release', 'release'), act('data_collection', 'release')] }));
  assert.deepEqual(h.actions.map(a => [a.kind, a.hold]), [['sensitive_copy', 'release'], ['sensitive_copy', 'release'], ['cost_access', 'merge'], ['release', 'merge'], ['data_collection', 'merge']]);
  assert.deepEqual([h.merge.length, h.release.length], [3, 2]);

  // Route: the tick and every default caller still hold a labelled PR; only the review purpose crosses the label.
  const held = [{ name: 'needs-owner' }];
  const approved = [check(A), approve(A)];
  const asReview = (extra = {}, opts = {}) => prTurn(pr({ labels: held, comments: approved, ...extra }), { purpose: 'review', ...opts }).turn;
  assert.equal(prTurn(pr({ labels: held, comments: approved })).turn, 'hold', 'default purpose: the label holds');
  assert.equal(prTurn(pr({ labels: held, comments: approved }), { purpose: 'work' }).turn, 'hold');
  assert.equal(asReview(), 'codex-review', 'a read-only review may look at a held PR again');
  assert.equal(asReview({ comments: [check(A)] }), 'codex-review');
  assert.equal(prTurn(pr({ comments: approved }), { purpose: 'review' }).turn, 'merge', 'without the label the review purpose changes nothing');
  // Every other gate wins over the review purpose, exactly as without the label.
  assert.equal(asReview({ isDraft: true }), 'hold');
  assert.equal(asReview({ baseRefName: 'main' }), 'hold');
  assert.equal(asReview({ baseRefName: 'feat/parent' }), 'hold');
  assert.equal(asReview({ isCrossRepository: true }), 'hold');
  assert.equal(asReview({ author: { login: 'someone-else' } }), 'hold');
  assert.equal(asReview({}, { dropped: [7] }), 'hold');
  assert.equal(asReview({}, { disputes: { 7: { hold: 'bất đồng đang chờ chốt' } } }), 'hold');
  assert.equal(asReview({ mergeable: 'CONFLICTING' }), 'claude-fix');
  assert.equal(asReview({ comments: [] }), 'claude-check', 'no author check at head: check first, never a review without it');
  assert.equal(asReview({ comments: [check(A, 'FAIL')] }), 'claude-fix');
  // The merge gate is untouched: a labelled PR does not merge, with or without an APPROVE at head.
  assert.ok(mergeGate(pr({ labels: held, comments: approved })).reasons.includes('needs-owner'));

  // The real caller: the review command reaches a verdict on a labelled PR and leaves the label alone.
  const run = (owner_actions, extra = {}) => {
    const state = { pr: pr({ labels: held, comments: [check(A)] }) };
    const gh = fakeGh(state);
    const result = review.runReview(7, { gh, run: fakeRun().run, readOut: () => JSON.stringify(output({ owner_actions, ...extra })), now: { date: '2027-01-18', hour: 12, minute: 0 } });
    const edits = gh.calls.filter(c => c[0] === 'raw' && c[1][0] === 'pr' && c[1][1] === 'edit').map(c => c[1]);
    return { state, result, added: edits.filter(a => a.includes('--add-label')).map(a => a.at(-1)), removed: edits.filter(a => a.includes('--remove-label')), posted: gh.calls.filter(c => c[0] === 'comment').length };
  };
  const copy = run([act('sensitive_copy', 'merge')]);
  assert.deepEqual([copy.result.status, copy.result.verdict, copy.result.needsOwner, copy.result.ownerRelease], ['posted', 'APPROVE', false, true], 'sensitive copy waits for release, not for merge');
  assert.deepEqual([copy.added, copy.removed, copy.posted], [[review.releaseLabel], [], 1], 'the review adds the release hold and never removes needs-owner');
  assert.equal(prTurn(copy.state.pr).turn, 'hold', 'after the review the label still holds the PR');
  assert.ok(mergeGate(copy.state.pr).reasons.includes('needs-owner'), 'and the merge gate still refuses it');
  assert.equal(answers.liftCheck(copy.state.pr, { events: [{ event: 'labeled', at: '2027-01-18T05:00:00Z' }] }).lift, false, 'stage 2 is not wired: nothing lifts the label by itself');
  // A real owner hold found by that review still holds the merge.
  const cost = run([act('cost_access', 'release')]);
  assert.deepEqual([cost.result.needsOwner, cost.added], [true, ['needs-owner']]);
  // Unsafe privacy behaviour is a blocking finding, never softened by the release hold.
  const unsafe = run([act('sensitive_copy', 'release')], { findings: [finding('P1', 'privacy')] });
  assert.deepEqual([unsafe.result.verdict, unsafe.result.blocking], ['REQUEST_CHANGES', 1]);
});

test('#611: a recorded owner answer covers its kinds on later reviews; a new kind still holds', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const act = (kind, blocks = 'merge') => ({ kind, evidence: 'docs/plans/x.md:3 synthetic', blocks });
  const reviewWith = (state, owner_actions, run = fakeRun({ head: state.pr.headRefOid }).run) => {
    const gh = fakeGh(state);
    const result = review.runReview(state.pr.number, { gh, run, readOut: () => JSON.stringify(output({ sha: state.pr.headRefOid, owner_actions })), now: { date: '2027-03-01', hour: 12, minute: 0 } });
    return { result, gh, labels: gh.calls.filter(c => c[0] === 'raw' && c[1].includes('--add-label')).map(c => c[1].at(-1)), body: gh.calls.find(c => c[0] === 'comment')?.[3] };
  };
  // Red before #611: no answer recorded, the cost hold adds needs-owner.
  const state = { pr: pr({ number: 611, comments: [check(A)] }) };
  const first = reviewWith(state, [act('cost_access')]);
  assert.deepEqual([first.result.needsOwner, first.labels], [true, ['needs-owner']]);
  state.pr.labels = [{ name: 'needs-owner' }];

  // Recording refuses without the owner's words, a known kind or a short answer code.
  assert.equal(answers.recordAnswer(611, { kinds: 'cost_access', answer: 'Q1', quote: '', gh: fakeGh(state) }).status, 'refused');
  // Codex on #1015: blank words longer than the cap, or a newline after it, are refused too.
  assert.equal(answers.recordAnswer(611, { kinds: 'cost_access', answer: 'Q1', quote: ' '.repeat(1001), gh: fakeGh(state) }).status, 'refused');
  assert.equal(answers.recordAnswer(611, { kinds: 'cost_access', answer: 'Q1', quote: `${'a'.repeat(1001)}\nb`, gh: fakeGh(state) }).status, 'refused');
  assert.equal(answers.recordAnswer(611, { kinds: 'roadmap', answer: 'Q1', quote: 'Q1', gh: fakeGh(state) }).status, 'refused');
  assert.equal(answers.recordAnswer(611, { kinds: 'cost_access', answer: 'Q1"x', quote: 'Q1', gh: fakeGh(state) }).status, 'refused');

  // The answer lifts the review's own hold only: one "labeled" event since the verdict.
  const labelledAt = new Date(Date.parse(state.pr.comments.at(-1).createdAt)).toISOString();
  const ghRec = fakeGh(state);
  const raw = ghRec.raw;
  ghRec.raw = (args, input) => (args[0] === 'api' && String(args[1]).endsWith('/events') ? `${JSON.stringify({ event: 'labeled', at: labelledAt })}\n` : raw(args, input));
  const rec = answers.recordAnswer(611, { kinds: 'cost_access', answer: 'Q1', quote: 'Q1', gh: ghRec });
  assert.deepEqual(rec, { status: 'recorded', lifted: true });
  assert.ok(ghRec.calls.some(c => c[0] === 'raw' && c[1].includes('--remove-label') && c[1].includes('needs-owner')));
  assert.equal(answers.sealedAnswers(state.pr).length, 1);
  state.pr.labels = [];

  // Green: an integration sync gives a new head whose own files are unchanged; the next review adds no label.
  state.pr.headRefOid = B;
  state.pr.comments.push(resign(611, check(B)));
  const synced = reviewWith(state, [act('cost_access')]);
  assert.deepEqual([synced.result.verdict, synced.result.needsOwner, synced.labels, synced.result.answered], ['APPROVE', false, [], ['cost_access']]);
  assert.match(synced.body, /đã có câu trả lời của owner: Q1 @ `aaaaaaaaaaaa`/);

  // A kind she has not answered still holds.
  state.pr.headRefOid = C;
  state.pr.comments.push(resign(611, check(C)));
  const more = reviewWith(state, [act('cost_access'), act('data_collection')]);
  assert.deepEqual([more.result.needsOwner, more.labels, more.result.answered], [true, ['needs-owner'], ['cost_access']]);
});

test('#611, Codex r2 on #637: an answer withdrawn while Codex reads no longer counts', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const state = { pr: pr({ number: 615, comments: [check(A)] }) };
  assert.equal(answers.recordAnswer(615, { kinds: 'cost_access', answer: 'Q1', quote: 'Q1', gh: fakeGh(state) }).status, 'recorded');
  const gh = fakeGh(state);
  let reads = 0;
  // First read: the answer is there. Every read after Codex ran: it was deleted meanwhile.
  gh.pr = () => { reads += 1; const p = structuredClone(state.pr); if (reads > 1) p.comments = p.comments.filter(c => !/owner-answer/.test(c.body ?? '')); return p; };
  const result = review.runReview(615, { gh, run: fakeRun().run, readOut: () => JSON.stringify(output({ owner_actions: [{ kind: 'cost_access', evidence: 'x:1 synthetic', blocks: 'merge' }] })), now: { date: '2027-03-04', hour: 12, minute: 0 } });
  assert.deepEqual([result.status, result.needsOwner, result.answered], ['posted', true, []], 'the hold stays when the answer is gone');
  assert.ok(gh.calls.some(c => c[0] === 'raw' && c[1].includes('--add-label') && c[1].includes('needs-owner')));
});

test('#611: an answer voids when the PR\'s own files change; copies, edits and hand-typed markers never count', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const D = 'd'.repeat(40);
  const state = { pr: pr({ number: 612, headRefOid: A, comments: [check(A)] }) };
  assert.equal(answers.recordAnswer(612, { kinds: 'sensitive_copy', answer: 'M1 N1', quote: 'M1 N1', gh: fakeGh(state) }).status, 'recorded');
  const posted = state.pr.comments.at(-1);
  // Content changed after the answer: git diff --quiet answer..head exits 1.
  const changed = fakeRun({ head: D });
  const run = (cmd, args, opts) => {
    if (cmd === '/usr/bin/git' && args[0] === 'diff' && args[1] === '-z') return 'docs/plans/x.md\0';
    if (cmd === '/usr/bin/git' && args[0] === 'diff' && args[1] === '--quiet') throw Object.assign(new Error('exit 1'), { status: 1 });
    return changed.run(cmd, args, opts);
  };
  state.pr.headRefOid = D;
  state.pr.comments.push(resign(612, check(D)));
  const gh = fakeGh(state);
  const result = review.runReview(612, { gh, run, readOut: () => JSON.stringify(output({ sha: D, owner_actions: [{ kind: 'sensitive_copy', evidence: 'docs/plans/x.md:3 synthetic', blocks: 'merge' }] })), now: { date: '2027-03-02', hour: 12, minute: 0 } });
  // R2 (30.11): sensitive copy asks her again before release, not before merge, whatever Codex wrote in `blocks`.
  assert.deepEqual([result.needsOwner, result.ownerRelease, result.answered], [false, true, []], 'an edit after the answer asks the owner again');

  // A copy of the answer comment, an edited kind list and a hand-typed marker never count.
  const fake = { pr: { number: 612, comments: [] } };
  fake.pr.comments.push(owner(posted.body));
  fake.pr.comments.push(owner(posted.body.replace('kinds=sensitive_copy', 'kinds=cost_access,sensitive_copy')));
  fake.pr.comments.push({ ...posted, body: posted.body.replace('"M1 N1"', '"M1 N1 và cả bản mới"') });
  fake.pr.comments.push({ ...posted, body: posted.body.replace('answer="M1 N1"', 'answer="M2 N1"') });
  fake.pr.comments.push(owner(`x\n${answers.answerSeal({ pr: 612, sha: A, kinds: ['cost_access'], answer: 'Q1', receipt: '0'.repeat(32) })}`));
  assert.equal(answers.sealedAnswers(fake.pr).length, 0, 'a copy, edited kinds, edited words or an edited code never count');
  assert.equal(answers.sealedAnswers({ ...fake.pr, comments: [posted] }).length, 1, 'the original still counts');
  assert.equal(answers.sealedAnswers({ ...fake.pr, number: 613, comments: [posted] }).length, 0, 'an answer names its own PR');
  assert.equal(answers.parseAnswer(posted.body.replace('kinds=sensitive_copy', 'kinds=sensitive_copy,cost_access')), null, 'kinds must be sorted');
});

test('#611: the label stays when the hold is not only the answered review hold', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const state = { pr: pr({ number: 614, comments: [check(A)] }) };
  const gh = fakeGh(state);
  review.runReview(614, { gh, run: fakeRun().run, readOut: () => JSON.stringify(output({ owner_actions: [{ kind: 'cost_access', evidence: 'x:1 synthetic', blocks: 'merge' }, { kind: 'data_collection', evidence: 'y:1 synthetic', blocks: 'merge' }] })), now: { date: '2027-03-03', hour: 12, minute: 0 } });
  state.pr.labels = [{ name: 'needs-owner' }];
  const at = state.pr.comments.at(-1).createdAt;
  const ev = list => list.map(e => JSON.stringify(e)).join('\n');
  const withEvents = text => { const g = fakeGh(state); const raw = g.raw; g.raw = (args, input) => (args[0] === 'api' ? text : raw(args, input)); return g; };
  const partial = answers.recordAnswer(614, { kinds: 'cost_access', answer: 'Q1', quote: 'Q1', gh: withEvents(ev([{ event: 'labeled', at }])) });
  assert.deepEqual([partial.lifted, /data_collection/.test(partial.reason)], [false, true], 'an unanswered kind keeps the label');
  const touched = answers.recordAnswer(614, { kinds: 'data_collection', answer: 'Q2', quote: 'Q2', gh: withEvents(ev([{ event: 'labeled', at }, { event: 'unlabeled', at }, { event: 'labeled', at }])) });
  assert.equal(touched.lifted, false, 'a label changed by someone else since the review stays');
  assert.equal(answers.liftCheck({ ...state.pr, labels: [] }, { events: [] }).lift, false);
  const once = [{ event: 'labeled', at }];
  // Codex r1 on #637: two answers recorded separately combine, from the answers that verify now.
  assert.equal(answers.recordAnswer(614, { kinds: 'data_collection', answer: 'Q2', quote: 'Q2', gh: withEvents(ev(once)) }).lifted, true, 'separate answers combine');
  assert.equal(answers.liftCheck(state.pr, { events: once }).lift, true, 'both kinds answered, label untouched: lift');
  assert.equal(answers.liftCheck({ ...state.pr, headRefOid: B }, { events: once }).lift, false, 'a review at an older head never lifts');
  const wrote = { ...state.pr, comments: [...state.pr.comments, owner('Khoan merge PR này.')] };
  assert.equal(answers.liftCheck(wrote, { events: once }).lift, false, 'the owner wrote on the PR after the review');
  // An answer edited (or deleted) after it was recorded covers nothing, so the other answer alone never lifts.
  const costAt = state.pr.comments.findIndex(c => /answer="Q1"/.test(c.body ?? ''));
  const edited = { ...state.pr, comments: state.pr.comments.map((c, i) => (i === costAt ? { ...c, body: c.body.replace('"Q1"\n', '"Q1 nữa"\n') } : c)) };
  assert.equal(answers.liftCheck(edited, { events: once }).lift, false, 'an edited cost answer no longer covers cost_access');
  const deleted = { ...state.pr, comments: state.pr.comments.filter((_, i) => i !== costAt) };
  assert.match(answers.liftCheck(deleted, { events: once }).reason, /cost_access/, 'a deleted cost answer no longer covers cost_access');
});

test('deadlock (Codex point 6 on #637): an answer recorded at the current head lifts a label from an older head or from before owner_actions', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  const withEvents = (state, list) => {
    const g = fakeGh(state);
    const raw = g.raw;
    g.raw = (args, input) => (args[0] === 'api' ? list.map(e => JSON.stringify(e)).join('\n') : raw(args, input));
    return g;
  };
  // Old rules: labelled on 13.11, before #591; no review since (the label blocks it).
  const legacy = { pr: pr({ number: 616, comments: [check(A)], labels: [{ name: 'needs-owner' }] }) };
  const old = [{ event: 'labeled', at: '2026-11-09T05:13:16Z' }, { event: 'unlabeled', at: '2026-11-13T05:40:44Z' }, { event: 'labeled', at: '2026-11-13T07:19:27Z' }];
  const lifted = answers.recordAnswer(616, { kinds: 'cost_access', answer: 'V1 13.11', quote: 'chạy đi', gh: withEvents(legacy, old) });
  assert.deepEqual(lifted, { status: 'recorded', lifted: true });
  // A label added after owner_actions existed, with no review log behind it, stays for the owner.
  const late = { pr: pr({ number: 617, comments: [check(A)], labels: [{ name: 'needs-owner' }] }) };
  const kept = answers.recordAnswer(617, { kinds: 'cost_access', answer: 'Q1', quote: 'Q1', gh: withEvents(late, [{ event: 'labeled', at: '2026-11-17T07:10:04Z' }]) });
  assert.equal(kept.lifted, false);
  // Anything the owner wrote herself after the answer may be another hold.
  const wrote = { ...legacy.pr, comments: [...legacy.pr.comments, owner('Khoan, để chị xem lại.')] };
  assert.equal(answers.liftCheck(wrote, { events: old }).lift, false);

  // Older head: the review at A held cost_access and data_collection; the branch then synced to B.
  const moved = { pr: pr({ number: 618, comments: [check(A)] }) };
  const g = fakeGh(moved);
  review.runReview(618, { gh: g, run: fakeRun().run, readOut: () => JSON.stringify(output({ owner_actions: [
    { kind: 'cost_access', evidence: 'x:1 synthetic', blocks: 'merge' }, { kind: 'data_collection', evidence: 'y:1 synthetic', blocks: 'merge' }] })), now: { date: '2027-03-05', hour: 12, minute: 0 } });
  moved.pr.labels = [{ name: 'needs-owner' }];
  moved.pr.headRefOid = B;
  const at = moved.pr.comments.at(-1).createdAt;
  const partial = answers.recordAnswer(618, { kinds: 'cost_access', answer: 'Q1', quote: 'Q1', gh: withEvents(moved, [{ event: 'labeled', at }]) });
  assert.deepEqual([partial.lifted, /data_collection/.test(partial.reason)], [false, true], 'a held kind without an answer keeps the label');
  const all = answers.recordAnswer(618, { kinds: 'data_collection', answer: 'Q2', quote: 'Q2', gh: withEvents(moved, [{ event: 'labeled', at }]) });
  assert.deepEqual(all, { status: 'recorded', lifted: true }, 'every held kind answered at the current head');
  // An answer recorded at an older head never lifts: it does not cover the content as it is now.
  const stale = { ...moved.pr, headRefOid: C };
  assert.equal(answers.liftCheck(stale, { events: [{ event: 'labeled', at }] }).lift, false);
});

test('#678: a pre-#591 review at the current head (no owner kinds logged) goes through the old-rules checks', async () => {
  const answers = await import('./collab-owner-answer.mjs');
  // A sealed verdict at head A from before owner_actions: its log has no ownerActions field.
  const verdict = approve(A);
  const state = { pr: pr({ number: 678, comments: [check(A), verdict], labels: [{ name: 'needs-owner' }] }) };
  const sealed = state.pr.comments.at(-1);
  const receipt = /receipt=([0-9a-f]{32})/.exec(sealed.body)[1];
  trust.writeJson(join(trust.stateDir, 'logs', `review-legacy-678-${receipt}.json`), { receipt, complete: true });
  const g = fakeGh(state);
  const raw = g.raw;
  const before = [{ event: 'labeled', at: '2026-11-14T03:04:41Z' }];
  g.raw = (args, input) => (args[0] === 'api' ? before.map(e => JSON.stringify(e)).join('\n') : raw(args, input));
  assert.deepEqual(answers.recordAnswer(678, { kinds: 'cost_access', answer: 'V1', quote: 'Làm luôn', gh: g }), { status: 'recorded', lifted: true });
  const after = [{ event: 'labeled', at: '2026-11-17T07:10:04Z' }];
  assert.equal(answers.liftCheck(state.pr, { events: after }).lift, false, 'a label added after #591 without logged owner kinds stays');
});

test('5-fix A2, P1 on #591: a failed owner label posts no verdict, so an APPROVE never lacks its hold', () => {
  for (const [kind, blocks, label] of [['cost_access', 'merge', 'needs-owner'], ['sensitive_copy', 'release', review.releaseLabel]]) {
    const state = { pr: pr({ comments: [check(A)] }) };
    const gh = fakeGh(state);
    const raw = gh.raw;
    gh.raw = (args, input) => { if (args.includes('--add-label') && args.includes(label)) throw new Error('HTTP 502'); return raw(args, input); };
    const out = JSON.stringify(output({ owner_actions: [{ kind, evidence: 'apps/api/x.py:3 synthetic', blocks }] }));
    assert.throws(() => review.runReview(7, { gh, run: fakeRun().run, readOut: () => out, now: { date: '2027-01-17', hour: 12, minute: 0 } }), /HTTP 502/);
    assert.equal(gh.calls.filter(c => c[0] === 'comment').length, 0, `${kind}: no verdict posted`);
    assert.notEqual(prTurn(state.pr).turn, 'merge', `${kind}: the PR is not routed to merge`);
  }
});

test('owner 15–16.11: the Codex cap is a fixed 80 a day; an old 60 + 20 grant is 80, not 100', () => {
  assert.equal(trust.codexDailyCap, 80);
  assert.equal(trust.dayCap({}), 80);
  assert.equal(trust.dayCap({ codexRuns: 3 }), 80);
  assert.equal(trust.dayCap({ ownerExtraCodex: { granted: 20 } }), 80, 'the 15–16.11 grants lifted the old 60 to 80');
  assert.equal(trust.dayCap({ ownerExtraCodex: { granted: 30 } }), 90, 'a larger old grant still counts above 80');
  assert.equal(trust.dayCap({ ownerExtraCodex: { granted: 20, base: 80 } }), 100, 'a grant recorded with its base adds on top');
  assert.equal(trust.dayCap({ ownerExtraCodex: { granted: -5, base: 80 } }), 80, 'never below the fixed cap');
});

test('daily cap refuses automatic reviews', () => {
  const now = { date: '2026-11-01', hour: 12, minute: 0 };
  trust.writeJson(trust.dayStatePath(now.date), { codexRuns: trust.codexDailyCap });
  const result = review.runReview(7, { auto: true, gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run, now });
  assert.equal(result.status, 'refused');
});

test('#571: a manual review stops at the same cap; only --over-cap with recorded owner words runs', () => {
  const now = { date: '2027-01-11', hour: 12, minute: 0 };
  const cap = trust.dayCap({}) - 1;
  trust.writeJson(trust.dayStatePath(now.date), { codexRuns: cap });
  const approveOut = JSON.stringify(output());
  const go = extra => review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run, readOut: () => approveOut, now, ...extra });
  const manual = go({});
  assert.equal(manual.status, 'refused', 'a manual run at the cap is refused');
  assert.match(manual.reason, /--over-cap/);
  assert.equal(go({ overCap: '   ' }).status, 'refused', 'empty words are not the owner\'s words');
  assert.equal(go({ auto: true, overCap: 'cho thêm' }).status, 'refused', 'the loop never runs over the cap');
  assert.equal(trust.readJson(trust.dayStatePath(now.date), {}).codexRuns, cap, 'no run was spent');
  const over = go({ overCap: 'thêm 1 lượt cho PR này' });
  assert.equal(over.status, 'posted');
  const day = trust.readJson(trust.dayStatePath(now.date), {});
  assert.equal(day.codexRuns, cap + 1);
  assert.deepEqual(day.overCapLog.map(l => [l.pr, l.quote, l.codexRuns]), [[7, 'thêm 1 lượt cho PR này', cap]]);
  // Under the cap a manual run needs nothing extra.
  trust.writeJson(trust.dayStatePath('2027-01-12'), { codexRuns: 0 });
  assert.equal(review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run, readOut: () => approveOut, now: { ...now, date: '2027-01-12' } }).status, 'posted');
});

// Codex review of 9ca93b29 (02.12.2026), R8-ACTUAL-DAY: a review whose prep crossed midnight used the
// day chosen before the fetch. The count now reads the clock inside the locked write.
test('R8-ACTUAL-DAY: a review that crosses midnight during prep is capped and refunded on the new day', () => {
  const approveOut = JSON.stringify(output());
  const before = { date: '2027-02-01', hour: 23, minute: 58 };
  const after = { date: '2027-02-02', hour: 0, minute: 1 };
  trust.writeJson(trust.dayStatePath(before.date), { codexRuns: 3, failures: 0 });
  trust.writeJson(trust.dayStatePath(after.date), { codexRuns: trust.dayCap({}), failures: 0 });
  const runner = fakeRun();
  const capped = review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: runner.run, readOut: () => approveOut, now: before, clock: () => after });
  assert.equal(capped.status, 'refused');
  assert.equal(runner.calls.filter(c => c[0] === review.codexBin).length, 0, 'no model call past the new day\'s cap');
  assert.equal(trust.readJson(trust.dayStatePath(before.date), {}).codexRuns, 3, 'the old day is not charged');
  assert.equal(trust.readJson(trust.dayStatePath(after.date), {}).codexRuns, trust.dayCap({}));
  // A limit answer (Codex never started) gives the count back on the day it was taken.
  const next = { date: '2027-02-04', hour: 0, minute: 2 };
  trust.writeJson(trust.dayStatePath(next.date), { codexRuns: 5, failures: 1 });
  const limited = fakeRun({ codex: () => { const e = new Error('fail'); e.stderr = 'You have hit your usage limit'; throw e; } });
  assert.equal(review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: limited.run, now: { date: '2027-02-03', hour: 23, minute: 59 }, clock: () => next }).status, 'limit');
  const day = trust.readJson(trust.dayStatePath(next.date), {});
  assert.deepEqual([day.codexRuns, day.failures], [5, 1]);
  const ops = Object.keys(day._ops ?? {});
  assert.ok(ops.some(k => k.startsWith('codex-run:') && !k.endsWith(':refund')) && ops.some(k => k.endsWith(':refund')), 'count and refund both on the reserved day');
  assert.equal(existsSync(trust.dayStatePath('2027-02-03')), false, 'the day prep started on was never written');
});

test('#586: --over-cap needs real words: a following option, blanks or control characters are no quote', () => {
  assert.equal(review.overCapWords('--pr'), '', '"--over-cap --pr 7" names no owner words');
  assert.equal(review.overCapWords(' '.repeat(301)), '', 'blanks are trimmed before shortening');
  assert.equal(review.overCapWords(' '.repeat(100001)), '', 'a very long blank is no quote either (#588)');
  assert.equal(review.overCapWords('\u0001\u0002 '), '', 'control characters only');
  assert.equal(review.overCapWords(null), '');
  assert.equal(review.overCapWords('  cho thêm 1 lượt  '), 'cho thêm 1 lượt');
  assert.match(review.overCapWords(`ok ${'x'.repeat(400)}`), /^ok x+ \[\.\.\.truncated\]$/);
  const now = { date: '2027-01-13', hour: 12, minute: 0 };
  trust.writeJson(trust.dayStatePath(now.date), { codexRuns: trust.dayCap({}) - 1 });
  const go = overCap => review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run, readOut: () => JSON.stringify(output()), now, overCap });
  assert.equal(go('--pr').status, 'refused');
  assert.equal(go(' '.repeat(301)).status, 'refused');
  assert.equal(trust.readJson(trust.dayStatePath(now.date), {}).overCapLog, undefined, 'nothing recorded for a refused override');
});

test('merge gate needs APPROVE and PASS on head, integration base and a fix-forward link', () => {
  const ok = pr({ comments: [check(A), approve(A)] });
  assert.deepEqual(mergeGate(ok).reasons, []);
  assert.ok(!mergeGate({ ...ok, baseRefName: 'main' }).ok);
  assert.ok(!mergeGate({ ...ok, mergeable: 'CONFLICTING' }).ok);
  assert.ok(!mergeGate({ ...ok, labels: ['needs-owner'] }).ok);
  assert.ok(!mergeGate(pr({ comments: [approve(A)] })).ok, 'needs author check');
  assert.ok(!mergeGate(pr({ comments: [check(A), approve(A), owner(`Review verdict: REQUEST_CHANGES @ ${A}`)] })).ok);
  assert.ok(!mergeGate(pr({ comments: [check(A), outsider(`Review verdict: APPROVE @ ${A}`)] })).ok);
  assert.ok(!mergeGate(pr({ comments: [check(A), approve(A, { p2: 2 })] })).ok);

  const state = { pr: ok, open: [ok, pr({ number: 8, baseRefName: 'feat/x' })] };
  const gh = fakeGh(state);
  assert.equal(runMerge(7, { gh, date: '2026-12-01' }).status, 'merged');
  // Codex #451 P1: the direct merge command also records the merge for owner notes and the digest.
  assert.deepEqual((trust.readJson(trust.dayStatePath('2026-12-01'), {}).mergedToday ?? []).map(m => m.number), [7]);
  const merge =gh.calls.find(c => c[0] === 'raw' && c[1][1] === 'merge')[1];
  assert.deepEqual(merge.slice(-3), ['--merge', '--match-head-commit', A]);
  assert.ok(!merge.includes('--admin') && !merge.includes('--auto') && !merge.includes('--squash'));
  assert.ok(gh.calls.some(c => c[0] === 'raw' && c[1][1] === 'edit' && c[1][2] === '8' && c[1].includes('collab/integration')));
});

// L11 (Codex 14.11): the items picked are recorded when the plan is made; a PR body edited later
// does not change them.
test('the plan records the picked items once; a later body edit changes nothing', () => {
  const comments = [];
  const ghFor = open => ({ ...fakeGh({ pr: open[0], open }),
    json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments },
    comment: (kind, number, body) => { trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: '2026-12-09T01:50:00Z', body }); } });
  const date = '2026-12-09';
  const open = [pr({ number: 81, body: `${goodBody}\nViệc: #12` }), pr({ number: 82, body: `${goodBody}\nViệc: #12` }), pr({ number: 83 })];
  assert.equal(tick({ gh: ghFor(open), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}) }).status, 'plan-made');
  const day = () => trust.readJson(trust.dayStatePath(date), {});
  assert.deepEqual(day().plannedItems, [{ item: 12, plan7w: false }, { pr: 83, plan7w: false }]);
  const edited = open.map(p => p.number === 83 ? { ...p, body: `${goodBody}\nViệc: #99` } : p);
  tick({ gh: ghFor(edited), now: { date, hour: 9, minute: 20 }, merge: () => ({}), review: () => ({}) });
  assert.deepEqual(day().plannedItems, [{ item: 12, plan7w: false }, { pr: 83, plan7w: false }]);
});

// Codex r1 on #482 (P2): health reached only the morning plan, so a hook removed later in the day
// was never shown. Every tick's board now lists what needs a look.
test('a pre-push hook removed after the plan shows on the next tick board', async () => {
  const { hookHealth, installHook } = await import('./collab-hooks.mjs');
  const clone = mkdtempSync(join(tmpdir(), 'tick-hook-'));
  execFileSync('/usr/bin/git', ['init', '-q', clone]);
  const hook = installHook(clone);
  // L30: a guard list exists here, so the only warning this test can see is the hook's.
  const guardList = join(clone, 'guard-list.txt');
  writeFileSync(guardList, 'ZZ-SYNTHETIC-VALUE\n');
  const comments = [];
  const gh = { ...fakeGh({ pr: null, open: [] }),
    json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments },
    comment: (kind, number, body) => { trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: '2026-12-08T01:50:00Z', body }); } };
  const boards = [];
  const deps = now => ({ gh, now: { date: '2026-12-08', ...now }, merge: () => ({}), review: () => ({}), health: () => hookHealth(clone, { guardList }), board: info => boards.push(renderBoard(info)) });
  assert.equal(tick(deps({ hour: 8, minute: 52 })).status, 'plan-made');
  assert.doesNotMatch(boards.at(-1), /Cần xem/, 'healthy: nothing to look at');
  unlinkSync(hook);
  tick(deps({ hour: 9, minute: 20 }));
  assert.match(boards.at(-1), /Cần xem[\s\S]*⚠️ Hook trước push ở clone Claude: chưa cài/);
});

test('tick makes the plan once, then runs merges and capped reviews from the next tick', () => {
  const comments = [];
  const ghFor = open => ({
    ...fakeGh({ pr: open[0], open }),
    json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments },
    comment: (kind, number, body) => { trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: '2026-11-02T01:50:00Z', body }); },
  });
  const open = [pr({ number: 1, comments: [check(A), approve(A)] }), pr({ number: 2, comments: [check(A)] }), pr({ number: 3, comments: [check(A)] }), pr({ number: 4, comments: [check(A)] }), pr({ number: 5 })];
  const date = '2026-11-02';
  const done = { merge: [], review: [] };
  const deps = now => ({ gh: ghFor(open), now: { date, ...now }, merge: n => { done.merge.push(n); return { status: 'merged' }; }, review: n => { done.review.push(n); return { status: 'posted' }; } });
  assert.equal(tick(deps({ hour: 6, minute: 52 })).status, 'plan-made');
  assert.match(comments[0].body, /## Plan 2026-11-02/);
  assert.equal(tick(deps({ hour: 7, minute: 2 })).status, 'ran', 'the next tick after the plan already works (owner 16.11)');
  assert.deepEqual(done, { merge: [1], review: [2, 3] });
  assert.equal(tick(deps({ hour: 7, minute: 12 })).status, 'ran', 'the next tick keeps working (retro D1)');
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.items, [], 'author checks are the tick\'s job, not Claude\'s queue');
});

test('r1: a newer FAIL outvotes an older PASS; a base change (not the retarget marker) voids the evidence', () => {
  const failedLater = pr({ comments: [check(A), approve(A), check(A, 'FAIL')] });
  assert.ok(!mergeGate(failedLater).ok);
  assert.equal(prTurn(failedLater).turn, 'claude-fix');
  const retargeted = pr({ baseTipOid: C, comments: [check(A), approve(A), owner(`Base changed.\n\n${trust.agentMarker} retarget parent=6 -->`)] });
  assert.ok(!mergeGate(retargeted).ok);
  assert.equal(prTurn(retargeted).turn, 'claude-check');
  retargeted.comments.push(check(A, 'PASS', C), approve(A, { base: C }));
  assert.ok(mergeGate(retargeted).ok);
});

test('r1: only one review uses the shared clone at a time', () => {
  const lock = join(trust.stateDir, 'review.lock');
  trust.writeJson(lock, {});
  try {
    const result = review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run });
    assert.equal(result.status, 'busy');
  } finally { rmSync(lock, { force: true }); }
});

const plannedGh = (open, date) => {
  const comments = [{ authorAssociation: 'OWNER', createdAt: `${date}T01:50:00Z`, body: `${trust.agentMarker} daily-plan date=${date} -->` }];
  return { ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments } };
};

test('r1: the clock is re-read before each review, so nothing new starts from 23:35', () => {
  const date = '2026-11-03';
  const open = [pr({ number: 1, comments: [check(A)] }), pr({ number: 2, comments: [check(A)] })];
  const times = [{ hour: 23, minute: 20 }, { hour: 23, minute: 20 }, { hour: 23, minute: 41 }];
  const started = [];
  const result = tick({ gh: plannedGh(open, date), clock: () => ({ date, ...(times.shift() ?? { hour: 23, minute: 45 }) }), merge: () => ({}), review: n => { started.push(n); return { status: 'posted' }; } });
  assert.equal(result.status, 'ran');
  assert.deepEqual(started, [1]);
});

test('r1: review errors count as tick failures and alert on the second', () => {
  const date = '2026-11-04';
  const open = [pr({ number: 1, comments: [check(A)] })];
  const alerts = [];
  const run = hour => tick({ gh: plannedGh(open, date), now: { date, hour, minute: 5 }, merge: () => ({}), review: () => ({ status: 'error', reason: 'codex missing' }), alert: text => alerts.push(text) });
  assert.equal(run(11).status, 'ran-with-errors');
  assert.equal(alerts.length, 0);
  run(12);
  assert.equal(alerts.length, 1);
});

test('r1: privacy and features wait for checks while content has machine work; a ready merge in any area goes at once (#633)', () => {
  const date = '2026-11-05';
  const open = [
    pr({ number: 1, title: 'feat(tarot): copy', comments: [check(A), owner(`Review verdict: REQUEST_CHANGES @ ${A}`)] }),
    pr({ number: 2, title: 'feat(privacy): export', comments: [check(A), approve(A)] }),
    pr({ number: 3, title: 'feat(tarot): held', isDraft: true }),
  ];
  const merged = [];
  const content = pr({ number: 4, title: 'feat(tarot): needs a check' });
  open.push(content);
  const checked = [];
  const result = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: n => { merged.push(n); return { status: 'merged' }; }, check: n => { checked.push(n); return { status: 'FAIL' }; }, review: () => ({ status: 'posted' }) });
  assert.equal(result.area, 'content', 'content machine work (#4 check) goes first');
  assert.deepEqual(checked, [4], 'the check runs on the content PR');
  assert.deepEqual(merged, [2], 'a privacy PR ready to merge does not wait for content checks');
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.items.map(i => i.number), [1], 'Claude still fixes content first');
  open.pop();
  const next = tick({ gh: plannedGh(open, date), now: { date, hour: 12, minute: 5 }, merge: n => { merged.push(n); return { status: 'merged' }; }, review: () => ({ status: 'posted' }) });
  assert.equal(next.area, 'privacy', 'a content PR waiting for Claude does not stall the machine');
});

// R7 lanes (21.11.2026). The tick worked one area at a time, so while content had any machine
// work a process PR of another area never got a check or a review (#743 … #820 waited up to 3 days).
test('R7: a process PR waiting for review gets a tick while content still has work', () => {
  const date = '2026-11-05';
  const open = [
    pr({ number: 4, title: 'feat(tarot): needs a check' }),
    pr({ number: 5, title: 'docs: something without an area', comments: [check(A)] }),
  ];
  const checked = [];
  const reviewed = [];
  const result = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), check: n => { checked.push(n); return { status: 'FAIL' }; }, review: n => { reviewed.push(n); return { status: 'posted' }; } });
  assert.equal(result.area, 'content', 'content still goes first inside the process lane');
  assert.deepEqual(checked, [4]);
  assert.deepEqual(reviewed, [5], 'the review of the PR of a later area runs in the same tick');
});

test('R7: lanes go incident → 7-week → Daily → process; a lane starved for two ticks goes first after incidents', () => {
  const t = (number, turn, area = 'content') => ({ number, turn, area, key: `pr:${number}` });
  const prs = [{ number: 2, labels: [{ name: 'ke-hoach-7-tuan' }] }, { number: 3, labels: [{ name: 'daily-lane' }] }];
  const live = [t(4, 'claude-check', 'feature'), t(3, 'claude-check'), t(2, 'claude-check'), t(1, 'codex-review'), t(5, 'claude-check', 'ops')];
  const keys = new Set(['pr:1']);
  const plain = laneWork({ live, prs, incidentKeys: keys });
  assert.deepEqual(plain.work.map(x => x.number), [1, 2, 3, 5, 4], 'incident, 7-week, Daily, then the process lane in area order');
  assert.deepEqual(laneWork({ live, prs, incidentKeys: keys, starved: { process: laneStarveTicks - 1 } }).work.map(x => x.number), [1, 2, 3, 5, 4]);
  const hungry = laneWork({ live, prs, incidentKeys: keys, starved: { process: laneStarveTicks } });
  assert.deepEqual(hungry.work.map(x => x.number), [1, 5, 4, 2, 3], 'a starved process lane goes first after incidents');
  assert.deepEqual(hungry.hungry, ['process']);
  const { lanes, busy } = plain;
  assert.deepEqual(nextStarved({ starved: { process: 1 }, lanes, busy, done: [{ pr: 2, check: { status: 'PASS' } }, { pr: 5, check: { status: 'waiting' } }] }), { plan7w: 0, daily: 1, process: 2 },
    'a check left waiting behind integration did not serve the lane');
  assert.deepEqual(nextStarved({ starved: { process: 3 }, lanes, busy, done: [{ pr: 4, review: { status: 'posted' } }] }).process, 0, 'served: back to zero');
  const lane = x => (x.number > 3 ? 'process' : 'plan7w');
  assert.deepEqual(reviewSlots([t(1), t(2), t(3), t(5)], lane).map(x => x.number), [1, 5, 2, 3], 'one of two review slots goes to the process lane');
  assert.deepEqual(reviewSlots([t(5), t(2), t(4)], lane).map(x => x.number), [5, 2, 4], 'already in a slot: unchanged');
});

test('L64: a lane counts as served only when its PR made progress; a stale PR reading ci-pending every tick still starves its lane, which then goes first', () => {
  const t = (number, turn, area = 'content') => ({ number, turn, area, key: `pr:${number}` });
  const prs = [{ number: 2, labels: [{ name: 'ke-hoach-7-tuan' }] }];
  const { lanes, busy } = laneWork({ live: [t(2, 'claude-check'), t(5, 'claude-check', 'ops')], prs });
  const after = done => nextStarved({ starved: { process: 1 }, lanes, busy, done }).process;
  for (const [why, d] of [
    ['ci-pending (production CI path)', { check: { status: 'ci-pending' } }], ['waiting (local path)', { check: { status: 'waiting' } }],
    ['busy check', { check: { status: 'busy' } }], ['refused check', { check: { status: 'refused' } }], ['preflight', { check: { status: 'preflight' } }],
    ['refused merge', { merge: { status: 'refused' } }], ['empty merge result', { merge: {} }],
    ['busy review', { review: { status: 'busy' } }], ['usage limit', { review: { status: 'limit' } }], ['review error', { review: { status: 'error' } }],
  ]) assert.equal(after([{ pr: 5, ...d }]), 2, `${why} is not progress`);
  for (const [why, d] of [['check PASS', { check: { status: 'PASS' } }], ['check FAIL', { check: { status: 'FAIL' } }], ['front synced', { check: { status: 'synced' } }],
    ['merged', { merge: { status: 'merged' } }], ['review posted', { review: { status: 'posted' } }]]) assert.equal(after([{ pr: 5, ...d }]), 0, `${why} serves the lane`);
  // Repeated ticks: the 7-week PR is checked every tick; the stale process PR reads CI pending.
  const date = '2026-11-05';
  const open = [
    pr({ number: 2, title: 'feat(tarot): plan item', labels: [{ name: 'ke-hoach-7-tuan' }] }),
    pr({ number: 5, title: 'ops(collab): stale process PR', labels: [{ name: 'area:ops' }] }),
  ];
  const order = [];
  const logs = []; const t0 = Date.parse('2026-11-05T11:05:00+07:00');
  const run = minutes => tick({ gh: plannedGh(open, date), log: l => logs.push(l), nowMs: () => t0 + minutes * 60000, now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), heavyFree: () => true,
    check: n => { order.push(n); return { status: n === 5 ? 'ci-pending' : 'FAIL' }; } });
  run(0);
  assert.equal(trust.readJson(trust.dayStatePath(date), {}).laneStarved?.process, 1);
  run(10);
  assert.equal(trust.readJson(trust.dayStatePath(date), {}).laneStarved?.process, 2, 'two ticks of ci-pending: still starved');
  // The 7-week PR took the front in the first tick; its 90-minute reservation protects that CI run.
  // Once it ends, the starved lane is first and its PR gets the front (sync and reservation).
  order.length = 0;
  run(100);
  assert.equal(order[0], 5, 'the starved process lane goes first after two ticks');
  assert.ok(logs.some(l => /^reservation #5 until/.test(l)), 'and its PR gets the front');
});

test('L64: the reserved process review never displaces an incident review', () => {
  const t = number => ({ number, key: `pr:${number}` });
  const lane = x => ({ 1: 'incident', 2: 'incident', 3: 'plan7w', 5: 'process' })[x.number];
  assert.deepEqual(reviewSlots([t(1), t(2), t(5)], lane).map(x => x.number), [1, 2, 5], 'two incidents keep both slots');
  assert.deepEqual(reviewSlots([t(1), t(3), t(5)], lane).map(x => x.number), [1, 5, 3], 'the process review takes the non-incident slot');
});

test('r2: every CLI entry loads and exits without hanging on an import cycle', () => {
  for (const [file, args, expect] of [['collab-tick.mjs', ['--self-test'], /collab-tick ok/], ['codex-review.mjs', [], /Usage/], ['collab-merge.mjs', [], /Usage/], ['collab-check.mjs', [], /Usage/]]) {
    const result = spawnSync(process.execPath, [join(import.meta.dirname, file), ...args], { encoding: 'utf8', timeout: 10000, env: { ...process.env, LA_LANH_COLLAB_HOME: trust.stateDir } });
    assert.equal(result.error, undefined, `${file} must not time out`);
    assert.match(`${result.stdout}${result.stderr}`, expect, file);
    assert.doesNotMatch(result.stderr, /unsettled top-level await/, file);
  }
});

test('r2 (#131): scheduled reviews read the clock after preparing the clone', () => {
  const late = review.runReview(7, { auto: true, gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: fakeRun().run, now: { date: '2026-11-06', hour: 23, minute: 29 }, nowMs: () => Date.parse('2026-11-06T12:00:00+07:00'), clock: () => ({ date: '2026-11-06', hour: 23, minute: 37 }) });
  assert.equal(late.status, 'refused');
  const runner = fakeRun();
  review.runReview(7, { auto: true, gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: runner.run, readOut: () => JSON.stringify(output()), now: { date: '2026-11-06', hour: 23, minute: 0 }, nowMs: () => Date.parse('2026-11-06T12:00:00+07:00'), clock: () => ({ date: '2026-11-06', hour: 23, minute: 29 }) });
  // #243: Codex ends early enough to publish the verdict before 23:59.
  assert.equal(runner.calls.find(c => c[0] === review.codexBin)[2].timeout, 30 * 60000 - review.reviewFinalizeReserveMs);
  const tight = fakeRun();
  review.runReview(8, { auto: true, gh: fakeGh({ pr: pr({ number: 8, comments: [check(A)] }) }), run: tight.run, readOut: () => JSON.stringify(output()), now: { date: '2026-11-07', hour: 23, minute: 0 }, nowMs: () => Date.parse('2026-11-07T12:00:00+07:00'), clock: () => ({ date: '2026-11-07', hour: 23, minute: 33 }) });
  assert.equal(tight.calls.find(c => c[0] === review.codexBin)[2].timeout, 26 * 60000 - review.reviewFinalizeReserveMs);
  const none = fakeRun();
  assert.equal(review.runReview(9, { auto: true, gh: fakeGh({ pr: pr({ number: 9, comments: [check(A)] }) }), run: none.run, now: { date: '2026-11-07', hour: 23, minute: 0 }, nowMs: () => Date.parse('2026-11-07T12:00:00+07:00'), clock: () => ({ date: '2026-11-07', hour: 23, minute: 50 }) }).status, 'refused');
  assert.ok(!none.calls.some(c => c[0] === review.codexBin), 'no Codex run without room to publish');
});

test('r3: the tick runs one author check itself, then reviews that PR', () => {
  const date = '2026-11-08';
  const open = [pr({ number: 1 }), pr({ number: 2 })];
  const calls = [];
  const result = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}),
    check: n => { calls.push(['check', n]); return { status: 'PASS' }; }, review: n => { calls.push(['review', n]); return { status: 'posted' }; } });
  assert.equal(result.status, 'ran');
  assert.deepEqual(calls, [['check', 1], ['check', 2], ['review', 1], ['review', 2]], 'fix E: ready PRs are checked back to back, then reviewed in the same tick');
  const failed = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 12, minute: 5 }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: n => { failed.push(n); return {}; } });
  assert.deepEqual(failed, [], 'a FAIL is not reviewed');
});

test('owner data 03.11: the private guard expands dates and finds added lines, never removed ones', () => {
  const terms = guardTerms('# synthetic only\ndate:2001-02-03\nZz Secret\n\n');
  for (const spelling of ['2001-02-03', '03/02/2001', '3/2/2001', '03.02.2001', '20010203', 'zz secret']) assert.ok(terms.includes(spelling), spelling);
  const diff = ['+++ b/apps/x.py', '@@ -1,0 +5,2 @@', '+ok line', '+born 03.02.2001', '+++ b/docs/y.md', '@@ -7 +7 @@', '-old ZZ SECRET', '+clean'].join('\n');
  assert.deepEqual(guardHits(terms, { diff }), ['apps/x.py:6']);
  assert.deepEqual(guardHits(terms, { diff: '', texts: { 'commit message': 'fix\nZZ secret here' } }), ['commit message']);
  assert.deepEqual(guardHits([], { diff }), [], 'no list, nothing to block');
});

test('owner data 03.11: a guarded term fails the author check before pnpm runs and is never echoed', () => {
  const never = () => { throw new Error('must not run pnpm'); };
  const terms = () => guardTerms('zz-secret-term');
  const gh = fakeGh({ pr: pr() });
  const git = args => (args[0] === 'rev-parse' ? A : args.includes('-p') ? '+++ b/apps/fixture.ts\n@@ -0,0 +12 @@\n+const x = "zz-secret-term";' : '');
  const result = runCheck(7, { gh, git, busy: () => null, spawn: never, terms });
  assert.equal(result.status, 'FAIL');
  const receipt = gh.calls.find(c => c[0] === 'comment')[3];
  assert.equal(trust.parseAuthorCheck(receipt).status, 'FAIL');
  assert.match(receipt, /dữ liệu riêng tư[\s\S]*apps\/fixture\.ts:12/);
  assert.doesNotMatch(receipt, /zz-secret-term/);
  assert.equal(runCheck(7, { gh: fakeGh({ pr: pr({ body: 'see ZZ-SECRET-TERM' }) }), git: args => (args[0] === 'rev-parse' ? A : ''), busy: () => null, spawn: never, terms }).status, 'FAIL', 'PR body is scanned');
  const broken = args => { if (args.includes('-p')) throw new Error('no base'); return args[0] === 'rev-parse' ? A : ''; };
  assert.equal(runCheck(7, { gh: fakeGh({ pr: pr() }), git: broken, busy: () => null, spawn: never, terms }).status, 'FAIL', 'fails closed without a diff');
});

test('#198 r1: every outgoing commit is scanned, the pushed refs are scanned, paths are masked', () => {
  const terms = guardTerms('date:2001-02-03');
  // Commit A adds the value, commit B removes it: the net diff is clean, the log patch is not.
  const seen = [];
  const git = args => { seen.push(args); return args.includes('-p') ? '+++ b/apps/a.ts\n@@ -0,0 +3 @@\n+x = "2001-02-03"\n+++ b/apps/a.ts\n@@ -3 +2,0 @@\n-x = "2001-02-03"' : ''; };
  assert.deepEqual(privateHits({}, git, () => terms), ['apps/a.ts:3']);
  assert.ok(seen.every(a => a.includes('log') && a.includes('-m') && a.includes('origin/collab/integration..HEAD')), 'author check scans the PR commits, merges included');
  // Pre-push: each pushed ref, every commit the remote lacks; a deleted ref sends nothing.
  const Z = '0'.repeat(40);
  assert.deepEqual(prePushRanges(`refs/heads/a ${A} refs/heads/a ${Z}\nrefs/heads/b ${B} refs/heads/b ${A}\n(delete) ${Z} refs/heads/c ${A}\n`), [[A, '--not', '--remotes=origin'], [B, '--not', '--remotes=origin']]);
  const ranges = [];
  privateHits({}, args => { if (args.includes('-p')) ranges.push(args.slice(-3)); return ''; }, () => terms, prePushRanges(`refs/heads/b ${B} refs/heads/b ${A}`));
  assert.deepEqual(ranges, [[B, '--not', '--remotes=origin']]);
  // A path holding the value is a hit, and the receipt masks it.
  const hits = guardHits(terms, { diff: '+++ b/fixtures/2001-02-03.txt\n@@ -0,0 +1 @@\n+fine' });
  assert.deepEqual(hits, ['fixtures/[ẩn].txt']);
  assert.doesNotMatch(renderCheck({ head: A, status: 'FAIL', exitCode: 'guard', seconds: 0, date: 'd', guard: hits }), /2001-02-03/);
});

test('#198 r2: real git history — a merge resolution and a rename-only change are caught', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-repo-'));
  const run = args => String(execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).trim();
  const write = (name, text) => writeFileSync(join(dir, name), text);
  const terms = () => guardTerms('date:2001-02-03');
  run(['init', '-q', '-b', 'main']);
  write('a.txt', 'base\n'); write('sample.txt', 'same\n');
  run(['add', '.']); run(['commit', '-qm', 'base']);
  run(['update-ref', 'refs/remotes/origin/collab/integration', 'HEAD']);
  run(['checkout', '-qb', 'side']); write('b.txt', 'side\n'); run(['add', '.']); run(['commit', '-qm', 'side']);
  run(['checkout', '-q', 'main']); write('c.txt', 'main\n'); run(['add', '.']); run(['commit', '-qm', 'main']);
  assert.deepEqual(privateHits({}, run, terms), [], 'clean history passes');
  // The merge resolution alone adds the value: neither parent nor any message has it.
  run(['merge', '-q', '--no-ff', '--no-commit', 'side']); write('a.txt', 'base\nresolved 2001-02-03\n'); run(['add', '.']); run(['commit', '-qm', 'merge side']);
  assert.deepEqual(privateHits({}, run, terms), ['a.txt:2']);
  run(['reset', '-q', '--hard', 'HEAD~1']);
  // A rename with no content change: no +++ header with the new name, still a hit, shown masked.
  run(['mv', 'sample.txt', '2001-02-03.txt']); run(['commit', '-qm', 'rename']);
  assert.deepEqual(privateHits({}, run, terms), ['[ẩn].txt']);
  // An empty new file has no hunk at all.
  run(['reset', '-q', '--hard', 'HEAD~1']); write('03.02.2001', ''); run(['add', '.']); run(['commit', '-qm', 'empty']);
  assert.deepEqual(privateHits({}, run, terms), ['[ẩn]']);
  rmSync(dir, { recursive: true, force: true });
});

// R14 incident 05.12 (R17 fix): an unpublished commit carried a private mailbox in its author and
// committer fields; the patch, message and path scans never read them. Synthetic placeholders only.
test('GUARD-ID: commit author/committer name and email are scanned like the patch; the label never shows the value', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-id-'));
  const as = (who, mail, args) => String(execFileSync('/usr/bin/git', ['-c', `user.name=${who}`, '-c', `user.email=${mail}`, '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).trim();
  const run = args => as('clean-bot', 'clean-bot@example.invalid', args);
  const terms = () => guardTerms('private-term@example.invalid\nPrivate Placeholder Name');
  writeFileSync(join(dir, 'a.txt'), 'base\n');
  run(['init', '-q', '-b', 'main']); run(['add', '.']); run(['commit', '-qm', 'base']);
  run(['update-ref', 'refs/remotes/origin/collab/integration', 'HEAD']);
  const commitAs = (who, mail, env = {}) => { writeFileSync(join(dir, 'a.txt'), `base\n${Math.random()}\n`); run(['add', '.']); String(execFileSync('/usr/bin/git', ['-c', 'commit.gpgsign=false', 'commit', '-qm', 'change'], { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_NAME: 'clean-bot', GIT_COMMITTER_EMAIL: 'clean-bot@example.invalid', ...env } })); };
  commitAs('clean-bot', 'clean-bot@example.invalid');
  assert.deepEqual(privateHits({}, run, terms), [], 'a clean identity passes');
  commitAs('clean-bot', 'private-term@example.invalid');
  assert.deepEqual(privateHits({}, run, terms), ['commit author/committer'], 'author email');
  run(['reset', '-q', '--hard', 'HEAD~1']);
  commitAs('Private Placeholder Name', 'clean-bot@example.invalid');
  assert.deepEqual(privateHits({}, run, terms), ['commit author/committer'], 'author name');
  run(['reset', '-q', '--hard', 'HEAD~1']);
  commitAs('clean-bot', 'clean-bot@example.invalid', { GIT_COMMITTER_EMAIL: 'private-term@example.invalid' });
  assert.deepEqual(privateHits({}, run, terms), ['commit author/committer'], 'committer email');
  run(['reset', '-q', '--hard', 'HEAD~1']);
  commitAs('clean-bot', 'clean-bot@example.invalid', { GIT_COMMITTER_NAME: 'Private Placeholder Name' });
  const hits = privateHits({}, run, terms);
  assert.deepEqual(hits, ['commit author/committer'], 'committer name');
  assert.doesNotMatch(renderCheck({ head: A, status: 'FAIL', exitCode: 'guard', seconds: 0, date: 'd', guard: hits }), /private-term|placeholder name/i, 'the receipt names the field, never the value');
  // Pre-push ranges are scanned the same way; a missing list still scans nothing (owner policy).
  assert.deepEqual(privateHits({}, run, terms, [['HEAD', '--not', '--remotes=origin']]), ['commit author/committer']);
  assert.deepEqual(privateHits({}, run, () => readGuardTerms(join(dir, 'absent.txt'))), [], 'no list: no guard');
  rmSync(dir, { recursive: true, force: true });
});

test('#198 r1: an unreadable guard list blocks instead of switching the guard off', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  assert.deepEqual(readGuardTerms(join(dir, 'absent.txt')), [], 'no file: no guard');
  assert.throws(() => readGuardTerms(dir), /unreadable/, 'a directory at the path is an error');
  assert.deepEqual(privateHits({}, () => '', () => readGuardTerms(dir)), ['danh sách chặn không đọc được']);
  const never = () => { throw new Error('must not run pnpm'); };
  assert.equal(runCheck(7, { gh: fakeGh({ pr: pr() }), git: args => (args[0] === 'rev-parse' ? A : ''), busy: () => null, spawn: never, terms: () => readGuardTerms(dir) }).status, 'FAIL');
  rmSync(dir, { recursive: true, force: true });
});

test('r3: author check runs alone, with CI=1, in the given checkout', () => {
  const gh = fakeGh({ pr: pr() });
  const git = args => (args[0] === 'rev-parse' ? A : '');
  assert.equal(runCheck(7, { gh, git, busy: () => '123 sh -c pnpm contracts:check', spawn: () => { throw new Error('must not run'); } }).status, 'busy');
  const spawned = [];
  const result = runCheck(7, { gh, git, cwd: '/tmp/author', busy: () => null, spawn: (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { status: 0 }; } });
  assert.equal(result.status, 'PASS');
  assert.equal(spawned[0].opts.env.CI, '1');
  assert.ok(spawned[0].opts.env.PATH.split(':').includes('/sbin'), 'system tools (sha256sum) are reachable');
  assert.equal(spawned[0].opts.cwd, '/tmp/author');
  assert.equal(trust.parseAuthorCheck(gh.calls.find(c => c[0] === 'comment')[3]).status, 'PASS');
  const nested = withCheckLock(() => runCheck(7, { gh, git, busy: () => null, spawn: () => ({ status: 0 }) }));
  assert.equal(nested.status, 'busy', 'a second check waits for the lock');
});

test('r4 (P0): fork or outside PRs are never checked, reviewed or merged', () => {
  const approved = [check(A), approve(A)];
  for (const hostile of [pr({ isCrossRepository: true, comments: approved }), pr({ author: { login: 'someone-else' }, comments: approved }), pr({ author: undefined, comments: approved })]) {
    assert.equal(prTurn(hostile).turn, 'hold');
    assert.ok(!mergeGate(hostile).ok);
    const never = () => { throw new Error('must not run anything for an untrusted PR'); };
    assert.equal(runCheckInClone(7, { gh: fakeGh({ pr: hostile }), run: never, busy: () => null }).status, 'refused');
    assert.equal(runCheck(7, { gh: fakeGh({ pr: hostile }), git: args => (args[0] === 'rev-parse' ? A : ''), busy: () => null, spawn: never }).status, 'refused');
    assert.equal(review.runReview(7, { gh: fakeGh({ pr: { ...hostile, comments: [check(A)] } }), run: never }).status, 'refused');
  }
  assert.deepEqual(turnsFor([pr({ number: 9, title: 'ops(collab): x', isCrossRepository: true })]).map(t => t.turn), ['hold'], 'an ops title from a fork gets no priority');
});

test('r4 (P1): automatic checks start nothing from 23:35 and end by 23:59', () => {
  const at = (hour, minute) => () => ({ date: 'd', hour, minute });
  assert.equal(checkBudgetMs({ auto: true, clock: at(11, 0) }), 90 * 60000 - 15000);
  assert.equal(checkBudgetMs({ auto: true, clock: at(23, 24) }), 35 * 60000 - 15000);
  assert.equal(checkBudgetMs({ auto: true, clock: at(23, 35) }), 0);
  assert.equal(checkBudgetMs({ auto: true, clock: at(6, 40) }), 0);
  assert.equal(checkBudgetMs({ auto: false, clock: at(23, 50) }), 90 * 60000);
  // Selected at 23:24, ready after a slow clone/install at 23:37: refused before pnpm check starts.
  const times = [at(23, 24)(), at(23, 37)()];
  const spawned = [];
  const run = (cmd, args) => (cmd === '/usr/bin/git' && args[0] === 'rev-parse' ? `${A}\n` : '');
  const result = runCheckInClone(7, { gh: fakeGh({ pr: pr() }), run, group: () => ({ status: 0 }), auto: true, clock: () => times.shift() ?? at(23, 40)(), busy: () => null, spawn: (...a) => { spawned.push(a); return { status: 0 }; } });
  assert.equal(result.status, 'refused');
  assert.deepEqual(spawned, []);
});

test('r4 (P1): the deadline kills the whole process group', () => {
  // A marker built at run time, so pgrep cannot match the shell that launched the tests.
  const marker = `${30 + (process.pid % 7)}.${Date.now() % 100000}`;
  const started = Date.now();
  runGroup('/bin/sh', ['-c', `sleep ${marker} & sleep ${marker}`], { timeoutMs: 1000 });
  assert.ok(Date.now() - started < 15000, 'returns at the deadline');
  const left = spawnSync('pgrep', ['-f', `^sleep ${marker}`], { encoding: 'utf8' }).stdout.trim();
  assert.equal(left, '', 'no child outlives the check');
});

test('r5 (#137 r2 P1): clone preparation is bounded by the nightly deadline', () => {
  const minute = 60000;
  let fake = 0;
  const calls = [];
  // Worst case: every build step uses its whole budget and times out.
  const group = (cmd, args, opts) => { calls.push({ cmd, ms: opts.timeoutMs, left: 26 * minute - fake }); fake += opts.timeoutMs; return { status: 124 }; };
  const run = (cmd, args) => (args[0] === 'rev-parse' ? A : '');
  // Selected at 23:29: 26 minutes to the old 23:55 cutoff; the deadline here is given directly.
  assert.throws(() => prepareAuthorClone(7, A, run, { deadlineMs: 26 * minute, nowMs: () => fake, group }), /hết giờ/);
  assert.ok(calls.length >= 1);
  assert.ok(calls.every(c => c.ms <= c.left), 'no step may run past the deadline');
  assert.ok(!calls.some(c => c.cmd === 'make'), 'make never starts after the deadline');
  assert.ok(fake <= 26 * minute);
  const result = runCheckInClone(7, { gh: fakeGh({ pr: pr() }), run, auto: true, clock: () => ({ date: 'd', hour: 23, minute: 29 }), nowMs: () => fake, group, busy: () => null, spawn: () => { throw new Error('pnpm check must not start'); } });
  assert.equal(result.status, 'refused');
});

test('r5 (#137 r2 P1): members that ignore SIGTERM are force-killed before the supervisor returns', () => {
  const marker = `${40 + (process.pid % 7)}.${Date.now() % 100000}`;
  const started = Date.now();
  const result = runGroup('/bin/sh', ['-c', `trap '' TERM; sleep ${marker} & sleep ${marker}`], { timeoutMs: 500, graceMs: 1000, stdio: 'ignore' });
  assert.equal(result.status, 124);
  assert.ok(Date.now() - started < 10000);
  assert.equal(spawnSync('pgrep', ['-f', `^sleep ${marker}`], { encoding: 'utf8' }).stdout.trim(), '', 'nothing survives');
});

test('#140: the budget ends at the exact cutoff instant (23:59 since 14.11), with room for cleanup', () => {
  const nowMs = () => Date.parse('2026-11-09T23:33:59+07:00');
  const budget = checkBudgetMs({ auto: true, clock: () => ({ date: '2026-11-09', hour: 23, minute: 33 }), nowMs });
  const cutoff = Date.parse('2026-11-09T23:59:00+07:00');
  // Deadline plus the 5 s grace and the kill poll stay before the cutoff.
  assert.ok(nowMs() + budget + 5000 + 1000 <= cutoff, `budget ${budget} runs past 23:59`);
  assert.ok(budget > 24 * 60000);
});

test('retro D3: the plan says when the Mac stopped ticking', () => {
  const now = Date.parse('2026-10-31T09:41:00+07:00');
  assert.equal(tickGap({ at: new Date(now - 10 * 60000).toISOString() }, now), null);
  assert.deepEqual(tickGap({ at: '2026-10-30T21:25:43Z' }, now), { from: '04:25', to: '09:41' });
  const body = renderPlan({ date: '2026-10-31', hour: 9, minute: 41 }, [], { codexLeft: 12, gap: { from: '04:25', to: '09:41' } });
  assert.match(body, /Máy không chạy tick từ 04:25 tới 09:41/);
  assert.doesNotThrow(() => trust.assertAgentBody(body));
});

test('owner 12.11 (day size 10–12 since #1418): the plan picks work items with a source and what the user sees, no PR quota', () => {
  const body5 = n => goodBody.replace('G1 Tài liệu: plan §3', `G1 Tài liệu: US-${n} AC2`).replace(/Người dùng thấy gì:[^\n]*/, `Người dùng thấy gì: câu số ${n} dễ đọc hơn`);
  const many = turnsFor(Array.from({ length: 14 }, (_, i) => pr({ number: 20 + i, body: body5(20 + i), createdAt: `2026-10-${10 + i}T00:00:00Z` })).concat(pr({ number: 99, isDraft: true })));
  const committed = committedTurns(many);
  assert.equal(committed.length, planMax, 'never more than 12 work items');
  assert.deepEqual([planMin, planMax], [10, 12]);
  assert.ok(!committed.some(t => t.number === 99), 'a held PR is not picked');
  const body = renderPlan({ date: '2026-11-03', hour: 8, minute: 50 }, many, { codexLeft: 12 });
  assert.match(body, /\*\*Việc chọn hôm nay \(10–12 việc\):\*\*/);
  assert.doesNotMatch(body, /3–5 việc/, 'the heading follows the day size');
  assert.match(body, /1\. #20 feat\(tarot\): plain summary\n {3}- Nguồn \/ AC: US-20 AC2\n {3}- Người dùng thấy gì: câu số 20 dễ đọc hơn/);
  assert.match(body, /Tiến độ hôm nay = việc xong \/ việc đã chọn/);
  assert.match(body, new RegExp(`Lượt Codex tự động còn hôm nay: 12/${trust.codexDailyCap}\\.`));
  assert.doesNotMatch(body, /16|20 PR|% hôm nay|Cam kết/, 'no PR quota and no % of committed PRs');
  const few = renderPlan({ date: '2026-11-03', hour: 8, minute: 50 }, turnsFor([pr()]), { codexLeft: 12 });
  assert.match(few, /1\. #7 [^\n]*\n {3}- Nguồn \/ AC: plan §3\n {3}- Người dùng thấy gì: không trực tiếp \(vận hành\)/);
  const bare = renderPlan({ date: '2026-11-03', hour: 8, minute: 50 }, turnsFor([pr({ body: '' })]), { codexLeft: 12 });
  assert.match(bare, /- Nguồn \/ AC: chưa ghi\n {3}- Người dùng thấy gì: chưa ghi/);
  assert.match(few, /Còn thiếu 9 việc so với mức 10/);
  assert.match(few, /1 việc đang làm \+ 1 việc đang review/);
  assert.doesNotThrow(() => trust.assertAgentBody(body));
  assert.doesNotThrow(() => trust.assertAgentBody(few));
});

test('plan: while 15+ PRs are open the plan says so and never asks for new backlog work (BT1 step 0)', () => {
  const list = { items: [], incidents: [], note: 'n', want: 0, available7w: 0, short7w: 0, drain: { on: true, open: 43, at: 15 } };
  const body = renderPlan({ date: '2026-11-29', hour: 6, minute: 50 }, [], { codexLeft: 12, list });
  assert.match(body, /Đang dọn PR mở:\*\* 43 PR máy làm tiếp được \(từ 15 trở lên; không tính 0 PR chờ owner, nháp hoặc chờ PR khác\)/);
  assert.doesNotMatch(body, /chọn tiếp từ backlog/);
  assert.doesNotMatch(body, /làm tiếp việc `auto: yes`/);
  assert.match(body, /không mở việc mới cho tới khi còn dưới 15 PR/);
  const calm = renderPlan({ date: '2026-11-29', hour: 6, minute: 50 }, [], { codexLeft: 12, list: { ...list, drain: { on: false, open: 9, at: 15 } } });
  assert.doesNotMatch(calm, /Đang dọn PR mở/);
  assert.match(calm, /chọn tiếp từ backlog/);
});

test('owner 12.11: the preflight asks for a "Người dùng thấy gì:" line; ops PRs may say not directly', () => {
  assert.deepEqual(preflightMod.bodyProblems(goodBody), []);
  const without = goodBody.replace(/\nNgười dùng thấy gì:[^\n]*/, '');
  assert.deepEqual(preflightMod.bodyProblems(without), ['PR body thiếu dòng "Người dùng thấy gì:"']);
  assert.deepEqual(preflightMod.bodyProblems(`${without}\nNgười dùng thấy gì:   `), ['PR body thiếu dòng "Người dùng thấy gì:"'], 'a blank answer is not an answer');
  assert.deepEqual(preflightMod.bodyProblems(`${without}\nNgười dùng thấy gì: không trực tiếp (vận hành)`), []);
  assert.deepEqual(preflightMod.bodyProblems(`${without}\n- **Người dùng thấy gì:** nút lưu rõ hơn`), []);
  assert.deepEqual(preflightMod.bodyProblems(`${without}\nGhi chú: Người dùng thấy gì: x`), ['PR body thiếu dòng "Người dùng thấy gì:"'], 'the line must start with it');
});

test('false FAIL 31.10: pnpm check always sees the system tool directories', () => {
  assert.equal(withSystemPath('/a:/usr/bin'), '/a:/usr/bin:/bin:/usr/sbin:/sbin');
  assert.equal(withSystemPath(''), '/usr/bin:/bin:/usr/sbin:/sbin');
});

test('false FAIL 31.10: the tick names missing tools instead of running checks', async () => {
  const { missingTools, requiredTools } = await import('./collab-tick.mjs');
  assert.ok(requiredTools.includes('pnpm') && requiredTools.includes('sha256sum'));
  assert.deepEqual(missingTools('/nonexistent'), requiredTools);
  assert.deepEqual(missingTools('/x', () => ''), []);
});

test('#141 r1 P1: missing tools go through the tick failure path and alert on the second', () => {
  const date = '2026-11-10';
  const alerts = [];
  const gh = { ...fakeGh({ pr: pr(), open: [] }), json: () => { throw new Error('no GitHub call before the preflight'); } };
  const run = hour => tick({ gh, now: { date, hour, minute: 5 }, preflight: () => ['uv'], merge: () => ({}), review: () => ({}), alert: text => alerts.push(text) });
  const first = run(11);
  assert.equal(first.status, 'error');
  assert.match(first.error, /thiếu công cụ trên PATH: uv/);
  assert.match(trust.readJson(join(trust.stateDir, 'heartbeat.json'), {}).status, /thiếu công cụ/);
  assert.equal(alerts.length, 0);
  run(12);
  assert.equal(alerts.length, 1, 'the second consecutive failure alerts');
});

test('busy check matches the running program, not a command line that mentions it (31.10)', () => {
  for (const heavy of [
    'sh -c pnpm contracts:check && pnpm verify:runtime && pnpm grammar:check',
    '/Users/x/apps/api/.venv/bin/python /Users/x/apps/api/.venv/bin/pytest -q',
    'uv run --locked --directory apps/api pytest',
    '/x/node/bin/node /x/node_modules/.bin/../vitest/vitest.mjs run',
    '/x/node/bin/node /x/node_modules/@playwright/test/cli.js test',
    // #142 r1: the current check wrapper and bare interpreters.
    'sh -c pnpm collab:test && pnpm contracts:check && pnpm verify:runtime',
    'node /x/node_modules/@playwright/test/cli.js test',
    'node /x/node_modules/vitest/vitest.mjs run',
    'uv run pytest',
    'pnpm check',
    '/x/node /x/pnpm.cjs check',
    'pytest -q',
    // The nightly fake-user simulator (personas-nightly.mjs).
    '/x/apps/api/.venv/bin/python3 -m scripts.persona_sim --personas p.json --out o',
    'uv run --locked --directory /x/apps/api python -m scripts.persona_sim --personas p.json --out o',
  ]) assert.ok(isHeavy(heavy), heavy);
  for (const light of [
    '/bin/zsh -c source snap.sh && eval \'pgrep -f "contracts:check|vitest|pytest|playwright"\'',
    'node /x/scripts/collab-check.mjs --pr 1 --clone',
    'grep -E vitest|pytest',
    'tail -f /x/check-139.log',
    '/bin/zsh -c sh -c pnpm collab:test',
    'node /x/scripts/codex-review.mjs --pr 3',
  ]) assert.ok(!isHeavy(light), light);
  const ps = () => `  ${process.pid} sh -c pnpm contracts:check\n  41405 /bin/zsh -c pgrep -f contracts:check\n  9 /bin/zsh\n`;
  assert.equal(machineBusy(ps), null, 'its own process and agent shells are ignored');
  assert.match(machineBusy(() => '  77 sh -c pnpm contracts:check && x\n'), /^77 sh -c pnpm contracts:check/);
});

test('WIP 1 + 1 (owner 12.11; the Daily lane since the process lane paused 10.12): the tick asks for a new task only when nothing is in progress and review has room', () => {
  const date = '2026-11-12';
  const queue = () => JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  const agent = (number, extra = {}) => pr({ number, headRefName: `agent/claude/t${number}`, labels: [{ name: 'daily-lane' }], ...extra });
  const inFix = [check(A), owner(`Review verdict: REQUEST_CHANGES @ ${A}`)];
  const run = (open, minute) => tick({ gh: plannedGh(open, date), now: { date, hour: 15, minute }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: () => ({ status: 'posted' }) });
  run([agent(1, { comments: inFix }), agent(2, { comments: [check(A)] })], 5);
  assert.equal(queue().lanes.daily.topUp, false, '1 in progress + 1 in review: no new task');
  assert.deepEqual([queue().inProgress, queue().inReview], [1, 1]);
  run([agent(3, { comments: [check(A)] })], 15);
  assert.equal(queue().lanes.daily.topUp, true, 'one in review and nothing in progress: Claude starts one task');
  assert.deepEqual(queue().topUpLanes, ['plan7w', 'daily'], 'each open lane with room may start (owner 16.11: lanes; 10.12: process paused)');
  assert.equal(queue().lanes.process.topUp, false, 'the process lane opens nothing new (owner 10.12)');
  run([agent(4, { comments: [check(A)] }), agent(5, { comments: [check(A)] })], 25);
  assert.equal(queue().lanes.daily.topUp, false, 'two in review: finish before starting');
  run([agent(6, { comments: inFix })], 35);
  assert.equal(queue().lanes.daily.topUp, false, 'a task in progress fills the slot even with review empty');
  run([pr({ number: 7, comments: inFix })], 45);
  assert.equal(queue().lanes.daily.topUp, true, 'an owner branch is not agent work in progress');
});

test('retro S1: runs in a row with no area ask for a top-up from the third and alert on the sixth', () => {
  const date = '2026-11-13';
  const alerts = [];
  const queue = () => JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  const run = (open, minute) => tick({ gh: plannedGh(open, date), now: { date, hour: 18, minute }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: () => ({}), alert: text => alerts.push(text) });
  for (let i = 1; i <= 7; i += 1) {
    run([], i);
    assert.equal(queue().idleRuns, i);
    assert.equal(queue().lanes.plan7w.topUp, true);
  }
  assert.equal(alerts.length, 1, 'one alert at the sixth idle run, not on every run after it');
  assert.match(alerts[0], /chạy không 6 lượt liền/);
  run([7, 8, 9, 10, 11].map(number => pr({ number, headRefName: `agent/claude/t${number}` })), 30);
  assert.equal(queue().idleRuns, 0, 'a run with an area resets the count');
  assert.equal(queue().lanes.process.topUp, false, 'the process lane is paused for new tasks (owner 10.12)');
});

test('#237: a failed idle alert is retried on the next idle run until it is delivered', () => {
  const date = '2026-11-14';
  const alerts = [];
  let fail = true;
  const logs = [];
  const alert = text => { if (fail) { fail = false; throw new Error('gh down'); } alerts.push(text); };
  const run = minute => tick({ gh: plannedGh([], date), now: { date, hour: 18, minute }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: () => ({}), alert, log: line => logs.push(line) });
  for (let i = 1; i <= 6; i += 1) run(i);
  assert.equal(alerts.length, 0, 'the sixth run tried and failed');
  assert.equal(logs.filter(line => /idle alert failed, retry next run: gh down/.test(line)).length, 1, '#292: the failed delivery is logged with its error');
  run(7);
  assert.equal(alerts.length, 1, 'the seventh run retries the failed alert');
  run(8); run(9);
  assert.equal(alerts.length, 1, 'no repeat once delivered');
});

test('#292: the launchd tick hands tick() a stderr logger, so a failed delivery is not silent', async () => {
  const { runTick, tickLog } = await import('./collab-tick.mjs');
  const opts = runTick(fakeGh({ pr: pr(), open: [] }), () => [], { run: given => given });
  assert.equal(opts.log, tickLog, 'the production caller supplies the logger');
  const written = [];
  tickLog('idle alert failed, retry next run: gh down', text => written.push(text));
  assert.equal(written.length, 1);
  assert.match(written[0], /^\d{4}-\d{2}-\d{2}T\S+ collab-tick: idle alert failed, retry next run: gh down\n$/);
});

// ---- Loop fixes A–E (owner 04.11.2026) ----
const goodBody = [
  'Agent thực hiện: Claude',
  '- Mức: M — script vòng tự động',
  ...['G1 Tài liệu: plan §3', 'G2 UI/UX: không áp dụng, không đụng giao diện', 'G3 Câu chữ: không có câu mới', 'G4 BE: không áp dụng', 'G5 FE: không áp dụng',
    'G6 QC: node --test', 'G7 Bảo mật: không đụng phiên, quyền, dữ liệu cá nhân hay log', 'G8 Data privacy: không thu dữ liệu', 'G9 Release: không áp dụng cho PR vào integration', 'G10 Chi phí / license: không'].map(l => `- ${l}`),
  'Người dùng thấy gì: không trực tiếp (vận hành)',
].join('\n');

test('fix A: the preflight names a blank gate, a missing level and an unanswered G7', () => {
  assert.deepEqual(preflightMod.bodyProblems(goodBody), []);
  const template = readFileSync(new URL('../.github/pull_request_template.md', import.meta.url), 'utf8');
  const blank = preflightMod.bodyProblems(template);
  assert.match(blank[0], /thiếu cổng G1, G2, G3, G4, G5, G6, G7, G8, G10$/, 'G9 is pre-filled by the template');
  assert.ok(blank.includes('PR body thiếu mức rủi ro S/M/L'), 'the template "S | M | L" is not a choice');
  assert.deepEqual(preflightMod.bodyProblems(goodBody.replace(/- G7 [^\n]*/, '- G7 Bảo mật: ok')), ['G7 chưa trả lời checklist (phiên, quyền, dữ liệu cá nhân, log)']);
  assert.deepEqual(preflightMod.bodyProblems(goodBody.replace('- G10 Chi phí / license: không', '')), ['PR body thiếu cổng G10'], 'G1 never stands in for G10');
});

test('fix A: ruff and mypy run only on the changed Python files of apps/api', () => {
  assert.deepEqual(preflightMod.changedPython([{ path: 'apps/api/app/x.py' }, { path: 'apps/web/a.ts' }, { path: 'scripts/y.py' }, 'apps/api/tests/t.py']), ['app/x.py', 'tests/t.py']);
  const runs = [];
  const spawn = (cmd, args) => { runs.push([cmd, ...args].join(' ')); return { status: args.includes('mypy') ? 1 : 0, stdout: 'app/x.py:3: error: bad' }; };
  const result = preflightMod.runPreflight({ body: goodBody, files: [{ path: 'apps/api/app/x.py' }, { path: 'README.md' }] }, { cwd: '/repo', spawn, exists: () => true });
  assert.deepEqual(runs, ['uv run --locked --directory apps/api ruff check app/x.py', 'uv run --locked --directory apps/api ruff format --check app/x.py', 'uv run --locked --directory apps/api mypy app/x.py']);
  assert.equal(result.status, 'FAIL');
  assert.match(result.reasons[0], /^mypy lỗi: app\/x\.py:3/);
  const none = [];
  assert.equal(preflightMod.runPreflight({ body: goodBody, files: [{ path: 'docs/a.md' }] }, { cwd: '/repo', spawn: () => { none.push(1); return { status: 1 }; } }).status, 'PASS');
  assert.deepEqual(none, [], 'no Python changed: uv never starts');
  assert.equal(preflightMod.runPreflight({ body: '', files: [{ path: 'apps/api/app/x.py' }] }, { cwd: '/repo', spawn: () => { throw new Error('no lint when the body fails'); } }).status, 'FAIL');
});

test('fix A: a preflight failure posts nothing, skips the check and sends the PR to claude-fix', () => {
  const date = '2026-11-12';
  const open = [pr({ number: 1, headRefOid: A }), pr({ number: 2, headRefOid: B })];
  const gh = plannedGh(open, date);
  const checked = [];
  const result = tick({ gh, now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }),
    prPreflight: n => n === 1 ? { status: 'FAIL', reasons: ['PR body thiếu mức rủi ro S/M/L'] } : { status: 'PASS' },
    check: n => { checked.push(n); return { status: 'PASS' }; } });
  assert.equal(result.status, 'ran');
  assert.deepEqual(checked, [2], 'the failing PR spends no check; the next ready PR runs');
  assert.ok(!gh.calls.some(c => c[0] === 'comment' && c[2] === 1), 'preflight posts nothing on the PR');
  const turn = turnsFor(open).find(t => t.number === 1);
  assert.equal(turn.turn, 'claude-fix');
  assert.equal(turn.reason, 'preflight: PR body thiếu mức rủi ro S/M/L');
  assert.equal(turnsFor([{ ...open[0], headRefOid: C }])[0].turn, 'claude-check', 'a new head clears the record');
  preflightMod.recordPreflight(1, A, { status: 'PASS' });
});

test('fix A: the clone check stops on a lint failure before pnpm and posts nothing', () => {
  const posted = [];
  const gh = { ...fakeGh({ pr: pr() }), comment: (...a) => posted.push(a) };
  const run = (cmd, args) => args[0] === 'rev-parse' ? A : '';
  const result = runCheckInClone(7, { gh, run, group: () => ({ status: 0 }), busy: () => null, terms: () => [],
    preflight: () => ({ status: 'FAIL', reasons: ['ruff lỗi: x'] }), spawn: () => { throw new Error('pnpm check must not start'); } });
  assert.deepEqual(result, { status: 'preflight', reasons: ['ruff lỗi: x'] });
  assert.deepEqual(posted, []);
  assert.equal(turnsFor([pr()])[0].turn, 'claude-fix', 'a lint failure is recorded for this head');
  preflightMod.recordPreflight(7, A, { status: 'PASS' });
});

test('12.11 trial: CI source reads pr-check at the head and never installs, builds or runs the PR', () => {
  const posted = [];
  const gh = { ...fakeGh({ pr: pr() }), comment: (...a) => posted.push(a) };
  const run = (cmd, args) => args[0] === 'rev-parse' ? A : '';
  const never = () => { throw new Error('nothing of the PR may run on the Mac in CI mode'); };
  const ci = (_, head) => { assert.equal(head, A); return { state: 'PASS', conclusion: 'success', url: 'https://github.com/x/actions/runs/1', base: BASE }; };
  const result = runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci });
  assert.equal(result.status, 'PASS');
  assert.equal(posted.length, 1);
  assert.match(posted[0][2], new RegExp(`^Author check: PASS @ ${A}`));
  assert.match(posted[0][2], /Nguồn: CI `pr-check \/ check` · success/);
  assert.match(posted[0][2], new RegExp(`author-check sha=${A}`));
  const fail = runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'FAIL', conclusion: 'cancelled', url: '' }) });
  assert.equal(fail.status, 'FAIL');
  assert.match(posted[1][2], /^Author check: FAIL @/);
  assert.match(posted[1][2], /CI bị huỷ/);
  const wait = runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'pending' }) });
  assert.equal(wait.status, 'ci-pending');
  assert.equal(posted.length, 2, 'a pending CI posts nothing');
});

test('12.11 trial: ciCheck passes only a completed success of the pr-check check job at the exact head', () => {
  // Synthetic GitHub API: workflow runs of pr-check.yml by head, then the jobs of one run.
  const at = (runs, jobsByRun = {}) => ({ json: args => {
    const path = args[1];
    if (/\/actions\/workflows\/pr-check\.yml\/runs\?head_sha=/.test(path)) return { workflow_runs: runs };
    const id = /\/actions\/runs\/(\d+)\/jobs/.exec(path)?.[1];
    if (id) return { jobs: jobsByRun[id] ?? [] };
    throw new Error(`unexpected api ${path}`);
  } });
  const w = o => ({ id: 1, path: '.github/workflows/pr-check.yml', head_sha: A, status: 'completed', created_at: '2026-11-12T01:00:00Z', html_url: 'r', ...o });
  const j = o => ({ name: 'check', run_id: 1, head_sha: A, status: 'completed', conclusion: 'success', html_url: 'u', ...o });
  assert.equal(ciCheck(at([]), A).state, 'pending');
  assert.equal(ciCheck(at([w({ status: 'in_progress' })], { 1: [j({ status: 'in_progress', conclusion: null })] }), A).state, 'pending');
  assert.equal(ciCheck(at([w()], { 1: [j()] }), A).state, 'PASS');
  const ids = ciCheck(at([w({ run_attempt: 2 })], { 1: [j({ completed_at: '2026-11-12T01:20:00Z' })] }), A);
  assert.deepEqual([ids.runId, ids.attempt, ids.completedAt], [1, 2, '2026-11-12T01:20:00Z'], '#508: run, attempt and the job end time');
  for (const conclusion of ['failure', 'cancelled', 'skipped', 'timed_out', 'neutral', 'action_required']) assert.equal(ciCheck(at([w()], { 1: [j({ conclusion })] }), A).state, 'FAIL', conclusion);
  assert.equal(ciCheck(at([w()], { 1: [j({ name: 'scope' })] }), A).conclusion, 'missing', 'a finished run without a check job fails');
  assert.equal(ciCheck(at([w({ head_sha: C })], { 1: [j()] }), A).state, 'pending', 'another head does not count');
  assert.equal(ciCheck(at([w()], { 1: [j({ head_sha: C })] }), A).state, 'FAIL', 'a job at another head does not count');
  assert.equal(ciCheck(at([w({ id: 1, conclusion: 'failure' }), w({ id: 2, created_at: '2026-11-12T02:00:00Z' })], { 1: [j({ conclusion: 'failure' })], 2: [j({ run_id: 2 })] }), A).state, 'PASS', 'the newest run decides');
  assert.equal(ciCheck(at([w({ id: 2, created_at: '2026-11-12T02:00:00Z' }), w()], { 1: [j()], 2: [j({ run_id: 2, conclusion: 'failure' })] }), A).state, 'FAIL');
  assert.throws(() => ciCheck(at([]), 'nope'));
  // #630: a body edit starts a second run for the same head and one is cancelled (#628, 16.11).
  const cancelled = w({ id: 3, created_at: '2026-11-12T03:00:00Z', conclusion: 'cancelled' });
  assert.equal(ciCheck(at([cancelled, w()], { 1: [j()], 3: [j({ run_id: 3, conclusion: 'cancelled' })] }), A).state, 'PASS', '#630: a newer cancelled run does not hide a green one');
  assert.equal(ciCheck(at([w({ id: 1, created_at: '2026-11-12T00:00:00Z', conclusion: 'cancelled' }), w({ id: 2, status: 'in_progress' })], { 2: [j({ run_id: 2, status: 'in_progress', conclusion: null })] }), A).state, 'pending', '#630: the other run still running is pending');
  assert.equal(ciCheck(at([cancelled], { 3: [j({ run_id: 3, conclusion: 'cancelled' })] }), A).state, 'pending', '#630: only cancelled runs is pending, never a FAIL');
  assert.equal(ciCheck(at([w({ id: 2, created_at: '2026-11-12T02:00:00Z', conclusion: 'failure' }), cancelled, w()], { 1: [j()], 2: [j({ run_id: 2, conclusion: 'failure' })] }), A).state, 'FAIL', '#630: a newer real failure still decides');
  // #719: a meta run (label or body change) on the same head is a full run; the newest decides.
  const meta = o => w({ id: 5, created_at: '2026-11-12T04:00:00Z', ...o });
  assert.equal(ciCheck(at([meta({ status: 'in_progress' }), w()], { 1: [j()], 5: [j({ run_id: 5, status: 'in_progress', conclusion: null })] }), A).state, 'pending', '#719: a newer meta run still running keeps the check pending');
  assert.equal(ciCheck(at([meta(), w({ conclusion: 'failure' })], { 1: [j({ conclusion: 'failure' })], 5: [j({ run_id: 5 })] }), A).state, 'PASS', '#719: a newer green full run supersedes, as a green re-run does');
  // Equal timestamps (labels in the same second): the higher run id is newer, in any listing order.
  const same = '2026-11-12T05:00:00Z';
  for (const order of [[6, 7], [7, 6]]) {
    const runs = order.map(id => w({ id, created_at: same }));
    assert.equal(ciCheck(at(runs, { 6: [j({ run_id: 6 })], 7: [j({ run_id: 7, conclusion: 'failure' })] }), A).state, 'FAIL', `#719: run 7 decides (listed ${order})`);
  }
  assert.equal(checkSource({ LA_LANH_CHECK_SOURCE: 'ci' }), 'ci');
  // L116 (#1294): with no setting a hand-run check is CI mode, like the auto loop; local needs an explicit word.
  assert.equal(checkSource({}), 'ci');
  assert.equal(checkSource({ LA_LANH_CHECK_SOURCE: 'local' }), 'local');
  assert.equal(checkSource({ LA_LANH_CHECK_SOURCE: 'anything-else' }), 'ci');
});

test('L116 (#1294): a hand-run collab-check needs --clone or an explicit --local before it can use the Mac', () => {
  const held = { pr: 5 };
  assert.match(cliMode(['--pr', '5'], {}, held).error ?? '', /--local/, 'no flag: refused, never a silent local run');
  assert.equal(cliMode(['--pr', '5', '--clone'], {}, held).source, 'ci', '--clone alone reads CI');
  assert.equal(cliMode(['--pr', '5', '--clone'], { LA_LANH_CHECK_SOURCE: 'ci' }, held).source, 'ci');
  assert.equal(cliMode(['--pr', '5', '--clone', '--local'], {}, held).source, 'local', '--local is the explicit way to the Mac');
  assert.equal(cliMode(['--pr', '5', '--local'], {}, held).clone, false);
  // The CLI path really takes a clone run in CI mode: the machine-busy question is never asked and nothing of the PR runs.
  const never = () => { throw new Error('nothing may run on the Mac in CI mode'); };
  const gh = { ...fakeGh({ pr: pr() }), comment: () => {} };
  const ci = () => ({ state: 'PASS', conclusion: 'success', url: 'https://github.com/x/actions/runs/1', base: BASE });
  const result = runCheckInClone(7, { gh, run: (cmd, args) => (args[0] === 'rev-parse' ? A : ''), group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: cliMode(['--pr', '7', '--clone'], {}, { pr: 7 }).source, ci });
  assert.equal(result.status, 'PASS');
});

test('L116 (coordinator 20.12): a hand-run check for a PR the tick is not holding integration for is refused unless --manual-override', () => {
  // No reservation, or another PR's: refused with the reason, for --clone and --local alike.
  for (const reservation of [null, { pr: 9 }]) {
    for (const flag of ['--clone', '--local']) {
      const r = cliMode(['--pr', '5', flag], {}, reservation);
      assert.match(r.error ?? '', /vòng tự động lấy lượt/, `${flag} with ${JSON.stringify(reservation)}: refused`);
      assert.equal(r.source, undefined, 'a refusal never names a way to run');
    }
  }
  assert.match(cliMode(['--pr', '5', '--clone'], {}, { pr: 9 }).error, /#9/, 'names the PR integration is held for');
  // The tick's own PR may be run by hand; the explicit override goes through for any PR.
  assert.equal(cliMode(['--pr', '5', '--clone'], {}, { pr: 5 }).source, 'ci');
  assert.equal(cliMode(['--pr', '5', '--clone', '--manual-override'], {}, null).source, 'ci');
  assert.equal(cliMode(['--pr', '5', '--clone', '--manual-override'], {}, { pr: 9 }).clone, true);
  assert.equal(cliMode(['--pr', '5', '--local', '--manual-override'], {}, null).source, 'local');
  // The tick itself never goes through cliMode: it calls runCheckInClone, so the loop is unaffected.
  assert.equal(typeof runCheckInClone, 'function');
});

test('L116 (Codex #1307): both rollback notes say LA_LANH_CHECK_SOURCE=local, never "delete the ci line"', () => {
  // The default is CI now (checkSource({}) === 'ci'), so removing the line keeps CI mode; only `local` goes back.
  assert.equal(checkSource({}), 'ci');
  for (const file of ['../docs/operations/collab-auto-loop-plan.md', '../docs/operations/2026-11-12-spec-cong-nghiem-thu-va-cach-ly.md']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.match(text, /LA_LANH_CHECK_SOURCE=local/, `${file} names the local rollback`);
    assert.doesNotMatch(text, /Bỏ dòng env đó thì quay về cách cũ|\*\*Quay lui\*\*: xoá dòng đó\./, `${file} no longer says deleting the ci line rolls back`);
  }
});

test('Codex #443 r1: a check job of another workflow never passes a head whose pr-check failed', () => {
  const calls = [];
  const gh = { json: args => {
    calls.push(args[1]);
    if (args[1].includes('/actions/workflows/')) return { workflow_runs: [
      { id: 9, path: '.github/workflows/other.yml', head_sha: A, status: 'completed', created_at: '2026-11-12T03:00:00Z' },
      { id: 1, path: '.github/workflows/pr-check.yml', head_sha: A, status: 'completed', created_at: '2026-11-12T01:00:00Z' },
    ] };
    if (args[1].includes('/actions/runs/1/')) return { jobs: [
      { name: 'check', run_id: 1, head_sha: A, status: 'completed', conclusion: 'failure' },
      { name: 'check', run_id: 9, head_sha: A, status: 'completed', conclusion: 'success' },
    ] };
    return { jobs: [{ name: 'check', run_id: 9, head_sha: A, status: 'completed', conclusion: 'success' }] };
  } };
  const result = ciCheck(gh, A);
  assert.equal(result.state, 'FAIL');
  assert.equal(result.conclusion, 'failure');
  assert.match(calls[0], /\/actions\/workflows\/pr-check\.yml\/runs\?head_sha=a{40}/, 'runs are looked up through the pr-check workflow file');
  assert.ok(!calls.some(c => c.includes('check-runs')), 'check names are never trusted on their own');
  assert.ok(!calls.some(c => c.includes('/runs/9/')), 'the other workflow is never read');
});

test('Codex #443 r1: CI mode keeps only the metadata preflight and never starts uv on PR files', () => {
  const never = () => { throw new Error('ruff/mypy must not run on the Mac in CI mode'); };
  const py = pr({ files: [{ path: 'apps/api/app/x.py', additions: 1, deletions: 0 }] });
  assert.equal(clonePreflight('ci', { spawn: never, exists: () => true })(py, '/clone', () => 60000).status, 'PASS');
  const bad = clonePreflight('ci', { spawn: never, exists: () => true })(pr({ body: 'no gates' }), '/clone', () => 60000);
  assert.equal(bad.status, 'FAIL', 'the body template is still checked locally');
  const ran = [];
  const local = clonePreflight('local', { spawn: (cmd, args) => { ran.push([cmd, ...args].join(' ')); return { status: 0 }; }, exists: () => true })(py, '/clone', () => 60000);
  assert.equal(local.status, 'PASS');
  assert.ok(ran.some(c => c.startsWith('uv run')), 'local mode still lints the changed Python files');
});

test('#306: a direct clone check with a failing body records it, routes to claude-fix and stops retrying', () => {
  const bad = pr({ number: 306, body: 'no gates here' });
  let fetched = 0;
  const gh = { ...fakeGh({ pr: bad }), pr: () => { fetched += 1; return bad; } };
  const never = () => { throw new Error('no clone, lock or pnpm before a body fix'); };
  const first = runCheckInClone(306, { gh, run: never, group: never, busy: () => null, spawn: never });
  assert.equal(first.status, 'preflight');
  assert.ok(first.reasons.includes('PR body thiếu mức rủi ro S/M/L'));
  const turn = turnsFor([bad]).find(t => t.number === 306);
  assert.equal(turn.turn, 'claude-fix', 'held until the body changes, not claude-check');
  assert.match(turn.reason, /^preflight: /);
  const again = runCheckInClone(306, { gh, run: never, group: never, busy: () => null, spawn: never, held: { quick: never } });
  assert.equal(again.held, true, 'the recorded failure answers the second call');
  const fixed = { ...bad, body: goodBody };
  assert.equal(turnsFor([fixed])[0].turn, 'claude-check', 'an edited body clears the hold');
  preflightMod.recordPreflight(306, A, { status: 'PASS' });
});

test('fix B: a later PR on the same file waits for the earlier one', () => {
  const f = (...paths) => paths.map(path => ({ path }));
  const first = pr({ number: 10, createdAt: '2026-11-01T00:00:00Z', files: f('scripts/a.mjs', 'docs/x.md') });
  const second = pr({ number: 11, createdAt: '2026-11-02T00:00:00Z', files: f('scripts/a.mjs') });
  const other = pr({ number: 12, createdAt: '2026-11-03T00:00:00Z', files: f('scripts/b.mjs') });
  const draft = pr({ number: 9, createdAt: '2026-10-01T00:00:00Z', isDraft: true, files: f('scripts/b.mjs') });
  const stacked = pr({ number: 8, createdAt: '2026-10-01T00:00:00Z', baseRefName: 'feat/base', files: f('docs/x.md') });
  const turns = Object.fromEntries(turnsFor([first, second, other, draft, stacked]).map(t => [t.number, t]));
  assert.equal(turns[10].turn, 'claude-check', 'the earliest PR goes first');
  assert.equal(turns[11].turn, 'hold');
  assert.equal(turns[11].reason, 'chờ PR #10 cùng file');
  assert.equal(turns[12].turn, 'claude-check', 'a draft or a PR stacked off integration holds nothing');
  assert.equal(fileBlocker(second, [second]), null);
});

test('fix C: the plan lists committed PRs with new copy or a clarity-ratchet change as "cần duyệt câu"', () => {
  assert.deepEqual(copyReview(['apps/api/app/domains/content/daily.py', 'apps/api/tests/content/test_daily.py', 'scripts/x.mjs']), { copy: ['apps/api/app/domains/content/daily.py'], ratchet: [] });
  assert.deepEqual(copyReview(['apps/api/scripts/content_clarity_exceptions.json']), { copy: [], ratchet: ['apps/api/scripts/content_clarity_exceptions.json'] });
  assert.equal(copyReview(['scripts/collab-plan.mjs']), null);
  // #229: reading content outside content/ also needs owner review.
  for (const f of ['apps/api/app/domains/tarot/action_copy.py', 'apps/api/app/domains/relationships/knowledge.py', 'apps/api/app/domains/readings/voice.py']) {
    assert.deepEqual(copyReview([f]), { copy: [f], ratchet: [] }, f);
  }
  assert.equal(copyReview(['apps/api/app/domains/relationships/service.py']), null);
  const turns = turnsFor([
    pr({ number: 31, createdAt: '2026-11-01T00:00:00Z', files: [{ path: 'apps/api/app/domains/content/daily.py' }] }),
    pr({ number: 32, createdAt: '2026-11-02T00:00:00Z', files: [{ path: 'apps/api/scripts/content_clarity_baseline.json' }] }),
    pr({ number: 33, createdAt: '2026-11-03T00:00:00Z', files: [{ path: 'scripts/x.mjs' }] }),
  ]);
  const body = renderPlan({ date: '2026-11-04', hour: 8, minute: 50 }, turns, { codexLeft: 10 });
  assert.match(body, /#31 \*\*cần duyệt câu\*\*: câu mới ở `apps\/api\/app\/domains\/content\/daily\.py`\./);
  assert.match(body, /#32 \*\*cần duyệt câu\*\*: clarity ratchet có thể tăng \(`content_clarity_baseline\.json`\)\./);
  assert.doesNotMatch(body, /#33 \*\*cần duyệt câu/);
  assert.doesNotThrow(() => trust.assertAgentBody(body));
  assert.doesNotMatch(renderPlan({ date: '2026-11-04', hour: 8, minute: 50 }, turnsFor([pr()]), { codexLeft: 10 }), /cần duyệt câu/);
});

// L14 (retro 12.11 S25): every waiting PR was merged with integration on every tick.
test('only the front PR of the area is synced before its check; waiting PRs get no merge commit', () => {
  const date = '2026-11-16';
  const open = Array.from({ length: 3 }, (_, i) => pr({ number: 60 + i, createdAt: `2026-11-0${i + 1}T00:00:00Z` }));
  const calls = [];
  const check = (n, o) => { calls.push([n, o.sync]); return { status: 'ci-pending' }; };
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), check });
  assert.deepEqual(calls, [[60, true], [61, false], [62, false]]);
  // The front got a new head: the PRs behind it still read their CI in the same tick.
  const after = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge: () => ({}), review: () => ({ status: 'posted' }),
    check: (n, o) => { after.push([n, o.sync]); return n === 60 ? { status: 'synced' } : { status: 'ci-pending' }; } });
  assert.deepEqual(after, [[60, true], [61, false], [62, false]]);
  // The check itself: sync=false never merges integration into the branch, even when it is behind.
  const gitCalls = [];
  const run = (cmd, args) => { gitCalls.push(args.join(' ')); if (args[0] === 'merge-base') throw new Error('behind'); return args[0] === 'rev-parse' ? A : ''; };
  const never = () => { throw new Error('nothing of the PR may run on the Mac in CI mode'); };
  const gh = { ...fakeGh({ pr: pr({ headRefName: 'agent/claude/x' }) }), comment: () => {} };
  const waiting = runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'pending' }), sync: false });
  assert.equal(waiting.status, 'ci-pending');
  // #456 P1-A + L14: behind integration is a waiting PR's normal state, never a failure sent to Claude.
  const unheld = { record: () => { throw new Error('a waiting PR is not recorded as a preflight failure'); } };
  assert.match(runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'success' }), sync: false, held: unheld }).reason, /đồng bộ khi tới lượt đầu hàng/);
  const local = runCheckInClone(7, { gh, run, group: () => ({ status: 0 }), spawn: never, busy: () => null, terms: () => [], preflight: () => null, source: 'local', sync: false, held: unheld });
  assert.equal(local.status, 'waiting', JSON.stringify(local));
  // merge-base only reads; a merge, a merge commit or a push would change the branch.
  assert.ok(!gitCalls.some(c => /^merge(?!-base)\b|^-c .*merge|push/.test(c) || c.includes('auto-sync')), gitCalls.join(' | '));
  const front = runCheckInClone(7, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'pending' }), sync: true });
  assert.equal(front.status, 'synced', 'the front PR behind integration is merged and pushed');
});

// Incident 18.11.2026 (Codex run 23): the front reserves integration before it is synced; a
// reserved PR stays the front (the only PR synced) until it merges or leaves the queue.
test('reservation: the front reserves before its sync, a reserved PR stays the only one synced, and leaving the queue releases it', () => {
  const date = '2026-11-16';
  const open = Array.from({ length: 3 }, (_, i) => pr({ number: 60 + i, createdAt: `2026-11-0${i + 1}T00:00:00Z` }));
  const fake = (start = null) => {
    let held = start;
    const log = [];
    return {
      log,
      reservations: {
        active: () => held,
        reserve: (n, head) => { log.push(['reserve', n]); held = { pr: n, head, expiresAtMs: Date.now() + 3600000 }; return { reservation: held }; },
        follow: (n, head) => { log.push(['follow', n, head]); held = { ...held, head }; return held; },
        release: (n, why) => { log.push(['release', n, why]); held = null; return true; },
      },
    };
  };
  // No reservation: the front (60) reserves first, then it alone is synced.
  const a = fake();
  const calls = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: a.reservations,
    check: (n, o) => { calls.push([n, o.sync]); return n === 60 ? { status: 'synced', head: 'b'.repeat(40) } : { status: 'ci-pending' }; } });
  assert.deepEqual(a.log, [['reserve', 60], ['follow', 60, 'b'.repeat(40)]]);
  assert.deepEqual(calls, [[60, true], [61, false], [62, false]]);
  // 61 holds integration: it is checked first and is the only PR synced, ahead of the older 60.
  const b = fake({ pr: 61, head: open[1].headRefOid, expiresAtMs: Date.now() + 3600000 });
  const order = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: b.reservations,
    check: (n, o) => { order.push([n, o.sync]); return { status: 'ci-pending' }; } });
  assert.deepEqual(order, [[61, true], [60, false], [62, false]]);
  assert.deepEqual(b.log, []);
  // A reserved PR that is no longer open (merged elsewhere, closed) is released; the front reserves.
  const c = fake({ pr: 99, head: 'e'.repeat(40), expiresAtMs: Date.now() + 3600000 });
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: c.reservations,
    check: () => ({ status: 'ci-pending' }) });
  assert.deepEqual(c.log.slice(0, 2), [['release', 99, 'không còn trong hàng'], ['reserve', 60]]);
  // Someone else pushed to the reserved PR: its window ends.
  const d = fake({ pr: 60, head: 'f'.repeat(40), expiresAtMs: Date.now() + 3600000 });
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 35 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: d.reservations,
    check: () => ({ status: 'ci-pending' }) });
  assert.deepEqual(d.log[0], ['release', 60, 'head đổi ngoài tick']);
});

// Codex r1 on #1066 (RETRY-1): a PR whose automatic check is stopped is never checked, so it must
// not hold integration either. Holding it gave every other PR sync:false and refused their merges.
test('reservation: a PR whose auto check is stopped (RETRY-1) neither takes nor keeps the integration reservation', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const date = '2026-11-16';
  const open = Array.from({ length: 3 }, (_, i) => pr({ number: 60 + i, createdAt: `2026-11-0${i + 1}T00:00:00Z` }));
  const rounds = { stopped: n => (n === 60 ? 'ci:failure' : null), record: () => ({ rounds: 1, stopped: false, newlyStopped: false }) };
  const fake = (start = null) => {
    let held = start;
    const log = [];
    return { log, reservations: {
      active: () => held,
      reserve: (n, head) => { log.push(['reserve', n]); held = { pr: n, head, expiresAtMs: Date.now() + 3600000 }; return { reservation: held }; },
      follow: (n, head) => { log.push(['follow', n, head]); held = { ...held, head }; return held; },
      release: (n, why) => { log.push(['release', n, why]); held = null; return true; },
    } };
  };
  // No reservation: the stopped front (60) is passed over; 61 reserves and is the one synced.
  rmSync(leasePath(), { force: true });
  const a = fake();
  const calls = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: a.reservations, rounds,
    check: (n, o) => { calls.push([n, o.sync]); return { status: 'ci-pending' }; } });
  assert.deepEqual(a.log, [['reserve', 61]]);
  assert.deepEqual(calls, [[61, true], [62, false]]);
  // 60 held the reservation when its check stopped: it is released and the next PR reserves.
  rmSync(leasePath(), { force: true });
  const b = fake({ pr: 60, head: open[0].headRefOid, expiresAtMs: Date.now() + 3600000 });
  const order = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge: () => ({}), review: () => ({ status: 'posted' }), reservations: b.reservations, rounds,
    check: (n, o) => { order.push([n, o.sync]); return { status: 'ci-pending' }; } });
  assert.deepEqual(b.log, [['release', 60, 'ngắt tự thử (ci:failure)'], ['reserve', 61]]);
  assert.deepEqual(order, [[61, true], [62, false]]);
});

// L50 (incident 18.11.2026, Codex P1s on #736): the incident through the runtime callers. The real
// tick and the real runMerge: integration is reserved for a ready PR in another area while two
// ready PRs lead the active area. Only the holder is merged; the others get no merge call; the
// reservation ends with the holder's merge and the next tick merges the rest.
test('L50 runtime replay: the real tick merges only the reservation holder through the real runMerge, then frees integration', async () => {
  const { runMerge } = await import('./collab-merge.mjs');
  const reservation = await import('./collab-reservation.mjs');
  reservation._resetReservation();
  const date = '2026-11-16';
  const ready = extra => pr({ comments: [check(A), approve(A)], ...extra });
  let open = [
    ready({ number: 70, title: 'content(copy): fast one', createdAt: '2026-11-01T00:00:00Z' }),
    ready({ number: 71, title: 'content(copy): fast two', createdAt: '2026-11-02T00:00:00Z' }),
    ready({ number: 61, title: 'feat(daily): the full-check PR', createdAt: '2026-11-03T00:00:00Z' }),
  ];
  const merged = [];
  const merge = n => runMerge(n, { gh: {
    pr: () => structuredClone(open.find(p => p.number === n)),
    openPrs: () => [],
    compareFiles: () => [],
    raw: args => { if (args[0] === 'pr' && args[1] === 'merge') merged.push(Number(args[2])); return ''; },
    comment: () => {},
  } });
  assert.ok(reservation.reserve(61, A).reservation, 'integration is reserved for #61');
  // A direct merge (a driver, a person) is refused before any GitHub call.
  const direct = merge(70);
  assert.equal(direct.status, 'refused');
  assert.match(direct.reasons.join(), /#61/);
  assert.deepEqual(merged, []);
  const first = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge, review: () => ({ status: 'posted' }), check: () => ({ status: 'ci-pending' }) });
  assert.deepEqual(merged, [61], 'only the holder is merged, although #70 and #71 lead the active area');
  assert.ok(!(first.done ?? []).some(d => [70, 71].includes(d.pr) && d.merge), 'the others are not even attempted');
  assert.equal(reservation.activeReservation(), null, 'the holder merged: integration is free');
  // Next tick: #61 is gone; the fast PRs merge again.
  open = open.filter(p => p.number !== 61);
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge, review: () => ({ status: 'posted' }), check: () => ({ status: 'ci-pending' }) });
  assert.deepEqual(merged, [61, 70, 71]);
  reservation._resetReservation();
});

// Fix-forward #739 (L51): when a PR merges earlier in the tick, the front's reservation and its
// synced head record the live integration tip, not the one read before the merge.
test('#739: a reservation made after a merge in the same tick records the live tip', () => {
  const date = '2026-11-16';
  const T1 = BASE; // the tip the turns were read at (the seals of #70 are for it)
  const T2 = '2'.repeat(40);
  const open = [
    pr({ number: 70, title: 'content(copy): fast one', comments: [check(A), approve(A)], baseTipOid: T1, createdAt: '2026-11-01T00:00:00Z' }),
    pr({ number: 60, title: 'content(copy): full one', baseTipOid: T1, createdAt: '2026-11-02T00:00:00Z' }),
  ];
  const seen = [];
  let held = null;
  const reservations = {
    active: () => held,
    reserve: (n, head, o) => { seen.push(['reserve', n, o.tip]); held = { pr: n, head, tip: o.tip, expiresAtMs: Date.now() + 3600000 }; return { reservation: held }; },
    follow: (n, head, o) => { seen.push(['follow', n, o.tip]); return held; },
    release: () => true,
  };
  const gh = { ...plannedGh(open, date), pr: () => ({ ...structuredClone(open[1]), baseTipOid: T2 }) };
  tick({ gh, now: { date, hour: 11, minute: 5 }, review: () => ({ status: 'posted' }), reservations,
    merge: n => (n === 70 ? { status: 'merged' } : { status: 'refused' }),
    check: n => (n === 60 ? { status: 'synced', head: 'd'.repeat(40) } : { status: 'ci-pending' }) });
  assert.deepEqual(seen, [['reserve', 60, T2], ['follow', 60, T2]]);
});

// ---- owner 16.11.2026 (5-fix package, item 3a): one session per PR ----
const claims = await import('./collab-pr-claim.mjs');
const claimsTurn = await import('./collab-turn.mjs');
test('one session per PR: an atomic local claim; another session is refused; only the holder or a logged forced release frees it', () => {
  assert.deepEqual(claims.claimPr(901, { session: 'lane-a', branch: 'agent/claude/x' }), { ok: true, created: true });
  assert.deepEqual(claims.claimPr(901, { session: 'lane-a' }), { ok: true, created: false }, 'the holder may claim again');
  const other = claims.claimPr(901, { session: 'lane-b' });
  assert.deepEqual([other.ok, other.reason, other.holder], [false, 'claimed', 'lane-a']);
  assert.equal(claims.claimPr(902, { session: 'x' }).reason, 'session-id', 'an id too short to be a session is refused');
  assert.deepEqual([claims.mayTouch(901, 'lane-a').ok, claims.mayTouch(901, 'lane-b').ok, claims.mayTouch(901).ok], [true, false, false], 'the machine never holds a claim');
  assert.equal(claims.releasePr(901, { session: 'lane-b' }).reason, 'not-holder');
  assert.equal(claims.releasePr(901, { session: 'lane-b', force: '  ' }).reason, 'not-holder', 'a forced release needs a reason');
  assert.equal(claims.releasePr(901, { session: 'lane-b', force: ' '.repeat(301) }).reason, 'not-holder', 'blank words past the cap are no reason (Codex on #1015)');
  assert.deepEqual(claims.releasePr(901, { session: 'lane-b', force: 'lane-a stopped; owner asked' }), { ok: true, released: true });
  assert.match(readFileSync(join(claims.claimDir(), 'releases.jsonl'), 'utf8'), /"pr":901,"holder":"lane-a","by":"lane-b","reason":"lane-a stopped; owner asked"/);
  assert.equal(claims.readClaim(901), null);
  writeFileSync(join(claims.claimDir(), 'pr-903.json'), '{"pr": 903,');
  assert.deepEqual(claims.mayTouch(903, 'lane-a'), { ok: false, reason: 'claim-unreadable' }, 'an unreadable claim holds');
  unlinkSync(join(claims.claimDir(), 'pr-903.json'));
});

test('one session per PR, Codex r1 on #597: a late release or prune never removes a claim another session took; prune needs GitHub to confirm the PR closed', () => {
  // A claims; B takes the PR after a logged forced release; A's late release must not remove B's claim.
  claims.claimPr(951, { session: 'lane-a' });
  claims.releasePr(951, { session: 'lane-c', force: 'lane-a gone (test)' });
  claims.claimPr(951, { session: 'lane-b' });
  assert.equal(claims.releasePr(951, { session: 'lane-a' }).reason, 'not-holder');
  assert.equal(claims.readClaim(951).session, 'lane-b');
  // Absent from an open list is not proof: an older list must not drop a claim made just now.
  claims.claimPr(952, { session: 'lane-a' });
  assert.deepEqual(claims.pruneClaims([], { closed: () => false }), [], 'not confirmed closed: kept');
  assert.deepEqual(claims.pruneClaims([], { closed: () => { throw new Error('gh: timeout'); } }), [], 'a failed read keeps it');
  assert.equal(claims.readClaim(952).session, 'lane-a');
  // Replaced while GitHub was being asked: the new incarnation stays.
  const replaced = claims.pruneClaims([951], { closed: n => { if (n === 952) { claims.releasePr(952, { session: 'lane-a' }); claims.claimPr(952, { session: 'lane-b' }); } return true; } });
  assert.deepEqual(replaced, []);
  assert.equal(claims.readClaim(952).session, 'lane-b');
  assert.deepEqual(claims.pruneClaims([951], { closed: () => true }), [952], 'confirmed closed: dropped');
  assert.equal(claims.readClaim(951).session, 'lane-b', 'a PR still open keeps its claim');
  // While a claim change or a sync holds the PR lock, nobody else claims it.
  assert.equal(claims.withPrLock(953, () => claims.claimPr(953, { session: 'lane-b', waitMs: 0 }).reason), 'claim-busy');
  assert.equal(claims.readClaim(953), null);
  claims.releasePr(951, { session: 'lane-b' });
});

// L91 (28.11.2026): claims of sessions that had ended held #947 (no review for 15 hours), #952 and
// #904 all day, and #951 is an issue, so every tick failed to read it as a PR. The coordinator freed
// them by hand. The tick now frees an abandoned claim itself, and still never on a failed read.
test('L91: the tick releases an abandoned claim (an issue number, or 3 hours with no commit or comment of its session); a failed read or a renewal keeps it', () => {
  const t0 = new Date('2026-11-28T04:23:00Z');
  const at = h => new Date(t0.getTime() + h * 3600000);
  const logs = [];
  const log = line => logs.push(line);
  const releases = () => readFileSync(join(claims.claimDir(), 'releases.jsonl'), 'utf8');
  // A number that is an issue: gh pr view fails on it, so "closed" never confirms; the issues API does.
  claims.claimPr(961, { session: 'lane-b', now: t0 });
  const notResolved = () => { throw new Error('GraphQL: Could not resolve to a PullRequest with the number of 961'); };
  assert.deepEqual(claims.pruneClaims([], { closed: notResolved, notPr: () => { throw new Error('gh: timeout'); }, now: at(1) }), [], 'a failed read keeps it');
  assert.deepEqual(claims.pruneClaims([], { closed: notResolved, notPr: () => false, now: at(1) }), [], 'a PR that is not in the open list yet keeps it');
  assert.deepEqual(claims.pruneClaims([], { closed: notResolved, notPr: n => n === 961, now: at(1), log }), [961]);
  assert.match(releases(), /"pr":961,"holder":"lane-b","by":"tick","reason":"số này không phải PR \(issue\)"/);
  // An open PR: age alone frees nothing; GitHub must confirm no activity of the session since.
  claims.claimPr(962, { session: 'review-698', now: t0 });
  const seen = [];
  const idle = (n, o) => { seen.push([n, o.session, o.since]); return false; };
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: idle, now: at(2.9) }), [], 'under 3 hours: kept, not even asked');
  assert.deepEqual(seen, []);
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: () => true, now: at(4) }), [], 'a new commit or comment: kept');
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: () => { throw new Error('gh: 502'); }, now: at(4) }), [], 'a failed read: kept');
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: () => null, now: at(4) }), [], 'no clear answer: kept');
  // The holder renews by claiming again; the prune counts from the renewal.
  assert.deepEqual(claims.claimPr(962, { session: 'review-698', now: at(3) }), { ok: true, created: false });
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: idle, now: at(4) }), [], 'renewed an hour ago: kept');
  // Renewed while GitHub was being asked: the renewal stays.
  const renewing = () => { claims.claimPr(962, { session: 'review-698', now: at(6.5) }); return false; };
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: renewing, now: at(6.5) }), []);
  assert.equal(claims.readClaim(962).session, 'review-698');
  assert.deepEqual(claims.pruneClaims([962], { closed: () => true, activity: idle, now: at(10), log }), [962]);
  assert.deepEqual(seen.at(-1), [962, 'review-698', at(6.5).getTime()]);
  assert.equal(claims.readClaim(962), null);
  assert.match(releases(), /"pr":962,"holder":"review-698","by":"tick","reason":"giữ quá 3 giờ/);
  assert.deepEqual(logs.map(l => l.replace(/:.*/, '')), ['claim on #961 (lane-b) released', 'claim on #962 (review-698) released']);
  // The GitHub reads the tick uses: only a clean answer counts.
  const head = 'c'.repeat(40);
  const ghOf = answers => ({ raw: args => { const key = args[1]; if (!(key in answers)) throw new Error(`unexpected ${key}`); return answers[key]; } });
  const issue = `repos/${trust.repo}/issues/961`;
  const commit = `repos/${trust.repo}/commits/${head}`;
  assert.equal(claims.claimReads(ghOf({ [issue]: 'true\n' }), []).notPr(961), true);
  assert.equal(claims.claimReads(ghOf({ [issue]: 'false\n' }), []).notPr(961), false);
  assert.throws(() => claims.claimReads(ghOf({ [issue]: '' }), []).notPr(961));
  assert.throws(() => claims.claimReads({}, []).notPr(961), /no gh/);
  const since = at(0).getTime();
  const open = [{ number: 962, headRefOid: head, comments: [{ createdAt: at(1).toISOString(), body: 'Author check: PASS' }] }];
  assert.equal(claims.claimReads(ghOf({ [commit]: at(-1).toISOString() }), open).activity(962, { since, session: 'review-698' }), false, 'an old head and a machine comment are no sign of the session');
  assert.equal(claims.claimReads(ghOf({ [commit]: at(1).toISOString() }), open).activity(962, { since, session: 'review-698' }), true, 'a commit after the claim');
  const named = [{ ...open[0], comments: [{ authorAssociation: 'OWNER', createdAt: at(1).toISOString(), body: 'Bàn giao (review-698): còn sửa' }] }];
  assert.equal(claims.claimReads(ghOf({}), named).activity(962, { since, session: 'review-698' }), true, 'a comment naming the session');
  // Codex r1 on #986: the repo is public. A comment by anyone else, or a machine comment that quotes
  // the id, is no sign of the session, so neither keeps an abandoned claim.
  const old = ghOf({ [commit]: at(-1).toISOString() });
  const withComment = c => [{ ...open[0], comments: [{ createdAt: at(1).toISOString(), ...c }] }];
  const idleFor = prs => claims.claimReads(old, prs).activity(962, { since, session: 'review-698' });
  assert.equal(idleFor(withComment({ authorAssociation: 'NONE', body: 'review-698' })), false, 'an outsider naming the session');
  assert.equal(idleFor(withComment({ authorAssociation: 'CONTRIBUTOR', body: 'Bàn giao (review-698): còn sửa' })), false, 'only the owner account counts');
  assert.equal(idleFor(withComment({ body: 'Bàn giao (review-698): còn sửa' })), false, 'no author association: not trusted');
  assert.equal(idleFor(withComment({ authorAssociation: 'OWNER', body: `Review verdict: REQUEST_CHANGES @ ${head}\n\nAn outsider posting 'review-698' ...` })), false, 'a machine verdict quoting the id');
  assert.equal(idleFor(withComment({ authorAssociation: 'OWNER', body: `Reviewer: Codex\nfindings name review-698\n${trust.verdictSeal({ head, p2: 0 })}` })), false, 'a sealed auto review quoting the id');
  assert.equal(idleFor(withComment({ authorAssociation: 'OWNER', body: `Author check: FAIL @ ${head}\n\nlog: review-698` })), false, 'a machine author check quoting the id');
  assert.throws(() => claims.claimReads(ghOf({ [commit]: 'null' }), open).activity(962, { since, session: 'review-698' }), /unreadable/);
  assert.throws(() => claims.claimReads(ghOf({}), []).activity(962, { since, session: 'review-698' }), /not read/);
});

test('L91: a tick frees the claim on an issue number and an idle claim on an open PR, and logs why', () => {
  const date = '2026-11-28';
  const old = new Date(Date.now() - 4 * 3600000);
  const open = [pr({ number: 963, createdAt: '2026-11-27T00:00:00Z' }), pr({ number: 964, createdAt: '2026-11-27T01:00:00Z' })];
  claims.claimPr(965, { session: 'lane-b', now: old });
  claims.claimPr(963, { session: 'review-698', now: old });
  claims.claimPr(964, { session: 'lane-live', now: old });
  claims.claimPr(964, { session: 'lane-live' });
  try {
    const base = plannedGh(open, date);
    const gh = { ...base,
      pr: n => { if (n === 965) throw new Error('GraphQL: Could not resolve to a PullRequest with the number of 965'); return base.pr(n); },
      raw: (args, input) => {
        if (args[0] === 'api' && args[1] === `repos/${trust.repo}/issues/965`) return 'true\n';
        if (args[0] === 'api' && args[1] === `repos/${trust.repo}/commits/${A}`) return new Date(old.getTime() - 3600000).toISOString();
        return base.raw(args, input);
      } };
    const logs = [];
    tick({ gh, now: { date, hour: 21, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), check: () => ({ status: 'ci-pending' }), log: line => logs.push(line) });
    assert.equal(claims.readClaim(965), null, 'an issue number is not a PR to hold');
    assert.equal(claims.readClaim(963), null, 'four hours with no commit or comment of its session');
    assert.equal(claims.readClaim(964).session, 'lane-live', 'a renewed claim stays');
    assert.ok(logs.some(l => /claim on #965 \(lane-b\) released: số này không phải PR/.test(l)), logs.join('\n'));
    assert.ok(logs.some(l => /claim on #963 \(review-698\) released: giữ quá 3 giờ/.test(l)), logs.join('\n'));
  } finally {
    for (const n of [963, 964, 965]) claims.releasePr(n, { session: 'test', force: 'test cleanup' });
  }
});

test('one session per PR: the machine never syncs a claimed PR, autopilot gets no item another session holds, closed PRs lose their claim', () => {
  const date = '2026-11-19';
  const open = Array.from({ length: 3 }, (_, i) => pr({ number: 360 + i, createdAt: `2026-11-0${i + 1}T00:00:00Z` }));
  claims.claimPr(360, { session: 'lane-workflow' });
  try {
    const calls = [];
    tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), check: (n, o) => { calls.push([n, o.sync]); return { status: 'ci-pending' }; } });
    assert.deepEqual(calls, [[360, false], [361, true], [362, false]], 'the claimed PR is checked at its head but never synced; the next PR is the front');
    assert.equal(claims.readClaim(360).session, 'lane-workflow');
    // The check itself: a manual or tick run never syncs a PR another session holds.
    const run = (cmd, args) => { if (args[0] === 'merge-base') throw new Error('behind'); return args[0] === 'rev-parse' ? A : ''; };
    const never = () => { throw new Error('nothing of the PR may run on the Mac in CI mode'); };
    const gh = { ...fakeGh({ pr: pr({ number: 360, headRefName: 'agent/claude/x' }) }), comment: () => {} };
    const go = session => runCheckInClone(360, { gh, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'pending' }), sync: true, session });
    assert.equal(go(null).status, 'ci-pending', 'no session: a claimed PR is not synced; it waits, no failure is recorded');
    assert.equal(go('lane-other').status, 'ci-pending', 'another session: no sync');
    // Codex r1 on #597: the claim check and the whole sync run under the PR's lock; a busy lock waits.
    assert.equal(claims.withPrLock(360, () => go('lane-workflow').status), 'ci-pending', 'no sync while another holds the PR lock');
    assert.equal(go('lane-workflow').status, 'synced', 'the holding session syncs its PR');
    // Autopilot's queue: a fix item held by another session is listed apart, not handed out.
    const fix = [pr({ number: 370, comments: [check(A), requestChanges(A)] }), pr({ number: 371, comments: [check(A), requestChanges(A)] })];
    claims.claimPr(370, { session: 'lane-workflow' });
    claims.claimPr(371, { session: claimsTurn.autopilotSession });
    tick({ gh: plannedGh(fix, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: () => ({ status: 'posted' }), check: () => ({ status: 'ci-pending' }) });
    const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
    assert.deepEqual(queue.items.map(t => t.number), [371], 'autopilot keeps its own claimed item, never another session\'s');
    assert.ok(queue.claimed.some(c => c.pr === 370 && c.session === 'lane-workflow'));
  } finally {
    for (const n of [360, 370, 371]) claims.releasePr(n, { session: 'test', force: 'test cleanup' });
  }
});

test('#524: a held or conflicting older PR is not the front; the first actionable PR is synced', () => {
  const date = '2026-11-18';
  for (const older of [{ labels: [{ name: 'needs-owner' }] }, { mergeable: 'CONFLICTING' }]) {
    const open = [pr({ number: 160, createdAt: '2026-11-01T00:00:00Z', ...older }), pr({ number: 161, createdAt: '2026-11-02T00:00:00Z' }), pr({ number: 162, createdAt: '2026-11-03T00:00:00Z' })];
    const calls = [];
    tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }),
      check: (n, o) => { calls.push([n, o.sync]); return { status: 'ci-pending' }; } });
    assert.deepEqual(calls, [[161, true], [162, false]], JSON.stringify(older));
  }
});

test('after a merge in the same tick, the next PR becomes the front', () => {
  const date = '2026-11-17';
  const open = [pr({ number: 70, createdAt: '2026-11-01T00:00:00Z', comments: [check(A), approve(A)] }),
    pr({ number: 71, createdAt: '2026-11-02T00:00:00Z' }), pr({ number: 72, createdAt: '2026-11-03T00:00:00Z' })];
  const calls = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({ status: 'merged' }), review: () => ({ status: 'posted' }),
    check: (n, o) => { calls.push([n, o.sync]); return { status: 'ci-pending' }; } });
  assert.deepEqual(calls, [[71, true], [72, false]]);
  const failed = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge: () => ({ status: 'error' }), review: () => ({ status: 'posted' }),
    check: (n, o) => { failed.push([n, o.sync]); return { status: 'ci-pending' }; } });
  assert.deepEqual(failed, [[71, true], [72, false]], 'a PR waiting to merge is never synced (its approval is for its head); the next PR to check is the front');
});

test('fix E: one heavy job at a time — no new check while the lock is busy, at most checksPerTick', () => {
  const date = '2026-11-13';
  const open = Array.from({ length: 5 }, (_, i) => pr({ number: 40 + i, createdAt: `2026-11-0${i + 1}T00:00:00Z` }));
  let running = 0; let peak = 0;
  const checked = [];
  const check = n => { running++; peak = Math.max(peak, running); checked.push(n); running--; return { status: 'PASS' }; };
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), check });
  assert.equal(checked.length, checksPerTick);
  assert.equal(peak, 1, 'strictly serial');
  const busy = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 15 }, merge: () => ({}), review: () => ({ status: 'posted' }), heavyFree: () => false, check: n => { busy.push(n); return { status: 'PASS' }; } });
  assert.equal(busy.length, 1, 'a busy lock stops the drain after the scheduled check');
  const stopped = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: () => ({ status: 'posted' }), check: n => { stopped.push(n); return { status: 'busy' }; } });
  assert.equal(stopped.length, 1, 'a refused or busy check ends the drain');
  let t = 0;
  const slow = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 35 }, nowMs: () => t, merge: () => ({}), review: () => ({ status: 'posted' }), check: n => { slow.push(n); t += 61 * 60000; return { status: 'PASS' }; } });
  assert.equal(slow.length, 1, 'no new check after 60 minutes, before the 90-minute tick lock expires');
  assert.equal(heavyJobFree(() => '1 pnpm check'), false);
  assert.equal(heavyJobFree(() => null), true);
});

test('review 228 P1: the budget is read again after the preflight, and lint is bounded by it', () => {
  let t = 0;
  const gh = { ...fakeGh({ pr: pr() }), comment: () => { throw new Error('nothing posted'); } };
  const run = (cmd, args) => args[0] === 'rev-parse' ? A : '';
  const seen = [];
  const result = runCheckInClone(7, { gh, run, nowMs: () => t, group: () => ({ status: 0 }), busy: () => null, terms: () => [],
    preflight: (p, dir, left) => { seen.push(left()); t += 200 * 60000; return { status: 'PASS', reasons: [] }; },
    spawn: () => { throw new Error('pnpm check must not start past the deadline'); } });
  assert.equal(result.status, 'refused');
  assert.ok(seen[0] > 0, 'the preflight gets the remaining budget');
  const timeouts = [];
  let left = 1000;
  preflightMod.lintProblems(['app/x.py'], { cwd: '/repo', exists: () => true, left: () => left, spawn: (c, a, o) => { timeouts.push(o.timeout); left = 0; return { status: 0 }; } });
  assert.deepEqual(timeouts, [1000], 'no lint step starts after the deadline');
});

test('review 228 P2: a fork or outside PR never holds an owner PR on a shared file', () => {
  const f = (...paths) => paths.map(path => ({ path }));
  const outside = pr({ number: 20, createdAt: '2026-11-01T00:00:00Z', author: { login: 'someone-else' }, files: f('scripts/a.mjs') });
  const fork = pr({ number: 21, createdAt: '2026-11-01T00:00:01Z', isCrossRepository: true, files: f('scripts/a.mjs') });
  const mine = pr({ number: 22, createdAt: '2026-11-02T00:00:00Z', files: f('scripts/a.mjs') });
  assert.equal(fileBlocker(mine, [outside, fork, mine]), null);
  assert.equal(turnsFor([outside, fork, mine]).find(t => t.number === 22).turn, 'claude-check');
});

test('fix B fix-forward: a PR that is itself on hold never holds another PR on a shared file', () => {
  const f = (...paths) => paths.map(path => ({ path }));
  const parked = pr({ number: 127, createdAt: '2026-10-20T00:00:00Z', labels: [{ name: 'needs-owner' }], files: f('app/privacy.py') });
  const dropped = pr({ number: 130, createdAt: '2026-10-21T00:00:00Z', files: f('app/privacy.py') });
  const privacy = pr({ number: 199, createdAt: '2026-11-03T00:00:00Z', files: f('app/privacy.py') });
  const all = [parked, dropped, privacy];
  assert.equal(fileBlocker(privacy, all, { dropped: [130] }), null);
  const turns = Object.fromEntries(turnsFor(all, { dropped: [130] }).map(t => [t.number, t]));
  assert.equal(turns[199].turn, 'claude-check', 'a needs-owner or dropped PR does not hold #199');
  assert.equal(fileBlocker(privacy, all), 130, 'a blocker that can move still holds');
  const feature = pr({ number: 120, title: 'feat: noi binh yen prototype', labels: [{ name: 'area:feature' }], createdAt: '2026-10-01T00:00:00Z', files: f('app/privacy.py') });
  const priv = pr({ number: 199, title: 'fix(privacy): erasure', labels: [{ name: 'area:privacy' }], createdAt: '2026-11-03T00:00:00Z', files: f('app/privacy.py') });
  assert.equal(fileBlocker(priv, [feature, priv]), null, 'a later group never holds an earlier group');
  assert.equal(fileBlocker(feature, [feature, priv]), 199, 'the earlier group goes first on a shared file');
});

test('#575: a PR waiting on Claude never holds another on a shared file; a 7-week PR goes first in its group', () => {
  const f = (...paths) => paths.map(path => ({ path }));
  const reg = f('apps/api/app/domains/content/copy_registry.json');
  const head = n => String(n).padStart(40, '0');
  const plan = [{ name: 'ke-hoach-7-tuan' }];
  // 16.11.2026 morning: #404 had REQUEST_CHANGES at its head since 10.11, #491 was red at the author check.
  const p404 = pr({ number: 404, createdAt: '2026-11-10T00:00:00Z', headRefOid: head(404), files: reg, comments: [check(head(404)), requestChanges(head(404))] });
  const p491 = pr({ number: 491, createdAt: '2026-11-12T00:00:00Z', headRefOid: head(491), files: reg, comments: [check(head(491), 'FAIL')] });
  const p470 = pr({ number: 470, createdAt: '2026-11-11T00:00:00Z', headRefOid: head(470), files: reg, mergeable: 'CONFLICTING', comments: [] });
  const p500 = pr({ number: 500, createdAt: '2026-11-13T00:00:00Z', headRefOid: head(500), files: reg, comments: [] });
  const p505 = pr({ number: 505, createdAt: '2026-11-14T00:00:00Z', headRefOid: head(505), labels: plan, files: reg, comments: [] });
  const p503 = pr({ number: 503, createdAt: '2026-11-15T00:00:00Z', headRefOid: head(503), labels: plan, files: reg, comments: [] });
  const all = [p404, p491, p470, p500, p505, p503];
  assert.equal(fileBlocker(p505, all), null, 'REQUEST_CHANGES, a failed check or a conflict at head never holds');
  const turns = Object.fromEntries(turnsFor(all).map(t => [t.number, t]));
  assert.equal(turns[505].turn, 'claude-check');
  assert.equal(turns[503].reason, 'chờ PR #505 cùng file', 'two ready 7-week PRs: the earlier goes first');
  assert.equal(turns[500].reason, 'chờ PR #505 cùng file', 'a ready 7-week PR goes before an older ready PR of the same group');
  assert.equal(turns[404].reason, 'chờ PR #505 cùng file', 'the PR waiting on a fix now waits for the 7-week PR, then syncs and is fixed');
  // A PR that can still merge holds as before. Since R7 (21.11) the lane decides before the area.
  const ready = pr({ number: 480, createdAt: '2026-11-09T00:00:00Z', headRefOid: head(480), files: reg, comments: [check(head(480))] });
  assert.equal(fileBlocker(p505, [ready, p505]), null, 'the 7-week PR goes first inside the group');
  const ops = pr({ number: 481, title: 'ops(collab): x', labels: [{ name: 'area:ops' }], createdAt: '2026-11-16T00:00:00Z', headRefOid: head(481), files: reg, comments: [] });
  assert.equal(fileBlocker(p505, [ops, p505]), null, 'R7: an ops PR of the process lane no longer holds a 7-week PR');
  assert.equal(fileBlocker(ops, [ops, p505]), 505, 'R7: the 7-week PR goes first on the shared file');
});

test('review 16.11: inside a group an incident, then 7-week and persona-fix PRs go before an older ordinary PR on a shared file', () => {
  const reg = [{ path: 'apps/api/app/domains/content/copy_registry.json' }];
  const head = n => String(n).padStart(40, '0');
  const older = pr({ number: 701, createdAt: '2026-11-01T00:00:00Z', headRefOid: head(701), files: reg, comments: [check(head(701))] });
  const persona = pr({ number: 702, createdAt: '2026-11-10T00:00:00Z', headRefOid: head(702), labels: [{ name: 'persona-fix' }], files: reg, comments: [] });
  const incident = pr({ number: 703, createdAt: '2026-11-12T00:00:00Z', headRefOid: head(703), labels: [{ name: 'incident' }], files: reg, comments: [] });
  assert.equal(fileBlocker(persona, [older, persona]), null, 'a persona fix is not held behind an older ordinary PR');
  assert.equal(fileBlocker(older, [older, persona]), 702, 'the ordinary PR waits for it');
  assert.equal(fileBlocker(persona, [older, persona, incident]), 703, 'an incident goes first of all');
  assert.equal(fileBlocker(incident, [older, persona, incident]), null);
});

// #978 follow-up (R7: incidents and safety work go first). On a shared file the PR doing a safety
// issue, or a serious incident issue, goes first even when only the issue carries the label: the
// issue facts reach the file gate through turnsFor, so the file gate and the lane order agree.
// Missing facts and an incident marked severity:P2 grant nothing; a safety PR that cannot move
// (draft, needs-owner, not the owner's, conflicting, dropped) never holds the other one.
// Case shapes from Anti's host check of #978 (anti978-producer-20261129); this code is Claude's.
test('R7 follow-up: the item issue’s safety label puts its PR first on a shared file; missing facts, a P2 incident or a PR that cannot move change nothing', () => {
  const app = [{ path: 'apps/web/src/app/page.tsx' }];
  const head = n => String(n).padStart(40, '0');
  const safe = (extra = {}) => pr({ number: 1, createdAt: '2026-11-20T00:00:00Z', headRefOid: head(1), files: app, comments: [], body: `${goodBody}\nViệc: #1001`, ...extra });
  const plan = pr({ number: 2, createdAt: '2026-11-10T00:00:00Z', headRefOid: head(2), labels: [{ name: 'ke-hoach-7-tuan' }], files: app, comments: [] });
  const issue = labels => [{ number: 1001, title: 'việc 1001', labels: labels.map(name => ({ name })), body: '## Tiêu chí đạt\n- AC1 làm được\n' }];
  const turns = (open, opts = {}) => new Map(turnsFor(open, { disputes: {}, preflight: {}, probes: new Map(), ...opts }).map(t => [t.number, t]));
  // Without issue facts the 7-week PR goes first, as before.
  for (const [why, opts] of [['no facts', {}], ['facts unread', { issues: null }], ['issue not listed', { issues: [] }]]) {
    const t = turns([safe(), plan], opts);
    assert.equal(t.get(1).reason, 'chờ PR #2 cùng file', why);
    assert.equal(t.get(2).turn, 'claude-check', why);
  }
  // FIX-999 (L92): a P2 incident ranks 3 from the joined labels, so the PR doing a P2 incident issue
  // goes before the 7-week PR (above the plan, below safety), the same as a PR labelled incident + P2.
  // Before, its rank read only the PR's own labels and it ranked 0.
  const p2 = turns([safe(), plan], { issues: issue(['incident', 'severity:P2']) });
  assert.equal(p2.get(1).turn, 'claude-check', 'P2 incident on the issue: rank 3');
  assert.equal(p2.get(2).reason, 'chờ PR #1 cùng file', 'P2 incident on the issue: the 7-week PR waits');
  for (const labels of [['safety', 'area:ops'], ['incident']]) {
    const t = turns([safe(), plan], { issues: issue(labels) });
    assert.equal(t.get(1).turn, 'claude-check', `${labels}: the urgent PR is not held`);
    assert.equal(t.get(2).reason, 'chờ PR #1 cùng file', `${labels}: the 7-week PR waits for it`);
  }
  assert.equal(fileRank(safe(), new Map([[1001, ['safety']]])), 4);
  assert.equal(fileRank(safe()), 0);
  assert.equal(fileRank(pr({ labels: [{ name: 'safety' }] })), 4, 'a safety label on the PR itself counts');
  // A safety PR that cannot move releases the other PR.
  for (const [why, p, opts] of [
    ['draft', safe({ isDraft: true }), {}], ['needs-owner', safe({ labels: [{ name: 'needs-owner' }] }), {}], ['not the owner’s', safe({ isCrossRepository: true }), {}],
    ['conflicting', safe({ mergeable: 'CONFLICTING' }), {}], ['dropped', safe(), { dropped: [1] }],
  ]) assert.equal(turns([p, plan], { issues: issue(['safety']), ...opts }).get(2).turn, 'claude-check', why);
});

// #994 r1: on a shared file a safety PR (or the PR doing a safety issue) must not wait for an ops PR
// marked incident + severity:P2. Read through the real callers turnsFor → planList → laneWork, so the
// file gate, the plan and the lane order are checked together. Every other order stays as before:
// a P2 incident still goes before ordinary, 7-week and daily PRs on a shared file, and a safety PR
// that cannot move (needs-owner, dropped) never holds it.
test('R7 follow-up: a safety PR goes before a severity:P2 incident on a shared file through turnsFor, planList and laneWork; other orders unchanged', () => {
  const file = [{ path: 'scripts/collab-shared.mjs' }];
  const head = n => String(n).padStart(40, '0');
  const lab = names => names.map(name => ({ name }));
  const mk = (number, names, extra = {}) => pr({ number, title: `feat(web): việc ${number}`, createdAt: `2026-11-${10 + number}T00:00:00Z`, headRefOid: head(number), labels: lab(names), files: file, comments: [], ...extra });
  // The P2 PR is older and ops, so the base order puts it first: only its rank can let the other go first.
  const p2 = () => pr({ number: 2, title: 'ops(collab): sửa nhỏ', createdAt: '2026-11-01T00:00:00Z', headRefOid: head(2), labels: lab(['incident', 'severity:P2']), files: file, comments: [] });
  const safetyIssue = [{ number: 1001, title: 'việc an toàn', labels: lab(['safety']), body: '## Tiêu chí đạt\n- AC1 làm được\n' }];
  const run = (open, { issues = [], dropped = [] } = {}) => {
    const turns = turnsFor(open, { disputes: {}, preflight: {}, probes: new Map(), issues, dropped });
    const list = planList({ gh: {}, turns, prs: open, comments: [], date: '2026-11-29', issues: () => issues });
    const lanes = laneWork({ live: turns.filter(t => t.turn !== 'hold'), prs: open, incidentKeys: new Set(list.incidents.map(u => u.key)) });
    return { turn: new Map(turns.map(t => [t.number, t])), incidents: list.incidents.map(u => u.key), work: lanes.work.map(t => t.number), lane: lanes.work.map(lanes.lane) };
  };
  for (const [why, first, issues] of [
    ['safety label on the PR', mk(1, ['safety']), []],
    ['safety label on its item issue', mk(1, [], { body: `${goodBody}\nViệc: #1001` }), safetyIssue],
    ['serious incident', mk(1, ['incident']), []],
  ]) {
    const r = run([first, p2()], { issues });
    assert.equal(r.turn.get(1).turn, 'claude-check', `${why}: not held`);
    assert.equal(r.turn.get(2).reason, 'chờ PR #1 cùng file', `${why}: the P2 incident waits`);
    assert.deepEqual(r.work, [1], why);
    assert.deepEqual(r.lane, ['incident'], why);
    assert.ok(r.incidents.some(k => k === 'pr:1' || k === 'item:1001'), `${why}: the plan puts it first`);
    assert.ok(!r.incidents.includes('pr:2'), `${why}: a P2 incident is not first-in-line work`);
  }
  // Unchanged: a P2 incident still goes first against ordinary, 7-week and daily PRs.
  for (const names of [[], ['ke-hoach-7-tuan'], ['daily-lane']]) {
    const r = run([mk(1, names), p2()]);
    assert.equal(r.turn.get(1).reason, 'chờ PR #2 cùng file', `${names}: waits for the P2 incident as before`);
    assert.deepEqual(r.work, [2], `${names}`);
  }
  // Unchanged: a safety PR that cannot move releases the P2 incident.
  for (const [why, first, opts] of [['needs-owner', mk(1, ['safety', 'needs-owner']), {}], ['dropped', mk(1, ['safety']), { dropped: [1] }]]) {
    const r = run([first, p2()], opts);
    assert.equal(r.turn.get(2).turn, 'claude-check', why);
    assert.deepEqual(r.work, [2], why);
  }
  // Drain (15+ open PRs): the safety PR still goes first and apart; the P2 incident is not urgent.
  const others = Array.from({ length: 15 }, (_, i) => pr({ number: 100 + i, title: `feat(web): khác ${i}`, headRefOid: head(100 + i), files: [{ path: `apps/web/src/other-${i}.tsx` }], comments: [] }));
  const r = run([mk(1, ['safety']), p2(), ...others]);
  assert.equal(r.turn.get(2).reason, 'chờ PR #1 cùng file');
  assert.deepEqual(r.incidents, ['pr:1']);
  assert.equal(r.lane[0], 'incident');
  assert.equal(r.work[0], 1);
  assert.equal(fileRank(mk(1, ['safety'])) > fileRank(p2()), true, 'rank: safety above a P2 incident');
  assert.equal(fileRank(p2()) > fileRank(mk(1, ['ke-hoach-7-tuan'])), true, 'rank: a P2 incident still above the 7-week plan');
});

test('R7 follow-up: laneWork puts a PR labelled safety or serious incident in the incident lane by its own labels; a P2 incident stays in the process lane', () => {
  const t = (number, turn = 'claude-check') => ({ number, turn, area: 'content', key: `pr:${number}` });
  const prs = [{ number: 2, labels: [{ name: 'ke-hoach-7-tuan' }] }, { number: 1, labels: [{ name: 'safety' }] }, { number: 3, labels: [{ name: 'incident' }] },
    { number: 4, labels: [{ name: 'incident' }, { name: 'severity:P2' }] }];
  const plan = laneWork({ live: [t(4), t(2), t(1), t(3)], prs });
  assert.deepEqual(plan.work.map(x => x.number), [1, 3, 2, 4]);
  assert.deepEqual(plan.work.map(plan.lane), ['incident', 'incident', 'plan7w', 'process']);
});

// #996 (L92): urgency reads a PR's labels and its item issue's labels together, the way workUnits does.
// Before, the file gate (fileRank, urgentItems) and the lanes (laneWork) read each side alone, so a PR
// labelled `incident` doing an issue marked incident + severity:P2 counted as a serious incident: it held
// a safety PR on a shared file and took the incident lane while the plan said it was not urgent.
// Checked through the real callers turnsFor → planList → laneWork. Safety and serious work stay urgent,
// and a P2 incident keeps its place above the 7-week plan on a shared file.
test('L92: urgency reads the PR and its item issue labels together through turnsFor, planList and laneWork; safety and serious work stay urgent', () => {
  const file = [{ path: 'scripts/collab-shared.mjs' }];
  const head = n => String(n).padStart(40, '0');
  const lab = names => names.map(name => ({ name }));
  const issue = (number, names) => ({ number, title: `việc ${number}`, labels: lab(names), body: '## Tiêu chí đạt\n- AC1 làm được\n' });
  const mk = (number, names, { item, files = file } = {}) => pr({ number, title: `feat(web): việc ${number}`, createdAt: `2026-11-${10 + number}T00:00:00Z`,
    headRefOid: head(number), labels: lab(names), files, comments: [], body: item ? `${goodBody}\nViệc: #${item}` : goodBody });
  // The PR with split labels is older and ops, so the base order puts it first: only its rank can keep it in front.
  const split = (names, item = 1002) => pr({ number: 2, title: 'ops(collab): sửa nhỏ', createdAt: '2026-11-01T00:00:00Z', headRefOid: head(2), labels: lab(names),
    files: file, comments: [], body: item ? `${goodBody}\nViệc: #${item}` : goodBody });
  const run = (open, issues = []) => {
    const turns = turnsFor(open, { disputes: {}, preflight: {}, probes: new Map(), issues });
    const list = planList({ gh: {}, turns, prs: open, comments: [], date: '2026-11-29', issues: () => issues });
    const lanes = laneWork({ live: turns.filter(t => t.turn !== 'hold'), prs: open, incidentKeys: new Set(list.incidents.map(u => u.key)), issues });
    return { turn: new Map(turns.map(t => [t.number, t])), incidents: list.incidents.map(u => u.key), work: lanes.work.map(t => t.number), lane: lanes.work.map(lanes.lane) };
  };
  const p2Issue = [issue(1002, ['incident', 'severity:P2'])];
  // Severity on one side, incident on the other: a P2 incident, not urgent. The safety PR on the shared file goes first.
  for (const [why, splitPr, issues] of [
    ['PR incident, issue incident + severity:P2', split(['incident']), p2Issue],
    ['PR severity:P2, issue incident', split(['severity:P2']), [issue(1002, ['incident'])]],
  ]) {
    const r = run([mk(1, ['safety']), splitPr], issues);
    assert.equal(r.turn.get(1).turn, 'claude-check', `${why}: the safety PR is not held`);
    assert.equal(r.turn.get(2).reason, 'chờ PR #1 cùng file', `${why}: the P2 incident waits for the safety PR`);
    assert.deepEqual(r.work, [1], why);
    assert.deepEqual(r.lane, ['incident'], why);
    assert.deepEqual(r.incidents, ['pr:1'], `${why}: the plan and the lanes agree`);
    const items = new Map(issues.map(i => [i.number, i.labels]));
    assert.ok(fileRank(splitPr, items) < fileRank(mk(1, ['safety']), items), `${why}: rank below safety`);
  }
  // Lanes alone (no shared file): the P2 incident is process work, after the 7-week PR.
  const lanes = run([split(['incident']), mk(3, ['ke-hoach-7-tuan'], { files: [{ path: 'apps/web/src/other.tsx' }] })], p2Issue);
  assert.deepEqual(lanes.work, [3, 2]);
  assert.deepEqual(lanes.lane, ['plan7w', 'process']);
  // Unchanged: a P2 incident still goes before the 7-week plan on a shared file.
  const plan = run([mk(1, ['ke-hoach-7-tuan']), split(['incident'])], p2Issue);
  assert.equal(plan.turn.get(1).reason, 'chờ PR #2 cùng file', 'a P2 incident keeps its place above the 7-week plan');
  assert.deepEqual(plan.work, [2]);
  // Unchanged: safety on either side, a serious incident (no severity, or P1) and a PR with no issue stay urgent.
  for (const [why, splitPr, issues] of [
    ['PR safety, issue incident + severity:P2', split(['safety']), p2Issue],
    ['PR incident, issue incident + severity:P1', split(['incident']), [issue(1002, ['incident', 'severity:P1'])]],
    ['PR incident, issue incident', split(['incident']), [issue(1002, ['incident'])]],
    ['PR incident, issue not read', split(['incident']), []],
    ['PR incident, no issue', split(['incident'], null), []],
    ['PR unlabelled, issue safety', split([]), [issue(1002, ['safety'])]],
  ]) {
    const r = run([mk(1, ['ke-hoach-7-tuan']), splitPr], issues);
    assert.equal(r.turn.get(1).reason, 'chờ PR #2 cùng file', `${why}: the 7-week PR waits`);
    assert.deepEqual(r.work, [2], why);
    assert.deepEqual(r.lane, ['incident'], `${why}: incident lane`);
    // Safety control on the shared file: two urgent PRs keep the base order, so a real incident is not demoted.
    const both = run([mk(1, ['safety']), splitPr], issues);
    assert.equal(both.turn.get(1).reason, 'chờ PR #2 cùng file', `${why}: urgent next to a safety PR, base order kept`);
    assert.deepEqual(both.lane, ['incident'], why);
  }
});

test('L92: the tick passes the issue facts to the lanes, so a PR labelled incident doing a severity:P2 issue is not checked before the 7-week PR', () => {
  const date = '2026-11-29';
  const head = n => String(n).padStart(40, '0');
  const open = [
    pr({ number: 2, title: 'ops(collab): sửa nhỏ', createdAt: '2026-11-01T00:00:00Z', headRefOid: head(2), labels: [{ name: 'incident' }], files: [{ path: 'scripts/collab-x.mjs' }], comments: [], body: `${goodBody}\nViệc: #1002` }),
    pr({ number: 3, createdAt: '2026-11-20T00:00:00Z', headRefOid: head(3), labels: [{ name: 'ke-hoach-7-tuan' }], files: [{ path: 'apps/web/src/app/page.tsx' }], comments: [] }),
  ];
  const base = plannedGh(open, date);
  const p2 = { number: 1002, title: 'việc 1002', labels: [{ name: 'incident' }, { name: 'severity:P2' }], body: '## Tiêu chí đạt\n- AC1 làm được\n' };
  const gh = { ...base, json: args => (args[0] === 'issue' && args[1] === 'list' && args.includes('incident') ? [p2] : base.json(args)) };
  const checked = [];
  tick({ gh, now: { date, hour: 11, minute: 5 }, merge: () => ({}), check: n => { checked.push(n); return { status: 'FAIL' }; }, review: () => ({ status: 'posted' }) });
  assert.equal(checked[0], 3, 'the 7-week PR is checked first');
});

// FIX-999 (review of #999 @1495343f, L92): reading both sides together must not demote a real high
// incident, and a P2 incident keeps rank 3 whichever side carries `incident`. One rule for the plan
// (workUnits), the file gate (fileRank) and the lanes (laneWork): an incident is serious when it has
// an explicit severity:P0/P1 on the PR or its issue, or no known severity:P2..P9 at all. A missing
// severity on one side never outweighs a P2 on the other (that was the #996 bug).
test('L92: an explicit P0/P1 on either side keeps an incident urgent, and a P2 incident ranks 3 from either label side, through turnsFor, planList, laneWork', () => {
  const file = [{ path: 'scripts/collab-shared.mjs' }];
  const head = n => String(n).padStart(40, '0');
  const lab = names => names.map(name => ({ name }));
  const issue = (number, names) => ({ number, title: `việc ${number}`, labels: lab(names), body: '## Tiêu chí đạt\n- AC1 làm được\n' });
  const mk = names => pr({ number: 1, title: 'feat(web): việc 1', createdAt: '2026-11-20T00:00:00Z', headRefOid: head(1), labels: lab(names), files: file, comments: [], body: goodBody });
  // PR #2 is older and ops; only its rank can put it before a 7-week or Daily PR on the shared file.
  const split = (names, item = 1002) => pr({ number: 2, title: 'ops(collab): sửa nhỏ', createdAt: '2026-11-01T00:00:00Z', headRefOid: head(2), labels: lab(names),
    files: file, comments: [], body: item ? `${goodBody}\nViệc: #${item}` : goodBody });
  const run = (open, issues) => {
    const turns = turnsFor(open, { disputes: {}, preflight: {}, probes: new Map(), issues });
    const list = planList({ gh: {}, turns, prs: open, comments: [], date: '2026-11-30', issues: () => issues ?? [] });
    const lanes = laneWork({ live: turns.filter(t => t.turn !== 'hold'), prs: open, incidentKeys: new Set(list.incidents.map(u => u.key)), issues });
    return { turn: new Map(turns.map(t => [t.number, t])), incidents: list.incidents.map(u => u.key), work: lanes.work.map(t => t.number), lane: lanes.work.map(lanes.lane) };
  };
  const rank = (p, issues) => fileRank(p, quota.itemLabels(issues));
  // Explicit high severity wins over a known lower one, in both directions: urgent everywhere.
  for (const [why, prLabels, issueLabels] of [
    ['PR incident + P1, issue incident + P2', ['incident', 'severity:P1'], ['incident', 'severity:P2']],
    ['PR incident + P2, issue incident + P1', ['incident', 'severity:P2'], ['incident', 'severity:P1']],
    ['PR P1, issue incident + P2', ['severity:P1'], ['incident', 'severity:P2']],
    ['PR P2, issue incident + P1', ['severity:P2'], ['incident', 'severity:P1']],
    ['PR incident + P0, issue P3', ['incident', 'severity:P0'], ['severity:P3']],
  ]) {
    const issues = [issue(1002, issueLabels)];
    assert.equal(rank(split(prLabels), issues), 4, `${why}: rank 4`);
    const r = run([mk(['ke-hoach-7-tuan']), split(prLabels)], issues);
    assert.equal(r.turn.get(1).reason, 'chờ PR #2 cùng file', `${why}: the 7-week PR waits`);
    assert.deepEqual(r.lane, ['incident'], `${why}: incident lane`);
    assert.deepEqual(r.incidents, ['item:1002'], `${why}: the plan lists it first and apart`);
    // Next to a safety PR on the shared file both are urgent: the base order keeps the older one first.
    const s = run([mk(['safety']), split(prLabels)], issues);
    assert.equal(s.turn.get(1).reason, 'chờ PR #2 cùng file', `${why}: not demoted below safety`);
  }
  // A P2 incident from either label side: not urgent, rank 3, before the 7-week plan and Daily, after safety.
  for (const [why, prLabels, issueLabels] of [
    ['PR incident, issue incident + P2 (#996)', ['incident'], ['incident', 'severity:P2']],
    ['PR P2, issue incident (reverse split)', ['severity:P2'], ['incident']],
    ['PR incident, issue P2 only', ['incident'], ['severity:P2']],
    ['PR incident + P3, issue P4', ['incident', 'severity:P3'], ['severity:P4']],
    ['PR incident + unknown severity, issue P2', ['incident', 'severity:high'], ['incident', 'severity:P2']],
  ]) {
    const issues = [issue(1002, issueLabels)];
    assert.equal(rank(split(prLabels), issues), 3, `${why}: rank 3`);
    for (const other of ['ke-hoach-7-tuan', 'daily-lane']) {
      const r = run([mk([other]), split(prLabels)], issues);
      assert.equal(r.turn.get(1).reason, 'chờ PR #2 cùng file', `${why}: the ${other} PR waits for the P2 incident`);
      assert.deepEqual(r.work, [2], why);
      assert.deepEqual(r.lane, ['process'], `${why}: not the incident lane`);
      assert.deepEqual(r.incidents, [], `${why}: not an urgent plan unit`);
    }
    const s = run([mk(['safety']), split(prLabels)], issues);
    assert.equal(s.turn.get(2).reason, 'chờ PR #1 cùng file', `${why}: the P2 incident waits for safety`);
    assert.deepEqual(s.lane, ['incident'], why);
  }
  // Controls.
  // No incident anywhere: an explicit P1 alone is not an incident, rank 0, after the 7-week PR.
  assert.equal(quota.serious(lab(['severity:P1'])), false);
  assert.equal(quota.urgent(lab(['severity:P0', 'severity:P1'])), false);
  assert.equal(quota.urgentWith(lab(['severity:P1']), quota.itemLabels([issue(1002, ['severity:P1'])]), 1002), false);
  const noIncident = [issue(1002, ['severity:P1'])];
  assert.equal(rank(split(['severity:P1']), noIncident), 0);
  const n = run([mk(['ke-hoach-7-tuan']), split(['severity:P1'])], noIncident);
  assert.equal(n.turn.get(2).reason, 'chờ PR #1 cùng file', 'P1 with no incident waits for the 7-week PR');
  // Unknown severity alone fails safe: urgent.
  assert.equal(quota.serious(lab(['incident', 'severity:high'])), true);
  assert.equal(rank(split(['incident', 'severity:unknown']), [issue(1002, ['incident'])]), 4);
  // Pure helpers: the high exception and the #996 rule.
  assert.equal(quota.serious(lab(['incident', 'severity:P1', 'severity:P2'])), true);
  assert.equal(quota.serious(lab(['incident', 'severity:P2'])), false);
  assert.equal(quota.urgentWith(lab(['incident']), quota.itemLabels([issue(1002, ['incident', 'severity:P2'])]), 1002), false, '#996 stays fixed');
  // Issue read failed (null) or no issue: only the PR's labels count, as before.
  for (const issues of [null, []]) {
    assert.equal(rank(split(['incident']), issues), 4, 'PR incident, issue unread: serious by its own labels');
    assert.equal(rank(split(['incident', 'severity:P2']), issues), 3, 'PR P2 incident, issue unread: rank 3');
    assert.equal(rank(split(['severity:P2']), issues), 0, 'PR P2 only, issue unread: no incident known');
    assert.equal(rank(split(['incident', 'severity:P1']), issues), 4);
    const u = run([mk(['ke-hoach-7-tuan']), split(['incident', 'severity:P2'])], issues);
    assert.equal(u.turn.get(1).reason, 'chờ PR #2 cùng file', 'unread issue: the PR P2 incident keeps rank 3');
    assert.deepEqual(u.lane, ['process']);
  }
});

test('L92: the tick sends an explicit-P1 split incident to the incident lane from either side, and a reverse-split P2 incident keeps rank 3 over the 7-week PR', () => {
  const head = n => String(n).padStart(40, '0');
  const lab = names => names.map(name => ({ name }));
  // Each case starts clean: its own day (the tick keeps one plan per day) and no merge reservation
  // (the front PR of one case would otherwise go first in the next).
  const tickWith = (date, prLabels, issueLabels, files2, files3) => {
    reservation._resetReservation();
    const open = [
      pr({ number: 2, title: 'ops(collab): sửa nhỏ', createdAt: '2026-11-01T00:00:00Z', headRefOid: head(2), labels: lab(prLabels), files: files2, comments: [], body: `${goodBody}\nViệc: #1002` }),
      pr({ number: 3, createdAt: '2026-11-20T00:00:00Z', headRefOid: head(3), labels: lab(['ke-hoach-7-tuan']), files: files3, comments: [] }),
    ];
    const base = plannedGh(open, date);
    const facts = { number: 1002, title: 'việc 1002', labels: lab(issueLabels), body: '## Tiêu chí đạt\n- AC1 làm được\n' };
    const gh = { ...base, json: args => (args[0] === 'issue' && args[1] === 'list' && args.includes('incident') ? [facts] : base.json(args)) };
    const checked = [];
    tick({ gh, now: { date, hour: 11, minute: 5 }, merge: () => ({}), check: x => { checked.push(x); return { status: 'FAIL' }; }, review: () => ({ status: 'posted' }) });
    return checked;
  };
  const apart = [[{ path: 'scripts/collab-x.mjs' }], [{ path: 'apps/web/src/app/page.tsx' }]];
  assert.equal(tickWith('2026-11-30', ['incident', 'severity:P1'], ['incident', 'severity:P2'], ...apart)[0], 2, 'PR P1 over issue P2: incident lane first');
  assert.equal(tickWith('2026-12-01', ['incident', 'severity:P2'], ['incident', 'severity:P1'], ...apart)[0], 2, 'issue P1 over PR P2: incident lane first');
  assert.equal(tickWith('2026-12-02', ['incident'], ['incident', 'severity:P2'], ...apart)[0], 3, '#996 stays fixed: the 7-week PR first');
  const shared = [{ path: 'scripts/collab-x.mjs' }];
  const reverse = tickWith('2026-12-03', ['severity:P2'], ['incident'], shared, shared);
  assert.ok(!reverse.includes(3), 'reverse split P2 incident: the 7-week PR on the shared file waits for it');
});

test('R7 follow-up: the tick reads issue facts before the file gate, so the PR doing a safety issue is checked first', () => {
  const date = '2026-11-29';
  const app = [{ path: 'apps/web/src/app/page.tsx' }];
  const head = n => String(n).padStart(40, '0');
  const open = [
    pr({ number: 2, createdAt: '2026-11-10T00:00:00Z', headRefOid: head(2), labels: [{ name: 'ke-hoach-7-tuan' }], files: app, comments: [] }),
    pr({ number: 1, createdAt: '2026-11-20T00:00:00Z', headRefOid: head(1), files: app, comments: [], body: `${goodBody}\nViệc: #1001` }),
  ];
  const base = plannedGh(open, date);
  const safety = { number: 1001, title: 'việc 1001', labels: [{ name: 'safety' }], body: '## Tiêu chí đạt\n- AC1 làm được\n' };
  const gh = { ...base, json: args => (args[0] === 'issue' && args[1] === 'list' && args.includes('safety') ? [safety] : base.json(args)) };
  const checked = [];
  tick({ gh, now: { date, hour: 11, minute: 5 }, merge: () => ({}), check: n => { checked.push(n); return { status: 'FAIL' }; }, review: () => ({ status: 'posted' }) });
  assert.equal(checked[0], 1, 'the safety PR is checked first');
  assert.ok(!checked.includes(2), 'the 7-week PR waits for it on the shared file');
});

test('#581: each repair-waiting state releases a newer PR on a shared file, with no 7-week label involved', () => {
  const reg = [{ path: 'apps/api/app/domains/content/copy_registry.json' }];
  const head = n => String(n).padStart(40, '0');
  const newer = pr({ number: 600, createdAt: '2026-11-15T00:00:00Z', headRefOid: head(600), files: reg, comments: [] });
  const older = (n, extra) => pr({ number: n, createdAt: '2026-11-01T00:00:00Z', headRefOid: head(n), files: reg, comments: [], ...extra });
  const cases = [
    ['REQUEST_CHANGES at head', older(601, { comments: [check(head(601)), requestChanges(head(601))] }), {}],
    ['author check FAIL at head', older(602, { comments: [check(head(602), 'FAIL')] }), {}],
    ['conflict', older(603, { mergeable: 'CONFLICTING' }), {}],
    ['preflight failure at head', older(604), { preflight: { 604: { head: head(604), reasons: ['ruff: apps/api/app/x.py có lỗi'] } } }],
    ['dispute hold', older(605), { disputes: { 605: { hold: 'bất đồng đang chờ chốt' } } }],
  ];
  for (const [why, blocker, opts] of cases) {
    assert.equal(fileBlocker(newer, [blocker, newer], opts), null, why);
  }
  // The same older PR that can still merge holds the newer one, so the exemption is what releases it.
  assert.equal(fileBlocker(newer, [older(606, { comments: [check(head(606))] }), newer], {}), 606, 'a movable older PR still holds');
  assert.equal(fileBlocker(newer, [older(607), newer], {}), 607, 'an older PR waiting for its check still holds');
});

test('L63: a clean trial merge on the copy registry releases a same-file hold; a conflict, an unknown, a new head or another shared file keeps it', () => {
  const reg = 'apps/api/app/domains/content/copy_registry.json';
  const head = n => String(n).padStart(40, '0');
  const older = pr({ number: 877, createdAt: '2026-11-21T00:00:00Z', headRefOid: head(877), files: [{ path: reg }], comments: [] });
  const newer = (extra = {}) => pr({ number: 880, createdAt: '2026-11-22T00:00:00Z', headRefOid: head(880), files: [{ path: reg }], comments: [], ...extra });
  const probes = (result, pr = newer()) => new Map([[`${pr.number}@${pr.headRefOid}|877@${head(877)}`, result]]);
  assert.equal(fileBlocker(newer(), [older, newer()]), 877, 'without a trial result the hold stays');
  assert.equal(fileBlocker(newer(), [older, newer()], { probes: probes('clean') }), null, 'a clean trial merge on the registry releases it');
  assert.equal(fileBlocker(newer(), [older, newer()], { probes: probes('conflict') }), 877, 'a conflict keeps the hold');
  assert.equal(fileBlocker(newer(), [older, newer()], { probes: probes('unknown') }), 877, 'an unknown result keeps the hold');
  const pushed = newer({ headRefOid: 'f'.repeat(40) });
  assert.equal(fileBlocker(pushed, [older, pushed], { probes: probes('clean') }), 877, 'a clean result for an older head does not count');
  const both = newer({ files: [{ path: reg }, { path: 'scripts/collab-turn.mjs' }] });
  const olderBoth = pr({ ...older, files: [{ path: reg }, { path: 'scripts/collab-turn.mjs' }] });
  assert.equal(fileBlocker(both, [olderBoth, both], { probes: probes('clean', both) }), 877, 'another shared file keeps the hold');
  const code = newer({ files: [{ path: 'scripts/collab-turn.mjs' }] });
  const olderCode = pr({ ...older, files: [{ path: 'scripts/collab-turn.mjs' }] });
  assert.equal(fileBlocker(code, [olderCode, code], { probes: probes('clean', code) }), 877, 'only files on the release list are released');
  const turns = Object.fromEntries(turnsFor([older, newer()], { probes: probes('clean') }).map(t => [t.number, t]));
  assert.equal(turns[880].turn, 'claude-check', 'the released PR goes on to its own check');
  assert.equal(turns[877].turn, 'claude-check');
});

test('review 228: a deleted Python file is not linted by default', () => {
  const calls = [];
  assert.deepEqual(preflightMod.lintProblems(['app/deleted_for_test_only.py'], { cwd: '/nonexistent-la-lanh', spawn: () => { calls.push(1); return { status: 1 }; } }), []);
  assert.equal(calls.length, 0);
});

test('#158/#159: top-up is computed from the queue left after this tick merges', () => {
  const date = '2026-11-15';
  const approved = [check(A), approve(A)];
  // Two agent PRs are merge-ready when the tick starts, so WIP is full before the merges.
  const open = [1, 2].map(number => pr({ number, headRefName: `agent/claude/q${number}`, comments: approved }));
  const merged = [];
  const merge = n => { merged.push(n); open.splice(open.findIndex(p => p.number === n), 1); return { status: 'merged' }; };
  tick({ gh: plannedGh(open, date), now: { date, hour: 15, minute: 5 }, merge, check: () => ({ status: 'FAIL' }), review: () => ({}) });
  assert.deepEqual(merged, [1, 2], 'both merge-ready PRs merged in this tick');
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.equal(queue.buffer, 0, 'WIP counts the PRs still open after the merges');
  assert.equal(queue.topUp, true, 'the emptied WIP asks Claude for the next task in the same tick');
  assert.deepEqual(queue.topUpLanes, ['plan7w', 'daily'], 'every open lane has room; the process lane is paused for new tasks (owner 10.12)');
});

// BT1 step 0, Codex r1 on #978: the queue file the autopilot reads must not offer backlog work while
// 15 or more PRs are open, even when every WIP lane has room.
test('#978: with 15 open PRs the published queue offers no top-up; at 14 it does', () => {
  const date = '2026-11-29';
  // Owner-branch PRs: open, but not agent WIP, so every lane has room.
  const open = n => Array.from({ length: n }, (_, i) => pr({ number: 700 + i, headRefName: `feature/drain${i}` }));
  const run = n => { tick({ gh: plannedGh(open(n), date), now: { date, hour: 15, minute: 5 }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: () => ({}) }); return JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8')); };
  const busy = run(15);
  assert.equal(busy.topUp, false);
  assert.equal(busy.topUpCount, 0);
  assert.deepEqual(busy.topUpLanes, []);
  assert.deepEqual(Object.values(busy.lanes).map(l => l.topUp), [false, false, false]);
  assert.deepEqual(busy.drain, { on: true, open: 15, at: 15, total: 15, held: 0 });
  const calm = run(14);
  assert.equal(calm.topUp, true);
  assert.deepEqual(calm.topUpLanes, ['plan7w', 'daily']);
  assert.equal(calm.drain.on, false);
});

// ---- #253: buffer rule and flow samples on the scheduled path ----
test('#253: the persisted queue uses the WIP rule and the tick samples the flow metric', () => {
  const date = '2026-11-14';
  const one = [pr({ number: 1, headRefName: 'agent/claude/b1' })];
  tick({ gh: plannedGh(one, date), now: { date, hour: 15, minute: 5 }, merge: () => ({}), check: () => ({ status: 'FAIL' }), review: () => ({}) });
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.equal(queue.topUp, true, 'one PR in review and nothing in progress');
  assert.deepEqual(queue.topUpLanes, ['plan7w', 'daily'], 'every open lane has room; the process lane is paused for new tasks (owner 10.12)');
  assert.equal(queue.buffer, 1);
  const flow = trust.readJson(join(trust.stateDir, 'beats', `flow-${trust.vnNow().date}.json`), null);
  assert.ok(flow?.samples >= 1, 'the scheduled tick records a flow sample without any CLI read');
});

test('#253: report turns leave out PRs dropped from today\'s plan', () => {
  const date = '2026-11-14';
  const now = { date, hour: 15, minute: 5 };
  const gh = plannedGh([pr({ number: 999 })], date);
  const base = gh.json;
  gh.json = args => { const out = base(args); return Array.isArray(out) ? out : { comments: [...out.comments, { authorAssociation: 'OWNER', createdAt: `${date}T02:00:00Z`, body: 'Bỏ #999' }] }; };
  const { turns } = planTurns(gh, now);
  assert.ok(!turns.some(t => t.number === 999 && ['claude-check', 'codex-review', 'merge'].includes(t.turn)), 'a dropped PR is not actionable');
});

// ---- owner 06.11 / 12.11: the tick runs the Codex copy batch once a day ----
test('copy batch: once a day after the 08:00 auto-start, only with pending copy, inside the Codex cap and the review lock', () => {
  const date = '2026-11-20';
  const runs = [];
  const args = [];
  const at = (hour, minute, extra = {}) => tick({ gh: plannedGh(extra.open ?? [], extra.date ?? date), now: { date: extra.date ?? date, hour, minute }, merge: () => ({}), review: () => ({}),
    copyPending: () => extra.pending ?? 12, copyBatch: arg => { runs.push(`${extra.date ?? date} ${hour}:${minute}`); args.push(arg); return extra.result ?? { status: 'opened' }; } });
  const day = d => trust.readJson(trust.dayStatePath(d), {});
  at(7, 40);
  assert.deepEqual(runs, [], 'nothing before the plan opens');
  at(8, 5);
  assert.deepEqual(runs, ['2026-11-20 8:5']);
  // #949 r5: codex-copy-review.mjs counts the run before Codex starts; the tick adds nothing.
  assert.equal(day(date).codexRuns ?? 0, 0, 'the tick does not count the batch a second time');
  assert.equal(day(date).copyBatch.status, 'opened');
  assert.ok(Number.isInteger(args[0]?.epoch), 'the batch gets the round\'s lease epoch, so its count and publish are fenced');
  at(8, 15);
  at(14, 5);
  assert.equal(runs.length, 1, 'at most once per day');
  at(8, 5, { date: '2026-11-21' });
  assert.equal(runs.length, 2, 'the next day runs again');

  const empty = '2026-11-22';
  at(8, 5, { date: empty, pending: 0 });
  assert.equal(runs.length, 2, 'nothing pending outside the owner-only groups: skipped');
  assert.equal(day(empty).copyBatch, undefined, 'a skip does not use up the day');
  assert.equal(day(empty).codexRuns ?? 0, 0);

  const busy = '2026-11-23';
  at(8, 5, { date: busy, result: { status: 'busy' } });
  assert.equal(day(busy).copyBatch, undefined, 'a busy review lock retries on the next tick');
  assert.equal(day(busy).codexRuns ?? 0, 0);
  at(8, 15, { date: busy });
  assert.equal(day(busy).copyBatch.status, 'opened');
  const fencedDay = '2026-11-27';
  at(8, 5, { date: fencedDay, result: { status: 'fenced' } });
  assert.equal(day(fencedDay).copyBatch, undefined, 'a batch fenced out of the lease records nothing and retries');

  const capped = '2026-11-24';
  trust.writeJson(trust.dayStatePath(capped), { codexRuns: trust.codexDailyCap, failures: 0 });
  const before = runs.length;
  at(8, 5, { date: capped });
  assert.equal(runs.length, before, 'no batch once the Codex cap is spent');

  const stillOpen = '2026-11-25';
  at(8, 5, { date: stillOpen, open: [pr({ number: 61, headRefName: 'agent/claude/copy-batch-20261124', comments: [check(A)] })] });
  assert.equal(runs.length, before, 'yesterday\'s batch PR still open: no second batch on the same file');
  at(23, 35, { date: '2026-11-26' });
  assert.equal(runs.length, before, 'nothing from 23:35');
  // Codex #451 P2: a fork branch with the batch name must not stop the daily review.
  at(8, 5, { date: '2026-11-28', open: [pr({ number: 62, headRefName: 'agent/claude/copy-batch-x', isCrossRepository: true })] });
  assert.equal(runs.length, before + 1, 'a fork PR named like a batch does not block the batch');
});

// Fix-forward #622: the quiet red streak counts only back-to-back ticks; any tick in between breaks it.
test('#622: a quiet red streak alerts only after three back-to-back ticks; a tick that leaves another way resets it', () => {
  const date = '2027-02-03';
  trust.writeJson(trust.dayStatePath(date), { codexRuns: 0, failures: 0, copyBatch: { status: 'error', attempts: 3, reason: 'Command failed: x — ValueError: y' } });
  const said = [];
  const at = (hour, minute) => tick({ gh: plannedGh([], date), now: { date, hour, minute }, merge: () => ({}), review: () => ({}), copyPending: () => 0, alert: t => said.push(t) });
  at(12, 0);
  at(12, 10);
  at(5, 0); // leaves early (plan closed): not a quiet red tick, and it breaks the streak
  at(12, 20);
  at(12, 30);
  assert.equal(said.filter(t => /không có lỗi mới/.test(t)).length, 0, 'two back-to-back quiet ticks after the break: no alert yet');
  at(12, 40);
  assert.equal(said.filter(t => /đỏ 3 lượt liền mà không có lỗi mới/.test(t)).length, 1, 'the third back-to-back quiet tick alerts');
});

// 13.11.2026: the batch failed at 10:48 and the tick treated it as the day's batch: no retry,
// failures back to 0 on the next tick, no alert. 1 524 sentences stayed pending.
test('copy batch: a failed batch alerts, retries on later ticks without a second Codex run, and stops after the attempt limit', () => {
  const date = '2026-11-29';
  const alerts = [];
  const results = [];
  const at = (hour, minute, result) => tick({ gh: plannedGh([], date), now: { date, hour, minute }, merge: () => ({}), review: () => ({}), alert: text => alerts.push(text),
    copyPending: () => 40, copyBatch: () => { results.push(result.status); return result; } });
  const day = () => trust.readJson(trust.dayStatePath(date), {});
  at(10, 48, { status: 'error', codex: true, reason: 'Author identity unknown' });
  assert.equal(day().codexRuns ?? 0, 0, '#949 r5: the caller counted the run before Codex; the tick adds nothing');
  assert.deepEqual({ status: day().copyBatch.status, attempts: day().copyBatch.attempts, reason: day().copyBatch.reason }, { status: 'error', attempts: 1, reason: 'Author identity unknown' });
  assert.equal(alerts.length, 1, 'the first failure reaches the owner at once');
  assert.match(alerts[0], /lần 1\/3.*Author identity unknown/);
  at(10, 58, { status: 'opened', codex: false });
  assert.equal(results.length, 2, 'the next tick retries the failed batch');
  assert.equal(day().codexRuns ?? 0, 0, 'publishing saved decisions spends no Codex run');
  assert.equal(day().copyBatch.status, 'opened');
  at(11, 8, { status: 'opened', codex: true });
  assert.equal(results.length, 2, 'after a success the day is done');

  const other = '2026-11-30';
  const runs = [];
  const alerts2 = [];
  const fail = minute => tick({ gh: plannedGh([], other), now: { date: other, hour: 11, minute }, merge: () => ({}), review: () => ({}), alert: text => alerts2.push(text),
    copyPending: () => 40, copyBatch: () => { runs.push(minute); return { status: 'error', codex: false, reason: 'push rejected' }; } });
  for (const minute of [0, 10, 20, 30, 40]) fail(minute);
  assert.equal(runs.length, copyBatchAttempts, 'at most the attempt limit per day');
  const batchAlerts = alerts2.filter(text => text.startsWith('Lô duyệt câu'));
  assert.equal(batchAlerts.length, copyBatchAttempts, 'one alert per failed attempt (the generic two-failures alert may come too)');
  assert.match(batchAlerts.at(-1), /Đã hết lượt thử hôm nay/);
});

// Codex 13.11 on #480: after the last retry a quiet tick looked healthy, a failed alert was lost,
// and saved decisions could not be published once the Codex cap was spent.
test('copy batch: an unresolved error keeps the run red, a lost alert is resent, saved decisions publish past the cap', () => {
  const date = '2026-12-01';
  const alerts = [];
  let deliver = false;
  const deps = (minute, extra = {}) => ({ gh: plannedGh([], date), now: { date, hour: 12, minute }, merge: () => ({}), review: () => ({}),
    alert: text => { if (!deliver) throw new Error('gh: HTTP 502'); alerts.push(text); },
    copyPending: () => extra.pending ?? 40, copySaved: () => extra.saved ?? false, copyBatch: () => extra.result ?? { status: 'error', codex: false, reason: 'push rejected' } });
  const day = () => trust.readJson(trust.dayStatePath(date), {});
  tick(deps(0));
  assert.equal(alerts.length, 0);
  assert.equal(day().copyAlerts.length, 1, 'an alert that could not be delivered is remembered');
  deliver = true;
  tick(deps(10, { pending: 0 }));
  assert.equal(day().copyBatch.attempts, 1, 'no retry ran on this tick');
  assert.ok(alerts.some(t => t.includes('lần 1/3')), 'the lost alert is sent on the next tick');
  assert.deepEqual(day().copyAlerts, []);
  tick(deps(15));
  tick(deps(20));
  assert.equal(day().copyBatch.attempts, copyBatchAttempts);
  const quiet = tick(deps(30, { result: { status: 'opened', codex: false } }));
  assert.equal(day().copyBatch.status, 'error', 'no more attempts today');
  assert.equal(quiet.status, 'ran-with-errors', 'a quiet tick after the last retry is still red');
  assert.match(quiet.stuck ?? '', /^Lô duyệt câu chữ còn lỗi chưa xử lý \(lần 3\/3\): /, '16.11: the logged result says why the tick is red');
  // Review of 16.11: a red streak from the unresolved batch alone opens one ops-alert, with the reason.
  const alertsBefore = day().copyAlerts?.length ?? 0;
  const said = [];
  for (const m of [40, 50, 55]) tick({ ...deps(m, { result: { status: 'opened', codex: false } }), alert: text => said.push(text) });
  assert.equal(said.filter(t => /đỏ 3 lượt liền mà không có lỗi mới/.test(t)).length, 1, 'one alert at the third quiet red tick');
  assert.match(said.find(t => /đỏ 3 lượt liền/.test(t)), /Lô duyệt câu chữ còn lỗi chưa xử lý/);
  tick({ ...deps(59, { result: { status: 'opened', codex: false } }), alert: text => said.push(text) });
  assert.equal(said.filter(t => /không có lỗi mới/.test(t)).length, 1, 'once a day');
  assert.equal(day().copyAlerts?.length ?? 0, alertsBefore);

  const capped = '2026-12-02';
  trust.writeJson(trust.dayStatePath(capped), { codexRuns: trust.codexDailyCap, failures: 0 });
  const runs = [];
  const at = saved => tick({ gh: plannedGh([], capped), now: { date: capped, hour: 13, minute: 0 }, merge: () => ({}), review: () => ({}),
    copyPending: () => 40, copySaved: () => saved, copyBatch: () => { runs.push(saved); return { status: 'opened', codex: false }; } });
  at(false);
  assert.deepEqual(runs, [], 'cap spent and nothing saved: no new Codex batch');
  at(true);
  assert.deepEqual(runs, [true], 'saved decisions are published although the cap is spent');
  assert.equal(trust.readJson(trust.dayStatePath(capped), {}).codexRuns, trust.codexDailyCap, 'and spend no Codex run');
});

// Codex 13.11 on #480 (P2): a failed attempt whose alert could not be delivered, followed by a
// successful retry, delivered nothing: the success replaced the batch state that held the alert.
test('copy batch: a successful retry does not erase an alert that was not delivered yet', () => {
  const date = '2026-12-03';
  const alerts = [];
  let deliver = false;
  const at = (minute, result) => tick({ gh: plannedGh([], date), now: { date, hour: 12, minute }, merge: () => ({}), review: () => ({}),
    alert: text => { if (!deliver) throw new Error('gh: HTTP 502'); alerts.push(text); },
    copyPending: () => 40, copyBatch: () => result });
  const day = () => trust.readJson(trust.dayStatePath(date), {});
  at(0, { status: 'error', codex: true, reason: 'gh pr create failed' });
  assert.equal(alerts.length, 0);
  deliver = true;
  at(10, { status: 'opened', codex: false });
  assert.equal(day().copyBatch.status, 'opened', 'the retry succeeded');
  assert.equal(alerts.filter(t => t.startsWith('Lô duyệt câu')).length, 1, 'the failure is still reported');
  assert.match(alerts.find(t => t.startsWith('Lô duyệt câu')), /lần 1\/3.*gh pr create failed/);
  assert.deepEqual(day().copyAlerts, []);
});

test('copy batch: an owner "Duyệt" before 08:00 still waits for the 08:00 auto-start', () => {
  const date = '2026-11-27';
  const gh = plannedGh([], date);
  const base = gh.json;
  gh.json = args => { const out = base(args); return Array.isArray(out) ? out : { comments: [...out.comments, { authorAssociation: 'OWNER', createdAt: `${date}T02:10:00Z`, body: 'Duyệt' }] }; };
  const runs = [];
  const deps = (hour, minute) => ({ gh, now: { date, hour, minute }, merge: () => ({}), review: () => ({}), copyPending: () => 3, copyBatch: () => { runs.push(hour); return { status: 'no-approvals' }; } });
  assert.equal(tick(deps(7, 30)).status, 'ran', 'the plan is open early');
  assert.deepEqual(runs, []);
  tick(deps(8, 0));
  assert.deepEqual(runs, [8]);
});

// #508 (Codex 14.11): synthetic CI results; the fake check posts nothing, so only the key stops a repeat.
const ciFail = (sha, extra = {}) => owner(renderCheck({ head: sha, status: 'FAIL', date: 'x', ci: { conclusion: 'failure', url: 'u' }, ...extra }));
const green = (extra = {}) => () => ({ state: 'PASS', conclusion: 'success', url: 'u', runId: 5, attempt: 2, completedAt: '2026-11-14T03:00:00Z', ...extra });
const recheckTick = (date, open, { ci = green(), check = () => ({ status: 'PASS' }), gh = plannedGh(open, date), preflight } = {}) => {
  const checked = [];
  const result = tick({ gh, now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), ciStatus: ci, ...(preflight ? { prPreflight: preflight } : {}), check: (n, o) => { checked.push(n); return check(n, o); } });
  return { checked, result };
};
const rechecked = date => JSON.parse(readFileSync(trust.dayStatePath(date), 'utf8')).rechecked ?? [];

test('a CI FAIL that turns green on a re-run at the same head is checked again, not left in claude-fix', async () => {
  // The launchd entry hands tick() a ciStatus that reads the real pr-check job (Codex: prove the
  // production caller, not only an injected one).
  const { runTick } = await import('./collab-tick.mjs');
  const asked = [];
  const gh = { ...fakeGh({ pr: pr(), open: [] }), json: args => { asked.push(args.join(' ')); return { workflow_runs: [] }; } };
  const opts = runTick(gh, () => [], { run: given => given });
  assert.equal(typeof opts.ciStatus, 'function', 'runTick wires ciStatus');
  assert.equal(opts.ciStatus(A).state, 'pending');
  assert.ok(asked.some(a => a.includes(`pr-check.yml/runs?head_sha=${A}`)), asked.join(' | '));
  const open = [pr({ number: 160, comments: [ciFail(A)] })];
  assert.equal(prTurn(open[0]).turn, 'claude-fix');
  assert.ok(ciFailAtHead(open[0]));
  assert.deepEqual(recheckTick('2026-12-10', open).checked, [160], 'rechecked exactly once');
  assert.deepEqual(rechecked('2026-12-10'), [`160@${A}#5.2`]);
  assert.deepEqual(recheckTick('2026-12-10', open).checked, [], 'the same run and attempt never rechecks twice');
  assert.deepEqual(recheckTick('2026-12-10', open, { ci: green({ attempt: 3 }) }).checked, [160], 'a new attempt of the same run rechecks');
  assert.deepEqual(recheckTick('2026-12-11', open, { ci: green({ attempt: 3 }) }).checked, [], 'the key survives midnight');
});

// #1655 (02.01, PR #1625): each `st:` label change started a new pr-check run on the same head, so
// the recheck read its own unfinished run, flipped the label back, and never saw a green CI. The
// fake below does what GitHub did: any label edit of the PR makes the newest run unfinished.
const labelledCi = (date, number, labels) => {
  const open = [pr({ number, comments: [ciFail(A)], labels: labels.map(name => ({ name })) })];
  const world = { state: 'pending', edits: [] };
  const base = plannedGh(open, date);
  const gh = { ...base, raw: (args, input) => {
    if (args[0] === 'pr' && args[1] === 'edit' && args[2] === String(number)) {
      world.edits.push(args.join(' '));
      const next = new Set(open[0].labels.map(l => l.name));
      args.forEach((a, i) => { if (a === '--add-label') next.add(args[i + 1]); if (a === '--remove-label') next.delete(args[i + 1]); });
      open[0].labels = [...next].map(name => ({ name }));
      world.state = 'pending';
    }
    return base.raw(args, input);
  } };
  const ci = () => (world.state === 'pending' ? { state: 'pending', url: 'u' } : green(world.state === 'FAIL' ? { state: 'FAIL', conclusion: 'failure' } : {})());
  const check = () => (world.state === 'pending' ? { status: 'ci-pending' } : { status: 'PASS' });
  const step = (next = null) => { if (next) world.state = next; return recheckTick(date, open, { gh, ci, check }); };
  return { world, open, step };
};

test('#1655: a CI FAIL, then green at the same head, is rechecked without a label edit that restarts CI', () => {
  for (const [date, number, label] of [['2027-03-11', 163, 'st: cần sửa'], ['2027-03-12', 164, 'st: đang kiểm tra']]) {
    const { world, step } = labelledCi(date, number, [label]);
    assert.deepEqual(step().checked, [], 'the re-run is still going');
    assert.deepEqual(world.edits, [], 'and no label edit replaces it');
    assert.deepEqual(step('PASS').checked, [number]);
    assert.deepEqual(world.edits, [], 'no label edit between the green run and the recheck');
    assert.deepEqual(rechecked(date), [`${number}@${A}#5.2`]);
  }
});

test('#1655 controls: a really red head is labelled cần sửa once and stays claude-fix', () => {
  const { world, open, step } = labelledCi('2027-03-13', 165, ['st: đang kiểm tra']);
  assert.deepEqual(step('FAIL').checked, []);
  assert.equal(world.edits.length, 1);
  assert.deepEqual(open[0].labels.map(l => l.name), ['st: cần sửa']);
  assert.deepEqual(step().checked, [], 'the run that label edit started is unfinished');
  assert.deepEqual(step('FAIL').checked, [], 'and red again');
  assert.equal(world.edits.length, 1, 'no flip-flop');
  assert.equal(prTurn(open[0]).turn, 'claude-fix');
  assert.deepEqual(rechecked('2027-03-13'), []);
});

test('#1655 controls: holdLabel only on an author FAIL from CI, and never on a turn that became hold', () => {
  const pending = () => ({ state: 'pending', url: 'u' });
  const one = comments => { const p = pr({ number: 166, comments }); return { prs: [p], turn: ciRechecks([prTurn(p)], [p], { ci: pending })[0] }; };
  assert.equal(one([ciFail(B)]).turn.holdLabel, undefined, 'a new head waits in claude-check as before');
  assert.equal(one([ciFail(B)]).turn.turn, 'claude-check');
  assert.equal(one([check(A, 'FAIL')]).turn.holdLabel, undefined, 'a local FAIL');
  const edits = [];
  const { prs, turn } = one([ciFail(A)]);
  assert.equal(turn.holdLabel, true);
  syncStatusLabels({ raw: args => edits.push(args.join(' ')) }, prs, [{ ...turn, turn: 'hold', reason: 'owner bỏ việc này khỏi plan hôm nay' }]);
  assert.ok(edits.some(e => e.includes('--add-label st: chờ owner')), edits.join(' | '));
});

test('#508: a local FAIL, a CI still red or unfinished, an older green run and a guard hit stay in claude-fix', () => {
  const date = '2026-12-12';
  const one = comments => [pr({ number: 161, comments })];
  assert.deepEqual(recheckTick(date, one([check(A, 'FAIL')])).checked, [], 'a local FAIL stays');
  assert.deepEqual(recheckTick(date, one([ciFail(A)]), { ci: green({ state: 'FAIL', conclusion: 'failure' }) }).checked, [], 'CI still failure');
  assert.deepEqual(recheckTick(date, one([ciFail(A)]), { ci: () => ({ state: 'pending', url: 'u' }) }).checked, [], 'CI not done');
  assert.deepEqual(recheckTick(date, one([ciFail(A)]), { ci: green({ completedAt: '2026-10-01T00:00:00Z' }) }).checked, [], 'a green run older than the FAIL');
  assert.deepEqual(recheckTick(date, one([ciFail(A, { guard: ['notes/x.md:3'] })])).checked, [], 'a guard hit in the receipt');
  assert.deepEqual(recheckTick(date, one([ciFail(A)]), { ci: () => { throw new Error('network'); } }).checked, [], 'an unreadable CI changes nothing');
  assert.equal(recheckTick(date, one([ciFail(A)]), { ci: () => { throw new Error('network'); } }).result.status, 'ran', 'and never breaks the tick');
  assert.deepEqual(rechecked(date), []);
});

test('#508: a busy or failed recheck keeps no key and is retried; a head change records nothing', () => {
  const date = '2026-12-13';
  const open = [pr({ number: 162, comments: [ciFail(A)] })];
  assert.deepEqual(recheckTick(date, open, { check: () => ({ status: 'busy' }) }).checked, [162]);
  assert.deepEqual(recheckTick(date, open, { check: () => { throw new Error('network'); } }).checked, [162], 'busy is retried');
  assert.deepEqual(recheckTick(date, open, { check: () => ({ status: 'ci-pending' }) }).checked, [162], 'a throw is retried');
  assert.deepEqual(recheckTick(date, open, { check: () => ({ status: 'busy' }) }).checked, [162], 'ci-pending is retried');
  assert.deepEqual(rechecked(date), []);
  const moved = { ...plannedGh(open, date), pr: () => ({ ...structuredClone(open[0]), headRefOid: B }) };
  assert.deepEqual(recheckTick(date, open, { gh: moved }).checked, [162]);
  assert.deepEqual(rechecked(date), [], 'the head moved during the check: nothing recorded');
  assert.deepEqual(recheckTick(date, open).checked, [162]);
  assert.deepEqual(rechecked(date), [`162@${A}#5.2`]);
});

test('#508: two older REQUEST_CHANGES verdicts add a repeat note but the green re-run is still rechecked', () => {
  const date = '2026-12-14';
  const rc = owner(`Review verdict: REQUEST_CHANGES @ ${B}`);
  const open = [pr({ number: 163, comments: [rc, owner(`Review verdict: REQUEST_CHANGES @ ${B}`), ciFail(A)] })];
  const [turn] = turnsFor(open, { preflight: {} });
  assert.match(turn.reason, /lần REQUEST_CHANGES/, 'the display reason carries the repeat note');
  assert.deepEqual(recheckTick(date, open).checked, [163], 'rechecked despite the note');
  assert.equal(turn.cause, 'author-fail', 'the routing cause survives the note');
  assert.deepEqual(rechecked(date), [`163@${A}#5.2`]);
});

test('#508: a preflight FAIL on a recheck holds only that body; a body-only fix is rechecked', () => {
  const date = '2026-12-15';
  const noG1 = goodBody.replace(/^.*G1 Tài liệu:.*\n/m, '');
  const before = [pr({ number: 164, body: noG1, comments: [ciFail(A)] })];
  const pre = n => preflightMod.runPreflight(before.find(p => p.number === n));
  assert.equal(pre(164).status, 'FAIL', 'the synthetic body misses G1');
  const key = `164@${A}#5.2|body:${turnsFor(before, { preflight: {} })[0].bodyHash}`;
  assert.deepEqual(recheckTick(date, before, { preflight: pre }).checked, [], 'preflight stops before the check');
  assert.deepEqual(rechecked(date), [key], 'the key is spent for this body only');
  assert.deepEqual(recheckTick(date, before, { preflight: pre }).checked, [], 'the same body is not rechecked');
  const after = [{ ...before[0], body: goodBody }];
  const fixed = recheckTick(date, after, { preflight: n => preflightMod.runPreflight(after.find(p => p.number === n)) });
  assert.deepEqual(fixed.checked, [164], 'a body-only correction is rechecked');
  assert.deepEqual(rechecked(date), [key, `164@${A}#5.2`]);
});

// ---- L25: the tick holds a disputed PR and a timeout still needs a new check and review ----
test('L25: the tick never runs a disputed PR, and after a timeout the PR needs a new check and review at its head', async () => {
  const L25 = await import('./collab-disagree.mjs');
  const date = '2026-11-14';
  const at = (hour, minute) => Date.UTC(2026, 10, 14, hour - 7, minute);
  const open = [pr({ number: 7, comments: [check(A), owner(`Review verdict: APPROVE @ ${A}`)] })];
  const gh = plannedGh(open, date);
  try {
    const first = L25.openRound({ pr: 7, round: 1, claude: 'giữ', codex: 'bỏ', head: A, nowMs: at(15, 0) });
    L25.openRound({ id: first.id, round: 2, claude: 'giữ, có số đo', codex: 'bỏ, vì rủi ro', head: A, nowMs: at(15, 0) });
    assert.equal(L25.escalate({ id: first.id, gh, notify: () => {}, nowMs: at(15, 0) }).clock, 'started');
    assert.equal(turnsFor(open)[0].turn, 'hold', 'held by the dispute even without the label');
    assert.match(mergeGate(open[0]).reasons.join(' '), /bất đồng pr7-1/);
    const done = { merge: [], review: [], check: [] };
    const run = minute => tick({ gh, now: { date, hour: 15, minute }, settle: o => L25.settleDisputes({ ...o, notify: () => {}, nowMs: at(15, minute) }),
      merge: n => { done.merge.push(n); return { status: 'merged' }; }, review: n => { done.review.push(n); return { status: 'posted' }; }, check: n => { done.check.push(n); return { status: 'FAIL' }; } });
    run(10);
    assert.deepEqual(done, { merge: [], review: [], check: [] }, 'nothing runs on a PR while its dispute waits for the owner');
    run(31);
    assert.equal(L25.disputes().get(first.id).decided.decidedBy, 'timeout');
    assert.deepEqual(done.merge, [], 'the old APPROVE no longer counts after the decision');
    assert.deepEqual(done.check, [7], 'a new author check comes first');
    assert.ok(!mergeGate(open[0]).ok);
    // Production wiring: runTick passes no settle, so tick() falls back to settleDisputes.
    const { runTick } = await import('./collab-tick.mjs');
    assert.equal(runTick(fakeGh({ pr: pr(), open: [] }), () => [], { run: given => given }).settle, undefined, 'runTick leaves settle to the default');
    const { defaultSettle } = await import('./collab-turn.mjs');
    assert.equal(defaultSettle, L25.settleDisputes, 'the default is the real settleDisputes');
  } finally {
    rmSync(L25.disputePath, { force: true });
    rmSync(L25.logPath, { force: true });
  }
});

test('L25: after a timeout and a new PASS at the same head, the review command takes its turn and a newer APPROVE merges', async () => {
  const L25 = await import('./collab-disagree.mjs');
  const at = (hour, minute) => Date.UTC(2026, 10, 14, hour - 7, minute);
  const stamp = (hour, minute) => new Date(at(hour, minute)).toISOString();
  const state = { pr: pr({ number: 7, comments: [check(A), owner(`Review verdict: APPROVE @ ${A}`)] }) };
  const gh = fakeGh(state);
  try {
    const first = L25.openRound({ pr: 7, round: 1, claude: 'giữ', codex: 'bỏ', head: A, nowMs: at(15, 0) });
    L25.openRound({ id: first.id, round: 2, claude: 'giữ, có số đo', codex: 'bỏ, vì rủi ro', head: A, nowMs: at(15, 0) });
    L25.escalate({ id: first.id, gh, notify: () => {}, nowMs: at(15, 0) });
    L25.settleDisputes({ gh, notify: () => {}, nowMs: at(15, 31) });
    assert.equal(L25.disputes().get(first.id).decided.decidedBy, 'timeout');
    assert.equal(prTurn(state.pr).turn, 'claude-check', 'the check and APPROVE from before the decision no longer count');
    state.pr.comments.push({ ...check(A), createdAt: stamp(15, 40) });
    assert.equal(prTurn(state.pr).turn, 'codex-review', 'every caller of prTurn reads the dispute state by default');
    const result = review.runReview(7, { gh, run: fakeRun().run, readOut: () => JSON.stringify(output()), now: { date: '2026-11-14', hour: 15, minute: 45 } });
    assert.equal(result.status, 'posted', 'the review command accepts the turn the tick asked for');
    assert.ok(!mergeGate(state.pr).ok, 'no merge until the new APPROVE is newer than the decision');
    state.pr.comments.at(-1).createdAt = stamp(15, 50);
    assert.match(state.pr.comments.at(-1).body, new RegExp(`^Review verdict: APPROVE @ ${A}`));
    assert.deepEqual(mergeGate(state.pr).reasons, []);
    assert.equal(mergeGate(state.pr).ok, true);
  } finally {
    rmSync(L25.disputePath, { force: true });
    rmSync(L25.logPath, { force: true });
  }
});

// Owner 15.11.2026 ("Bắt đầu"): at least 2 of the day's items come from the 7-week plan, one list a
// day. These go through the production tick, not only collab-quota.mjs.
const w7Label = [{ name: 'ke-hoach-7-tuan' }];
const w7Issue = { number: 300, title: 'việc tuần 1', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 làm được\n' };
function w7Gh({ comments, open, issues = [w7Issue], failLabels = false }) {
  return { ...fakeGh({ pr: open[0], open }),
    json: args => {
      if (args[0] === 'issue' && args[1] === 'list') {
        if (args.includes('ke-hoach-7-tuan')) { if (failLabels) throw new Error('api down'); return issues; }
        if (args.includes('incident')) return [];
        return [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }];
      }
      if (args[0] === 'pr' && args[1] === 'list' && args.includes('merged')) return [];
      return { comments };
    },
    comment: (kind, number, body) => { trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: `${comments.date}T01:5${comments.length}:00Z`, body }); } };
}
const w7Open = () => [21, 22, 23, 24, 25].map(n => pr({ number: n, title: `ops(collab): việc ${n}` }))
  .concat([pr({ number: 31, title: 'feat(web): làm việc 300', body: `${goodBody}\nViệc: #300` }), pr({ number: 32, title: 'feat(web): nhãn', labels: w7Label })]);

test('7-week: the production tick keeps 2 seats, records the class and tags the plan', () => {
  const comments = Object.assign([], { date: '2026-12-20' });
  const r = tick({ gh: w7Gh({ comments, open: w7Open() }), now: { date: '2026-12-20', hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  assert.equal(r.status, 'plan-made');
  const d = trust.readJson(trust.dayStatePath('2026-12-20'), {});
  assert.deepEqual(d.plannedItems.filter(p => p.plan7w), [{ item: 300, plan7w: true }, { pr: 32, plan7w: true }]);
  assert.deepEqual(d.planned7wKeys, ['item:300', 'pr:32']);
  assert.deepEqual(d.quota7w, { want: 2, picked: 2, available: 2 });
  const plan = comments.at(-1).body;
  assert.equal(plan.match(/\[Kế hoạch 7 tuần\]/g).length, 2);
  assert.match(plan, /Chưa có danh sách buổi sáng/);
});

// #1418: the real day is 10–12 items; these seat-rule tests keep the old 3–5 day (collab-quota.test.mjs does too).
const tickSmall = options => tick({ planSize: { cap: 5, floor: 3 }, ...options });
test('7-week: the tick uses the morning list when it passes and re-picks when it is short', () => {
  const prep = (date, items) => ({ authorAssociation: 'OWNER', createdAt: `${date}T00:00:00Z`, body: `Kế hoạch: ...\n\n${trust.agentMarker} morning-prep date=${date} items=${items} -->` });
  const ok = Object.assign([prep('2026-12-21', 'pr:21,pr:31,pr:32')], { date: '2026-12-21' });
  tickSmall({ gh: w7Gh({ comments: ok, open: w7Open() }), now: { date: '2026-12-21', hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const d1 = trust.readJson(trust.dayStatePath('2026-12-21'), {});
  assert.equal(d1.planSource, 'prep');
  assert.deepEqual(d1.planned, [21, 31, 32]);
  const short = Object.assign([prep('2026-12-22', 'pr:21,pr:22,pr:23,pr:32')], { date: '2026-12-22' });
  tickSmall({ gh: w7Gh({ comments: short, open: w7Open() }), now: { date: '2026-12-22', hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const d2 = trust.readJson(trust.dayStatePath('2026-12-22'), {});
  assert.equal(d2.planSource, 'machine');
  assert.equal(d2.plannedItems.filter(p => p.plan7w).length, 2);
  assert.match(short.at(-1).body, /Máy chọn lại vì danh sách buổi sáng chưa đạt: chỉ có 1 việc kế hoạch 7 tuần, cần 2/);
});

test('7-week: a failed label read says the quota is unknown instead of "no 7-week work"', () => {
  const comments = Object.assign([], { date: '2026-12-23' });
  tick({ gh: w7Gh({ comments, open: w7Open(), failLabels: true }), now: { date: '2026-12-23', hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath('2026-12-23'), {});
  assert.equal(d.quota7w, null);
  assert.match(comments.at(-1).body, /Kế hoạch 7 tuần:\*\* chưa xác định được/);
});

test('7-week: "Bỏ #N" on a picked item re-picks once with the same rules; owner commands stay on the plan', () => {
  const date = '2026-12-24';
  const comments = Object.assign([], { date });
  const gh = w7Gh({ comments, open: w7Open() });
  tick({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Bỏ #21' });
  const before = comments.length;
  tick({ gh, now: { date, hour: 7, minute: 10 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.equal(d.replannedFor, 'pr:21');
  assert.ok(!d.planned.includes(21));
  assert.equal(d.plannedItems.filter(p => p.plan7w).length, 2, 'the kept seats survive the re-pick');
  assert.equal(comments.length, before + 1);
  assert.match(comments.at(-1).body, /Cập nhật plan 2026-12-24: Chọn bù sau khi bỏ #21/);
  assert.doesNotMatch(comments.at(-1).body, /daily-plan date=/, 'the update is not a new plan: earlier owner commands keep counting');
  tick({ gh, now: { date, hour: 7, minute: 20 }, merge: () => ({}), review: () => ({}) });
  assert.equal(comments.length, before + 1, 'once per drop set');
});

test('7-week: in the open plan the kept 7-week PRs are checked first, before the active area', () => {
  const date = '2026-12-25';
  const comments = Object.assign([], { date });
  const gh = w7Gh({ comments, open: w7Open() });
  tick({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt' });
  const checked = [];
  tick({ gh, now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.deepEqual(checked.slice(0, 2), [31, 32], `checked ${checked.join(',')}`);
});

// Codex r1 on #544 (3 P1, 3 P2): lifecycle cases through the production tick.
test('7-week: a picked issue-only item is worked first once Claude opens its PR', () => {
  const date = '2026-12-26';
  const comments = Object.assign([], { date });
  const issues = [{ number: 301, title: 'việc A', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 x\n' }, { number: 302, title: 'việc B', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 x\n' }];
  const ops = [21, 22, 23, 24, 25].map(n => pr({ number: n, title: `ops(collab): việc ${n}` }));
  const gh = w7Gh({ comments, open: ops, issues });
  tick({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.deepEqual(d.planned7wKeys, ['item:301', 'item:302']);
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt' });
  const later = [...ops, pr({ number: 41, title: 'feat(web): việc A', body: `${goodBody}\nViệc: #301` })];
  const checked = [];
  tick({ gh: w7Gh({ comments, open: later, issues }), now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.equal(checked[0], 41, `checked ${checked.join(',')}`);
});

test('7-week: a serious incident is planned first on both paths and worked first', () => {
  const date = '2026-12-27';
  const incident = { number: 900, title: 'sự cố', labels: [{ name: 'incident' }, { name: 'severity:P1' }], body: '## Tiêu chí đạt\n- AC1 x\n' };
  const open = [...w7Open(), pr({ number: 51, title: 'feat(web): sửa sự cố', body: `${goodBody}\nViệc: #900` })];
  const prep = { authorAssociation: 'OWNER', createdAt: `${date}T00:00:00Z`, body: `x\n\n${trust.agentMarker} morning-prep date=${date} items=pr:21,pr:22,pr:31,pr:32 -->` };
  const comments = Object.assign([prep], { date });
  const gh = { ...w7Gh({ comments, open, issues: [w7Issue] }), json: args => (args[0] === 'issue' && args[1] === 'list' ? (args.includes('incident') ? [incident] : args.includes('ke-hoach-7-tuan') ? [w7Issue] : [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }]) : { comments }) };
  tickSmall({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.equal(d.planSource, 'prep');
  assert.deepEqual(d.incidentKeys, ['item:900'], 'the morning list did not name it, it is still first');
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt' });
  const checked = [];
  tickSmall({ gh, now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.equal(checked[0], 51, `checked ${checked.join(',')}`);
});

test('7-week: a re-pick keeps a finished item, replaces only the dropped one, and retries its note', () => {
  const date = '2026-12-28';
  const comments = Object.assign([], { date });
  const gh = w7Gh({ comments, open: w7Open() });
  tickSmall({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  const before = trust.readJson(trust.dayStatePath(date), {});
  assert.equal(before.plannedKeys.length, 5);
  // pr:21 merged (gone from the open list); pr:22 dropped by the owner.
  const open = w7Open().filter(p => p.number !== 21).concat([pr({ number: 26, title: 'ops(collab): việc 26' })]);
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Bỏ #22' });
  let fail = true;
  const flaky = { ...w7Gh({ comments, open }), comment: (kind, number, body) => { if (fail) { fail = false; throw new Error('gh down'); } trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T02:0${comments.length % 10}:00Z`, body }); } };
  tickSmall({ gh: flaky, now: { date, hour: 7, minute: 10 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.ok(d.plannedKeys.includes('pr:21'), 'the finished item stays in the day');
  assert.ok(!d.plannedKeys.includes('pr:22'));
  assert.equal(d.plannedKeys.length, 5);
  assert.ok(d.replanNote, 'the undelivered note is kept');
  const posted = comments.length;
  tickSmall({ gh: flaky, now: { date, hour: 7, minute: 20 }, merge: () => ({}), review: () => ({}) });
  assert.equal(comments.length, posted + 1);
  assert.match(comments.at(-1).body, /Chọn bù sau khi bỏ #22/);
  assert.equal(trust.readJson(trust.dayStatePath(date), {}).replanNote, null);
});

// Codex r2 on #544: drops by item number hold across execution and later re-picks; held
// selections are kept; re-picks refill only the dropped seats.
test('7-week: an item dropped by number is not worked through its PR and never comes back', () => {
  const date = '2026-12-29';
  const issues = [w7Issue, { number: 301, title: 'việc 301', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 x\n' }];
  const comments = Object.assign([], { date });
  const gh = w7Gh({ comments, open: w7Open(), issues });
  tick({ gh, now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt\nBỏ #300' });
  const checked = [];
  tick({ gh, now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.ok(!checked.includes(31), `PR #31 does item #300: checked ${checked.join(',')}`);
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.ok(!d.plannedKeys.includes('item:300'));
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T02:30:00Z`, body: 'Bỏ #32' });
  tick({ gh, now: { date, hour: 8, minute: 40 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: () => ({ status: 'FAIL' }), merge: () => ({}), review: () => ({}) });
  const d2 = trust.readJson(trust.dayStatePath(date), {});
  assert.ok(!d2.plannedKeys.includes('item:300'), 'an earlier drop is not re-picked');
  assert.ok(!d2.plannedKeys.includes('pr:32'));
});

test('7-week: a re-pick keeps a held selection and refills only the dropped seat of a 3-item day', () => {
  const date = '2026-12-30';
  const prep = { authorAssociation: 'OWNER', createdAt: `${date}T00:00:00Z`, body: `x\n\n${trust.agentMarker} morning-prep date=${date} items=pr:21,pr:31,pr:32 -->` };
  const comments = Object.assign([prep], { date });
  tickSmall({ gh: w7Gh({ comments, open: w7Open() }), now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  assert.deepEqual(trust.readJson(trust.dayStatePath(date), {}).plannedKeys.length, 3);
  // #31 (item 300) is held by needs-owner now; the owner drops #21.
  const open = w7Open().map(p => (p.number === 31 ? { ...p, labels: [{ name: 'needs-owner' }] } : p));
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Bỏ #21' });
  tickSmall({ gh: w7Gh({ comments, open }), now: { date, hour: 7, minute: 10 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.equal(d.plannedKeys.length, 3, `keys ${d.plannedKeys.join(',')}`);
  assert.ok(d.plannedKeys.includes('item:300'), 'the held selection stays');
  assert.ok(!d.plannedKeys.includes('pr:21'));
});

// Codex r3 on #544: drops apply before routing and survive the PR closing; kept selections keep
// the class they had when picked.
test('7-week: dropping the only active-area item lets the next area run; the drop outlives its PR', () => {
  const date = '2026-12-31';
  const issue300 = { number: 300, title: 'việc 300', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 x\n' };
  const ops = pr({ number: 61, title: 'ops(collab): làm việc 300', body: `${goodBody}\nViệc: #300` });
  const content = pr({ number: 62, title: 'content(copy): câu mới' });
  const comments = Object.assign([], { date });
  tick({ gh: w7Gh({ comments, open: [ops, content], issues: [issue300] }), now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt\nBỏ #300' });
  const checked = [];
  tick({ gh: w7Gh({ comments, open: [ops, content], issues: [issue300] }), now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.deepEqual(checked, [62], 'the dropped ops item no longer holds the active area');
  assert.ok(trust.readJson(trust.dayStatePath(date), {}).droppedKeys.includes('item:300'));
  // PR #61 closes; item #300 is issue-only again, and a later drop must not bring it back.
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T03:00:00Z`, body: 'Bỏ #62' });
  tick({ gh: w7Gh({ comments, open: [content], issues: [issue300] }), now: { date, hour: 10, minute: 0 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: () => ({ status: 'FAIL' }), merge: () => ({}), review: () => ({}) });
  assert.ok(!trust.readJson(trust.dayStatePath(date), {}).plannedKeys.includes('item:300'));
});

test('7-week: a re-pick keeps the 7-week class a selection had when it was picked', () => {
  const date = '2027-01-01';
  const comments = Object.assign([], { date });
  tick({ gh: w7Gh({ comments, open: w7Open() }), now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  assert.ok(trust.readJson(trust.dayStatePath(date), {}).planned7wKeys.includes('pr:32'));
  // The label leaves PR #32; the owner drops an unrelated item.
  const open = w7Open().map(p => (p.number === 32 ? { ...p, labels: [] } : p));
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Bỏ #21' });
  tick({ gh: w7Gh({ comments, open }), now: { date, hour: 7, minute: 10 }, merge: () => ({}), review: () => ({}) });
  const d = trust.readJson(trust.dayStatePath(date), {});
  assert.ok(d.planned7wKeys.includes('pr:32'), 'classified at plan time');
  assert.equal(d.plannedItems.find(e => e.pr === 32)?.plan7w, true);
});

// Codex r4 on #544: an item drop holds its PR before dependency routing and in the refreshed queue.
test('7-week: a dropped item neither returns to the fix queue nor holds a PR on the same file', () => {
  const date = '2027-01-02';
  const issue300 = { number: 300, title: 'việc 300', labels: w7Label, body: '## Tiêu chí đạt\n- AC1 x\n' };
  const shared = [{ path: 'scripts/same.mjs' }];
  const ops = pr({ number: 71, title: 'ops(collab): làm việc 300', body: `${goodBody}\nViệc: #300`, mergeable: 'CONFLICTING', files: shared, createdAt: '2026-10-01T00:00:00Z' });
  const content = pr({ number: 72, title: 'content(copy): câu mới', files: shared });
  const comments = Object.assign([], { date });
  tick({ gh: w7Gh({ comments, open: [ops, content], issues: [issue300] }), now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt\nBỏ #300' });
  const checked = [];
  tick({ gh: w7Gh({ comments, open: [ops, content], issues: [issue300] }), now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.deepEqual(checked, [72], 'the content PR is not held behind the dropped PR on the same file');
  const queue = trust.readJson(join(trust.stateDir, 'claude-queue.json'), {});
  assert.ok(!(queue.items ?? []).some(t => t.number === 71), `fix queue ${JSON.stringify((queue.items ?? []).map(t => t.number))}`);
});

// Codex r5 on #544: an incident opened after the plan is worked first too.
test('7-week: a serious incident opened after the plan is worked before ops and the kept seats', () => {
  const date = '2027-01-03';
  const comments = Object.assign([], { date });
  const open = w7Open();
  tick({ gh: w7Gh({ comments, open }), now: { date, hour: 6, minute: 52 }, merge: () => ({}), review: () => ({}) });
  comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:59:30Z`, body: 'Duyệt' });
  const incident = { number: 901, title: 'sự cố mới', labels: [{ name: 'incident' }, { name: 'severity:P1' }], body: '## Tiêu chí đạt\n- AC1 x\n' };
  const later = [...open, pr({ number: 81, title: 'feat(web): sửa sự cố mới', body: `${goodBody}\nViệc: #901` })];
  const gh = { ...w7Gh({ comments, open: later }), json: args => (args[0] === 'issue' && args[1] === 'list' ? (args.includes('incident') ? [incident] : args.includes('ke-hoach-7-tuan') ? [w7Issue] : [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }]) : { comments }) };
  const checked = [];
  tick({ gh, now: { date, hour: 8, minute: 10 }, prPreflight: () => ({ status: 'PASS' }), heavyFree: () => true, check: n => { checked.push(n); return { status: 'FAIL' }; }, merge: () => ({}), review: () => ({}) });
  assert.equal(checked[0], 81, `checked ${checked.join(',')}`);
});

test('17.11 (#614): a PR behind integration that another session holds says who holds it, not "when it is the front"', () => {
  const run = (cmd, args) => { if (args[0] === 'merge-base') throw new Error('behind'); return args[0] === 'rev-parse' ? A : ''; };
  const never = () => { throw new Error('nothing of the PR may run on the Mac in CI mode'); };
  const unheld = { record: () => { throw new Error('a waiting PR is not recorded as a preflight failure'); } };
  const waitOn = n => runCheckInClone(n, { gh: { ...fakeGh({ pr: pr({ number: n, headRefName: 'agent/claude/x' }) }), comment: () => {} }, run, group: never, spawn: never, busy: never, terms: () => [], preflight: () => null, source: 'ci', ci: () => ({ state: 'success' }), sync: false, held: unheld });
  assert.deepEqual(claims.claimPr(904, { session: 'lane-idle' }), { ok: true, created: true });
  const held = waitOn(904);
  assert.equal(held.status, 'ci-pending');
  assert.match(held.reason, /phiên lane-idle đang giữ PR từ .*--release 904/);
  assert.equal(held.claimedBy, 'lane-idle');
  const free = waitOn(905);
  assert.match(free.reason, /đồng bộ khi tới lượt đầu hàng/);
  assert.equal(free.claimedBy, undefined);
});

// L53 (19.11.2026): #729 was approved and checked on the live tip at 16:06, but waited behind #753
// (privacy, an earlier group, still without a passing check) on package.json all evening.
test('L53: a PR ready to merge is never held by an earlier PR on a shared file; the other syncs after it', () => {
  const f = (...paths) => paths.map(path => ({ path }));
  const shared = f('package.json');
  const head = n => String(n).padStart(40, '0');
  const p753 = pr({ number: 753, title: 'test(privacy): leak canary', labels: [{ name: 'area:privacy' }], createdAt: '2026-11-19T03:58:00Z', headRefOid: head(753), files: shared, comments: [] });
  const p729 = pr({ number: 729, title: 'feat(verify): home checks', createdAt: '2026-11-18T09:00:00Z', headRefOid: head(729), files: shared, comments: [check(head(729)), approve(head(729))] });
  assert.equal(fileBlocker(p729, [p753, p729]), null);
  const turns = Object.fromEntries(turnsFor([p753, p729]).map(t => [t.number, t]));
  assert.equal(turns[729].turn, 'merge');
  // Not yet approved: the earlier group still goes first, as before.
  const checkedOnly = { ...p729, comments: [check(head(729))] };
  assert.equal(fileBlocker(checkedOnly, [p753, checkedOnly]), 753);
});

// #949 r1, through the real callers (Codex REQUEST_CHANGES on 2289a085).
const futureLimit = () => trust.writeJson(join(trust.stateDir, 'state', 'agents.json'), { codex: { status: 'limited', untilMs: Date.now() + 3600000, reason: 'usage limit' } });

test('#949 r1 (C3): Codex never reviews a PR Codex implemented, nor one whose author is unknown', () => {
  const now = { date: '2026-10-31', hour: 11, minute: 0 };
  const codexBody = goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Codex');
  const nobody = goodBody.replace('Agent thực hiện: Claude\n', '');
  for (const extra of [{ headRefName: 'agent/codex/x' }, { body: codexBody }, { body: nobody }, { body: `${goodBody.replace('Claude', 'Somebody')}` }]) {
    const runner = fakeRun();
    const gh = fakeGh({ pr: pr({ comments: [check(A)], ...extra }) });
    const result = review.runReview(7, { gh, run: runner.run, now });
    assert.equal(result.status, 'refused', JSON.stringify(extra));
    assert.equal(runner.calls.filter(c => c[0] === review.codexBin).length, 0, 'no Codex call');
    assert.equal(gh.calls.filter(c => c[0] === 'comment').length, 0, 'no verdict');
  }
});

test('#949 r1 (C4): a limit kept until a later reset calls no Codex, in review and in the tick', () => {
  futureLimit();
  const runner = fakeRun();
  assert.equal(review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: runner.run, now: { date: '2026-10-31', hour: 11, minute: 0 } }).status, 'limited');
  assert.equal(runner.calls.filter(c => c[0] === review.codexBin).length, 0);
  // The tick asks who reviews before calling: with Codex limited it starts no review at all.
  const date = '2026-12-11';
  const started = [];
  tick({ gh: plannedGh([pr({ number: 1, comments: [check(A)] })], date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: n => { started.push(n); return { status: 'posted' }; } });
  assert.deepEqual(started, [], 'no review while Codex is limited');
  assert.equal(trust.readJson(trust.dayStatePath(date), {}).codexRuns ?? 0, 0);
});

test('#949 r1 (B): the tick dispatches by author and availability across the 7 agent sets', () => {
  const sets = [['claude'], ['codex'], ['anti'], ['claude', 'codex'], ['claude', 'anti'], ['codex', 'anti'], ['claude', 'codex', 'anti']];
  const stateFor = set => Object.fromEntries(['claude', 'codex', 'anti'].map(a => [a, set.includes(a) ? { status: 'available' } : { status: 'limited', untilMs: Date.now() + 3600000 }]));
  let day = 0;
  for (const set of sets) for (const branch of ['agent/claude/x', 'agent/codex/x']) {
    const date = `2026-12-${String(12 + day++).padStart(2, '0')}`;
    const started = [];
    const body = goodBody.replace('Claude', branch.includes('codex') ? 'Codex' : 'Claude');
    tick({ gh: plannedGh([pr({ number: 1, headRefName: branch, body, comments: [check(A)] })], date), now: { date, hour: 11, minute: 5 }, merge: () => ({}),
      review: n => { started.push(n); return { status: 'posted' }; }, agents: () => stateFor(set), lease: () => ({ action: 'renew', lease: { holder: set[0], epoch: null } }) });
    const expected = set.includes('codex') && !branch.includes('codex');
    assert.deepEqual(started, expected ? [1] : [], `${branch} with ${set}`);
  }
});

test('#949 r1 (C2): a round that lost the lease, or found the writer lock taken, writes nothing and stops', () => {
  const date = '2031-07-19';
  rmSync(trust.dayStatePath(date), { force: true });
  const open = [pr({ number: 81, body: `${goodBody}\nViệc: #12` })];
  const ghFor = () => ({ ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments: [] }, comment: () => {} });
  const d = mkdtempSync(join(tmpdir(), 'fence-'));
  const otherLease = join(d, 'lease.json');
  trust.writeJson(otherLease, { holder: 'codex', epoch: 999 });
  const before = existsSync(trust.dayStatePath(date)) ? readFileSync(trust.dayStatePath(date), 'utf8') : null;
  const dayNow = () => existsSync(trust.dayStatePath(date)) ? readFileSync(trust.dayStatePath(date), 'utf8') : null;
  const fenced = tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}), lease: () => ({ action: 'renew', lease: { holder: 'claude', epoch: 5 } }), fence: { lease: otherLease } });
  assert.equal(fenced.status, 'fenced');
  assert.equal(dayNow(), before, 'nothing written after the lease moved');
  const lock = join(d, 'writer.lock');
  writeFileSync(lock, `${process.pid} live-holder`);
  const busy = tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}), fence: { lock, waitMs: 50 } });
  assert.equal(busy.status, 'busy');
  assert.equal(dayNow(), before, 'a taken lock is never written around');
});

// #949 r6 (F1/F2): a round hands its own lease back on every way out, so the next round (a new
// process) acquires at once instead of waiting for the old PID to go; a round whose lease was taken
// over mid-round never releases its successor.
test('#949 r6 (F1): a tick releases its own lease on a normal end and on a thrown error; the next process acquires at once', async () => {
  const { leasePath, tickLease } = await import('./collab-agents.mjs');
  const date = '2031-07-21';
  rmSync(leasePath(), { force: true });
  rmSync(trust.dayStatePath(date), { force: true });
  const open = [pr({ number: 82, body: `${goodBody}\nViệc: #12` })];
  const ghFor = () => ({ ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments: [] }, comment: () => {} });
  const all = ['claude', 'codex', 'anti'];
  const ran = tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}) });
  assert.notEqual(ran.status, 'lease-wait');
  const ended = trust.readJson(leasePath(), null);
  assert.equal(ended.released, true, 'a normal end releases the round lease');
  assert.equal(ended.pid, process.pid);
  const next = tickLease({ available: all, path: leasePath(), pid: process.pid, token: 'next-round' });
  assert.equal(next.action, 'takeover', 'the next process does not wait for this PID to go');
  assert.equal(next.lease.epoch, ended.epoch + 1);
  // A thrown error (here the log itself) still releases the lease on the way out.
  rmSync(leasePath(), { force: true });
  let thrown = null;
  try { tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}), log: () => { throw new Error('log down'); } }); }
  catch (error) { thrown = error; }
  assert.match(String(thrown?.message), /log down/);
  assert.equal(trust.readJson(leasePath(), null).released, true, 'a thrown error releases the round lease');
  assert.equal(tickLease({ available: all, path: leasePath(), pid: process.pid, token: 'after-error' }).action, 'takeover');
});

// #949 r6 (F6, traced): --status and --report read the day's drops through planTurns with no day path,
// so they never write; only the tick writes drops, through its fenced writer, and a busy or fenced
// write ends that round with its status (the r1 test above), never a silent success.
test('#949 r6 (F6): status and report read drops without writing state', () => {
  const never = () => { throw new Error('status wrote state'); };
  const drops = dropSet({ dropped: [81] }, [pr({ number: 81, body: `${goodBody}\nViệc: #12` })], null, { droppedKeys: [] }, never);
  assert.deepEqual(drops.prs, [81]);
  const source = readFileSync(new URL('./collab-turn.mjs', import.meta.url), 'utf8');
  assert.ok(source.includes('const drops = dropSet(plan, prs, null, readJson(dayStatePath('), 'planTurns passes no day path');
  assert.ok(source.includes('replan({ gh, plan, dayPath: planPath, day: planDayState, date: planDay, write, size: planSize })'), 'the tick replans with its fenced writer');
  assert.ok(source.includes('if (error instanceof StateWriteError) throw error; log(`replan failed'), 'a write that did not land is not swallowed');
});

test('#949 r6 (F2): a round whose lease was taken over mid-round never releases the successor', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const date = '2031-07-22';
  rmSync(leasePath(), { force: true });
  rmSync(trust.dayStatePath(date), { force: true });
  const open = [pr({ number: 83, body: `${goodBody}\nViệc: #12` })];
  const ghFor = () => ({ ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments: [] }, comment: () => {} });
  let successor = null;
  const takeOver = () => {
    const cur = trust.readJson(leasePath(), null);
    successor = { ...cur, epoch: cur.epoch + 1, token: 'successor', acquiredAtMs: Date.now(), released: false };
    trust.writeJson(leasePath(), successor);
    return [];
  };
  const stale = tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}), preflight: takeOver });
  assert.equal(stale.status, 'fenced', 'the old round stops at its first fenced write');
  assert.deepEqual(trust.readJson(leasePath(), null), successor, 'the stale round leaves the successor lease as it was');
  const logs = [];
  tick({ gh: ghFor(), now: { date, hour: 8, minute: 52 }, merge: () => ({}), review: () => ({}), log: line => logs.push(line),
    releaseHeld: () => false, lease: () => ({ action: 'renew', lease: { holder: 'claude', jobId: 'j', epoch: 1 } }), fence: { lease: leasePath() } });
  assert.ok(logs.some(line => /lease: not released/.test(line)), 'a refused release is logged, not thrown');
});

// #949 r5 (count before call), through the real review caller: the Codex run is counted in the day
// state before Codex starts. A busy or fenced writer means no Codex call; a call that failed stays
// counted; a limit gives its count back; a lease lost while Codex read posts nothing.
test('review: Codex is counted before the call; busy or fenced writer calls nothing; a failed call stays counted', () => {
  const d = mkdtempSync(join(tmpdir(), 'review-r5-'));
  const lease = join(d, 'lease.json');
  const lock = join(d, 'writer.lock');
  const agentsFile = join(d, 'agents.json');
  const codexCalls = r => r.calls.filter(c => c[0] === review.codexBin).length;
  const runs = date => trust.readJson(trust.dayStatePath(date), {}).codexRuns ?? 0;
  const go = (date, runner, extra = {}) => {
    const gh = fakeGh({ pr: pr({ comments: [check(A)] }) });
    const result = review.runReview(7, { gh, run: runner.run, readOut: () => JSON.stringify(output()), now: { date, hour: 11, minute: 0 }, agentsFile, ...extra });
    return { result, comments: gh.calls.filter(c => c[0] === 'comment').length };
  };

  // Writer lock held by a live run: no call, no count, and the reset probe is given back.
  writeFileSync(lock, `${process.pid} live-holder`);
  writeFileSync(agentsFile, JSON.stringify({ codex: { status: 'limited', untilMs: Date.now() - 1000 } }));
  const busy = fakeRun();
  const b = go('2027-04-01', busy, { writer: { lock, lease, waitMs: 20 } });
  assert.equal(b.result.status, 'busy');
  assert.equal(codexCalls(busy), 0, 'busy writer: zero model calls');
  assert.equal(runs('2027-04-01'), 0);
  const probe = JSON.parse(readFileSync(agentsFile, 'utf8')).codex;
  assert.equal(probe.probeId, undefined, 'the reserved reset probe is given back');
  assert.equal(probe.probedAtMs ?? null, null);
  unlinkSync(lock);
  rmSync(agentsFile, { force: true });

  // Lease moved to another coordinator before the count: fenced, no call, no count.
  trust.writeJson(lease, { holder: 'codex', epoch: 2 });
  const fencedRun = fakeRun();
  const f = go('2027-04-02', fencedRun, { epoch: 1, writer: { lock, lease, waitMs: 20 } });
  assert.equal(f.result.status, 'fenced');
  assert.equal(codexCalls(fencedRun), 0, 'fenced writer: zero model calls');
  assert.equal(runs('2027-04-02'), 0);

  // A call that failed (not a limit) was made: it stays counted once.
  trust.writeJson(lease, { holder: 'claude', epoch: 1 });
  const failed = fakeRun({ codex: () => { throw Object.assign(new Error('connect ECONNREFUSED'), { stderr: '' }); } });
  const e = go('2027-04-03', failed, { epoch: 1, writer: { lock, lease, waitMs: 20 } });
  assert.equal(e.result.status, 'error');
  assert.equal(codexCalls(failed), 1);
  assert.equal(runs('2027-04-03'), 1, 'attempted failed model call is counted 1');
  assert.equal(e.comments, 0);

  // A limit answer: the cooldown is kept and the count taken back.
  const limited = fakeRun({ codex: () => { throw Object.assign(new Error('fail'), { stderr: 'You have hit your usage limit' }); } });
  const l = go('2027-04-04', limited, { epoch: 1, writer: { lock, lease, waitMs: 20 } });
  assert.equal(l.result.status, 'limit');
  assert.equal(runs('2027-04-04'), 0, 'a limit does not use a daily run');
  assert.equal(JSON.parse(readFileSync(agentsFile, 'utf8')).codex.status, 'limited', 'known-limit cooldown kept');
  rmSync(agentsFile, { force: true });

  // The lease moves while Codex reads: the run is counted, nothing is posted.
  const moved = fakeRun({ codex: () => { trust.writeJson(lease, { holder: 'codex', epoch: 2 }); return ''; } });
  const m = go('2027-04-05', moved, { epoch: 1, writer: { lock, lease, waitMs: 20 } });
  assert.equal(m.result.status, 'fenced');
  assert.equal(codexCalls(moved), 1);
  assert.equal(runs('2027-04-05'), 1, 'the call happened, so it is counted');
  assert.equal(m.comments, 0, 'a fenced-out coordinator posts no verdict');

  // A normal run is counted once, not twice (no second count after the call).
  trust.writeJson(lease, { holder: 'claude', epoch: 3 });
  const ok = fakeRun();
  const o = go('2027-04-06', ok, { epoch: 3, writer: { lock, lease, waitMs: 20 } });
  assert.equal(o.result.status, 'posted');
  assert.equal(runs('2027-04-06'), 1, 'one call, one count');
});

// #949 r6 (result generation), through the real review caller: a newer call hits the limit while this
// review's Codex call runs. The review's late success keeps that limit, its reset and the probe; the
// next review makes no model call before the reset; after it, the review's own probe recovers Codex.
test('review r6: a late success keeps a newer limit and its reset; no call before the reset; probe recovery', async () => {
  const agents = await import('./collab-agents.mjs');
  const d = mkdtempSync(join(tmpdir(), 'review-r6-gen-'));
  const agentsFile = join(d, 'agents.json');
  const reset = Date.now() + 5 * 3600000;
  const codexCalls = r => r.calls.filter(c => c[0] === review.codexBin).length;
  const read = () => JSON.parse(readFileSync(agentsFile, 'utf8')).codex;
  const go = (date, runner) => review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: runner.run, readOut: () => JSON.stringify(output()), now: { date, hour: 11, minute: 0 }, agentsFile, writer: { lock: join(d, 'w.lock'), lease: join(d, 'lease.json'), waitMs: 20 } });
  const newerLimit = () => {
    const other = agents.reserveCall('codex', { path: agentsFile });
    agents.noteCallResult('codex', { limited: true, reason: 'usage limit', untilMs: reset, slot: other, path: agentsFile });
  };
  const slow = fakeRun({ codex: () => { newerLimit(); return ''; } });
  assert.equal(go('2027-06-01', slow).status, 'posted');
  assert.equal(codexCalls(slow), 1);
  assert.equal(read().status, 'limited', 'the late success does not clear the newer limit');
  assert.equal(read().untilMs, reset, 'its reset time stays');
  const held = fakeRun();
  assert.equal(go('2027-06-02', held).status, 'limited');
  assert.equal(codexCalls(held), 0, 'no model call before the reset');
  // The other order: another call's success lands first, then its limit; the limit stands.
  rmSync(agentsFile, { force: true });
  const other = fakeRun({ codex: () => { const s = agents.reserveCall('codex', { path: agentsFile }); agents.noteCallResult('codex', { ok: true, slot: s, path: agentsFile }); newerLimit(); return ''; } });
  assert.equal(go('2027-06-03', other).status, 'posted');
  assert.equal(read().status, 'limited');
  assert.equal(read().untilMs, reset);
  // After the reset, the review is the one probe; its own success brings Codex back.
  writeFileSync(agentsFile, JSON.stringify({ codex: { ...read(), untilMs: Date.now() - 1000 } }));
  const probe = fakeRun({ codex: () => { assert.ok(read().probeId, 'the review holds the probe'); return ''; } });
  assert.equal(go('2027-06-04', probe).status, 'posted');
  assert.equal(codexCalls(probe), 1);
  assert.equal(read().status, 'available', 'normal probe recovery');
});

// #949 r6 (F3), through the real review caller: a non-count field changed or removed between the
// review's first read of the day and its locked count stays as the other writer left it.
test('review r6 (F3): the locked count keeps fields another writer changed or removed after the first read', () => {
  const d = mkdtempSync(join(tmpdir(), 'review-r6-f3-'));
  const date = '2027-06-10';
  const path = trust.dayStatePath(date);
  trust.writeJson(path, { codexRuns: 3, failures: 0, note: 'old', drop: 'old' });
  // Between the first read and the count: another writer changes `note` and removes `drop`.
  const runner = fakeRun();
  const inner = runner.run;
  let edited = false;
  runner.run = (cmd, args, opts) => {
    if (!edited && cmd === '/usr/bin/git' && args[0] === 'merge-base') {
      edited = true;
      const { drop, ...rest } = trust.readJson(path, {});
      trust.writeJson(path, { ...rest, note: 'new' });
    }
    return inner(cmd, args, opts);
  };
  const result = review.runReview(7, { gh: fakeGh({ pr: pr({ comments: [check(A)] }) }), run: runner.run, readOut: () => JSON.stringify(output()), now: { date, hour: 11, minute: 0 }, agentsFile: join(d, 'agents.json'), writer: { lock: join(d, 'w.lock'), lease: join(d, 'lease.json'), waitMs: 20 } });
  assert.equal(result.status, 'posted');
  assert.ok(edited);
  const after = trust.readJson(path, {});
  assert.equal(after.codexRuns, 4, 'counted once');
  assert.equal(after.note, 'new', 'the stale field is not restored');
  assert.equal('drop' in after, false, 'a removed field is not brought back');
});

// ---- NIGHT-1 wiring (04.12.2026, Codex census night-callers-census-2255): the plan gate and the tick's
// late, reservation and top-up paths follow the recorded owner overnight order; check and review already did.
// Synthetic order and dates only; frozen clock with matching nowMs.
const NIGHT_ORDER = { quote: 'Chạy đến 07:00 (lời giả trong test)', from: '2026-12-04T15:55:21.430Z', until: '2026-12-05T00:00:00.000Z' };
const vnAt = (date, hour, minute) => ({ date, hour, minute, ms: Date.parse(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`) });
const dayPlan = date => ({ authorAssociation: 'OWNER', createdAt: `${date}T00:00:00Z`, body: `${trust.agentMarker} daily-plan date=${date} -->` });
const ownerReply = (body, createdAt) => ({ authorAssociation: 'OWNER', createdAt, body });

test('NIGHT-1 plan gate: without an order R9 is unchanged; with one the plan that ran continues, never a new plan, Giữ still holds', () => {
  const p4 = dayPlan('2026-12-04');
  const t2340 = vnAt('2026-12-04', 23, 40); const t0005 = vnAt('2026-12-05', 0, 5); const t0700 = vnAt('2026-12-05', 7, 0);
  assert.equal(planState(t2340, [p4]).state, 'closed', '23:40 without order: closed');
  assert.deepEqual([planState(t2340, [p4], { night: true }).state, planState(t2340, [p4], { night: true }).reason, planState(t2340, [p4], { night: true }).planDate], ['open', 'night-order', '2026-12-04']);
  assert.equal(planState(t0005, [p4]).state, 'closed', '00:05 without order: closed');
  assert.deepEqual([planState(t0005, [p4], { night: true }).state, planState(t0005, [p4], { night: true }).planDate], ['open', '2026-12-04'], '00:05: yesterday\'s plan continues');
  assert.deepEqual([planState(t0005, [], { night: true }).state, planState(t0005, [], { night: true }).reason], ['closed', 'night-no-plan'], 'no plan to continue: closed, not not-made');
  assert.equal(planState(t0005, [dayPlan('2026-12-05')], { night: true }).state, 'closed', 'a plan dated today is not yesterday\'s plan');
  assert.equal(planState(t0005, [p4, ownerReply('Giữ', '2026-12-04T10:00:00Z')], { night: true }).state, 'held');
  assert.equal(planState(t0005, [p4, ownerReply('Giữ', '2026-12-04T17:01:00Z')], { night: true }).state, 'held', 'a Giữ after midnight holds');
  assert.deepEqual(planState(t0005, [p4, ownerReply('Bỏ #5', '2026-12-04T17:01:00Z')], { night: true }).dropped, [5]);
  assert.equal(planState(t0700, [p4], { night: false }).state, 'not-made', '07:00: normal day, today\'s plan is made as usual');
  assert.equal(planState(vnAt('2026-12-04', 15, 0), [p4], { night: true }).planDate, undefined, 'day hours are not changed by an order');
});

test('NIGHT-1 tick late: 23:40/00:05 open only with an active order; 06:59 refused (under 20 min left); 07:00 is normal R9; bad orders closed', async () => {
  const { tickLate, orderStartReserveMs } = await import('./collab-turn.mjs');
  const late = (t, order) => tickLate({ time: () => t, nowMs: t.ms, order });
  const t2340 = vnAt('2026-12-04', 23, 40); const t0005 = vnAt('2026-12-05', 0, 5); const t0645 = vnAt('2026-12-05', 6, 45); const t0659 = vnAt('2026-12-05', 6, 59); const t0700 = vnAt('2026-12-05', 7, 0);
  assert.equal(orderStartReserveMs, 20 * 60000);
  assert.deepEqual([late(t2340, null), late(t2340, NIGHT_ORDER)], [true, false]);
  assert.deepEqual([late(t0005, null), late(t0005, NIGHT_ORDER)], [true, false]);
  assert.equal(late(vnAt('2026-12-05', 6, 39), NIGHT_ORDER), false, '21 min left: may start');
  assert.deepEqual([late(t0645, NIGHT_ORDER), late(t0659, NIGHT_ORDER)], [true, true], 'under 20 min before the order ends: nothing new starts');
  assert.equal(late(t0700, NIGHT_ORDER), false, '07:00: the order ended (end exclusive) and R9 day hours are open');
  assert.equal(late(vnAt('2026-12-05', 8, 0), null), false, 'day hours without order unchanged');
  for (const bad of [{ ...NIGHT_ORDER, quote: '' }, { ...NIGHT_ORDER, quote: '-- agent' }, { ...NIGHT_ORDER, from: '2026-12-05T00:00:00Z', until: '2026-12-05T06:00:00Z' }, { ...NIGHT_ORDER, until: '2026-12-04T16:00:00Z' }, { ...NIGHT_ORDER, until: '2026-12-06T00:00:00Z' }, { ...NIGHT_ORDER, from: 'x' }, {}])
    assert.deepEqual([late(t2340, bad), late(t0005, bad)], [true, true], JSON.stringify(bad));
});

test('NIGHT-1 caller: a scheduled tick at 00:05 under the order works yesterday\'s plan once, counts quota on the actual day, makes no plan', async () => {
  // Frozen night clock: a lease another test took at the real time must not stand in for this round.
  const { leasePath } = await import('./collab-agents.mjs');
  const p4 = dayPlan('2026-12-04');
  const ghWith = (open, comments) => ({ ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments } });
  const run = ({ t, order, comments = [p4], open = [pr({ number: 1, comments: [check(A)] })] }) => {
    rmSync(leasePath(), { force: true });
    const started = [];
    const gh = ghWith(open, comments);
    const result = tick({ gh, clock: () => t, nowMs: () => t.ms, overnight: () => order, merge: () => ({}), review: n => { started.push(n); return { status: 'posted' }; } });
    return { result, started, comments: gh.calls.filter(c => c[0] === 'comment') };
  };
  const t0005 = vnAt('2026-12-05', 0, 5);
  const without = run({ t: t0005, order: null });
  assert.deepEqual([without.result.status, without.started], ['closed', []]);
  const withOrder = run({ t: t0005, order: NIGHT_ORDER });
  assert.deepEqual([withOrder.result.status, withOrder.started], ['ran', [1]], 'one review, no duplicate');
  assert.equal(withOrder.comments.some(c => String(c[3]).includes('daily-plan date=2026-12-05')), false, 'no plan made at night');
  const noPlan = run({ t: t0005, order: NIGHT_ORDER, comments: [] });
  assert.deepEqual([noPlan.result.status, noPlan.started, noPlan.comments.length], ['closed', [], 0], 'nothing to continue: closed, no plan posted');
  const held = run({ t: t0005, order: NIGHT_ORDER, comments: [p4, ownerReply('Giữ', '2026-12-04T17:01:00Z')] });
  assert.deepEqual([held.result.status, held.started], ['held', []]);
  // Quota on the actual day: today (05.12) at its cap stops the review; yesterday's file is not read for it.
  trust.writeJson(trust.dayStatePath('2026-12-05'), { codexRuns: trust.dayCap({}) });
  const capped = run({ t: vnAt('2026-12-05', 0, 15), order: NIGHT_ORDER });
  assert.deepEqual(capped.started, [], 'actual day at cap: no review');
  rmSync(trust.dayStatePath('2026-12-05'), { force: true });
  const late = run({ t: vnAt('2026-12-05', 6, 45), order: NIGHT_ORDER, comments: [p4] });
  assert.deepEqual(late.started, [], 'under 20 min before 07:00: no review starts');
  const at2340 = run({ t: vnAt('2026-12-04', 23, 40), order: NIGHT_ORDER });
  assert.deepEqual([at2340.result.status, at2340.started], ['ran', [1]], '23:40 under the order: today\'s plan continues');
});

test('#1054 NIGHT-1: after midnight under the order the queue counts yesterday\'s seven-week picks in the plan7w lane', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  rmSync(leasePath(), { force: true });
  const t = vnAt('2026-12-05', 0, 5);
  trust.writeJson(trust.dayStatePath('2026-12-04'), { codexRuns: 0, planned7wKeys: ['pr:1'] });
  const open = [pr({ number: 1, headRefName: 'agent/claude/x', comments: [check(A)] })];
  const gh = { ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments: [dayPlan('2026-12-04')] } };
  tick({ gh, clock: () => t, nowMs: () => t.ms, overnight: () => NIGHT_ORDER, merge: () => ({}), review: () => ({ status: 'error', reason: 'synthetic: keep the PR in review' }) });
  const lanes = trust.readJson(join(trust.stateDir, 'claude-queue.json'), {}).lanes ?? {};
  assert.deepEqual([lanes.plan7w?.inReview, lanes.process?.inReview], [1, 0], `PR 1 counted in plan7w: ${JSON.stringify(lanes)}`);
  rmSync(trust.dayStatePath('2026-12-04'), { force: true });
});

test('RETRY-1 caller: the tick counts failed author checks per PR across new heads and days, and stops the auto check at three rounds', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { retryRounds } = await import('./collab-task-clock.mjs');
  const rounds = retryRounds({ path: join(mkdtempSync(join(tmpdir(), 'rounds-')), 'retry-rounds.json') });
  const calls = [];
  const run = (head, date) => {
    rmSync(leasePath(), { force: true });
    const open = [pr({ number: 390, headRefName: 'agent/claude/x', headRefOid: head })];
    return tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), rounds,
      check: n => { calls.push(n); return { status: 'FAIL', ci: 'failure' }; } });
  };
  run('c'.repeat(40), '2026-11-19');
  run('c'.repeat(40), '2026-11-19');
  run('d'.repeat(40), '2026-11-20');
  assert.equal(rounds.stopped(390), null, 'two rounds (the same head twice is one round): still retried');
  const third = run('e'.repeat(40), '2026-11-20');
  assert.deepEqual(third.done.filter(d => d.retryStopped).map(d => [d.pr, d.retryStopped.family, d.retryStopped.rounds]), [[390, 'ci:failure', 3]]);
  assert.equal(rounds.stopped(390), 'ci:failure');
  const before = calls.length;
  run('f'.repeat(40), '2026-11-21');
  assert.equal(calls.length, before, 'a new commit on a new day does not restart the stopped auto check');
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.retryStopped, [{ pr: 390, family: 'ci:failure' }]);
});

test('ACK-1 caller: every tick sweeps the task clock with the live PR claims; an overdue pickup is warned once', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { taskClockPath } = await import('./collab-task-clock.mjs');
  const date = '2026-11-19';
  const dispatchedAt = new Date(Date.now() - 31 * 60000).toISOString();
  trust.writeJson(taskClockPath(), { tasks: { 'CQ-2': { recipient: 'writer-1', dispatchedAt, pr: 391, events: [{ actor: 'coordinator', kind: 'ack', at: dispatchedAt }], warned: {} } } });
  const logs = [];
  const run = () => { rmSync(leasePath(), { force: true }); return tick({ gh: plannedGh([pr({ number: 391, comments: [check(A)] })], date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), log: line => logs.push(line) }); };
  try {
    run();
    const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
    assert.deepEqual(queue.taskClock.map(w => [w.id, w.stage, w.recipient]), [['CQ-2', 'pickup', 'writer-1']]);
    assert.equal(logs.filter(l => l.startsWith('task clock: việc CQ-2')).length, 1);
    run();
    assert.equal(logs.filter(l => l.startsWith('task clock: việc CQ-2')).length, 1, 'warned once, not every tick');
    const task = JSON.parse(readFileSync(taskClockPath(), 'utf8')).tasks['CQ-2'];
    assert.equal(task.recipient, 'writer-1', 'never reassigned');
    assert.ok(task.warned.pickup);
  } finally { rmSync(taskClockPath(), { force: true }); }
});

test('CTRL-1 caller: the tick hands the round\'s facts to the control step once a round; an unchanged round makes no second Codex call; OFF without a capability receipt', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { taskClockPath } = await import('./collab-task-clock.mjs');
  const { runControl } = await import('./collab-codex-control.mjs');
  const date = '2026-11-19';
  const path = join(mkdtempSync(join(tmpdir(), 'control-')), 'codex-control.json');
  const dispatchedAt = new Date(Date.now() - 31 * 60000).toISOString();
  trust.writeJson(taskClockPath(), { tasks: { 'CQ-3': { recipient: 'writer-1', dispatchedAt, pr: 392, events: [], warned: {} } } });
  const codexCalls = [];
  const control = (facts, o) => runControl(facts, { ...o, path, date, window: { open: true }, gate: () => ({ on: true }),
    count: () => ({ status: 'counted', path: 'x' }), refund: () => ({}),
    codex: prompt => { codexCalls.push(prompt); return { status: 'ok', out: { decisions: [{ ref: 'task:CQ-3', action: 'nudge', reason: 'Cần commit đầu.' }] } }; } });
  const run = () => { rmSync(leasePath(), { force: true }); return tick({ gh: plannedGh([pr({ number: 392, comments: [check(A)] })], date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), control }); };
  try {
    run();
    const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
    assert.equal(queue.control?.status, 'ok', JSON.stringify(queue.control));
    assert.deepEqual(queue.control.decisions.map(d => [d.ref, d.action]), [['task:CQ-3', 'nudge']]);
    assert.equal(codexCalls.length, 1);
    run();
    const second = codexCalls.length;
    run();
    assert.equal(codexCalls.length, second, 'the same facts again: no new Codex call');
    assert.deepEqual(JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8')).control.decisions.map(d => d.ref), ['task:CQ-3'], 'the decision stays in the queue on the idle round');
    assert.ok(second <= 2, `at most one call per change of facts (${second})`);
    // The tick's default control step (no capability receipt on this machine) is OFF and calls nothing.
    rmSync(leasePath(), { force: true });
    const before = codexCalls.length;
    tick({ gh: plannedGh([pr({ number: 392, comments: [check(A)] })], date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }),
      control: (facts, o) => runControl(facts, { ...o, path, codex: prompt => { codexCalls.push(prompt); return { status: 'ok', out: { decisions: [] } }; } }) });
    assert.equal(JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8')).control?.status, 'disabled');
    assert.equal(codexCalls.length, before);
  } finally { rmSync(taskClockPath(), { force: true }); }
});

// Codex auto-2/3 on #1073 (finding 3): the clock warns once; a round that leaves before the control
// step (plan being made, held by the owner, closed) must still keep the warning for the open round.
test('CTRL-1 caller (auto-3): a warning first seen while the plan is being made, held or closed is kept without a model call and sent when the plan opens', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { taskClockPath } = await import('./collab-task-clock.mjs');
  const { runControl } = await import('./collab-codex-control.mjs');
  const cases = [
    ['plan-made', '2026-11-23', { hour: 8, minute: 52 }, () => []],
    ['held', '2026-11-24', { hour: 11, minute: 5 }, date => [{ authorAssociation: 'OWNER', createdAt: `${date}T01:50:00Z`, body: `${trust.agentMarker} daily-plan date=${date} -->` }, { authorAssociation: 'OWNER', createdAt: `${date}T02:10:00Z`, body: 'Giữ' }]],
    ['closed', '2026-11-25', { hour: 2, minute: 5 }, () => []],
  ];
  for (const [state, date, at, start] of cases) {
    const id = `CQ-${state}`;
    const path = join(mkdtempSync(join(tmpdir(), 'control-')), 'codex-control.json');
    const dispatchedAt = new Date(Date.now() - 31 * 60000).toISOString();
    trust.writeJson(taskClockPath(), { tasks: { [id]: { recipient: 'writer-1', dispatchedAt, pr: 393, events: [], warned: {} } } });
    const codexCalls = [];
    const calls = [];
    const control = (facts, o) => { calls.push(Boolean(o.persistOnly)); return runControl(facts, { ...o, path, window: { open: true }, gate: () => ({ on: true }),
      count: () => ({ status: 'counted', path: 'x' }), refund: () => ({}),
      codex: prompt => { codexCalls.push(prompt); return { status: 'ok', out: { decisions: [{ ref: `task:${id}`, action: 'nudge', reason: 'Cần commit đầu.' }] } }; } }); };
    const open = [pr({ number: 393, comments: [check(A)] })];
    const comments = start(date);
    const gh = { ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments },
      comment: (kind, number, body) => { trust.assertAgentBody(body); comments.push({ authorAssociation: 'OWNER', createdAt: `${date}T01:50:00Z`, body }); } };
    try {
      rmSync(leasePath(), { force: true });
      const early = tick({ gh, now: { date, ...at }, merge: () => ({}), review: () => ({ status: 'posted' }), control });
      assert.equal(early.status, state, `${state}: the round leaves at the plan gate`);
      assert.deepEqual(calls, [true], `${state}: the only control call is the record-only one`);
      assert.equal(codexCalls.length, 0, `${state}: no model call before the plan is open`);
      assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).pending.map(i => i.ref), [`task:${id}`], `${state}: the warning is pending`);
      assert.ok(JSON.parse(readFileSync(taskClockPath(), 'utf8')).tasks[id].warned.pickup, 'the clock will not warn this stage again');
      // The plan is open on the next round: the clock gives no new warning, the kept one is sent.
      rmSync(leasePath(), { force: true });
      const later = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: () => ({ status: 'posted' }), control });
      assert.equal(later.status, 'ran', JSON.stringify(later));
      assert.equal(codexCalls.length, 1, `${state}: sent once the plan is open`);
      assert.deepEqual(JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8')).control.decisions.map(d => d.ref), [`task:${id}`]);
    } finally { rmSync(taskClockPath(), { force: true }); }
  }
});

test('CTRL-1 caller (Anti P2): once the night window is closing the tick hands the control step a closed window; in the day it does not', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const date = '2026-11-19';
  const seen = [];
  const control = (facts, o) => { seen.push(o.window ?? null); return { status: 'outside-hours', latest: [] }; };
  for (const [hour, minute] of [[11, 5], [23, 40]]) {
    rmSync(leasePath(), { force: true });
    tick({ gh: plannedGh([pr({ number: 392, comments: [check(A)] })], date), now: { date, hour, minute }, merge: () => ({}), review: () => ({ status: 'posted' }), control });
  }
  assert.equal(seen[0], null, 'day: the control step uses its own window');
  // Closing: the tick either stops before the control step or hands it a closed window; never an open one.
  assert.ok(seen.slice(1).every(w => w?.open === false), JSON.stringify(seen));
  // tickLate is the same rule the caller reads (an order with less than orderStartReserveMs left is late too).
  const { tickLate, orderStartReserveMs } = await import('./collab-turn.mjs');
  assert.equal(orderStartReserveMs, 20 * 60000);
  assert.equal(typeof tickLate, 'function');
});

test('ANTI-A/C caller: the tick puts only Claude\'s fixes in Claude\'s queue; an Anti PR goes to Anti\'s part, blocked; an unknown writer is held; the read view shows each part', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { queueView } = await import('./collab-queue-view.mjs');
  rmSync(leasePath(), { force: true });
  const date = '2026-11-19';
  const inFix = [check(A), owner(`Review verdict: REQUEST_CHANGES @ ${A}`)];
  const open = [
    pr({ number: 401, headRefName: 'agent/claude/x', comments: inFix }),
    pr({ number: 402, headRefName: 'agent/anti/950-x', body: goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Antigravity (viết mã)'), comments: inFix }),
    pr({ number: 403, headRefName: 'agent/claude/y', body: goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Anti'), comments: inFix }),
  ];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }) });
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.items.map(i => i.number), [401], 'Claude\'s queue: only Claude\'s PR');
  assert.deepEqual(queue.writers.anti.items.map(i => i.number), [402]);
  assert.ok(queue.writers.anti.blocked, 'Anti\'s fix is blocked, not handed to Claude');
  assert.deepEqual(queue.writers.unknown.items.map(i => i.number), [403], 'conflicting writer: held');
  assert.deepEqual(queueView(queue, 'anti').items.map(i => i.number), [402]);
  assert.deepEqual(queueView(queue, 'claude').items.map(i => i.number), [401]);
  assert.ok(queueView(queue, 'anti').blocked);
});

test('ANTI-C caller: the tick hands Anti\'s part to the dispatch step; default gates block it by name; with the run gates present it opens one job for the Anti PR only, on the live head, with sealed findings', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { antiDispatchStep, gates } = await import('./collab-anti-dispatch.mjs');
  const date = '2026-11-19';
  const inFix = [check(A), requestChanges(A)];
  const open = [
    pr({ number: 401, headRefName: 'agent/claude/x', comments: inFix }),
    pr({ number: 402, headRefName: 'agent/anti/1071-x', body: goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Antigravity (viết mã)'), files: [{ path: 'docs/product/a.md' }], comments: inFix }),
  ];
  const queue = () => JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  const { readClaim, releasePr } = await import('./collab-pr-claim.mjs');
  const run = anti => { rmSync(leasePath(), { force: true }); tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), ...(anti ? { anti } : {}) }); };
  run(null);
  assert.deepEqual(queue().writers.anti.dispatch, { status: 'off' }, 'no dispatch step wired: off');
  const opened = [];
  const fakeJob = { job: () => null, open: o => { opened.push(o); return { status: 'started' }; }, step: () => null, repoRoot: () => '/synthetic', fetchHead: () => A };
  run((part, prs, o) => antiDispatchStep({ part, prs, ...o, ...fakeJob }));
  assert.deepEqual(queue().writers.anti.dispatch.missing, [gates.switch, gates.adapter, gates.publish]);
  assert.equal(opened.length, 0);
  let headSeen = null;
  run((part, prs, o) => { headSeen = o?.headOf; return antiDispatchStep({ part, prs, ...o, switchOn: true, transport: { start: () => '', read: () => null }, ...fakeJob }); });
  assert.equal(typeof headSeen, 'function', 'the tick passes the live head reader');
  assert.deepEqual(opened.map(o => [o.issue, o.slug]), [[402, 'fix-pr402']], JSON.stringify(queue().writers.anti));
  assert.deepEqual(opened[0].scope, ['docs/product/a.md']);
  assert.deepEqual(queue().items.map(i => i.number), [401]);
  assert.equal(opened[0].base, A);
  assert.match(opened[0].task, /Review verdict: REQUEST_CHANGES/);
  assert.equal(readClaim(402)?.session, 'anti-dispatch', 'the dispatcher holds the Anti PR');
  releasePr(402, { session: 'anti-dispatch' });
});

test('ANTI-C caller P1-B: the tick hands the dispatch step its closing window and its lease epoch; after 23:35 no Anti job starts', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const { antiDispatchStep } = await import('./collab-anti-dispatch.mjs');
  const { readClaim } = await import('./collab-pr-claim.mjs');
  const date = '2026-11-19';
  const inFix = [check(A), requestChanges(A)];
  const open = [pr({ number: 403, headRefName: 'agent/anti/1071-y', body: goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Antigravity (viết mã)'), files: [{ path: 'docs/product/b.md' }], comments: inFix })];
  const seen = [];
  const opened = [];
  const fakeJob = { job: () => null, open: o => { opened.push(o); return { status: 'started' }; }, step: () => null, repoRoot: () => '/synthetic', fetchHead: () => A, switchOn: true, transport: { start: () => '', read: () => null } };
  const run = (hour, minute) => { rmSync(leasePath(), { force: true }); tick({ gh: plannedGh(open, date), now: { date, hour, minute }, merge: () => ({}), review: () => ({ status: 'posted' }), anti: (part, prs, o) => { seen.push({ late: o.late, epoch: o.epoch }); return antiDispatchStep({ part, prs, ...o, ...fakeJob }); } }); };
  run(11, 5);
  assert.equal(seen.at(-1).late, false, 'the open window reaches the dispatch step as not late');
  assert.ok(Number.isInteger(seen.at(-1).epoch), 'the round\'s lease epoch reaches the dispatch step');
  assert.deepEqual(opened.map(o => o.issue), [403]);
  const { releasePr } = await import('./collab-pr-claim.mjs');
  releasePr(403, { session: 'anti-dispatch' });
  // After 23:35 the round either stops before the step or hands it late: no claim, no new job.
  const calls = seen.length;
  run(23, 40);
  assert.ok(seen.length === calls || seen.at(-1).late === true, JSON.stringify(seen.at(-1)));
  assert.deepEqual([opened.length, readClaim(403)], [1, null], 'no claim and no job after 23:35');
});

// L125 (20.12.2026, R7 + R17): the lanes ranked a 7-week PR by its own label or the day's plan only.
// The lines pick their own items (`Việc: #N`, the item issue labelled `ke-hoach-7-tuan`), so their PRs
// never got the label, fell into the process lane and queued behind every ops PR by area; PRs of the
// 7-week plan were not synced or checked for two hours. Read through the real callers turnsFor and
// laneWork. An incident still goes first, the order inside a lane is unchanged, and a PR that names
// no item and has no label stays in the process lane (the machine does not guess from "Related:").
test('L125: a PR whose item issue is labelled ke-hoach-7-tuan is in the 7-week lane before an ops PR; an incident still goes first; the order inside a lane is unchanged', () => {
  const head = n => String(n).padStart(40, '0');
  const lab = names => names.map(name => ({ name }));
  const issue = (number, names) => ({ number, title: `việc ${number}`, labels: lab(names), body: '## Tiêu chí đạt\n- AC1 làm được\n' });
  const mk = (number, title, names, { item, created }) => pr({ number, title, createdAt: created, headRefOid: head(number), labels: lab(names), comments: [],
    files: [{ path: `scripts/only-${number}.mjs` }], body: item ? `${goodBody}\nViệc: #${item}` : goodBody });
  const run = (open, issues) => {
    const turns = turnsFor(open, { disputes: {}, preflight: {}, probes: new Map(), issues });
    const lanes = laneWork({ live: turns.filter(t => t.turn !== 'hold'), prs: open, issues });
    return { work: lanes.work.map(t => t.number), lane: lanes.work.map(lanes.lane) };
  };
  const issues = [issue(77, ['ke-hoach-7-tuan']), issue(88, [])];
  const ops = mk(5, 'ops(collab): sửa nhỏ', ['area:ops'], { created: '2026-12-19T10:00:00Z' });
  const plan = mk(6, 'feat(web): việc của kế hoạch', ['area:feature'], { item: 77, created: '2026-12-19T18:00:00Z' });
  const first = run([ops, plan], issues);
  assert.deepEqual(first.work, [6, 5], 'the 7-week PR is the front, the older ops PR waits');
  assert.deepEqual(first.lane, ['plan7w', 'process']);
  // The item issue was not read: only the PR's own labels count, as before.
  assert.deepEqual(run([ops, plan], []).work, [5, 6]);
  // An item issue without the plan label, and a PR with no item and no label, stay in the process lane by area.
  assert.deepEqual(run([ops, mk(7, 'feat(web): x', ['area:feature'], { item: 88, created: '2026-12-19T18:00:00Z' })], issues).lane, ['process', 'process']);
  assert.deepEqual(run([ops, mk(8, 'feat(web): y', ['area:feature'], { created: '2026-12-19T18:00:00Z' })], issues).work, [5, 8]);
  // An incident goes before everything, a Daily PR after the plan, the process lane last.
  const incident = mk(9, 'fix(ops): sự cố', ['area:ops', 'incident'], { created: '2026-12-20T09:00:00Z' });
  const daily = mk(10, 'feat(daily): x', ['area:content', 'daily-lane'], { created: '2026-12-19T09:00:00Z' });
  const all = run([ops, daily, plan, incident], issues);
  assert.deepEqual(all.work, [9, 6, 10, 5]);
  assert.deepEqual(all.lane, ['incident', 'plan7w', 'daily', 'process']);
  // Inside the 7-week lane the old order stays: area, then oldest first.
  const other = mk(11, 'ops(collab): việc kế hoạch', ['area:ops', 'ke-hoach-7-tuan'], { created: '2026-12-19T20:00:00Z' });
  assert.deepEqual(run([plan, other], issues).work, [11, 6]);
  // The file gate ranks the same way: the plan PR through its item issue is above a plain PR.
  const items = new Map(issues.map(i => [i.number, i.labels.map(l => l.name)]));
  assert.ok(fileRank(plan, items) > fileRank(ops, items), 'rank: plan item above a plain PR');
  assert.ok(fileRank(incident, items) > fileRank(plan, items), 'rank: incident above plan');
});

test('L127: a REQUEST_CHANGES at the head is a fix owed to the line even after the base moved and the author check went stale', () => {
  // #1287: Author check PASS for base X, then REQUEST_CHANGES for the same head, then other PRs merged (base is Y).
  const stale = pr({ headRefOid: B, baseTipOid: 'f'.repeat(40), comments: [check(B, 'PASS', BASE), requestChanges(B, BASE)] });
  assert.equal(prTurn(stale).turn, 'claude-fix', 'the label must say "cần sửa", not "đang kiểm tra"');
  assert.match(prTurn(stale).reason, /REQUEST_CHANGES/);
  // The same PR with the base unchanged was already claude-fix.
  assert.equal(prTurn(pr({ headRefOid: B, comments: [check(B), requestChanges(B)] })).turn, 'claude-fix');
  // A fix (new head) has no verdict yet: it needs its own author check, as before.
  assert.equal(prTurn(pr({ headRefOid: C, baseTipOid: 'f'.repeat(40), comments: [check(B, 'PASS', BASE), requestChanges(B, BASE)] })).turn, 'claude-check');
  // A stale check with no verdict at all still goes to claude-check; an APPROVE is not a fix.
  assert.equal(prTurn(pr({ headRefOid: B, baseTipOid: 'f'.repeat(40), comments: [check(B, 'PASS', BASE)] })).turn, 'claude-check');
  // A REQUEST_CHANGES for an older head does not hold the new head in claude-fix.
  assert.equal(prTurn(pr({ headRefOid: C, baseTipOid: 'f'.repeat(40), comments: [requestChanges(B, BASE)] })).turn, 'claude-check');
});

// Codex P1 on #1378: the scheduled loop admits by the cap the next PR's review would run under. With 26 M
// PRs taken and 79 runs spent, the saved cap is 80 (79 automatic); PR 27 (M) raises it to 82 (81 automatic).
test('V3-BUDGET tick: a busy day at the saved cap still reviews the next PR, whose size raises the cap', async () => {
  const { leasePath } = await import('./collab-agents.mjs');
  const t = vnAt('2026-12-05', 0, 5);
  const p4 = dayPlan('2026-12-04');
  const intake = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(100 + i), 'M']));
  const run = (extra = {}) => {
    rmSync(leasePath(), { force: true });
    trust.writeJson(trust.dayStatePath('2026-12-05'), { codexRuns: 79, reviewIntake: intake, ...extra });
    const open = [pr({ number: 1, body: `${goodBody}\nMức: M`, files: [{ path: 'apps/web/a.ts', additions: 3 }], comments: [check(A)] })];
    const gh = { ...fakeGh({ pr: open[0], open }), json: args => args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }] : { comments: [p4] } };
    const started = [];
    const result = tick({ gh, clock: () => t, nowMs: () => t.ms, overnight: () => NIGHT_ORDER, merge: () => ({}), review: n => { started.push(n); return { status: 'posted' }; } });
    return { result, started };
  };
  assert.equal(trust.dayCap({ codexRuns: 79, reviewIntake: intake }), 80, 'the saved cap before PR 1 joins');
  assert.deepEqual(run().started, [1], 'PR 1 is admitted by the cap its own review runs under');
  assert.deepEqual(run({ codexRuns: 81 }).started, [], 'past the raised cap nothing starts');
  rmSync(trust.dayStatePath('2026-12-05'), { force: true });
});

// ---- L129 (23.12.2026): a claude-fix item that waited over an hour with no commit and no live claim is marked for takeover ----
const stall = await import('./collab-fix-stall.mjs');
const stallDate = '2026-12-23';
const stallNow = Date.parse(`${stallDate}T08:05:00Z`);
const minutesBefore = m => new Date(stallNow - m * 60000).toISOString();
const stallQueue = (open, ms = stallNow) => {
  tick({ gh: plannedGh(open, stallDate), now: { date: stallDate, hour: 15, minute: 5 }, nowMs: () => ms, merge: () => ({}), check: () => ({ status: 'skipped' }), review: () => ({}) });
  return trust.readJson(join(trust.stateDir, 'claude-queue.json'), {});
};
const stalledReview = (number, minutes, extra = {}) => pr({ number, headRefName: `agent/claude/stall-${number}`, comments: [check(A), { ...requestChanges(A), createdAt: minutesBefore(minutes) }], ...extra });

test('L129: a claude-fix PR whose REQUEST_CHANGES is 61 minutes old, with no claim and no new commit, is marked takeover', () => {
  const queue = stallQueue([stalledReview(4101, 61)]);
  const item = queue.items.find(t => t.number === 4101);
  assert.equal(item.turn ?? 'claude-fix', 'claude-fix');
  assert.equal(item.takeover, true);
  assert.equal(item.stalledSince, minutesBefore(61), 'the clock starts at the verdict on GitHub, not when the tick first saw it');
  assert.match(item.takeoverReason, /^claude-fix quá 61 phút không commit\/claim: điều phối hoặc autopilot được giao line khác$/);
  assert.deepEqual(queue.takeover, [4101]);
});

test('L129: 59 minutes is not a takeover; a live claim is not a takeover; a failed check counts like a verdict', () => {
  const young = stallQueue([stalledReview(4102, 59)]).items.find(t => t.number === 4102);
  assert.equal(young.takeover, false);
  assert.equal(young.stalledSince, minutesBefore(59));
  // A session holds the PR: the item is not offered at all, and nothing is marked for takeover.
  assert.deepEqual(claims.claimPr(4103, { session: 'line-alive' }), { ok: true, created: true });
  try {
    const held = stallQueue([stalledReview(4103, 240)]);
    assert.ok(!held.items.some(t => t.number === 4103), 'a claimed PR stays with its session');
    assert.deepEqual(held.takeover, []);
  } finally { claims.releasePr(4103, { session: 'line-alive' }); }
  // Author check FAIL @ head, posted 90 minutes ago.
  const failed = stallQueue([pr({ number: 4104, headRefName: 'agent/claude/stall-4104', comments: [{ ...check(A, 'FAIL'), createdAt: minutesBefore(90) }] })]).items.find(t => t.number === 4104);
  assert.equal(failed.takeover, true);
  assert.equal(failed.stalledSince, minutesBefore(90));
});

test('L129: a conflict has no time on GitHub, so the tick times it from the first round it saw; a new commit starts the hour over', () => {
  const conflict = head => pr({ number: 4105, headRefName: 'agent/claude/stall-4105', headRefOid: head, mergeable: 'CONFLICTING' });
  const find = q => q.items.find(t => t.number === 4105);
  assert.equal(find(stallQueue([conflict(A)], stallNow)).takeover, false, 'first sight: the hour has just started');
  assert.equal(find(stallQueue([conflict(A)], stallNow + 59 * 60000)).takeover, false, '59 minutes later');
  const later = find(stallQueue([conflict(A)], stallNow + 61 * 60000));
  assert.equal(later.takeover, true, '61 minutes after the first sight');
  assert.equal(later.stalledSince, new Date(stallNow).toISOString());
  const pushed = find(stallQueue([conflict(B)], stallNow + 62 * 60000));
  assert.equal(pushed.takeover, false, 'a new head is a new commit: the hour starts over');
  assert.equal(pushed.stalledSince, new Date(stallNow + 62 * 60000).toISOString());
});

test('L129: fail-closed: unread claims, an unreadable claim file and a missing head never mark a takeover; a stale claim does not block it', () => {
  const since = stallNow - 120 * 60000;
  assert.equal(stall.takeoverOf({ head: A, since, nowMs: stallNow }).takeover, true, 'baseline: two hours, no claim');
  assert.equal(stall.takeoverOf({ head: A, since, claimsRead: false, nowMs: stallNow }).takeover, false, 'claims folder unread');
  assert.equal(stall.takeoverOf({ head: A, since, claim: { unreadable: true }, nowMs: stallNow }).takeover, false, 'claim file unreadable');
  assert.equal(stall.takeoverOf({ head: A, since, claim: { session: 'x', at: new Date(stallNow - 30 * 60000).toISOString() }, nowMs: stallNow }).takeover, false, 'claim signalled 30 minutes ago');
  assert.equal(stall.takeoverOf({ head: A, since, claim: { session: 'x', at: new Date(stallNow - 4 * 3600000).toISOString() }, nowMs: stallNow }).takeover, true, 'a claim silent for over 3 hours (L91) is not a live claim');
  assert.equal(stall.takeoverOf({ head: 'nope', since, nowMs: stallNow }).takeover, false, 'no head');
  assert.equal(stall.takeoverOf({ head: A, since: null, nowMs: stallNow }).takeover, false, 'no start time');
  // The tracker never invents an older start than the evidence and resets on a new head.
  assert.deepEqual(stall.trackStalls({ prev: { 9: { head: A, since: 5 } }, items: [{ number: 9, head: B, evidence: null }], nowMs: 100 }), { 9: { head: B, since: 100 } });
  assert.deepEqual(stall.trackStalls({ prev: { 9: { head: A, since: 5 } }, items: [{ number: 9, head: A, evidence: 50 }], nowMs: 100 }), { 9: { head: A, since: 5 } });
  assert.deepEqual(stall.trackStalls({ prev: { 9: { head: A, since: 5 } }, items: [], nowMs: 100 }), {}, 'a PR that left claude-fix is forgotten');
});

test('#1418: the tick keeps each head\'s first-seen time, and the queue file lists the PRs the ceiling does not count', async () => {
  const { idlePath } = await import('./collab-idle.mjs');
  const date = '2026-12-26';
  const T = Date.parse('2026-12-26T04:00:00Z');
  const open = [pr({ number: 5, title: 'docs(registry): r33', comments: [check(A), requestChanges(A)] })];
  trust.writeJson(idlePath(), { 5: { head: A, since: T - 3 * 3600000 }, 99: { head: B, since: T - 9 * 3600000 } });
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, nowMs: () => T, merge: () => ({}), review: () => ({ status: 'posted' }) });
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.exempt, [{ number: 5, why: 'idle' }], 'three hours with the same head and no claim');
  assert.deepEqual(trust.readJson(idlePath(), {}), { 5: { head: A, since: T - 3 * 3600000 } }, 'the time is kept; a PR that left the list is forgotten');
  // A new commit starts the two hours over: the PR counts again.
  const pushed = [pr({ number: 5, title: 'docs(registry): r33', headRefOid: B, comments: [check(B), requestChanges(B)] })];
  tick({ gh: plannedGh(pushed, date), now: { date, hour: 11, minute: 25 }, nowMs: () => T + 600000, merge: () => ({}), review: () => ({ status: 'posted' }) });
  const after = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(after.exempt, []);
  assert.deepEqual(trust.readJson(idlePath(), {})[5], { head: B, since: T + 600000 });
});

test('#1416: the tick offers the closing step the open PRs once the plan is open, and a failing step never breaks the tick', () => {
  const date = '2026-12-26';
  const open = [pr({ number: 5, title: 'docs(registry): r33', comments: [check(A)] })];
  const seen = [];
  const logs = [];
  const result = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), log: line => logs.push(line), closeItems: options => { seen.push(options.openPrs.map(p => p.number)); assert.equal(typeof options.issues, 'function'); } });
  assert.notEqual(result.status, 'error');
  assert.deepEqual(seen, [[5]]);
  const broken = tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: () => ({ status: 'posted' }), log: line => logs.push(line), closeItems: () => { throw new Error('gh: network'); } });
  assert.notEqual(broken.status, 'error');
  assert.ok(logs.some(l => /item close failed: gh: network/.test(l)));
});

// K7 (owner 26.12.2026, #1414): a PR Codex wrote cannot be approved by Codex, so it waited for ever for a
// second reviewer and held one review slot (#975). A Claude session other than its author approves it.
const claudeReviewMod = await import('./claude-review.mjs');
const codexBody = goodBody.replace('Agent thực hiện: Claude', 'Agent thực hiện: Codex');
const codexPr = (extra = {}) => pr({ headRefName: 'agent/codex/x', body: codexBody, comments: [check(A)], ...extra });
const reviewFile = (extra = {}, base = BASE) => JSON.stringify({ base, read: ['docs/operations/collab-auto-loop-plan.md', 'scripts/collab-agents.mjs'], ran: ['node --test scripts/collab-agents.test.mjs: đạt'], output: output({ summary: 'Đã đọc spec và diff, kiểm từng nhánh từ chối, không có lỗi chặn.', ...extra }) });
const noClaim = () => null;

test('K7: a Codex-written PR goes to the Claude queue and takes no Codex run, even while Codex is limited', () => {
  const date = '2026-12-26';
  const open = [codexPr({ number: 5, title: 'docs(registry): r33' }), pr({ number: 6, title: 'docs(registry): r34', comments: [check(A)] })];
  const reviewed = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 5 }, merge: () => ({}), review: n => { reviewed.push(n); return { status: 'posted' }; } });
  assert.deepEqual(reviewed, [6], 'Codex reviews the Claude PR only');
  const queue = JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8'));
  assert.deepEqual(queue.claudeReview.map(i => i.number), [5]);
  assert.match(queue.claudeReview[0].reason, /K7/);
  const view = queueViewOf(queue, 'claude');
  assert.deepEqual(view.review.map(i => i.number), [5], 'the queue view lists it for the Claude session');
  // Codex limited: the Claude review does not wait for Codex's reset.
  const { markLimited, updateAgents } = agentsMod;
  updateAgents(state => markLimited(state, 'codex', { reason: 'usage limit', nowMs: Date.now(), untilMs: Date.now() + 3600000 }));
  const again = [];
  tick({ gh: plannedGh(open, date), now: { date, hour: 11, minute: 25 }, merge: () => ({}), review: n => { again.push(n); return { status: 'posted' }; } });
  assert.deepEqual(again, []);
  assert.deepEqual(JSON.parse(readFileSync(join(trust.stateDir, 'claude-queue.json'), 'utf8')).claudeReview.map(i => i.number), [5], 'still listed while Codex is limited');
});
const agentsMod = await import('./collab-agents.mjs');
const { queueView: queueViewOf } = await import('./collab-queue-view.mjs');
const audit = await import('./collab-audit.mjs');

test('K7: Claude approves only what Codex wrote; Codex still approves the rest', () => {
  assert.equal(agentsMod.mayApprove('claude', 'codex'), true);
  for (const author of ['claude', 'anti', null]) assert.equal(agentsMod.mayApprove('claude', author), false, `Claude does not approve ${author}`);
  assert.equal(agentsMod.mayApprove('codex', 'codex'), false);
  assert.equal(agentsMod.mayApprove('codex', 'claude'), true);
  assert.deepEqual(agentsMod.claudeReviewItems([{ number: 1 }, { number: 2 }], [codexPr({ number: 1 }), pr({ number: 2 })], ['claude', 'codex']).map(i => i.number), [1]);
  assert.deepEqual(agentsMod.claudeReviewItems([{ number: 1 }], [codexPr({ number: 1 })], ['codex', 'anti']), [], 'no Claude available: the PR waits');
});

test('K7: an independent Claude session posts a signed verdict that the merge gate counts, with the output the audit checks', () => {
  const state = { pr: codexPr() };
  const gh = fakeGh(state);
  const result = claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile(), gh, run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } });
  assert.equal(result.status, 'posted');
  assert.equal(result.verdict, 'APPROVE');
  const body = gh.calls.find(c => c[0] === 'comment')[3];
  assert.equal(trust.parseVerdict(body).sha, A);
  assert.match(body, /Reviewer: Claude \(phiên l5-reviewer, khác tác giả Codex/);
  assert.match(body, /Đã đọc: docs\/operations\/collab-auto-loop-plan\.md; scripts\/collab-agents\.mjs/);
  assert.match(body, /Đã chạy: node --test/);
  assert.match(body, new RegExp(`base=${BASE} receipt=[0-9a-f]{32} -->$`));
  assert.equal(prTurn(state.pr).turn, 'merge', 'the sealed verdict counts at the gate');
  // The night audit finds the output by its hash.
  const found = audit.readOutputs().filter(o => o.pr === 7 && o.head12 === A.slice(0, 12));
  assert.equal(found.length, 1);
  assert.match(body, new RegExp(`Output SHA-256: \`${found[0].digest}\``));
  assert.equal(audit.receipt({ number: 7, headRefOid: A, comments: state.pr.comments }, found).ok, true);
});

test('K7: Claude refuses what it must not approve: its own PR, a PR with a claim, no session, no evidence, a stale head', () => {
  const fresh = (extra = {}) => ({ pr: codexPr(extra) });
  const run = (state, over = {}) => claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile(), gh: fakeGh(state), run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 }, ...over });
  assert.match(run({ pr: pr({ comments: [check(A)] }) }).reason, /chỉ duyệt PR do Codex làm/, 'a Claude-written PR is Codex\'s');
  assert.match(run(fresh(), { claimOf: () => ({ session: 'l3-other' }) }).reason, /claim của phiên l3-other/);
  assert.match(run(fresh(), { claimOf: () => ({ unreadable: true }) }).reason, /không đọc được claim/);
  assert.match(run(fresh(), { session: null }).reason, /LA_LANH_SESSION/);
  assert.equal(run({ pr: codexPr({ comments: [] }) }).status, 'refused', 'no author check yet: not a review turn');
  const posted = fakeGh(fresh());
  for (const bad of [JSON.stringify({ base: BASE, read: [], ran: ['x'], output: output() }), JSON.stringify({ base: BASE, read: ['x'], ran: [], output: output() }), JSON.stringify({ base: BASE, read: ['x'], ran: ['y'], output: output({ summary: 'ok' }) }), JSON.stringify({ base: BASE, read: ['x'], ran: ['y'], output: output({ sha: B, summary: 'a'.repeat(60) }) }), JSON.stringify({ read: ['x'], ran: ['y'], output: output({ summary: 'a'.repeat(60) }) }), JSON.stringify({ base: 'main', read: ['x'], ran: ['y'], output: output({ summary: 'a'.repeat(60) }) }), 'not json']) {
    assert.throws(() => claudeReviewMod.claudeReviewOnce(7, { raw: bad, gh: posted, run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } }));
  }
  assert.equal(posted.calls.filter(c => c[0] === 'comment').length, 0, 'nothing was posted by any refusal');
  const moving = fakeGh(fresh());
  let reads = 0;
  moving.pr = () => { reads += 1; return structuredClone(reads > 1 ? { ...codexPr(), headRefOid: B } : codexPr()); };
  assert.equal(claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile(), gh: moving, run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } }).status, 'stale');
  assert.equal(moving.calls.filter(c => c[0] === 'comment').length, 0);
  // Codex r1 on #1415 (P1): a review made on base B1 is never signed with B2, the tip when it is posted.
  const OLD = 'd'.repeat(40);
  const older = fakeGh(fresh());
  const staleBase = claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile({}, OLD), gh: older, run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } });
  assert.equal(staleBase.status, 'stale');
  assert.match(staleBase.reason, /file review làm trên base ddddddd/);
  assert.equal(older.calls.filter(c => c[0] === 'comment').length, 0, 'nothing is posted or signed for an older base');
  // The base moves while the review is being published: refused as well, no receipt for the new tip.
  const drifting = fakeGh(fresh());
  let seen = 0;
  drifting.pr = () => { seen += 1; return structuredClone({ ...codexPr(), baseTipOid: seen > 1 ? OLD : BASE }); };
  assert.equal(claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile(), gh: drifting, run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } }).status, 'stale');
  assert.equal(drifting.calls.filter(c => c[0] === 'comment').length, 0);
  // The same policy as Codex: a blocking finding is REQUEST_CHANGES whatever the reviewer wrote.
  const blocked = claudeReviewMod.claudeReviewOnce(7, { raw: reviewFile({ findings: [finding('P1', 'correctness')] }), gh: fakeGh(fresh()), run: fakeRun().run, session: 'l5-reviewer', claimOf: noClaim, now: { date: '2026-12-26', hour: 11, minute: 0 } });
  assert.equal(blocked.verdict, 'REQUEST_CHANGES');
});

test('#1418 (Codex r1 on #1419): an unreadable claim folder exempts no PR, and an unknown author is never exempt', () => {
  const T = Date.parse('2026-12-26T04:00:00Z');
  const A1 = 'a'.repeat(40);
  const mk = (number, extra = {}) => ({ number, author: { login: 'honghanh153-creator' }, isCrossRepository: false, baseRefName: 'collab/integration', headRefName: `agent/claude/t${number}`, headRefOid: A1, isDraft: false, labels: [], body: 'Agent thực hiện: Claude', ...extra });
  const seen = { 5: { head: A1, since: T - 3 * 3600000 }, 6: { head: A1, since: T - 3 * 3600000 } };
  const args = { prs: [mk(5)], turns: [], seen, nowMs: T, available: ['claude', 'codex'] };
  assert.deepEqual(claimsTurn.exemptNow(args), [{ number: 5, why: 'idle' }], 'readable folder, no claim: the idle PR is exempt');
  // The claim folder cannot be read (here: a file stands where the folder should be, so reading it fails): no PR is exempt.
  rmSync(claims.claimDir(), { recursive: true, force: true });
  writeFileSync(claims.claimDir(), 'not a folder');
  try { assert.deepEqual(claimsTurn.exemptNow(args), [], 'unknown who holds what: nobody is exempt'); }
  finally { rmSync(claims.claimDir(), { force: true }); }
  assert.deepEqual(claimsTurn.exemptNow({ ...args, prs: [mk(6, { headRefName: 'feature/x', body: 'no author line' })] }), [], 'unknown author: counts as before, not exempt as idle');
});

test('#1418 (Codex r1 on #1419): the plan list of ten items and an incident prints the 10–12 heading and no overload warning', () => {
  const unit = n => ({ key: `item:${n}`, item: n, prs: [n], turns: [{ number: n, title: `việc ${n}`, area: 'feature', source: 'AC', userSees: 'x' }], title: `việc ${n}`, lines: [] });
  const list = (items, incidents) => ({ items: Array.from({ length: items }, (_, i) => unit(100 + i)), incidents: Array.from({ length: incidents }, (_, i) => unit(900 + i)), note: 'n', want: 0, available7w: 0, short7w: 0 });
  const ten = renderPlan({ date: '2026-12-26', hour: 8, minute: 50 }, [], { codexLeft: 12, list: list(10, 1) });
  assert.match(ten, /10–12 việc/);
  assert.doesNotMatch(ten, /3–5|Quá tải/, 'eleven in all fits the day of twelve');
  const full = renderPlan({ date: '2026-12-26', hour: 8, minute: 50 }, [], { codexLeft: 12, list: list(12, 1) });
  assert.match(full, /Quá tải: 1 sự cố cộng 12 việc vượt 12/, 'thirteen in all is over');
});
