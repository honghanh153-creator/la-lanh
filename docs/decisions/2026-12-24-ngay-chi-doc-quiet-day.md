# Ngày chỉ đọc: cờ `quiet_day` thêm vào lượt đọc Daily (US-03 §26, #1344, mức L)

Ngày: 24.12.2026. Người viết: Claude. Việc: [#1343](https://github.com/honghanh153-creator/la-lanh/issues/1343). PR: [#1344](https://github.com/honghanh153-creator/la-lanh/pull/1344). Nghiên cứu: `docs/research/2026-12-24-ngay-chi-doc-nguon-ben-ngoai.md`. Tài liệu này không viết chữ privacy nào, không bật cờ. Hai câu `web.action.quiet.*` ở trạng thái pending chờ Codex duyệt.

## 1. Bối cảnh

US-03 §26 yêu cầu Note hôm nay bắt đầu mà không có ô "việc nhỏ" vào hai loại ngày: ngày chỉ đọc (thứ Tư và Chủ nhật theo lịch) và ngày người đọc chọn tâm trạng Đuối. Ô thu lại còn một dòng và một nút để mở. Việc đã giữ từ trước vẫn hiện (AC-QUIET-06). Mức L vì có thêm trường vào hợp đồng công khai (`ReadingContentProjection`).

## 2. Lựa chọn đã cân nhắc

| | Cách | Kết luận |
|---|---|---|
| A | Máy chủ tính ngày chỉ đọc từ hạt biên tập và ngày, gửi cờ `quiet_day` (có khi cờ bật, vắng khi tắt). Máy khách gấp ô theo cờ, và theo tâm trạng Đuối trên máy | **Chọn** |
| B | Máy khách tự tính thứ Tư và Chủ nhật, không đổi hợp đồng | Loại: lịch nằm ở hai nơi, múi giờ và "ngày" của Daily có thể lệch giữa máy chủ và máy; AC-QUIET-03 quy định máy chủ tính, máy khách không tự tính lại |
| C | Lưu "đã gấp hôm nay" ở máy chủ cho từng người | Loại: thêm dữ liệu cá nhân mới và thêm bảng; trái AC-QUIET-03 (cờ không được lưu thêm ở đâu) và AC-QUIET-08 (không dữ liệu mới) |
| D | Gấp theo tâm trạng ở máy chủ | Loại: máy chủ không đọc tâm trạng (chỉ trên máy); AC-QUIET-05 và AC-QUIET-08 |

## 3. Quyết định

Chọn A.

- `quiet_day: bool | None` trong lượt đọc Daily, `exclude_if None`: cờ cài đặt `daily_quiet_days` tắt (mặc định) thì khóa vắng, bản trả lời giống từng byte như trước (AC-QUIET-11). Cờ bật mà một trong hai câu `web.action.quiet.line` / `web.action.quiet.open` còn pending thì khóa cũng vắng.
- Lịch tính trong `quiet_day.py` chỉ từ hạt biên tập và ngày; mô-đun không import gì ngoài `date` (có test). Cổng chữ pending nằm riêng ở `quiet_copy.py`.
- Bản chụp note đã lưu không mang `quiet_day` (`saved/service.py` đặt `None`, `saved/postgres.py` có khóa này trong `_NOT_SAVED`; test `test_snapshot_never_carries_the_quiet_day_flag_so_it_reads_after_rollback` đọc bản chụp bằng hợp đồng của bản trước): đây là ô sống của hôm nay, không phải nội dung đã lưu.
- Máy khách: `quietKind(quietDay, mood, lighterOffered)` quyết định gấp theo ngày hay theo tâm trạng Đuối (chỉ khi có việc nhẹ hơn để mời). Trạng thái "đã mở" chỉ nằm trong bộ nhớ React Query (`dailyQuietOpenKey`), không vào storage.
- Việc đang giữ vẫn hiện khi gấp, kèm nút bỏ giữ. Lỗi của việc bỏ giữ hay tải việc đang giữ vẽ bằng một thành phần chung `ExperimentError` (vai trò `alert`) trên cả hai trang, kể cả khi gấp (US-03 §22).

## 4. Hệ quả

- Hợp đồng: thêm một trường tùy chọn vào `ReadingContentProjection` (OpenAPI và `v1.ts` sinh lại). Theo hướng dẫn thêm thành phần của Google, thêm trường tùy chọn là tương thích; khi cờ tắt không có gì đổi trên dây.
- Dữ liệu: không thu, không lưu, không log thêm gì. Cờ tính từ hạt biên tập và ngày. Tâm trạng vẫn chỉ trên máy.
- Máy chủ lệch lịch với máy: không xảy ra, vì ngày lấy từ cùng note.
- AC-QUIET-12 (đo số người mở ô) chưa đo: cần cờ bật ở máy thử, việc của L4.
- Chữ pending: cho tới khi Codex duyệt hai câu, máy chủ không gửi `quiet_day`, nên bật cờ cũng chưa có tác dụng.

## 5. Cách hoàn tác

- Chưa bật (hôm nay): cờ `LA_LANH_DAILY_QUIET_DAYS=false`, không có gì để hoàn tác.
- Đã bật cần tắt: đặt lại `false` và khởi động lại API; khóa `quiet_day` biến mất khỏi phản hồi, máy khách mở ô như trước. Không có dữ liệu để dọn vì không lưu gì.
- Lùi bản web: bản web cũ chưa biết trường này; chưa kiểm cách nó đọc trường lạ (xem mục "chưa có nguồn" trong báo cáo nghiên cứu). Vì vậy giữ cờ tắt cho tới khi phát hành web mới xong rồi mới bật cờ API.
- Gỡ hẳn: revert PR #1344; không có migration, không có bảng mới.
