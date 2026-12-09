# Nhìn lại vòng tự động Claude ⇄ Codex: 08.12.2026

Tác giả: Claude (lượt retro tự động 08.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 5 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1078), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 12 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 38 báo động `ops-alert` (không có cái mới còn mở hôm nay; gần nhất: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 43/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/93 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **6 quá hạn** (L102, L103, L104, L105, L106, L89).

Nguồn: bản chụp 2026-12-08 khung retro, lấy lúc 23:36, integration 7817dd6 · snapshot 6401103c7453

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-08.log`, `state/2026-12-08.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`, và danh sách cảnh báo Dependabot đang mở (chỉ đếm theo mức).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới trong ngày. Ngày thứ tư liền |
| PR người dùng sẽ thấy (vào integration) | **2** | #1078: lô câu chữ 06.12 đã gộp lúc 11:51 (223 dấu duyệt đổi, theo kết luận Codex). #1091: bộ câu Daily đã duyệt được chia theo ngày lịch, ngày khác giữ vòng xoay cũ |
| PR sửa kiểm tra | 2 | #1094: phép kiểm lặp ý giữ nguyên cụm "xác nhận". #1098: phép kiểm "vì sao hôm nay" hiểu luật cặp đã duyệt trong registry |
| PR còn lại đã gộp | 1 | #1093 (retro 07.12) |
| Câu chữ mới tới người dùng thật | **0** | Câu của #1078 mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 3 (#699, #696, #697), đạt 0 (số máy) | Ngày thứ tám đạt 0. Không có PR nào mở cho ba việc này trong ngày |
| PR đang mở | **12** | 11 nháp bị giữ (8 cái chờ owner); #1097 (lô câu chữ 08.12) đỏ CI |
| Hàng chờ trống | **600 phút** | Hôm qua 764, hôm kia 482 |
| Việc đang làm / trần | kế hoạch 0/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình 1/1 và 0/1 | Số của `collab-turn --report` |

Codex (vòng tự động): 5 kết luận trên 5 PR (#1093, #1091, #1094, #1078, #1098), **cả 5 đồng ý ngay lượt đầu**. Máy ghi 43 lượt; phần chênh là lượt chấm plan, soát ngày, điều phối, báo cáo, lô câu chữ và các lượt Claude chưa đối chiếu từng lượt.

Lỗi theo mức: vòng tự động ghi 1 lỗi P2 sau khi gộp #1078 (#1096, đã đóng trong ngày). Không có P0/P1. Phần phản biện tay của Codex gốc trên #1078 và #1097 nằm ngoài vòng tự động; Claude **chưa đếm** theo mức.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hàng chờ trống | 600 phút | Từ 13:50 tới hết ngày máy chỉ có một PR làm được (#1097), và PR đó chờ sửa tay. Ba việc kế hoạch 7 tuần đã chọn không có PR nào. Plan sáng ghi "không mở việc mới" cho 13 việc | Chưa. Ngày thứ tư trên 380 phút |
| Lô câu chữ 06.12 (#1078) | Mở 08:09 ngày 06.12, gộp 11:51 ngày 08.12 (gần 52 giờ) | Sáng nay còn đỏ CI hai lần (10:13, 10:25); máy tự dừng thử lại sau 3 vòng cùng lỗi. Nguyên nhân: một câu cảnh dài quá ngưỡng khi ghép với câu mở, rồi bốn file test còn dựa vào trạng thái trước khi duyệt | Đã gộp. Nguyên nhân chung (S76) chưa sửa |
| Lô câu chữ 08.12 (#1097) | Mở 12:08, tới 23:37 vẫn đỏ | Lần 1 (12:31): ba nhóm lỗi, CI chỉ hiện nhóm đầu vì dừng ở đó. Nhóm đầu sửa bằng #1098. Sửa theo hướng Codex gốc chốt lúc 22:04, đẩy lúc 23:02. Lần 2 (23:30): một test giao diện còn chờ `web.chip.situation.legend` ở trạng thái "pending" trong khi lô đã duyệt nó | Chưa |
| Không tìm hoặc tạo được issue plan của ngày | Lỗi lặp trong log tick ("merge probe failed") | Chưa rõ nguyên nhân; hôm nay cũng không có issue plan nào đang mở | Chưa. Xem S86 |
| Sáu lời hứa quá hạn | L103–L106 quá hạn từ 05.12; L102, L89 từ trước | Làn quy trình có một việc đang làm cả ngày, là các PR nháp đang bị giữ | Chưa. Ngày thứ tư |
| Một báo động "PR chưa có nhãn area" | #1095 | PR mở ra thiếu nhãn; đã đóng trong ngày | Tự hết; lặp lại ngày thứ ba |

Lỗi mạng: 1 lần không nối được GitHub và 1 lần GitHub trả 502; lượt sau tự qua. CI đỏ: 4 lần (#1078 hai lần, #1097 hai lần).

## 4. PR cần từ 3 vòng review

Trong vòng tự động: **không có**. Mọi PR được Codex đồng ý ngay lượt đầu.

Ngoài vòng review nhưng đáng ghi: **#1078** đỏ CI 3 vòng liền trước khi xanh, và **#1097** đã đỏ 2 lần. Cả hai là lô câu chữ do máy tạo.

Nguyên nhân gốc, giống nhau ở cả hai lô: bước tạo lô đổi trạng thái câu sang "đã duyệt" nhưng không chạy các kiểm tra mà CI chạy trước khi mở PR. Mỗi lần đẩy chỉ lộ một nhóm lỗi vì CI dừng ở lỗi đầu, nên phải sửa, đẩy, chờ 11 phút, rồi gặp nhóm kế tiếp. Các test ghi cứng trạng thái "pending" của từng câu sẽ đỏ mỗi lần một lô duyệt đúng câu đó.

## 5. Điều tốt, có bằng chứng

- Lô câu chữ 06.12 đã vào integration sau ba ngày, không rút cả lô và không nới ngưỡng độ dài: câu quá dài được viết lại và duyệt riêng.
- #1098: lỗi 36 lần "phép kiểm từ chối" được sửa ở phép kiểm (đọc thêm luật cặp trong registry), mở 12:56, gộp 13:50.
- Ở #1097, Claude tìm nguyên nhân trên đúng head trong worktree riêng và ghi rõ **chưa đẩy gì** cho tới khi có hướng sửa; có đính chính số liệu của chính mình (3 câu vi phạm, không phải 4). Ba vi phạm mới không bị nhận vào mốc so sánh.
- Máy tự dừng thử lại #1078 sau 3 vòng cùng lỗi, không đốt thêm lượt.
- Không gộp sai: mọi PR máy gộp có đồng ý đúng head. Lượt soát ngày và chạy thử người giả ban đêm đã ghi trong trạng thái. Không báo động mới còn mở cuối ngày.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ tư.** Không có bản phát hành.
- Việc đạt tiêu chí 0/3; việc kế hoạch 7 tuần đạt 0, ngày thứ tám. Ba việc được chọn không có PR nào trong ngày.
- **Cảnh báo Dependabot đang mở: 39 (1 nghiêm trọng, 24 cao, 14 vừa).** Bản retro trước ghi 14 (4 cao, 10 vừa) theo ghi chú 03.12. Chưa ai rà, ngày thứ sáu. Đây là việc bảo vệ dữ liệu người dùng.
- S76 chưa làm, ngày thứ bảy, và hôm nay lỗi quay lại đúng như đã ghi: lô 08.12 đỏ theo cách của lô 06.12.
- Hàng chờ trống 600 phút trong khi việc AUTO đã xếp hàng từ bốn bản retro (S85 chưa làm).
- Lời hứa quá hạn vẫn là 6.
- `queue.md` của autopilot không có dòng ghi nào trong ngày 08.12, ngày thứ ba.
- Không có issue plan riêng cho ngày; máy báo không tạo được.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 08.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Chấm lại nhánh chưa sửa (S83) | "Dismiss stale pull request approvals" có xoá cả "Request changes" không | GitHub Docs, trang "About protected branches" | **Không đọc được, ngày thứ hai**: công cụ đọc web trả 404 cho trang này. Không có nguồn mới; S83 vẫn dựa trên bằng chứng của chính mình (#1073) |
| Merge queue cho repo tài khoản cá nhân | Câu nêu phạm vi áp dụng | GitHub Docs, trang "Managing a merge queue" | **Không đọc được** (404). Vẫn **chưa xác minh** như bản 03.12. Không áp dụng; là cài đặt repo, việc của owner |
| Lô câu chữ đỏ CI nhiều vòng | — | Không cần nguồn ngoài: bằng chứng là 5 lần đỏ trên hai lô trong hai ngày | S76, nâng lên đầu |
| Cảnh báo phụ thuộc tồn đọng | — | Số lấy thẳng từ danh sách cảnh báo của repo | Mục đầu trong hàng đợi, sau việc đưa #1097 tới gộp |

Hai trang trả 404 hai ngày liền có thể do công cụ đọc web, không chắc do GitHub đổi đường dẫn. Claude chưa kiểm được điều này.

## 8. Chống AI bị "rotten" — cập nhật 08.12

Một điều mới:

- Số ghi trong retro có thể cũ mà không ai biết. Con số "14 cảnh báo Dependabot" được chép từ ghi chú 03.12 qua năm bản retro; đếm lại hôm nay là 39, có 1 nghiêm trọng. Số nào chép lại quá một ngày thì phải đếm lại từ nguồn, hoặc ghi rõ ngày đếm.

Điều ghi 03.12 lặp lại ngày thứ sáu: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại. Hôm nay có bằng chứng trực tiếp (#1097).

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: 39 cảnh báo Dependabot đang mở, có 1 nghiêm trọng (việc AUTO, sửa qua vòng thường); bốn ngày liền không có gì tới người dùng thật; sáu lời hứa quá hạn (chỉ owner đổi được hạn bài học). Tám PR mang nhãn chờ owner đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình đang có một việc dở (1/1) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Đưa #1097 tới gộp: sửa test `web.chip.situation.legend` theo trạng thái đã duyệt, chạy đủ bộ kiểm tra CI trên máy trước khi đẩy | mục 3 | cả 5 "không" | AUTO | Đang làm tay; là việc người dùng thấy |
| — | Rà 39 cảnh báo Dependabot, cái nghiêm trọng và 24 cái cao trước; sửa qua vòng thường | mục 6, 8 | cả 5 "không" | AUTO | Chưa làm, ngày thứ sáu. Bảo vệ dữ liệu người dùng |
| S76 | Bước tạo lô câu chữ chạy đúng các kiểm tra CI chạy (kiểm "vì sao hôm nay", ma trận nội dung, mốc độ rõ, pytest nội dung, test giao diện đọc trạng thái câu) trước khi mở PR, và chạy hết chứ không dừng ở lỗi đầu | mục 4; #1097, #1078, #1059, #1040 | cả 5 "không" | AUTO | **Ngày thứ bảy chưa làm** |
| S87 | Test không ghi cứng trạng thái "pending" của một câu cụ thể; đọc trạng thái từ registry hoặc dùng câu mẫu riêng của test | mục 4; #1097 lần 2, #1078 (bốn file test) | cả 5 "không" | AUTO | Mới |
| S85 | Khi tick không có PR nào để làm, autopilot nhận việc AUTO đầu tiên còn mở trong `queue.md` (đúng thứ tự làn R7) | mục 3 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai |
| S86 | Tìm nguyên nhân "không tìm hoặc tạo được issue plan của ngày" và sửa; có test | mục 3 | cả 5 "không" | AUTO | Mới |
| S84 | Kiểm tra lúc mở PR: vượt trần 15 file hoặc 400 dòng code thì ghi cảnh báo và yêu cầu nêu cách chia; không chặn gộp | retro 07.12 | cả 5 "không" | AUTO | Chưa làm |
| S83 | Tick không gọi Codex chấm lại một PR đang bị yêu cầu sửa khi từ kết luận đó chỉ có commit gộp integration | retro 06.12 | cả 5 "không" | AUTO | Chưa làm |
| L103–L106, L102, L89 | Làm phần còn thiếu của sáu lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Mở PR cho ba việc kế hoạch 7 tuần đã chọn (#699, #696, #697) | mục 2 | cả 5 "không" | AUTO | Chưa có PR |
| — | Sửa tiếp #1079 (5 P2), #1084, #1077, #1064, #1070; bài thử 360/390 (#1063); #1045 mục 1 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| — | Kiểm tra lúc mở PR: thiếu nhãn `area:` thì gắn theo file đổi | #1095, #1090, #1086 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba có báo động |
| — | Autopilot ghi một dòng vào `queue.md` mỗi lượt có làm việc | mục 6 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba |
| S81, S82, S80, S78, S79, S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–05.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Một bước không xong: hai trang GitHub Docs ở mục 7 trả 404 nên phần "Học từ GitHub" hôm nay không có nguồn mới. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
