// #706 / Tuần 2: xuất chữ chip "Mình đang…" thành file tĩnh để giám khảo người giả chấm theo nội dung.
// Chạy: node qa/personas/runs/week2-chip-2026-12-20/export-chip-stories.mjs   (Node >= 22.6, tự bỏ kiểu TS)
// Không đọc dữ liệu người dùng, không gọi mạng. Chữ lấy trực tiếp từ storyFor(), không sửa, không nối.
// "day" là số truyền thẳng vào storyFor(situation, day) (cùng ngày, cùng chuyện); không phải ngày lịch.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const chipDir = join(here, "../../../../apps/web/src/features/home/situation");
const { SITUATIONS, SITUATION_STORIES, storyFor } = await import(join(chipDir, "situations.ts"));

export const DAYS = 14;

/** Cùng công thức với test: băm đúng SITUATION_STORIES (khóa theo thứ tự cố định). */
export function storiesHash() {
  return createHash("sha256").update(JSON.stringify(SITUATION_STORIES)).digest("hex");
}

export function buildRows() {
  const rows = [];
  for (const { value: situation } of SITUATIONS) {
    for (let day = 1; day <= DAYS; day += 1) {
      const story = storyFor(situation, day);
      rows.push({
        situation,
        day,
        title: story.headline,
        scene: story.scene,
        action: story.action,
        ids: [`${story.bundle}.headline`, `${story.bundle}.scene`, `${story.bundle}.action`],
      });
    }
  }
  return rows;
}

export function serialize(rows) {
  return `[\n${rows.map((row) => `  ${JSON.stringify(row)}`).join(",\n")}\n]\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2] ?? "";
  writeFileSync(join(here, "chip-stories.json"), serialize(buildRows()));
  const head = {
    note: "Chấm theo nội dung, giả định người dùng chọn chip; không phải mức dùng thật. Chip vẫn tắt cờ.",
    generated_from_integration_sha: base,
    situation_stories_sha256: storiesHash(),
    days: DAYS,
    rows: SITUATIONS.length * DAYS,
    not_covered: ["in_school (Đang đi học): 7 mục chưa duyệt, chưa có trong chip"],
  };
  writeFileSync(join(here, "chip-stories.head.json"), `${JSON.stringify(head, null, 2)}\n`);
  console.log(`wrote ${head.rows} rows, hash ${head.situation_stories_sha256.slice(0, 12)}`);
}
