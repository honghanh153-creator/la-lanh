// #1425: keeps US-32 complete while it is edited: every issue AC has a doc AC, every forbidden
// case has its own code, the required sections exist and no contact data slips into a public doc.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const doc = readFileSync(new URL('../docs/user-stories/US-32-mam-xanh-va-luat-nhay.md', import.meta.url), 'utf8');
const acLines = doc.split('\n').filter(line => /^- \*\*AC-MX-\d{2} /.test(line));
const codes = acLines.map(line => line.match(/AC-MX-\d{2}/)[0]);

test('AC codes run from 01 to 31 without gaps or repeats', () => {
  assert.deepEqual(codes, Array.from({ length: 31 }, (_, i) => `AC-MX-${String(i + 1).padStart(2, '0')}`));
});

test('every AC of issue #1425 is referenced by a doc AC', () => {
  for (const n of [1, 2, 3, 4, 5]) {
    assert.ok(acLines.some(line => line.includes(`(Issue AC${n})`)), `Issue AC${n}`);
  }
});

test('each forbidden-teasing case has its own testable AC', () => {
  const cases = ['Mood chưa biết', 'Mood thấp', '"Chỉ cần được nghe"', 'Phần hỗ trợ', 'Che nhanh',
    'Lá Tarot nhạy cảm', 'Mất mát, bạo lực, bị từ chối', 'App lỗi'];
  for (const name of cases) {
    const found = acLines.filter(line => line.includes(`— ${name} (Issue AC2)`));
    assert.equal(found.length, 1, name);
    assert.match(found[0], /Given .*Then /, name);
  }
});

test('required sections exist', () => {
  for (const title of ['Mốc đo', 'Phạm vi', 'Tiêu chí đạt (AC)', 'Edge cases', 'Kiểm tra bản đồ dữ liệu', 'Còn thiếu']) {
    assert.ok(doc.split('\n').some(line => line.startsWith(`## ${title}`)), title);
  }
  assert.match(doc, /\*\*Trạng thái: ĐỀ XUẤT/);
});

test('no email address or phone number', () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.\w+/);
  assert.doesNotMatch(doc, /(?<![\d#])(?:\+84|0)\d{8,10}(?!\d)/);
});
