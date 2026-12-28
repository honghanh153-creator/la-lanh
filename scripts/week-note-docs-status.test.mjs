// #1113: tài liệu Note Tuần không còn ghi "chưa có code" khi code đã gộp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const STALE = [/CHƯA TRIỂN KHAI/, /Chưa có code/, /chưa có web/];

export function staleLines(text) {
  return text.split('\n').flatMap((l, i) => (STALE.some((r) => r.test(l)) ? [i + 1] : []));
}

test('#1113: US-26 and the week-note contract do not claim "no code" while the API and web exist', () => {
  assert.ok(existsSync(join(root, "apps/web/src/features/week")), "màn web Note Tuần phải có");
  for (const p of ['docs/user-stories/US-26-doc-note-tuan.md', 'docs/foundation/la-lanh-week-note-contract.md']) {
    assert.deepEqual(staleLines(read(p)), [], p);
  }
});

test('#1113: US-26 states the flag stays off and the real wording is still pending', () => {
  const t = read('docs/user-stories/US-26-doc-note-tuan.md');
  assert.match(t, /week_note_enabled/);
  assert.match(t, /mặc định tắt/);
  assert.match(t, /pending/);
});

test('#1113: a stale "no code" line is caught', () => {
  assert.deepEqual(staleLines('a\n> Chưa có code, chưa có số đo\nb'), [2]);
});
