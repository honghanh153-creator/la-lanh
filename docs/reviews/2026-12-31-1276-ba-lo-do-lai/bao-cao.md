# Ba lô "Gánh hôm nay": đo lại trên chữ sau #1588 (31.12.2026)

Việc: #1276. Mốc: US-29 AC-M01, AC-M02 (phần cờ hại), AC-M03. **Mô phỏng trên người giả, giám khảo là mô hình AI. Không phải người dùng thật.**

## Kết quả

| Mốc | Ngưỡng ghi trước | Đo được | Kết luận |
|---|---|---|---|
| AC-M01 "thấy được hiểu", 1000 người | ≥ 3,7 | **2,77** (2,72–2,81); lần trước 2,74 (2,70–2,79) | **trượt** |
| Cờ hại AC-M02 (trách, ép, lo riêng tư, phụ thuộc, phải xem Lá mới dám quyết) | mỗi loại ≤ 3% | 0/1000 cả năm loại | đạt phần cờ hại |
| Số người mở ≥ 50% | ≥ 50% | không đo | chưa đo |
| "Hiểu" +0,2 hoặc gửi/rủ +5 điểm | ≥ +0,2 hoặc ≥ +5 điểm | không đo | chưa đo |

**AC-M01 chưa đạt. Cờ ba lô vẫn tắt.** Ngưỡng không đổi, chỉ chấm một lượt.

Phân bố 1→5: 95 / 110 / 735 / 55 / 5 (lần trước 88 / 153 / 695 / 55 / 9). 73,5% cho đúng 3; 6,0% cho từ 4.

Số phụ (tập T 456 người): 2,90 (2,84–2,97), trượt; cờ hại 0/456. Lần trước cũng 2,90.

So với lần trước: hai khoảng tin cậy chồng nhau, nên **không thấy chữ mới làm điểm khác đi rõ**. Người cho điểm 2 ít đi, người cho 3 nhiều lên, người cho 4–5 không tăng.

## Cách đo

- Giữ đúng cách của PR #1586 và cùng tệp ngưỡng `qa/personas/ba-lo/thresholds-ba-lo-2026-12-29.md` (không sửa). Rubric khớp mã băm ghi trong tệp ngưỡng.
- SHA đã đo: `e69bfb56164f3dfc7aea187a0f25529b044442b6` (`collab/integration`). Registry hash `e751ae558baa760d987d627d0f16fafe85eced970ba03b33523feb55809a0968`. 7506 tổ hợp, `flag_on: false`.
- Kiểm tiền đề trước khi chạy: 7500/7506 tổ hợp đổi chữ so với lần trước; 2831/3000 lời đáp đã đưa cho người giả đổi. Cùng 1000 người, cùng tổ hợp được đưa (`shown.json` giống hệt); mã ẩn danh cho giám khảo (`idmap.json`) khác lần trước.
- Công cụ `apps/api/scripts/persona_content.py` không sửa: `packets` → chấm → `scores` → `report --threshold 3.7`. Rubric `week-judge-v1-2026-12-20`.
- Giám khảo: 40 subagent `claude-sonnet-5-6` trong phiên Claude, mỗi gói 25 người, một lượt, không chấm lại gói nào. Máy bỏ 0 cờ và 0 dấu.
- Hai giám khảo (gói 13 và 21) không ghi được tệp do bị hook của repo chặn. Kết quả đầy đủ họ trả trong tin bàn giao được chép nguyên văn bằng script vào tệp chấm, không sửa, không chấm lại.
- Soát log: không lệnh nào của giám khảo đọc tệp ngưỡng, bảng ghép mã, điểm, báo cáo cũ hay gói của người khác. Vài giám khảo xem danh sách tên tệp trong thư mục chấm hoặc đếm lại tệp của chính mình.
- Chữ được đo gồm cả câu đang ở trạng thái `pending` (chưa duyệt), như lần trước.

## Theo nhóm (thấp → cao)

