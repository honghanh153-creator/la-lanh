# #701 AC5, người giờ gần đúng: đo lại sau PR #1108 (18.12.2026)

Việc: #701 (AC5). PR: #1108 (Draft). Mức M. Chỉ dữ liệu người giả; không dữ liệu thật.

## Cách đo (dùng lại công cụ có sẵn, không viết khung mới)

- Công cụ: `apps/api` `python -m scripts.persona_sim` (không sửa), tính cửa sổ như `scripts.persona_metrics.distinct_in_windows` (các khung 14 ngày liên tiếp sau ngày 0; 29 ngày cho 2 khung mỗi người).
- 200 người: 200 trên 1000 theo `pickIds` của `scripts/personas-nightly.mjs` với hạt ngày 2026-12-08. Chọn ngày này vì ra đúng 37 người giờ gần đúng = 74 khung, khớp con số 0/74 của census 09.12.
- Hai công tắc bật chỉ trong tiến trình mô phỏng cục bộ: `PERSONA_SIM_TOPIC_SCHEDULE_FROM` và `PERSONA_SIM_DATE_ONLY_SKY_FROM` = 2026-10-01. Không bật gì ở nơi khác.
- Hai lần chạy cùng cây mã (đã merge `collab/integration` 95fffb9e8d5b): đầu nhánh PR, và "base" = cùng cây nhưng `daily_personalization.py` lấy từ 95fffb9e8d5b (chính là mã trước PR).
- Số liệu: `qa/personas/runs/ac5-701-census-2026-12-18/census.json`.
- Mỗi lần chạy mô phỏng sinh mã khách ngẫu nhiên mới, nên chuỗi từng ngày của nhóm date-only và giờ chính xác khác nhau giữa hai lần chạy (không phải do PR). Số khung của date-only giống hệt; giờ chính xác lệch 1 khung (197 so với 196 trên 224).

## Kết quả: số khung 14 ngày đạt từ 5 chuyện khác nhau

| Nhóm | Người | Khung | Base (trước PR) | Đầu nhánh PR |
|---|---|---|---|---|
| Giờ gần đúng | 37 | 74 | 0 | 64 |
| Chỉ ngày sinh | 51 | 102 | 44 | 44 |
| Giờ chính xác | 112 | 224 | 196 | 197 (trong nhiễu) |
| Tất cả | 200 | 400 | 240 | 305 |

Giờ gần đúng ở đầu nhánh PR: 32/37 người đạt 5 chuyện ở cả 2 khung; 10 khung còn dưới 5 (4 khung có 3 chuyện, 6 khung có 4 chuyện).

## AC5 đã đạt chưa: CHƯA

AC5 là "≥ 5 chuyện khác nhau mỗi 14 ngày không tụt (ngưỡng người giả hiện có)". PR đưa nhóm giờ gần đúng từ 0/74 lên 64/74 khung, nhưng 5 người giờ gần đúng còn dưới 5, và các nhóm ngoài phạm vi PR vẫn có khung dưới 5 (date-only 58 khung dưới 5 trên 102; giờ chính xác 27 khung dưới 5 trên 224). Cũng đang đo với hai công tắc bật cục bộ; ở production chúng vẫn tắt.

## 5 người giờ gần đúng còn dưới 5 và vì sao

Đọc từ kế hoạch thật của từng người (chẩn đoán cục bộ, không đổi code):

| Người giả | Vì sao dưới 5 |
|---|---|
| P089 (Sư Tử) | Sao Mặt Trời không nằm trong 4 yếu tố của plan, nên PR không mở thêm góc nào; còn 4 chuyện (1 chuyện mỗi vị trí). |
| P508, P698 (cạnh ranh giới cung Thiên Bình/Bọ Cạp) | Không có Mặt Trời trong 4 yếu tố; 4 vị trí chỉ cho 3 chuyện khác nhau vì hai vị trí trùng chuyện. |
| P135 (Bạch Dương) | Có Mặt Trời và PR mở thêm góc (6 luật), nhưng các góc cùng trỏ về những chuyện mà 3 vị trí kia đã có nên chỉ còn 4 chuyện khác nhau. |
| P690 (Bọ Cạp) | Có Mặt Trời nhưng Kim, Hỏa, Thủy cũng ở Bọ Cạp nên cùng một chuyện; góc cung trùng thêm; còn 4 chuyện. |

Muốn đủ 5 cho các người này chỉ có các cách mà root đã bác trong bảng Plan của PR: nâng cap 4, bỏ lọc lens, hoặc đổi hợp đồng chọn/ngưỡng. Hoặc thêm câu mới cho cung (ngoài phạm vi PR này, cần duyệt câu). Các cách đó **không** được làm ở đây. AC5 vì thế để chưa đạt, ghi đúng khoảng thiếu như trên.

## Test hành vi thêm (phần "chưa kiểm" của PR)

`apps/api/tests/readings/test_approximate_sun_angles_contracts.py`, mỗi cụm có đối chứng âm (đỏ khi bỏ thay đổi của PR):

- (a) ghi chú đã lưu dưới v6 phát lại đúng bản cũ khi version lên v7 (không đặt lại, không thay nóng); ngày mới mới dùng v7.
- (b) gợi ý hành động ở từng lens: cùng chuyện thì cùng thẻ và cùng hành động như mã trước PR; lens chỉ đổi chuyện nào được chọn trong vùng lens.
- (c) thẻ 90 ngày, ba trục tiêu đề/cảnh/hành động và không lặp 2 ngày liền chạy 100 ngày qua service; giờ chính xác, date-only, giờ gần đúng khi lịch tắt phục vụ y hệt mã trước PR.

Test cũ `test_approximate_sun_angles.py[money]` đỏ sau khi merge integration (lens tiền cần `MoneySituation`, integration từ chối plan thiếu nó). Sửa trong test: loại lens tiền khỏi danh sách lens do người dùng chọn (lens tiền có test riêng).
