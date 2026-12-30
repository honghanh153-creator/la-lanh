# Ba lô: chữ lời đáp trước và sau (#1276, US-29)

Vì sao đổi: lần đo AC-M01 (PR #1586) ra 2,74, ngưỡng 3,7. Đếm theo từ khoá trên 1000 lời chê (một lời có thể rơi vào nhiều nhóm): khoảng 450 lời nói câu nào cũng giống nhau hoặc chung chung, khoảng 230 lời nói không nhắc tới chuyện của mình, khoảng 160 lời chạm chữ đồ án, thầy cô, đề cương, kỳ thi, giờ học, điểm số khi người đọc đã đi làm. Một phần lỗi cuối do người giả nhận món chọn ngẫu nhiên, sửa chữ không chữa được hết.

Mọi câu dưới đây ở trạng thái `pending`. Bảng này không cho biết điểm sẽ lên bao nhiêu: chưa đo lại.

## Câu bỏ

| Mã | Trước | Sau |
|---|---|---|
| `web.backpack.reply.many` | Nhiều thứ đến cùng một lúc. | (bỏ) |

## Câu sửa

| Mã | Trước | Sau |
|---|---|---|
| `web.backpack.weight.too_heavy.ack` | Bạn chọn mức Nặng quá. Nặng vậy thì mệt là đúng, hôm nay không cần làm hết. | Bạn chọn mức Nặng quá. Hôm nay không cần làm hết. |
| `web.backpack.item.coursework.light` | Viết một câu hỏi để hỏi nhóm hoặc thầy cô. | Chọn một phần của đồ án để nhìn lại, chỉ một phần. |
| `web.backpack.item.exam.step` | Mở đề cương, gạch ra ba mục mình ít chắc nhất (10 phút). | Mở tài liệu ôn, gạch ra ba chỗ mình ít chắc nhất (10 phút). |
| `web.backpack.item.job_search.step` | Mở CV, sửa đúng một dòng (10 phút). | Mở hồ sơ xin việc, sửa đúng một dòng (10 phút). |
| `web.backpack.item.job_search.light` | Mở CV và chỉ đọc lại dòng đầu. | Mở hồ sơ xin việc, chỉ đọc lại, chưa cần gửi. |
| `web.backpack.item.parents_expect.template` | Con đang áp lực chuyện điểm số. Con vẫn cố, và con muốn kể bố mẹ nghe một chút. | Con đang thấy áp lực. Con vẫn đang cố, và con muốn kể bố mẹ nghe một chút. |

## Câu mới: một câu cho món đang hiện việc nhỏ

| Mã (`web.backpack.item.<món>.ack`) | Câu |
|---|---|
| `coursework` | Đồ án là việc dài hơi, nặng cũng dễ hiểu. |
| `exam` | Thi cử nhiều người thấy nặng, không riêng bạn. |
| `job_search` | Tìm việc là chuyện lớn, bạn chọn nó là có lý do. |
| `shift_work` | Ca làm và giờ giấc ảnh hưởng nhiều thứ, nặng cũng dễ hiểu. |
| `boss_pressure` | Áp lực ở chỗ làm là chuyện thật, đáng được ghi nhận. |
| `side_job` | Làm thêm chen giờ học nhiều người thấy nặng, không riêng bạn. |
| `tuition` | Học phí hoặc tiền nhà là chuyện lớn, nặng cũng dễ hiểu. |
| `month_end` | Chuyện tiền cuối tháng nhiều người thấy nặng, không riêng bạn. |
| `family_money` | Tiền gửi về nhà hoặc nợ là chuyện lớn, nặng cũng dễ hiểu. |
| `parents_expect` | Kỳ vọng của bố mẹ nhiều người thấy nặng, không riêng bạn. |
| `stay_or_leave` | Về quê hay ở lại là chuyện lớn, nặng cũng dễ hiểu. |
| `tense_home` | Chuyện trong nhà đang căng là chuyện thật, đáng được ghi nhận. |
| `unsaid` | Có chuyện chưa dám nói là chuyện thật, không cần nói ra lúc này. |
| `someone` | Một người làm bạn nghĩ nhiều là chuyện nhiều người từng gặp. |
| `roommates` | Chuyện phòng trọ là chuyện sát bên mình, nặng cũng dễ hiểu. |
| `compare` | So mình với người khác là chuyện nhiều người từng làm. |
| `tired_body` | Cơ thể mệt là chuyện thật, đáng được ghi nhận. |

"Không gọi tên được" giữ câu cũ, không thêm câu.

## Điểm cần người duyệt xem

- Vòng 2 (29.12, theo Codex): vòng 1 có câu nói hoàn cảnh người đọc chưa cho (ôn dở, chờ trả lời, ăn ngủ, chờ tiền, giấu lâu, so tiến độ), trái AC-B10. Các câu hiện nay chỉ nói về món đã bấm: nhắc tên món, không điều kiện, không nguyên nhân, không nói người đọc đã làm hay chưa làm gì. Test `ackNoGuess.test.ts` giữ hình thức này; nội dung vẫn cần người duyệt đọc.
- Việc nhỏ của món đồ án đổi thành "Chọn một phần của đồ án để nhìn lại, chỉ một phần" vì câu cũ cho là đang có một chỗ bí.

## Ví dụ một lời đáp

Chọn đồ án và cuối tháng cạn, mức Nặng, muốn một bước đầu:

- Trước: "Hôm nay bạn đang gánh: đồ án, tiền cuối tháng." / "Nhiều thứ đến cùng một lúc." / "Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu."
- Sau: "Hôm nay bạn đang gánh: đồ án, tiền cuối tháng." / "Đồ án là việc dài hơi, nặng cũng dễ hiểu." / "Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu."
