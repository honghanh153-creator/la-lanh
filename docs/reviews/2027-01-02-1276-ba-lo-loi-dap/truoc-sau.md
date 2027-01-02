# Ba lô: đổi chữ lời đáp (02.01.2027, #1276, US-29 AC-M01)

## Vì sao đổi

Đếm từ lời chấm của lượt đo 31.12 (1000 người giả, mô phỏng): 75/3000 lượt đọc được ghi "hiểu", 345 lượt ghi "lệch".
342/345 lượt lệch nằm ở lời đáp có ít nhất một món không thuộc nhóm người đọc (món bốc ngẫu nhiên; sửa chữ không chữa được).
Không câu đáp món nào được ghi "hiểu"; lời chê hay gặp là câu giống nhau, chung chung, chỉ nhắc lại nút đã bấm.
Lượt này chỉ sửa phần chữ: mỗi món một câu riêng, bỏ đuôi khuôn, bỏ phần đọc lại nút.

## Trước và sau

Câu mới ở trạng thái `pending` (chưa duyệt). Hai câu `someone.ack` và `compare.ack` trước đó đã được duyệt, nay sửa nên về `pending`.

| Mã | Trước | Sau |
|---|---|---|
| `web.backpack.weight.light.ack` | Bạn chọn mức Nhẹ, vậy mình đi nhẹ thôi. | Nhẹ cũng đáng để ý. Mình đi nhẹ thôi. |
| `web.backpack.weight.heavy.ack` | Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu. | Nặng là có thật. Mệt là đúng, không phải do bạn yếu. |
| `web.backpack.weight.too_heavy.ack` | Bạn chọn mức Nặng quá. Hôm nay không cần làm hết. | Nặng tới mức này là có thật. Hôm nay không cần làm hết. |
| `web.backpack.want.listen.close` | Bạn chỉ cần được nghe. Lá nghe rồi. | Lá nghe rồi. Không cần giải thích thêm. |
| `web.backpack.want.rest.close` | Bạn muốn được nghỉ. Hôm nay bạn được phép nghỉ. | Hôm nay bạn được phép nghỉ. |
| `web.backpack.item.coursework.ack` | Đồ án là việc dài hơi, nặng cũng dễ hiểu. | Đồ án nhiều phần, nhìn cả khối một lúc dễ oải. |
| `web.backpack.item.exam.ack` | Thi cử nhiều người thấy nặng, không riêng bạn. | Thi cử căng thật, học kỹ rồi vẫn có thể run. |
| `web.backpack.item.job_search.ack` | Tìm việc là chuyện lớn, bạn chọn nó là có lý do. | Tìm việc là đem mình ra cho người ta xét, dễ ngại. |
| `web.backpack.item.shift_work.ack` | Ca làm và giờ giấc ảnh hưởng nhiều thứ, nặng cũng dễ hiểu. | Ca làm giữ phần giờ trước, việc riêng xếp vào chỗ trống. |
| `web.backpack.item.boss_pressure.ack` | Áp lực ở chỗ làm là chuyện thật, đáng được ghi nhận. | Áp lực ở chỗ làm khó né, mai tới lại gặp. |
| `web.backpack.item.side_job.ack` | Làm thêm chen giờ học nhiều người thấy nặng, không riêng bạn. | Làm thêm chen giờ học là một người gánh hai lịch. |
| `web.backpack.item.tuition.ack` | Học phí hoặc tiền nhà là chuyện lớn, nặng cũng dễ hiểu. | Học phí hoặc tiền nhà là khoản khó gạt khỏi đầu. |
| `web.backpack.item.month_end.ack` | Chuyện tiền cuối tháng nhiều người thấy nặng, không riêng bạn. | Cuối tháng cạn, món nhỏ cũng thành chuyện tính toán. |
| `web.backpack.item.family_money.ack` | Tiền gửi về nhà hoặc nợ là chuyện lớn, nặng cũng dễ hiểu. | Tiền gửi về nhà hoặc nợ, khoản này khó nói bớt là bớt. |
| `web.backpack.item.parents_expect.ack` | Kỳ vọng của bố mẹ nhiều người thấy nặng, không riêng bạn. | Kỳ vọng của bố mẹ khó gạt, cãi hay làm ngơ đều khó. |
| `web.backpack.item.stay_or_leave.ack` | Về quê hay ở lại là chuyện lớn, nặng cũng dễ hiểu. | Về quê hay ở lại, bên nào cũng có được có mất. |
| `web.backpack.item.tense_home.ack` | Chuyện trong nhà đang căng là chuyện thật, đáng được ghi nhận. | Trong nhà đang căng, không khí đó khó chịu thật. |
| `web.backpack.item.unsaid.ack` | Có chuyện chưa dám nói là chuyện thật, không cần nói ra lúc này. | Có chuyện chưa dám nói cũng được, Lá không hỏi là chuyện gì. |
| `web.backpack.item.someone.ack` | Một người làm bạn nghĩ nhiều là chuyện nhiều người từng gặp. | Nghĩ mãi về một người cũng tốn sức thật. |
| `web.backpack.item.roommates.ack` | Chuyện phòng trọ là chuyện sát bên mình, nặng cũng dễ hiểu. | Chuyện phòng trọ khó né, về phòng là đụng ngay. |
| `web.backpack.item.compare.ack` | So mình với người khác là chuyện nhiều người từng làm. | So mình với người khác dễ thấy phần mình bé lại. |
| `web.backpack.item.tired_body.ack` | Cơ thể mệt là chuyện thật, đáng được ghi nhận. | Cơ thể mệt là mệt thật, không phải làm quá. |

Giữ nguyên: câu mở đầu gọi tên món, câu mời nghe, phần việc nhỏ, câu mẫu, câu riêng tư.
