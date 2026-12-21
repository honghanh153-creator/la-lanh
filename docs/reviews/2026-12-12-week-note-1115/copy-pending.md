# #1115 Note Tuần (web): chữ mới đang chờ duyệt (PENDING)

Mọi câu dưới đây là bản nháp, **chưa ai duyệt**. Từ 20.12 mỗi câu đã có trong `copy_registry.json` dưới id `web.week.*` với trạng thái `pending` (nhãn "Quay lại" và "Thử lại" dùng lại câu đã duyệt `web.money.back` và `month.ui.retry`). Nguồn trong code: `apps/web/src/features/week/copy.ts` (đầu file ghi "PENDING copy", kèm bảng id). Test `WeekNotePage.test.tsx` kiểm từng câu có đúng id, đúng chữ, vẫn `pending` trong registry.

Ba câu mức chắc (`web.week.precision.*`) nhắc "giờ sinh" vì AC-W16..18 của US-26 đòi nói rõ bản đọc dựa trên gì; Codex cân nhắc khi duyệt. Các câu nội dung tuần do API trả về (`week.*`, 99 câu) nằm cùng registry, cũng `pending`.

Giới hạn của việc kiểm chữ (ghi thật): test bằng từ khoá và test "câu đầu nói về người đọc" chỉ bắt các cách nói đã gặp ở hai vòng review. Chúng không chứng minh cả bộ 99 câu đạt AC-W22; một câu dự đoán viết theo cách mới vẫn lọt. Vì vậy người duyệt phải đọc từng câu trước khi duyệt, không chỉ dựa vào test.

Plan so sánh các phương án (chỗ để chữ, cách đọc registry, giọng câu): https://github.com/honghanh153-creator/la-lanh/issues/1114#issuecomment-7892603460.

Viết theo R15: đời thường, ngắn, không câu thơ, không giải thích nguyên nhân kỹ thuật. Việc nhập kho registry và duyệt do Codex làm (không thuộc phạm vi #1115).

| Chỗ hiện | Câu |
|---|---|
| Lối vào ở Note hôm nay | Xem cả tuần này |
| Tiêu đề màn | Cả tuần này |
| Nhãn khoảng ngày | Tuần 07/12 – 13/12 (ngày lấy từ máy chủ) |
| Quay lại | Về Note hôm nay / (nhãn nút mũi tên) Quay lại |
| Đang tải | Lá đang mở bản tuần… |
| Chưa đủ dữ kiện | Tuần này chưa đủ để nói. / Lá không nói điều chưa có căn cứ. Note hôm nay vẫn đọc được. |
| Lỗi | Chưa mở được bản tuần. / Note hôm nay vẫn đọc được. |
| Không có mạng, chưa có bản | Chưa có mạng. / Máy này chưa có bản tuần nào để mở. |
| Có mạng lại hỏng, còn bản tuần này | Bản đã mở trước đó trên máy này, chưa cập nhật. |
| Qua tuần khi đang đọc (AC-W07) | Tuần mới đã bắt đầu. Đây vẫn là bản tuần trước. |
| Nút xem bản tuần mới (AC-W07) | Xem tuần mới |
| Mức chắc `exact` | Đọc theo ngày, giờ và nơi sinh của bạn. |
| Mức chắc `approx` | Đọc theo ngày sinh và giờ sinh gần đúng. Phần cần giờ chính xác chưa nói chắc. |
| Mức chắc `date_only` | Đọc theo ngày sinh. Chưa có giờ sinh nên phần cần giờ chưa nói. |

Nội dung bản tuần (tiêu đề, tóm tắt, các câu nhận định) do API trả về (#1114), cũng là pending ở đó; màn web chỉ hiện lại, không tự viết.
