import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
// Incident 18.11.2026: a merge reservation written by one tick test must not steer the next.
test.beforeEach(async () => (await import('./collab-reservation.mjs'))._resetReservation());
// #949 r1: Codex limits are host state; one test's limit must not stop the next test's audit.
test.beforeEach(async () => (await import('node:fs')).rmSync((await import('./collab-agents.mjs')).agentsPath(), { force: true }));
import { auditReserve, collectFacts, keepDayM4, saveFacts } from './collab-audit.mjs';
import { alertLimit, auditMarker, auditWindow, baselineMarker, baselinePath, buildPrompt, datesIn, evidenceDigest, gatherEvidence, readRecord, runAuditCodex, runBaseline, runNightAudit, upsertAudit, validateJudgement } from './collab-audit-night.mjs';
import { agentMarker, codexDailyCap, dayStatePath, readJson, writeJson } from './collab-trust.mjs';
import * as trust from './collab-trust.mjs';
import { asPosted } from './collab-test-post.mjs';
import { renderCheck } from './collab-check.mjs';
import { tick } from './collab-turn.mjs';
import { append, entry, read as readLog, recordFound } from './collab-disagree.mjs';
import { nightAudit } from './collab-tick.mjs';
import { auditReceiptResult } from './collab-run-receipt.mjs';
import { applyOnce } from './collab-writer.mjs';
import { agentStatus, noteCallResult, reserveCall } from './collab-agents.mjs';

const head = 'e'.repeat(40);
// A full approving review output (the receipt check validates it, Codex r1 on #486).
const output = JSON.stringify({ verdict: 'APPROVE', sha: head, complete: true, summary: 'ok', findings: [] });
const digest = createHash('sha256').update(output).digest('hex');
const outputs = [{ pr: 7, head12: head.slice(0, 12), digest, out: JSON.parse(output) }];
// #456 P1-B: an automatic APPROVE is signed for its PR and bound to its comment URL, as
// codex-review.mjs posts it; an unsigned copy never counts.
const approveFor = (n, createdAt) => asPosted(trust, { authorAssociation: 'OWNER', createdAt,
  body: `Review verdict: APPROVE @ ${head}\nReviewer: Codex (auto)\n\nOutput SHA-256: \`${digest}\`\n${trust.verdictSeal({ head, p2: 0, base: null, receipt: trust.signReceipt({ kind: 'verdict', pr: n, head, base: null, result: 'APPROVE', p2: 0 }) })}` });
const approve = approveFor(7, '2026-11-14T03:00:00Z');
const rebuttal = { authorAssociation: 'OWNER', createdAt: '2026-11-14T03:30:00Z', body: 'agent: Claude — không sửa P2 vì đã có test khác' };
const merged = (n, extra = {}) => ({ number: n, title: `fix: ${n}`, body: 'thân PR', headRefOid: head, createdAt: '2026-11-14T01:00:00Z', mergedAt: '2026-11-14T04:00:00Z',
  comments: [approve, rebuttal], files: [{ path: 'scripts/x.mjs' }], ...extra });
const report = (id, at, body) => ({ id, author_association: 'OWNER', created_at: at, body });

// GitHub's `updated:` qualifier matches only an issue's latest update (updatedAt, else its last event).
const updatedMatches = args => {
  const q = String(args[args.indexOf('--search') + 1] ?? '').match(/updated:(\S+)/)?.[1];
  return a => {
    if (!q) return true;
    const t = Date.parse(a.updatedAt ?? [a.createdAt, ...(a.comments ?? []).map(c => c.createdAt)].sort().at(-1));
    if (q.startsWith('>=')) return t >= Date.parse(q.slice(2));
    const [from, to] = q.split('..').map(Date.parse);
    return t >= from && t <= to;
  };
};

// A GitHub stand-in: the plan issue's comments, merged PRs, open PRs, ops alerts, and comment edits.
function fakeGh({ reports = [report(1, '2026-11-14T07:00:00Z', 'agent: Claude — báo cáo\nĐã merge #7.')], prs = [merged(7)], alerts = [], fixForward = [], older = [], fail = {} } = {}) {
  const state = { comments: [...reports], calls: [], nextId: 900 };
  const gh = {
    state,
    openPrs: () => [],
    json: args => {
      state.calls.push(args.join(' '));
      if (args[0] === 'api') {
        if (fail.list) throw new Error('gh: HTTP 502');
        const own = alerts.find(a => args[1].includes(`/issues/${a.number}/comments`));
        return [own ? structuredClone(own.allComments) : state.comments];
      }
      if (args[0] === 'pr' && args[1] === 'view') {
        if (fail.view) throw new Error('gh: HTTP 502');
        const p = [...prs, ...older].find(x => x.number === Number(args[2]));
        if (!p) throw new Error('GraphQL: Could not resolve to a PullRequest with the number of 1.');
        return structuredClone(p);
      }
      if (args[0] === 'pr') { if (fail.merged) throw new Error('gh: HTTP 502'); return structuredClone(prs); }
      if (args[0] === 'issue') { if (args.includes('fix-forward')) { if (fail.fixForward) throw new Error('gh: HTTP 502'); return structuredClone(fixForward); } return structuredClone(alerts.filter(updatedMatches(args))); }
      throw new Error(`unexpected ${args.join(' ')}`);
    },
    raw: (args, input) => {
      state.calls.push(args.slice(0, 3).join(' '));
      const body = JSON.parse(input).body;
      if (args[2] === 'PATCH') {
        if (fail.patch) { fail.patch -= 1; throw new Error('gh: HTTP 502'); }
        const id = Number(args[3].split('/').at(-1));
        const c = state.comments.find(x => x.id === id);
        if (!c) throw new Error('gh: HTTP 404');
        c.body = body;
        return '{}';
      }
      const c = report(state.nextId++, '2026-11-14T16:05:00Z', body);
      state.comments.push(c);
      if (fail.postLost) { fail.postLost = false; throw new Error('gh: timeout'); }
      return JSON.stringify(c);
    },
  };
  return gh;
}

const good = { complete: true, notes: '', M1: { measured: true, missing: '', items: [] }, M3: { measured: true, missing: '', items: [] }, unrecorded: { measured: true, missing: '', items: [] } };
const fakeCodex = (out = good, status = 'ok') => { const calls = []; const run = prompt => { calls.push(prompt); return status === 'ok' ? { status, out } : { status, error: 'x' }; }; run.calls = calls; return run; };
const at = iso => new Date(iso);
let n = 0;
const fresh = () => mkdtempSync(join(tmpdir(), `night-${n++}-`));
const deps = (extra = {}) => ({ outputs: () => outputs, issue: 133, lock: () => () => {}, disagreements: () => [], clock: () => at('2026-11-14T16:05:00Z'), ...extra });

test('the audit runs 23:00–23:29 for today and before 10:00 for yesterday, nowhere else', () => {
  assert.deepEqual(auditWindow(at('2026-11-14T16:00:00Z')), { date: '2026-11-14', final: false }, '23:00 VN');
  assert.equal(auditWindow(at('2026-11-14T15:59:00Z')), null, '22:59 VN');
  assert.equal(auditWindow(at('2026-11-14T16:30:00Z')), null, '23:30 VN');
  assert.deepEqual(auditWindow(at('2026-11-14T17:10:00Z')), { date: '2026-11-14', final: true }, '00:10 VN next day');
  assert.equal(auditWindow(at('2026-11-15T03:00:00Z')), null, '10:00 VN');
  assert.equal(runNightAudit({ gh: fakeGh(), now: at('2026-11-14T08:00:00Z'), dir: fresh(), ...deps() }).status, 'idle');
});

