# Ngưỡng và định nghĩa đo lá chọn góc (US-30 AC-LC-11)

Phiên bản: `lens-cards-thresholds-2026-12-28-v2`. Viết và push **trước** lần chạy (28.12.2026). Sửa thì tăng phiên bản và ghi lý do; không sửa sau khi đã thấy số.

Đây là đo trên **người giả** (`qa/personas/personas-1000.json`, hư cấu). Không phải số người dùng thật.

## Ba bước, đếm tách riêng

| Bước | Định nghĩa | Đo bằng |
|---|---|---|
| Gặp | Người giả mở Trang chủ vào ít nhất một trong các ngày 1, 8, 15, 22 và khối ba lá được hiện: cờ bật, cả sáu câu đã duyệt, note hôm nay có trên màn (`GET /v1/daily-note` thật trả 200) | máy. Cờ và trạng thái duyệt chữ bị thay **chỉ trong tiến trình đo**; code phát hành không đổi |
| Mở | Người giả chạm một trong ba lá | **chưa đo**: không có bộ đo được duyệt. `thresholds-l4-2026-12-20.md` §5 ghi phần "dùng/mở" của lá chọn góc là chưa đo, §7 không mô hình hóa việc mở |
| Làm hết | Đã chạm một lá và đọc note theo góc đó | **chưa đo**, cùng lý do |

Số phụ, không phải bước nào ở trên: với người đã gặp, ngày gặp đầu tiên gọi `POST /v1/daily-note/context` cho từng góc trong `lensCardAngles.ts` và đếm số người nhận được bài đọc có câu mở (`hook`). Đây là "đọc được góc", không phải "đã đọc". Số phụ thứ hai (thêm ở v2): với từng góc, số người mà chữ đọc (câu mở, ý chính, biểu hiện, việc nhỏ) khác note mặc định, và số người mà cả ba góc đều không đổi chữ. Không có mốc cho hai số phụ.

## Luật kết luận

- Mỗi nhóm (cả 1000; chỉ ngày sinh; giờ gần đúng; giờ chính xác) kết luận riêng.
- Một bước có ít hơn **30** người: "chưa đủ bằng chứng".
- Bước không đo được: "chưa đo", ghi `null`, không ghi 0.
- Chỉ đếm người làm bước sau khi đã làm bước trước: mở mà không gặp thì không đếm là mở; không mở thì không đếm là làm hết.
- Người chạy lỗi được liệt kê, không thay người khác.
- Không nói mốc "thấy được hiểu từ 3,5" hay mốc hại đã đo; lượt này chỉ đếm.

## Đối chứng

- Cờ tắt → 0 người gặp. Chữ còn chờ duyệt (đúng như bản đang có trong code) → 0 người gặp.
- Không có note trên màn → không tính gặp.
- Nhóm 29 người → "chưa đủ bằng chứng".

## Ghi chú sửa

- v1, 28.12.2026: bản đầu.
- v2, 28.12.2026, trước lần chạy đủ: chạy thử 40 người cho thấy máy đọc sai tên câu mở (`headline` thay vì `hook`) nên "đọc được góc" ra 0; sửa máy. Khi xem một người để tìm lỗi, thấy chọn góc có thể không đổi chữ, nên thêm số phụ thứ hai. Ba bước và luật 30 người không đổi.
