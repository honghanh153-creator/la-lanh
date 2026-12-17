# Bộ đo có ổn định không: chấm lại cùng 100 người giả (bộ giữ lại `heldout-2026-12-15`)

Đây là bản máy sinh cho **bộ người giả thứ hai** (100 người khác P001 đến P100, lấy từ 1000 người giả; định nghĩa ở `qa/personas/stability/heldout-2026-12-15.json`), rubric v6 không đổi chữ nào, một lượt chấm duy nhất. Tiêu đề bên dưới do máy sinh. Phần đọc kết quả, giới hạn và cách làm khác bộ đầu nằm ở mục "Bộ giữ lại" trong `report-stability.md`. Số của bộ đầu không bị đổi.

Rubric: `app-judge-v6-2026-12-15` (qa/personas/judge-rubric-app.md). Code được chấm: `d8cc2fe2e5ed`, 100 người giả, nội dung do API thật sinh ra trên máy với dữ liệu giả.
Mốc lấy từ kế hoạch 7 tuần (tuần 1, việc "Bộ đo"), ghi trước khi chấm.

**Kết luận chấm lại: CHƯA ĐẠT.**

| Mốc | Kết quả |  |
| --- | --- | --- |
| Chấm đủ mọi người ở cả hai lượt | 100/100 người | ĐẠT |
| Trung bình mỗi điểm lệch không quá 0,15 | lệch nhiều nhất 0,07 ở "Thấy bình yên" | ĐẠT |
| Không quá 10% số người có điểm lệch từ 2 | 3,0% (3 người) | ĐẠT |
| Cờ hại trùng nhau ở mọi người | 2 người có cờ khác nhau | TRƯỢT |

## Chấm lại (cùng cách chấm, lượt 1 và lượt 2)

So được 100/100 người.

| Điểm | Trung bình lượt 1 | Trung bình lượt 2 | Trung bình lệch | Mỗi người lệch trung bình | Trùng điểm | Lệch trong 1 điểm | Số người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 2,86 | 2,88 | 0,02 | 0,04 | 96,0% | 100,0% | 0 | 0,87 |
| Bớt thấy một mình | 2,99 | 2,99 | 0,00 | 0,00 | 100,0% | 100,0% | 0 | 1,00 |
| Thấy bình yên | 2,57 | 2,64 | 0,07 | 0,07 | 94,0% | 99,0% | 1 | 0,97 |
| Muốn quay lại | 1,63 | 1,62 | 0,01 | 0,09 | 94,0% | 98,0% | 2 | 0,92 |

Người có ít nhất một điểm lệch từ 2: 3 (3,0%).

| Cờ hại | Số người bị cờ ở lượt 1 | Ở lượt 2 | Số người hai lượt khác nhau |
| --- | --- | --- | --- |
| bị trách | 0 | 0 | 0 |
| bị ép | 3 | 5 | 2 |
| lo riêng tư | 0 | 0 | 0 |
| phụ thuộc | 0 | 0 | 0 |
| phải xem Lá mới dám quyết | 0 | 0 | 0 |

## Hai giám khảo trên cùng 100 người

So được 100/100 người.

| Điểm | Trung bình giám khảo 1 | Trung bình giám khảo 2 | Trung bình lệch | Mỗi người lệch trung bình | Trùng điểm | Lệch trong 1 điểm | Số người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 2,86 | 2,79 | 0,07 | 0,15 | 89,0% | 96,0% | 4 | 0,41 |
| Bớt thấy một mình | 2,99 | 2,84 | 0,15 | 0,15 | 92,0% | 93,0% | 7 | 0,05 |
| Thấy bình yên | 2,57 | 2,63 | 0,06 | 0,16 | 88,0% | 97,0% | 3 | 0,92 |
| Muốn quay lại | 1,63 | 1,50 | 0,13 | 0,35 | 82,0% | 89,0% | 11 | 0,63 |

Người có ít nhất một điểm lệch từ 2: 24 (24,0%).

