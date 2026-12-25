# Biến thể theo hoàn cảnh (US-21 AC15–AC18): nguồn bên ngoài cho quyết định mức L (#1347)

Ngày: 24.12.2026. Người viết: Claude. Dùng cho `docs/decisions/2026-12-24-bien-the-hoan-canh.md` (#706, PR #1347).

Phạm vi: kiểm ba điểm của PR với nguồn bên ngoài: thêm trường tùy chọn `situation_variants` vào hợp đồng Daily, cách chọn bản chữ ngay trên máy từ một gói máy chủ gửi chung cho mọi người, và việc cùng một lựa chọn phải cho cùng một chữ ở mọi màn hình đọc note. Không có dữ liệu người dùng trong truy vấn. Tài liệu này viết sau khi code đã xong; comment Plan trên #706 cũng ghi như vậy.

## Kết luận

- Thêm trường tùy chọn `situation_variants` vào câu trả lời Daily là thêm thành phần mới vào API hiện có trong cùng phiên bản: hướng dẫn thiết kế API của Google cho phép, với điều kiện code viết cho bản trước vẫn được xử lý như cũ và không có trường bắt buộc mới. Ở đây trường vắng hẳn khi cờ tắt hoặc khi chưa có gói đã duyệt, nên bản trả lời đúng từng byte như trước (có test so với chuỗi byte của bản trước). [S1] [S4] [S6]
- Tiền lệ cho "lựa chọn nằm trên máy, máy tự chọn từ một tập máy chủ gửi chung": API Protected Audience của Chrome lưu nhóm quan tâm trong trình duyệt và chọn quảng cáo ngay trên máy. Đó là ý tưởng, không phải chuẩn để theo: API này đã bị tuyên bố ngừng và dự kiến gỡ khỏi Chrome, và nó phục vụ quảng cáo nên cơ chế khác nhiều. Ta chỉ lấy ý: máy chủ không biết lựa chọn, gói gửi chung nên không lộ gì về người đọc. [S2]
- Cùng một lựa chọn phải ra cùng một chữ ở mọi màn hình đọc note: nguyên tắc "tính nhất quán" của Nielsen Norman Group nói người dùng không phải tự hỏi chữ khác nhau, tình huống khác nhau hay thao tác khác nhau có cùng nghĩa hay không. Lỗi Codex tìm ra ở #1347 (trang Đọc đầy đủ quay về bản thường) đúng là một chỗ lệch kiểu này. Vì vậy trang Note hôm nay đọc lại lựa chọn từ chỗ lưu trên máy bằng một hook chỉ đọc, không đi qua địa chỉ hay yêu cầu nào. [S3] [S5] [S7]
- Bản đã lưu và thẻ chia sẻ vẫn là bản thường (AC18): chúng dựng từ note và `revision_id` của máy chủ, không từ chữ trên màn hình, và gói biến thể không vào bản chụp đã lưu. Có test cho cả hai, và test đọc bản chụp bằng hợp đồng của bản trước. [S5] [S6] [S8] [S9]

## Nguồn đã đọc

- S1: https://google.aip.dev/180 — đọc: mục "Adding components": câu "new components (interfaces, methods, messages, fields, enums, or enum values) may be added to existing APIs in the same major version" và các điều kiện kèm theo (code cũ xử lý như trước, không thêm trường bắt buộc vào request, trường do client gửi có mặc định khớp hành vi cũ)
- S2: https://raw.githubusercontent.com/WICG/turtledove/main/FLEDGE.md — đọc: dòng đầu báo API đã bị tuyên bố ngừng và kho sẽ được lưu trữ; mục "Summary": nhóm quan tâm "stored by the browser", chọn quảng cáo "on-device"
- S3: https://www.nngroup.com/articles/ten-usability-heuristics/ — đọc: heuristic số 4 "Consistency and Standards": "Users should not have to wonder whether different words, situations, or actions mean the same thing"
- S4: apps/api/app/domains/readings/models.py — đọc: khai báo `situation_variants` (`exclude_if` khi không có gói) và `SituationVariantProjection`
- S5: docs/user-stories/US-21-note-ngay-rieng-va-doi-moi-ngay.md — đọc: AC15 (chọn bản trên máy, yêu cầu gửi lên không chứa hoàn cảnh) và AC18 (bản đã lưu và bản chia sẻ luôn là bản thường)
- S6: apps/api/tests/readings/test_situation_variants.py — đọc: gói chỉ có lựa chọn của đúng vấn đề, so byte khi cờ tắt, canary không có tuyến hay trường yêu cầu nào mang giá trị chip
- S7: apps/web/src/features/home/situation/useRememberedSituation.ts — đọc: hook chỉ đọc `situationMemory`, theo các tín hiệu xóa giống chip
- S8: apps/web/src/features/card/CardPage.tsx — đọc: thẻ chia sẻ dựng từ `shownNote` và `revision_id` của máy chủ, không từ chữ trên màn hình
- S9: apps/web/src/shared/storage/savedNoteCache.ts — đọc: bản lưu trên máy chỉ giữ id, `revision_id` và giờ lưu, không giữ chữ

## Bị bác / chưa có nguồn

- Hiệu quả của chọn chữ theo hoàn cảnh với cảm giác "được hiểu": chưa tìm nghiên cứu hành vi đã đọc. Số đo AC16 (200 người giả × 29 ngày, L4) chưa chạy; người giả là mô phỏng, không phải người dùng thật (R11).
- Cách bản web cũ xử lý trường lạ trong phản hồi: AIP-180 không nói rõ cho trường (chỉ nói enum). Chưa có căn cứ rằng mọi bản web cũ bỏ qua trường lạ; ở đây trường chỉ có khi cờ bật và có gói đã duyệt, và bật cờ là quyết định phát hành riêng.
- Tiêu chuẩn nào của W3C hay nền tảng yêu cầu giữ chữ nhất quán giữa các màn hình: chưa tìm; chỉ dùng heuristic của NN/g (S3), là hướng dẫn thiết kế, không phải yêu cầu bắt buộc.
- Sản phẩm khác có "chọn một hoàn cảnh rồi đổi chữ của note hằng ngày" và đã công bố kết quả: chưa tìm ví dụ đã đọc.