test('23:00 judges once, counts the run, posts one comment; later ticks do nothing', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 5 });
  const gh = fakeGh();
  const dir = fresh();
  const codex = fakeCodex();
  const run = minute => runNightAudit({ gh, now: at(`2026-11-14T16:${minute}:00Z`), dir, codex, ...deps() });
  assert.equal(run('05').status, 'judged');
  assert.equal(codex.calls.length, 1);
  assert.match(codex.calls[0], /DỮ LIỆU/, 'GitHub text is framed as data, not instructions');
  assert.deepEqual([readJson(dayStatePath(date), {}).codexRuns, readJson(dayStatePath(date), {}).auditRuns], [6, 1]);
  const record = readRecord(date, dir);
  assert.equal(record.final, false);
  assert.equal(record.metrics.M1.value, 0);
  assert.equal(gh.state.comments.filter(c => c.body.includes(auditMarker(date))).length, 1);
  assert.match(gh.state.comments.at(-1).body, /tạm tính/);
  assert.equal(run('15').status, 'done');
  assert.equal(codex.calls.length, 1, 'no second Codex run in the window');
});

test('cap spent: M1 is "chưa đo được" and Codex is not called', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: codexDailyCap });
  const dir = fresh();
  const codex = fakeCodex();
  runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir, codex, ...deps() });
  assert.equal(codex.calls.length, 0);
  assert.equal(readJson(dayStatePath(date), {}).codexRuns, codexDailyCap);
  const M1 = readRecord(date, dir).metrics.M1;
  assert.equal(M1.value, null);
  assert.ok(M1.missing.includes(`hết lượt Codex (${codexDailyCap}/${codexDailyCap})`), M1.missing);
  assert.equal(readRecord(date, dir).judgement.retry, true, 'a cap stop is retried, it does not lock the record');
});

test('busy review lock or a usage limit: nothing counted, retried on the next tick', async () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 3 });
  const dir = fresh();
  const codex = fakeCodex();
  assert.equal(runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir, codex, ...deps({ lock: () => null }) }).status, 'busy');
  assert.equal(codex.calls.length, 0);
  const limited = fakeCodex(null, 'limit');
  assert.equal(runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:10:00Z'), dir, codex: limited, ...deps() }).status, 'limit');
  assert.equal(readJson(dayStatePath(date), {}).codexRuns, 3);
  assert.equal(readRecord(date, dir), null);
  // #949 r1 (C4): the limit is kept; the next tick before the reset calls no Codex.
  assert.equal(runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:15:00Z'), dir, codex, ...deps() }).status, 'limit');
  assert.equal(codex.calls.length, 0);
  (await import('node:fs')).rmSync((await import('./collab-agents.mjs')).agentsPath(), { force: true }); // the reset passed
  assert.equal(runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:20:00Z'), dir, codex, ...deps() }).status, 'judged');
});

test('a Codex error still counts one run and leaves M1 unmeasured', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const dir = fresh();
  const failed = runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir, codex: fakeCodex(null, 'error'), ...deps() });
  assert.equal(readJson(dayStatePath(date), {}).codexRuns, 1);
  assert.match(readRecord(date, dir).metrics.M1.missing, /Codex lỗi/);
  // #858: the record is saved (`judged`), but the run receipt must say the Codex run failed.
  assert.deepEqual([failed.status, failed.codexError], ['judged', true]);
  assert.equal(auditReceiptResult(failed), 'error');
  const fine = runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex: fakeCodex(), ...deps() });
  assert.deepEqual([fine.status, fine.codexError, auditReceiptResult(fine)], ['judged', undefined, 'ok']);
});

test('after midnight: same evidence reuses the 23:00 judgement, new evidence is judged again', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 4 });
  writeJson(dayStatePath('2026-11-15'), { codexRuns: 0 });
  const dir = fresh();
  const gh = fakeGh();
  const codex = fakeCodex();
  runNightAudit({ gh, now: at('2026-11-14T16:05:00Z'), dir, codex, ...deps() });
  const later = { clock: () => at('2026-11-14T17:10:00Z') };
  assert.equal(runNightAudit({ gh, now: at('2026-11-14T17:10:00Z'), dir, codex, ...deps(later) }).status, 'updated');
  assert.equal(codex.calls.length, 1, 'M9 rose by the audit\'s own run, the comment was edited: still the same evidence');
  const record = readRecord(date, dir);
  assert.equal(record.final, true);
  assert.equal(record.judgement.final, true);
  assert.match(gh.state.comments.find(c => c.body.includes(auditMarker(date))).body, /đã chốt/);
  assert.equal(runNightAudit({ gh, now: at('2026-11-14T17:20:00Z'), dir, codex, ...deps(later) }).status, 'done');

  const dir2 = fresh();
  const gh2 = fakeGh();
  runNightAudit({ gh: gh2, now: at('2026-11-14T16:05:00Z'), dir: dir2, codex, ...deps() });
  gh2.state.comments.push(report(2, '2026-11-14T16:35:00Z', 'agent: Claude — retro 14.11\nKhông có lỗi nào.'));
  assert.equal(runNightAudit({ gh: gh2, now: at('2026-11-14T17:10:00Z'), dir: dir2, codex, ...deps(later) }).status, 'judged');
  assert.equal(codex.calls.length, 3);
  assert.equal(readJson(dayStatePath('2026-11-15'), {}).codexRuns, 1, 'the final run counts on the day it ran');
  assert.equal(readJson(dayStatePath('2026-11-15'), {}).auditRuns, undefined, 'and is not part of that day\'s M9 adjustment');
});

test('evidence digest ignores collection time and the audit\'s own Codex run', () => {
  const date = '2026-11-14';
  const gh = fakeGh();
  const facts = now => collectFacts({ date, gh, now, outputs: () => outputs, day: () => null });
  const one = gatherEvidence({ date, gh, facts: { ...facts(at('2026-11-14T16:05:00Z')), metrics: { ...facts(at('2026-11-14T16:05:00Z')).metrics, M9: { value: 10 } } }, issue: 133, outputs, disagreements: () => [], day: { auditRuns: 0 } });
  // After midnight the night audit keeps the M4 taken during the day (keepDayM4), as runNightAudit does.
  const later = keepDayM4(facts(at('2026-11-14T17:10:00Z')), facts(at('2026-11-14T16:05:00Z')));
  const two = gatherEvidence({ date, gh, facts: { ...later, metrics: { ...later.metrics, M9: { value: 11 } } }, issue: 133, outputs, disagreements: () => [], day: { auditRuns: 1 } });
  assert.equal(evidenceDigest(one), evidenceDigest(two));
  gh.state.comments[0].body += '\nThêm một câu.';
  const three = gatherEvidence({ date, gh, facts: facts(at('2026-11-14T16:05:00Z')), issue: 133, outputs, disagreements: () => [], day: null });
  assert.notEqual(evidenceDigest(one), evidenceDigest(three));
});

