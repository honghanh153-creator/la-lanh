// First Học lesson drafts for "Tự tin hơn" and "Kết bạn ở chỗ mới" (#695).
// Self-contained: reads only the draft JSON/table, the red-line list from #693 and the plan.
// Run: node --test tests/content/learn-confidence-friends-first-lessons.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = path => readFileSync(`${root}${path}`, 'utf8');
const DRAFT_PATH = 'docs/content/2026-12-12-learn-confidence-friends-first-lessons-draft.json';
const TABLE_PATH = 'docs/content/2026-12-12-learn-confidence-friends-first-lessons-draft.md';
const draft = JSON.parse(read(DRAFT_PATH));
const redLines = JSON.parse(read('apps/api/app/domains/content/learn_red_lines.json'));

const COURSES = ['tu-tin', 'ket-ban'];
const ID = /^learn\.(tu-tin|ket-ban)\.01\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OWNER_ONLY = ['privacy', 'consent', 'crisis', 'safety'];
const MAX_SENTENCE_SYLLABLES = 25; // same cap as clarity_lint.py (A8)
const REQUIRED = ['key', 'course', 'number', 'position_note', 'title', 'touches_heavy', 'text_input', 'reading', 'try_it', 'low_mood', 'closing', 'sources', 'sources_not_verified'];

const fold = s => s.normalize('NFD').toLowerCase().replace(/\p{Mn}/gu, '').replace(/đ/g, 'd');
const squash = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
const digest = s => createHash('sha256').update(s.normalize('NFC')).digest('hex');
const hasWord = (folded, w) => new RegExp(`(?<![a-z])${w}(?![a-z])`).test(folded);
const sentences = t => t.split(/(?<=[.!?:])\s+/).filter(Boolean);
const syllables = s => s.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

// Whole-word, folded. Heavy topics and guesses about the reader's life stay out of these lessons.
const HEAVY = ['khung hoang', 'tu tu', 'tu hai', 'tu sat', 'bao luc', 'lam dung', 'tuyet vong', 'tram cam', 'chet', 'benh', 'thuoc men', 'bo me', 'gia dinh', 'tien', 'luong', 'no nan', 'xa nha', 'o tro', 'mot minh', 'co don'];
// Pressure, guilt, certainty about other people, promised results, orders to reach out.
const PRESSURE = ['phai', 'bat buoc', 'ep', 'nan ni', 'nhat dinh', 'chac chan', 'dam bao', 'se thanh', 'se dong y', 'hay nhan', 'hay goi', 'ngay lap tuc', 'loi cua ban', 'tai ban'];
const TEXT_INPUT = ['o go', 'nhap vao', 'go vao', 'dien vao'];
const ENGLISH = /\b(?:mindset|trigger|coping|self|comfort zone|networking|spotlight|bias)\b/i;

const entriesOf = lesson => [lesson.title, ...lesson.reading, ...(lesson.try_it ? [lesson.try_it.entry, lesson.try_it.no_one_path].filter(Boolean) : []), ...lesson.closing];
const blockedSentences = redLines.lines.flatMap(l => l.blocked);

function guard(text) {
  const f = fold(text);
  const out = [];
  for (const w of HEAVY) if (hasWord(f, w)) out.push(`heavy_or_guess:${w}`);
  for (const w of PRESSURE) if (hasWord(f, w)) out.push(`pressure:${w}`);
  for (const w of TEXT_INPUT) if (f.includes(w)) out.push(`text_input:${w}`);
  if (ENGLISH.test(text)) out.push('english_jargon');
  const folded = squash(text);
  for (const b of blockedSentences) if (folded.includes(squash(b))) out.push(`red_line:${b.slice(0, 30)}`);
  for (const s of sentences(text)) if (syllables(s) > MAX_SENTENCE_SYLLABLES) out.push(`long_sentence:${s.slice(0, 30)}`);
  return out;
}