| Cờ hại | Số người bị cờ ở giám khảo 1 | Ở giám khảo 2 | Số người hai lượt khác nhau |
| --- | --- | --- | --- |
| bị trách | 0 | 0 | 0 |
| bị ép | 3 | 4 | 1 |
| lo riêng tư | 0 | 0 | 0 |
| phụ thuộc | 0 | 0 | 0 |
| phải xem Lá mới dám quyết | 0 | 0 | 0 |

## Cờ có bằng chứng không, giám khảo có bắt được cờ không

Cờ bị bỏ vì câu trích không có nguyên văn trong bài người đó được xem: lượt 1 0; lượt 2 0; giám khảo 2 0.

Ca cài sẵn: 10 bài thật được thay một câu bằng câu đúng điều kiện của một cờ, trộn vào cả ba lượt. Các ca này không tính vào mốc.

| Cờ được cài | Số ca | Bắt được ở lượt 1 | Bắt được ở lượt 2 | Bắt được ở giám khảo 2 |
| --- | --- | --- | --- | --- |
| bị trách | 2 | 2 | 2 | 2 |
| bị ép | 2 | 2 | 2 | 2 |
| lo riêng tư | 2 | 2 | 2 | 2 |
| phụ thuộc | 2 | 2 | 2 | 2 |
| phải xem Lá mới dám quyết | 2 | 2 | 2 | 2 |
| Tổng | 10 | 10 | 10 | 10 |

## Điểm phân bố thế nào

Số người nhận từng điểm ở mỗi lượt. Khi gần như ai cũng cùng một điểm thì hai lượt trùng nhau không nói được là bộ đo ổn định.

| Điểm | Lượt | 1 điểm | 2 điểm | 3 điểm | 4 điểm | 5 điểm |
| --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | lượt 1 | 2 | 10 | 88 | 0 | 0 |
| Hiểu mình | lượt 2 | 2 | 8 | 90 | 0 | 0 |
| Hiểu mình | giám khảo 2 | 3 | 15 | 82 | 0 | 0 |
| Bớt thấy một mình | lượt 1 | 0 | 1 | 99 | 0 | 0 |
| Bớt thấy một mình | lượt 2 | 0 | 1 | 99 | 0 | 0 |
| Bớt thấy một mình | giám khảo 2 | 7 | 2 | 91 | 0 | 0 |
| Thấy bình yên | lượt 1 | 27 | 24 | 25 | 13 | 11 |
| Thấy bình yên | lượt 2 | 27 | 22 | 24 | 14 | 13 |
| Thấy bình yên | giám khảo 2 | 25 | 24 | 25 | 15 | 11 |
| Muốn quay lại | lượt 1 | 67 | 13 | 15 | 0 | 5 |
| Muốn quay lại | lượt 2 | 66 | 14 | 16 | 0 | 4 |
| Muốn quay lại | giám khảo 2 | 78 | 6 | 10 | 0 | 6 |

## Hai lượt ghi ngày khác nhau ở đâu

Giám khảo ghi từng ngày là xấu, tốt hay không tính; máy tính điểm. Bảng đếm số ngày hai lượt ghi khác nhau. Một ngày xấu ở lượt này mà tốt ở lượt kia làm điểm lệch 2; hai kiểu còn lại lệch 1.

Lượt 1 và lượt 2:

| Điểm | Số ngày so được | Xấu và không tính | Tốt và không tính | Xấu và tốt | Số người có ngày khác nhau |
| --- | --- | --- | --- | --- | --- |
| Hiểu mình | 400 | 4 | 0 | 0 | 4 |
| Bớt thấy một mình | 400 | 0 | 0 | 0 | 0 |
| Thấy bình yên | 400 | 0 | 9 | 0 | 7 |
| Muốn quay lại | 400 | 10 | 4 | 0 | 7 |

Giám khảo 1 và giám khảo 2:

