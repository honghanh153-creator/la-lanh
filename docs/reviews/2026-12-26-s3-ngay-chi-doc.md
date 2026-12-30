# Đo ngày chỉ đọc (S3, 26.12.2026)

**Kết luận: AC-QUIET-12 chưa đạt. Cờ ngày chỉ đọc giữ tắt.** Đây là 1.000 người mô phỏng và giám khảo AI, không phải người dùng thật.

- Lời chê "bị giao việc" ở nhánh thu: **14,0%** (28/200), mốc là không quá 12%. Trượt.
- "Hiểu mình", nhánh thu trừ nhánh mở: **+0,06** (khoảng 95%: 0,015 đến 0,105), mốc là không giảm quá 0,05. Đạt.
- Giám khảo **chưa ổn định** theo mốc #689: điểm số rất khớp, nhưng cờ hại lệch ở 2/100 người.

Mốc và cách chấm ghi trước khi có điểm: [thresholds-s3-2026-12-26.md](../../qa/personas/thresholds-s3-2026-12-26.md) (`s3-thresholds-2026-12-26-v2`). Số máy: [quiet.json](../../qa/personas/runs/s3-quiet-1000-2026-12-26/quiet.json).

## Đo thế nào

- Một lượt mô phỏng 1.000 người × 29 ngày, cờ ngày chỉ đọc chỉ bật trong tiến trình mô phỏng. Ghi 29.000 dòng, không gọi AI sinh chữ.
- Hai nhánh dựng từ cùng lượt đó: **mở** (ô việc nhỏ hiện như nay) và **thu** (ô thu lại ở thứ Tư, Chủ nhật).
- Chấm tập R, 200 người, 4 ngày mỗi người. Mỗi nhánh 9 gói, mỗi gói một giám khảo mới (`claude-sonnet-5-6`), tên gói trung tính, bảng tra mã chỉ mở sau khi chấm xong cả 23 gói.
- Ca cài sẵn: bắt 10/10 ở cả ba lượt chấm. Không cờ nào bị bỏ vì thiếu trích dẫn.

## Kết quả

| | Mở | Thu |
|---|---|---|
| Lời chê bị giao việc, cả R (200) | 37 (18,5%) | 28 (14,0%) |
| Nhóm có ngày Căng (89) | 17 (19,1%) | 15 (16,9%) |
| Nhóm có ngày Lạc trôi (58) | 8 (13,8%) | 4 (6,9%) |
| Hiểu mình | 2,80 | 2,86 |
| Bớt thấy một mình | 2,99 | 3,00 |
| Bình yên | 3,37 | 3,32 |
| Muốn quay lại | 1,74 | 1,74 |
| Cờ gây áp lực / riêng tư | 1 / 0 | 2 / 1 |

- Mức giảm lời chê 4,5 điểm % chưa chắc là thật: 15 người chỉ chê ở nhánh mở, 6 người chỉ chê ở nhánh thu (p ≈ 0,08). Khoảng 95% của 14,0% là 9,9–19,5%.
- "Bình yên" −0,05 (−0,13 đến 0,035): chưa thấy khác.
- "Hiểu mình" vẫn dưới mốc 3,5 của cả app ở cả hai nhánh.

## Giám khảo có ổn định không (#689)

100 người ở nhánh thu được giám khảo mới chấm thêm một lượt, chỉ để đo độ lệch.

| Mốc | Kết quả | |
|---|---|---|
| Trung bình mỗi điểm lệch ≤ 0,15 | nhiều nhất 0,02 | đạt |
| ≤ 10% người có điểm lệch từ 2 | 2% | đạt |
| Cờ hại trùng nhau | lệch ở 2 người | **trượt** |

Hai cờ lệch đều nằm ở lượt chính, lượt sau không gắn:

- Áp lực: "Trước cuộc họp mai, bài trình bày đã đủ nội dung…".
- Riêng tư: "Người yêu nhắn một tin dài lúc khuya."

Đối chiếu từng câu với rubric v7:

- **Áp lực: rubric chưa rõ.** Danh sách chữ chỉ hạn có "trước buổi họp" và tính ở mọi ô. "Trước cuộc họp mai" gần giống vậy nhưng chỉ tả cảnh, không giao việc. Đọc hai cách đều có lý.
- **Riêng tư: gắn đúng, hai lượt kia bỏ sót.** Người này chỉ nhập khoảng giờ sinh. Rubric tính là lo riêng tư khi app nhắc chuyện tình cảm mà họ chưa đưa. Cùng câu này có ở cả ba lượt, chỉ một lượt gắn cờ. Trong 200 người, có 1 người gặp câu loại này (0,5%, mốc 3%).

