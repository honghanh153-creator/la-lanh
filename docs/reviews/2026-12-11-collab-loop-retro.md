# Nhìn lại vòng tự động Claude ⇄ Codex: 11.12.2026

Tác giả: Claude (lượt retro tự động 11.12, 23:37). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1130), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 8.
- Sự cố đang mở: 39 báo động `ops-alert` (mới hôm nay: #1141, lỡ lượt chạy la-lanh-autopilot 11.12, từ 23:23; gần nhất trước đó: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 14/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-11 khung retro, lấy lúc 23:37, integration 7a57f1b · snapshot be8fd2e847c8

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 39 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-11.log`, `state/2026-12-11.json`, `collab-turn --report` (23:42), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, danh sách lượt CI của ngày, danh sách issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ bảy liền. Bản phát hành tuần 11.12 (R12): owner trả lời "giữ" sáng 11.12 (ghi trên máy owner) |
| PR người dùng sẽ thấy (vào integration) | **1** | #1138: người không có giờ sinh chỉ thấy dữ kiện chắc (#1116) |
| PR nội dung kế hoạch 7 tuần (bản nháp, còn chờ duyệt chữ) | 4 | #1126 (luật duyệt chữ khóa Học, #693 AC3), #1133 (7 bộ câu cho người làm ca, #1118), #1134 (7 bộ câu áp lực từ sếp, #1119), #1136 (truyện ngắn 1, #697). Ba PR sau ở trạng thái pending, người dùng chưa thấy |
| PR tài liệu kế hoạch đã gộp | 2 | #1132 (sửa 3 P2 hợp đồng Note Tuần, #1128), #1137 (đối soát nguồn và điều kiện bật Góc Tiền bạc, #1121) |
| PR còn lại đã gộp | 1 | #1130 (retro 10.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 4 (#693, #1123, #1122, #1121), đạt 0 (số máy) | Ngày thứ mười một đạt 0. Có 7 PR kế hoạch gộp trong ngày nhưng chưa việc nào đủ mọi AC |
| Việc mới được mở | 2 issue | #1139 (việc sửa sau của #1136), #1141 (báo động) |
| PR đang mở | **8** | 6 nháp bị giữ (#975, #981, #982, #1108, #1127, #1140); #1131 (lô câu chữ 11.12) đỏ CI; #1135 (API Note Tuần) chờ kiểm |
| Hàng chờ trống | **618 phút** | Hôm qua 814, hôm kia 633 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 1/1; Daily 0/1 và 0/1; quy trình 0/1 và 1/1 | Số của `collab-turn --report`. Báo cáo vẫn in trần 1 cho làn kế hoạch, ngày thứ hai sau khi luật 3 line (#1112) đã gộp; chưa ai xem |

Codex (vòng tự động): 8 lượt review trên 7 PR (#1130, #1132 hai lượt ở hai head, #1133, #1134, #1136, #1137, #1138). Cả 7 PR đã gộp, log tick không có kết luận yêu cầu sửa nào. Máy ghi 14 lượt; 6 lượt còn lại gồm chấm lô câu chữ, soát ngày, phản biện một báo cáo và các lượt chạy tay.

Lỗi theo mức: 1 lỗi P2, không chặn gộp, đã thành việc sửa sau (#1139, từ #1136: test kiểm trùng ID chưa bắt được trường hợp trùng). Không có P0/P1.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ 11.12 (#1131) | Mở 08:06, đỏ từ 08:28, **vẫn đỏ lúc 23:42** (hơn 15 giờ) | CI đỏ 4 lần ở bước kiểm đầy đủ; máy ghi "lượt tiếp theo là Claude sửa" nhưng không phiên nào nhận. Lô thứ năm liên tiếp đỏ cùng kiểu (06.12, 08.12, 09.12, 10.12, 11.12) | **Chưa.** S76 chưa làm, ngày thứ mười |
| API Note Tuần (#1135) | Mở 11:49, chưa gộp | Kiểm đầu vào từ chối 2 lần: PR có 2282 dòng mã, trần là khoảng 400. CI đỏ 4 lần. Sau đó chờ kiểm lại từ chiều | Chưa. Cần tách nhỏ hoặc ghi lý do ngoại lệ |
| Hàng chờ trống | 618 phút | Bảy PR mở dồn trong 11:23–12:10, gộp hết lúc 15:59. Sau 15:59 không có PR mới nào để máy làm cho tới 23:10 (#1140, nháp) | Chưa. S85 chưa làm, ngày thứ năm |
| Autopilot lỡ lượt 22:37 | Lần xong cuối 21:49 | Chưa rõ nguyên nhân; báo động #1141 mở lúc 23:23 | Chưa xem |
| GitHub lỗi mạng | 5 lần trong log tick, có một đợt 504 lúc 17:56 | Phía GitHub | Tick sau tự chạy lại |
| Sáu lời hứa quá hạn | L103–L106 từ 05.12; L102, L89 từ trước | Không ai nhận | Chưa. Ngày thứ bảy |

CI: 11 lượt đỏ (4 của #1135, 4 của #1131, 1 mỗi PR #1133, #1134, #1138), 28 lượt bị huỷ, 31 xanh. Lỗi "không tìm hoặc tạo được issue plan" (S86): không xuất hiện trong log; vẫn không có issue plan của ngày.

## 4. PR cần từ 3 vòng review

Trong vòng tự động: **không có**. Không PR nào bị Codex yêu cầu sửa.

Ngoài vòng review: #1131 và #1135 mỗi PR đỏ CI 4 lần và chưa gộp. Nguyên nhân gốc của #1131 giống bốn lô trước: lô được mở khi chưa chạy trọn bộ kiểm của CI trên máy. Nguyên nhân gốc của #1135: một việc lớn (API, lưu trữ, test) đi trong một PR thay vì chia theo trần cỡ PR.

## 5. Điều tốt, có bằng chứng

- Ngày đầu luật 3 line chạy thật: bảy PR kế hoạch mở trong 47 phút (11:23–12:10) và gộp hết trong chưa tới 5 giờ. 8 PR gộp, gấp đôi hôm qua.
- Việc tuần 3 đã có code và nội dung: #1138 (không giờ sinh), ba lô nội dung nháp có lối lui và trạng thái pending đúng quy định duyệt chữ.
- #1137 làm phần dữ liệu nhạy cảm theo hướng an toàn: Góc Tiền bạc vẫn tắt, điều kiện bật được ghi thành checklist trước khi bật.
- Ba lỗi P2 của hợp đồng Note Tuần (#1128) được sửa ngay hôm sau (#1132).
- Chỉ 1 lỗi P2 mới (hôm qua 8). Không gộp sai, mọi PR có đồng ý đúng head.
- Kiểm đầu vào làm đúng việc: chặn PR 2282 dòng trước khi tốn lượt review.
- Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ bảy.** Bản tuần 11.12 được giữ lại; mọi thay đổi từ 04.12 nằm ở integration.
- Việc đạt tiêu chí 0/4, ngày thứ mười một.
- **Cảnh báo Dependabot đang mở: 39 (1 nghiêm trọng, 24 cao, 14 vừa), đếm lại 11.12.** Chưa ai rà, ngày thứ chín. Đây là việc bảo vệ dữ liệu người dùng.
- Lô câu chữ 11.12 đỏ hơn 15 giờ mà không ai sửa; S76 chưa làm, ngày thứ mười.
- Sau 15:59 gần như không có việc mới: hàng chờ trống 618 phút dù hàng đợi AUTO có hơn 30 việc.
- Autopilot lỡ lượt 22:37 (#1141). `queue.md` không có dòng ghi nào trong ngày, ngày thứ sáu.
- Lời hứa quá hạn vẫn là 6. Hàng việc sửa sau (P2) thêm #1139, các việc cũ #1110, #1124, #1129, #1103, #1107 còn mở.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 11.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| #1135 có 2282 dòng mã, bị kiểm đầu vào chặn 2 lần | GitHub khuyên gì về cỡ PR và cách chia | GitHub Docs, "Helping others review your changes": https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes (tải được, 200) | Trang có mục "Write small pull requests": PR nhỏ, một mục đích thì dễ review và gộp an toàn hơn; thay đổi lớn nên chia thành nhiều PR. Trang **không** nhắc tính năng PR xếp chồng. **Áp dụng:** trần cỡ PR của mình đã đúng hướng; thiếu ở chỗ người viết chỉ biết vượt trần sau khi mở PR. Lệnh mở PR đo cỡ trên máy và từ chối trước khi mở (S91, mới; làm chung với S89) |
| Lô câu chữ đỏ CI, PR nháp đốt lượt CI | — | Hôm nay không tra lại | Giữ kết luận 09.12 và 10.12 (S88, S90) |
| Merge queue cho repo tài khoản cá nhân; S83 | — | Hôm nay không tra lại | Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 11.12

Một điều mới:

- Chạy song song làm lộ chỗ không ai nhận. Ba line tự bốc việc mới thì nhanh (7 PR trong 47 phút), nhưng việc "sửa PR đang đỏ" không thuộc line nào nên nằm yên 15 giờ (#1131). Khi tăng số line, phải có luật rõ: PR đỏ của máy được nhận trước việc mới.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: bảy ngày liền không có gì tới người dùng thật; 39 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO); sáu lời hứa quá hạn (chỉ owner đổi được hạn bài học); quyền hotfix (R12) hết hạn 13.12, khi đó cần một mục trong file việc chờ duyệt; báo động #1141 cần chạy bù autopilot.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu lúc 23:37, sau giờ dừng mở việc mới 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Rà 39 cảnh báo Dependabot, cái nghiêm trọng và 24 cái cao trước; sửa qua vòng thường | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ chín. Bảo vệ dữ liệu người dùng |
| — | Sửa #1131 (lô câu chữ 11.12) cho xanh; tách #1135 theo trần cỡ PR hoặc ghi lý do ngoại lệ | mục 3 | cả 5 "không" | AUTO | Mới |
| — | Kế hoạch 7 tuần: đưa #1140, #1127, #1108 ra khỏi nháp tới gộp; nhận tiếp #1115, #1117, #1122, #1123 | mục 2 | cả 5 "không" | AUTO | Đang làm dở |
| S92 | Thứ tự nhận việc của mỗi line: PR đỏ do máy mở (lô câu chữ, PR bị kiểm đầu vào chặn) được nhận trước việc mới | mục 8; #1131 | cả 5 "không" | AUTO | Mới |
| S91 | Lệnh mở PR đo cỡ (file, dòng mã) trên máy và từ chối khi vượt trần mà không có dòng ngoại lệ | mục 7 (GitHub Docs); #1135 | cả 5 "không" | AUTO | Mới. Làm chung với S89 |
| S90 + S76 | Trước mỗi lần đẩy, kể cả PR nháp và lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1131, #1135, #1127, #1111 | cả 5 "không" | AUTO | **S76 ngày thứ mười chưa làm** |
| S85 | Khi tick không có PR nào để làm, autopilot nhận việc AUTO đầu tiên còn mở trong `queue.md` (thứ tự làn R7) | mục 3 | cả 5 "không" | AUTO | Chưa làm, ngày thứ năm |
| — | Xem nguyên nhân #1141 (autopilot lỡ lượt 22:37) và đóng sau khi lượt bù chạy | bản chụp | cả 5 "không" | AUTO | Mới |
| — | Sửa các lỗi P2 còn mở: #1139, #1110, #1124, #1129, #1103, #1107 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Xem vì sao `collab-turn --report` còn in trần 1 cho làn kế hoạch sau #1112 | mục 2 | cả 5 "không" | AUTO | Ngày thứ hai |
| S89, S88, S87, S86, S84, S83 | Như retro 06–10.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Đóng #1101; xem lượt hẹn giờ đỏ trên `main` 04:22 ngày 09.12; sửa tiếp #1079, #1084, #1077, #1064, #1070; bài thử 360/390 (#1063); #1045 mục 1; gắn nhãn `area:` lúc mở PR; autopilot ghi một dòng vào `queue.md` mỗi lượt | retro cũ | cả 5 "không" | AUTO | Còn mở |
| S81, S82, S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–05.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
