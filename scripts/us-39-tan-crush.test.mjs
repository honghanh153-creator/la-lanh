import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const doc = read("docs/user-stories/US-39-khoa-tan-crush-7-bai-va-dong-dan-tu-check-kin.md");
const plan = read("docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md");
const lessonDraft = read("docs/content/2026-12-12-learn-first-lessons-draft.md");

// Lines of one "## " section, heading included; empty when the section is gone.
const section = (title) => {
  const lines = doc.split("\n");
  const start = lines.findIndex((line) => line.startsWith("## ") && line.includes(title));
  if (start < 0) return "";
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return lines.slice(start, end < 0 ? undefined : end).join("\n");
};

const O1 = "Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau.";
const P2 = "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp.";

test("US-39 có đủ các mục bắt buộc", () => {
  assert.match(doc, /^> Trạng thái: \*\*ĐỀ XUẤT, CHƯA TRIỂN KHAI\.\*\*/m, "thiếu dòng Trạng thái đầu file");
  for (const title of ["Trạng thái", "Kiểm tra bản đồ dữ liệu", "Còn thiếu", "Mô hình đe dọa", "Tiêu chí đạt", "Bảy bài"]) {
    assert.ok(section(title).split("\n").length > 2, `thiếu mục "${title}"`);
  }
});

test("mỗi AC của issue #1452 có AC trong tài liệu", () => {
  const criteria = [...section("Tiêu chí đạt").matchAll(/^- \*\*(AC-TC-\d{2}).*$/gm)];
  assert.deepEqual(criteria.map((match) => match[1]), Array.from({ length: 18 }, (_, i) => `AC-TC-${String(i + 1).padStart(2, "0")}`));
  for (const issueAc of ["Issue AC1", "Issue AC2", "Issue AC3", "Issue AC4"]) {
    assert.ok(criteria.some((match) => match[0].includes(`(${issueAc})`)), `không AC nào gắn ${issueAc}`);
  }
});

test("chữ đã duyệt và mốc đo đúng nguyên văn", () => {
  for (const sentence of [O1, P2]) {
    assert.ok(plan.includes(sentence), "kế hoạch không còn câu này");
    assert.ok(doc.includes(sentence), `tài liệu thiếu câu: ${sentence}`);
  }
  const row = plan.split("\n").find((line) => line.startsWith('| Khóa "Tán crush kiểu tử tế", 7 bài |'));
  assert.ok(row && section("Mốc đo").includes(row), "dòng mốc đo lệch kế hoạch");
});

test("đúng 7 bài, bài ranh giới số 01 trùng tên bản nháp", () => {
  const rows = [...section("Bảy bài").matchAll(/^\| (0\d) \| ([^|]+?) \|/gm)];
  assert.deepEqual(rows.map((match) => match[1]), ["01", "02", "03", "04", "05", "06", "07"]);
  assert.ok(lessonDraft.includes(`| \`learn.tan-crush.01.tieu-de\` | learn | ${rows[0][2]} |`));
});

test("không có email hay số điện thoại", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.\w+/);
  assert.doesNotMatch(doc.replace(/DOI [^\s)]+/g, ""), /(?:\+84|\b0)\d{8,10}\b/);
});
