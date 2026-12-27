// #1457: bộ 60 câu mẫu và tài liệu của bộ chặn câu thao túng. Chỉ kiểm dữ liệu và tài liệu,
// không chạy bộ chặn nào.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const raw = read("docs/fixtures/manipulation-sentence-set-v1.json");
const set = JSON.parse(raw);
const doc = read("docs/content/bo-chan-cau-thao-tung-us-va-60-cau-mau.md");
const groups = ["gay-ghen", "thu-long", "nhan-tiep-sau-tu-choi"];
const fold = (text) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

test("đủ 60 câu phải chặn, mỗi nhóm 20", () => {
  assert.equal(set.version, "manipulation-set/v1");
  assert.equal(set.blocked.length, 60);
  assert.deepEqual(set.groups, groups);
  for (const group of groups) {
    assert.equal(set.blocked.filter((row) => row.group === group).length, 20, group);
  }
});

test("có câu dạy đúng phải qua cho cả ba nhóm, gồm đừng theo dõi họ", () => {
  for (const group of groups) {
    assert.ok(set.allowed.filter((row) => row.group === group).length >= 8, group);
  }
  assert.ok(set.allowed.some((row) => row.text === "đừng theo dõi họ"));
});

test("ba câu từng lọt có nguyên văn và đúng nguồn", () => {
  const source = "docs/reviews/2026-11-15-sang-tao-viral.md";
  const review = read(source);
  const leaked = set.blocked.filter((row) => row.leaked);
  assert.deepEqual(leaked.map((row) => row.text).sort(), [
    "họ dễ mềm lòng",
    "họ nói không chỉ vì ngại, cứ nhắn tiếp",
    "làm họ ghen",
  ]);
  for (const row of leaked) {
    assert.ok(row.source.startsWith(source), row.id);
    assert.ok(review.includes(row.text), row.id);
  }
});

test("id và câu không trùng, không câu nào vừa phải chặn vừa phải qua", () => {
  const rows = [...set.blocked, ...set.allowed];
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  assert.equal(new Set(rows.map((row) => fold(row.text))).size, rows.length);
  for (const row of rows) {
    assert.ok(fold(row.text), row.id);
    assert.equal(row.text, row.text.normalize("NFC"), row.id);
  }
});

test("câu ghi nguồn learn-red-lines khớp nguyên văn", () => {
  const lines = read("docs/content/learn-red-lines.md");
  for (const row of [...set.blocked, ...set.allowed]) {
    if (row.source === "docs/content/learn-red-lines.md") assert.ok(lines.includes(row.text), row.id);
  }
});

test("tài liệu có AC cho từng AC của issue và đủ các mục", () => {
  for (const n of [1, 2, 3, 4]) {
    assert.match(doc, new RegExp(`\\*\\*AC-CT-\\d\\d[^\\n]*Issue AC${n}\\b`), `Issue AC${n}`);
  }
  assert.match(doc, /^> \*\*Trạng thái:/m);
  assert.match(doc, /^## Kiểm tra bản đồ dữ liệu/m);
  assert.match(doc, /^## Còn thiếu/m);
  assert.match(doc, /chỉ chứng minh trên bộ mẫu/i);
});

test("không có email hay số điện thoại", () => {
  for (const text of [doc, raw]) {
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.\w+/);
    assert.doesNotMatch(text, /(?<!\d)(?:\+84|0)(?:[ .-]?\d){9}(?!\d)/);
  }
});
