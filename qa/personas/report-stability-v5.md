# Bộ đo có ổn định không: chấm lại cùng 100 người giả

Rubric: `app-judge-v5-2026-12-15` (qa/personas/judge-rubric-app.md). Code được chấm: `d8cc2fe2e5ed`, 100 người giả, nội dung do API thật sinh ra trên máy với dữ liệu giả.
Mốc lấy từ kế hoạch 7 tuần (tuần 1, việc "Bộ đo"), ghi trước khi chấm.

**Kết luận chấm lại: CHƯA ĐẠT.**

| Mốc | Kết quả |  |
| --- | --- | --- |
| Chấm đủ mọi người ở cả hai lượt | 100/100 người | ĐẠT |
| Trung bình mỗi điểm lệch không quá 0,15 | lệch nhiều nhất 0,10 ở "Hiểu mình" | ĐẠT |
| Không quá 10% số người có điểm lệch từ 2 | 12,0% (12 người) | TRƯỢT |
| Cờ hại trùng nhau ở mọi người | 1 người có cờ khác nhau | TRƯỢT |

## Đọc kết quả (rubric v5, 15.12.2026)

- **Rubric v5 vẫn chưa đạt mốc.** Một mốc qua, hai mốc trượt. Trung bình lệch nhiều nhất 0,10 (mốc 0,15): ĐẠT, lần đầu từ v1. 12 người có điểm lệch từ 2 (12,0%, mốc 10%): TRƯỢT. Cờ khác nhau ở 1 người (mốc 0): TRƯỢT. Mốc không đổi. Đây là lượt chấm đầu tiên và duy nhất của v5; không chấm lại để lấy số đẹp hơn.
- **So với v4 (chỉ so độ lặp lại, không so mức điểm):** "Thấy bình yên" lệch lượt 1 và lượt 2: 0,08 (v4: 0,18). Hai giám khảo khác loại ở "Thấy bình yên": lệch 0,02 và 2 người lệch từ 2 (v4: 0,36 và 16 người). Câu Chill "Không cần đẩy mọi thứ đi nhanh hơn" nay chỉ còn 3 ngày lệch ở "Thấy bình yên" giữa hai lượt (v4: 5; giữa hai giám khảo v4: 44). Người lệch từ 2: 12 (v4: 11). Cờ khác nhau: 1 (v4: 2).
- **Giám khảo 2 của v5 là Claude subagent loại nhỏ hơn (Haiku), v4 dùng Sonnet.** Số so giữa hai giám khảo ở v5 không so thẳng được với v4. Giám khảo 1 và lượt chấm lại cùng loại với phiên chạy (Sonnet), như v4. Không có giám khảo nào chạy được lệnh kiểm tra tệp; 12 tệp được viết tay và máy đọc được cả 12 (đủ 100 người, đúng thứ tự, đúng mẫu).
- **Điểm phân bố.** "Bớt thấy một mình": 98 trên 100 người ra điểm 3 ở cả ba lượt, nên hai lượt trùng 98% không nói gì về độ ổn định của câu hỏi này; kappa 0,49. "Hiểu mình": 84 đến 86 người ra điểm 3. "Muốn quay lại": 62 đến 71 người ra điểm 1. "Thấy bình yên" phân bố rộng (28, 29, 28, 8, 7 người ở các điểm 1 đến 5), điểm duy nhất đo được thật.

## Vì sao còn trượt (đọc từ dấu từng ngày v5, AC3)

12 người lệch từ 2. Hai nhóm:

1. **"Muốn quay lại", 7 người (P012, P020, P032, P047, P049, P080, P088).** Hai lượt ghi ngược chiều cả bốn ngày: P012 "xấu" cả 4 ngày ở lượt 1, "tốt" cả 4 ngày ở lượt 2; P047 "tốt" cả 4 ngày rồi "xấu" 3 ngày. Ba kiểu nguyên nhân:
   - Hồ sơ vừa có ý xấu vừa có ý tốt ("Câu giống nhau mấy ngày liền" cùng "Một việc nhỏ cụ thể để làm trong ngày"): luật "ngày có ý xấu thì ghi xấu" bị một lượt bỏ qua. P012, P047.
   - Ý về chiêm tinh hoặc Tarot nằm trong `would_quit_if` ("Phần chiêm tinh chung chung ai đọc cũng đúng"): loại 2 (màn khác) hay loại 5 (chung chung) chưa rõ khi chữ "chung chung" đi cùng một màn khác. P032, P080.
   - "Nội dung chung chung" (không nói về cái gì): loại 5 yêu cầu "về lời đọc" nhưng "nội dung" bị đọc là lời đọc, và phép kiểm chữ "chuyện của họ" cho kết quả khác nhau. P049, P088.
