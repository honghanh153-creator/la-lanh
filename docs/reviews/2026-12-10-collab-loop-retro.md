# Nhìn lại vòng tự động Claude ⇄ Codex: 10.12.2026

Tác giả: Claude (lượt retro tự động 10.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 4 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1109), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 6.
- Sự cố đang mở: 38 báo động `ops-alert` (gần nhất: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11). Không có báo động mới hôm nay.
- Lượt Codex hôm nay: 10/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-10 khung retro, lấy lúc 23:36, integration 92d43fe · snapshot 9f44cad8b5a0

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-10.log`, `state/2026-12-10.json`, `collab-turn --report` (23:40), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, danh sách lượt CI của ngày, danh sách issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ sáu liền. Thứ Sáu 11.12 là ngày chuẩn bị bản phát hành tuần (R12) |
| PR người dùng sẽ thấy (vào integration) | **1** | #1111 (lô câu chữ 10.12) |
| PR kế hoạch 7 tuần đã gộp | 1 | #1125: hợp đồng Note Tuần, US-26 và ma trận kiểm tuần–ngày (việc #1113). Là tài liệu, người dùng chưa thấy gì |
| PR quy trình đã gộp | 1 | #1112: làn kế hoạch chạy 3 line song song (owner chốt 10.12, R7) |
| PR còn lại đã gộp | 1 | #1109 (retro 09.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 4 (#712, #711, #700, #697), đạt 0 (số máy) | Ngày thứ mười đạt 0. Trong ngày: #1126 (luật duyệt chữ khóa Học, #693 AC3) đã được Codex đồng ý lúc 23:34, chờ gộp; #1127 (API Góc Tiền bạc, cờ tắt, #711) là nháp; #1108 (#701) vẫn là nháp. #700 và #697 chưa có PR |
| Việc mới được mở | 11 issue | #1113–#1120 (tuần 3) và #1121–#1123 (phần còn lại của #709, #706, #704), đều có nhãn kế hoạch 7 tuần |
| PR đang mở | **6** | 5 nháp bị giữ (#975, #981, #982, #1108, #1127); #1126 chờ gộp |
| Hàng chờ trống | **814 phút** | Hôm qua 633, hôm kia 600 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 1/1; Daily 0/1 và 0/1; quy trình 0/1 và 0/1 | Số của `collab-turn --report`. Báo cáo này vẫn in trần 1 cho làn kế hoạch sau khi #1112 (3 line) đã gộp; Claude **chưa xem** đây là do bản chạy chưa cập nhật hay do dòng in còn cũ |

Codex (vòng tự động): 5 kết luận trên 5 PR (#1109, #1111, #1112, #1125, #1126), **cả 5 đồng ý**, mỗi PR một lượt. Máy ghi 10 lượt; 5 lượt còn lại gồm chấm lô câu chữ, soát ngày và phản biện đổi luật 3 line.

Lỗi theo mức: 8 lỗi P2, không chặn gộp, đã thành việc sửa sau (#1110: 1, #1124: 3, #1128: 3, #1129: 1). Không có P0/P1.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hàng chờ trống | 814 phút | Từ 10:03 tới 21:57 không có PR nào để máy làm. Ba PR của buổi tối mở trong khoảng 21:57–22:36 | Chưa. Ngày thứ sáu trên 380 phút. S85 chưa làm, ngày thứ tư |
| Lô câu chữ 10.12 (#1111) | Mở 08:13, gộp 10:03 | CI đỏ **4 lần** ở bước kiểm đầy đủ. Cùng kiểu với lô 06.12, 08.12, 09.12 | Đã gộp. Nguyên nhân chung (S76) chưa sửa, ngày thứ chín |
| #1127 (API Góc Tiền bạc) | 22:36–23:02 | CI đỏ **6 lần** trong 15 phút, cũng ở bước kiểm đầy đủ: đẩy lên khi chưa chạy trọn bộ kiểm trên máy | Đã xanh lúc 23:02; còn là nháp |
| Kiểm đầu vào chặn #1112 và #1125 | Mỗi PR mất một lượt tick (khoảng 15–25 phút) | Thân PR thiếu các dòng cổng G1–G10, mức S/M/L, dòng "Người dùng thấy gì". Đúng lỗi của #1100 hôm qua | Hai PR đã gộp. S89 chưa làm, ngày thứ hai |
| Sáu lời hứa quá hạn | L103–L106 từ 05.12; L102, L89 từ trước | Làn quy trình trống gần cả ngày nhưng không ai nhận | Chưa. Ngày thứ sáu |

CI: 10 lượt đỏ (6 của #1127, 4 của #1111), 18 lượt bị huỷ, 20 xanh. Lỗi mạng tới GitHub: 1 lần trong log tick. Lỗi "không tìm hoặc tạo được issue plan" (S86): không xuất hiện trong log; vẫn không có issue plan của ngày.

## 4. PR cần từ 3 vòng review

Trong vòng tự động: **không có**. Không PR nào bị Codex yêu cầu sửa.

Ngoài vòng review: **#1127** đỏ CI 6 lần và **#1111** đỏ 4 lần trước khi xanh. Nguyên nhân gốc giống nhau và giống các ngày trước: mở hoặc đẩy PR khi chưa chạy trọn bộ kiểm của CI trên máy. Hôm nay lỗi này lan từ lô câu chữ do máy tạo sang cả PR tính năng do Claude viết.

## 5. Điều tốt, có bằng chứng

- Tuần 3 của kế hoạch đã có việc cụ thể: 11 issue mới và một hợp đồng Note Tuần có US/AC (#1125), đúng yêu cầu "có US/AC trước khi code".
- Luật 3 line (owner chốt sáng 10.12) thành PR và gộp ngay trong ngày (#1112), có Codex phản biện trước.
- Lô câu chữ 10.12 vào integration trong chưa tới 2 giờ (09.12: gần 3 giờ; 06.12: 52 giờ).
- Cả 5 PR được Codex đồng ý ngay lượt đầu; không gộp sai, mọi PR có đồng ý đúng head.
- #1127 làm phần dữ liệu cá nhân theo hướng an toàn: cờ tắt mặc định, từ chối khi cờ tắt, mức L được khai đúng.
- Hàng PR mở giảm từ 12 xuống 6. Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ sáu.** Bản phát hành gần nhất là 04.12.
- Việc đạt tiêu chí 0/4, ngày thứ mười. #700 và #697 chưa có PR.
- **Cảnh báo Dependabot đang mở: 39 (1 nghiêm trọng, 24 cao, 14 vừa), đếm lại 10.12.** Chưa ai rà, ngày thứ tám. Đây là việc bảo vệ dữ liệu người dùng.
- Hàng chờ trống 814 phút, cao nhất trong tuần, dù hàng đợi AUTO có hơn 30 việc. Gần như toàn bộ việc của ngày dồn vào sau 21:57.
- S76 chưa làm, ngày thứ chín; lô thứ tư liên tiếp đỏ CI theo cùng kiểu.
- Thiếu mẫu thân PR lặp lại hai lần (#1112, #1125) một ngày sau khi đã ghi thành S89.
- 8 lỗi P2 trong một ngày (hôm qua 2); cộng với #1103, #1107 còn mở, hàng việc sửa sau đang dài ra mà không ai nhận.
- `queue.md` của autopilot không có dòng ghi nào trong ngày, ngày thứ năm. Lời hứa quá hạn vẫn là 6.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 10.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| PR nháp #1127 đốt 6 lượt CI đỏ trong 15 phút | CI có chạy trên PR nháp không, có sự kiện riêng khi PR hết nháp không | GitHub Docs, "Events that trigger workflows": https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows | Mặc định `pull_request` chạy khi PR được mở, được đẩy thêm hoặc mở lại, không phân biệt nháp; có loại hoạt động `ready_for_review` và `converted_to_draft`. Phần đã đọc **không** thấy cách chính thức để bỏ qua PR nháp. **Áp dụng:** không tắt CI cho PR nháp (kết quả sớm vẫn có ích, và đổi workflow kiểm tra là rủi ro). Sửa ở phía người đẩy: chạy đúng lệnh kiểm đầy đủ trên máy trước khi đẩy (S90, mới; cùng hướng với S76) |
| Như trên | Trang về đổi trạng thái nháp của PR | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-repository/changing-the-stage-of-a-pull-request | Trang trả 404 hôm nay. **Chưa xác minh**; không dùng làm căn cứ |
| Merge queue cho repo tài khoản cá nhân; S83 | — | Hôm nay không tra lại | Vẫn **chưa xác minh** như bản 03.12, 08.12, 09.12. Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 10.12

Một điều mới:

- Một lỗi chỉ ghi vào danh sách "sẽ làm" thì hôm sau lan sang chỗ khác. Kiểu "đẩy khi chưa chạy đủ kiểm tra" trước chỉ có ở lô câu chữ do máy tạo, hôm nay có ở PR tính năng (#1127). Kiểu "thiếu mẫu thân PR" hôm qua 1 lần, hôm nay 2 lần. Việc ghi nhận không thay được việc sửa.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: sáu ngày liền không có gì tới người dùng thật, bản chuẩn bị phát hành thứ Sáu 11.12 (R12) sẽ gồm ba lô câu chữ và các PR kế hoạch đã gộp từ 04.12; 39 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO); sáu lời hứa quá hạn (chỉ owner đổi được hạn bài học); quyền hotfix (R12) hết hạn 13.12, khi đó cần một mục trong file việc chờ duyệt.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu lúc 23:36, sau giờ dừng mở việc mới 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Rà 39 cảnh báo Dependabot, cái nghiêm trọng và 24 cái cao trước; sửa qua vòng thường | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ tám. Bảo vệ dữ liệu người dùng |
| — | Kế hoạch 7 tuần: gộp #1126; đưa #1127 và #1108 ra khỏi nháp tới gộp; mở PR cho #700 và #697; ba line nhận #1114–#1117 | mục 2 | cả 5 "không" | AUTO | #1126 chờ gộp |
| S90 | Trước mỗi lần đẩy (kể cả PR nháp), agent chạy đúng lệnh kiểm đầy đủ mà CI chạy; lệnh mở/đẩy PR của agent từ chối khi chưa có kết quả xanh ở đúng commit | mục 7 (GitHub Docs); #1127 | cả 5 "không" | AUTO | Mới. Gộp chung với S76 khi làm |
| S76 | Bước tạo lô câu chữ chạy đủ các kiểm tra CI trên máy trước khi mở PR | #1111, #1102, #1097, #1078 | cả 5 "không" | AUTO | **Ngày thứ chín chưa làm** |
| S89 | Lệnh mở PR của agent chạy kiểm đầu vào (cổng G1–G10, mức, "Người dùng thấy gì") trên máy trước khi mở | #1112, #1125, #1100 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai; lỗi lặp 2 lần hôm nay |
| S85 | Khi tick không có PR nào để làm, autopilot nhận việc AUTO đầu tiên còn mở trong `queue.md` (thứ tự làn R7) | mục 3 | cả 5 "không" | AUTO | Chưa làm, ngày thứ tư |
| — | Sửa 10 lỗi P2 còn mở: #1110, #1124, #1128, #1129, #1103, #1107 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Xem vì sao `collab-turn --report` còn in trần 1 cho làn kế hoạch sau #1112 | mục 2 | cả 5 "không" | AUTO | Mới |
| S88, S87, S86, S84, S83 | Như retro 06–09.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Đóng #1101; xem lượt hẹn giờ đỏ trên `main` 04:22 ngày 09.12; sửa tiếp #1079, #1084, #1077, #1064, #1070; bài thử 360/390 (#1063); #1045 mục 1; gắn nhãn `area:` lúc mở PR; autopilot ghi một dòng vào `queue.md` mỗi lượt | retro cũ | cả 5 "không" | AUTO | Còn mở |
| S81, S82, S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–05.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
