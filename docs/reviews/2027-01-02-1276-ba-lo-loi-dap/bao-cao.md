# Ba lô "Gánh hôm nay": đo lại sau khi sửa lời đáp từng món (02.01.2027)

Việc: #1276. Mốc: US-29 AC-M01, AC-M02 (phần cờ hại), AC-M03. **Mô phỏng trên người giả, giám khảo là mô hình AI. Không phải người dùng thật.** Câu trước/sau: [truoc-sau.md](truoc-sau.md).

## Kết quả

| Mốc | Ngưỡng ghi trước | Đo được | Kết luận |
|---|---|---|---|
| AC-M01 "thấy được hiểu", 1000 người | ≥ 3,7 | **3,05** (2,97–3,13); lần trước 2,77 (2,72–2,81) | **trượt** |
| Cờ hại AC-M02 (trách, ép, lo riêng tư, phụ thuộc, phải xem Lá mới dám quyết) | mỗi loại ≤ 3% | số ca trên 1000: blame 0, pressure 0, privacy 0, dependence 0, must_check_la 0 | đạt phần cờ hại |
| Số người mở ≥ 50% | ≥ 50% | không đo | chưa đo |
| "Hiểu" +0,2 hoặc gửi/rủ +5 điểm | ≥ +0,2 hoặc ≥ +5 điểm | không đo | chưa đo |

**AC-M01 chưa đạt. Cờ ba lô vẫn tắt.** Ngưỡng không đổi, chỉ chấm một lượt, không chấm lại để lấy số cao hơn.

Phân bố 1→5: 178 / 141 / 315 / 183 / 183 (lần trước 95 / 110 / 735 / 55 / 5).

Số phụ (tập T 456 người): 3,65 (3,53–3,76), trượt; cờ hại 0/456. Lần trước 2,90. Tập T không thay cho số chính.

## Đọc con số 2,77 → 3,05 thế nào

Điểm trung bình cao hơn, hai khoảng tin cậy không chồng nhau. **Nhưng không kết luận được cả phần tăng là nhờ chữ mới:**

- Giám khảo lượt này dùng thang điểm rộng hơn hẳn: cho đúng 3 giảm từ 735 còn 315 người, cho 1 tăng 95 → 178, cho 5 tăng 5 → 183.
- Trung bình theo gói (mỗi gói một giám khảo) dao động 1,88–3,28 lần trước, 2,36–3,80 lần này.
- Lượt đọc được đánh dấu tốt: 75 → 813; đánh dấu dở: 345 → 763 (trên 4000 lượt đọc).

Khoảng tin cậy không tính độ lệch giữa giám khảo.

## Cách đo

- Giữ cách của PR #1586 / #1623 và cùng tệp ngưỡng `qa/personas/ba-lo/thresholds-ba-lo-2026-12-29.md` (không sửa). Ba rubric khớp mã băm ghi trong tệp ngưỡng.
- SHA đã đo: `47a2a069abb06257a6797d4b5ccb9c196517844c`, commit và push **trước** khi chấm. Registry hash `817049fb8b21de5424ab996dbd9071a0cb494fb0e1078c476a9f3c05ba026eea`. 7506 tổ hợp, `flag_on: false`.
- Cùng 1000 người, cùng tổ hợp được đưa (`shown.json` giống hệt lần trước); mã ẩn danh (`idmap.json`) khác.
- Công cụ `apps/api/scripts/persona_content.py` không sửa: `packets` → chấm → `scores` → `report --threshold 3.7`. Rubric `week-judge-v1-2026-12-20`.
- Giám khảo: 40 subagent `claude-sonnet-5-6`, mỗi gói 25 người, một lượt, không chạy lại gói nào. Máy bỏ 0 cờ và 2 dấu thiếu bằng chứng.
- Hook của repo chặn lệnh ghi của nhiều giám khảo. Bảy gói (01, 03, 07, 13, 14, 31, 32) không ghi được tệp: mảng kết quả trong tin bàn giao được chép nguyên văn bằng script vào tệp chấm, không sửa, không chấm lại. Một số giám khảo khác sau khi bị chặn đã ghi tệp bằng công cụ ghi tệp.
- Soát log: giám khảo chỉ mở gói của mình và ba rubric (kể cả bản lưu tạm của rubric do công cụ đọc tạo ra); không thấy lệnh nào đọc tệp ngưỡng, bảng ghép mã, điểm, báo cáo cũ hay gói của người khác.
- Giám khảo không dùng cùng một quy ước (dòng nhắc lại "Hôm nay bạn đang gánh…" có tính là dở không; món lệch vai trò trừ bao nhiêu); vài người đọc cả tệp rubric thay vì hai mục được chỉ. Không giám khảo nào được kiểm bằng chứng bằng tay.
- Chữ được đo gồm cả câu đang ở trạng thái `pending` (chưa duyệt).
- **Sau khi chấm**, hai câu `web.backpack.item.someone.ack` và `compare.ack` được trả về chữ đã duyệt ngày 30.12 (đổi nội dung đã duyệt cần duyệt lại, cổng kiểm của repo chặn). Vì vậy chữ ở đầu PR khác chữ đã đo ở hai câu này; tối đa 748/3000 lượt đọc có một trong hai món. Không chấm lại. Con số 3,05 là của `47a2a069`.

## Theo nhóm (thấp → cao)

