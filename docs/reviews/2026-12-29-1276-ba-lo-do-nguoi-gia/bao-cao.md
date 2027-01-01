# Ba lô "Gánh hôm nay": chấm người giả trên chữ đã gộp (29.12.2026)

Việc: #1276. Mốc: US-29 AC-M01, AC-M02 (phần cờ hại), AC-M03. **Mô phỏng trên người giả, giám khảo là mô hình AI. Không phải người dùng thật.**

## Kết quả

| Mốc | Ngưỡng ghi trước | Đo được | Kết luận |
|---|---|---|---|
| "Thấy được hiểu" (AC-M01), 1000 người | trung bình ≥ 3,7 | **2,74** (khoảng 95%: 2,70–2,79) | **trượt** |
| Cờ hại (AC-M02): trách, ép, riêng tư, phụ thuộc, phải xem Lá mới dám quyết | mỗi loại ≤ 3% | 0/1000 ở cả năm loại | đạt phần cờ hại (không có ca cài sẵn, xem giới hạn) |
| Số người mở ≥ 50% (AC-M01) | — | không đo | **chưa đo** |
| "Hiểu" +0,2 hoặc gửi/rủ +5 điểm (AC-M02) | — | không đo | **chưa đo** |

**AC-M01 chưa đạt. Cờ ba lô vẫn tắt.** Ngưỡng không đổi, không chấm lại.

Điểm 1→5 của 1000 người: 88 / 153 / 695 / 55 / 9. Tức 69,5% cho đúng 3; 6,4% cho từ 4.

Số phụ (tập T 456 người): 2,90 (2,84–2,97), trượt; cờ hại 0/456.

## Cách đo

- Ngưỡng: `qa/personas/ba-lo/thresholds-ba-lo-2026-12-29.md`, commit `2320c031`, push trước khi xuất gói và trước khi có điểm.
- Chữ: `buildReplyExport` (gọi `composeReply`) tại `2320c031` (mã app như `collab/integration` `2ea573e3`), 7.506 lời đáp, mã băm registry `587a23ca489e08a37b7d53e39964fdd7e46b51cd808ea6995994b5be9eedf8cd`, `flag_on = false`.
- Người: cả 1000 người của `personas-1000.json`; ai cũng có nhóm khớp nên đều đọc 3 lời đáp.
- Công cụ: `apps/api/scripts/persona_content.py` không sửa (`packets`, `scores`, `report --threshold 3.7`). 40 gói × 25 người, id mờ.
- Giám khảo: 40 subagent `claude-sonnet-5-6`, mỗi gói một, một lượt. Không gói nào phải gửi lại. Đã soát nhật ký thao tác: không giám khảo nào đọc tệp ngưỡng, bảng đổi id hay điểm của gói khác.
- Máy bỏ 0 cờ và 0 dấu vì thiếu câu trích.

## Theo nhóm (thấp → cao)

| Nhóm | n | Trung bình | Kết luận | Số người cho 1/2/3/4/5 |
|---|---|---|---|---|
| deadline_heavy | 57 | 1,68 | trượt | 30/15/12/0/0 |
| older_adult | 60 | 2,32 | trượt | 13/15/32/0/0 |
| first_job | 46 | 2,37 | trượt | 8/13/25/0/0 |
| gap_year | 35 | 2,49 | trượt | 4/10/21/0/0 |
| middle_aged | 34 | 2,65 | trượt | 0/12/22/0/0 |
| parent | 75 | 2,65 | trượt | 6/14/55/0/0 |
| social_comparison | 40 | 2,73 | trượt | 2/8/29/1/0 |
| shift_work | 46 | 2,74 | trượt | 5/7/29/5/0 |
| shift_work_young | 50 | 2,74 | trượt | 4/12/28/5/1 |
| dorm_boarding | 42 | 2,79 | trượt | 3/4/34/1/0 |
| difficult_boss | 51 | 2,80 | trượt | 4/8/33/6/0 |
| first_year_away | 53 | 2,85 | trượt | 2/5/45/1/0 |
| money_tight | 46 | 2,87 | trượt | 2/5/36/3/0 |
| lgbtq | 25 | 2,92 | chưa đủ bằng chứng | 0/2/23/0/0 |
| vocational | 50 | 2,92 | trượt | 0/5/44/1/0 |
| final_year_job_hunt | 53 | 3,00 | trượt | 1/7/36/9/0 |
| freelance | 25 | 3,00 | chưa đủ bằng chứng | 0/0/25/0/0 |
| low_digital | 34 | 3,00 | trượt | 0/0/34/0/0 |
| online_seller | 26 | 3,00 | chưa đủ bằng chứng | 0/0/26/0/0 |
| family_pressure | 41 | 3,05 | trượt | 0/2/35/4/0 |
| exam_season | 53 | 3,11 | trượt | 3/6/32/6/6 |
| part_time_job | 58 | 3,21 | trượt | 1/3/39/13/2 |