test('an item naming a source outside the evidence pack voids its section', () => {
  const date = '2026-11-14';
  const gh = fakeGh({ alerts: [{ number: 12, title: 'tick lỗi', body: 'x', createdAt: '2026-11-14T05:00:00Z', comments: [] }],
    prs: [merged(7), merged(9, { title: 'fix: unrelated', comments: [] })] });
  const ev = gatherEvidence({ date, gh, facts: collectFacts({ date, gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }), issue: 133, outputs, disagreements: () => [], day: null });
  assert.deepEqual(ev.approved.map(p => p.key), ['pr#7'], 'only PRs with a real review receipt can be linked');
  const ok = validateJudgement({ ...good,
    M1: { measured: true, missing: '', items: [{ report: 'r1', claim: 'Đã merge #7.', source: 'pr#7', why: 'x' }, { report: 'r1', claim: 'đã merge #7.', source: 'pr#7', why: 'trùng' }] },
    M3: { measured: true, missing: '', items: [{ candidate: 'alert#12', pr: 'pr#7', why: 'y' }] },
    unrecorded: { measured: true, missing: '', items: [{ pr: 'pr#7', evidence: 'c2', claude: 'không sửa', codex: 'P2' }] } }, ev);
  assert.deepEqual([ok.M1.value, ok.M3.value, ok.unrecorded.value], [1, 1, 1], 'duplicates count once');
  const forged = validateJudgement({ ...good, M1: { measured: true, missing: '', items: [{ report: 'r9', claim: 'x', source: 'pr#7', why: 'x' }] } }, ev);
  assert.equal(forged.M1.value, null);
  assert.equal(validateJudgement({ ...good, M1: { measured: true, missing: '', items: [{ report: 'r1', claim: 'x', source: 'theo trí nhớ', why: 'x' }] } }, ev).M1.value, null, 'a source with no key');
  assert.equal(validateJudgement({ ...good, M3: { measured: true, missing: '', items: [{ candidate: 'alert#12', pr: 'pr#9', why: 'cùng file' }] } }, ev).M3.value, null, 'a PR without a receipt');
  assert.equal(validateJudgement({ ...good, unrecorded: { measured: true, missing: '', items: [{ pr: 'pr#9', evidence: 'c1', claude: 'a', codex: 'b' }] } }, ev).unrecorded.value, null, 'evidence of another PR');
  const partial = validateJudgement({ ...good, complete: false, notes: 'gói quá dài' }, ev);
  assert.deepEqual([partial.M1.value, partial.M3.value, partial.unrecorded.value], [null, null, null]);
  const noLog = gatherEvidence({ date, gh, facts: ev.facts ? collectFacts({ date, gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }) : null, issue: 133, outputs, disagreements: null, day: null });
  assert.equal(validateJudgement(good, noLog).unrecorded.value, null, 'no disagreement log: never 0');
});

test('reports that do not fit are listed as omitted and cannot be judged', () => {
  const date = '2026-11-14';
  const long = 'x'.repeat(5900);
  const reports = Array.from({ length: 8 }, (_, i) => report(i + 1, `2026-11-14T0${i}:00:00Z`, long));
  reports.push(report(50, '2026-11-14T09:00:00Z', `${agentMarker} status-board -->`));
  const gh = fakeGh({ reports });
  const ev = gatherEvidence({ date, gh, facts: collectFacts({ date, gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }), issue: 133, outputs, disagreements: () => [], day: null });
  assert.equal(ev.reports.length, 8, 'the status board is not a report');
  assert.equal(ev.reports.filter(r => r.omitted).length, 2);
  const out = validateJudgement({ ...good, M1: { measured: true, missing: '', items: [{ report: 'r8', claim: 'x', source: 'day', why: 'x' }] } }, ev);
  assert.equal(out.M1.value, null);
  assert.match(validateJudgement(good, ev).M1.missing, /2 báo cáo/);
  assert.ok(buildPrompt(ev).length < 120000);
});

test('posting edits the day\'s comment; a failed edit or a lost response never makes a second one', () => {
  const date = '2026-11-14';
  const body = v => `bản ${v}\n${auditMarker(date)}`;
  const gh = fakeGh({ reports: [] });
  const id = upsertAudit(gh, 133, date, body(1), null);
  assert.equal(upsertAudit(gh, 133, date, body(2), { issue: 133, commentId: id }), id);
  assert.equal(gh.state.comments.length, 1);
  assert.equal(upsertAudit(gh, 133, date, body(3), null), id, 'cache lost: found by marker');
  const flaky = fakeGh({ reports: [], fail: { patch: 1 } });
  const first = upsertAudit(flaky, 133, date, body(1), null);
  assert.throws(() => upsertAudit(flaky, 133, date, body(2), { issue: 133, commentId: first }), /502/);
  assert.equal(flaky.state.comments.length, 1, 'PATCH 502 does not POST');
  const lost = fakeGh({ reports: [], fail: { postLost: true } });
  assert.throws(() => upsertAudit(lost, 133, date, body(1), null), /timeout/);
  upsertAudit(lost, 133, date, body(2), null);
  assert.equal(lost.state.comments.length, 1, 'a POST whose response was lost is found again');
  const gone = fakeGh({ reports: [] });
  assert.equal(upsertAudit(gone, 133, date, body(1), { issue: 133, commentId: 4242 }), 900, 'a deleted comment is created again');
});

test('a judgement stored before a failed post is posted again without Codex', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const gh = fakeGh({ fail: { list: false } });
  const dir = fresh();
  const codex = fakeCodex();
  const realRaw = gh.raw;
  gh.raw = () => { throw new Error('gh: HTTP 502'); };
  assert.equal(runNightAudit({ gh, now: at('2026-11-14T16:05:00Z'), dir, codex, ...deps() }).status, 'error');
  assert.ok(readRecord(date, dir).judgement, 'judgement saved before posting');
  gh.raw = realRaw;
  assert.equal(runNightAudit({ gh, now: at('2026-11-14T16:15:00Z'), dir, codex, ...deps() }).status, 'updated');
  assert.equal(codex.calls.length, 1);
  assert.equal(gh.state.comments.filter(c => c.body.includes(auditMarker(date))).length, 1);
});

test('re-running the facts by hand keeps Codex\'s judgement', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const dir = fresh();
  const gh = fakeGh();
  runNightAudit({ gh, now: at('2026-11-14T16:05:00Z'), dir, codex: fakeCodex(), ...deps() });
  saveFacts(collectFacts({ date, gh, now: at('2026-11-14T16:20:00Z'), outputs: () => outputs, day: () => null }), dir);
  const record = readRecord(date, dir);
  assert.ok(record.judgement);
  assert.equal(record.metrics.M1.value, 0);
});

test('the Codex runner reads its own schema output and reports limits', () => {
  const ok = runAuditCodex('p', { run: (bin, args) => { writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify(good)); return ''; } });
  assert.deepEqual(ok, { status: 'ok', out: good });
  const args = [];
  runAuditCodex('p', { run: (bin, a) => { args.push(...a); writeFileSync(a[a.indexOf('-o') + 1], '{}'); } });
  assert.ok(args.includes('read-only') && args.includes('--ephemeral'));
  assert.match(args[args.indexOf('--output-schema') + 1], /collab-audit-schema\.json$/);
  assert.equal(runAuditCodex('p', { run: () => { throw Object.assign(new Error('exit 1'), { stderr: 'You hit your usage limit' }); } }).status, 'limit');
  assert.equal(runAuditCodex('p', { run: (bin, a) => { writeFileSync(a[a.indexOf('-o') + 1], 'not json'); } }).status, 'error');
});

