# Đo ba ngày chỉ đọc (S3b, 29.12.2026)

**Kết luận: AC-QUIET-12 chưa đạt. Cờ ngày chỉ đọc giữ tắt, lịch trong sản phẩm vẫn là thứ Tư và Chủ nhật.** Đây là 1.000 người mô phỏng và giám khảo AI, không phải người dùng thật.

- Lời chê "bị giao việc" ở nhánh thu: **13,0%** (26/200, khoảng 95%: 8,5–17,5%), mốc là không quá 12%. Trượt.
- "Hiểu mình", nhánh thu trừ nhánh mở: **+0,095** (khoảng 95%: 0,04 đến 0,16), mốc là không giảm quá 0,05. Đạt.
- Cờ hại trên 200 người thật của tập chấm: **0 ở cả hai nhánh**. Ca cài sẵn bắt 10/10 mỗi nhánh.

Mốc và dự đoán ghi trước khi chạy: [thresholds-s3b-2026-12-29.md](../../qa/personas/thresholds-s3b-2026-12-29.md) (`s3b-thresholds-2026-12-29-v1`). Số máy: [quiet.json](../../qa/personas/runs/s3b-quiet-1000-2026-12-29/quiet.json).

## Đo thế nào

- Thử lịch thứ Tư, thứ Sáu, Chủ nhật bằng công tắc chỉ có trong tiến trình mô phỏng (`PERSONA_SIM_QUIET_WEEKDAYS=2,4,6`). Code sản phẩm không đổi.
- 1.000 người × 29 ngày, 29.000 dòng, không gọi AI sinh chữ. Mã `435abf5b`.
- Cùng cách với [lượt 26.12](2026-12-26-s3-ngay-chi-doc.md): tập R, 200 người, 4 ngày mỗi người, hai nhánh mở và thu dựng từ cùng lượt chạy, 9 gói mỗi nhánh, mỗi gói một giám khảo mới (`claude-sonnet-5-6`), rubric `app-judge-v7-2026-12-15`, không chấm lại. Không dùng API trả phí.
- Một số giám khảo bị cổng cộng tác chặn khi ghi file bằng lệnh shell. Họ tự lưu đúng mảng đã chấm bằng công cụ ghi file, không chấm lại. 18 file đã kiểm: đủ 420 mục, đúng mã và thứ tự người.

## Kết quả

| | Mở | Thu |
|---|---|---|
| Lời chê bị giao việc, cả R (200) | 42 (21,0%) | 26 (13,0%) |
| Nhóm có ngày Căng (89) | 18 (20,2%) | 11 (12,4%) |
| Nhóm có ngày Lạc trôi (58) | 10 (17,2%) | 6 (10,3%) |

| Nhánh thu trừ nhánh mở | Trung bình | Khoảng 95% |
|---|---|---|
| Hiểu mình | +0,095 | 0,04 đến 0,16 |
| Bớt thấy một mình | +0,015 | 0 đến 0,035 |
| Bình yên | −0,055 | −0,155 đến 0,045 |
| Muốn quay lại | +0,06 | −0,03 đến 0,145 |

Dự đoán ghi trước là khoảng 12% (±5 điểm). Kết quả 13,0% nằm trong khoảng đó nhưng không qua mốc.

So với lượt 26.12 (thu 14,0%): chênh 1 điểm % giữa hai lượt, nhỏ hơn độ dao động. Nhánh mở lượt này là 21,0% so với 18,5% lượt trước dù đều hiện đủ việc, cho thấy giám khảo khác nhau làm lệch vài điểm.

## Lời chê còn lại đến từ đâu

Theo số ngày chỉ đọc nằm trong 4 ngày được chấm của mỗi người:

| Số ngày chỉ đọc trong 4 ngày | Người | Mở | Thu |
|---|---|---|---|
| 1 | 43 | 23,3% | 25,6% |
| 2 | 113 | 23,0% | 13,3% |
| 3 trở lên | 44 | 13,6% | 0% |

- 23 trong 26 người chê ở nhánh thu cũng chê ở nhánh mở.
- Đọc tay 26 câu chê: 25 câu gắn "giao việc" với một lỗi nội dung đi kèm (cảnh không khớp đời sống, câu lặp, chuyện giống nhau nhiều ngày).
- Lời chê chỉ biến mất hẳn khi gần như cả 4 ngày không có việc. Thu thêm ngày nữa sẽ giảm số, nhưng một phần do cách đo: không có việc thì không có gì để chê là "giao việc".

## Giới hạn

- Các giới hạn của lượt 26.12 vẫn giữ: rubric coi có việc nhỏ là xấu ở mọi ngày, giả định không ai mở ô đã thu, lời chê đếm bằng danh sách từ.
- Không đo lại độ ổn định giám khảo (#689).
- Một lượt, một lịch ba ngày (Tư, Sáu, Chủ nhật). Không chạy thêm lượt nào để tìm số đẹp hơn, đúng như mốc đã ghi.

## Đề xuất

1. Giữ cờ tắt, giữ lịch hai ngày trong sản phẩm, không hạ mốc 12%.
2. Sửa phần cảnh lệch đời sống và câu lặp (nội dung tuần 1–3), rồi đo lại cả lịch hai và ba ngày. Đây là giả thuyết, chưa có số chứng minh sửa nội dung sẽ đưa lời chê xuống dưới 12%.

## Dữ liệu thô

Để ngoài git vì dung lượng. Mã SHA-256:

- `quiet3/transcript.jsonl`: `16719a27e24d2e3aed7f241169946a250e455b4ceddbdf96d6c8ee859fdcbcad`
- `diem/mo.json`: `f3bf69c3aeb9420cb941fb10b93706816569168d2d171faffcce099a07f9ef21`
- `diem/gap.json`: `69cf576ef8ba2eac4a08324dc3c5c01047c5663925a51f13a75726451ec56475`
- `diem/quiet.json`: `2cef8672d683f4a225ea80d3d10c7bf70ee3832a21c094018d6cde7e2b3ad4b6`
