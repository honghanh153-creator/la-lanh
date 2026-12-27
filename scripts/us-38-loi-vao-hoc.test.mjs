import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const doc = read("docs/user-stories/US-38-loi-vao-bai-hoc-8-bai-ba-lo-kieu-luyen.md");
const plan = read("docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md");
const items = read("apps/web/src/features/ganh-hom-nay/items.ts");
const section = (heading) => doc.split(new RegExp(`^## ${heading}.*$`, "m"))[1]?.split(/^## /m)[0] ?? "";

test("có đủ các mục bắt buộc", () => {
  for (const heading of ["Trạng thái", "Ba lối vào", "8 bài", "Bố cục một bài", "Kiểu luyện", "Các trạng thái", "Luật máy kiểm", "Bản đồ dữ liệu — Kiểm tra bản đồ dữ liệu", "Mô hình đe dọa", "Còn thiếu"]) {
    assert.ok(section(heading).trim().length > 0, `thiếu mục ${heading}`);
  }
});

test("mỗi AC của issue có AC trong tài liệu", () => {
  const acLines = doc.split("\n").filter((line) => line.startsWith("- **AC-LV-"));
  for (const n of [1, 2, 3, 4]) {
    assert.ok(acLines.some((line) => new RegExp(`Issue AC${n}\\b`).test(line)), `không AC nào trỏ Issue AC${n}`);
  }
  assert.equal(new Set(acLines.map((line) => line.match(/AC-LV-\d+/)[0])).size, 20);
});

test("mốc Tuần 5 chép đúng kế hoạch", () => {
  for (const name of ["Lối vào bài học", "8 bài khớp chuyện trong ba lô", "Kiểu luyện theo lá số"]) {
    const row = plan.split("\n").find((line) => line.startsWith(`| ${name} |`));
    assert.ok(row, `kế hoạch không còn dòng ${name}`);
    assert.ok(doc.includes(row), `dòng ${name} không đúng nguyên văn`);
  }
});

test("8 bài và mã món khớp ba lô", () => {
  const table = section("8 bài");
  const rows = table.split("\n").filter((line) => line.startsWith("| `learn.ba-lo."));
  assert.deepEqual(rows.map((row) => row.match(/learn\.ba-lo\.(\d\d)/)[1]), ["01", "02", "03", "04", "05", "06", "07", "08"]);
  const mapped = rows.flatMap((row) => [...row.split("|")[3].matchAll(/`([a-z_]+)`/g)].map((match) => match[1]));
  const without = ["tense_home", "tired_body", "unnamed", "someone"];
  const codes = [...items.split("ITEM_CODES")[1].split("]")[0].matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...mapped, ...without].sort(), codes.sort());
});

test("không có email hay số điện thoại", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.doesNotMatch(doc, /(?<![\d./-])(\+84|0)(?:[ .-]?\d){9}(?![\d./-])/);
});

test("#1436 (rà cùng loại với Codex r1 trên #1521): tắt đồng ý ở cửa sổ khác cũng xóa ngay, theo US-33", () => {
  const row = doc.split("\n").find((line) => line.startsWith("| Tắt đồng ý trong Mình khi đang xem bài gợi ý"));
  assert.ok(row, "thiếu dòng edge case tắt đồng ý");
  assert.match(row, /cửa sổ khác/);
  assert.match(row, /không đợi lần chọn bài sau/);
  assert.match(row, /AC-HH-23/);
  assert.match(row, /AC-HH-24/);
  assert.match(row, /không có `BroadcastChannel`/);
  assert.match(row, /không dựa vào sự kiện hiện lại hay focus/);
  assert.match(row, /AC-HH-25/);
});