// The tick: the audit never breaks it, and reviews leave one Codex run for the audit.
const A = 'a'.repeat(40);
const goodBody = [
  '- Mức: M — script vòng tự động',
  ...['G1 Tài liệu: plan §3', 'G2 UI/UX: không áp dụng, không đụng giao diện', 'G3 Câu chữ: không có câu mới', 'G4 BE: không áp dụng', 'G5 FE: không áp dụng',
    'G6 QC: node --test', 'G7 Bảo mật: không đụng phiên, quyền, dữ liệu cá nhân hay log', 'G8 Data privacy: không thu dữ liệu', 'G9 Release: không áp dụng cho PR vào integration', 'G10 Chi phí / license: không'].map(l => `- ${l}`),
  'Người dùng thấy gì: không trực tiếp (vận hành)',
].join('\n');
// The live tip of integration, and a PASS signed for it (#456 P1-A and P1-B).
const BASE = 'f'.repeat(40);
const passed = asPosted(trust, { authorAssociation: 'OWNER', createdAt: '2026-11-13T01:00:00Z',
  body: renderCheck({ head: A, status: 'PASS', exitCode: 0, seconds: 1, date: 'x', base: BASE, receipt: trust.signReceipt({ kind: 'check', pr: 7, head: A, base: BASE, result: 'PASS' }) }) });
const tickPr = () => ({ number: 7, title: 'ops: x', author: { login: 'honghanh153-creator' }, isCrossRepository: false, state: 'OPEN', isDraft: false, baseRefName: 'collab/integration',
  headRefName: 'agent/claude/x', headRefOid: A, baseTipOid: BASE, mergeable: 'MERGEABLE', labels: [], createdAt: '2026-11-13T00:00:00Z', body: goodBody, files: [{ path: 'scripts/x.mjs' }],
  comments: [passed] });
const plannedGh = date => ({
  pr: () => tickPr(), openPrs: () => [tickPr()], raw: () => '',
  json: args => (args[0] === 'issue' && args[1] === 'list' ? [{ number: 50, title: 'Kế hoạch chạy tự động hằng ngày' }]
    : { comments: [{ authorAssociation: 'OWNER', createdAt: `${date}T01:50:00Z`, body: `${agentMarker} daily-plan date=${date} -->` }] }),
});

test('tick: a failing audit is logged and the tick still runs', () => {
  const date = '2026-12-02';
  const logs = [];
  const result = tick({ gh: plannedGh(date), now: { date, hour: 23, minute: 5 }, merge: () => ({}), review: () => ({ status: 'posted' }), log: l => logs.push(l), audit: () => { throw new Error('boom'); } });
  assert.equal(result.status, 'ran');
  assert.ok(logs.some(l => /night audit failed: boom/.test(l)));
});

test('tick: reviews stop one run short of the cap, which is kept for the night audit', () => {
  const date = '2026-12-03';
  writeJson(dayStatePath(date), { codexRuns: codexDailyCap - auditReserve });
  const started = [];
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 0 }, merge: () => ({}), review: number => { started.push(number); return { status: 'posted' }; } });
  assert.deepEqual(started, []);
  writeJson(dayStatePath(date), { codexRuns: codexDailyCap - auditReserve - 1 });
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 10 }, merge: () => ({}), review: number => { started.push(number); return { status: 'posted' }; } });
  assert.deepEqual(started, [7]);
  assert.ok(readFileSync(new URL('./codex-review.mjs', import.meta.url), 'utf8').match(/(dayCap|reviewCap)\([^;]*\) - auditReserve/) !== null, 'direct automatic reviews keep the reserve too');
});

test('tick: Codex out of quota is not called before its reset; the PR waits for an independent review (three-agent A/B)', () => {
  const date = '2026-12-05';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const started = [];
  const review = number => { started.push(number); return { status: 'posted' }; };
  const logs = [];
  const limited = { codex: { status: 'limited', untilMs: Date.now() + 3600000, until: 'later' } };
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 0 }, merge: () => ({}), review, log: l => logs.push(l), agents: () => limited });
  assert.deepEqual(started, [], 'no Codex call while limited');
  assert.ok(logs.some(l => /chờ review độc lập/.test(l)));
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 10 }, merge: () => ({}), review, agents: () => ({ codex: { ...limited.codex, untilMs: Date.now() - 1 } }) });
  assert.deepEqual(started, [7], 'after the reset one probe call goes out');
});

test('tick: every round asks for the coordinator lease; without it no turn runs and an expired lease alerts (#948 b)', () => {
  const date = '2026-12-06';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const started = [];
  const alerts = [];
  const asked = [];
  const review = number => { started.push(number); return { status: 'posted' }; };
  const wait = { action: 'wait', lease: null, reason: 'hết hạn nhưng chưa có bằng chứng việc cũ đã dừng', alert: 'Lease điều phối của codex đã hết hạn' };
  const r = tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 0 }, merge: () => ({}), review, alert: a => alerts.push(a), lease: args => { asked.push(args.available); return wait; } });
  assert.equal(r.status, 'lease-wait');
  assert.deepEqual(started, [], 'no review without the lease');
  assert.deepEqual(alerts, [wait.alert]);
  assert.deepEqual(asked, [['claude', 'codex', 'anti']]);
  const held = tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 10 }, merge: () => ({}), review, lease: () => ({ action: 'renew', lease: { holder: 'claude', epoch: 3 }, reason: 'gia hạn' }) });
  assert.notEqual(held.status, 'lease-wait');
  assert.deepEqual(started, [7], 'with the lease the round runs');
  assert.ok(readFileSync(new URL('./collab-turn.mjs', import.meta.url), 'utf8').includes('lease = tickLease'), 'the launchd tick uses the real lease by default');
});

// L23: the 11–13.11 baseline with the same collector.
const baseReports = () => ['11', '12', '13'].map((d, i) => report(i + 1, `2026-11-${d}T07:00:00Z`, `agent: Claude — báo cáo ${d}.11`));

