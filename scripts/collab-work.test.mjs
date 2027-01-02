import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.LA_LANH_COLLAB_HOME = mkdtempSync(join(tmpdir(), 'collab-work-'));
const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { claimedCriteria, ghFetch, issueCriteria, itemStatus, plannedWork, renderProgress, workHistoryLimit, workProgress, workRef } = await import('./collab-work.mjs');

// Synthetic issue and PRs only.
const sha = n => String(n).repeat(40).slice(0, 40);
const trust = await import('./collab-trust.mjs');
const { asPosted } = await import('./collab-test-post.mjs');
// #456 P1-B: the APPROVE is signed for its PR and bound to its comment URL, as codex-review.mjs posts it.
// The verdict comes one minute before its merge: a verdict posted after the merge is not its evidence (L55).
const approved = (n, mergedAt = '2026-11-14T01:01:00Z') => asPosted(trust, { authorAssociation: 'OWNER', createdAt: new Date(Date.parse(mergedAt) - 60000).toISOString(),
  body: `Review verdict: APPROVE @ ${sha(n)}\nReviewer: Codex\n${trust.verdictSeal({ head: sha(n), p2: 0, base: null, receipt: trust.signReceipt({ kind: 'verdict', pr: n, head: sha(n), base: null, result: 'APPROVE', p2: 0 }) })}` });
const merged = (number, body, mergedAt, { reviewed = true } = {}) => ({ number, body, mergedAt, state: 'MERGED', baseRefName: 'collab/integration', headRefOid: sha(number), comments: reviewed ? [approved(number, mergedAt)] : [] });
const issue = '## Mục tiêu cho người dùng\n\nx\n\n## Tiêu chí đạt\n\n- [ ] Người dùng thấy tóm tắt\n- [x] AC07 mở được căn cứ\n- [ ]\n\n## Phối hợp hiện tại\n\n- Trạng thái: đang làm\n';

test('a PR names its item and the criteria it meets; the issue lists its criteria', () => {
  assert.equal(workRef('Related: #5\nViệc: #12\n'), 12);
  assert.equal(workRef('Việc: #ISSUE_NUMBER'), null, 'the template line is not an item');
  assert.deepEqual([...claimedCriteria('Tiêu chí đạt: TC1, ac07')], ['TC1', 'AC07']);
  assert.deepEqual([...claimedCriteria('Tiêu chí đạt: <mã tiêu chí trong mục "Tiêu chí đạt" của issue mà PR này làm xong, cách nhau dấu phẩy; để trống nếu chưa xong>')], [], 'the template placeholder claims nothing');
  assert.deepEqual(issueCriteria(issue), ['TC1', 'AC07'], 'an empty template line is not a criterion; a ticked box proves nothing either');
  assert.deepEqual(issueCriteria('## Tiêu chí đạt\n\n- [ ]\n'), []);
});

test('two PRs for one item count once; a merge without all criteria is not a finished item', () => {
  const prs = [merged(1, 'Việc: #12\nTiêu chí đạt: TC1', '2026-11-14T03:00:00Z'), merged(2, 'Việc: #12\nTiêu chí đạt: AC07', '2026-11-14T05:00:00Z')];
  const s = itemStatus(issue, prs);
  assert.equal(s.metAt, '2026-11-14T05:00:00Z');
  assert.deepEqual(s.prs, [1, 2]);
  const half = itemStatus(issue, prs.slice(0, 1));
  assert.equal(half.metAt, null);
  assert.deepEqual(half.missing, ['AC07']);
  const unreviewed = itemStatus(issue, [prs[0], merged(2, 'Việc: #12\nTiêu chí đạt: AC07', '2026-11-14T05:00:00Z', { reviewed: false })]);
  assert.equal(unreviewed.metAt, null, 'a merge without Codex APPROVE of its head is not evidence');
  assert.equal(itemStatus('## Tiêu chí đạt\n\n- [ ]\n', [merged(3, 'Việc: #12\nTiêu chí đạt: TC1', '2026-11-14T03:00:00Z')]).metAt, null, 'no criteria: never met');
  const fetch = () => ({ body: issue, prs });
  const p = workProgress({ date: '2026-11-14', planned: [{ item: 12 }, { pr: 40 }], fetch });
  assert.deepEqual({ picked: p.picked, finished: p.finished, unlinked: p.unlinked }, { picked: 1, finished: [12], unlinked: [40] });
  assert.equal(renderProgress(p), 'Việc đạt tiêu chí: 1/1 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#40), không tính.');
});

