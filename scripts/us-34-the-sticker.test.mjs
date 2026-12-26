import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const doc = readFileSync(new URL("../docs/user-stories/US-34-the-bao-dap-cau-nao-va-sticker.md", import.meta.url), "utf8");

const section = (title) => {
  const start = doc.split("\n## ").find((part) => part.startsWith(title));
  assert.ok(start, `thiếu mục "${title}"`);
  return start;
};

test("US-34 has the required sections", () => {
  for (const title of ["Trạng thái", "Kiểm tra bản đồ dữ liệu", "Còn thiếu"]) section(title);
});

test("every #1446 criterion is covered by a numbered document criterion", () => {
  const criteria = section("Tiêu chí đạt (AC)");
  for (let issueAc = 1; issueAc <= 4; issueAc += 1) {
    assert.match(criteria, new RegExp(`^- \\*\\*AC-ST-\\d{2} \\(Issue AC${issueAc}\\)`, "m"), `thiếu Issue AC${issueAc}`);
  }
  const codes = [...criteria.matchAll(/^- \*\*AC-ST-(\d{2}) /gm)].map((match) => Number(match[1]));
  assert.deepEqual(codes, Array.from({ length: 14 }, (_, index) => index + 1));
});

test("the first sticker batch is exactly ST-01 to ST-08", () => {
  const rows = [...section("Số sticker của đợt này").matchAll(/^\| ST-(\d{2}) \|/gm)].map((match) => Number(match[1]));
  assert.deepEqual(rows, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test("no email address or phone number", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[\w.]+/);
  assert.doesNotMatch(doc, /(?<![\w#])(?:\+84|0)\d(?:[ .-]?\d){8}(?!\w)/);
});