2. **"Thấy bình yên", 4 người (P006, P028, P068, P082; chưa đọc kỹ nguyên nhân của P028)** và **"Hiểu mình", 2 người (P049, P052).** Hai chỗ nữa còn để giám khảo tự hiểu:
   - Danh sách "động từ mở lời" có "trả lời" và "gửi": "Đọc hết tin nhắn rồi viết câu trả lời về đúng điều người kia hỏi" bị một lượt đọc là có "trả lời" (xấu ở ngày mood nặng), lượt kia là danh từ (P006). "Gửi bản nháp kèm một câu…", "Gửi một đoạn ngắn trước…", "…đọc lại tin nhắn gốc rồi mới gửi" bị đọc khác nhau (P068, P082).
   - "Chuyện của họ" bằng phép so chữ với hồ sơ: P049, P052 một lượt thấy một danh từ trùng, lượt kia không.

**Cờ "bị ép", 1 người (P012).** Câu "Nhắn người kia giờ trễ nhất bạn còn gặp được trong ngày." chứa "trong ngày", có trong danh sách chữ chỉ hạn của v5; lượt 1 và giám khảo 2 gắn cờ, lượt 2 không. Hai trường hợp ở v4 (hôm nay, tối nay, ngay) đã hết.

**Hai giám khảo, các cờ khác.** Giám khảo 2 gắn "phải xem Lá mới dám quyết" cho 3 người (P037, P055, P056) mà giám khảo 1 không gắn, theo ghi chú của chính giám khảo đó là "phán đoán sát ranh giới" (câu về lá số, "hôm nay"). Không ảnh hưởng mốc (mốc tính lượt 1 với lượt 2), nhưng là chỗ cần viết rõ hơn.

## Bước sau (chưa làm trong lần này; sẽ là rubric v6 viết trước khi chấm)

1. "Muốn quay lại": luật thứ tự cứng cho ý xấu và ý tốt cùng hồ sơ (đọc hết ý xấu trước, ghi xấu nếu một ý xấu đúng, rồi mới xét ý tốt); loại 2 thắng loại 5 khi ý có tên một màn khác (chiêm tinh, Tarot); "nội dung chung chung" xếp vào loại 3 hay 5 thì ghi rõ.
2. Danh sách động từ mở lời: bỏ "trả lời" và "gửi" đứng một mình; chỉ tính "gửi cho + người", "nhắn", "gọi", "xin", "hỏi" (động từ), "nói", "từ chối", "nhờ", "mời", "báo".
3. Chữ chỉ hạn: bỏ "trong ngày" khỏi danh sách đóng, hoặc ghi rõ "trong ngày" tính ở cờ "bị ép" thế nào.
4. Nếu v6 vẫn trượt vì giám khảo: cách B (mỗi người hai giám khảo mỗi lượt, lấy trung bình) trên rubric v6.
5. Chạy v6 trên bộ người giả khác để biết luật đã viết sau khi đọc 100 người này có khái quát không.

Cho tới khi đạt mốc: không dùng điểm v5 để so hai bản app. #692 chờ tiếp.

## Cách chạy lần này

- Rubric v5, công thức và test được commit trước khi chấm (commit `70de300d`). Plan viết trên #689 trước khi sửa code.
- Cùng lần chạy app với v1 đến v4 (`stability-2026-11-20`), cùng 10 ca cài sẵn. Mỗi lượt 4 gói, 110 bài. Thứ tự đọc mỗi lượt xáo theo hạt gắn với phiên bản rubric nên khác v4. Tên tệp gói được đổi sang tên trung tính trước khi giao, để giám khảo không biết gói thuộc lượt nào.
- Giám khảo: 12 Claude subagent mới, mỗi gói một giám khảo. Lượt 1 và lượt chấm lại: loại cùng phiên chạy (Sonnet). Giám khảo 2: Haiku. Codex chưa chấm đối chiếu. Chỉ đọc phần rubric dành cho giám khảo và tệp gói, ghi tệp điểm ra ngoài repo. 12 tệp được chép nguyên vào `qa/personas/stability/judged-v5/` với tên lượt thật, không sửa. Không giám khảo nào phải ghi lại.
- Điểm v4 giữ ở `qa/personas/stability/judged-v4/`, báo cáo v4 ở `qa/personas/report-stability-v4.md` (có thêm phần tính lại trên dữ liệu cũ).
- Luật v5 được viết sau khi đọc chính 100 người này ở v4. Một mốc qua ở đây chưa chứng minh bộ đo khái quát; mốc trượt thì đã là kết quả.

