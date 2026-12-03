import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { claimPr, readClaims, releasePr } from './collab-pr-claim.mjs';
import { buildView, collect, parseCover, parseExecutionNext, parseTime, publish, renderView, wakeRounds } from './collab-state-view.mjs';

const now = Date.parse('2026-12-01T23:30:00+07:00');
const pr = (number, labels = []) => ({ number, title: `t${number}`, labels: labels.map(name => ({ name })) });

test('parseTime reads offsets with and without a colon', () => {
  assert.equal(parseTime('2026-12-01T21:55:57+0700'), Date.parse('2026-12-01T21:55:57+07:00'));
  assert.equal(parseTime('2026-12-01T21:55:57+07:00'), Date.parse('2026-12-01T14:55:57Z'));
  assert.equal(parseTime('nope'), null);
  assert.equal(parseTime(null), null);
});

test('stale is judged by the source\'s own time, not by a fresh file', () => {
  const view = buildView({
    openPrs: [], prStates: {}, present: { 'claude-status.json': true },
    claudeStatus: { at: '2026-11-29T13:52:14+07:00' },
    codexStatus: { at: '2026-12-01T23:25:10+07:00' },
    board: { meta: { luc: '2026-11-30T21:06:09+07:00' } },
    executionNext: '# Việc hiện hành, cập nhật 2026-12-01T23:25:45+07:00\n1. x\n',
    decisions: '', decisionsAt: now,
  }, { now });
  const stale = view.findings.filter(f => f.kind === 'stale').map(f => f.source);
  assert.deepEqual(stale.sort(), ['claude-status.json', 'plan-b/bang-viec.json']);
  assert.equal(view.sources.find(s => s.name === 'codex-status.json').state, 'fresh');
});

test('a directive still "not acknowledged" with an ACK file naming it is a contradiction', () => {
  const name = 'owner-overnight-execution-directive-20261201.json';
  const base = { openPrs: [], decisions: '', directives: [{ name, doc: { status: 'started_not_yet_acknowledged_by_Claude' } }] };
  const none = buildView({ ...base, acks: [] }, { now });
  assert.equal(none.findings.some(f => f.kind === 'contradiction'), false);
  const acked = buildView({ ...base, acks: [{ name: 'claude-ack-overnight.json', doc: { at: '2026-12-01T21:55:57+0700', acknowledges: [`three-agent/${name}`] } }] }, { now });
  const found = acked.findings.find(f => f.kind === 'contradiction');
  assert.ok(found);
  assert.deepEqual(found.files, [name, 'claude-ack-overnight.json']);
  // An acknowledged directive is no contradiction.
  const done = buildView({ ...base, directives: [{ name, doc: { status: 'acknowledged' } }], acks: [{ name: 'a.json', doc: { acknowledges: [name] } }] }, { now });
  assert.equal(done.findings.some(f => f.kind === 'contradiction'), false);
});

test('an execution-next item naming only merged or closed PRs is flagged; one with an open PR is not', () => {
  const view = buildView({
    openPrs: [pr(800)], prStates: { 797: 'MERGED', 800: 'OPEN', 770: 'CLOSED' }, decisions: '',
    executionNext: '# x cập nhật 2026-12-01T23:25:45+07:00\n1. #797 đã merge, giữ #1013.\n2. #800 đang chạy CI, chờ #797.\n3. Không có PR.\n4. #770 đã đóng\n   và #797 merge.\n',
  }, { now });
  const done = view.findings.filter(f => f.kind === 'doneInPlan');
  // Item 1 names #1013 (an issue, state unknown): not every ref is closed, so it is not flagged.
  assert.deepEqual(done.map(f => f.item), [4]);
  assert.deepEqual(done[0].prs, [770, 797]);
});

