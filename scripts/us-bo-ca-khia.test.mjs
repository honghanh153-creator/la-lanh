// T5-03 (#1431): US cũ không còn đòi giọng Cà khịa; tài liệu thay đổi đủ AC của issue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const DOC = 'docs/user-stories/US-20-22-bo-ca-khia-va-nut-giong-2026-12-26.md';

export function stillDemandsRoast(files) {
  const bad = [];
  for (const [path, text] of Object.entries(files)) {
    for (const [i, line] of text.split('\n').entries()) {
      if (!/Cà khịa/.test(line)) continue;
      if (/đã bỏ|Đã bỏ|~~Cà khịa~~|không còn|bỏ Cà khịa|Bỏ Cà khịa|bỏ giọng Cà khịa|lịch sử/.test(line)) continue;
      bad.push(`${path}:${i + 1}`);
    }
  }
  return bad;
}

const demandFiles = () => ({
  'US-20': read('docs/user-stories/US-20-tarot-tra-loi-dung-cau-hoi.md').split('\n').slice(0, 30).concat(
    read('docs/user-stories/US-20-tarot-tra-loi-dung-cau-hoi.md').split('\n').filter((l) => /^- \*\*AC19/.test(l))).join('\n'),
  'US-21': read('docs/user-stories/US-21-note-ngay-rieng-va-doi-moi-ngay.md'),
  'US-22': read('docs/user-stories/US-22-hop-gu-rieng-tung-cap.md').split('\n').filter((l) => /^- \*\*AC10/.test(l)).join('\n'),
});

test('T5-03: US-20 AC19, US-21 and US-22 AC10 no longer demand the Cà khịa voice', () => {
  assert.deepEqual(stillDemandsRoast(demandFiles()), []);
});

test('T5-03: a leftover demand for Cà khịa is caught', () => {
  const f = demandFiles();
  f['US-22'] += '\n- **AC10:** Cà khịa cho câu mới; owner duyệt qua file Excel.';
  assert.ok(stillDemandsRoast(f).length >= 1);
});

test('T5-03: the content standard and README say the voice was dropped and point to the change doc', () => {
  for (const p of ['docs/foundation/la-lanh-plain-vietnamese-content-standard.md', 'docs/user-stories/README.md', 'docs/user-stories/US-20-tarot-tra-loi-dung-cau-hoi.md', 'docs/user-stories/US-22-hop-gu-rieng-tung-cap.md', 'docs/user-stories/US-21-note-ngay-rieng-va-doi-moi-ngay.md']) {
    assert.ok(read(p).includes('US-20-22-bo-ca-khia-va-nut-giong-2026-12-26.md'), p);
  }
});

test('T5-03: the change doc covers every issue acceptance criterion and the required sections', () => {
  const doc = read(DOC);
  for (const h of ['## Trạng thái giao diện', '## Tiêu chí đạt (AC)', '## Kiểm tra bản đồ dữ liệu (G-privacy)', '## Còn thiếu hôm nay', '## Edge cases']) assert.ok(doc.includes(h), h);
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) assert.ok(doc.includes(`AC-CK-0${n}`), `AC-CK-0${n}`);
  for (const k of ['issue AC1', 'issue AC2', 'issue AC3']) assert.ok(doc.includes(k), k);
  assert.match(doc, /la-lanh-vibe-v1/);
  assert.match(doc, /Theo ngày sinh/);
  assert.match(doc, /Giọng đọc của Radar/);
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[\w.]+|\b0\d{9}\b/);
});
