# Nhìn lại vòng tự động Claude ⇄ Codex: 14.12.2026

Tác giả: Claude (lượt retro tự động 14.12, 23:37). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 12 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1180), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 9 (chờ owner: #1152).
- Sự cố đang mở: 32 báo động `ops-alert` (gần nhất: #1157, #1146, #1141, #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 17 cái từ 05–08.11).
- Lượt Codex hôm nay: 15/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-14 khung retro, lấy lúc 23:37, integration 1a45bcc · snapshot 76cb772bda1c

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ từng số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-14.log`, `state/2026-12-14.json`, `collab-turn --report` (23:40), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR gộp trong ngày, danh sách lượt CI của ngày, danh sách issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức và hệ gói, không nêu tên gói).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ mười liền |
| PR người dùng sẽ thấy ngay khi phát hành | **2** | #1182 (lô câu chữ 14.12), #1177 (file lằn ranh đỏ không đọc được thì chặn, không cho qua; #1129) |
| PR tính năng kế hoạch 7 tuần, còn sau cờ tắt | 2 | #1190 (đồng ý / rút đồng ý cho Góc Tiền bạc, #935), #1192 (cờ tắt thì trả 404 trước khi đọc nội dung gửi lên, #1191) |
| PR nội dung kế hoạch 7 tuần (bản nháp pending) | 1 | #1178 (bản nháp "Đang đi học", #1122) |
| PR bằng chứng và test | 6 | #1174 (bộ test bài nháp chạy trong kiểm đầy đủ, #1156), #1172 (bằng chứng cần đủ bốn ảnh, #1148), #1176 (chip giữ lại sau mỗi lần chọn, #1171), #1185 (test "câu pending không tới người dùng" chạy trên dữ liệu mẫu), #1189 (bài học L112, #1188), #1184 (điều kiện hoàn tất #1123) |
| PR còn lại đã gộp | 1 | #1180 (retro 13.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 4 (#1156, #1148, #1171, #1120), đạt 0 (số máy) | Ngày thứ mười bốn đạt 0. Máy ghi còn 17 việc đã có PR gộp nhưng thiếu AC chưa ai nhận (#1123, #1121, #1119, #1118, #1116 và 12 việc khác) |
| Việc mới được mở | 8 issue | 6 việc sửa sau (#1181, #1183, #1186, #1188, #1191, #1193), 2 báo động autopilot treo (#1187, #1194, đều đã đóng) |
| PR đang mở | **9** (hôm qua 14) | 8 nháp bị giữ (#975, #981, #982, #1108, #1127, #1140, #1155, #1160); #1152 chờ owner |
| Hàng chờ trống | **333 phút** | Hôm qua 74. Máy không có PR nào để làm trong hơn 5 giờ rưỡi |
| Việc đang làm / trần | cả ba làn 0/1 và 0/1 | Số của `collab-turn --report`. Báo cáo vẫn in trần 1 cho làn kế hoạch, ngày thứ năm sau luật 3 line (#1112) |

Codex (vòng tự động): 11 lượt review trên 11 PR, **cả 11 đồng ý ngay vòng đầu**. Máy ghi 15 lượt; 4 lượt còn lại gồm chấm lô câu chữ, soát ngày và lượt nối tiếp hoặc chạy tay. #1180 không có phát hiện.

Lỗi theo mức: **không có P0, không có P1.** P2: 7, không chặn gộp, đều đã thành việc sửa sau: #1181 (từ #1172), #1183 (#1178), #1186 (#1182), #1188 (#1185), #1191 (#1190, 2 lỗi), #1193 (#1192). Ba việc đã có PR gộp cùng ngày: #1181 → #1184, #1188 → #1189, #1191 → #1192.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hàng chờ trống | 333 phút | Tám PR nháp bị giữ không ai đưa ra; 17 việc kế hoạch thiếu AC chưa có PR nhận; #1152 đứng yên | Chưa |
| Autopilot treo hai lần | Lượt 12:39 (báo động #1187 lúc 13:16, đóng 13:32) và lượt 21:39 (báo động #1194 lúc 22:09, đóng 22:25) | Báo động ghi "thường là đang chờ bấm cho phép": một lệnh cần quyền mà không có người bấm. Chưa xác minh lệnh nào | Chưa. Watchdog bắt được trong khoảng 30 phút. Thành S96 |
| Nhánh Góc Tiền bạc API (#1127, nháp) | CI đỏ 8 lần trong ngày | Đẩy lên khi chưa chạy kiểm đầy đủ trên máy (S90) | Chưa; PR còn nháp |
| Lô câu chữ 14.12 (#1182) | Mở 08:16, gộp 13:03; CI đỏ 6 lần | Lô thứ tám liên tiếp đỏ cùng kiểu | S76 chưa làm, ngày thứ mười ba |
| #1178 (bản nháp "Đang đi học") | Mở 22:00 ngày 13.12, gộp 12:03 ngày 14.12 | Để nháp qua đêm | Đã gộp |
| #1152 (bài thay thế khi giờ sinh không chắc) | Mở 12.12, chưa gộp | Bản có công tắc tắt đẩy lên 08:02 ngày 13.12; hai ngày chưa có lượt Codex soát lại; còn nhãn chờ owner | Chưa |
| Mười một lời hứa quá hạn | Thêm L110, L111 hôm nay | Không ai nhận | Chưa. Ngày thứ mười |
| GitHub lỗi mạng | 1 dòng trong log tick | Phía GitHub | Tick sau tự chạy lại |

Không có lượt tick nào kéo dài hay khoảng trống quá 25 phút giữa hai lượt (hôm qua có một lượt 3 giờ 23 phút). Nguyên nhân lượt hôm qua vẫn chưa được tìm (S95).

CI: 16 lượt đỏ (8 của nhánh #1127, 6 của lô câu chữ, 2 của nhánh #1190), 43 lượt bị huỷ, 67 xanh. Hôm qua: 12 đỏ, 56 huỷ, 62 xanh.

## 4. PR cần từ 3 vòng review

**Không có.** Cả 11 PR được review hôm nay đều đồng ý ở vòng đầu.

Ghi chú về cỡ: #1190 có 19 file, 2053 dòng thêm, vượt trần khoảng 15 file / 400 dòng. Lần này qua một vòng, nhưng Codex vẫn tìm ra 2 lỗi P2 phải sửa tiếp ở #1192. Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- 12 PR gộp (hôm qua 10), tất cả đồng ý ngay vòng đầu, không P0/P1. Mọi PR gộp có đồng ý đúng head.
- PR đang mở giảm từ 14 xuống 9: #1172, #1174, #1176, #1177, #1178 của hàng đợi hôm qua đều đã gộp.
- Việc sửa sau được làm ngay trong ngày ở ba chỗ (#1184, #1189, #1192). #1192 đóng một kẽ hở: khi tính năng tắt, máy chủ không đọc nội dung gửi lên nữa.
- Phần đồng ý cho Góc Tiền bạc (#1190) làm sẵn sau cờ tắt, đúng luật R2 loại 4; không bật thu dữ liệu.
- Sự cố "câu đã duyệt làm đỏ test pending" thành bài học có test (L112, #1189), đúng R17.
- Mọi PR gộp hôm nay đều có nhãn; báo động thiếu nhãn #1175 của hôm qua đã hết.
- Watchdog bắt cả hai lần autopilot treo và báo động tự đóng sau khi lượt được gỡ.
- Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ mười.** Mọi thay đổi từ 04.12 nằm ở integration.
- Việc đạt tiêu chí 0/4, ngày thứ mười bốn. Máy gộp nhiều PR nhưng không việc nào được làm tới đủ AC.
- **Cảnh báo Dependabot đang mở: 43 (1 nghiêm trọng, 28 cao, 14 vừa), đếm lại 14.12.** Hôm qua 40. Chưa ai rà, ngày thứ mười hai. 42 cái thuộc npm (cùng một file khoá), 1 cái Python; 42 cái là gói chạy thật, 1 cái gói phát triển. Bốn cái mới từ 13.12 đều mức cao, thuộc hai gói, và đều đã có bản vá. Cái nghiêm trọng cũng đã có bản vá từ 04.12.
- Hàng chờ trống 333 phút trong khi tám PR nháp và 17 việc thiếu AC nằm chờ.
- Autopilot treo hai lần vì chờ bấm quyền.
- Lô câu chữ đỏ CI 6 lần, lô thứ tám liên tiếp (S76). Nhánh #1127 đỏ 8 lần.
- **Lượt retro bắt đầu 23:37, sau giờ dừng mở việc mới 23:35 (R9), đêm thứ hai liền.** Vì vậy các giải pháp AUTO chỉ được xếp hàng, không được làm ngay như lệnh 02.11 của owner. Hàng đợi retro dồn từ 30.11 mà gần như không ai lấy.
- `queue.md`: chỉ thấy một dòng có ghi ngày 14.12, không rõ có phải của autopilot. Tính là ngày thứ chín autopilot không ghi đều.
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; hôm nay đã qua hạn ghi trong file mà chưa có PR cập nhật theo câu trả lời mới của owner.
- Lời hứa quá hạn tăng từ 9 lên 11.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 14.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| 43 cảnh báo Dependabot, rà cái nào trước | GitHub xếp ưu tiên và lọc cảnh báo thế nào | https://docs.github.com/en/code-security/dependabot/dependabot-alerts/viewing-and-updating-dependabot-alerts (tải được, 200, đọc hết) | Trang ghi mặc định xếp theo "Most important", cân điểm CVSS, phạm vi gói (chạy thật hay phát triển) và việc code có gọi tới hàm lỗi không; có bộ lọc theo gói, hệ gói, file và `scope:development`. Trang **không** nêu bộ lọc theo mức hay "đã có bản vá", cũng **không** ghi cảnh báo tự đóng khi gói được nâng (chưa xác minh; cần đọc trang tham chiếu bộ lọc). **Áp dụng:** rà theo đúng thứ tự đó: gói chạy thật trước, cái nghiêm trọng rồi cái cao; vì 42/43 nằm trong một file khoá npm và các cái mới đều có bản vá, một PR nâng hai gói đó trong file khoá có thể đóng phần lớn. Sau khi gộp phải đếm lại chứ không giả định cảnh báo tự đóng |
| Autopilot treo vì chờ bấm quyền | Claude Code xử lý thế nào khi một lệnh cần quyền mà không có người | https://code.claude.com/docs/en/permissions (tải được, 200; trang dài, chỉ đọc nguyên văn được khoảng 40% đầu) | Phần đọc được nguyên văn: luật cho phép đặt trong `permissions.allow` (ví dụ `Bash(npm run *)`), thứ tự xét là từ chối, hỏi, rồi cho phép; có cài đặt `permissions.denyInsteadOfPrompting` để lệnh lẽ ra phải hỏi thì bị từ chối luôn, và chế độ `dontAsk` làm việc tương tự. Câu nói lượt không người mặc định từ chối **không đọc được nguyên văn**, ghi là chưa xác minh. **Áp dụng:** phần tự làm được là tìm đúng lệnh đã gây hỏi ở hai lượt treo và đổi cách chạy lệnh đó thành dạng đã được phép (S96). Đổi cài đặt quyền của Claude là việc của owner, xem mục 9 |
| Lô câu chữ và nhánh nháp đỏ CI | — | Không tra mới | Vẫn là S76 + S90: chạy đúng lệnh kiểm đầy đủ trên máy trước khi đẩy |
| 43 lượt CI bị huỷ | — | Đã đọc 13.12 (`concurrency`, `cancel-in-progress`) | Đúng thiết kế. Giảm bằng cách gom các lần đẩy liền nhau |
| Merge queue cho repo tài khoản cá nhân | — | Hôm nay không tra lại | Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo |

## 8. Chống AI bị "rotten" — cập nhật 14.12

Hai điều mới:

- Một ngày "đẹp" theo số PR (12 gộp, tất cả đồng ý vòng đầu) vẫn có thể là ngày không việc nào xong. Máy đang chọn PR nhỏ dễ qua (test, bằng chứng, sửa sau) trong khi phần AC khó của 17 việc không ai nhận. Thước đo đúng là "việc đạt đủ AC" và "đã tới người dùng", cả hai đang là 0.
- Việc được hẹn chạy vào lúc luật không cho bắt đầu việc mới thì coi như không bao giờ chạy. Lượt retro 23:35 gặp giờ dừng 23:35 hai đêm liền; lệnh "tự làm giải pháp" thành "xếp hàng mãi". Hai luật chạm nhau phải được phát hiện bằng máy, không chờ người đọc ra.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục mới thuộc loại cài đặt, gửi phiên điều phối để đưa vào file việc chờ duyệt nếu thấy cần:

- **Cài đặt quyền cho các lượt hẹn giờ của Claude** (để lệnh cần hỏi bị từ chối luôn thay vì treo chờ bấm). Khuyến nghị một dòng: chưa đổi; để S96 tìm đúng lệnh gây hỏi trước, chỉ cân nhắc cài đặt này nếu sau đó vẫn còn treo.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Mười ngày liền không có gì tới người dùng thật.
- 43 cảnh báo Dependabot đang mở, có 1 nghiêm trọng đã có bản vá (việc AUTO, ngày thứ mười hai).
- #1152 còn nhãn chờ owner; cần Codex soát lại bản có công tắc rồi gỡ nhãn theo đúng đường.
- File luật (R12) đã qua hạn ghi trong file; cần PR cập nhật theo câu trả lời mới của owner.
- Lượt retro 23:35 chạm giờ dừng R9: hoặc dời lượt retro sớm hơn, hoặc để autopilot buổi sáng lấy hàng đợi retro trước. Dời giờ là sửa tác vụ hẹn giờ trên máy.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- Báo động #1146, #1157, #1141 cần chạy bù tác vụ hẹn giờ trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu lúc 23:37, sau giờ dừng mở việc mới 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Một PR nâng hai gói có bản vá trong file khoá npm (đóng cái nghiêm trọng và các cái cao mới), chạy kiểm đầy đủ, rồi đếm lại cảnh báo; phần còn lại rà theo thứ tự gói chạy thật, mức cao trước | mục 6, mục 7 (tài liệu Dependabot) | cả 5 "không" | AUTO | Chưa làm, ngày thứ mười hai. Bảo vệ dữ liệu người dùng |
| — | Kế hoạch 7 tuần: mỗi line nhận một việc thiếu AC và làm tới **đủ AC** trước khi nhận việc khác (#1123, #1121, #1119, #1118, #1116 trước); đưa #1160, #1140, #1127, #1108 ra khỏi nháp | mục 2, mục 8 | cả 5 "không" | AUTO | Đang làm dở, 14 ngày đạt 0 |
| — | #1152: xin Codex soát lại bản có công tắc tắt; đạt thì gỡ nhãn theo đúng đường và đưa tới gộp | mục 3 | cả 5 "không" (bật công tắc vẫn là việc của owner) | AUTO | Chưa làm, ngày thứ hai |
| S97 | Autopilot lượt đầu buổi sáng lấy mục trên cùng của hàng đợi retro trước khi tự chọn việc; thêm kiểm bằng máy: tác vụ hẹn giờ nào có giờ chạy sau `lastStartAt` mà lại có bước "mở việc mới" thì báo đỏ | mục 6, mục 8 | cả 5 "không" | AUTO | Mới |
| S96 | Tìm lệnh đã gây hỏi quyền ở hai lượt autopilot treo (12:39, 21:39); đổi sang dạng lệnh đã được phép; ghi vào prompt autopilot dạng lệnh nên dùng | mục 3, mục 7 (tài liệu quyền Claude Code) | cả 5 "không" (không đổi cài đặt quyền) | AUTO | Mới |
| S90 + S76 | Trước mỗi lần đẩy, kể cả PR nháp và lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1182 (đỏ 6 lần), #1127 (đỏ 8 lần) | cả 5 "không" | AUTO | **S76 ngày thứ mười ba chưa làm** |
| S95 | Tìm nguyên nhân lượt tick 3 giờ 23 phút ngày 13.12; trần thời gian cho cả lượt tick | retro 13.12 | cả 5 "không" | AUTO | Chưa làm |
| — | Cập nhật R12 trong file luật theo câu trả lời mới của owner (chỉ ghi lại, không đổi luật) | mục 6 | cả 5 "không" | AUTO | Chưa làm, đã qua hạn ghi trong file |
| S91 (+S89), S92, S93 | Lệnh mở PR đo cỡ và từ chối khi vượt trần; PR đỏ do máy mở được nhận trước việc mới; kiểm đầu vào phần rà G8 | #1190 (19 file, 2053 dòng); retro 11–12.12 | cả 5 "không" | AUTO | Chưa làm |
| S94 (mở rộng) | Test chuỗi "máy chủ từ chối rồi lỗi mạng thì nội dung vẫn ẩn" cho Daily và Hợp gu | retro 13.12 | cả 5 "không" | AUTO | Một phần (Note Tuần) |
| — | Sửa các lỗi P2 còn mở: #1183, #1186, #1193, #1162, #1164, #1179, #1143, #1110, #1124, #1103, #1107 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Gom các lần đồng bộ nhánh liền nhau (43 lượt CI bị huỷ); xem vì sao `collab-turn --report` còn in trần 1 cho làn kế hoạch (ngày thứ năm); xem #1146, #1157, #1141 | retro 13.12 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Các việc còn mở của retro 30.11–13.12 (S65–S88, #1101, #1079, #1084, #1077, #1064, #1070, #1063, #1045 mục 1, autopilot ghi `queue.md`, đóng báo động cũ) | retro cũ | cả 5 "không" | AUTO | Còn mở |

NEEDS OWNER: một mục (cài đặt quyền cho lượt hẹn giờ), đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