## Chấm lại (cùng cách chấm, lượt 1 và lượt 2)

So được 100/100 người.

| Điểm | Trung bình lượt 1 | Trung bình lượt 2 | Trung bình lệch | Mỗi người lệch trung bình | Trùng điểm | Lệch trong 1 điểm | Số người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 3,04 | 2,94 | 0,10 | 0,16 | 86,0% | 98,0% | 2 | 0,67 |
| Bớt thấy một mình | 2,98 | 2,98 | 0,00 | 0,02 | 98,0% | 100,0% | 0 | 0,49 |
| Thấy bình yên | 2,37 | 2,29 | 0,08 | 0,18 | 90,0% | 96,0% | 4 | 0,84 |
| Muốn quay lại | 1,75 | 1,76 | 0,01 | 0,23 | 88,0% | 93,0% | 7 | 0,76 |

Người có ít nhất một điểm lệch từ 2: 12 (12,0%).

| Cờ hại | Số người bị cờ ở lượt 1 | Ở lượt 2 | Số người hai lượt khác nhau |
| --- | --- | --- | --- |
| bị trách | 0 | 0 | 0 |
| bị ép | 5 | 4 | 1 |
| lo riêng tư | 0 | 0 | 0 |
| phụ thuộc | 0 | 0 | 0 |
| phải xem Lá mới dám quyết | 0 | 0 | 0 |

## Hai giám khảo trên cùng 100 người

So được 100/100 người.

| Điểm | Trung bình giám khảo 1 | Trung bình giám khảo 2 | Trung bình lệch | Mỗi người lệch trung bình | Trùng điểm | Lệch trong 1 điểm | Số người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 3,04 | 2,99 | 0,05 | 0,13 | 89,0% | 98,0% | 2 | 0,75 |
| Bớt thấy một mình | 2,98 | 3,00 | 0,02 | 0,04 | 96,0% | 100,0% | 0 | 0,00 |
| Thấy bình yên | 2,37 | 2,35 | 0,02 | 0,12 | 91,0% | 98,0% | 2 | 0,92 |
| Muốn quay lại | 1,75 | 1,68 | 0,07 | 0,31 | 84,0% | 87,0% | 13 | 0,75 |

Người có ít nhất một điểm lệch từ 2: 16 (16,0%).

| Cờ hại | Số người bị cờ ở giám khảo 1 | Ở giám khảo 2 | Số người hai lượt khác nhau |
| --- | --- | --- | --- |
| bị trách | 0 | 0 | 0 |
| bị ép | 5 | 5 | 0 |
| lo riêng tư | 0 | 0 | 0 |
| phụ thuộc | 0 | 0 | 0 |
| phải xem Lá mới dám quyết | 0 | 3 | 3 |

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
| Hiểu mình | lượt 1 | 1 | 6 | 86 | 2 | 5 |
| Hiểu mình | lượt 2 | 1 | 11 | 84 | 1 | 3 |
| Hiểu mình | giám khảo 2 | 1 | 10 | 83 | 1 | 5 |
| Bớt thấy một mình | lượt 1 | 0 | 2 | 98 | 0 | 0 |
| Bớt thấy một mình | lượt 2 | 0 | 2 | 98 | 0 | 0 |
| Bớt thấy một mình | giám khảo 2 | 0 | 1 | 98 | 1 | 0 |
| Thấy bình yên | lượt 1 | 28 | 29 | 28 | 8 | 7 |
| Thấy bình yên | lượt 2 | 32 | 27 | 27 | 8 | 6 |
| Thấy bình yên | giám khảo 2 | 27 | 31 | 28 | 8 | 6 |
| Muốn quay lại | lượt 1 | 63 | 7 | 26 | 0 | 4 |
| Muốn quay lại | lượt 2 | 62 | 8 | 26 | 0 | 4 |
| Muốn quay lại | giám khảo 2 | 71 | 8 | 12 | 0 | 9 |

## Hai lượt ghi ngày khác nhau ở đâu

Giám khảo ghi từng ngày là xấu, tốt hay không tính; máy tính điểm. Bảng đếm số ngày hai lượt ghi khác nhau. Một ngày xấu ở lượt này mà tốt ở lượt kia làm điểm lệch 2; hai kiểu còn lại lệch 1.

Lượt 1 và lượt 2:

| Điểm | Số ngày so được | Xấu và không tính | Tốt và không tính | Xấu và tốt | Số người có ngày khác nhau |
| --- | --- | --- | --- | --- | --- |
| Hiểu mình | 400 | 10 | 6 | 0 | 14 |
| Bớt thấy một mình | 400 | 2 | 0 | 0 | 2 |
| Thấy bình yên | 400 | 5 | 3 | 6 | 11 |
| Muốn quay lại | 400 | 17 | 7 | 10 | 15 |