test('an item met on an earlier day is not counted again for a follow-up PR today', () => {
  const prs = [merged(1, 'Việc: #12\nTiêu chí đạt: TC1, AC07', '2026-11-13T09:00:00Z'), merged(2, 'Việc: #12\nTiêu chí đạt: TC1', '2026-11-14T03:00:00Z')];
  const p = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: () => ({ body: issue, prs }) });
  assert.deepEqual(p.finished, []);
  assert.deepEqual(p.open, [], 'met yesterday: not open either');
  // The day is the Vietnam day: 18:30Z on the 13th is 01:30 on the 14th in Vietnam.
  const late = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: () => ({ body: issue, prs: [merged(1, 'Việc: #12\nTiêu chí đạt: TC1, AC07', '2026-11-13T18:30:00Z')] }) });
  assert.deepEqual(late.finished, [12]);
});

test('the items of the day are fixed at plan time and a failed read is unmeasured, not zero', () => {
  const turns = [{ number: 1, item: 12 }, { number: 2, item: 12 }, { number: 3, item: null }];
  assert.deepEqual(plannedWork(turns), [{ item: 12 }, { pr: 3 }], 'two PRs of one item are one planned item');
  const broken = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: () => { throw new Error('gh: timeout'); } });
  assert.match(renderProgress(broken), /^Việc đạt tiêu chí: chưa đo được \(gh: timeout\)\.$/);
});

// Codex r1 on #496 (P2): a positional TC2 collided with a line that names TC2, so one PR claiming
// TC2 met both criteria. Ambiguous criteria now leave the item unmeasured and never finished.
test('a criterion id used by two lines leaves the item unmeasured; one claim never meets both', () => {
  const body = '## Tiêu chí đạt\n\n- [ ] TC2: render summary\n- [ ] preserve offline state\n';
  const s = itemStatus(body, [merged(1, 'Việc: #12\nTiêu chí đạt: TC2', '2026-11-14T03:00:00Z')]);
  assert.equal(s.metAt, null, 'a PR claiming only TC2 does not finish both criteria');
  assert.deepEqual(s.ambiguous, ['TC2']);
  const p = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: () => ({ body, prs: [merged(1, 'Việc: #12\nTiêu chí đạt: TC2', '2026-11-14T03:00:00Z')] }) });
  assert.deepEqual({ finished: p.finished, open: p.open, unclear: p.unclear }, { finished: [], open: [], unclear: [{ item: 12, ids: ['TC2'] }] });
  assert.equal(renderProgress(p), 'Việc đạt tiêu chí: 0/1 việc đã chọn đạt đủ tiêu chí; 1 việc chưa đo được vì có tiêu chí trùng mã (#12: TC2).');
  assert.deepEqual(itemStatus('## Tiêu chí đạt\n\n- [ ] AC01 a\n- [ ] AC01 b\n', []).ambiguous, ['AC01'], 'a repeated explicit id is ambiguous too');
  assert.equal(itemStatus('## Tiêu chí đạt\n\n- [ ] TC1: a\n- [ ] b\n', []).ambiguous, undefined, 'a named id in its own position is not a collision');
});

// Codex r1 on #496 (P2): the history read took at most 50 PRs and treated them as all of them.
test('a PR history that fills the read limit is unmeasured, not complete', () => {
  const issueBody = { body: issue };
  const many = n => Array.from({ length: n }, (_, i) => merged(100 + i, 'Việc: #12\nTiêu chí đạt: TC1', '2026-11-14T03:00:00Z'));
  const gh = prs => ({ calls: [], json(args) { this.calls.push(args); return args[0] === 'issue' ? issueBody : prs; } });
  const full = gh(many(workHistoryLimit));
  const p = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: ghFetch(full) });
  assert.equal(renderProgress(p), `Việc đạt tiêu chí: chưa đo được (việc #12 có từ ${workHistoryLimit} PR trở lên, chưa đọc hết).`);
  assert.equal(full.calls[1][full.calls[1].indexOf('--limit') + 1], String(workHistoryLimit));
  const below = workProgress({ date: '2026-11-14', planned: [{ item: 12 }], fetch: ghFetch(gh(many(workHistoryLimit - 1))) });
  assert.equal(below.unmeasured, undefined, 'one PR under the limit is the whole history');
  assert.deepEqual(below.open, [{ item: 12, missing: ['AC07'] }]);
});

