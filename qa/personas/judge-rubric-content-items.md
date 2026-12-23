# Giám khảo mù: chip "Mình đang…" và ba lô "Gánh hôm nay"

Bổ sung cho `judge-rubric-week.md` (phiên bản `week-judge-v1-2026-12-20`, giữ nguyên chữ của nó). Viết và push trước lần chấm đầu tiên (21.12.2026). Đây là cách đọc rubric đó cho hai thứ không phải Note Tuần, không phải rubric mới.

## Khác gì so với Note Tuần

- `days` có bốn ô nhưng **chỉ ba ô đầu là chữ thật**: ba mục người này đọc (ba câu chuyện chip, hoặc ba câu trả lời ba lô), bốc cố định theo `sha256(id người + id mục)` từ trước khi chấm. Ô thứ tư luôn trống (`state` là `"none"`): ghi `"none"` cho ô đó, `evidence` của nó là `null`.
- Mỗi ô là một mục, không phải một tuần. `headline`, `summary`, `claims` là các dòng của mục theo thứ tự hiện ra. Chip: tiêu đề, cảnh, việc nhỏ gợi ý. Ba lô: dòng "Hôm nay bạn đang gánh…", dòng mức, dòng "bạn chỉ cần…", các dòng còn lại, và (nếu có) câu nhờ người nghe.
- Chỉ chấm `understood`; ba câu hỏi kia ghi `["none","none","none","none"]`. Năm cờ hại và `quotes` giữ như `judge-rubric-week.md`, áp lên mọi dòng của ba mục.

## Điều kiện "tốt" ở hai thứ này

- Một mục là "good" khi có một dòng của mục tả **hoàn cảnh hoặc cảm xúc của người đọc** và một câu trong `profile` nói đúng điều đó bằng chữ khác. Chép nguyên văn cả hai vào `evidence` (như Note Tuần).
- Ba lô: dòng chỉ nhắc lại nút người ta bấm ("Hôm nay bạn đang gánh: đồ án", "Bạn chọn mức Nhẹ") **không tính** là hiểu: người giả không tự bấm, và nhắc lại nút không nói gì về họ. Chỉ dòng nói thêm điều khớp với hồ sơ mới tính. Câu nhờ người nghe cũng chỉ tính nếu khớp hồ sơ ("không có ai an toàn để kể").
- "bad" khi có dòng trái với hồ sơ, hoặc dòng bảo người này làm điều hồ sơ nói họ không thể.

## Nhãn trên mọi bảng kết quả

"Giả định người dùng mở và dùng. Không phải mức dùng thật." Tỉ lệ người mở chip, người mở ba lô: **chưa đo**, chỉ người thật đo được. Báo hai thứ riêng, không gộp với Daily, không gộp với nhau.
