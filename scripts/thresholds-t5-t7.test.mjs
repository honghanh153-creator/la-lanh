// T5-01 (#1424): ngưỡng tuần 5–7 chép đúng nguyên văn kế hoạch; bộ 100 người giả cố định không đổi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const PLAN = 'docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md';
const DOC = 'qa/personas/thresholds-t5-t7-2026-12-26.md';
const SETS = 'qa/personas/stability/l4-sets-2026-12-20.json';

function planRules(plan) {
  const lines = plan.split('\n');
  const rules = [];
  for (const week of ['Tuần 5', 'Tuần 6', 'Tuần 7']) {
    let i = lines.findIndex((l) => l.startsWith(`### ${week}`));
    assert.ok(i >= 0, `kế hoạch phải có mục ${week}`);
    for (i += 1; i < lines.length && !/^#{2,3} /.test(lines[i]); i += 1) {
      const m = lines[i].match(/^\| (.+?) \| (.+?) \| (.+?) \|$/);
      if (m && m[1] !== 'Việc' && !/^-+$/.test(m[1])) rules.push({ week, item: m[1], goal: m[2] });
    }
  }
  const g0 = lines.findIndex((l) => l.startsWith('## Luật chung: một tính năng'));
  assert.ok(g0 >= 0, 'kế hoạch phải có mục Luật chung');
  const general = lines.slice(g0 + 1, g0 + 9).filter((l) => /^[123]\. /.test(l));
  const at = lines.findIndex((l) => l.startsWith('**Cả gói: 9 điều kiện'));
  const nine = lines.slice(at + 1, at + 14).filter((l) => /^\d\. /.test(l));
  return { rules, general, nine };
}

// Trả về danh sách chữ của kế hoạch mà file ngưỡng thiếu hoặc sai.
export function missingFromDoc(plan, doc) {
  const { rules, general, nine } = planRules(plan);
  const bad = [];
  for (const r of rules) {
    if (!doc.includes(`| ${r.item} | ${r.goal} |`)) bad.push(`${r.week}: ${r.item}`);
  }
  for (const l of [...general, ...nine]) if (!doc.includes(l)) bad.push(l.slice(0, 60));
  return bad;
}

test('T5-01: every week 5-7 threshold and the 9 whole-package conditions are copied verbatim from the plan', () => {
  const plan = read(PLAN);
  const { rules, general, nine } = planRules(plan);
  assert.equal(rules.length, 16, 'kế hoạch có 7 + 6 + 3 mốc tuần 5–7');
  assert.equal(general.length, 3);
  assert.equal(nine.length, 9);
  assert.deepEqual(missingFromDoc(plan, read(DOC)), []);
});

test('T5-01: a changed word in a threshold is caught', () => {
  const plan = read(PLAN);
  const { rules } = planRules(plan);
  const tampered = read(DOC).replace(rules[0].goal, rules[0].goal.replace(/\d+[,.]?\d*/, '9'));
  assert.notEqual(tampered, read(DOC));
  assert.ok(missingFromDoc(plan, tampered).length >= 1);
});

test('T5-01: the fixed 100 personas have not changed (fingerprint matches the file and the sets list)', () => {
  const ids = JSON.parse(read(SETS)).H;
  assert.equal(ids.length, 100);
  assert.equal(new Set(ids).size, 100);
  const print = createHash('sha256').update([...ids].sort().join('\n')).digest('hex');
  assert.ok(read(DOC).includes(print), 'dấu vân của bộ cố định phải khớp file ngưỡng');
});

test('T5-01: the old-version table names every score the plan asks for and does not invent a share rate', () => {
  const doc = read(DOC);
  for (const q of ['Thấy được hiểu', 'Thấy bình yên', 'Bớt thấy một mình', 'Muốn quay lại', 'Gửi hoặc rủ']) {
    assert.ok(doc.includes(`| ${q} |`), q);
  }
  assert.match(doc, /\| Gửi hoặc rủ \| \*\*chưa đo\*\*/);
});