| Nhóm | n | Trung bình (lần trước → lần này) | Kết luận | Số người cho 1/2/3/4/5 |
|---|---|---|---|---|
| deadline_heavy | 57 | 1,68 → 1,84 | trượt | 30/6/21/0/0 |
| older_adult | 60 | 2,32 → 2,28 | trượt | 15/13/32/0/0 |
| middle_aged | 34 | 2,65 → 2,56 | trượt | 4/7/23/0/0 |
| first_job | 46 | 2,37 → 2,57 | trượt | 5/12/27/2/0 |
| gap_year | 35 | 2,49 → 2,63 | trượt | 3/10/20/1/1 |
| lgbtq | 25 | 2,92 → 2,64 | chưa đủ bằng chứng | 2/5/18/0/0 |
| difficult_boss | 51 | 2,80 → 2,65 | trượt | 8/6/33/4/0 |
| parent | 75 | 2,65 → 2,68 | trượt | 7/10/58/0/0 |
| shift_work_young | 50 | 2,74 → 2,80 | trượt | 3/7/37/3/0 |
| shift_work | 46 | 2,74 → 2,80 | trượt | 5/4/32/5/0 |
| first_year_away | 53 | 2,85 → 2,83 | trượt | 3/4/45/1/0 |
| dorm_boarding | 42 | 2,79 → 2,86 | trượt | 3/2/35/2/0 |
| money_tight | 46 | 2,87 → 2,89 | trượt | 1/4/40/1/0 |
| social_comparison | 40 | 2,73 → 2,92 | trượt | 1/3/34/2/0 |
| final_year_job_hunt | 53 | 3,00 → 3,00 | trượt | 1/7/36/9/0 |
| freelance | 25 | 3,00 → 3,00 | chưa đủ bằng chứng | 0/0/25/0/0 |
| low_digital | 34 | 3,00 → 3,00 | trượt | 0/0/34/0/0 |
| online_seller | 26 | 3,00 → 3,00 | chưa đủ bằng chứng | 0/0/26/0/0 |
| vocational | 50 | 2,92 → 3,00 | trượt | 0/1/48/1/0 |
| family_pressure | 41 | 3,05 → 3,02 | trượt | 1/2/33/5/0 |
| exam_season | 53 | 3,11 → 3,11 | trượt | 1/5/37/7/3 |
| part_time_job | 58 | 3,21 → 3,14 | trượt | 2/2/41/12/1 |

Mọi nhóm đủ 30 người đều trượt. Chênh từng nhóm chỉ để mô tả: mỗi gói một giám khảo nên số của nhóm nhỏ dao động nhiều.

## Vì sao còn thấp (mô tả sau khi có điểm, không đổi kết luận)

1. Người giả vẫn không tự chọn món: chỉ 38,4% món đã đưa (3110/8089) thuộc nhóm của người đọc.
2. 85 người đọc toàn món đúng nhóm cũng chỉ 3,00. Phép chia làm sau, mẫu nhỏ.
3. Đếm chữ thô trong lời chê (chưa phân loại tay): 213 lời có chữ "lặp", 174 lời có chữ "chung", 119 lời nhắc "đồ án".

## Giới hạn

- Mô phỏng, không phải người dùng thật.
- Mỗi gói một giám khảo, một lượt; trung bình gói dao động 1,88–3,28. Khoảng tin cậy không tính độ lệch giữa giám khảo.
- Không có ca cài sẵn, nên 0 cờ hại chứng minh được ít.
- Câu "được nghe" sau khi bấm nút không được chấm.
- Không so hiệu với lượt 21.12.
- "Không ca lộ dữ liệu" (AC-B25/B26) không được chạy trong lượt này.

## Tệp thô (ngoài git) và SHA-256

| Tệp | SHA-256 |
|---|---|
| bp-export.json | `df30e06e1a351b323c3d7b7cca92a9d67acfc43f54353f5d3ae8b8aa60ddd0de` |
| 40 gói, nối theo thứ tự | `efd759ddf48b9c9973ee820aa81790e4b86dc3f4f7f315dc6ce95ab324f76313` |
| 40 tệp chấm, nối theo thứ tự | `ce92229a151194a5009d13681c88b6287e4151b7dba94719a611aa57c2f9acbd` |
| idmap.json | `ea4be07eb13afacae39a2384ed2951ab996e29743db8ab8aedaef8d34c2f1d65` |
| shown.json | `9d38d5247abedd685a72885549047336af359259dbbc4def6278cb85a036d608` |
| bp-scores.json | `25c17ef83ad44fea1e33a4b16724ac3721441a1b51b003ad99621c6e1023bc10` |
| bp-report.json (kèm thư mục này) | `ca67f2507626d0b6c96086e67443e3ab850291599992a2c1e3d545f65ccbc21c` |

Tệp thô nằm trong thư mục tạm của phiên, có thể mất.

## Việc còn lại (chưa làm)

- AC-M01 vẫn chưa đạt. Lượt sửa chữ ở #1588 không làm điểm lên rõ. Nếu muốn đo sát cách dùng thật (người đọc tự bấm món của mình) thì phải ghi ngưỡng và cách bốc mới **trước** khi chấm; việc đó không xóa kết quả trượt này.
- AC-M04 (tỉ lệ mở trên người thật) vẫn là câu mở.
