import assert from 'node:assert/strict';
import test from 'node:test';
import { runPreflight } from './collab-preflight.mjs';
import { wholeProblems } from './collab-whole.mjs';

const issue = '## Tiêu chí đạt\n\n- AC1: a\n- AC2: b\n- AC3: c\n\n## Ngoài phạm vi\n';
const merged = number => ({ number, state: 'MERGED', mergedAt: '2026-12-20T00:00:00Z', body: 'Việc: #7\nTiêu chí đạt: AC1' });
const item = { body: issue, prs: [merged(5)] };
const reviewed = () => true;
const body = (extra, level = 'M') => `Việc: #7\nMức: ${level}\n${extra}`;

test('#1497: a PR that leaves criteria of its task without saying who does them is stopped', () => {
  const problems = wholeProblems(body('Tiêu chí đạt: AC2'), item, { reviewed });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /AC3/);
  assert.doesNotMatch(problems[0], /AC1/, 'AC1 is met by the merged PR');
});

test('#1497: a PR that does every missing criterion is fine', () => {
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2, AC3'), item, { reviewed }), []);
});

test('#1497: a PR for an S/M task may split only when the PR sau line says what it waits for', () => {
  assert.match(wholeProblems(body('Tiêu chí đạt: AC2\nPR sau: AC3 (Codex)'), item, { reviewed })[0], /chờ ai hoặc chờ gì/);
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2\nPR sau: AC3 (chờ Codex đo)'), item, { reviewed }), []);
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2\n- PR sau: AC3, Claude, chờ chủ'), item, { reviewed }), []);
});

test('#1497: a size L task may split with a PR sau line that names the criteria and who does them', () => {
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2\nPR sau: AC3 (L5)', 'L'), item, { reviewed }), []);
  assert.match(wholeProblems(body('Tiêu chí đạt: AC2', 'L'), item, { reviewed })[0], /PR sau: AC3/);
  assert.match(wholeProblems(body('Tiêu chí đạt: AC2\nPR sau: AC3', 'L'), item, { reviewed })[0], /ai làm/);
  assert.match(wholeProblems(body('Tiêu chí đạt: AC2\nPR sau: AC9 (Codex)', 'L'), item, { reviewed })[0], /AC3/, 'the line must name the missing criterion');
});

test('#1497: a follow-up PR claims only what is still missing', () => {
  const problems = wholeProblems(body('Tiêu chí đạt: AC1, AC2, AC3'), item, { reviewed });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /AC1/);
  assert.match(problems[0], /PR khác đã gộp/);
});

test('#1497: unknown things block nothing', () => {
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2'), null), [], 'issue not read');
  assert.deepEqual(wholeProblems('Mức: M\nTiêu chí đạt: AC2', item, { reviewed }), [], 'no Việc line');
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2'), { body: 'không có mục tiêu chí', prs: [] }, { reviewed }), [], 'issue lists no criteria');
  assert.deepEqual(wholeProblems(body('Tiêu chí đạt: AC2'), { body: '## Tiêu chí đạt\n- AC1: a\n- AC1: b\n', prs: [] }, { reviewed }), [], 'ambiguous ids');
  assert.deepEqual(wholeProblems(body('Không ghi tiêu chí'), item, { reviewed }), [], 'a PR that claims nothing is the size/criteria business of other checks');
});

test('#1497: the preflight reads the task through item() and a failing read blocks nothing', () => {
  const full = [
    'Việc: #7', 'Tiêu chí đạt: AC2', 'Mức: S', 'Người dùng thấy gì: không trực tiếp (vận hành)',
    ...['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10'].map(g => `- ${g} x: ${g === 'G7' ? 'phiên/quyền: không; dữ liệu cá nhân: không; log: không; bề mặt mới: không' : 'không'}`),
  ].join('\n');
  const noPrs = { body: issue, prs: [] };
  const blocked = runPreflight({ body: full, files: [] }, { item: () => noPrs });
  assert.equal(blocked.status, 'FAIL');
  assert.ok(blocked.reasons.some(r => /AC1, AC3/.test(r)), blocked.reasons.join('|'));
  assert.equal(runPreflight({ body: full, files: [] }, { item: () => { throw new Error('gh down'); } }).status, 'PASS');
  assert.equal(runPreflight({ body: full, files: [] }).status, 'PASS', 'no reader given: CI mode');
});
