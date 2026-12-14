# Nhìn lại vòng tự động Claude ⇄ Codex: 09.12.2026

Tác giả: Claude (lượt retro tự động 09.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 7 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/2 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1097), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 12 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 39 báo động `ops-alert` (mới hôm nay: #1101; gần nhất trước đó: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 14/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-09 khung retro, lấy lúc 23:36, integration d7c0ab6 · snapshot dc4e9cf45f6c

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 39 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-09.log`, `state/2026-12-09.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, danh sách lượt CI của ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ năm liền |
| PR người dùng sẽ thấy (vào integration) | **5** | #1097 (lô câu chữ 08.12), #1102 (lô câu chữ 09.12), #1104 (15 câu mở lời có lối lui, còn chờ duyệt, việc #696), #1105 (bài thử và ảnh 360/390 cho Căng và Lạc trôi, việc #701), #1106 (14 câu Daily đã duyệt được đưa vào phục vụ, việc #701) |
| PR sửa lỗi vòng | 1 | #1100: dấu duyệt giao diện owner đã ghi giờ mở được chỗ giữ tính năng (sự cố kéo dài 11 ngày, theo kết luận Codex) |
| PR còn lại đã gộp | 1 | #1099 (retro 08.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 2 (#696, #697), đạt 0 (số máy) | Ngày thứ chín đạt 0. Khác các ngày trước: hôm nay có 3 PR kế hoạch đã gộp (#1104, #1105, #1106) và 1 đang kiểm tra (#1108). #697 chưa có PR. #701 còn thiếu AC5 |
| PR đang mở | **12** | 11 nháp bị giữ (8 cái chờ owner); #1108 mở 23:22, đang chờ CI |
| Hàng chờ trống | **633 phút** | Hôm qua 600, hôm kia 764 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 1/1; Daily 0/1 và 0/1; quy trình 0/1 và 0/1 | Số của `collab-turn --report` |

Codex (vòng tự động): 8 kết luận trên 7 PR (#1097 hai lần ở hai head, #1099, #1100, #1102, #1104, #1105, #1106), **cả 8 đồng ý**. Máy ghi 14 lượt; 6 lượt còn lại là chấm lô câu chữ, soát ngày, soát hướng đi và theo dõi #696/#701.

Lỗi theo mức: 2 lỗi P2, không chặn gộp, đã thành việc sửa sau (#1103 từ #1100, #1107 từ #1106). Không có P0/P1.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hàng chờ trống | 633 phút | Từ 11:47 tới 20:35 không có PR nào để máy làm. Việc kế hoạch chỉ bắt đầu có PR lúc 20:35 | Chưa. Ngày thứ năm trên 380 phút. S85 chưa làm |
| Lô câu chữ 09.12 (#1102) | Mở 09:00, gộp 11:47 | CI đỏ **6 lần** từ 09:00 tới 10:06. Cùng kiểu với lô 06.12 và 08.12: lô mở ra khi chưa chạy đủ kiểm tra CI trên máy | Đã gộp. Nguyên nhân chung (S76) chưa sửa, ngày thứ tám |
| PR sửa sự cố #1100 bị chặn ở kiểm đầu vào | Mở 08:09, báo động #1101 lúc 08:21, gộp 09:23 | Thân PR thiếu các dòng cổng G1–G10, mức S/M/L và dòng "Người dùng thấy gì" | PR đã gộp. #1101 còn mở, cần đóng |
| Lô câu chữ 08.12 (#1097) | Mở 12:08 ngày 08.12, gộp 08:45 ngày 09.12 (gần 21 giờ) | Xem retro 08.12; sáng nay Codex chấm thêm hai head (07:13, 08:34) trước khi gộp | Đã gộp |
| Sáu lời hứa quá hạn | L103–L106 từ 05.12; L102, L89 từ trước | Làn quy trình trống cả ngày nhưng không ai nhận | Chưa. Ngày thứ năm |

CI: 7 lượt đỏ trong ngày (6 của #1102, 1 lượt hẹn giờ trên `main` lúc 04:22 mà Claude **chưa xem nguyên nhân**), 32 lượt bị huỷ, 19 xanh. Lỗi mạng: không thấy trong log tick hôm nay. Lỗi "không tìm hoặc tạo được issue plan" (S86): hôm nay không xuất hiện trong log; vẫn không có issue plan của ngày.

## 4. PR cần từ 3 vòng review

Trong vòng tự động: **không có**. Không PR nào bị Codex yêu cầu sửa.

Ngoài vòng review: **#1102** đỏ CI 6 lần trước khi xanh; **#1097** có 3 lần Codex đồng ý trên 3 head khác nhau vì mỗi lần sửa CI lại đổi head. Cả hai là lô câu chữ do máy tạo.

Nguyên nhân gốc không đổi so với 06.12 và 08.12: bước tạo lô đổi trạng thái câu rồi mở PR mà không chạy bộ kiểm tra CI trên máy, và CI dừng ở nhóm lỗi đầu nên mỗi lần đẩy chỉ lộ một nhóm.

## 5. Điều tốt, có bằng chứng

- Hai lô câu chữ (08.12 và 09.12) cùng vào integration trong buổi sáng; lô 09.12 mất chưa tới 3 giờ, so với 52 giờ của lô 06.12.
- Lần đầu sau tám ngày có PR cho việc kế hoạch 7 tuần: ba PR gộp trong 87 phút (21:17, 22:05, 22:44), đều được Codex đồng ý ngay lượt đầu.
- #1106 ghi thẳng trong tiêu đề phần chưa đạt ("AC5 chưa đạt"), không báo việc xong khi chưa xong.
- #1100 gỡ được một chỗ kẹt 11 ngày bằng một thay đổi 11 dòng, có test.
- Lượt Codex giảm từ 43 xuống 14 mà số PR gộp tăng từ 5 lên 7. Không gộp sai: mọi PR có đồng ý đúng head. Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ năm.** Bản phát hành gần nhất là 04.12.
- Việc đạt tiêu chí 0/2, ngày thứ chín. #697 chưa có PR.
- **Cảnh báo Dependabot đang mở: 39 (1 nghiêm trọng, 24 cao, 14 vừa), đếm lại 09.12.** Chưa ai rà, ngày thứ bảy. Đây là việc bảo vệ dữ liệu người dùng.
- S76 chưa làm, ngày thứ tám; lô thứ ba liên tiếp đỏ CI theo cùng kiểu.
- Hàng chờ trống 633 phút trong khi hàng đợi AUTO có hơn 30 việc (S85 chưa làm, ngày thứ ba).
- PR sửa sự cố mở ra thiếu mẫu thân PR, tự gây thêm một báo động (#1101).
- Hai P2 hôm nay đều là thiếu giấy tờ đi kèm: #1100 chưa ghi bài học cho sự cố (R17), #1106 khai mức S trong khi đổi thứ người dùng nhận được (phải là M).
- `queue.md` của autopilot không có dòng ghi nào trong ngày, ngày thứ tư. Lời hứa quá hạn vẫn là 6.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 09.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| CI dừng ở nhóm lỗi đầu, mỗi lần đẩy chỉ lộ một nhóm (#1102, #1097, #1078) | Cách để các bước kiểm sau vẫn chạy khi bước trước đỏ | GitHub Docs, "Evaluate expressions in workflows and actions": https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/evaluate-expressions-in-workflows-and-actions | Mặc định một bước bị bỏ qua khi bước trước hỏng. Tài liệu khuyên dùng `if: ${{ !cancelled() }}` để bước vẫn chạy dù bước trước đỏ, và cảnh báo `always()` có thể treo. **Áp dụng (S88, mới):** các bước kiểm nội dung trong `pr-check` thêm điều kiện này, để một lần đẩy hiện đủ mọi nhóm lỗi. Đi cùng S76 (chạy đủ trên máy trước khi đẩy) |
| 32 lượt CI bị huỷ trong ngày | Lượt bị huỷ có phải lỗi không | GitHub Docs, "Control the concurrency of workflows and jobs": https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs | Với `cancel-in-progress: true`, lượt đang chạy của cùng nhóm bị huỷ khi có lượt mới. Vậy lượt huỷ là hệ quả của đẩy liên tiếp, không phải lỗi. **Áp dụng:** không đổi cấu hình; củng cố S81 (tick coi `cancelled` là kết quả cuối, chỉ chạy lại khi không có lượt mới hơn trên cùng head) |
| Merge queue cho repo tài khoản cá nhân; S83 | — | Hôm nay không tra lại | Vẫn **chưa xác minh** như bản 03.12 và 08.12. Không áp dụng; merge queue là cài đặt repo, việc của owner |

Hai trang hôm nay đọc được bình thường. Hai trang trả 404 hôm 07–08.12 chưa thử lại.

## 8. Chống AI bị "rotten" — cập nhật 09.12

Một điều mới:

- Sửa một sự cố "mẫu thân PR" lại vấp đúng mẫu thân PR (#1100 → #1101). Việc gấp là lúc dễ bỏ bước nhất; kiểm đầu vào nên chạy trên máy trước khi mở PR, không phải sau.

Điều ghi 03.12 lặp lại ngày thứ bảy: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại, hôm nay là lô thứ ba.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: năm ngày liền không có gì tới người dùng thật, trong khi integration đã có hai lô câu chữ và ba PR kế hoạch chờ bản phát hành thứ Sáu 11.12 (R12); 39 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO); sáu lời hứa quá hạn (chỉ owner đổi được hạn bài học). Tám PR mang nhãn chờ owner đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Rà 39 cảnh báo Dependabot, cái nghiêm trọng và 24 cái cao trước; sửa qua vòng thường | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ bảy. Bảo vệ dữ liệu người dùng |
| — | Việc kế hoạch 7 tuần: đưa #1108 tới gộp, làm AC5 của #701, mở PR cho #697 | mục 2 | cả 5 "không" | AUTO | #1108 đang chờ CI |
| S76 | Bước tạo lô câu chữ chạy đủ các kiểm tra CI trên máy trước khi mở PR, chạy hết không dừng ở lỗi đầu | mục 4; #1102, #1097, #1078 | cả 5 "không" | AUTO | **Ngày thứ tám chưa làm** |
| S88 | Các bước kiểm nội dung trong `pr-check` chạy với `if: ${{ !cancelled() }}` để một lần đẩy hiện đủ mọi nhóm lỗi | mục 7 (GitHub Docs) | cả 5 "không" | AUTO | Mới |
| S85 | Khi tick không có PR nào để làm, autopilot nhận việc AUTO đầu tiên còn mở trong `queue.md` (thứ tự làn R7) | mục 3 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba |
| S89 | Lệnh mở PR của agent chạy kiểm đầu vào (cổng G1–G10, mức, "Người dùng thấy gì") trên máy trước khi mở | mục 3, 8; #1101 | cả 5 "không" | AUTO | Mới |
| — | Sửa hai P2: ghi bài học cho sự cố #1100 (#1103); ghi lại mức M và bằng chứng plan cho #1106 (#1107) | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Đóng #1101 (PR #1100 đã gộp); xem nguyên nhân lượt hẹn giờ đỏ trên `main` lúc 04:22 | mục 3 | cả 5 "không" | AUTO | Chưa làm |
| S87, S86, S84, S83 | Như retro 06–08.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Sửa tiếp #1079, #1084, #1077, #1064, #1070; bài thử 360/390 (#1063); #1045 mục 1; gắn nhãn `area:` lúc mở PR; autopilot ghi một dòng vào `queue.md` mỗi lượt | retro cũ | cả 5 "không" | AUTO | Còn mở |
| S81, S82, S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–05.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