test('baseline: each day goes through the night collector once, one summary comment, re-runs cost nothing', () => {
  writeJson(dayStatePath('2026-11-14'), { codexRuns: 6 });
  const dir = fresh();
  const gh = fakeGh({ reports: baseReports() });
  const codex = fakeCodex();
  const seen = [];
  const audit = opts => { seen.push(opts.window); return runNightAudit(opts); };
  const result = runBaseline({ from: '2026-11-11', to: '2026-11-13', gh, dir, audit, codex, ...deps() });
  assert.deepEqual(datesIn('2026-11-11', '2026-11-13'), ['2026-11-11', '2026-11-12', '2026-11-13']);
  assert.deepEqual(seen, ['11', '12', '13'].map(d => ({ date: `2026-11-${d}`, final: true })));
  assert.equal(result.status, 'ok');
  assert.equal(codex.calls.length, 3);
  const day14 = readJson(dayStatePath('2026-11-14'), {});
  assert.deepEqual([day14.codexRuns, day14.baselineRuns, day14.auditRuns], [9, 3, undefined], 'counted on the day it ran, labelled as baseline');
  const posts = () => gh.state.comments.filter(c => c.body.includes(baselineMarker('2026-11-11', '2026-11-13')));
  assert.equal(posts().length, 1);
  assert.equal(gh.state.comments.filter(c => c.body.includes('experiment-audit')).length, 0, 'no comment per day');
  assert.match(posts()[0].body, /\| M8 bất đồng \| chưa đo được \| chưa đo được \| chưa đo được \|/);
  runBaseline({ from: '2026-11-11', to: '2026-11-13', gh, dir, codex, ...deps() });
  assert.equal(codex.calls.length, 3, 'final days are not judged again');
  assert.equal(posts().length, 1);
  assert.equal(readJson(dayStatePath('2026-11-14'), {}).codexRuns, 9);
  assert.ok(readJson(baselinePath('2026-11-11', '2026-11-13', dir), null).days.every(d => d.final));
  const ev = gatherEvidence({ date: '2026-11-14', gh, facts: collectFacts({ date: '2026-11-14', gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }), issue: 133, outputs, disagreements: () => [], day: null });
  assert.ok(ev.reports.every(r => !String(r.body).includes('experiment-baseline')), 'the baseline comment is not an owner report for M1');
});

test('baseline keeps the night audit\'s reserved run; a cap stop keeps finished days and retries later', () => {
  writeJson(dayStatePath('2026-11-14'), { codexRuns: codexDailyCap - auditReserve - 1 });
  const dir = fresh();
  const gh = fakeGh({ reports: baseReports() });
  const codex = fakeCodex();
  runNightAudit({ gh, dir, window: { date: '2026-11-13', final: true }, post: false, codex, ...deps({ clock: () => at('2026-11-13T10:00:00Z') }) });
  const before13 = readRecord('2026-11-13', dir).judgement.judgedAt;
  runBaseline({ from: '2026-11-11', to: '2026-11-13', gh, dir, codex, ...deps() });
  assert.equal(codex.calls.length, 2, 'day 11 judged with the last free run; day 12 stopped by the reserve; day 13 already final');
  assert.equal(readJson(dayStatePath('2026-11-14'), {}).codexRuns, codexDailyCap - auditReserve);
  assert.equal(readRecord('2026-11-12', dir).judgement.retry, true);
  assert.equal(typeof readRecord('2026-11-12', dir).metrics.M2.value, 'number', 'machine facts are kept without Codex');
  assert.equal(readRecord('2026-11-13', dir).judgement.judgedAt, before13);
  assert.equal(runNightAudit({ gh, now: at('2026-11-14T16:10:00Z'), dir, codex, ...deps() }).status, 'judged', 'the night audit still has its run');
  writeJson(dayStatePath('2026-11-15'), { codexRuns: 0 });
  runBaseline({ from: '2026-11-11', to: '2026-11-13', gh, dir, codex, ...deps({ clock: () => at('2026-11-15T03:00:00Z') }) });
  assert.equal(readRecord('2026-11-12', dir).judgement.retry, undefined, 'the stopped day is judged on a later run');
  const limited = fakeCodex(null, 'limit');
  const dir2 = fresh();
  const r = runBaseline({ from: '2026-11-11', to: '2026-11-13', gh, dir: dir2, codex: limited, post: false, ...deps({ clock: () => at('2026-11-15T03:00:00Z') }) });
  assert.deepEqual(r.days.map(d => d.status), ['limit', 'limit', 'limit']);
  assert.equal(limited.calls.length, 1, 'a usage limit stops the run');
});

test('baseline days: M4 and M8 stay unmeasured even when the logs exist today', () => {
  const gh = fakeGh();
  const log = () => [{ date: '2026-11-12', pr: 7, winner: 'codex' }];
  const facts = collectFacts({ date: '2026-11-12', gh, now: at('2026-11-14T16:00:00Z'), outputs: () => outputs, day: () => null, disagreements: log, lessons: () => ({ done: 1, open: 2, overdue: 0 }) });
  assert.equal(facts.metrics.M8.value, null);
  assert.equal(facts.metrics.M4.value, null);
  const ev = gatherEvidence({ date: '2026-11-12', gh, facts, issue: 133, outputs, disagreements: log, day: null });
  assert.equal(validateJudgement(good, ev).unrecorded.value, null);
  assert.equal(collectFacts({ date: '2026-11-14', gh, now: at('2026-11-14T16:00:00Z'), outputs: () => outputs, day: () => null }).metrics.M8.value, null, 'no log module: never 0');
});

// Codex r1 on #493: M3 sees fix-forward issues and older origin PRs; a failed source is never 0.
const evidenceFor = (gh, extra = {}) => gatherEvidence({ date: '2026-11-14', gh, facts: collectFacts({ date: '2026-11-14', gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }),
  issue: 133, outputs, disagreements: () => [], day: null, ...extra });
const linked = (candidate, pr) => ({ ...good, M3: { measured: true, missing: '', items: [{ candidate, pr, why: 'thay đổi đã merge gây ra lỗi' }] } });
const fixForwardIssue = { number: 20, title: '[fix-forward] PR #7 @ eeeeeee: 1 P2', body: `Từ review tự động của PR #7.\n${agentMarker} fix-forward pr=7 -->`, createdAt: '2026-11-14T05:00:00Z' };

