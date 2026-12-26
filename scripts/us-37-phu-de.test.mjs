import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const doc = readFileSync(
  new URL("../docs/user-stories/US-37-phu-de-khac-nhau-va-chuyen-vui-ve-tien.md", import.meta.url),
  "utf8",
);

const section = (title) => {
  const start = doc.split(/^## /m).find((part) => part.startsWith(title));
  assert.ok(start, `missing section "${title}"`);
  return start;
};

test("US-37 keeps its required sections", () => {
  for (const title of ["Trạng thái", "Tiêu chí đạt (AC)", "Kiểm tra bản đồ dữ liệu", "Còn thiếu\n"]) {
    section(title);
  }
});

test("US-37 defines every AC code and every issue AC is cited by one", () => {
  const criteria = section("Tiêu chí đạt (AC)");
  const defined = new Map(
    [...criteria.matchAll(/^- \*\*(AC-(?:PD|CT)-\d\d) — ([^\n]*?):\*\*/gm)].map((m) => [m[1], m[2]]),
  );
  const expected = [
    ...Array.from({ length: 12 }, (_, i) => `AC-PD-${String(i + 1).padStart(2, "0")}`),
    ...[1, 2, 3].map((n) => `AC-CT-0${n}`),
  ];
  assert.deepEqual([...defined.keys()].sort(), expected.sort());
  for (const n of [1, 2, 3, 4]) {
    assert.ok([...defined.values()].some((t) => t.includes(`(Issue AC${n})`)), `no AC cites Issue AC${n}`);
  }
});

test("US-37 contains no email address or phone number", () => {
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.doesNotMatch(doc, /(?:\+84|\b0)(?:[ .-]?\d){9}\b/);
});
