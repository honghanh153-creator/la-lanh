# Chữ chờ duyệt: Trang chủ gọn (#1277) và Che nhanh (#1278)

Mọi câu dưới đây là bản nháp, chưa ai duyệt, và chỉ hiện khi cờ bật (`HOME_COMPACT_ON`, `QUICK_HIDE_ON`, đang tắt). Giọng đời thường, ngắn (R15). Chốt do Claude theo lệnh chị 19.12.

## Trang chủ gọn (`apps/web/src/features/home/compact/copy.ts`)

| Chỗ | Câu | Nhóm |
|---|---|---|
| Nút ở khối đầu | Nghỉ | giao diện thường |
| Đường vào hỏi tháng dưới note | Hỏi tháng này | giao diện thường |
| Thanh dưới | Tuần này · Tarot | giao diện thường |
| Trang Nghỉ, tiêu đề | Nghỉ một chút | giao diện thường |
| Trang Nghỉ | Không cần làm gì. Không cần đọc gì. | giao diện thường |
| Trang Nghỉ | Hít vào chậm. Thở ra chậm. | giao diện thường |
| Trang Nghỉ, nút | Về Hôm nay | giao diện thường |
| **Trang Nghỉ, dòng hỗ trợ khi nghĩ tới việc làm hại mình** | **chưa có câu nào** | **an toàn, `owner-release-check`** |

Dòng hỗ trợ: app không có câu đã duyệt nào ở phía máy người dùng (câu đó đi từ máy chủ, đã duyệt). Trang Nghỉ không gọi mạng nên chưa thể lấy câu đó. `REST_SUPPORT_LINE` đang `null`. Có một test từ chối cho `HOME_COMPACT_ON=true` khi dòng này còn `null`. Cần chị duyệt một câu cho trang này trước khi bật.

## Che nhanh (`apps/web/src/shared/privacy`)

| Chỗ | Câu | Nhóm |
|---|---|---|
| Nút | Che nhanh | quyền riêng tư, `owner-release-check` |
| Trang trung tính, tiêu đề | Đã che | quyền riêng tư, `owner-release-check` |
| Trang trung tính | Chữ đang chọn đã được xóa. | quyền riêng tư, `owner-release-check` |
| Trang trung tính, nút | Mở lại | quyền riêng tư, `owner-release-check` |
| Giải thích giới hạn (không xóa lịch sử trình duyệt, không phải giải pháp an toàn đầy đủ) | chưa viết, viết khi làm trang trợ giúp | quyền riêng tư, `owner-release-check` |