test('needs-owner PRs the decisions file never names are a gap', () => {
  const openPrs = [pr(734, ['needs-owner']), pr(800, ['needs-owner']), pr(801), pr(903, ['needs-owner'])];
  const view = buildView({ openPrs, decisions: '#734 chỉ là nhắc. #900–#904 đi kèm.' }, { now });
  const gap = view.findings.find(f => f.kind === 'ownerLabelGap');
  // "#900–#904" names only #900 and #904: a range is not read as covering #903.
  assert.deepEqual(gap.prs, [800, 903]);
  assert.deepEqual(view.needsOwner, [734, 800, 903]);
  const unread = buildView({ openPrs, decisions: null }, { now });
  assert.ok(unread.findings.some(f => f.kind === 'source' && /việc chờ duyệt/.test(f.text)));
});

test('support items acknowledged long ago and never resolved are flagged', () => {
  const items = {
    old: { status: 'ack', ackAt: '2026-11-29T23:12:43+07:00', resolvedAt: null },
    fresh: { status: 'ack', ackAt: '2026-12-01T23:00:00+07:00', resolvedAt: null },
    done: { status: 'resolved', ackAt: '2026-11-29T22:48:18+07:00', resolvedAt: '2026-11-30T20:33:23+07:00' },
  };
  const view = buildView({ openPrs: [], decisions: '', supportQueue: { items } }, { now });
  assert.deepEqual(view.findings.filter(f => f.kind === 'supportOpen').map(f => f.id), ['old']);
});

test('a claim on a PR that is no longer open is flagged; an unread PR list flags nothing about claims', () => {
  const claims = { 800: { session: 'local_a' }, 797: { session: 'local_b' } };
  const view = buildView({ openPrs: [pr(800)], decisions: '', claims }, { now });
  assert.deepEqual(view.findings.filter(f => f.kind === 'claims').map(f => f.pr), [797]);
  const blind = buildView({ openPrs: null, decisions: '', claims }, { now });
  assert.equal(blind.findings.some(f => f.kind === 'claims'), false);
  assert.ok(blind.findings.some(f => f.kind === 'source'));
});

test('parseCover reads the section, the reader and the read time of one receipt line', () => {
  const c = parseCover('execution-next.md section 2026-12-01T22:38:30 (new, 9 items) - read by la-lanh-autopilot 2026-12-01T22:52+07:00. TAKEN: item 1');
  assert.equal(c.section, Date.parse('2026-12-01T22:38:30+07:00'));
  assert.equal(c.readAt, Date.parse('2026-12-01T22:52:00+07:00'));
  assert.equal(c.reader, 'la-lanh-autopilot');
  assert.equal(c.again, false);
  const human = parseCover('execution-next.md section 2026-12-01T23:01:24 (9 items) - read by coordinator session local_x at 23:05.', 42);
  assert.equal(human.reader, 'coordinator');
  assert.equal(human.readAt, 42);
  assert.equal(parseCover("execution-next.md 'Viec dang lam' 2026-11-30T23:51:49 (unchanged) - read again by la-lanh-autopilot 2026-12-01T08:50+07:00").again, true);
  assert.equal(parseCover('Codex 20:10, 20:31 sections'), null);
});

test('wakeRounds keeps the first read of each section and marks the hourly task as unattended', () => {
  const status = {
    handoffReceiptHistory: [
      { readAt: '2026-12-01T22:52:00+07:00', covers: [
        'execution-next.md section 2026-12-01T22:38:30 (new) - read by la-lanh-autopilot 2026-12-01T22:52+07:00',
        "execution-next.md 'Viec dang lam' 2026-11-30T23:51:49 (unchanged) - read again by la-lanh-autopilot 2026-12-01T09:50+07:00",
        "execution-next.md 'Viec dang lam' 2026-11-30T23:51:49 - read by la-lanh-autopilot 2026-12-01T07:50+07:00; TAKEN",
      ] },
    ],
    handoffReceipt: { readAt: '2026-12-01T23:08:40+07:00', covers: ['execution-next.md section 2026-12-01T23:01:24 (9 items) - read by coordinator session local_x at 23:05.'] },
  };
  const rounds = wakeRounds(status);
  assert.deepEqual(rounds.map(r => [r.latencyMs / 60000, r.unattended]), [[478 + 11 / 60, true], [13.5, true], [7 + 16 / 60, false]]);
});

