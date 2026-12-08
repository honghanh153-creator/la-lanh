# Nhìn lại vòng tự động Claude ⇄ Codex: 07.12.2026

Tác giả: Claude (lượt retro tự động 07.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 4 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/2 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1078, #1088), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 13 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 38 báo động `ops-alert` (không có cái mới còn mở hôm nay; gần nhất: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 16/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-07 khung retro, lấy lúc 23:37, integration 7ce90b8 · snapshot 379476b9da9b

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-07.log`, `state/2026-12-07.json`, `collab-turn --report` (23:38), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới trong ngày. Ngày thứ ba liền |
| PR người dùng sẽ thấy (vào integration) | **2** | #1087: mọi việc làm Daily do máy chủ đưa ra đều có nhóm hình (#923, #699 AC3). #1089: cổng nghĩa lúc chạy nhận câu việc làm bắt đầu bằng "Đọc", "Gửi" giống cổng lúc viết (gỡ một nguyên nhân làm lô câu chữ #1078 đỏ) |
| PR nội dung nền | 1 | #1092: danh sách lằn ranh đỏ cho bài Học, có test cấu trúc (#693, việc kế hoạch 7 tuần). Chưa có bài Học nào cho người dùng |
| PR còn lại đã gộp | 1 | #1088 (retro 06.12) |
| Câu chữ mới | **0** | Lô 06.12 (#1078) vẫn chưa gộp, ngày thứ hai của lô này |
| Việc kế hoạch 7 tuần | chọn 2, đạt 0 (số máy) | Ngày thứ bảy đạt 0 |
| PR đang mở | **13** | 11 nháp bị giữ (8 cái chờ owner), #1078 chờ kiểm tra lại, #1091 đã duyệt nhưng chờ #1078 vì cùng file |
| Hàng chờ trống | **764 phút** | Hôm qua 482, hôm kia 385 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình 1/1 và 1/1 | Số của `collab-turn --report` |

Codex (vòng tự động): 6 kết luận trên 5 PR (#1087 hai lần, #1088, #1089, #1091, #1092), **cả 6 đồng ý, không lần nào yêu cầu sửa**. Máy ghi 16 lượt; phần chênh là lượt chấm plan, soát ngày, điều phối, báo cáo và các lượt Claude chưa đối chiếu từng lượt.

Lỗi theo mức: vòng tự động không ghi lỗi chặn nào hôm nay. Ở #1091, phần phản biện diễn ra ngoài vòng tự động (Codex gốc và Anti góp ý trên PR khi còn là nháp); Claude **chưa đếm** các góp ý đó theo mức P0–P2 trong lượt này.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hàng chờ trống | 764 phút (hơn nửa ngày) | Máy chỉ có hai PR làm được là #1078 và #1091, cả hai được sửa tay theo góp ý của Codex gốc gần cả ngày. Plan sáng ghi "không mở việc mới" cho 12 việc (UI và tính năng mới đang giữ, hoặc việc đã có PR gộp nhưng còn tiêu chí chưa có PR nhận) | Chưa. Tăng ngày thứ ba liền |
| Lô câu chữ 06.12 (#1078) | Mở 08:09 ngày 06.12, tới 23:38 ngày 07.12 chưa gộp | Hôm nay việc đổi hướng: từ "trả mục đỏ về chờ" sang soát lại 195 câu đã duyệt và sửa bộ chọn thẻ Daily (#1091) trước. Lúc 22:46 còn đang chờ một câu thay và quyết định xử lý theo nhóm | Chưa |
| #1091 đỏ CI lần đầu, rồi đi nhiều lượt góp ý tay | Mở 14:56, CI đỏ 15:22, sửa lại plan lúc 21:19 và 21:46, CI xanh 23:05, Codex đồng ý 23:11 | PR lớn: 12 file, +1450/−95 dòng (riêng một file test 850 dòng), vượt trần khoảng 15 file hoặc 400 dòng. Giữa chừng phải gỡ một phần "đi lạc" (ngoại lệ gia đình ở code chạy) và đổi cách tính lịch từ đếm số bộ sang theo định danh bộ | Đã duyệt; chưa gộp vì chờ #1078 cùng file |
| Sáu lời hứa quá hạn | L103–L106 quá hạn từ 05.12; L102, L89 từ trước | Làn quy trình đầy cả ngày (1/1 và 1/1) bởi các PR nháp đang bị giữ | Chưa. Ngày thứ ba |
| Một báo động "PR chưa có nhãn area" | #1090 | PR mở ra thiếu nhãn; đã đóng trong ngày | Tự hết; lặp lại ngày thứ hai, chưa có kiểm tra chặn lúc mở PR |

Lỗi mạng: 1 lần (`gh pr list` lỗi lúc 10:55); lượt sau tự qua. CI đỏ: 1 lần (#1091 lúc 15:22).

## 4. PR cần từ 3 vòng review

Trong vòng tự động: **không có**. Mọi PR được Codex đồng ý ngay lượt đầu.

Ngoài vòng tự động: **#1091** qua ít nhất ba lượt góp ý tay trên PR (21:07, 21:37 của Codex gốc; một lượt "yêu cầu sửa" của Anti trước 20:58) trước khi vào lượt chấm tự động.

Nguyên nhân gốc: PR gom ba chuyện vào một (lịch chia ngày cho bộ câu đã duyệt, hợp đồng động từ của câu việc làm, và ngoại lệ an toàn gia đình) nên mỗi lượt góp ý lộ thêm một lỗi hợp đồng. Plan chỉ được viết lại **sau** khi code đã đi lạc, hai lần trong một buổi tối. Phần an toàn gia đình cuối cùng phải gỡ ra.

## 5. Điều tốt, có bằng chứng

- Sáu lượt chấm tự động đều đồng ý ngay lượt đầu; không có lượt chấm lại nhánh chưa sửa như #1073 hôm qua (S83 chưa làm, hôm nay chỉ là không gặp).
- #1089: nguyên nhân làm lô #1078 đỏ được sửa ở gốc (cổng lúc chạy khớp cổng lúc viết), không trả câu về chờ. Mở 07:41, gộp 09:09.
- #1087 gộp: việc #923 và AC3 của #699 có PR đã vào.
- #1092 gộp: danh sách lằn ranh đỏ (#693, việc kế hoạch 7 tuần) đã có, kèm test.
- Ở #1091, phần đi lạc được phát hiện và gỡ **trước khi commit**; plan sửa lại được đăng trước khi sửa code tiếp.
- Không gộp sai: mọi PR máy gộp có đồng ý đúng head. Lượt soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái. Không lượt hẹn giờ nào bị lỡ; không báo động mới còn mở cuối ngày.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ ba.** Không có bản phát hành; không câu chữ mới nào.
- Việc đạt tiêu chí 0/2; việc kế hoạch 7 tuần đạt 0, ngày thứ bảy.
- Hàng chờ trống 764 phút, trong khi việc sửa tiếp (#1079, #1084, #1077, #1064, #1070) và 14 cảnh báo Dependabot vẫn nằm chờ.
- S76 chưa làm, ngày thứ sáu. Hôm nay nguyên nhân của lô #1078 được xử lý bằng tay, nên lô sau vẫn có thể đỏ theo cách cũ.
- #1091 vượt trần cỡ PR hơn ba lần mà không được chia.
- Lời hứa quá hạn vẫn là 6.
- `queue.md` của autopilot không có dòng ghi nào trong ngày 07.12, ngày thứ hai. Việc autopilot làm chỉ thấy qua ghi chú trên PR.
- 14 cảnh báo Dependabot ghi từ 03.12 chưa được rà, ngày thứ năm.
- Không có issue plan riêng cho ngày.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 07.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Chấm lại nhánh chưa sửa (S83, còn mở từ hôm qua) | "Dismiss stale pull request approvals" có xoá cả "Request changes" không | GitHub Docs, trang "About protected branches" theo đường dẫn cũ | **Không đọc được**: trang trả 404 ở đường dẫn đã thử, không thử đường dẫn khác. Câu hỏi vẫn chưa có nguồn; S83 tiếp tục dựa trên bằng chứng của chính mình (#1073) |
| PR quá lớn (#1091) | — | Không tra nguồn ngoài; trần cỡ PR owner đã duyệt 10.11 là đủ | S84 |
| Hàng chờ trống | — | Không tra nguồn ngoài; nguyên nhân nằm ở plan sáng và ở hai PR sửa tay | S85 |
| Merge queue cho repo tài khoản cá nhân | — | Không mở lại; vẫn **chưa xác minh** như bản 03.12 | Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 07.12

Một điều mới:

- Hàng chờ trống mà vẫn có việc đã xếp hàng là dấu hiệu máy "chạy" nhưng không làm. Hôm nay tick chạy 90 lượt, hơn nửa ngày không có PR nào để làm, trong khi `queue.md` có sẵn việc AUTO từ ba bản retro. Danh sách việc chỉ có ích khi có một bước đọc nó.

Điều ghi 03.12 lặp lại ngày thứ năm: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: sáu lời hứa quá hạn (L89, L102, L103, L104, L105, L106; chỉ owner đổi được hạn bài học); ba ngày liền không có gì tới người dùng thật. Tám PR mang nhãn chờ owner đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình đầy (đang làm 1/1, chờ review 1/1) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Đưa #1078 và #1091 tới gộp: xong quyết định theo nhóm cho 195 câu, kiểm tra lại #1078, rồi #1091 | mục 3 | cả 5 "không" | AUTO | Đang làm tay; là việc người dùng thấy (câu mới) |
| S76 | Bước tạo lô câu chữ chạy đúng các kiểm tra CI chạy (`audit_daily_why_today`, `audit_content_matrix`, `review_content_release`, pytest nội dung) trước khi mở PR; duyệt theo nhóm; không duyệt lại câu đã trả về khi chữ chưa đổi | mục 6; #1078, #1059, #1040 | cả 5 "không" | AUTO | **Ngày thứ sáu chưa làm** |
| S85 | Khi tick không có PR nào để làm, autopilot nhận việc AUTO đầu tiên còn mở trong `queue.md` (đúng thứ tự làn R7), thay vì đứng chờ | mục 3, 8 | cả 5 "không" | AUTO | Mới |
| S84 | Kiểm tra lúc mở PR: vượt trần 15 file hoặc 400 dòng code (không tính `copy_registry.json`) thì ghi cảnh báo trên PR và yêu cầu nêu cách chia; không chặn gộp | mục 4; #1091, #1073 | cả 5 "không" | AUTO | Mới. Chờ làn quy trình có chỗ |
| S83 | Tick không gọi Codex chấm lại một PR đang bị yêu cầu sửa khi từ kết luận đó chỉ có commit gộp integration | retro 06.12 | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Rà 14 cảnh báo Dependabot (4 cao, 10 vừa), sửa qua vòng thường | ghi chú push 03.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ năm. Bảo vệ dữ liệu người dùng |
| — | Sửa tiếp #1079 (5 P2), #1084, #1077, #1064, #1070; bài thử 360/390 cho bước tải lại trang (#1063); #1045 mục 1 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Kiểm tra lúc mở PR: thiếu nhãn `area:` thì gắn theo file đổi (hai ngày liền có báo động) | mục 3; #1090, #1086, #1082 | cả 5 "không" | AUTO | Mới |
| — | Autopilot ghi một dòng vào `queue.md` mỗi lượt có làm việc | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai |
| S81, S82, S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–05.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Một bước không xong: trang GitHub Docs ở mục 7 trả 404 nên phần "Học từ GitHub" hôm nay không có nguồn mới.