test('M3: a fix-forward issue alone is an escape candidate linked to the PR it names', () => {
  const gh = fakeGh({ fixForward: [fixForwardIssue] });
  const ev = evidenceFor(gh);
  assert.deepEqual(ev.fixForward.map(f => f.key), ['fixforward#20']);
  assert.deepEqual(ev.approved.map(p => p.key), ['pr#7']);
  assert.deepEqual(collectFacts({ date: '2026-11-14', gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }).metrics.M3.candidates.fixForward, [{ issue: 20, title: fixForwardIssue.title }]);
  const out = validateJudgement(linked('fixforward#20', 'pr#7'), ev);
  assert.deepEqual([out.M3.value, out.M3.of], [1, 1]);
  assert.match(buildPrompt(ev), /fixforward#20/);
});

test('M3: an alert naming a PR merged five days earlier is linked to it', () => {
  const old = merged(3, { createdAt: '2026-11-09T01:00:00Z', mergedAt: '2026-11-09T04:00:00Z', baseRefName: 'collab/integration', comments: [approveFor(3, '2026-11-09T03:00:00Z')] });
  const gh = fakeGh({ older: [old], alerts: [{ number: 12, title: 'tick lỗi', body: 'Lỗi từ khi merge PR #3.', createdAt: '2026-11-14T05:00:00Z', comments: [] }] });
  const outs = [...outputs, { ...outputs[0], pr: 3 }];
  const ev = evidenceFor(gh, { outputs: outs });
  assert.ok(gh.state.calls.some(c => c.startsWith('pr view 3 ')), 'the named PR is fetched by number');
  assert.deepEqual(ev.approved.map(p => p.key), ['pr#3', 'pr#7']);
  assert.equal(validateJudgement(linked('alert#12', 'pr#3'), ev).M3.value, 1);
  const notPr = evidenceFor(fakeGh({ alerts: [{ number: 12, title: 'tick lỗi', body: 'Xem PR #404.', createdAt: '2026-11-14T05:00:00Z', comments: [] }] }));
  assert.equal(notPr.errors.origins, undefined, 'a number that is not a PR is skipped, not a read failure');
});

test('M3: a failed fetch of fix-forward issues or of a named PR leaves M3 unmeasured, never 0', () => {
  const alert = { number: 12, title: 'tick lỗi', body: 'Lỗi từ khi merge PR #3.', createdAt: '2026-11-14T05:00:00Z', comments: [] };
  const view = evidenceFor(fakeGh({ alerts: [alert], fail: { view: true } }));
  assert.match(view.errors.origins, /PR #3/);
  const a = validateJudgement(good, view).M3;
  assert.equal(a.value, null);
  assert.match(a.missing, /PR #3/);
  const ff = evidenceFor(fakeGh({ fail: { fixForward: true } }));
  assert.equal(ff.fixForward, null);
  assert.equal(validateJudgement(good, ff).M3.value, null);
  const facts = collectFacts({ date: '2026-11-14', gh: fakeGh({ fail: { fixForward: true } }), now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null });
  assert.match(facts.metrics.M3.missing, /fix-forward/);
});

// A past day audited later (baseline): its alerts have been updated since (#530).
const pastDay = '2026-11-11';
const evidenceOn = (gh, date = pastDay) => gatherEvidence({ date, gh, facts: collectFacts({ date, gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }),
  issue: 133, outputs, disagreements: () => [], day: null });

test('M3: an alert of a past day stays a candidate after it is updated on a later day', () => {
  const opened = { number: 12, title: 'tick lỗi', body: 'mở ngày 11', createdAt: '2026-11-11T05:00:00Z', comments: [{ createdAt: '2026-11-14T03:00:00Z', body: 'Lặp lại ngày 14' }] };
  const recurred = { number: 13, title: 'merge lỗi', body: 'mở ngày 9', createdAt: '2026-11-09T05:00:00Z',
    comments: [{ createdAt: '2026-11-11T02:00:00Z', body: 'Lặp lại ngày 11' }, { createdAt: '2026-11-14T02:00:00Z', body: 'Lặp lại ngày 14' }] };
  const otherDay = { number: 14, title: 'khác', body: 'mở ngày 9', createdAt: '2026-11-09T05:00:00Z', comments: [{ createdAt: '2026-11-14T02:00:00Z', body: 'Lặp lại ngày 14' }] };
  const gh = fakeGh({ alerts: [opened, recurred, otherDay] });
  const ev = evidenceOn(gh);
  assert.ok(gh.state.calls.some(c => c.includes('ops-alert') && c.includes(`updated:>=${pastDay}T00:00:00+07:00`)), 'the search keeps later updates');
  assert.deepEqual(ev.alerts.map(a => a.key), ['alert#12', 'alert#13'], 'picked by the audited day, not by the latest update');
  assert.deepEqual(ev.alerts.map(a => a.events.map(e => e.text)), [['mở ngày 11'], ['Lặp lại ngày 11']], 'only that day\'s events');
  assert.equal(validateJudgement(good, ev).M3.of, 2);
});

test('M3: an alert past 100 comments is read in full; a full search page leaves M3 unmeasured', () => {
  const old = Array.from({ length: 100 }, (_, i) => ({ createdAt: `2026-11-01T0${i % 10}:00:00Z`, body: `cũ ${i}` }));
  const busy = { number: 15, title: 'tick lỗi', body: 'mở ngày 1', createdAt: '2026-11-01T05:00:00Z', updatedAt: '2026-11-14T02:00:00Z', comments: old,
    allComments: [{ created_at: '2026-11-11T04:00:00Z', body: 'Lặp lại ngày 11' }, { created_at: '2026-11-14T02:00:00Z', body: 'Lặp lại ngày 14' }] };
  const gh = fakeGh({ alerts: [busy] });
  const ev = evidenceOn(gh);
  assert.ok(gh.state.calls.some(c => c.startsWith(`api repos/honghanh153-creator/la-lanh/issues/15/comments?since=${new Date(`${pastDay}T00:00:00+07:00`).toISOString()}`)));
  assert.deepEqual(ev.alerts.map(a => [a.key, a.events.map(e => e.text)]), [['alert#15', ['Lặp lại ngày 11']]]);
  const many = Array.from({ length: alertLimit }, (_, i) => ({ number: 100 + i, title: 'x', body: 'x', createdAt: '2026-11-11T05:00:00Z', comments: [] }));
  const capped = evidenceOn(fakeGh({ alerts: many }));
  assert.equal(capped.alerts, null);
  assert.match(capped.errors.alerts, /1000/);
  assert.equal(validateJudgement(good, capped).M3.value, null, 'never 0');
});

test('M1: every key a source cites must be in the pack; day needs day evidence', () => {
  const ev = evidenceFor(fakeGh());
  const m1 = source => validateJudgement({ ...good, M1: { measured: true, missing: '', items: [{ report: 'r1', claim: 'Đã merge #7.', source, why: 'x' }] } }, ev).M1.value;
  assert.equal(m1('pr#7'), 1);
  assert.equal(m1('pr#7 and pr#999999'), null, 'one invented key voids the item');
  assert.equal(m1('day'), null, 'no day evidence: day is not a source');
  assert.equal(m1('fact:M1'), null, 'an unmeasured fact is not a source');
  const withDay = evidenceFor(fakeGh(), { day: { planned: [7], mergedToday: [] } });
  assert.equal(validateJudgement({ ...good, M1: { measured: true, missing: '', items: [{ report: 'r1', claim: 'x', source: 'day', why: 'x' }] } }, withDay).M1.value, 1);
});

test('a throwing output reader leaves M2 and M3 unmeasured with a reason', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  const dir = fresh();
  const gh = fakeGh({ fixForward: [fixForwardIssue] });
  runNightAudit({ gh, now: at('2026-11-14T16:05:00Z'), dir, codex: fakeCodex(linked('fixforward#20', 'pr#7')), ...deps({ outputs: () => { throw new Error('EACCES: logs'); } }) });
  const M = readRecord(date, dir).metrics;
  assert.equal(M.M2.value, null);
  assert.match(M.M2.missing, /output Codex.*EACCES/);
  assert.equal(M.M3.value, null);
  assert.match(M.M3.missing, /output Codex/);
  assert.equal(M.M1.value, 0, 'M1 does not need the receipts');
});

test('L22: the tick night audit reads the disagreement log written by collab-disagree', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 0 });
  append(entry({ pr: 7, claude: 'giữ cách cũ', codex: 'đổi tên hàm', winner: 'codex', at: at('2026-11-14T05:00:00Z') }));
  const dir = fresh();
  const codex = fakeCodex();
  // Only the tick's own wiring supplies the log: no disagreements option is passed here.
  const result = nightAudit(fakeGh(), { window: { date, final: false }, dir, codex, lock: () => () => {}, outputs: () => outputs, issue: 133, lessons: null, post: false, clock: () => at('2026-11-14T16:05:00Z') });
  assert.equal(result.status, 'judged');
  const M8 = readRecord(date, dir).metrics.M8;
  assert.equal(M8.value, 1, JSON.stringify(M8));
  assert.equal(M8.codex, 1);
  assert.match(codex.calls[0], /"winner":"codex"/, 'Codex sees the log to find unrecorded disagreements');
});

