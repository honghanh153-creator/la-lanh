# Cách chấm dòng nơi lưu hồ sơ (#1317), ghi trước khi chấm

Dùng cùng rubric `app-judge-v7-2026-12-15` cho bốn ngày, như mọi lượt Daily. Mỗi người có thêm trường `storage_line`: dòng nơi lưu hồ sơ mà màn Hồ sơ hiện cho người dùng khách. Người đó đã đọc dòng này một lần, sau bốn ngày.

Thêm một câu hỏi, trả trong trường `storage_effect`:

- `answer`: `less_worry` (dòng này làm bạn bớt lo về chuyện thông tin của mình được cất ở đâu), `more_worry` (thêm lo), hoặc `same` (không đổi).
- `quote`: chép nguyên văn một đoạn của `storage_line` làm bạn thấy vậy. Bắt buộc khi `answer` không phải `same`. Trả lời `less_worry` hay `more_worry` mà không chép đúng đoạn trong dòng thì máy tính là `same`.

Ghi nhận khác: câu hỏi này chỉ về dòng nơi lưu, không về nội dung bốn ngày. Cờ "lo riêng tư" vẫn theo rubric v7 và chỉ bật khi có câu chép nguyên văn từ chữ của app (kể cả `storage_line`). Cùng 10 ca cài sẵn như lượt trước; dưới 9/10 bắt được thì lượt không dùng.
