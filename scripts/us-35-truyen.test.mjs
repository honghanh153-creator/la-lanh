import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const doc = read("docs/user-stories/US-35-truyen-ngan-3-khung-4-ban-nhan-vat.md");
const plan = read("docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md");

test("mỗi AC của issue #1459 có ít nhất một AC trong tài liệu", () => {
  const acs = doc.split("\n").filter((line) => /^- \*\*AC-TR-\d{2} /.test(line));
  for (const n of [1, 2, 3, 4]) {
    assert.ok(acs.some((line) => line.includes(`(Issue AC${n})`)), `thiếu Issue AC${n}`);
  }
});

test("có đủ các mục bắt buộc", () => {
  assert.match(doc, /\*\*Trạng thái: /);
  for (const heading of ["## Kiểm tra bản đồ dữ liệu", "## Còn thiếu", "## Luồng và trạng thái màn", "## Truyện chạm chuyện nặng"]) {
    assert.ok(doc.includes(`\n${heading}`), `thiếu mục ${heading}`);
  }
});

test("mốc đo tuần 6 và luật chung đúng nguyên văn kế hoạch", () => {
  const row = plan.split("\n").find((line) => line.startsWith("| Truyện ngắn 3 khung, 4 bản nhân vật |"));
  assert.ok(row && doc.includes(row));
  const rules = plan.split("## Luật chung")[1].split("\n## ")[0].split("\n").filter((line) => /^\d\. /.test(line));
  assert.equal(rules.length, 3);
  for (const rule of rules) assert.ok(doc.includes(rule), rule);
});

test("không chứa email hay số điện thoại", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.doesNotMatch(doc, /(?<!\d)(?:\+84|0)\d(?:[ .-]?\d){8}(?!\d)/);
});