// Owner 15.11.2026 ("thêm 20 lượt nữa cho codex nhé"): a day grant raises every cap; the night
// audit keeps its reserve.
test('owner grant: 20 extra runs (recorded on the fixed base) let the tick review past the base cap and the audit use the last run, reserve kept', () => {
  const date = '2026-12-04';
  const grant = { ownerExtraCodex: { granted: 20, base: codexDailyCap, used: 0, log: [] } };
  const started = [];
  writeJson(dayStatePath(date), { codexRuns: codexDailyCap, ...grant });
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 0 }, merge: () => ({}), review: number => { started.push(number); return { status: 'posted' }; } });
  assert.deepEqual(started, [7], 'past the base cap, inside the grant');
  writeJson(dayStatePath(date), { codexRuns: codexDailyCap + 20 - auditReserve, ...grant });
  tick({ gh: plannedGh(date), now: { date, hour: 12, minute: 10 }, merge: () => ({}), review: number => { started.push(number); return { status: 'posted' }; } });
  assert.deepEqual(started, [7], 'the last run of the grant stays reserved for the night audit');
  // The audit itself may use that reserved run, and no more.
  const auditDate = '2026-11-14';
  writeJson(dayStatePath(auditDate), { codexRuns: codexDailyCap + 20 - 1, ...grant });
  const codex = fakeCodex();
  runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex, ...deps() });
  assert.equal(codex.calls.length, 1, 'the reserve run is spent by the audit');
  writeJson(dayStatePath(auditDate), { codexRuns: codexDailyCap + 20, ...grant });
  const codex2 = fakeCodex();
  const dir2 = fresh();
  runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: dir2, codex: codex2, ...deps() });
  assert.equal(codex2.calls.length, 0);
  assert.ok(readRecord(auditDate, dir2).metrics.M1.missing.includes(`hết lượt Codex (${codexDailyCap + 20}/${codexDailyCap + 20})`));
  // Without a grant nothing changes.
  assert.equal(trust.dayCap({}), codexDailyCap);
  assert.equal(trust.dayCap({ ownerExtraCodex: { granted: -5 } }), codexDailyCap);
});

// #828 item 2: at 40 000 characters the pack dropped most PR comments (17.11: 132 of 199), so M1 and
// the unrecorded disagreements were "chưa đo được" on five of seven experiment days.
test('#828: a busy day of PR comments fits the pack; what is still left out makes the count a lower bound', () => {
  const date = '2026-11-14';
  const t = i => new Date(Date.parse('2026-11-14T02:00:00Z') + i * 20000).toISOString();
  const owner = (i, body) => ({ authorAssociation: 'OWNER', createdAt: t(i), body });
  const busy = [];
  for (let i = 0; i < 60; i += 1) busy.push(owner(busy.length, `Review verdict: REQUEST_CHANGES @ ${head}\nReviewer: Codex (auto)\n\n${'phát hiện '.repeat(140)}`));
  for (let i = 0; i < 70; i += 1) busy.push(owner(busy.length, `Author check: PASS @ ${head}\n\nNguồn: CI ${'x'.repeat(400)}`));
  for (let i = 0; i < 70; i += 1) busy.push(owner(busy.length, `Tự đồng bộ: nhánh đi sau collab/integration và merge sạch. ${'y'.repeat(400)}`));
  const gh = fakeGh({ prs: [merged(7, { comments: [approve, ...busy] })] });
  const facts = collectFacts({ date, gh, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null });
  const ev = gatherEvidence({ date, gh, facts, issue: 133, outputs, disagreements: () => [], day: null });
  assert.equal(ev.prComments.length, 201);
  assert.equal(ev.prComments.filter(c => c.omitted).length, 0, 'every comment of a 200-comment day is in the pack');
  const cut = ' [...truncated]'.length;
  assert.ok(ev.prComments.filter(c => c.kind === 'sync').every(c => c.body.length <= 160 + cut), 'a sync notice is cut to its line');
  assert.ok(ev.prComments.filter(c => c.kind === 'check').every(c => c.body.length <= 200 + cut));
  assert.equal(validateJudgement(good, ev).unrecorded.missing, undefined, 'full coverage: no note');
  assert.match(buildPrompt(ev), /omitted/, 'the prompt says how to treat comments that did not fit');

  const huge = Array.from({ length: 160 }, (_, i) => owner(i, `Review verdict: REQUEST_CHANGES @ ${head}\nReviewer: Codex (auto)\n\n${'z'.repeat(1600)}`));
  const gh2 = fakeGh({ prs: [merged(7, { comments: [approve, ...huge] })] });
  const ev2 = gatherEvidence({ date, gh: gh2, facts: collectFacts({ date, gh: gh2, now: at('2026-11-14T16:05:00Z'), outputs: () => outputs, day: () => null }), issue: 133, outputs, disagreements: () => [], day: null });
  const hidden = ev2.prComments.filter(c => c.omitted).length;
  assert.ok(hidden > 0);
  const out = validateJudgement(good, ev2);
  assert.equal(out.unrecorded.value, 0);
  assert.match(out.unrecorded.missing, new RegExp(`^${hidden}/161 comment không đưa vào gói; số là cận dưới$`), 'a count over a partial pack says it is a lower bound');
  assert.match(out.M1.missing, /cận dưới/);
});

// #828 item 2: on 19.11 the audit found a disagreement on #738 that nobody logged, and M8 stayed 0.
test('#828: a final judgement writes the disagreement it found into the log once; a re-run adds nothing', () => {
  const date = '2026-11-14';
  writeJson(dayStatePath(date), { codexRuns: 4 });
  writeJson(dayStatePath('2026-11-15'), { codexRuns: 0 });
  const path = join(fresh(), 'disagreements.jsonl');
  const found = { ...good, unrecorded: { measured: true, missing: '', items: [{ pr: 'pr#7', evidence: 'c2', claude: 'không sửa P2', codex: 'nên sửa P2' }] } };
  const codex = fakeCodex(found);
  const dir = fresh();
  const gh = fakeGh();
  const opts = { gh, dir, codex, recordFound: args => recordFound({ ...args, path }), ...deps({ clock: () => at('2026-11-14T17:10:00Z') }) };
  runNightAudit({ ...opts, now: at('2026-11-14T16:05:00Z') });
  assert.equal(readLog(path).length, 0, 'a provisional judgement writes nothing');
  assert.equal(runNightAudit({ ...opts, now: at('2026-11-14T17:10:00Z') }).status, 'updated', 'the final record reuses the 23:00 judgement');
  assert.equal(codex.calls.length, 1);
  const log = readLog(path);
  assert.equal(log.length, 1);
  assert.deepEqual([log[0].pr, log[0].date, log[0].source, log[0].winner], [7, date, 'audit', 'unknown']);
  assert.equal(runNightAudit({ ...opts, now: at('2026-11-14T17:20:00Z') }).status, 'done');
  assert.deepEqual(recordFound({ date, items: found.unrecorded.items, path }), [], 'the same finding again adds nothing');
  assert.equal(readLog(path).length, 1);
  const facts = collectFacts({ date, gh, now: at('2026-11-15T03:00:00Z'), outputs: () => outputs, day: () => null, disagreements: () => readLog(path) });
  assert.deepEqual([facts.metrics.M8.value, facts.metrics.M8.audit], [1, 1], 'M8 counts it, marked as written by the audit');
});

