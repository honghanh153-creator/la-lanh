import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const doc = read("docs/user-stories/US-33-hoc-theo-ban-khung-va-dong-y.md");
const plan = read("docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md");

test("mỗi AC của #1435 có AC tương ứng", () => {
  const acLines = doc.split("\n").filter((line) => line.startsWith("- **AC-HH-"));
  for (const issueAc of ["AC1", "AC2", "AC3", "AC4"]) {
    const covered = acLines.some((line) => new RegExp(`Issue [^)]*${issueAc}\\b`).test(line));
    assert.ok(covered, `thiếu AC cho Issue ${issueAc}`);
  }
});

test("có đủ mục bắt buộc", () => {
  for (const heading of ["Trạng thái", "Bản đồ dữ liệu — Kiểm tra bản đồ dữ liệu", "Mô hình đe dọa", "Còn thiếu"]) {
    assert.match(doc, new RegExp(`^## ${heading}$`, "m"), `thiếu mục ${heading}`);
  }
});

test("câu chị duyệt giống từng chữ với kế hoạch", () => {
  const approved = (marker) => {
    const line = plan.split("\n").find((l) => l.includes(marker));
    assert.ok(line, `kế hoạch không còn dòng: ${marker}`);
    return line.match(/"(.+)"/)[1];
  };
  for (const marker of [
    "Câu hiện ở lần đầu mở Học:",
    "Dòng thêm vào trang /privacy:",
    "Khi không có gì đủ chắc:",
    "Chị chọn P2:",
  ]) {
    assert.ok(doc.includes(approved(marker)), `lệch nguyên văn: ${marker}`);
  }
  assert.ok(doc.includes("[Đồng ý] [Học bài chung]"));
});

test("không có email hay số điện thoại", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.doesNotMatch(doc, /(?<![\d./-])(\+84|0)(?:[ .-]?\d){9}(?![\d./-])/);
});