test('the newest plan section with no receipt past the wake limit is a wake finding', () => {
  const plan = '# x cập nhật 2026-12-01T22:00:00+07:00\n1. a\n';
  const late = buildView({ openPrs: [], decisions: '', executionNext: plan, claudeStatus: { at: '2026-12-01T23:00:00+07:00' } }, { now });
  assert.ok(late.findings.some(f => f.kind === 'wake'));
  assert.equal(late.wake.latest.receipt, null);
  const read = buildView({ openPrs: [], decisions: '', executionNext: plan, claudeStatus: { at: '2026-12-01T23:00:00+07:00', handoffReceipt: { readAt: '2026-12-01T22:50:00+07:00', covers: ['execution-next.md section 2026-12-01T22:00:00 - read by la-lanh-autopilot 2026-12-01T22:50+07:00'] } } }, { now });
  assert.equal(read.findings.some(f => f.kind === 'wake'), false);
  assert.equal(read.wake.unattendedWithinLimit, 1);
  const recent = buildView({ openPrs: [], decisions: '', executionNext: '# x cập nhật 2026-12-01T23:00:00+07:00\n' }, { now });
  assert.equal(recent.findings.some(f => f.kind === 'wake'), false);
});

test('parseExecutionNext joins wrapped lines to their item', () => {
  const p = parseExecutionNext('# Việc hiện hành, cập nhật 2026-12-01T23:25:45.887836+07:00\n1. a #1\n   b #2\n2. c\n');
  assert.equal(p.at, Date.parse('2026-12-01T23:25:45.887+07:00'));
  assert.deepEqual(p.items, [{ n: 1, text: 'a #1 b #2' }, { n: 2, text: 'c' }]);
});

const digest = dir => {
  const h = createHash('sha256');
  const walk = d => { for (const f of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else h.update(p).update(readFileSync(p)); } };
  walk(dir);
  return h.digest('hex');
};

test('collect only reads: every source file is byte-identical afterwards, and publish writes only its own folder', () => {
  const root = mkdtempSync(join(tmpdir(), 'state-view-'));
  const shared = join(root, 'shared');
  const audit = join(root, 'audit');
  mkdirSync(join(shared, 'plan-b'), { recursive: true });
  mkdirSync(audit);
  writeFileSync(join(shared, 'execution-next.md'), '# x cập nhật 2026-12-01T23:25:45+07:00\n1. #797 xong\n');
  writeFileSync(join(shared, 'claude-status.json'), JSON.stringify({ at: '2026-11-29T13:52:14+07:00' }));
  writeFileSync(join(shared, 'codex-status.json'), JSON.stringify({ at: '2026-12-01T23:25:10+07:00' }));
  writeFileSync(join(shared, 'plan-b', 'bang-viec.json'), JSON.stringify({ meta: { luc: '2026-11-30T21:06:09+07:00' }, rows: [] }));
  writeFileSync(join(shared, 'claude-support-queue.json'), JSON.stringify({ items: {} }));
  writeFileSync(join(shared, 'owner-overnight-execution-directive-x.json'), JSON.stringify({ status: 'started_not_yet_acknowledged_by_Claude' }));
  writeFileSync(join(audit, 'claude-ack-x.json'), JSON.stringify({ at: '2026-12-01T21:55:57+0700', acknowledges: ['owner-overnight-execution-directive-x.json'] }));
  const decisionsFile = join(root, 'viec.md');
  writeFileSync(decisionsFile, '# Việc chờ chị duyệt\n\nBản 1, cập nhật 01.12.2026 (23:26).\n#734\n');
  const before = digest(root);
  const sourcesBefore = digest(shared) + digest(audit) + readFileSync(decisionsFile, 'utf8');
  const gh = args => (args.includes('open') ? [pr(734, ['needs-owner']), pr(800, ['needs-owner'])] : [{ number: 797, state: 'MERGED' }, { number: 800, state: 'OPEN' }]);
  const src = collect({ shared, auditDirs: [audit], decisionsFile, gh, claims: () => ({ ok: true, claims: {} }), progressDir: join(root, 'none') });
  assert.equal(digest(root), before);
  assert.equal(src.decisionsAt, Date.parse('2026-12-01T23:26:00+07:00'));
  const view = buildView(src, { now });
  const kinds = new Set(view.findings.map(f => f.kind));
  for (const k of ['stale', 'contradiction', 'doneInPlan', 'ownerLabelGap']) assert.ok(kinds.has(k), k);
  const out = join(root, 'shadow');
  publish(view, out);
  assert.deepEqual(readdirSync(out).sort(), ['history', 'state-view.json', 'state-view.md']);
  assert.equal(readdirSync(join(out, 'history')).length, 1);
  assert.match(readFileSync(join(out, 'state-view.md'), 'utf8'), /Bảng tình trạng \(chỉ đọc\)/);
  // The sources outside the shadow folder are still untouched after publishing.
  assert.equal(digest(shared) + digest(audit) + readFileSync(decisionsFile, 'utf8'), sourcesBefore);
});

