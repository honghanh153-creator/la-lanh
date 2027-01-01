# Ngưỡng và định nghĩa đo lá chọn góc (US-30 AC-LC-11), lượt 30.12

Phiên bản: `lens-cards-thresholds-2026-12-30-v1`. Viết và push **trước** lần chạy (30.12.2026). Sửa thì tăng phiên bản và ghi lý do; không sửa sau khi đã thấy số.

Đây là đo trên **người giả** (`qa/personas/personas-1000.json`, hư cấu). Mô phỏng, không phải người dùng thật.

Không mốc nào đổi so với [bản 28.12](thresholds-2026-12-28.md) (`v2`): vẫn ngày 1, 8, 15, 22; mỗi nhóm cần ít nhất **30** người; bước không đo được ghi "chưa đo" (`null`, không ghi 0); chỉ đếm bước sau khi đã qua bước trước; người chạy lỗi được liệt kê, không thay.

## Vì sao có bản mới

Khối ba lá nay có **bảy** câu chữ (thêm câu báo "lời giống hệt", `web.lens-cards.same`), trang chỉ hiện khối khi cả bảy đã duyệt. Bản 28.12 ghi sáu câu.

## Ba bước

| Bước | Định nghĩa | Lượt này |
|---|---|---|
| Gặp | Người giả mở Trang chủ vào ít nhất một trong bốn ngày và khối ba lá được hiện: cờ bật, cả bảy câu đã duyệt, note hôm nay có trên màn (`GET /v1/daily-note` thật trả 200) | đo bằng máy. Cờ và trạng thái duyệt chỉ bị thay trong tiến trình đo |
| Mở | Người giả chạm một trong ba lá | **chưa đo** |
| Làm hết | Sau khi chạm, `POST /v1/daily-note/context` xong và note theo góc đó hiện ra | **chưa đo** |

## Vì sao "mở" và "làm hết" chưa đo

- Bộ người giả không có trường nào nói người đó có chạm một lá hay không, chạm lá nào.
- [`thresholds-l4-2026-12-20.md`](../thresholds-l4-2026-12-20.md) §4, §5, §7: số liệu bộ đo không có thì ghi "chưa đo"; phần "dùng/mở" của lá chọn góc ghi chưa đo; không mô hình hóa việc mở.
- Giả định ai gặp cũng chạm rồi đếm lượt đọc được là đo máy chủ, không đo hành vi. Số đó đã có ở mục số phụ "đọc được góc" và giữ nguyên tên, không đổi thành "mở" hay "làm hết".

## Số phụ (không phải bước, không có mốc)

Như bản 28.12: đọc được từng góc; chữ khác note mặc định; số người cả ba góc đều không đổi chữ.

## Đối chứng

Cờ tắt → 0 người gặp. Đúng như bản đang có trong code → 0 người gặp. Nhóm 29 người → "chưa đủ bằng chứng".
