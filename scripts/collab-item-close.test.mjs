// #1416 (G1, owner 26.12.2026): the machine closes a 7-week item whose criteria are all met, with the evidence.
// Synthetic numbers only.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { agentMarker, assertAgentBody } from './collab-trust.mjs';
import { closeCap, closeEveryMs, closeFinishedItems, closeMarker, closingComment, evidenceOf } from './collab-item-close.mjs';
import { label7w } from './collab-quota.mjs';

const body3 = '## Tiêu chí đạt\n- AC1 một\n- AC2 hai\n- AC3 ba\n';
const issue = (number, labels = [label7w], progress = { pr: 900, missing: [], by: {} }) => ({ number, title: `t${number}`, labels: labels.map(name => ({ name })), body: body3, progress });
const merged = (number, ids, mergedAt) => ({ number, body: `Việc: #X\nTiêu chí đạt: ${ids.join(', ')}`, mergedAt });
const allReviewed = () => true;
const fakeGh = ({ comments = [], state = 'OPEN' } = {}) => {
  const calls = [];
  return {
    calls,
    json: args => { calls.push(['json', args]); return { comments, state }; },
    comment: (kind, n, text) => { assertAgentBody(text); calls.push(['comment', kind, n, text]); return 'url'; },
    raw: args => { calls.push(['raw', args]); return ''; },
  };
};
const run = (over = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'item-close-'));
  const gh = over.gh ?? fakeGh();
  const fetch = over.fetch ?? (n => ({ body: body3, prs: [merged(900, ['AC1', 'AC2'], '2026-12-20T01:00:00Z'), merged(901, ['AC3'], '2026-12-21T01:00:00Z')] }));
  const result = closeFinishedItems({ gh, issues: over.issues ?? [issue(801)], openPrs: over.openPrs ?? [], now: over.now ?? 1_000_000_000_000, fetch, reviewed: over.reviewed ?? allReviewed, statePath: join(dir, 'item-close.json'), env: over.env ?? {}, cap: over.cap });
  return { gh, result, dir };
};

test('#1416: a met 7-week item is commented with the evidence table and closed', () => {
  const { gh, result, dir } = run();
  assert.deepEqual(result.closed, [801]);
  const comment = gh.calls.find(c => c[0] === 'comment');
  assert.equal(comment[2], 801);
  assert.match(comment[3], /\| AC1 \| #900 \|/);
  assert.match(comment[3], /\| AC2 \| #900 \|/);
  assert.match(comment[3], /\| AC3 \| #901 \|/);
  assert.ok(comment[3].includes(closeMarker(801)));
  const closeCall = gh.calls.find(c => c[0] === 'raw');
  assert.deepEqual(closeCall[1].slice(0, 3), ['issue', 'close', '801']);
  assert.ok(closeCall[1].includes('completed'));
  assert.ok(gh.calls.indexOf(comment) < gh.calls.indexOf(closeCall), 'the evidence is posted before the close');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'item-close.json'), 'utf8')).closed, [801]);
});

test('#1416: not closed when the evidence is short, unreviewed, owned by the owner, in progress or already done once', () => {
  const none = (label, over) => { const r = run(over); assert.deepEqual(r.result.closed, [], label); assert.equal(r.gh.calls.filter(c => c[0] === 'comment' || c[0] === 'raw').length, 0, `${label}: nothing posted`); return r.result; };
  none('a criterion no merged PR claims', { fetch: () => ({ body: body3, prs: [merged(900, ['AC1', 'AC2'], '2026-12-20T01:00:00Z')] }) });
  assert.match(none('one PR has no Codex APPROVE at its head', { reviewed: pr => pr.number !== 901 }).skipped[0].why, /thiếu AC3/);
  assert.match(none('needs-owner', { issues: [issue(802, [label7w, 'needs-owner'])] }).skipped[0].why, /owner hoặc sự cố/);
  none('an incident', { issues: [issue(803, [label7w, 'incident'])] });
  assert.match(none('an open PR names the item', { openPrs: [{ number: 5, body: 'Việc: #801\n' }] }).skipped[0].why, /còn PR mở/);
  assert.equal(none('not a 7-week issue', { issues: [issue(804, ['area:ops'])] }).skipped.length, 0, 'ignored, not even named');
  none('a criterion is left', { issues: [issue(805, [label7w], { pr: 900, missing: ['AC3'], by: {} })] });
  none('already closed', { gh: fakeGh({ state: 'CLOSED' }) });
  assert.match(none('closed once by the machine and reopened by the owner', { gh: fakeGh({ comments: [{ body: `text\n${closeMarker(801)}`, authorAssociation: 'OWNER' }] }) }).skipped[0].why, /mở lại thì để mở/);
  assert.match(none('GitHub unreadable', { fetch: () => { throw new Error('gh: network'); } }).skipped[0].why, /không đọc hoặc ghi được/);
  assert.match(none('duplicated criterion ids', { fetch: () => ({ body: '## Tiêu chí đạt\n- AC1 a\n- AC1 b\n', prs: [merged(900, ['AC1'], '2026-12-20T01:00:00Z')] }) }).skipped[0].why, /trùng mã/);
  assert.equal(none('switched off', { env: { LA_LANH_ITEM_CLOSE: 'off' } }).status, 'off');
});