// CLAIM-UNKNOWN (Codex review of 9ca93b29, 02.12.2026): an unreadable claim folder read as "no claims".
test('an unread claim folder is unknown with a warning; an empty read and a claim stay distinct', () => {
  const denied = Object.assign(new Error('denied'), { code: 'EACCES' });
  assert.deepEqual(readClaims({ list: () => { throw denied; } }), { ok: false, error: 'EACCES' });
  assert.deepEqual(readClaims({ list: () => { throw Object.assign(new Error('none'), { code: 'ENOENT' }); } }), { ok: true, claims: {} }, 'no claim folder yet is a clean empty read');
  assert.equal(claimPr(812, { session: 'local_view_test' }).ok, true);
  assert.equal(readClaims().claims[812].session, 'local_view_test');
  assert.equal(releasePr(812, { session: 'local_view_test' }).released, true);
  assert.deepEqual(readClaims(), { ok: true, claims: {} });

  const noGh = () => { throw new Error('offline'); };
  const view = claims => buildView(collect({ gh: noGh, claims, progressDir: join(tmpdir(), 'none-state-view') }), { now });
  const warned = v => v.findings.filter(f => f.kind === 'source' && /claim PR/.test(f.text)).map(f => f.text);
  for (const [why, claims] of [['folder error', () => readClaims({ list: () => { throw denied; } })], ['reader throws', () => { throw denied; }], ['old empty object', () => ({})]]) {
    const v = view(claims);
    assert.equal(v.claims, null, why);
    assert.equal(warned(v).length, 1, why);
    assert.match(renderView(v), /claim: không rõ \(không đọc được\)/, why);
  }
  assert.match(warned(view(() => readClaims({ list: () => { throw denied; } })))[0], /EACCES/);
  const empty = view(() => ({ ok: true, claims: {} }));
  assert.deepEqual([empty.claims, warned(empty)], [[], []]);
  assert.match(renderView(empty), /claim: không\n/);
  const held = view(() => ({ ok: true, claims: { 812: { session: 'local_a' }, 813: { unreadable: true } } }));
  assert.deepEqual([held.claims, warned(held)], [[812, 813], []]);
  assert.match(renderView(held), /claim: #812, #813/);
  assert.deepEqual(held.findings.filter(f => f.kind === 'claims' && f.severity === 'warn').map(f => f.pr), [813], 'an unreadable claim file is still a claim');
});

test('renderView shows every finding and the wake rounds', () => {
  const view = buildView({ openPrs: [pr(800, ['needs-owner'])], decisions: '', executionNext: '# x cập nhật 2026-12-01T21:00:00+07:00\n' }, { now });
  const md = renderView(view);
  assert.match(md, /needs-owner: #800/);
  assert.match(md, /#800/);
  assert.match(md, /chưa nhận/);
});
