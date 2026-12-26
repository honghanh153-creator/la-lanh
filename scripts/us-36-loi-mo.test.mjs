import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const doc = readFileSync(new URL("../docs/user-stories/US-36-loi-mo-co-loi-lui.md", import.meta.url), "utf8");
const section = (title) => doc.split(`\n## ${title}`)[1]?.split("\n## ")[0] ?? "";

test("mỗi AC của #1462 có AC tương ứng trong US-36", () => {
  const criteria = doc.split("\n").filter((line) => line.startsWith("- **AC-LM-"));
  for (const id of ["AC1", "AC2", "AC3"]) {
    assert.ok(criteria.some((line) => line.includes(`Issue ${id}`)), `thiếu Issue ${id}`);
  }
});

test("đủ 5 tình huống đã có, lối không có ai và ghi chú chuyện nhà", () => {
  for (const key of ["listen", "save-money", "specific-help", "quiet-friend", "shift-rest"]) {
    assert.ok(section("Năm tình huống và câu").includes(`opener.v1.message.${key}\``), key);
  }
  assert.ok(section("Lối \"Không có ai để gửi lúc này\"").includes("opener.v1.no-recipient.choice"));
  assert.ok(section("Nói với nhà").includes("Nếu nói chuyện với nhà không an toàn với bạn, bỏ qua mục này."));
});

test("có trạng thái, bản đồ dữ liệu, phần còn thiếu; không có email hay số điện thoại", () => {
  assert.match(doc, /\*\*Trạng thái: /);
  assert.ok(section("Kiểm tra bản đồ dữ liệu").trim(), "thiếu Kiểm tra bản đồ dữ liệu");
  assert.ok(section("Còn thiếu").trim(), "thiếu Còn thiếu");
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.\w+/);
  assert.doesNotMatch(doc, /(?<![\d.])(?:\+84|0)\d(?:[ .-]?\d){8}(?!\d)/);
});
