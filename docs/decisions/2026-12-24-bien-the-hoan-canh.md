# Biến thể theo hoàn cảnh: gói gửi chung, máy chọn, mọi màn hình đọc note theo cùng một lựa chọn (US-21 AC15–AC18, #1347, mức L)

Ngày: 24.12.2026. Người viết: Claude. Việc: [#706](https://github.com/honghanh153-creator/la-lanh/issues/706). PR: [#1347](https://github.com/honghanh153-creator/la-lanh/pull/1347). Nghiên cứu: `docs/research/2026-12-24-bien-the-hoan-canh-nguon-ben-ngoai.md`. Tài liệu này không viết chữ privacy nào, không bật cờ nào. Chữ biến thể ở trạng thái pending chờ Codex duyệt.

## 1. Bối cảnh

Nghiệm thu S2 của L4 (`docs/reviews/2026-12-21-l4-nghiem-thu.md` mục 9b) cho thấy 46% người giả thấy Daily "ai đọc cũng đúng". Người đã chọn "Mình đang…" nên thấy tiêu đề, cảnh và việc nhỏ gần hoàn cảnh của họ. Nhưng #706 AC1 và AC3 cấm chip rời máy, nên máy chủ không được biết lựa chọn. Mức L vì có thêm trường vào hợp đồng công khai (`ReadingContentProjection`) và thêm một loại dữ liệu cá nhân được dùng ở màn hình (hoàn cảnh sống, vẫn chỉ trên máy).

## 2. Lựa chọn đã cân nhắc

| | Cách | Kết luận |
|---|---|---|
| A | Máy chủ gửi cùng một gói biến thể cho mọi người đọc (mỗi giá trị chip một bản tiêu đề, cảnh, việc nhỏ của đúng vấn đề của thẻ); máy tự chọn theo chip đang giữ trên máy | **Chọn** |
| B | Máy khách gửi chip lên máy chủ, máy chủ trả đúng một bản | Loại: trái #706 AC1 và AC3 (chip rời máy); máy chủ sẽ biết hoàn cảnh sống của người đọc |
| C | Máy khách tự viết lại chữ từ khuôn | Loại: chữ phải qua cổng chữ đã duyệt (R15, `copy_registry.json`); khuôn tự ghép không qua được cổng |
| D | Đặt lựa chọn vào địa chỉ để mọi màn hình biết | Loại: đưa chip vào URL, lịch sử và nhật ký (AC15 canary cấm) |

Với cách A, câu hỏi thứ hai là các màn hình đọc note biết lựa chọn bằng cách nào. Codex tìm ra ở vòng 1 rằng trang Đọc đầy đủ quay về bản thường vì chỉ Home áp biến thể.

| | Cách | Kết luận |
|---|---|---|
| A1 | Mỗi màn hình đọc note đọc lại lựa chọn từ chỗ lưu chip hiện có trên máy (`situationMemory`) bằng một hook chỉ đọc, theo các tín hiệu xóa giống chip | **Chọn** |
| A2 | Home trao lựa chọn cho trang Note qua bộ nhớ React Query như `dailyAngleHandoff` | Loại: thêm một đường mang giá trị chip vào bộ nhớ đệm truy vấn (AC15 canary cấm chip trong bộ nhớ đệm); và mở thẳng trang Note từ lối khác sẽ mất lựa chọn |
| A3 | Trang Note không áp biến thể, coi là "bản đầy đủ" | Loại: AC18 chỉ miễn bản đã lưu và bản chia sẻ; người chọn hoàn cảnh sẽ thấy tiêu đề, cảnh và việc nhỏ quay lại bản cũ khi bấm Đọc đầy đủ |

## 3. Quyết định

Chọn A và A1.

- Máy chủ: `situation_variants: dict[SituationChoice, SituationVariantProjection] | None`, `exclude_if None`. Chỉ có khi `SITUATION_VARIANTS_SERVED` bật và thẻ có bundle đủ ba dòng đã duyệt; ngược lại khóa vắng, bản trả lời giống từng byte như trước (test so với chuỗi byte của bản trước). Gói là hàm của thẻ, không đọc gì về người đọc.
- Bản chụp note đã lưu không mang gói (`saved/service.py` đặt `None`, `saved/postgres.py` có khóa trong `_NOT_SAVED`).
- Máy khách: `withSituationVariant(reading, situation)` thay tiêu đề, cảnh và việc nhỏ và bỏ việc có thể giữ của thẻ (đã không khớp chữ trên màn hình). Home lấy lựa chọn từ chip; trang Note hôm nay lấy từ `useRememberedSituation()`, chỉ đọc `situationMemory`, không ghi, không gửi, theo `PERSONAL_DATA_CLEARED_EVENT` và sự kiện `storage` như chip.
- Lưu và chia sẻ vẫn dùng note và `revision_id` của máy chủ, không dùng chữ đang hiện: `saveDailyNote(note.id, revision_id)`, `createShareArtifact(note.id, …, revision_id, …)`, và bản lưu trên máy chỉ giữ id và giờ. Có test cho cả ba.
- Trang Note tự đọc lựa chọn nên không thêm đường truyền nào: không URL, không bộ nhớ đệm truy vấn, không yêu cầu.

## 4. Hệ quả

- Hợp đồng: thêm một trường tùy chọn và một schema `SituationVariantProjection` (OpenAPI và `v1.ts` sinh lại). Theo hướng dẫn thêm thành phần của Google, thêm trường tùy chọn là tương thích. Cờ tắt thì không có gì đổi trên dây.
- Dữ liệu: không thu, không lưu, không log thêm gì. Lựa chọn vẫn chỉ ở chỗ lưu chip trên máy, cùng đường xóa. Gói gửi chung nên không lộ gì về người đọc. Kích thước: cờ tắt thêm 0 byte; cờ bật thêm tối đa 372 byte cho thẻ nhiều nhất.
- Nếu trình duyệt từ chối ghi chỗ lưu chip (chế độ riêng tư, chính sách), Home vẫn đổi chữ trong lượt mở đó (lựa chọn nằm trong chip) nhưng trang Đọc đầy đủ hiện bản thường, vì máy không nhớ được lựa chọn. Đây là lệch nhẹ có chủ đích: cách khác là thêm đường truyền (A2), bị loại. Chip cũng không nhớ lựa chọn qua lần mở sau trong trường hợp đó.
- Nếu ghi chỗ lưu chậm hơn lúc người đọc bấm Đọc đầy đủ: ghi dùng khóa Web Locks, thường xong trong vài mili giây sau cú chạm chọn. Chưa đo trên máy thật; ca Playwright trên bản build thật (chọn rồi bấm Đọc đầy đủ) đạt ở 360 và 390 px.
- AC16 (đo người giả) và AC17 (tỷ lệ phủ ≥ 60%) chưa đạt: hiện chỉ 7 trong 15 vấn đề có bundle; thêm bundle là PR chữ riêng (pending, Codex duyệt). Với chữ pending, máy chủ không gửi gói, nên bật cờ cũng chưa có tác dụng.
- Chị duyệt chữ thông báo chip và lệnh bật cờ (R2 loại 3 và 4) trước khi phát hành.

## 5. Cách hoàn tác

- Chưa bật (hôm nay): cờ chip tắt, `SITUATION_VARIANTS_SERVED` tắt, không có gì để hoàn tác.
- Đã bật cần tắt: đặt lại `SITUATION_VARIANTS_SERVED` false và phát hành lại API; khóa biến mất khỏi phản hồi và máy khách hiện bản thường ở mọi màn hình. Tắt `SITUATION_CHIP_ON` để chip và gói bị bỏ qua phía máy. Không có dữ liệu máy chủ để dọn vì không lưu gì; lựa chọn trên máy xóa bằng Bỏ chọn, xóa lịch sử hoặc đăng xuất.
- Lùi bản web: bản web cũ chưa biết trường này; chưa kiểm cách nó đọc trường lạ (xem "chưa có nguồn" trong báo cáo nghiên cứu). Giữ cờ phía máy chủ tắt cho tới khi bản web mới đã phát hành xong.
- Hoàn tác code: revert PR; trường là tùy chọn nên bản cũ vẫn chạy.