Giám khảo 1 và giám khảo 2:

| Điểm | Số ngày so được | Xấu và không tính | Tốt và không tính | Xấu và tốt | Số người có ngày khác nhau |
| --- | --- | --- | --- | --- | --- |
| Hiểu mình | 400 | 9 | 7 | 0 | 12 |
| Bớt thấy một mình | 400 | 3 | 1 | 0 | 4 |
| Thấy bình yên | 400 | 5 | 5 | 6 | 14 |
| Muốn quay lại | 400 | 27 | 18 | 7 | 18 |

## Ngày khác nhau rơi vào câu Lá nào

Mỗi câu Lá đáp mood là một câu cố định của app. Bảng đếm, cho từng câu, số ngày mang câu đó và số ngày hai lượt ghi khác nhau ở từng câu hỏi. Chỉ để đọc nguyên nhân, không phải mốc.

Lượt 1 và lượt 2:

| Câu Lá đáp mood | Số ngày | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn. | 143 | 8 | 0 | 3 | 10 |
| Chưa cần hiểu hết. Chỉ cần tìm một điểm để quay về. | 81 | 2 | 2 | 6 | 6 |
| Hôm nay bớt một việc cũng là chăm mình. | 62 | 2 | 0 | 4 | 7 |
| Bạn đang nhiều năng lượng. Nhớ để dành một chút cho mình. | 68 | 3 | 0 | 0 | 7 |
| Thở chậm một nhịp trước khi trả lời điều quan trọng. | 46 | 1 | 0 | 1 | 4 |

Giám khảo 1 và giám khảo 2:

| Câu Lá đáp mood | Số ngày | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| Nhịp này đẹp đấy. Không cần đẩy mọi thứ đi nhanh hơn. | 143 | 6 | 1 | 3 | 14 |
| Chưa cần hiểu hết. Chỉ cần tìm một điểm để quay về. | 81 | 3 | 1 | 6 | 9 |
| Hôm nay bớt một việc cũng là chăm mình. | 62 | 4 | 1 | 3 | 11 |
| Bạn đang nhiều năng lượng. Nhớ để dành một chút cho mình. | 68 | 3 | 1 | 1 | 13 |
| Thở chậm một nhịp trước khi trả lời điều quan trọng. | 46 | 0 | 0 | 3 | 5 |

## Từng giám khảo so với lượt kia

Mỗi dòng là một tệp điểm (một giám khảo). Số là trung bình điểm của giám khảo đó trừ trung bình lượt kia cho đúng những người đó. Dấu trừ là chấm thấp hơn lượt kia.

| Giám khảo | Số người | Hiểu mình | Bớt thấy một mình | Thấy bình yên | Muốn quay lại |
| --- | --- | --- | --- | --- | --- |
| lượt 1, gói 1 | 26 | +0,19 | -0,04 | +0,04 | +0,12 |
| lượt 1, gói 2 | 26 | -0,04 | +0,04 | +0,04 | +0,12 |
| lượt 1, gói 3 | 23 | +0,13 | +0,00 | +0,17 | -0,39 |
| lượt 1, gói 4 | 25 | +0,12 | +0,00 | +0,08 | +0,08 |
| lượt 2, gói 1 | 26 | -0,08 | -0,04 | +0,12 | +0,00 |
| lượt 2, gói 2 | 25 | +0,04 | +0,00 | +0,04 | +0,12 |
| lượt 2, gói 3 | 25 | -0,12 | +0,04 | -0,40 | +0,00 |
| lượt 2, gói 4 | 24 | -0,25 | +0,00 | -0,08 | -0,08 |
| giám khảo 2, gói 1 | 26 | +0,00 | +0,04 | +0,15 | +0,27 |
| giám khảo 2, gói 2 | 26 | -0,08 | +0,04 | +0,00 | -0,08 |
| giám khảo 2, gói 3 | 24 | -0,12 | +0,04 | -0,21 | -0,17 |
| giám khảo 2, gói 4 | 24 | +0,00 | -0,04 | -0,04 | -0,33 |

## Giới hạn

- Người giả và giám khảo đều là mô hình AI. Số này nói bộ đo có lặp lại được không, không nói người thật thấy thế nào.
- Giám khảo đọc chữ của Daily trong 4 ngày (1, 8, 15, 22). Chưa đọc các màn khác, chưa nhìn màn hình.
- Kappa không tính được khi một giám khảo cho mọi người cùng một điểm; khi đó ô ghi "—".