// #1422: a bold line after the criteria (`**DoD:** …`) was read as a list item, so every such item got a phantom
// TC5 that no PR could claim and the machine never saw it as met.
test('#1422: a bold line after the criteria is not a criterion; real list markers still are', () => {
  const body = '## Tiêu chí đạt\n- AC1: một\n- AC2: hai\n**DoD:** báo cáo số thật.\n\n## Cách thực hiện\n';
  assert.deepEqual(issueCriteria(body), ['AC1', 'AC2']);
  assert.deepEqual(issueCriteria('## Tiêu chí đạt\n\n- [ ] một\n* hai\n  - **AC3**: ba\n- [x] bốn\n**Kết quả:** x\n'), ['TC1', 'TC2', 'AC3', 'TC4']);
  const met = itemStatus(body, [merged(1, 'Việc: #12\nTiêu chí đạt: AC1, AC2', '2026-12-26T03:00:00Z')]);
  assert.deepEqual([met.missing, Boolean(met.metAt)], [[], true], 'the item is met once AC1 and AC2 are claimed');
});

// #1123: #1265 wrote "#1123 AC3; #1120 AC4" and the reader gave #1123 the AC4 of #1120.
test('#1123: a criterion named for another item is not credited to this one', () => {
  const claims = (item, line) => [...claimedCriteria(`Việc: #${item}\nTiêu chí đạt: ${line}`)];
  assert.deepEqual(claims(1123, '#1123 AC3; #1120 AC4'), ['AC3']);
  assert.deepEqual(claims(1266, '#1123 AC3; #1120 AC4'), [], 'neither criterion is the PR item\'s own');
  assert.deepEqual(claims(12, '#13 AC1, AC2–AC3; #12 AC4, AC5'), ['AC4', 'AC5'], 'the item number carries over the list');
  assert.deepEqual(claims(12, '#12 AC1–AC2 và #13 AC3–AC4'), ['AC1', 'AC2'], 'two ranges in one part');
  assert.deepEqual(claims(714, '#714 AC1–AC5'), ['AC1', 'AC2', 'AC3', 'AC4', 'AC5'], 'a genuine 5th criterion still counts');
  assert.deepEqual(claims(12, 'AC1, AC2 (#13 AC4 còn thiếu); AC3'), ['AC1'], 'a note after an id still disqualifies it');

  const body = '## Tiêu chí đạt\n- AC1: một\n- AC2: hai\n- AC3: ba\n- AC4: bốn\n**DoD:** một báo cáo.\n';
  const prs = [
    merged(1147, 'Việc: #1123\nTiêu chí đạt: AC1, AC2 (AC3 và AC4 chưa đạt; #1123 vẫn mở)', '2026-12-12T03:00:00Z'),
    merged(1265, 'Việc: #1123\nTiêu chí đạt: #1123 AC3; #1120 AC4', '2026-12-19T01:00:00Z'),
  ];
  const s = itemStatus(body, prs);
  // AC2 stays missing on purpose: the #1147 line is not the template's id list, and "AC3 (một phần)" must not pass.
  assert.deepEqual([s.criteria, s.missing, s.metAt], [['AC1', 'AC2', 'AC3', 'AC4'], ['AC2', 'AC4'], null]);
  assert.deepEqual(claims(12, 'AC3 (một phần)'), []);
  assert.deepEqual(issueCriteria(body.replace('**DoD:**', '- AC5: năm\n**DoD:**')), ['AC1', 'AC2', 'AC3', 'AC4', 'AC5'], 'a real 5th criterion is still listed');
});
