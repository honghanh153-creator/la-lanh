# Dữ liệu thô đo #1123 (02.01.2027), ngoài git

Người giả, giám khảo AI. Bản ghi mô phỏng nằm ngoài git (quy ước kích cỡ PR); bản sao ở worktree làm việc, có thể bị dọn. Mô phỏng chạy lại được từ SHA trong `sim/meta.json`.

| File | SHA-256 |
|---|---|
| `sim/transcript.jsonl.gz` (3.219 dòng) | 146e022c0e963d50f20a2b490f724e9076e44689fce5cc610a562fe357d51ab0 |
| `s4-students-01.json` (túi chấm) | a0eadc5a149349e48695f3da2500d592ddfc42cd0e4e3c7887853feffdc7ff05 |
| `s4-students-02.json` | 90a0242b6e493f9151d7f880c16a4d60d660200385070f53ef341dfe760fc0d4 |
| `s4-students-03.json` | 62ae94f4ab94052faebbec08d3483c37a1c3341e1ea762143054f8ce8909dedb |
| `s4-students-04.json` | a1351d3d368a8487973f71fdd4f3bdaa77364f3345254515107f61c9beb0c367 |
| `s4-students-05.json` | 3b07f30b6dd33866eea2c368d921546fc1d8203ee14b893bc5a4e426e58e4cab |
| `rubric.md` (bản v7 từ `18e78b5ab`) | 2edfa1ff7ff872b8beba557f0eede5effe43b22cc19a14541a541edf5b06bdce |

Chạy lại điểm: dùng `scripts/students_1123.py` với thư mục làm việc là `apps/api` của `git archive 18e78b5ab`, `judged/s4-students-0*.json` và `judged/idmap.json`.
