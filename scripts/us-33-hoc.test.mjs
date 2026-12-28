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

test("#1435 (Codex r1 trên #1521): rút đồng ý lan sang mọi cửa sổ và hủy phản hồi đang chờ", () => {
  const ac = (id) => doc.split("\n").find((line) => line.startsWith(`- **${id} `));
  const lan = ac("AC-HH-23");
  assert.ok(lan, "thiếu AC-HH-23 (hai cửa sổ)");
  assert.match(lan, /hai cửa sổ/i);
  assert.match(lan, /không cần bấm hay chọn bài nào/);
  assert.match(lan, /không chứa bài, món, mood hay kiểu luyện/);
  const cho = ac("AC-HH-24");
  assert.ok(cho, "thiếu AC-HH-24 (phản hồi đang chờ)");
  assert.match(cho, /request bị hủy/);
  assert.match(cho, /phản hồi vẫn về[^.]*bị bỏ/);
  const kenh = ac("AC-HH-25");
  assert.ok(kenh, "thiếu AC-HH-25 (không có kênh tín hiệu)");
  assert.match(kenh, /BroadcastChannel/);
  // Vòng 2: không dựa vào sự kiện hiện lại hay focus; cửa sổ hiện mà không focus không nhận gì.
  assert.match(kenh, /không có câu hỏi|không hiện câu hỏi đồng ý/);
  assert.match(kenh, /không bao giờ phụ thuộc vào sự kiện hiện lại hay focus/);
  assert.match(lan, /đang hiện cạnh A mà không được focus/);
  assert.doesNotMatch(doc, /hỏi lại khi hiện lại/);
  assert.doesNotMatch(doc, /hỏi lại \(AC-HH-25\)|hỏi lại khi lấy lại focus/);
  assert.match(doc, /\| D9 \|[^\n]*tắt hẳn cá nhân hóa/);
  assert.match(doc, /\| T10 \|[^\n]*không dựa vào sự kiện hiện lại hay focus/);
  // Không còn chỗ nào hứa tab kia chỉ ngừng ở lần chọn bài sau.
  assert.doesNotMatch(doc, /ngừng dùng ở lần chọn bài tiếp theo/);
  assert.doesNotMatch(doc, /\| Hai tab[^\n]*lần chọn bài tiếp theo/);
  // AC-HH-05, trạng thái "Tắt lại", T5 và bảng dữ liệu trỏ tới cùng một hợp đồng.
  assert.match(ac("AC-HH-05"), /AC-HH-23/);
  assert.match(doc, /\| Tắt lại \|[^\n]*mọi cửa sổ đang mở/);
  assert.match(doc, /\| T5 \|[^\n]*AC-HH-05, 23, 24/);
  assert.match(doc, /\| D9 \|[^\n]*không mang nội dung/);
});

test("#1435: bản ghi quyết định kiến trúc cấp L, được link từ mục Quyết định thiết kế", () => {
  const adrPath = "docs/decisions/2026-12-27-hoc-theo-ban-chon-bai-endpoint-kho-dong-y.md";
  const adr = read(adrPath);
  const link = "../decisions/2026-12-27-hoc-theo-ban-chon-bai-endpoint-kho-dong-y.md";
  const section = doc.split("## Quyết định thiết kế")[1]?.split("\n## ")[0] ?? "";
  assert.ok(section.includes(link), "mục Quyết định thiết kế phải link bản ghi");
  for (const heading of ["Quyết định 1", "Quyết định 2", "Quyết định 3"]) {
    assert.match(adr, new RegExp(`^## [0-9]\\. ${heading}`, "m"), `thiếu ${heading}`);
  }
  assert.equal((adr.match(/\*\*Cách lùi\.\*\*/g) ?? []).length, 3, "mỗi quyết định có Cách lùi");
  assert.equal((adr.match(/\*\*Hệ quả\.\*\*/g) ?? []).length, 3, "mỗi quyết định có Hệ quả");
  assert.match(adr, /Phương án khác|\| Cách \|/);
  assert.match(adr, /BroadcastChannel/);
  assert.match(adr, /tắt hẳn cá nhân hóa/);
  assert.doesNotMatch(adr, /hỏi lại khi hiện lại hoặc lấy lại focus/);
  assert.doesNotMatch(adr, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
});