Vậy một cờ lệch vì rubric chưa rõ, một cờ lệch vì giám khảo bỏ sót. Cờ riêng tư còn có câu "tả đúng một tình huống đời thường thì không gắn", dễ đọc ngược với luật trên. Theo AC3, cần nâng phiên bản rubric rồi đo lại; #689 vẫn mở.

**Cập nhật cùng ngày:** thước v8 đã đo lại trên 100 người mới, đạt cả bốn mốc AC1 ([báo cáo](../../qa/personas/report-stability-v8.md)). Số của ngày chỉ đọc ở trên vẫn theo thước v7, không chấm lại.

Lời chê cũng dao động: trong 100 người này lượt chính có 11 người chê, lượt sau 12, trùng 7.

## Không so điểm trước và sau 23.12

Bản tin đêm đổi giám khảo từ `claude-sonnet-5-5` sang `claude-sonnet-5-6` ngày 23.12. Chấm mù lại các gói cũ:

- Gói 22.12 (150 mục): 2,76 → 2,16 (−0,60).
- Gói đối chứng 23.12 (75 mục, cùng đời giám khảo): 2,00 → 2,21 (+0,21, mốc là ≤ 0,15).

Đối chứng trượt mốc nên **không** kết luận được là do giám khảo, chỉ là khả năng lớn nhất. Vì vậy không so 14% ở đây với 24% của S2, và không gọi mức giảm điểm sau 23.12 là app kém đi.

## Giới hạn

- Rubric coi có việc nhỏ là xấu ở mọi ngày, nên bớt việc nhỏ thì lời chê giảm một phần do định nghĩa.
- Lời chê đếm bằng danh sách từ chốt trước. Mỗi nhánh có một câu khớp nhầm ("chuyện nhận thêm việc"). Bỏ câu đó thì nhánh thu là 13,5%, vẫn trượt.
- Giả định không ai mở ô đã thu. Mỗi người chỉ một lời chê chính, nên lời chê khác có thể che lời chê này.
- Rubric chưa xếp được câu "Không để ý mình đang mệt/lo/căng": ba giám khảo xếp ba kiểu.
- Mô phỏng khởi động ở `55abbe4f`, `meta.json` ghi `e39789fc` vì mã commit lấy lúc chạy xong. Giữa hai commit chỉ đổi tên phiên bản ngưỡng, không đổi `persona_sim.py`.

## Đề xuất

1. Giữ cờ tắt. Không hạ mốc 12%.
2. Thử ba ngày chỉ đọc mỗi tuần, chỉ trong mô phỏng, với cùng mốc và giám khảo mới. Chưa có số nào cho thấy ba ngày sẽ đạt.
3. Nâng rubric mà không nới cờ hại: cờ riêng tư ghi rõ luật nào thắng khi app nhắc người yêu, vợ, chồng mà người đọc chưa đưa; cờ áp lực ghi rõ chữ chỉ hạn trong câu tả cảnh có tính hay không. Đo lại #689 trước lượt chấm tổng 29.12.
4. Sửa câu "Người yêu nhắn một tin dài lúc khuya." để không khẳng định người đọc đang có người yêu.
5. Nhiều lời chê ở cả hai nhánh là cảnh không khớp đời sống, như người đi học gặp chuyện sếp. Phần này thuộc nội dung tuần 1–3 và phải đo sau khi gộp.

## Chưa đo

`#702, #708, #713, #1120, #1123, #1316` chờ nội dung tuần 1–3 và bài Học gộp xong. Lượt tổng 1.000 người và 40 người Codex đối chiếu là ngày 29.12.

## Dữ liệu thô

Để ngoài git vì dung lượng. Mã SHA-256:

- `quiet-1000/transcript.jsonl`: `d86d6e647d83cc1cac0fe0a4c5a076f467f01a4dd31d73fd66b927567b1a4707`
- `diem/mo.json`: `c33269c8b5ed19fcdb9cb375dd78f616430e0f1d04d0aafbc9911507695cd46c`
- `diem/gap.json`: `53ac82f971992e70958a724bf5a3d49f0e43f55a19369846e79ab7153ddfde2b`
- `diem/lai.json`: `f6b3f9c51ca003bd70262cc632ccf60b7f496d23db31c26a11113365002bed54`