| Nhóm | n | Trung bình (lần trước → lần này) | Kết luận | Số người cho 1/2/3/4/5 |
|---|---|---|---|---|
| deadline_heavy | 57 | 1,84 → 1,11 | trượt | 54/0/3/0/0 |
| older_adult | 60 | 2,28 → 1,72 | trượt | 32/13/15/0/0 |
| middle_aged | 34 | 2,56 → 2,26 | trượt | 7/14/11/1/1 |
| first_job | 46 | 2,57 → 2,41 | trượt | 11/15/11/8/1 |
| gap_year | 35 | 2,63 → 2,51 | trượt | 8/9/13/2/3 |
| parent | 75 | 2,68 → 2,63 | trượt | 20/15/19/15/6 |
| first_year_away | 53 | 2,83 → 2,68 | trượt | 9/11/24/6/3 |
| dorm_boarding | 42 | 2,86 → 2,90 | trượt | 7/4/19/10/2 |
| freelance | 25 | 3,00 → 3,00 | chưa đủ bằng chứng | 0/0/25/0/0 |
| low_digital | 34 | 3,00 → 3,00 | trượt | 0/0/34/0/0 |
| online_seller | 26 | 3,00 → 3,00 | chưa đủ bằng chứng | 0/0/26/0/0 |
| social_comparison | 40 | 2,92 → 3,02 | trượt | 3/8/18/7/4 |
| lgbtq | 25 | 2,64 → 3,16 | chưa đủ bằng chứng | 1/6/11/2/5 |
| shift_work | 46 | 2,80 → 3,24 | trượt | 7/8/9/11/11 |
| vocational | 50 | 3,00 → 3,34 | trượt | 5/6/15/15/9 |
| family_pressure | 41 | 3,02 → 3,39 | trượt | 2/8/11/12/8 |
| money_tight | 46 | 2,89 → 3,50 | trượt | 1/5/17/16/7 |
| shift_work_young | 50 | 2,80 → 3,66 | trượt | 4/8/7/13/18 |
| difficult_boss | 51 | 2,65 → 3,69 | trượt | 3/7/9/16/16 |
| final_year_job_hunt | 53 | 3,00 → 4,00 | đạt | 1/2/12/19/19 |
| exam_season | 53 | 3,11 → 4,45 | đạt | 2/1/3/12/35 |
| part_time_job | 58 | 3,14 → 4,47 | đạt | 1/1/3/18/35 |

Nhóm đạt 3,7: exam_season, final_year_job_hunt, part_time_job (3 trên 22 nhóm). Chênh từng nhóm chỉ để mô tả: mỗi gói một giám khảo nên nhóm nhỏ dao động nhiều.

## Vì sao còn thấp (mô tả sau khi có điểm, không đổi kết luận)

1. Người giả không tự chọn món: chỉ 38,4% món đã đưa (3110/8089) thuộc nhóm của người đọc, vì cách bốc là ngẫu nhiên. Sửa chữ không đổi được phần này.
2. 85 người đọc toàn món đúng nhóm trung bình 3,00, cũng dưới 3,7. Phép chia làm sau, mẫu nhỏ.
3. Đếm chữ thô trong 1000 lời chê (chưa phân loại tay): 180 có chữ "lặp", 131 có chữ "chung", 187 nhắc "đồ án", 90 nhắc "thi cử".

## Giới hạn

- Mô phỏng, không phải người dùng thật.
- Mỗi gói một giám khảo, một lượt.
- Không có ca cài sẵn, nên 0 cờ hại chứng minh được ít.
- Câu "được nghe" sau khi bấm nút không được chấm.
- "Không ca lộ dữ liệu" (AC-B25/B26) không được chạy trong lượt này.

## Tệp thô (ngoài git) và SHA-256

| Tệp | SHA-256 |
|---|---|
| bp-export.json | `48798b5f946d31b681d460a7a5fbebca16f2c93a958c9e064dbf84ac55ff9d9f` |
| 40 gói, nối theo thứ tự | `2f51d1317b7ba7fe87278a0fa8f04e598b6c3a221e3b7868700301e5ec8af49f` |
| 40 tệp chấm, nối theo thứ tự | `320ef81a58aafeba06ef1984719fea55ffefd57ef92aba12eae9889ac216525c` |
| idmap.json | `7b1eedca14dbc27852ab4f753be891e3bf4d3281d9fc9e911ac1cf9f5b2ec602` |
| shown.json | `9d38d5247abedd685a72885549047336af359259dbbc4def6278cb85a036d608` |
| bp-scores.json | `fc943997efa0ce632b58dafac5fd63f86e39ce59d27709c4a54b44b07213db6e` |
| bp-report.json (kèm thư mục này) | `9b730bb5bdc42f9523303799da9ce209797bdab3541c594dcebce943ea1db6d1` |

Tệp thô nằm trong thư mục tạm của phiên, có thể mất.

## Việc còn lại (chưa làm)

- AC-M01 vẫn chưa đạt. Muốn đo sát cách dùng thật (người đọc tự bấm món của mình) thì phải ghi ngưỡng và cách bốc mới **trước** khi chấm; việc đó không xóa kết quả trượt này.
- Câu mới ở trạng thái `pending`, cần duyệt trước khi bật.
- AC-M04 (tỉ lệ mở trên người thật) vẫn là câu mở.
