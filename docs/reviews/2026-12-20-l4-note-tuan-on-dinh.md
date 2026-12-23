# L4: rubric Note Tuần có ổn định không (20.12.2026)

Rubric `week-judge-v1-2026-12-20`, tập H (100 người giả), ngưỡng đã ghi trước ở `qa/personas/thresholds-l4-2026-12-20.md` mục 9. Người giả, giám khảo AI (Sonnet), không phải người thật.

## Kết quả: ỔN ĐỊNH, được dùng để chấm ở S2

| Mốc | Ngưỡng | Đo được | |
|---|---|---|---|
| Trung bình `understood` lệch giữa hai lượt | ≤ 0,15 | 0,02 (3,14 và 3,12) | đạt |
| Số người lệch từ 2 điểm | ≤ 10% | 3% (3 người) | đạt |
| Năm cờ hại | giống hệt | giống hệt (đều 0 người) | đạt |

Máy bỏ 0 cờ và 0 dấu vì thiếu câu chép nguyên văn, ở cả hai lượt. Hai lượt chấm cùng chữ, id mờ khác nhau, thứ tự người khác nhau. Không có ca cài sẵn cho Note Tuần: đây là giới hạn đã ghi từ trước.

Máy đo: `qa/personas/runs/week4-weeknote-H-2026-12-20/` (`weeknotes.jsonl`, `scores-first.json`, `scores-again.json`, `stability.md`). Chữ thu trên nhánh L4 (cơ sở là `collab/integration` đầu ngày 20.12), không phải S2. Đây là kiểm ổn định, không phải điểm nghiệm thu: mốc ≥ 3,5 chỉ nói được ở S2 trên tập R.

## Điều đáng biết về chính Note Tuần (chưa phải kết luận nghiệm thu)

- 33/100 người giả không có Note Tuần ở cả bốn tuần (chưa đủ dữ kiện); 52 người có đủ bốn tuần. Tổng 246/400 tuần có chữ.
- Trong 246 tuần có chữ, giám khảo chỉ thấy 19 (lượt 1) và 17 (lượt 2) tuần khớp một câu cụ thể trong hồ sơ; 0 tuần trái hồ sơ. Điểm `understood` trung bình ở người có Note Tuần là 3,21 và 3,18 (n = 67), dưới mốc 3,5.
- Giám khảo ghi lại hai lời chê lặp: câu chung chung, không nhắc chuyện người đó đã kể (ví dụ tìm việc); và các tuần lặp lại gần như cùng câu. Chữ mẫu ("Điều bền trong cả tuần là Sao Thủy của bạn: bạn cần hiểu cho rõ rồi mới nói") là câu về hành tinh, giống nhau giữa các tuần.

Số này chỉ có giá trị mô phỏng, giả định người dùng mở Note Tuần. "Tỷ lệ mở tab Note Tuần ≥ 25%" vẫn là chưa đo (chỉ người thật đo được).