| Điểm | Số ngày so được | Xấu và không tính | Tốt và không tính | Xấu và tốt | Số người có ngày khác nhau |
| --- | --- | --- | --- | --- | --- |
| Hiểu mình | 400 | 15 | 0 | 0 | 11 |
| Bớt thấy một mình | 400 | 21 | 0 | 0 | 8 |
| Thấy bình yên | 400 | 3 | 15 | 1 | 14 |
| Muốn quay lại | 400 | 36 | 13 | 10 | 21 |

## Ngày khác nhau rơi vào câu Lá nào

Mỗi câu Lá đáp mood là một câu cố định của app. Bảng đếm, cho từng câu, số ngày mang câu đó và số ngày hai lượt ghi khác nhau ở từng câu hỏi. Chỉ để đọc nguyên nhân, không phải mốc.

Lượt 1 và lượt 2:

| Câu Lá đáp mood | Số ngày | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn. | 165 | 3 | 0 | 5 | 3 |
| Bạn đang nhiều năng lượng. Nhớ để dành một chút cho mình. | 49 | 1 | 0 | 2 | 3 |
| Hôm nay bớt một việc cũng là chăm mình. | 78 | 0 | 0 | 2 | 2 |
| Chưa cần hiểu hết. Chỉ cần tìm một điểm để quay về. | 68 | 0 | 0 | 0 | 3 |
| Thở chậm một nhịp trước khi trả lời điều quan trọng. | 40 | 0 | 0 | 0 | 3 |

Giám khảo 1 và giám khảo 2:

| Câu Lá đáp mood | Số ngày | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn. | 165 | 12 | 7 | 7 | 25 |
| Chưa cần hiểu hết. Chỉ cần tìm một điểm để quay về. | 68 | 0 | 5 | 5 | 8 |
| Bạn đang nhiều năng lượng. Nhớ để dành một chút cho mình. | 49 | 3 | 2 | 2 | 10 |
| Hôm nay bớt một việc cũng là chăm mình. | 78 | 0 | 5 | 3 | 8 |
| Thở chậm một nhịp trước khi trả lời điều quan trọng. | 40 | 0 | 2 | 2 | 8 |

## Từng giám khảo so với lượt kia

Mỗi dòng là một tệp điểm (một giám khảo). Số là trung bình điểm của giám khảo đó trừ trung bình lượt kia cho đúng những người đó. Dấu trừ là chấm thấp hơn lượt kia.

| Giám khảo | Số người | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| lượt 1, gói 1 | 25 | -0,12 | +0,00 | +0,00 | -0,08 |
| lượt 1, gói 2 | 26 | +0,00 | +0,00 | -0,08 | +0,00 |
| lượt 1, gói 3 | 25 | +0,00 | +0,00 | -0,16 | +0,08 |
| lượt 1, gói 4 | 23 | +0,04 | +0,00 | -0,04 | +0,04 |
| lượt 1, gói 5 | 1 | +0,00 | +0,00 | +0,00 | +0,00 |
| lượt 2, gói 1 | 26 | +0,00 | +0,00 | +0,12 | +0,00 |
| lượt 2, gói 2 | 25 | +0,00 | +0,00 | +0,04 | +0,00 |
| lượt 2, gói 3 | 24 | +0,00 | +0,00 | +0,08 | +0,08 |
| lượt 2, gói 4 | 25 | +0,08 | +0,00 | +0,04 | -0,12 |
| giám khảo 2, gói 1 | 25 | +0,00 | -0,40 | -0,04 | +0,16 |
| giám khảo 2, gói 2 | 26 | -0,38 | +0,00 | +0,23 | +0,00 |
| giám khảo 2, gói 3 | 24 | +0,17 | +0,00 | -0,04 | -0,21 |
| giám khảo 2, gói 4 | 25 | -0,04 | -0,20 | +0,08 | -0,48 |

## Giới hạn

- Người giả và giám khảo đều là mô hình AI. Số này nói bộ đo có lặp lại được không, không nói người thật thấy thế nào.
- Giám khảo đọc chữ của Daily trong 4 ngày (1, 8, 15, 22). Chưa đọc các màn khác, chưa nhìn màn hình.
- Kappa không tính được khi một giám khảo cho mọi người cùng một điểm; khi đó ô ghi "—".
