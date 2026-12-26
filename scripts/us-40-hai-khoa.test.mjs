import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const us = read("docs/user-stories/US-40-khoa-ket-ban-o-cho-moi-va-tu-tin-hon.md");
const plan = read("docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md");

const section = (title) => {
  const start = us.indexOf(`\n## ${title}`);
  assert.notEqual(start, -1, `thiếu mục ${title}`);
  const end = us.indexOf("\n## ", start + 1);
  return us.slice(start, end === -1 ? us.length : end);
};

test("có các mục bắt buộc", () => {
  assert.match(us, /\*\*Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI\.\*\*/);
  for (const title of ["Kiểm tra bản đồ dữ liệu", "Còn thiếu", "Trạng thái màn hình", "Mô hình đe dọa"]) {
    section(title);
  }
});

test("mỗi AC của issue #1473 có ít nhất một AC của US", () => {
  const criteria = us.split("\n").filter((line) => line.startsWith("- **AC-HK-"));
  assert.equal(criteria.length, 12);
  for (const n of [1, 2, 3]) {
    assert.ok(criteria.some((line) => line.includes(`(Issue AC${n})`)), `thiếu Issue AC${n}`);
  }
});

test("mỗi khóa đủ 7 bài và đúng bài có câu P2", () => {
  const [friends, confidence] = section("Cấu trúc hai khóa").split('### Khóa "Tự tin hơn"');
  for (const [name, block, p2] of [["ket-ban", friends, ["07"]], ["tu-tin", confidence, ["02", "03"]]]) {
    const rows = block.split("\n").filter((line) => /^\| 0\d \|/.test(line));
    assert.deepEqual(rows.map((row) => row.slice(2, 4)), ["01", "02", "03", "04", "05", "06", "07"], name);
    const marked = rows.filter((row) => row.includes("| **Có** |")).map((row) => row.slice(2, 4));
    assert.deepEqual(marked, p2, name);
  }
});

test("mốc Tuần 7 và câu P2 chép đúng nguyên văn kế hoạch", () => {
  const rows = plan.split("\n").filter((line) => /^\| Khóa "(Kết bạn ở chỗ mới|Tự tin hơn)" \|/.test(line));
  assert.equal(rows.length, 2);
  for (const row of rows) assert.ok(us.includes(row), row);
  const p2 = plan.match(/Chị chọn P2:\*\* "([^"]+)"/)?.[1];
  assert.ok(p2);
  assert.ok(us.includes(`> ${p2}`));
});

test("không chứa email hay số điện thoại", () => {
  assert.doesNotMatch(us, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.doesNotMatch(us, /(?<![\d./-])(?:\+84|0)\d(?:[ .]?\d){8,9}(?![\d/])/);
});
