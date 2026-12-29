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
| `web.backpack.item.coursework.light` | Viết một câu hỏi để hỏi nhóm hoặc thầy cô. | Viết ra một chỗ đang bí nhất, chỉ một chỗ. |
| `web.backpack.item.exam.step` | Mở đề cương, gạch ra ba mục mình ít chắc nhất (10 phút). | Mở tài liệu ôn, gạch ra ba chỗ mình ít chắc nhất (10 phút). |
| `web.backpack.item.job_search.step` | Mở CV, sửa đúng một dòng (10 phút). | Mở hồ sơ xin việc, sửa đúng một dòng (10 phút). |
| `web.backpack.item.job_search.light` | Mở CV và chỉ đọc lại dòng đầu. | Mở hồ sơ xin việc, chỉ đọc lại, chưa cần gửi. |
| `web.backpack.item.parents_expect.template` | Con đang áp lực chuyện điểm số. Con vẫn cố, và con muốn kể bố mẹ nghe một chút. | Con đang thấy áp lực. Con vẫn đang cố, và con muốn kể bố mẹ nghe một chút. |

## Câu mới: một câu cho món đang hiện việc nhỏ

| Mã (`web.backpack.item.<món>.ack`) | Câu |
|---|---|
| `coursework` | Bài còn dở thì đang nghỉ cũng khó yên. |
| `exam` | Còn nhiều phần chưa ôn thì nhìn vào đã ngợp. |
| `job_search` | Tìm việc mất công, chờ trả lời lại càng nản. |
| `shift_work` | Giờ giấc xáo trộn thì ăn ngủ khó đều. |
| `boss_pressure` | Bị giục hay giao dồn thì về nhà vẫn căng. |
| `side_job` | Vừa học vừa làm thì giờ cho mình còn rất ít. |
| `tuition` | Khoản có hạn đóng thì làm gì cũng nhớ tới. |
| `month_end` | Tính từng khoản chờ ngày có tiền thì mệt đầu. |
| `family_money` | Còn một khoản chờ thì tiêu gì cũng đắn đo. |
| `parents_expect` | Được mong nhiều thì làm được rồi vẫn thấy chưa đủ. |
| `stay_or_leave` | Bên nào cũng có cái tiếc, chọn không dễ. |
| `tense_home` | Nhà căng thì ở trong nhà cũng khó thả lỏng. |
| `unsaid` | Giữ một chuyện trong lòng lâu cũng tốn sức. |
| `someone` | Nghĩ hoài về một người thì làm gì cũng lơ đãng. |
| `roommates` | Chỗ về để nghỉ mà không thoải mái thì càng mệt. |
| `compare` | Nhìn người ta đi nhanh, mình dễ thấy mình chậm. |
| `tired_body` | Người mỏi thì việc nhỏ cũng thành nặng. |

"Không gọi tên được" giữ câu cũ, không thêm câu.

## Điểm cần người duyệt xem

- Các câu mới nói điều thường gặp ở món đó, không nói nguyên nhân của riêng người đọc. Người duyệt cần xem câu nào còn đoán quá (AC-B10).
- `side_job` nói "vừa học vừa làm" vì tên món là "Việc làm thêm chen giờ học".

## Ví dụ một lời đáp

Chọn đồ án và cuối tháng cạn, mức Nặng, muốn một bước đầu:

- Trước: "Hôm nay bạn đang gánh: đồ án, tiền cuối tháng." / "Nhiều thứ đến cùng một lúc." / "Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu."
- Sau: "Hôm nay bạn đang gánh: đồ án, tiền cuối tháng." / "Bài còn dở thì đang nghỉ cũng khó yên." / "Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu."
