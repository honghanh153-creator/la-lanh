# Nhìn lại vòng tự động Claude ⇄ Codex: 24.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại (bản 23.12 đã gộp hôm nay: #1390).

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 5 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1390, #1302), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 4 (chờ owner: #1378).
- Sự cố đang mở: #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 16/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 95/110 đã chạy thật (đã merge, Codex duyệt), 10 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **8 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L89).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 10/15, tuần 2 7/16, tuần 3 1/8, tuần 4 0/5, tuần 7 0/1; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:43; 1 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-24 khung retro, lấy lúc 23:36, integration d27fa25 · snapshot 7838b579dc1a

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-24.log`, `state/2026-12-24.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

Ngày thứ năm chạy nhiều line song song.

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 5 | Hôm qua 9, hôm kia 11 |
| PR đổi thứ người dùng sẽ thấy | 3 | #1344 (ngày chỉ đọc, cờ tắt), #1302 và #1392 (hai lô câu chữ). Chưa cái nào tới người dùng thật |
| PR test của kế hoạch | 1 | #1365 (báo cáo C4 được kiểm qua đường tạo báo cáo, #1337) |
| PR tài liệu | 1 | #1390 (bản nhìn lại 23.12) |
| PR sửa máy của vòng tự động | 0 | Hôm qua 4 |
| Việc kế hoạch 7 tuần | bản chụp: chọn 3 (#1343, #706, #1337), đạt 0, đóng 0 | Ngày thứ hai mươi bốn đạt 0 |
| Việc mới được mở | 1 issue | Việc sửa sau #1391 (từ #1302) |
| PR đang mở lúc 23:36 | 4 | 1 nháp (#975), 1 chờ owner (#1378), 1 chờ sửa (#1347), 1 chờ kiểm (#1385) |
| Hàng chờ trống | 0 phút | |

Codex: 16 lượt theo bản chụp. Trong đó 12 lượt review trên 6 PR (#1347: 4, #1344: 2, #1390: 2, #1392: 2, #1365: 1, #1302: 1), 1 lượt soát đêm, 1 lượt người giả. 2 lượt còn lại thuộc lô câu chữ 24.12; nguồn không tách được từng lượt.

Lỗi theo mức (đếm từ bảng trong kết luận Codex hôm nay): **không có P0. P1: 5** (#1347: 4, mỗi lượt một cái; #1344: 1). **P2: 7** (#1347: 4, #1344: 1, #1392: 1, #1302: 1 → mở #1391). Codex yêu cầu sửa 6 lượt: #1347 (4), #1344, #1392. Đồng ý 6 lượt.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa); bằng hôm qua. Bản vá 4 cái nghiêm trọng vẫn chờ lần phát hành tới.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| #1347 (biến thể Daily theo hoàn cảnh) | Mở 21.12, chưa gộp, ngày thứ tư. Hôm nay 4 lượt Codex, cả 4 yêu cầu sửa (12:57, 16:18, 22:37, 23:28); 5 lượt CI đỏ; máy dừng tự thử lại lúc 19:42 sau 3 vòng CI đỏ | Lượt 1: mở "Đọc đầy đủ" thì mất biến thể đã chọn. Lượt 2–4 cùng một họ lỗi: lựa chọn hoàn cảnh được ghi và xoá không đồng bộ, nên bấm chọn, bấm bỏ hoặc đổi trang **trong lúc việc ghi chưa xong** thì màn hình hiện khác với thứ đã lưu. Mỗi lượt vá một thứ tự, lượt sau Codex thử thứ tự khác. Lượt 4 Codex ghi thêm: bản rà "cùng loại lỗi" của PR bỏ sót ca đổi trang | Chưa. Còn 1 P1 (trang đọc đầy đủ không được báo khi lệnh xoá xong) |
| #1344 (ngày chỉ đọc) | Mở 21.12, gộp 10:59 hôm nay: khoảng 70 giờ, 3 lượt Codex | Lượt 2 (09:07): khi ô việc nhỏ đang gập, lỗi của nút dừng không hiện ra; thêm 1 P2 thiếu bằng chứng mức L | Đã gộp |
| Lô câu chữ #1302 | Mở 20.12, gộp 12:01 hôm nay: khoảng 100 giờ | Như retro 21–23.12: 3 ngày đầu đỏ CI vì thước đo độ rõ, ngày thứ tư kẹt vì CI bị huỷ mỗi khi integration đổi | Đã gộp; còn 1 P2 thiếu link Plan (#1391) |
| #1365 (test báo cáo C4) | Mở 22.12, gộp 08:16 hôm nay: khoảng 42 giờ, 1 lượt Codex đồng ý | Chờ Author check ở bản mới nhất qua hai đêm; không phải do chất lượng PR | Đã gộp |
| #1390 (bản nhìn lại 23.12) | 10 giờ, 2 lượt Codex đều đồng ý | Sau lượt duyệt đầu (07:15) integration đổi, PR đồng bộ lại, phải duyệt lại ở bản mới (09:33) | Đã gộp. Tốn thêm 1 lượt Codex |
| CI bị huỷ | 75 lượt bị huỷ trên 156 lượt | Mỗi PR gộp xong thì các PR khác đồng bộ và chạy lại | Chưa. Hàng đợi gộp PR (#1376) chưa có code chạy |
| #1385 (góc Nghỉ không phát việc nhỏ) | Mở 23.12, chưa có lượt Codex nào | Chờ PR khác; lúc 23:36 chưa có Author check ở bản mới nhất | Chưa |
| #1378 (ngân sách duyệt theo cỡ PR) | Chờ owner từ 09:08 ngày 23.12 | Như retro 23.12; P1 chưa sửa | Chưa |
| Việc sửa sau dồn lại | 334 issue `fix-forward` đang mở (hôm qua 333) | Mở 1, đóng 0 | Chưa |
| Codex đối soát 22:15 (#1353) | Còn mở, đêm thứ mười chín | Việc của Codex | Chưa |

CI: 156 lượt (hôm qua 192): 5 đỏ (cả 5 ở nhánh #1347), 75 bị huỷ, 76 xanh.

Log tick: 1606 dòng, không còn dòng "Not Found (HTTP 404)" nào (hôm qua 2005 dòng). Bản sửa #1387 giữ được qua một ngày đầy đủ. Có 1 dòng "error connecting to api.github.com" (lỗi mạng tạm thời, lượt sau chạy lại bình thường).

## 4. PR cần từ 3 vòng review

- **#1347** (biến thể Daily theo hoàn cảnh), 4 lượt, cả 4 yêu cầu sửa, đều trong hôm nay. Nguyên nhân gốc: lựa chọn của người dùng nằm ở ba chỗ (thứ đang hiện trên nút, bộ nhớ trong trang, kho lưu của trình duyệt) và việc ghi/xoá kho lưu chạy không đồng bộ. Hai màn (Trang chủ và trang đọc đầy đủ) cùng đọc lựa chọn ấy nhưng không được báo khi chỗ kia đổi. Test hiện có đều **đợi việc ghi xong rồi mới làm bước tiếp**, nên không bao giờ gặp ca "làm bước tiếp khi việc ghi còn dở". Cùng dạng với #1299 hôm qua (máy không tự sinh thứ tự), khác ở chỗ đây là thứ tự theo thời gian của việc không đồng bộ.
- **#1344** (ngày chỉ đọc), 3 lượt (1 hôm qua, 2 hôm nay), 2 lượt yêu cầu sửa. Nguyên nhân gốc như retro 22–23.12 (S112): trạng thái lỗi của một ô đang gập không được liệt kê trước khi code.

## 5. Điều tốt, có bằng chứng

- Hai PR nằm lâu nhất đã gộp: lô câu chữ #1302 (ngày thứ năm) và #1344.
- PR mở giảm từ 7 xuống 4; không còn PR nào xung đột với integration (hôm qua 2).
- Lô câu chữ 24.12 (#1392) gộp trong 3 giờ, 2 lượt Codex, CI không đỏ lần nào. So với #1302: 100 giờ.
- Lượt CI đỏ vẫn thấp: 5 (hôm kia 30), và chỉ ở một nhánh.
- Log tick sạch cả ngày sau #1387.
- Chỉ 1 issue sửa sau mới (hôm qua 6).
- Máy dừng đúng lúc: sau 3 vòng CI đỏ ở #1347 máy thôi tự thử lại thay vì đốt thêm lượt.

## 6. Điều chưa tốt

- Số việc đạt tiêu chí vẫn 0, ngày thứ hai mươi bốn; máy đếm theo nhãn cũng ghi đóng 0 việc kế hoạch.
- 5 PR gộp, ít nhất trong 5 ngày chạy nhiều line; không PR sửa máy nào.
- #1347 dùng 4 trong 12 lượt review của ngày mà chưa qua. Sau lượt 3 lẽ ra phải đổi cách test (đúng điều đã ghi ở mục 8 hôm qua), nhưng lượt 4 vẫn là vá từng ca.
- Thiếu link Plan hoặc khai sai mức vẫn lặp: #1302 (P2 → #1391), #1347 (khai M trong khi đổi hợp đồng API là L; thiếu link Plan; ảnh 390 chỉ nằm trên máy), #1344 (thiếu bằng chứng mức L). S106 chưa làm, ngày thứ sáu.
- 75 lượt CI bị huỷ, gần bằng số lượt xanh.
- Lời hứa quá hạn tăng từ 7 lên 8 (thêm L128).
- `collab-turn --report` vẫn in trần 1 cho mỗi làn.
- Không có phát hành; 4 cảnh báo bảo mật nghiêm trọng vẫn mở trên bản chạy thật.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10), ngày thứ ba liên tiếp.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 24.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| #1347: 3 lượt liền lộ lỗi "làm bước tiếp khi việc ghi còn dở" | Có cách để máy tự thử các thứ tự hoàn thành của việc không đồng bộ không | https://fast-check.dev/docs/advanced/race-conditions/ (tải đủ, 200; trang ghi cập nhật 17.12.2026) | Thư viện fast-check có `fc.scheduler()`, trang ghi là "thiết kế riêng để dò và test race condition". `scheduleFunction` bọc một hàm không đồng bộ: hàm chạy ngay nhưng kết quả chỉ trả về khi bộ lập lịch cho phép; `waitNext`, `waitFor`, `waitIdle` nhả từng việc (`waitAll` đã bị thay từ bản 4.2.0). `report()` in thứ tự các việc đã chạy. Trang **không nói** về việc rút gọn chuỗi gây lỗi, và chỉ có ví dụ với Jest (ghi là sửa được cho khung test khác); chưa xác minh với khung test của web trong repo. **Áp dụng (S115):** test cho việc nhớ hoàn cảnh: bọc lệnh ghi và xoá kho lưu bằng bộ lập lịch, để máy xen các thao tác "chọn, bỏ chọn, đổi trang, quay lại" vào giữa; điều phải luôn đúng là "cả hai màn hiện đúng thứ `readSituation()` trả về khi mọi việc đã xong". Repo chưa có fast-check (đã tìm trong các file khai báo thư viện, không thấy); thêm thư viện dev là việc của PR riêng, Codex duyệt. Nếu chưa thêm thư viện: tự viết lời hứa điều khiển bằng tay cho lệnh ghi/xoá và test đủ các điểm xen |
| 75 lượt CI bị huỷ; hàng đợi gộp PR (#1376) | Merge queue của GitHub dùng được cho repo công khai của tài khoản cá nhân không | Trang "managing a merge queue" trên docs.github.com: **không tải được (404)** | **Chưa xác minh**, lần thứ năm. Lượt hôm nay tra kèm lượt trên; từ mai không tra lại cho tới khi có người cần bật. Là cài đặt repo, không tự bật |
| #1344: lỗi không hiện khi ô đang gập | — | Không tra mới; đọc kết luận Codex | Như retro 22.12 (S112) |
| Thiếu link Plan, khai sai mức | — | Không tra mới | Như 19–23.12 (S106) |

## 8. Chống AI bị "rotten" — cập nhật 24.12

Một điều mới:

- Test nào cũng "đợi xong rồi mới làm bước tiếp" thì không bao giờ thấy lỗi của việc còn dở. Với code không đồng bộ, test phải giữ được việc ở trạng thái "đang chạy" và làm bước tiếp trong lúc đó (#1347).

Điều hôm qua ghi mà hôm nay chưa làm theo: tới lượt review thứ ba cùng họ lỗi thì đổi cách test, không vá thêm ca. #1347 đã sang lượt 4.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới. Một mục đang chờ owner từ 23.12, do Codex ghi:

- **#1378** (ngân sách lượt Codex theo số và cỡ PR): loại chi phí. Khuyến nghị: giữ trần 80 như hiện nay cho tới khi P1 của PR được sửa và Codex duyệt lại.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Số việc đạt tiêu chí 0; máy đếm đóng 0 việc kế hoạch hôm nay.
- #1347 đã 4 lượt yêu cầu sửa trong một ngày; nên đổi sang test xen việc đang dở (S115) trước khi xin lượt 5.
- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục vào file việc chờ duyệt, không tự gia hạn.
- 334 việc sửa sau đang mở; 35 cảnh báo bảo mật, 4 nghiêm trọng chờ phát hành.
- Tám lời hứa quá hạn (thêm L128).
- Tác vụ Codex đối soát 22:15 chưa chạy (#1353); việc của Codex.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh); tự xóa nhánh sau khi gộp; chế độ quyền của tác vụ hẹn giờ (S96).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S115 (mới) | Test xen việc đang dở cho phần nhớ hoàn cảnh: giữ lệnh ghi/xoá ở trạng thái đang chạy, xen chọn / bỏ chọn / đổi trang, kiểm hai màn hiện đúng thứ đã lưu | mục 4, mục 7 | cả 5 "không" (chỉ thêm test; thêm thư viện dev thì Codex duyệt) | AUTO | Mới. Thuộc phạm vi #1347, line đang giữ PR này làm; vào hàng đợi |
| S113 | Test theo trạng thái cho thẻ đã lưu | retro 23.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai |
| S112 | PR đổi cách đọc hoặc chuyển trạng thái có bảng "các cách có thể thiếu hoặc lỗi" và test từng dòng | retro 22.12; hôm nay thêm #1344, #1347 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba |
| S106 | PR mức M có link Plan ngay lúc mở; khai đúng mức khi đổi hợp đồng API | retro 19.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ sáu (3 PR hôm nay) |
| #1376 | Hàng đợi gộp PR | mục 3 | cả 5 "không" (bật thật là đổi cổng merge, mức L, Codex duyệt) | AUTO | Việc đã mở; chưa có code chạy |
| S114 | Lệnh gộp gặp lỗi 5xx thì thử lại một lần ở đúng head đã duyệt | retro 23.12 | cả 5 "không" | AUTO | Chưa làm |
| S105 + dọn | Không mở issue sửa sau mới khi góp ý đã có issue mở; gộp cái trùng, đóng cái đã sửa trong 334 issue | retro 19.12 | cả 5 "không" | AUTO | Chưa làm |
| S90 + S76 | Lô câu chữ chạy lệnh đo của CI trước khi mở PR | retro 02.12 trở đi | cả 5 "không" | AUTO | Một phần: lô 24.12 (#1392) không đỏ CI; bước đo trước khi mở PR chưa có trong mã |
| — | Tách báo động "PR bị yêu cầu sửa quá 30 phút" khỏi #1350; máy đếm "việc đạt tiêu chí" tính cả việc kế hoạch đóng trong ngày; `--report` in đúng trần làn | retro 21–22.12 | cả 5 "không" | AUTO | Chưa làm / một phần |
| S110, S109, S96, S103, S100, S99, S91, S97, S98, S92, S93, S95 | Như retro 16–23.12 | retro 11–23.12 | cả 5 "không" | AUTO | Chưa làm |
| L105, L114, L115, L119, L122, L126, L128, L89 | Tám lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Đang làm |
| #1378 | Ngân sách lượt Codex theo cỡ PR | — | Q5 "có" (chi phí) | CẦN OWNER | Chờ owner; xem mục 9 |

Đã xong so với retro 23.12: lô câu chữ #1302, #1344, bản nhìn lại 23.12 (#1390); hai PR xung đột đã hết xung đột.

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do: làn quy trình còn 1 PR mở chưa gộp (#1378, chờ owner, khác phạm vi với các giải pháp trên), đúng mức một PR quy trình cùng lúc; R7 tạm dừng việc quy trình mới không khẩn cấp. S115 thuộc PR #1347 đang do line khác giữ (R10: mỗi PR một phiên sửa). Các mục trên đã ghi vào hàng đợi autopilot theo thứ tự.

Điều này đã lặp ba ngày: chừng nào #1378 còn chờ owner thì lượt retro không tự làm được giải pháp quy trình nào. Ghi ở đây để phiên điều phối biết; lượt retro không tự đổi luật.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 (issue tìm theo chữ "plan" là #1360, một issue sự cố, không phải plan của ngày).