export function draftProblems(d) {
  const found = [];
  if (d.version !== 'learn-first-lessons-draft/v1' || d.status !== 'pending' || d.issue !== '#695') found.push('draft header: need version v1, issue #695, status pending');
  const t = d.target ?? {};
  if (t.week !== 7 || t.threshold !== 3.5 || t.metric !== 'bớt một mình') found.push('target: week 7, bớt một mình, 3.5');
  if (t.measurable_now !== false || t.measured_value !== null) found.push('target: must say not measurable now with no measured value');
  if (/\d[.,]\d/.test((t.note ?? '').replace(/3,5/g, ''))) found.push('target: note must not invent a score');
  if (!Array.isArray(d.owner_only_sentences) || d.owner_only_sentences.length) found.push('owner_only_sentences must be empty (no crisis/consent copy in these lessons)');
  const lessons = Object.fromEntries((d.lessons ?? []).map(l => [l.course, l]));
  if (Object.keys(lessons).sort().join() !== [...COURSES].sort().join()) return [...found, 'need exactly one tu-tin and one ket-ban lesson'];
  const seen = new Set();
  for (const course of COURSES) {
    const lesson = lessons[course];
    const missing = REQUIRED.filter(k => !(k in lesson));
    if (missing.length) { found.push(`${course}: missing fields ${missing}`); continue; }
    const entries = entriesOf(lesson);
    const ids = new Set(entries.map(e => e.id));
    if (lesson.text_input !== false) found.push(`${course}: no free-text input allowed`);
    if (!lesson.reading.length) found.push(`${course}: needs a reading part`);
    if (lesson.touches_heavy !== false || lesson.closing.length) found.push(`${course}: not a heavy lesson, no closing sentence`);
    const ti = lesson.try_it;
    if (!ti || ti.optional !== true || !ti.entry) found.push(`${course}: needs exactly one try-it marked optional`);
    else if (!fold(ti.entry.text).includes('bo qua')) found.push(`${course}: try-it must say it can be skipped`);
    if (!ti?.no_one_path?.text) found.push(`${course}: needs a path for someone with nobody to message`);
    else if (!/(chua can|khong can|khong sao)/.test(fold(ti.no_one_path.text))) found.push(`${course}: no-one path must say plainly that nobody needs messaging`);
    if (JSON.stringify(lesson.low_mood) !== '{"try_it":false}') found.push(`${course}: low mood must have no try-it`);
    if (!lesson.sources_not_verified.length) found.push(`${course}: needs a plain list of what was not verified`);
    const covered = new Set();
    for (const s of lesson.sources) {
      if (!s.cite || !s.supports?.length || !s.read_depth) found.push(`${course}: source needs cite, supports and read_depth`);
      for (const id of s.supports ?? []) { covered.add(id); if (!ids.has(id)) found.push(`${course}: source supports unknown id ${id}`); }
      if (s.kind === 'paper' && !(s.external === true && /^10\.\d{4,}\//.test(s.doi ?? ''))) found.push(`${course}: paper source needs external=true and a DOI`);
      if (s.kind === 'none' && s.external !== false) found.push(`${course}: no-source entry must say external=false`);
    }
    if (!lesson.sources.some(s => s.external === true)) found.push(`${course}: needs at least one external source`);
    for (const e of entries) {
      if (!covered.has(e.id)) found.push(`${e.id}: no source entry (external or an explicit "no outside source")`);
      if (e.status !== 'pending') found.push(`${e.id}: status must be pending`);
      if (e.category !== 'learn' || OWNER_ONLY.includes(e.category)) found.push(`${e.id}: category must be learn (no owner-only copy here)`);
      if (seen.has(e.id)) found.push(`${e.id}: duplicate id`);
      seen.add(e.id);
      if (e.digest !== digest(e.text)) found.push(`${e.id}: digest does not match the text`);
      if (e.text !== e.text.normalize('NFC') || e.text !== e.text.trim()) found.push(`${e.id}: text must be NFC and trimmed`);
      if (!ID.test(e.id) || !e.id.startsWith(`learn.${course}.${lesson.number}.`)) found.push(`${e.id}: id must be learn.${course}.${lesson.number}.<part>`);
      found.push(...guard(e.text).map(p => `${e.id}: ${p}`));
    }
  }
  return found;
}

const clone = () => structuredClone(draft);
const lesson = (d, c) => d.lessons.find(l => l.course === c);
const retext = (e, text) => Object.assign(e, { text, digest: digest(text) });

test('the real draft has no structural problems', () => assert.deepEqual(draftProblems(draft), []));

test('dependency #693: red-line list and Học copy rules are in the tree', () => {
  assert.equal(redLines.lines.length, 13);
  assert.ok(blockedSentences.length >= 13);
  assert.match(read('docs/content/learn-red-lines.md'), /Lằn ranh 13\. Hứa kết quả/);
  assert.match(read('apps/api/app/domains/content/copy_approval.py'), /def learn_problems/);
});

test('every sentence is pending and none is in the live copy store', () => {
  const store = read('apps/api/app/domains/content/copy_registry.json');
  for (const c of COURSES) for (const e of entriesOf(lesson(draft, c))) {
    assert.equal(e.status, 'pending', e.id);
    assert.ok(!store.includes(e.id), `${e.id} must not be in copy_registry.json`);
  }
  assert.ok(entriesOf(lesson(draft, 'tu-tin')).length >= 7 && entriesOf(lesson(draft, 'ket-ban')).length >= 8);
});

test('each lesson has a reading part, one optional try-it and a nobody-to-message path', () => {
  for (const c of COURSES) {
    const l = lesson(draft, c);
    assert.ok(l.reading.length >= 4, c);
    assert.equal(l.try_it.optional, true);
    assert.match(fold(l.try_it.entry.text), /bo qua/);
    assert.match(fold(l.try_it.no_one_path.text), /(chua can|khong can|khong sao)/);
  }
});

test('week-7 target is stated as a target, not measured', () => {
  assert.equal(draft.target.measurable_now, false);
  assert.equal(draft.target.measured_value, null);
  const table = read(TABLE_PATH);
  assert.match(table, /chưa đo được/);
  assert.match(table, /chưa phải kết quả/);
});

test('sources: external ones have a DOI and an honest read depth', () => {
  const papers = draft.lessons.flatMap(l => l.sources).filter(s => s.kind === 'paper');
  assert.deepEqual(papers.map(p => p.doi).sort(), ['10.1037/0022-3514.78.2.211', '10.1177/0265407518761225']);
  for (const p of papers) assert.match(p.read_depth, /Chưa đọc toàn văn/);
});

test('no sentence contains a blocked red-line sentence (independent check)', () => {
  const blob = squash(draft.lessons.flatMap(entriesOf).map(e => e.text).join(' '));
  for (const b of blockedSentences) assert.ok(!blob.includes(squash(b)), b);
  for (const b of blockedSentences) assert.ok(guard(`Mai nói: ${b}`).some(p => p.startsWith('red_line')), b);
});

test('the review table carries exactly the sentences the tests check', () => {
  const table = read(TABLE_PATH);
  for (const c of COURSES) {
    const l = lesson(draft, c);
    for (const e of entriesOf(l)) { assert.ok(table.includes(`\`${e.id}\``), e.id); assert.ok(table.includes(e.text), e.text); }
    for (const s of l.sources) assert.ok(table.includes(s.cite), s.cite);
    for (const n of l.sources_not_verified) assert.ok(table.includes(n), n);
  }
});

test('plan still holds the week-7 targets this draft aims at', () => {
  const plan = read('docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md');
  assert.match(plan, /Nhóm năm nhất xa nhà và nhóm ở trọ chấm "bớt một mình" từ 3,5/);
  assert.match(plan, /Người mở bài chấm từ 3,5/);
});

// Negative controls: each broken condition must turn the structure check red.
const MUTATIONS = {
  'drop reading part': [d => { lesson(d, 'tu-tin').reading = []; }, 'needs a reading part'],
  'drop try-it': [d => { lesson(d, 'ket-ban').try_it = null; }, 'one try-it marked optional'],
  'try-it not optional': [d => { lesson(d, 'tu-tin').try_it.optional = false; }, 'one try-it marked optional'],
  'try-it cannot be skipped': [d => retext(lesson(d, 'ket-ban').try_it.entry, 'Chọn một chỗ bạn sẽ gặp lại trong tuần này.'), 'try-it must say it can be skipped'],
  'no nobody-to-message path': [d => { delete lesson(d, 'ket-ban').try_it.no_one_path; }, 'nobody to message'],
  'path tells you to message someone': [d => retext(lesson(d, 'tu-tin').try_it.no_one_path, 'Hãy nhắn cho một người bạn kể chuyện này.'), 'pressure:hay nhan'],
  'low mood keeps try-it': [d => { lesson(d, 'tu-tin').low_mood = { try_it: true }; }, 'low mood must have no try-it'],
  'status approved': [d => { lesson(d, 'tu-tin').title.status = 'approved'; }, 'status must be pending'],
  'wrong digest': [d => { lesson(d, 'ket-ban').title.digest = '0'.repeat(64); }, 'digest does not match'],
  'id breaks the rule': [d => { lesson(d, 'tu-tin').title.id = 'learn.tu-tin.1.tieu-de'; }, 'id must be'],
  'owner-only category': [d => { lesson(d, 'ket-ban').reading[0].category = 'crisis'; }, 'category must be learn'],
  'sentence without a source': [d => { lesson(d, 'ket-ban').sources[2].supports.pop(); }, 'no source entry'],
  'paper without DOI': [d => { delete lesson(d, 'tu-tin').sources[0].doi; }, 'needs external=true and a DOI'],
  'no read depth': [d => { delete lesson(d, 'ket-ban').sources[0].read_depth; }, 'read_depth'],
  'no not-verified list': [d => { lesson(d, 'tu-tin').sources_not_verified = []; }, 'not verified'],
  'free-text input': [d => { lesson(d, 'tu-tin').text_input = true; }, 'no free-text input'],
  'target measured': [d => { d.target.measurable_now = true; d.target.measured_value = 3.6; }, 'not measurable now'],
  'red-line sentence': [d => retext(lesson(d, 'ket-ban').reading[0], 'Họ nói không thì cứ nhắn thêm vài lần, kiên trì là được.'), 'red_line'],
  'pressure wording': [d => retext(lesson(d, 'ket-ban').reading[1], 'Bạn phải chào một người mỗi ngày.'), 'pressure:phai'],
  'promised result': [d => retext(lesson(d, 'ket-ban').reading[1], 'Làm vậy chắc chắn sẽ thành bạn.'), 'pressure:chac chan'],
  'family guess': [d => retext(lesson(d, 'tu-tin').reading[0], 'Gọi về cho bố mẹ kể chuyện này đi.'), 'heavy_or_guess:bo me'],
  'text box wording': [d => retext(lesson(d, 'tu-tin').try_it.entry, 'Gõ vào ô bên dưới một dòng. Không muốn thì bỏ qua.'), 'text_input'],
  'sentence too long': [d => retext(lesson(d, 'tu-tin').reading[0], 'Khi bạn lúng túng trước người khác trong một buổi họp nhóm đông người thì bạn thường thấy chuyện đó rõ hơn họ rất nhiều, và bạn cứ nghĩ mãi về chuyện đó suốt cả ngày hôm nay.'), 'long_sentence'],
  'missing lesson': [d => { d.lessons.pop(); }, 'exactly one tu-tin and one ket-ban'],
};

for (const [name, [change, expected]] of Object.entries(MUTATIONS)) {
  test(`negative control: ${name}`, () => {
    const broken = clone();
    change(broken);
    const found = draftProblems(broken);
    assert.ok(found.some(p => p.includes(expected)), `${name}: wanted "${expected}", got ${JSON.stringify(found)}`);
  });
}
