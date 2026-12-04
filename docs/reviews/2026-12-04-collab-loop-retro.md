# Nhìn lại vòng tự động Claude ⇄ Codex: 04.12.2026

Tác giả: Claude (lượt retro tự động 04.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1038), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 12 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 38 báo động `ops-alert` (mới hôm nay: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 19/3000; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/88 đã chạy thật (đã merge, Codex duyệt), 6 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **2 quá hạn** (L102, L89).

Nguồn: bản chụp 2026-12-04 khung retro, lấy lúc 23:36, integration e287ccc · snapshot 5b68a21f4dba

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-04.log`, `state/2026-12-04.json`, `collab-turn --report` (23:38), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **1** | Bản tuần 04.12: #1048 gộp vào `main` lúc 21:34 (`8d682aab`, lấy integration tới `09ab4ddb`). Biên nhận ở #1049. Hôm qua 0. Các phần Hợp gu trong bản này vẫn tắt sau công tắc |
| PR tính năng và nội dung (vào integration) | **2** | #734 (câu cuối của Lá cho từng chuyện, giữ trên máy), #830 (trang nhận lời mời Hợp gu; khép chuỗi Hợp gu 6/6) |
| PR còn lại đã gộp | 6 | #1046 (quyết định kiến trúc về đồng ý và lưu giữ cặp tuần), #1043 (sửa test hết hạn theo giờ), #1050 (mức 70% trên bảng), #1049 (biên nhận phát hành), #1036 (đóng L05, L18, L20 theo lệnh owner), #1038 (retro 03.12) |
| Việc kế hoạch 7 tuần | chọn 2, đạt 0 (số máy) | Máy chọn #950 và #706; chưa có PR nào của hai việc này gộp |
| PR mới mở trong ngày | 5 (#1040 còn mở; #1043, #1046, #1049, #1050 đã gộp) và #1048 vào `main` | Hôm qua 3 |
| PR đang mở | **12** | Hôm qua 15. 11 nháp bị giữ (8 cái chờ owner), 1 cần sửa (#1040) |
| Hàng chờ trống | **635 phút** | Hôm qua 209. Xem mục 3 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình **3/1** và 0/1 | Số của `collab-turn --report`; làn quy trình đếm cả PR nháp |

Codex: 7 kết luận đếm được trên các PR trong ngày, **cả 7 đồng ý ngay lượt đầu**, không có yêu cầu sửa. Máy ghi 19 lượt; phần chênh gồm lượt chấm plan sáng, lượt soát ngày, lượt chấm hành trình sau phát hành (21:58) và các lượt Claude chưa đối chiếu từng lượt.

Không có lỗi chặn mới (không P0, không P1) trong ngày.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Máy không có PR nào để làm | 635 phút | Sau khi chuỗi Hợp gu gộp xong (13:48), hàng chỉ còn 11 PR nháp bị giữ và #1040. Từ khoảng 12:50 mức dùng tuần của Claude chạm 79%, autopilot chuyển sang "chỉ làm đường găng" nên không mở việc mới | Chưa. Đây là hệ quả của luật 70%, không phải lỗi máy |
| Lô câu chữ 04.12 (#1040) đỏ cả ngày | Mở 08:17, tới 22:45 vẫn đỏ: hơn 14 giờ | Lần đỏ đầu do một test ghi cứng mốc giờ thật (07:35 ngày 04.12), đã sửa ở #1043 (gộp 12:49). Sau khi đồng bộ lại, kiểm tra vẫn đỏ ở head `9f2afba`; **Claude chưa đọc nguyên nhân lần đỏ sau** vì việc này không thuộc đường găng | Chưa. Ngày thứ ba liền lô câu chữ không gộp được câu nào (02.12, 03.12, 04.12) |
| Test hết hạn theo giờ thật | Khoảng 5 giờ (07:35 → 12:49) mọi PR mới đều đỏ ở cùng một test | Test giới hạn lô câu chữ so với đồng hồ thật thay vì giờ giả | Đã sửa (#1043). Chưa có kiểm tra ngăn test kiểu này quay lại, xem S80 |
| Hai lượt hẹn giờ bị lỡ | Autopilot 07:37 (#1041), ops-watch (#1042, báo 10:58) | Lượt hẹn giờ không chạy xong; báo động ghi cần mở Claude chạy bù | Autopilot chạy lại từ khoảng 12:10. Hai báo động còn mở |
| GitHub lỗi 502/504 | 3 lượt 07:37–07:59 và 1 lượt 18:32 | Lỗi phía GitHub khi đọc job CI và đọc issue | Lượt sau tự qua. S63 (thử lại 3 lần) vẫn chưa làm |

## 4. PR cần từ 3 vòng review

Không có. Mọi PR gộp hôm nay được đồng ý ở lượt đầu.

## 5. Điều tốt, có bằng chứng

- Người dùng nhận bản mới: phát hành tuần 04.12 đã lên (`8d682aab`), có biên nhận (#1049) và lượt chấm hành trình sau phát hành.
- Chuỗi Hợp gu khép lại: #830 gộp 13:48, đủ 6/6 PR sau ba bản retro liền đặt làm ưu tiên 1.
- 7/7 kết luận Codex là đồng ý ngay; không vòng sửa nào. #1036 (ưu tiên 3 hôm qua) đã gộp, nên L18, L20 hết quá hạn (4 → 2).
- PR đang mở 15 → 12. Không gộp sai: mọi PR máy gộp có đồng ý đúng head.
- Chạy thử người giả ban đêm và lượt soát ngày đều đã ghi trong trạng thái.

## 6. Điều chưa tốt

- Lô câu chữ: ngày thứ ba không có câu mới nào được gộp. S76 (ưu tiên 1 của retro 03.12) **vẫn chưa làm**.
- Hàng chờ trống 635 phút, gấp ba hôm qua. Mức dùng tuần cao làm máy đứng nửa ngày sau.
- Việc đạt tiêu chí 0/4; việc kế hoạch 7 tuần đạt 0, ngày thứ tư.
- L102 và L89 vẫn quá hạn. #714, #715 vẫn chưa đóng (ngày thứ năm trong hàng đợi). 38 báo động còn mở, thêm 2 cái mới.
- Việc còn dở của #830: ảnh Playwright 360/390 (mục 1 của #1045); một câu privacy mới còn chờ owner duyệt (đã gửi điều phối).
- 14 cảnh báo Dependabot ghi hôm qua chưa được rà.
- Không có issue plan riêng cho ngày; máy chọn theo danh sách buổi sáng.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra một câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 04.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Test ghi cứng giờ thật, tới giờ thì đỏ hàng loạt (#1043) | Bộ chạy test của Node có giả được đồng hồ không | [Node.js Docs — Test runner, MockTimers](https://nodejs.org/api/test.html) | Có: `mock.timers.enable({ apis: ['Date'], now: ... })`, `setTime()`, `tick()`; tự trả về giờ thật sau mỗi test. `enable` nhận kiểu tham số này từ v21.2.0 / v20.11.0. Áp dụng: test của vòng tự động có mốc ngày giờ thì đặt giờ giả, không so với đồng hồ thật (S80) |
| Lô câu chữ đỏ ngày thứ ba | — | Không tra nguồn ngoài; ghi chú trên #1023, #1030, #1040 đã đủ | S76 |
| Merge queue cho repo tài khoản cá nhân | — | Không mở lại; vẫn **chưa xác minh** như bản 03.12 | Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 04.12

Một điều mới:

- Test có mốc ngày giờ thật là lỗi hẹn giờ: xanh lúc gộp, đỏ ở mọi PR khác vài ngày sau, và người sửa PR đó mất công tìm lỗi không phải của mình (#1040, #830 hôm nay). Khi viết test có thời hạn, luôn đặt giờ giả.

Điều ghi 03.12 lặp lại đúng như đã viết: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại ngày kế tiếp.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: L102 và L89 còn quá hạn (chỉ owner đổi được hạn bài học); mức dùng tuần cao làm máy đứng 635 phút hôm nay. Tám PR mang nhãn chờ owner và câu privacy của #830 đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 3/1, lượt retro bắt đầu sau 23:35 (R9), và máy đang ở mức "chỉ làm đường găng". Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S76 | Bước tạo lô câu chữ tự chạy kiểm nội dung trước khi mở PR; mục đỏ để chờ ngay trong lô; lô không còn câu nào thì không mở PR | mục 3, 6; #1023, #1030, #1040 | cả 5 "không" | AUTO | **Ưu tiên 1, ngày thứ ba chưa làm.** Đây là việc người dùng thấy (câu mới), nên tính là đường găng |
| — | #1040: đọc nguyên nhân lần đỏ ở head `9f2afba`, sửa hoặc đóng nếu rỗng | `collab-turn --report` | cả 5 "không" | AUTO | Ưu tiên 2 |
| S80 | Kiểm tra bằng máy: test của vòng tự động không được so mốc ngày giờ ghi cứng với đồng hồ thật; dùng giờ giả của Node | mục 7; #1043 | cả 5 "không" | AUTO | Mới |
| — | #1045 mục 1: ảnh Playwright 360/390 cho trang nhận lời mời | kết luận Codex trên #830 | cả 5 "không" | AUTO | Còn mở |
| — | Rà 14 cảnh báo Dependabot (4 cao, 10 vừa), sửa qua vòng thường | ghi chú push 03.12 | cả 5 "không" | AUTO | Chưa làm. Bảo vệ dữ liệu người dùng |
| S78, S79 | Như retro 03.12 (test sổ xoá cho Hợp gu; kiểm trước review thiếu link kế hoạch hoặc ảnh) | retro 03.12 | cả 5 "không" | AUTO | Chưa làm |
| S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–02.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #714, #715; đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |
| L89, L102 | Làm phần còn thiếu của lời hứa | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

## 11. Bước bị chặn

Không có tới lúc viết file này.
