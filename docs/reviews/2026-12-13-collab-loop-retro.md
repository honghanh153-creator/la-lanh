# Nhìn lại vòng tự động Claude ⇄ Codex: 13.12.2026

Tác giả: Claude (lượt retro tự động 13.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 10 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1159), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 14 (chờ owner: #1152).
- Sự cố đang mở: 33 báo động `ops-alert` (mới hôm nay: #1175, PR chưa có nhãn area, từ 20:57; gần nhất trước đó: #1157, #1146, #1141, #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 17 cái từ 03–08.11).
- Lượt Codex hôm nay: 20/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **9 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L89).

Nguồn: bản chụp 2026-12-13 khung retro, lấy lúc 23:37, integration 1647836 · snapshot 035e49149bb1

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ từng số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-13.log`, `state/2026-12-13.json`, `collab-turn --report` (23:39), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, danh sách lượt CI của ngày, danh sách issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ chín liền |
| PR người dùng sẽ thấy ngay khi phát hành | **2** | #1161 (lô câu chữ 13.12, Codex duyệt 43 câu), #1158 (nội dung riêng tư hiện lại đúng sau khi quay lại tab; gốc của test đỏ ngẫu nhiên #1149) |
| PR tính năng kế hoạch 7 tuần, còn sau cờ tắt | 2 | #1153 (màn Note Tuần, #1115), #1165 (Note Tuần báo sang tuần mới đúng lúc, #1163) |
| PR nội dung kế hoạch 7 tuần (bản nháp pending) | 2 | #1169 (7 bộ Daily cho người làm ca, #1118), #1170 (7 bộ Daily áp lực từ sếp, #1119) |
| PR bằng chứng và test kế hoạch | 3 | #1168 (ảnh 360/390 cho Note Tuần lệch đồng hồ, #1167), #1144 (gói trước khi bật chip "Mình đang…", #1122), #1173 (kiểm ID lặp bản nháp truyện, #1139) |
| PR còn lại đã gộp | 1 | #1159 (retro 12.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 3 (#1117, #1115, #1120), đạt 0 (số máy) | Ngày thứ mười ba đạt 0. Bảy PR kế hoạch gộp trong ngày nhưng chưa việc nào đủ mọi AC |
| Việc mới được mở | 8 issue | 6 việc sửa sau (#1162, #1163, #1164, #1167, #1171, #1179), 2 báo động thiếu nhãn (#1166 đã đóng, #1175 còn mở) |
| PR đang mở | **14** | 10 nháp bị giữ (#975, #981, #982, #1108, #1127, #1140, #1155, #1160, #1177, #1178); #1152 chờ owner; #1174 đã được đồng ý, chờ gộp; #1172, #1176 chờ kiểm |
| Hàng chờ trống | **74 phút** | Hôm qua 100, hôm kia 618. Tốt nhất trong hai tuần |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 3/1; Daily 0/1 và 0/1; quy trình 0/1 và 0/1 | Số của `collab-turn --report`. Báo cáo vẫn in trần 1 cho làn kế hoạch, ngày thứ tư sau luật 3 line (#1112) |

Codex (vòng tự động): 14 lượt review trên 12 PR. Đồng ý 12 lượt: #1158, #1159, #1161, #1165, #1168, #1169, #1170 (hai lượt ở hai head, không có phát hiện), #1144, #1173, #1174, và #1153 ở lượt thứ ba. Yêu cầu sửa 2 lượt: #1152, #1153. Máy ghi 20 lượt; 6 lượt còn lại gồm chấm lô câu chữ, soát ngày và các lượt nối tiếp hoặc chạy tay.

Lỗi theo mức (không có P0):

- **P1: 2.** Cả hai ở #1153, loại quyền riêng tư: nội dung Note Tuần đã bị máy chủ từ chối vẫn hiện lại khi lần thử sau lỗi mạng; lối vào hiện lại sau khi tính năng bị tắt. Đã sửa, có test, gộp 10:40.
- **P2: 10.** 2 nằm trong lượt yêu cầu sửa của #1152 (cột chữ rõ vẫn để lộ điều suy ra; thiếu bằng chứng "đỏ trước khi sửa"). 8 không chặn gộp, đã thành việc sửa sau: #1162 (1), #1163 (1), #1164 (1), #1167 (2), #1171 (2), #1179 (1). Trong đó #1163 và #1167 đã có PR gộp cùng ngày (#1165, #1168).

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Một lượt tick kéo dài | Bắt đầu 16:53, xong 20:16 (**3 giờ 23 phút**). Không có lượt tick nào khác chạy trong khoảng 16:41–20:06 | Lượt này kiểm và review #1170. Trạng thái ngày có một dòng "nối lại lượt Codex" lúc 20:11. Nguyên nhân chưa xác minh (Codex treo, máy ngủ hay mạng). Lượt Codex có trần 30 phút trong code, nên chỗ treo có thể nằm ngoài lệnh Codex | Chưa. Thành S95 |
| #1170 (7 bộ Daily áp lực từ sếp) | Mở 16:04, gộp 21:02 (gần 5 giờ) cho một PR nội dung không có phát hiện | Nằm trong lượt tick kéo dài ở trên; hết lượt giữ integration lúc 20:06; phải review lần hai ở head mới sau khi đồng bộ | Đã gộp. Gốc là S95 |
| Màn Note Tuần (#1153) | Mở 12.12 12:15, gộp 13.12 10:40 (hơn 22 giờ) | Ba vòng review; 48 file, 1345 dòng thêm | Đã gộp. Xem mục 4 |
| Lô câu chữ 13.12 (#1161) | Mở 08:09, gộp 11:36 | CI đỏ 6 lần trước khi xanh. Lô thứ bảy liên tiếp đỏ cùng kiểu | S76 chưa làm, ngày thứ mười hai |
| Bài thay thế khi giờ sinh không chắc (#1152) | Mở 12.12, chưa gộp | Codex yêu cầu sửa lần hai lúc 07:13 và ghi đây là việc bật suy ra dữ liệu mới (R2 loại 4), nên PR chờ owner. Claude đã thêm công tắc mặc định tắt lúc 08:02. Từ đó chưa có lượt Codex soát lại | Chưa. Owner đã trả lời tối 13.12 (ghi trên máy owner); còn chờ Codex soát lại bản có công tắc |
| PR thiếu nhãn `area:` | Hai báo động trong ngày (#1166, #1175) | #1165 gộp mà không có nhãn; #1172, #1176, #1177, #1178, #1140 đang mở cũng chưa có | Chưa. Việc "nhãn `area:`" có trong hàng đợi từ retro cũ |
| GitHub lỗi mạng | 1 dòng trong log tick | Phía GitHub | Tick sau tự chạy lại |
| Chín lời hứa quá hạn | L103–L106 từ 05.12; L102, L89 từ trước; thêm L107, L108, L109 hôm nay | Không ai nhận | Chưa. Ngày thứ chín |

CI: 12 lượt đỏ (6 của lô câu chữ 13.12, 2 của nhánh #1160, 2 của nhánh #1178, 1 của #1153, 1 của nhánh #1152), 56 lượt bị huỷ, 62 xanh. Hôm qua: 23 đỏ, 72 huỷ, 104 xanh.

## 4. PR cần từ 3 vòng review

**#1153 (màn Note Tuần): 3 vòng** (12.12 19:56 yêu cầu sửa, 13.12 08:28 yêu cầu sửa, 10:23 đồng ý).

Nguyên nhân gốc:

1. Vòng sửa thứ nhất chỉ xoá trạng thái "đang mở" của màn hình, không xoá bản lưu tạm của thư viện lấy dữ liệu. Vì vậy khi máy chủ từ chối rồi lần thử sau lỗi mạng, bản cũ hiện lại. Đây đúng là điều retro 12.12 đã ghi (S94: máy chủ từ chối thì phải xoá bản lưu tạm), nhưng bản sửa được viết trước khi có test cho chuỗi "từ chối rồi lỗi mạng".
2. Test thêm ở vòng hai kiểm từng bước riêng, không kiểm chuỗi nhiều bước. Codex ghi rõ "test thêm vào không phủ các bước chuyển này".
3. PR lớn (48 file) nên mỗi vòng lâu.

## 5. Điều tốt, có bằng chứng

- Hàng chờ trống 74 phút, thấp nhất trong hai tuần. 10 PR gộp (hôm qua 8).
- Ba việc tồn của hôm qua đã xong: #1153 gộp 10:40 (hết P1), #1158 gộp 09:34 (gốc của test đỏ ngẫu nhiên #1149), #1144 ra khỏi nháp và gộp 20:28.
- Việc sửa sau được làm ngay trong ngày: lỗi lệch đồng hồ Codex nêu ở #1153 lúc 10:23 thành #1163, sửa ở #1165 (gộp 12:46), có ảnh trình duyệt ở #1168 (gộp 14:24).
- CI đỏ giảm còn 12 (hôm qua 23), lượt bị huỷ giảm còn 56 (hôm qua 72).
- Codex bắt 2 lỗi P1 về quyền riêng tư trước khi gộp. Không gộp sai; mọi PR gộp có đồng ý đúng head.
- #1152: phần suy ra dữ liệu mới được đưa sau công tắc mặc định tắt và chuyển đúng đường chờ owner (R2 loại 4), không gộp vội.
- Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ chín.** Mọi thay đổi từ 04.12 nằm ở integration.
- Việc đạt tiêu chí 0/4, ngày thứ mười ba.
- **Cảnh báo Dependabot đang mở: 40 (1 nghiêm trọng, 25 cao, 14 vừa), đếm lại 13.12.** Hôm qua 39. Chưa ai rà, ngày thứ mười một. Đây là việc bảo vệ dữ liệu người dùng.
- Một lượt tick kéo 3 giờ 23 phút mà không có báo động nào. Trong lúc đó vòng tự động không làm gì.
- Lô câu chữ đỏ CI 6 lần, lô thứ bảy liên tiếp (S76).
- Mười PR nháp bị giữ; ba cái từ 28.11.
- #1165 gộp mà không có nhãn `area:`; năm PR đang mở cũng thiếu.
- `queue.md` không có dòng ghi nào của autopilot trong ngày, ngày thứ tám.
- Lời hứa quá hạn tăng từ 6 lên 9.
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật theo câu trả lời mới của owner.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 13.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Lượt tick kéo 3 giờ 23 phút | GitHub Actions đặt giới hạn thời gian cho một job và một bước thế nào | Tài liệu cú pháp workflow: https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions (tải được, 200; trang rất dài, chỉ đọc nguyên văn được một phần) | Phần `timeout-minutes` (cho job và cho từng bước, mặc định 360 phút) **không đọc được nguyên văn**, chỉ có qua bản tóm tắt; ghi là chưa xác minh. Ý áp dụng không phụ thuộc con số: mỗi lượt tick cần một trần thời gian cho cả lượt, không chỉ cho lệnh Codex, và quá trần thì dừng, nhả khoá, báo động. Thành S95 |
| 56 lượt CI bị huỷ | `concurrency` với `cancel-in-progress: true` làm gì | Cùng trang trên, đoạn `concurrency` đọc được nguyên văn | Trang ghi cài đặt này huỷ job hoặc workflow đang chạy trong cùng nhóm. `pr-check.yml` của mình đang bật đúng cài đặt này theo từng PR, nên mỗi lần đẩy hoặc đồng bộ nhánh huỷ lượt đang chạy. Đây là hành vi đúng thiết kế, không phải lỗi. **Áp dụng:** không đổi workflow; giảm số lần đẩy liền nhau (việc "gom các lần đồng bộ" đã có trong hàng đợi) |
| 40 cảnh báo Dependabot | Dependabot có gom nhiều bản vá bảo mật vào một PR không | https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates (tải được, 200, đọc hết) | Có: mục "grouped security updates" ghi Dependabot mở một PR cho cả nhóm, gom theo từng hệ gói. Trang không nêu giới hạn số PR. **Không áp dụng tự động:** bật PR tự cập nhật là cài đặt repo, owner đã chọn tắt ngày 02.11; không hỏi lại. Mình vẫn rà và vá tay qua vòng thường, gom theo hệ gói (npm một PR, Python một PR) theo đúng cách trang này mô tả |
| #1153 vòng ba | — | Không tra mới; nguồn TanStack Query đã đọc 12.12 | Bài học S94 đúng. Bổ sung: test phải kiểm chuỗi nhiều bước (xem mục 8) |
| Merge queue cho repo tài khoản cá nhân; S83 | — | Hôm nay không tra lại | Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 13.12

Hai điều mới:

- Sửa lỗi "nội dung cũ còn hiện" mà chỉ test từng trạng thái riêng thì chưa đủ. Lỗi ở #1153 chỉ lộ ra khi đi qua một chuỗi: đọc được → máy chủ từ chối → lần thử sau lỗi mạng. Test cho màn có nội dung riêng tư phải có ít nhất một chuỗi "từ chối rồi lỗi khác", và kiểm rằng nội dung vẫn ẩn tới khi có một lần đọc thành công mới.
- Giới hạn thời gian đặt ở một lệnh con (30 phút cho Codex) không bảo vệ được cả lượt. Việc gì chạy không người trông cần trần thời gian ở lớp ngoài cùng và báo động khi quá trần.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Chín ngày liền không có gì tới người dùng thật.
- 40 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO, ngày thứ mười một).
- #1152 còn nhãn chờ owner dù owner đã trả lời; cần Codex soát lại bản có công tắc rồi gỡ nhãn theo đúng đường.
- File luật (R12) cần PR cập nhật hạn quyền hotfix theo câu trả lời mới của owner.
- Chín lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- Báo động #1146, #1157, #1141 cần chạy bù tác vụ hẹn giờ trên máy.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu lúc 23:36, sau giờ dừng mở việc mới 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Rà 40 cảnh báo Dependabot, cái nghiêm trọng và 25 cái cao trước; vá tay, gom theo hệ gói, qua vòng thường | mục 6, mục 7 (tài liệu Dependabot) | cả 5 "không" | AUTO | Chưa làm, ngày thứ mười một. Bảo vệ dữ liệu người dùng |
| — | #1152: xin Codex soát lại bản có công tắc tắt; đạt thì gỡ nhãn theo đúng đường và đưa tới gộp | mục 3 | cả 5 "không" (bật công tắc vẫn là việc của owner) | AUTO | Mới |
| S95 | Trần thời gian cho cả lượt tick: quá trần thì dừng, nhả khoá và giữ chỗ, ghi lý do, mở báo động. Trước đó tìm nguyên nhân lượt 16:53–20:16 trong log | mục 3, mục 7, mục 8 | cả 5 "không" | AUTO | Mới |
| S94 (mở rộng) | Test cho màn có nội dung riêng tư kiểm chuỗi "từ chối rồi lỗi khác", không chỉ từng mã lỗi. Note Tuần đã có (#1153); làm tiếp Daily và Hợp gu | mục 4, mục 8 | cả 5 "không" | AUTO | Một phần (Note Tuần) |
| S90 + S76 | Trước mỗi lần đẩy, kể cả PR nháp và lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1161 (đỏ 6 lần) | cả 5 "không" | AUTO | **S76 ngày thứ mười hai chưa làm** |
| — | Kế hoạch 7 tuần: đưa #1160, #1178, #1177, #1140, #1127, #1108 ra khỏi nháp tới gộp; đưa #1172, #1176 qua kiểm; mở việc tiếp cho các AC còn thiếu của #1116, #1118, #1119, #1121, #1123 | ghi chú của máy trong trạng thái ngày | cả 5 "không" | AUTO | Đang làm dở |
| — | Gắn nhãn `area:` cho #1172, #1176, #1177, #1178, #1140; lệnh mở PR từ chối khi thiếu nhãn; đóng #1175 sau đó | mục 3 | cả 5 "không" | AUTO | Còn mở từ retro cũ |
| — | Cập nhật R12 trong file luật theo câu trả lời mới của owner về quyền hotfix (chỉ ghi lại, không đổi luật) | mục 6 | cả 5 "không" | AUTO | Mới |
| S93 | Kiểm đầu vào: PR đụng tới code đọc hoặc suy ra từ dữ liệu sinh mà body không có phần rà G8 thì bị trả lại trước khi tốn lượt Codex | retro 12.12 | cả 5 "không" | AUTO | Chưa làm |
| S92, S91 (+S89) | PR đỏ do máy mở được nhận trước việc mới; lệnh mở PR đo cỡ và từ chối khi vượt trần | retro 11.12; #1153 (48 file) | cả 5 "không" | AUTO | Chưa làm |
| — | Giảm lượt CI bị huỷ: gom các lần đồng bộ nhánh liền nhau thành một lần đẩy | mục 7 (tài liệu `concurrency`) | cả 5 "không" | AUTO | Chưa làm |
| — | Sửa các lỗi P2 còn mở: #1162, #1164, #1171 (có #1176), #1179, #1143, #1148 (có #1172), #1110, #1124, #1129 (có #1177), #1103, #1107 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Xem nguyên nhân #1146, #1157, #1141 và đóng sau khi lượt bù chạy; xem vì sao `collab-turn --report` còn in trần 1 cho làn kế hoạch | bản chụp; mục 2 | cả 5 "không" | AUTO | Chưa xem |
| L103–L109, L102, L89 | Làm phần còn thiếu của chín lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Các việc còn mở của retro 30.11–12.12 (S65–S88, #1101, #1079, #1084, #1077, #1064, #1070, #1063, #1045 mục 1, autopilot ghi `queue.md`, đóng báo động cũ) | retro cũ | cả 5 "không" | AUTO | Còn mở |

Không có mục NEEDS OWNER mới. Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