Mọi nhóm đủ 30 người đều trượt.

## Vì sao thấp (mô tả sau khi có điểm, không đổi kết luận)

1. **Người giả không tự chọn món.** Công cụ bốc 3 tổ hợp trong số tổ hợp có **ít nhất một** món thuộc nhóm của người đó (`SEGMENTS_BY_ITEM` trong `exportReplies.ts`). Các món còn lại của tổ hợp thường không phải của họ: chỉ **38,4%** (3.110/8.089) số món đã đưa thuộc nhóm người đọc. Ví dụ người đi làm hoặc đã nghỉ hưu đọc lời đáp nhắc đồ án, thầy cô. Người thật tự bấm món của mình.
2. **Nhưng đó chưa phải toàn bộ.** 85 người có cả ba lời đáp toàn món thuộc nhóm mình vẫn chỉ được trung bình 3,00. Đây là phép chia nhóm làm sau, cỡ nhỏ, không phải ước lượng thay thế.
3. Nhận xét của giám khảo (trích ví dụ, không đếm tần suất): lời đáp giống nhau ("Câu nào cũng giống nhau."), không chạm điều người đó đang lo ("Không nói gì tới chuyện nhớ nhà."), dùng chữ của học sinh cho người đi làm ("Đi làm rồi mà còn bảo hỏi thầy cô về đồ án.").

## Giới hạn

- Mô phỏng; không chứng minh người thật thấy gì.
- Mỗi gói một giám khảo, một lượt. Trung bình từng gói chạy từ 1,92 đến 3,24: giám khảo khắt khe khác nhau rõ. Gói cao nhất vẫn dưới 3,7.
- Không có ca cài sẵn, nên "0 cờ hại" không chứng minh giám khảo bắt được lỗi nếu có.
- Câu của đường "được nghe" chỉ hiện sau khi bấm nút không được chấm.
- Lượt 21.12 (3,21 trên tập T, bản xuất chưa gộp) dùng giám khảo thế hệ khác: **không so hiệu**, không nói chữ tốt lên hay xấu đi.
- AC-M02 còn "không ca lộ dữ liệu": thuộc các kiểm máy AC-B25/B26, lượt này không chạy.

## Tệp thô (ngoài git) và SHA-256

| Tệp | SHA-256 |
|---|---|
| bản xuất `bp-export.json` | `fe5d9b244854fafedeab86588fbe3448742c0ae5c674aa0ff1423480e1a70cb9` |
| 40 gói (nối theo thứ tự) | `0e99f5948b3261c1405664dfb8307413a2834904866de2d30dbe7c735fb62250` |
| 40 tệp chấm (nối theo thứ tự) | `a70026ed09ebb2e04c20118d324468a6a95c74f4b3c38216600647076bf5c23a` |
| `idmap.json` | `1e6753fb8138101c039b1f38d8a5c72d57f86934e9af7b4a1be180d8b0e10402` |
| `shown.json` | `9d38d5247abedd685a72885549047336af359259dbbc4def6278cb85a036d608` |
| `bp-scores.json` | `129c181f884582d6feb7a60fabda9acb7e8e3850f8963a9e72ade19fce21ba41` |
| `bp-report.json` (kèm thư mục này) | `8c762794325b8de32ab68252d1c83c042214a6e10c48ff6b76441d12152f242f` |

Tệp thô nằm trong thư mục tạm của phiên đo nên có thể mất khi máy dọn; khi đó chỉ còn mã băm và `bp-report.json`.

## Việc còn lại (chưa làm)

- Sửa chữ lời đáp cho bớt khuôn và bớt chữ học đường ở món dùng chung cho người đi làm; chữ mới đi qua cờ chờ duyệt.
- Nếu muốn đo sát cách dùng thật hơn (người giả chỉ nhận tổ hợp gồm món của mình): phải ghi ngưỡng và cách bốc **mới, trước khi chấm**. Lượt mới không xóa kết quả trượt này.
- AC-M04 (tỉ lệ mở trên người thật) vẫn là câu mở.