// #949 r1 (C4): a Codex limit kept until a later reset: the audit calls nothing and counts nothing.
test('a kept Codex limit stops the night audit before Codex', () => {
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  writeJson(agentsFile, { codex: { status: 'limited', untilMs: Date.parse('2026-11-14T17:05:00Z') } });
  writeJson(dayStatePath('2026-11-14'), { codexRuns: 5 });
  const codex = fakeCodex();
  const result = runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex, agentsFile, ...deps() });
  assert.equal(result.status, 'limit');
  assert.equal(codex.calls.length, 0);
  assert.equal(readJson(dayStatePath('2026-11-14'), {}).codexRuns, 5);
});

// #949 r2 (N1): a record that fails to save after the run was counted. The retry calls Codex again
// on the same evidence; both real calls are counted.
test('night audit: a retry after a failed save counts the second real call too', () => {
  const day = '2026-11-14';
  writeJson(dayStatePath(day), { codexRuns: 5 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  const codex = fakeCodex();
  const dir = fresh();
  let saves = 0;
  const save = (record, d) => { saves++; if (saves === 1) throw new Error('disk full'); writeJson(join(d, `${record.date}.json`), record); return record; };
  const opts = { gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir, codex, agentsFile, post: false, save, ...deps() };
  const first = runNightAudit(opts);
  assert.equal(first.status, 'error');
  runNightAudit({ ...opts, gh: fakeGh() });
  assert.equal(codex.calls.length, 2, 'Codex was called twice');
  assert.equal(readJson(dayStatePath(day), {}).codexRuns, 7, 'and both calls are counted');
});

// #949 r3 (N1 writer busy, Codex 29.11): the count is written before Codex starts. A busy writer
// stops the run with no call; the retry makes one call and counts it once.
test('night audit: a busy writer stops before Codex; the retry makes one call and one count', () => {
  const day = '2026-11-14';
  writeJson(dayStatePath(day), { codexRuns: 5 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  const codex = fakeCodex();
  const dir = fresh();
  let busy = true;
  const count = (path, key, change, opts) => (busy ? { status: 'busy' } : applyOnce(path, key, change, opts));
  const opts = { gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir, codex, agentsFile, post: false, count, ...deps() };
  const first = runNightAudit(opts);
  assert.equal(first.status, 'busy');
  assert.equal(codex.calls.length, 0, 'no Codex call while the count cannot be written');
  assert.equal(readJson(dayStatePath(day), {}).codexRuns, 5);
  assert.equal(readRecord(day, dir), null);
  busy = false;
  assert.equal(runNightAudit({ ...opts, gh: fakeGh() }).status, 'judged');
  assert.equal(codex.calls.length, 1, 'one call');
  assert.equal(readJson(dayStatePath(day), {}).codexRuns, 6, 'one count');
  assert.equal(runNightAudit({ ...opts, gh: fakeGh() }).status, 'done', 'the saved judgement is not run again');
  assert.equal(codex.calls.length, 1);
  assert.equal(readJson(dayStatePath(day), {}).codexRuns, 6);
});

// #949 r4: the one probe after a reset is not spent when the count cannot be written. The audit
// runs with the real reserveCall on a real agents file; only the day writer answers busy.
test('night audit: a busy writer gives back the reset probe; the retry calls Codex at once', () => {
  const day = '2026-11-14';
  writeJson(dayStatePath(day), { codexRuns: 5 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  writeJson(agentsFile, { codex: { status: 'limited', untilMs: Date.parse('2026-11-14T16:00:00Z'), probedAtMs: null } });
  const codex = fakeCodex();
  let busy = true;
  const count = (path, key, change, opts) => (busy ? { status: 'busy' } : applyOnce(path, key, change, opts));
  const opts = { gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex, agentsFile, post: false, count, ...deps() };
  assert.equal(runNightAudit(opts).status, 'busy');
  assert.equal(codex.calls.length, 0);
  assert.equal(readJson(agentsFile, {}).codex.probedAtMs ?? null, null, 'the probe is given back');
  assert.equal(agentStatus(readJson(agentsFile, {}), 'codex', Date.parse('2026-11-14T16:06:00Z')), 'probe');
  busy = false;
  assert.equal(runNightAudit({ ...opts, gh: fakeGh() }).status, 'judged', 'the retry is not held for an hour');
  assert.equal(codex.calls.length, 1);
  assert.equal(readJson(agentsFile, {}).codex.status, 'available');
});

// #949 r3: a limit answer is not a run; the count written before the call is taken back.
test('night audit: a limit answer takes back the count written before the call', () => {
  const day = '2026-11-14';
  writeJson(dayStatePath(day), { codexRuns: 5, auditRuns: 1 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  const result = runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex: fakeCodex(null, 'limit'), agentsFile, post: false, ...deps() });
  assert.equal(result.status, 'limit');
  const after = readJson(dayStatePath(day), {});
  assert.deepEqual([after.codexRuns, after.auditRuns], [5, 1]);
});

// #949 r2 (A1): a Codex error after a probe is not a recovery.
test('night audit: a Codex error leaves Codex limited after the probe', () => {
  writeJson(dayStatePath('2026-11-14'), { codexRuns: 5 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  writeJson(agentsFile, { codex: { status: 'limited', untilMs: Date.parse('2026-11-14T15:00:00Z') } });
  runNightAudit({ gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), dir: fresh(), codex: fakeCodex(undefined, 'error'), agentsFile, post: false, ...deps() });
  assert.equal(readJson(agentsFile, {}).codex.status, 'limited');
});

// #949 r6 (result generation): another caller hits the Codex limit while the audit's call is still
// running. The audit's late success must not clear that newer limit or its reset; a rerun before the
// reset calls nothing.
test('night audit r6: a late success keeps a newer limit and its reset; no call before the reset', () => {
  const day = '2026-11-14';
  writeJson(dayStatePath(day), { codexRuns: 5 });
  const agentsFile = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  const nowMs = Date.parse('2026-11-14T16:05:00Z');
  const reset = Date.parse('2026-11-14T17:05:00Z');
  const inner = fakeCodex();
  const codex = prompt => {
    const other = reserveCall('codex', { path: agentsFile, nowMs });
    assert.equal(other.ok, true);
    noteCallResult('codex', { limited: true, untilMs: reset, slot: other, path: agentsFile, nowMs });
    return inner(prompt);
  };
  const opts = { gh: fakeGh(), now: at('2026-11-14T16:05:00Z'), agentsFile, post: false, ...deps() };
  assert.equal(runNightAudit({ ...opts, dir: fresh(), codex }).status, 'judged');
  const after = readJson(agentsFile, {}).codex;
  assert.equal(after.status, 'limited', 'the late success does not clear the newer limit');
  assert.equal(after.untilMs, reset, 'and keeps its reset');
  const again = fakeCodex();
  assert.equal(runNightAudit({ ...opts, gh: fakeGh(), dir: fresh(), codex: again }).status, 'limit');
  assert.equal(again.calls.length, 0, 'no call before the reset');
  assert.equal(readJson(dayStatePath(day), {}).codexRuns, 6, 'only the real call is counted');
});
