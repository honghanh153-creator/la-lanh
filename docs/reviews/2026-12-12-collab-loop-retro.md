# Nhìn lại vòng tự động Claude ⇄ Codex: 12.12.2026

Tác giả: Claude (lượt retro tự động 12.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1142, #1131), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 11.
- Sự cố đang mở: 33 báo động `ops-alert` (mới hôm nay: #1157, lỡ lượt chạy la-lanh-ops-watch 12.12, từ 18:55; #1146, lỡ lượt chạy la-lanh-autopilot 12.12, từ 09:29; gần nhất trước đó: #1141, #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 18 cái từ 03–08.11).
- Lượt Codex hôm nay: 17/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-12 khung retro, lấy lúc 23:37, integration 4c8d4d2 · snapshot 19e355cb4992

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ từng số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-12.log`, `state/2026-12-12.json`, `collab-turn --report` (23:40), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, danh sách lượt CI của ngày, danh sách issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (đếm lại hôm nay, chỉ theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ tám liền |
| PR người dùng sẽ thấy ngay khi phát hành | **2** | Hai lô câu chữ Codex đã duyệt: #1131 (lô 11.12), #1145 (lô 12.12) |
| PR tính năng kế hoạch 7 tuần, còn sau cờ tắt | 2 | #1135 (API Note Tuần, #1114), #1154 (sửa lọc và nhãn của Note Tuần, #1114) |
| PR nội dung kế hoạch 7 tuần (bản nháp pending) | 2 | #1150 (hai bài Học đầu, #694; có nhãn chờ owner xem chữ trước khi phát hành), #1151 (bài 1 của hai khóa, #695) |
| PR bằng chứng kế hoạch | 1 | #1147 (hai nhóm sinh viên, ảnh 360/390 và đếm người giả, #1123) |
| PR còn lại đã gộp | 1 | #1142 (retro 11.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 3 (#1114, #1123, #1122), đạt 0 (số máy) | Ngày thứ mười hai đạt 0. Năm PR kế hoạch gộp trong ngày nhưng chưa việc nào đủ mọi AC |
| Việc mới được mở | 6 issue | 3 việc sửa sau (#1143, #1148, #1156), 1 lỗi test đỏ ngẫu nhiên (#1149), 2 báo động (#1146, #1157) |
| PR đang mở | **11** | 8 nháp bị giữ (#975, #981, #982, #1108, #1127, #1140, #1144, #1155); #1152 và #1153 bị Codex yêu cầu sửa; #1158 chờ kiểm |
| Hàng chờ trống | **100 phút** | Hôm qua 618, hôm kia 814. Tốt nhất trong hai tuần |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 2/1; Daily 0/1 và 0/1; quy trình 0/1 và 1/1 | Số của `collab-turn --report`. Báo cáo vẫn in trần 1 cho làn kế hoạch, ngày thứ ba sau luật 3 line (#1112) |

Codex (vòng tự động): 13 lượt review trên 10 PR. Đồng ý: #1131, #1142, #1145 (hai lượt ở hai head), #1147, #1150, #1151, #1154, và #1135 ở lượt thứ ba. Yêu cầu sửa: #1135 hai lượt, #1152 một lượt, #1153 một lượt. Máy ghi 17 lượt; 4 lượt còn lại gồm chấm lô câu chữ, soát ngày và các lượt chạy tay.

Lỗi theo mức (không có P0):

- **P1: 8.** #1135 có 3 (một lỗi chọn yếu tố khác với Daily; hai lần cùng thiếu phần rà quyền riêng tư G8). #1152 có 2 (quay lui làm bản cũ đọc lỗi; thiếu G8). #1153 có 3 (nội dung cũ còn hiện sau khi máy chủ từ chối; gọi lại liên tục; lối vào còn hiện sau khi tắt tính năng). #1135 đã sửa hết và gộp; #1152, #1153 chưa.
- **P2: 8.** 4 nằm trong các lượt yêu cầu sửa (#1135 hai, #1152 hai); 4 không chặn gộp, đã thành việc sửa sau (#1143 một, #1148 hai, #1156 một).

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| API Note Tuần (#1135) | Mở 11.12 11:49, gộp 12.12 11:30 (gần 24 giờ) | Ba vòng review; PR 4397 dòng thêm, 23 file, gấp nhiều lần trần cỡ PR | Đã gộp. Gốc chưa sửa (S91, S93) |
| Màn Note Tuần (#1153) | Mở 12:15, chưa gộp | CI đỏ 7 lần; Codex nêu 3 lỗi P1 lúc 19:56; sau đó chưa có bản sửa | Chưa |
| Bài thay thế khi giờ sinh không chắc (#1152) | Mở 12:01, chưa gộp | CI đỏ 3 lần; Codex nêu 2 lỗi P1 lúc 22:24 | Chưa |
| Lô câu chữ 12.12 (#1145) | Mở 08:23, gộp 11:58 | CI đỏ 4 lần trước khi xanh. Lô thứ sáu liên tiếp đỏ cùng kiểu, nhưng hôm nay được sửa trong buổi sáng | S76 chưa làm, ngày thứ mười một |
| Test đỏ ngẫu nhiên (#1149) | Làm đỏ kiểm của #1138, #1127 và các PR khác | Một test giao diện di động lúc đỏ lúc xanh; gốc nằm ở phần giữ nội dung riêng tư ẩn khi kiểm phiên hai lần liền | Đang sửa: #1158 (chờ kiểm), #1155 (nháp chẩn đoán) |
| Autopilot lỡ lượt 08:37; ops-watch lỡ lượt | Hai báo động #1146, #1157 | Chưa rõ; báo động #1141 hôm qua cũng chưa xem | Chưa |
| GitHub lỗi mạng | 5 dòng trong log tick | Phía GitHub | Tick sau tự chạy lại |
| Sáu lời hứa quá hạn | L103–L106 từ 05.12; L102, L89 từ trước | Không ai nhận | Chưa. Ngày thứ tám |

CI: 23 lượt đỏ (7 của #1153, 4 của lô câu chữ 12.12, 3 của #1152, 3 của #1155, 2 của #1140, 1 mỗi nhánh #1135, #1147, #1151, #1127), 72 lượt bị huỷ, 104 xanh. Số lượt bị huỷ gấp hơn hai lần hôm qua (28): mỗi lần đồng bộ nhánh lại huỷ lượt đang chạy.

## 4. PR cần từ 3 vòng review

**#1135 (API Note Tuần): 3 vòng** (07:18 yêu cầu sửa, 08:54 yêu cầu sửa, 11:18 đồng ý).

Nguyên nhân gốc:

1. Phần rà quyền riêng tư (cổng G8) bị bỏ lúc mở PR dù API mới đọc lá số cá nhân và suy ra yếu tố tuần. Vòng hai bổ sung nhưng mới kiểm thông tin xuất bản của nguồn luật, chưa rà nội dung, nên bị nêu lại.
2. Luật chọn yếu tố được viết lại thay vì dùng chung với Daily, nên lệch nhau.
3. PR quá lớn (4397 dòng) nên mỗi vòng lâu.

Cùng lỗi thiếu G8 lặp lại ở #1152 trong cùng ngày. Đây là mẫu lặp, không phải lỗi lẻ.

## 5. Điều tốt, có bằng chứng

- Hàng chờ trống chỉ 100 phút (hôm qua 618): PR được mở đều từ sáng tới tối thay vì dồn một đợt.
- Hai việc đỏ kéo dài của hôm qua đã xong: #1131 gộp 08:08, #1135 gộp 11:30.
- Lô câu chữ 12.12 đỏ rồi được sửa và gộp trong buổi sáng, không còn nằm 15 giờ.
- Codex bắt được 8 lỗi P1 trước khi gộp, trong đó 3 lỗi về quyền riêng tư. Không gộp sai; mọi PR gộp có đồng ý đúng head.
- Lỗi test đỏ ngẫu nhiên được tìm tới gốc (#1149 → #1158) thay vì tăng số lần chạy lại hay bỏ qua test. Gốc là lỗi thật về giữ nội dung riêng tư ẩn.
- #1150 được gắn đúng nhãn chờ owner xem chữ trước khi phát hành, vẫn gộp được (R2).
- Soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ tám.** Mọi thay đổi từ 04.12 nằm ở integration.
- Việc đạt tiêu chí 0/3, ngày thứ mười hai.
- **Cảnh báo Dependabot đang mở: 39 (1 nghiêm trọng, 24 cao, 14 vừa), đếm lại 12.12.** Chưa ai rà, ngày thứ mười. Đây là việc bảo vệ dữ liệu người dùng.
- Phần rà quyền riêng tư G8 bị bỏ hoặc làm chưa đủ ở hai PR đọc dữ liệu sinh (#1135, #1152).
- #1153 có 3 lỗi P1 từ 19:56 và #1152 có 2 lỗi P1 từ 22:24 mà chưa có bản sửa.
- Tám PR nháp bị giữ; ba cái từ 28.11.
- Autopilot và ops-watch mỗi cái lỡ một lượt. `queue.md` không có dòng ghi nào trong ngày, ngày thứ bảy.
- Lời hứa quá hạn vẫn là 6. Hàng việc sửa sau thêm #1143, #1148, #1156; các việc cũ #1139, #1110, #1124, #1129, #1103, #1107 còn mở.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 12.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| #1153: nội dung Note Tuần cũ còn hiện sau khi máy chủ trả 404 hoặc 409 | Thư viện lấy dữ liệu (TanStack Query) giữ gì khi lần gọi lại bị lỗi | Tài liệu `useQuery`: https://tanstack.com/query/latest/docs/framework/react/reference/useQuery (tải được, 200); trang hướng dẫn Queries: https://tanstack.com/query/latest/docs/framework/react/guides/queries (tải được, 200) | Trang `useQuery` ghi `data` là dữ liệu của lần thành công gần nhất, và có cờ `isRefetchError` cho trường hợp "có lỗi nhưng vẫn còn dữ liệu để hiện". Tức là giữ dữ liệu cũ khi lỗi là hành vi mặc định. Hai trang **không** khuyên cách xoá dữ liệu cũ khi lỗi. **Áp dụng:** với màn hiện nội dung riêng tư, phải tự viết: máy chủ từ chối (401, 403, 404, 409) thì ẩn nội dung và xoá bản lưu tạm; kèm test cho từng mã. Thành S94 |
| #1149: test giao diện đỏ ngẫu nhiên | Playwright xếp loại test "flaky" thế nào, có khuyên gì | Tài liệu Playwright, "Retries": https://playwright.dev/docs/test-retries (tải được, 200) | Test đỏ lần đầu rồi xanh khi chạy lại được xếp là "flaky". Trang này **không** nhắc cờ bắt CI đỏ khi có test flaky, cũng không nhắc việc lưu trace ở lần chạy lại; hai điều này chưa xác minh, không ghi là có. **Áp dụng:** giữ cách đang làm ở #1149: tìm gốc, không tăng số lần chạy lại. Không thêm việc mới |
| #1135, #1152 thiếu phần rà quyền riêng tư | — | Không cần tra ngoài: luật có sẵn trong `AGENTS.md` mục 3 và cổng G8 của quy trình làm sản phẩm | Luật có nhưng chỉ Codex bắt, sau khi PR đã mở. Thành S93 |
| Merge queue cho repo tài khoản cá nhân; S83 | — | Hôm nay không tra lại | Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 12.12

Hai điều mới:

- "Không thêm trường dữ liệu mới" không có nghĩa là "không cần rà quyền riêng tư". Cả #1135 và #1152 tự miễn G8 với lý do này, trong khi code mới suy ra thông tin từ giờ sinh. Điều kiện phải là "có đọc hoặc suy ra từ dữ liệu sinh hay không", không phải "có thêm trường hay không".
- Dữ liệu lưu tạm trên máy người dùng là một đường rò: tắt tính năng hoặc rút quyền ở máy chủ chưa đủ nếu màn hình vẫn hiện bản cũ. Mỗi màn có nội dung riêng tư cần test "máy chủ từ chối thì màn hình ẩn".

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Quyền hotfix (R12) **hết hạn hết ngày 13.12**. Theo R12, phiên điều phối ghi một mục vào file việc chờ duyệt để owner quyết gia hạn hay không; máy không tự gia hạn.
- Tám ngày liền không có gì tới người dùng thật.
- 39 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO, ngày thứ mười).
- Sáu lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- Báo động #1146, #1157, #1141 cần chạy bù tác vụ hẹn giờ trên máy.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: lượt retro bắt đầu lúc 23:36, sau giờ dừng mở việc mới 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Sửa 3 lỗi P1 của #1153 và 2 lỗi P1 của #1152 (có lỗi quyền riêng tư), rồi đưa tới gộp | mục 2 | cả 5 "không" | AUTO | Mới. Việc kế hoạch 7 tuần |
| — | Rà 39 cảnh báo Dependabot, cái nghiêm trọng và 24 cái cao trước; sửa qua vòng thường | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ mười. Bảo vệ dữ liệu người dùng |
| S94 | Mỗi màn hiện nội dung riêng tư có test: máy chủ trả 401, 403, 404, 409 thì màn hình ẩn nội dung và xoá bản lưu tạm. Bắt đầu từ Note Tuần, rồi Daily và Hợp gu | mục 7 (tài liệu TanStack Query); #1153, #1149 | cả 5 "không" | AUTO | Mới |
| S93 | Kiểm đầu vào: PR đụng tới code đọc hoặc suy ra từ dữ liệu sinh mà body không có phần rà G8 (nguồn chính thức, ngày đọc, bảng dữ liệu) thì bị trả lại trước khi tốn lượt Codex | mục 4, mục 8; #1135, #1152 | cả 5 "không" | AUTO | Mới |
| — | Đưa #1158 (gốc của test đỏ ngẫu nhiên) tới gộp; đóng #1155 sau đó | mục 3 | cả 5 "không" | AUTO | Đang làm |
| — | Kế hoạch 7 tuần: đưa #1144, #1140, #1127, #1108 ra khỏi nháp tới gộp; mở việc tiếp cho các AC còn thiếu của #1116, #1118, #1119, #1121 | ghi chú của máy trong trạng thái ngày | cả 5 "không" | AUTO | Đang làm dở |
| S92 | Mỗi line nhận PR đỏ do máy mở trước việc mới | retro 11.12 | cả 5 "không" | AUTO | Chưa làm |
| S91 | Lệnh mở PR đo cỡ trên máy và từ chối khi vượt trần mà không có dòng ngoại lệ | retro 11.12; #1135 (4397 dòng) | cả 5 "không" | AUTO | Chưa làm. Làm chung với S89 |
| S90 + S76 | Trước mỗi lần đẩy, kể cả PR nháp và lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1145, #1153 (đỏ 7 lần) | cả 5 "không" | AUTO | **S76 ngày thứ mười một chưa làm** |
| — | Giảm lượt CI bị huỷ (72 hôm nay): xem có gom được các lần đồng bộ nhánh liền nhau thành một lần đẩy | mục 3 | cả 5 "không" | AUTO | Mới |
| — | Xem nguyên nhân #1146, #1157, #1141 và đóng sau khi lượt bù chạy | bản chụp | cả 5 "không" | AUTO | Chưa xem |
| — | Sửa các lỗi P2 còn mở: #1143, #1148, #1156, #1139, #1110, #1124, #1129, #1103, #1107 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Xem vì sao `collab-turn --report` còn in trần 1 cho làn kế hoạch sau #1112 | mục 2 | cả 5 "không" | AUTO | Ngày thứ ba |
| S85, S89, S88, S87, S86, S84, S83 | Như retro 06–11.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Các việc còn mở của retro 30.11–11.12 (S65–S82, #1101, #1079, #1084, #1077, #1064, #1070, #1063, #1045 mục 1, nhãn `area:`, autopilot ghi `queue.md`, đóng báo động cũ) | retro cũ | cả 5 "không" | AUTO | Còn mở |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
