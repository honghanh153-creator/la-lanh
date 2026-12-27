# Ngày chỉ đọc (US-03 §26): nguồn bên ngoài cho quyết định mức L (#1344)

Ngày: 24.12.2026. Người viết: Claude. Dùng cho `docs/decisions/2026-12-24-ngay-chi-doc-quiet-day.md` (#1343, PR #1344).

Phạm vi: chỉ kiểm ba điểm của PR với nguồn bên ngoài: thêm trường tùy chọn `quiet_day` vào hợp đồng Daily, cách làm "ngày nghỉ" của sản phẩm khác, và việc báo lỗi khi hộp việc đang thu lại. Không có dữ liệu người dùng trong truy vấn tìm kiếm. Tài liệu này viết sau khi code đã xong (comment Plan trên #1343 cũng ghi như vậy).

## Kết luận

- Thêm trường tùy chọn `quiet_day` vào câu trả lời Daily là thêm thành phần mới vào API hiện có trong cùng phiên bản: hướng dẫn thiết kế API của Google cho phép, với điều kiện code viết cho bản trước vẫn được xử lý như cũ và không có trường bắt buộc mới. Ở đây trường vắng hẳn khi cờ tắt, nên bản trả lời đúng từng byte như trước. [S1] [S4]
- Ngày nghỉ không được tính là lỗi hay mất chuỗi: Apple cho tạm dừng vòng Activity tới 90 ngày mà không mất chuỗi giải thưởng. Đó là tiền lệ cho dòng "Hôm nay chỉ đọc" không đếm ngày, không trách (AC-QUIET-04). Ta không bắt chước thời hạn 90 ngày hay cách tạm dừng do người dùng đặt; ngày chỉ đọc ở đây do lịch cố định của máy chủ. [S2]
- Lỗi của một thao tác phải được báo tới người đọc dù hộp việc đang thu lại: định nghĩa "thông báo trạng thái" của W3C gồm cả "sự tồn tại của lỗi", và người dùng đọc màn hình cần được báo mà không bị lấy mất tiêu điểm. Vì vậy lỗi "bỏ giữ việc" nay vẽ bằng một thành phần chung `ExperimentError` (vai trò `alert`) dùng cả khi thu lại, trên Home và trang Note. [S3] [S5]
- Mức bản chụp đã lưu không đổi: `quiet_day` là phần của lượt đọc sống, không vào bản chụp note đã lưu, nên bản phát hành trước đọc lại được bản chụp. Có test đọc bản chụp bằng hợp đồng của bản trước. [S6] [S7] [S8]

## Nguồn đã đọc

- S1: https://google.aip.dev/180 — đọc: mục "Adding components": câu "new components (interfaces, methods, messages, fields, enums, or enum values) may be added to existing APIs in the same major version" và ba điều kiện kèm theo (code cũ xử lý như trước, không thêm trường bắt buộc vào request, trường do client gửi có mặc định khớp hành vi cũ)
- S2: https://support.apple.com/guide/iphone/adjust-your-activity-ring-goals-iph9a08e004e/ios — đọc: mục "Pause your rings": câu nói có thể tạm dừng vòng Activity tới 90 ngày mà không làm đứt chuỗi giải thưởng, và các bước dừng, tiếp tục
- S3: https://raw.githubusercontent.com/w3c/wcag/main/understanding/21/status-messages.html — đọc: phần "Intent" và định nghĩa thông báo trạng thái: thông tin về kết quả thao tác, trạng thái chờ, tiến trình hoặc "the existence of errors", không đổi ngữ cảnh; công nghệ trợ giúp báo mà không lấy tiêu điểm
- S4: apps/api/app/domains/readings/models.py — đọc: khai báo `quiet_day: bool | None = Field(default=None, exclude_if=...)` và chú thích: cờ tắt thì khóa vắng, không phải null
- S5: apps/web/src/shared/ui/ReadingContent.tsx — đọc: `ExperimentError` (vai trò `alert`), nhánh thu lại của `ExperimentSection` và `ExperimentControls`
- S6: apps/api/app/domains/saved/service.py — đọc: bản chụp note đã lưu đặt `"quiet_day": None`, kèm chú thích "live Daily offers, not part of the saved copy"
- S7: apps/api/tests/daily/test_quiet_day_flag.py — đọc: các test cờ tắt và chữ pending: khóa `quiet_day` vắng khỏi phản hồi
- S8: apps/api/tests/saved/test_snapshot_rollback.py — đọc: test `test_snapshot_never_carries_the_quiet_day_flag_so_it_reads_after_rollback`, bản chụp có `quiet_day` đúng hay sai đều không mang khóa và đọc được bằng hợp đồng của bản trước

## Bị bác / chưa có nguồn

- Số hiệu tiêu chí: trang W3C ở S3 (tệp trong kho `w3c/wcag`) mang đề "SC 3.2.6" ở dòng đầu, không phải 4.1.3. Mình không ghi số hiệu hay mức A/AA vào căn cứ; chỉ dùng định nghĩa thông báo trạng thái đã đọc. Trang chính thức `w3.org/WAI/WCAG22/Understanding/status-messages.html` trả 403 khi đọc, chưa đối chiếu được.
- Cách client xử lý trường lạ trong phản hồi: AIP-180 không nói rõ cho trường (chỉ nói enum). Chưa có căn cứ rằng mọi bản web cũ bỏ qua trường lạ; ở đây trường chỉ có khi cờ bật, và bật cờ là quyết định phát hành riêng.
- Nghiên cứu hành vi về việc ngày chỉ đọc có giúp giữ người dùng không: chưa tìm. Số đo AC-QUIET-12 (L4) còn hoãn.
- Sản phẩm nhắn tin hay thiền có "ngày không việc" cố định theo lịch: chưa tìm ví dụ đã đọc.
