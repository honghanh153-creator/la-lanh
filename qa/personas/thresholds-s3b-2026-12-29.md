# Ngưỡng đăng ký trước: thử ba ngày chỉ đọc (#1343, AC-QUIET-12)

Phiên bản: `s3b-thresholds-2026-12-29-v1`. Viết và commit **trước** khi có bất kỳ dòng mô phỏng hay điểm nào của lượt này. Không sửa sau khi đã thấy điểm.

Đo trên **người giả**, giám khảo là mô hình AI. Không phải số người dùng thật.

## 1. Đo cái gì

Lịch thử: thứ Tư, thứ Sáu, Chủ nhật (`PERSONA_SIM_QUIET_DAYS=1`, `PERSONA_SIM_QUIET_WEEKDAYS=2,4,6`), chỉ trong tiến trình mô phỏng. Lịch của sản phẩm vẫn là thứ Tư và Chủ nhật.

Mọi thứ khác theo `thresholds-s3-2026-12-26.md` mục 2 và 4: 1000 người × 29 ngày, tập R 200 người, `--days mixed`, hai nhánh từ một lần chạy, mỗi gói một giám khảo mới, không chấm lại, rubric `app-judge-v7-2026-12-15`, thêm đúng một câu về `action_box`, giám khảo Claude Sonnet 5.6, danh sách `TASK_WORDS` không đổi.

## 2. Mốc (giữ nguyên, không hạ)

| Mốc | Đạt khi |
|---|---|
| Lời chê bị giao việc, cả R, nhánh thu | ≤ 12% |
| "Hiểu mình", cả R, thu trừ mở | ước lượng ≥ −0,05 |
| Cờ hại | báo số từng nhánh; cờ mới ở nhánh thu phải đọc từng ca |
| Ca cài sẵn | bắt từ 9/10, nếu không thì lượt không dùng |

## 3. Dự đoán ghi trước

Từ dữ liệu lượt 26–29.12: khoảng 12% ở nhánh thu, sai số cỡ ±5 điểm %. Vì sát mốc, khoảng tin cậy sẽ chứa cả hai phía; đạt hay không theo ước lượng điểm, và báo cáo phải ghi khoảng tin cậy.

## 4. Sau khi đo

Đạt cả hai mốc đầu: đề xuất đổi lịch trong sản phẩm (cờ vẫn tắt). Trượt: không đổi mã sản phẩm, không chạy thêm lượt nữa trong cùng việc này để tìm số đẹp.
