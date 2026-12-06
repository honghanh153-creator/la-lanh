# Nhìn lại vòng tự động Claude ⇄ Codex: 06.12.2026

Tác giả: Claude (lượt retro tự động 06.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 7 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1073, #1076), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 13 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 38 báo động `ops-alert` (không có cái mới còn mở hôm nay; gần nhất: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 27/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-06 khung retro, lấy lúc 23:36, integration c6a7e35 · snapshot a31d059ad8fd

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-06.log`, `state/2026-12-06.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới trong ngày. Hôm qua cũng 0 |
| PR tính năng (vào integration) | **2**, thuộc 1 việc | Việc "chip Mình đang…" (#706): #1080 (chọn chuyện gần hoàn cảnh ngay trên máy, **để tắt sẵn**) và #1085 (bài thử trình duyệt 360/390 và ảnh 390). Vì để tắt sẵn nên người dùng chưa thấy gì |
| PR an toàn | 1 | #1071: tài liệu quyết định ghi đúng số câu của bộ test khủng hoảng (#950) |
| PR còn lại đã gộp | 4 | #1073 (máy gọi Codex điều phối theo lượt ngắn), #1075 (hàng sửa chia theo agent làm thật), #1083 (sửa lỗi của #1073, không tính là việc), #1076 (retro 05.12) |
| Câu chữ mới | **0** | Lô 06.12 (#1078) đỏ CI từ 08:31, chưa sửa xong |
| Việc kế hoạch 7 tuần | chọn 3, đạt 0 (số máy) | Ngày thứ sáu đạt 0 |
| PR đang mở | **13** | Hôm qua 14. 11 nháp bị giữ (8 cái chờ owner), #1078 cần sửa, #1087 đang kiểm tra |
| Hàng chờ trống | **482 phút** | Hôm qua 385 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình 1/1 và 1/1 | Số của `collab-turn --report` |

Codex: 11 kết luận đếm được trên 7 PR gộp trong ngày: 7 đồng ý, **4 yêu cầu sửa** (cả bốn ở #1073). Máy ghi 27 lượt; phần chênh là lượt chấm plan, soát ngày, lô câu chữ, điều phối và các lượt Claude chưa đối chiếu từng lượt.

Lỗi theo mức: Claude **chưa đọc** mức (P0–P2) của các lỗi chặn ở #1073 trong lượt này; máy ghi 3 lỗi chặn ở mỗi lượt 1–3. Góp ý không chặn chuyển thành việc sửa tiếp: #1077 (1 P2, về bản retro 05.12), #1079 (5 P2, từ #1075), #1084 (2 P2, từ #1080; #1085 làm phần bài thử trình duyệt, issue còn mở), #1081 (1 P2, từ #1073; đã đóng bằng #1083).

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| #1073 bị yêu cầu sửa bốn lần | 07:20 → gộp lúc 14:00 | Lượt 2 (08:34) và lượt 3 (10:18) chấm lại khi nhánh **chỉ gộp integration, chưa có bản sửa nào**: Codex ghi rõ "phần thay đổi cần chấm lại là rỗng", ba lỗi cũ còn nguyên. Lượt 4 (11:37): ba lỗi cũ đã sửa, lộ một lỗi mới ở đường xử lý khi có lỗi hoặc câu trả lời sai dạng | Chưa. Xem S83 |
| Lô câu chữ 06.12 (#1078) đỏ CI | Từ 08:31 tới hết ngày | `pnpm check` dừng ở `audit_daily_why_today` (20 dòng bị cổng từ chối). Autopilot đã tìm ra nguyên nhân lúc 08:58 (câu việc làm dùng động từ mà cổng nghĩa chưa nhận) nhưng chưa sửa, chưa push | Chưa. S76 chưa làm, ngày thứ năm |
| Hàng chờ trống | 482 phút | Từ khoảng 18:05 tới 23:28 tick không có PR nào để làm; #1087 chỉ mở lúc 23:28 | Tăng so với hôm qua (385) |
| Hai báo động "PR chưa có nhãn area" | #1082, #1086 | PR mở ra thiếu nhãn; đã đóng trong ngày | Tự hết; chưa có kiểm tra chặn lúc mở PR |
| Sáu lời hứa quá hạn | L103–L106 quá hạn từ 05.12; L102, L89 từ trước | Bốn bài mới (trần Codex trong khóa máy, một người ghi file trạng thái, không chuyển việc khi chưa chắc người giữ đã dừng, lệnh làm đêm) chưa có bản chạy thật | Chưa. Làn quy trình đầy cả ngày |

Lỗi mạng: 2 lần (1 lần không nối được `api.github.com`, 1 lần 504); lượt sau tự qua.

## 4. PR cần từ 3 vòng review

**#1073** (máy gọi Codex điều phối theo lượt ngắn): 4 lần yêu cầu sửa rồi mới đồng ý.

Nguyên nhân gốc, có hai phần:

1. Hai trong bốn lượt là chấm lại một nhánh chưa được sửa. Tick thấy head đổi (do gộp integration) nên gọi Codex lại, dù kết luận gần nhất là "yêu cầu sửa" và chưa có bản sửa nào. Tốn 2 lượt Codex và khoảng 3 giờ mà không thêm thông tin.
2. PR lớn so với một lượt chấm (9 file, hôm qua vượt trần 458/400 dòng): test của người viết chỉ phủ đường thành công, không phủ đường lỗi (mất dữ kiện chưa trả lời, tràn câu trả lời, lô bị chặn sau lỗi). Sau khi gộp vẫn cần #1083 sửa tiếp.

## 5. Điều tốt, có bằng chứng

- Việc #706 (chip "Mình đang…") đi trọn trong một ngày: tính năng (#1080) và bài thử trình duyệt có ảnh (#1085) đều gộp, mỗi cái một lượt chấm.
- #1071 gộp: việc kế hoạch 7 tuần #950 có PR đã vào (máy chưa tính là "đạt").
- Lỗi của #1073 được sửa tiếp trong chưa đầy 2 giờ (#1081 → #1083).
- Không gộp sai: mọi PR máy gộp có đồng ý đúng head. Lượt soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.
- Không có báo động mới còn mở cuối ngày; không lượt hẹn giờ nào bị lỡ.

## 6. Điều chưa tốt

- S76 vẫn chưa làm (ngày thứ năm). Hôm nay **không câu chữ mới nào** vào được.
- Việc đạt tiêu chí 0/3; việc kế hoạch 7 tuần đạt 0, ngày thứ sáu.
- Không có bản phát hành, ngày thứ hai. Tính năng duy nhất của hôm nay lại để tắt sẵn, nên người dùng thật chưa thấy gì.
- Lời hứa quá hạn tăng từ 2 lên 6.
- Hàng chờ trống tăng lên 482 phút, trong khi #1078 và các việc sửa tiếp (#1079, #1084, #1077) nằm chờ.
- Hàng đợi autopilot (`queue.md`) không có dòng ghi nào trong ngày 06.12; việc autopilot làm hôm nay chỉ thấy qua ghi chú trên PR.
- 14 cảnh báo Dependabot ghi từ 03.12 chưa được rà (ngày thứ tư).
- Không có issue plan riêng cho ngày; máy tự chọn việc.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra một câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 06.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Chấm lại nhánh chưa sửa (#1073) | Trên GitHub, "Request changes" có tự mất khi có commit mới (ví dụ gộp nhánh gốc) không; cần gì để xoá | [GitHub Docs — About pull request reviews](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews) | Trang này **không nói rõ**. Chỉ định nghĩa "Request changes" là góp ý người viết phải xử lý trước khi gộp. Chưa đọc trang về nhánh được bảo vệ. Vì vậy S83 dựa trên bằng chứng của chính mình (#1073), không dựa trên trang này |
| Lô câu chữ đỏ CI | — | Không tra nguồn ngoài; ghi chú trên #1078, #1059, #1040 đã đủ | S76 |
| Merge queue cho repo tài khoản cá nhân | — | Không mở lại; vẫn **chưa xác minh** như bản 03.12 | Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 06.12

Một điều mới:

- Head đổi không có nghĩa là đã sửa. Máy gọi người chấm lại chỉ vì nhánh gộp integration thì người chấm trả đúng câu cũ, tốn lượt và tạo cảm giác "đang chạy". Trước khi chấm lại một PR đang bị yêu cầu sửa, phải có ít nhất một commit của người viết sau kết luận đó.

Điều ghi 03.12 lặp lại ngày thứ tư: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại hôm sau.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: sáu lời hứa quá hạn (L89, L102, L103, L104, L105, L106; chỉ owner đổi được hạn bài học). Tám PR mang nhãn chờ owner đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình đầy (đang làm 1/1, chờ review 1/1) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S76 | Bước tạo lô câu chữ chạy đúng các kiểm tra CI chạy (thêm `audit_daily_why_today`, cùng `audit_content_matrix`, `review_content_release`, pytest nội dung) trước khi mở PR; duyệt theo nhóm; không duyệt lại câu đã trả về khi chữ chưa đổi | mục 3, 6; #1078, #1059, #1040 | cả 5 "không" | AUTO | **Ưu tiên 1, ngày thứ năm chưa làm.** Là việc người dùng thấy (câu mới) |
| — | Sửa #1078 để lô 06.12 gộp được (trả các mục đỏ về chờ, không đổi chữ) | mục 3 | cả 5 "không" | AUTO | Nguyên nhân đã có trên PR; chưa sửa |
| S83 | Tick không gọi Codex chấm lại một PR đang bị yêu cầu sửa khi từ kết luận đó chỉ có commit gộp integration; chờ commit của người viết | mục 4, 8; #1073 | cả 5 "không" | AUTO | Mới |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Rà 14 cảnh báo Dependabot (4 cao, 10 vừa), sửa qua vòng thường | ghi chú push 03.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ tư. Bảo vệ dữ liệu người dùng |
| — | Sửa tiếp #1079 (5 P2), #1084, #1077, #1064, #1070; bài thử 360/390 cho bước tải lại trang (#1063); #1045 mục 1 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| S81, S82 | Như retro 05.12 (CI bị huỷ là kết quả cuối; kiểm kiểu web bằng đúng lệnh CI) | retro 05.12 | cả 5 "không" | AUTO | Chưa làm |
| S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–04.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Autopilot ghi một dòng vào `queue.md` mỗi lượt có làm việc (hôm nay không có dòng nào) | mục 6 | cả 5 "không" | AUTO | Mới; cần xem autopilot hôm nay ghi ở đâu trước khi sửa |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có tới lúc viết file này.
