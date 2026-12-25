# Note Tuần: dựng lại tất định, không lưu bản tuần

- Ngày ghi: 12.12.2026. Việc: #1114 (L), PR #1135. Ghi **sau khi code đã viết**, để bù phần quyết định kiến trúc mà review vòng 1 báo thiếu; không phải biên bản họp trước code, không phải lời duyệt của owner hay Codex. Plan so ba phương án: https://github.com/honghanh153-creator/la-lanh/issues/1114#issuecomment-7609791408

## Các cách

| | Cách | Được | Mất |
|---|---|---|---|
| A | Lưu bản tuần ở bảng mới | Đọc lại không tính | Thêm dữ liệu cá nhân suy ra, thêm bảng, migration, đường xoá, hạn lưu; tăng việc G8 |
| B | **Dựng lại tất định mỗi lần đọc** từ (chủ, tuần, snapshot, phiên bản) | Không lưu, không bảng, không đường xoá mới; replay giống từng byte | Mỗi lần đọc tính 7 ngày trời (nên có giới hạn 60/phút mỗi peer) |
| C | Lưu có hạn, như Note ngày | Giống Daily | Vẫn thêm bảng và vòng đời |

**Chọn B.**

## Hệ quả

- Eligibility của factor lấy từ chính `ReadingPlanner` của Daily (`daily_transit_pool`, `daily_natal_placements`) và `local_day_sky_contacts`; tuần không tự quyết lại (hợp đồng §3.3, §3.4). Ma trận kiểm qua cùng nguồn.
- Phiên bản chữ giữ chỗ (`week-catalog-v0-pending`); cờ tắt mặc định.

## Rollback

Tắt cờ `week_note_enabled` (trả 404). Không có dữ liệu để dọn, không migration để lùi. Gỡ code là xoá route và miền; hai hàm thêm vào planner và `local_day_sky_contacts` không đổi hành vi Daily.

## Đổi phiên bản giữa tuần chỉ có hiệu lực từ thứ Hai

Hợp đồng §6.1 chọn: bản tuần của tuần đang chạy theo phiên bản đã phục vụ; đổi `week_catalog_version`, `content_version` hay luật factor chỉ **phát hành vào đầu tuần** (thứ Hai theo giờ Việt Nam).

- Cách thi hành hiện nay là **quy trình phát hành**, không phải kiểm tra bằng máy: runbook phát hành (G9) chỉ cho đổi các phiên bản trên trong release của đầu tuần; owner ra lệnh release.
- **Chưa có** chốt bằng máy chặn đổi phiên bản giữa tuần (ví dụ kiểm ngày trong CI release). Đây là rủi ro còn mở, ghi ở PR. Ma trận (`scripts/week_matrix.py`) chạy hai đơn vị qua một đổi `week_catalog_version` giả lập để kiểm replay và C1-C6 sau đổi.