test('#1416: at most one round an hour and at most five closes a round', () => {
  const dir = mkdtempSync(join(tmpdir(), 'item-close-'));
  const gh = fakeGh();
  const common = { gh, issues: [issue(1), issue(2), issue(3)], fetch: () => ({ body: body3, prs: [merged(900, ['AC1', 'AC2', 'AC3'], '2026-12-20T01:00:00Z')] }), reviewed: allReviewed, statePath: join(dir, 's.json'), env: {} };
  const first = closeFinishedItems({ ...common, now: 5_000_000_000_000, cap: 2 });
  assert.deepEqual(first.closed, [1, 2], 'the cap stops the round');
  assert.match(first.skipped[0].why, /lượt sau/);
  assert.equal(closeFinishedItems({ ...common, now: 5_000_000_000_000 + closeEveryMs - 1 }).status, 'wait', 'not again within the hour');
  assert.equal(closeFinishedItems({ ...common, now: 5_000_000_000_000 + closeEveryMs, gh: fakeGh() }).closed.length, 3, 'the next hour closes the rest (the fixture reopens them)');
  assert.equal(closeCap, 5);
});

test('#1416: the comment is an agent comment and the table keeps each criterion with the first reviewed PR that claimed it', () => {
  const by = evidenceOf(['AC1', 'AC2'], [merged(902, ['AC1'], '2026-12-22T00:00:00Z'), merged(900, ['AC1', 'AC2'], '2026-12-20T00:00:00Z'), { ...merged(901, ['AC2'], '2026-12-21T00:00:00Z') }], pr => pr.number !== 901);
  assert.deepEqual([...by], [['AC1', 900], ['AC2', 900]]);
  const text = closingComment(7, ['AC1', 'AC2'], by);
  assert.doesNotThrow(() => assertAgentBody(text));
  assert.ok(text.includes(agentMarker));
});

test('#1416 (Codex r1 on #1417): the mark counts only from a trusted author', () => {
  const forged = fakeGh({ comments: [{ body: `x\n${closeMarker(801)}`, authorAssociation: 'NONE' }] });
  const r = run({ gh: forged });
  assert.deepEqual(r.result.closed, [801], 'a stranger\'s comment does not stop the close');
  const own = run({ gh: fakeGh({ comments: [{ body: `x\n${closeMarker(801)}`, authorAssociation: 'OWNER' }] }) });
  assert.deepEqual(own.result.closed, [], 'the owner-account mark still means closed once');
});

test('#1416 (Codex r1 on #1417): a close that failed after the comment is retried, not read as an owner reopening', () => {
  const dir = mkdtempSync(join(tmpdir(), 'item-close-'));
  const statePath = join(dir, 'item-close.json');
  const fetch = () => ({ body: body3, prs: [merged(900, ['AC1', 'AC2'], '2026-12-20T01:00:00Z'), merged(901, ['AC3'], '2026-12-21T01:00:00Z')] });
  const comments = [];
  let failClose = true;
  const gh = {
    calls: [],
    json() { return { comments, state: 'OPEN' }; },
    comment(kind, n, text) { this.calls.push(['comment', n]); comments.push({ body: text, authorAssociation: 'OWNER' }); return 'url'; },
    raw(args) { this.calls.push(['raw', args[1]]); if (failClose) throw new Error('gh: network'); return ''; },
  };
  const go = now => closeFinishedItems({ gh, issues: [issue(801)], now, fetch, reviewed: allReviewed, statePath, env: {} });
  const T = 1_000_000_000_000;
  const first = go(T);
  assert.deepEqual(first.closed, []);
  assert.match(first.skipped[0].why, /không đọc hoặc ghi được/);
  failClose = false;
  const second = go(T + closeEveryMs + 1);
  assert.deepEqual(second.closed, [801], 'the next round closes it');
  assert.equal(gh.calls.filter(c => c[0] === 'comment').length, 1, 'the evidence comment is not posted twice');
  assert.deepEqual(JSON.parse(readFileSync(statePath, 'utf8')).pending, {}, 'nothing is left pending');
  // A later reopening by the owner (mark present, nothing pending) is left open.
  const third = go(T + 2 * closeEveryMs + 2);
  assert.deepEqual(third.closed, []);
  assert.match(third.skipped[0].why, /mở lại thì để mở/);
});

test('#1416 (Codex r1 on #1417): a range claim "AC1–AC3" meets all three criteria in the planner, the quota and the closer', async () => {
  const { claimedCriteria, itemStatus } = await import('./collab-work.mjs');
  const { claimedIds } = await import('./collab-quota.mjs');
  const body = 'Việc: #801\nTiêu chí đạt: AC1–AC3';
  assert.deepEqual([...claimedCriteria(body)], ['AC1', 'AC2', 'AC3']);
  assert.deepEqual([...claimedIds(body)], ['AC1', 'AC2', 'AC3']);
  assert.deepEqual([...claimedCriteria('Tiêu chí đạt: #714 AC1-AC2, AC5')].sort(), ['AC1', 'AC2', 'AC5']);
  assert.deepEqual([...claimedCriteria('Tiêu chí đạt: AC5–AC2')], [], 'a backwards range names nothing');
  const status = itemStatus(body3, [{ number: 900, body, mergedAt: '2026-12-20T01:00:00Z' }], { reviewed: allReviewed });
  assert.deepEqual(status.missing, []);
  const done = run({ fetch: () => ({ body: body3, prs: [{ number: 900, body, mergedAt: '2026-12-20T01:00:00Z' }] }) });
  assert.deepEqual(done.result.closed, [801], 'the closer reads the range like the planner');
});
