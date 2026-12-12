# #1115 Note Tuần (web): chữ mới đang chờ duyệt (PENDING)

Mọi câu dưới đây là bản nháp, **chưa ai duyệt**. Không có câu nào trong `copy_registry.json` và không câu nào được đánh dấu đã duyệt. Nguồn trong code: `apps/web/src/features/week/copy.ts` (đầu file ghi "PENDING copy"). Test `WeekNotePage.test.tsx` kiểm các câu này **không** nằm trong registry ở trạng thái đã duyệt (trừ "Thử lại", câu đã duyệt sẵn ở `month.ui.retry`).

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
