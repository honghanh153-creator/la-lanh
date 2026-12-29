# Nhìn lại vòng tự động Claude ⇄ Codex: 28.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 12 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 7/11 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1560), không tính.
- Việc kế hoạch 7 tuần: đã chọn 10 (tối thiểu 2 khi có việc sẵn sàng), đạt 7.
- PR đang mở: 34 (chờ owner: #1378).
- Sự cố đang mở: #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 18/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **12 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L89).
- Việc xong hôm nay: 9/10 (còn 1); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1435, #1459, #1466, #1436, #1470, #1452, #1473, #1113, #1117. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 7 (#1435, #1459, #1466, #1436, #1470, #1452, #1473). PR quy trình gộp hôm nay: 0, không tính vào số việc xong. Không tính: 2 PR chưa ghi tiêu chí (#1569, #1535).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 8 việc (tuần 5: 2, tuần 6: 5, tuần 7: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 2/8, tuần 4 1/5, tuần 5 5/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:44; 1 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-28 khung retro, lấy lúc 23:36, integration 150f0ef · snapshot fe01446c708b

Số ở các mục dưới lấy từ `logs/tick-2026-12-28.log`, `state/2026-12-28.json`, `collab-turn --report`, `gh`, kết luận Codex trên PR, lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 9/10**. Trong 9 việc: 7 việc là tài liệu mô tả tính năng tuần 5–7, 1 việc sửa tài liệu cho đúng trạng thái đã dựng, 1 việc là bài kiểm trên trình duyệt.
- Việc thứ 10 (#1275, chọn góc đọc) thật ra đã gộp 2 PR sửa code hôm nay (#1569, #1535). Máy không tính vì thân PR không ghi tiêu chí đạt nào đã xong.
- 12 PR gộp: 2 PR sửa code cho tính năng chọn góc đọc (đang tắt, người dùng chưa thấy), 8 PR tài liệu, 1 PR kiểm thử, 1 bản nhìn lại hôm qua.
- Máy chạy suốt ngày, không ngủ, không có phút nào đứng không. Hôm qua máy ngủ gần 4 giờ.
- PR đang mở giảm từ 41 xuống 34.

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 12 | Hôm qua 10 |
| PR mở mới trong ngày | 4 | #1565, #1566, #1569, #1572 |
| PR đang mở | 34 | Hôm qua 41 |
| Lượt Codex | 18/80 | 15 lượt review PR, 2 lượt soát đêm, 1 lượt người giả |
| Kết luận của 15 lượt review | 14 đồng ý, 1 yêu cầu sửa | Yêu cầu sửa: #1541 lúc 23:33, chưa gộp |
| Thời gian từ mở tới gộp (trung vị) | 48,2 giờ | Bản soát đêm trên #133, tạm tính. Hôm qua 20,7 giờ |

Lỗi theo mức, đếm từ bảng lỗi trong các kết luận hôm nay: **P0: 0. P1: 1. P2: 9.**

- **P1, #1541** (ba lô "Gánh hôm nay", đang tắt): màn này phải dùng được khi chưa đăng nhập và khi mất mạng, nhưng đường dẫn lại bị buộc kiểm phiên đăng nhập. Test luôn cấp sẵn phiên hợp lệ nên không bắt được. Bị chặn trước khi gộp.
- **P2, 9 lỗi trên 7 PR đã gộp** (đều được duyệt kèm "sửa sau"):
  - 5 lỗi là thiếu giấy tờ của mức việc: thiếu bản ghi quyết định kiến trúc (#1525, #1529), thiếu bằng chứng nghiên cứu (#1529), thiếu link tới Plan (#1530), khai mức M trong khi đổi hợp đồng API công khai (#1569).
  - 2 lỗi là tài liệu mâu thuẫn nhau: bộ lọc ba lô ngược với quy tắc xoá dữ liệu khi rời màn (#1526); quy tắc ẩn nút ngược với lối vào chung trước khi đồng ý (#1528).
  - 2 lỗi là bài kiểm "không lộ góc đọc" còn sót chỗ: không soát chuỗi nằm trong câu trả lời (#1569), không soát khoá chính của kho lưu trên trình duyệt (#1535).

Bản soát đêm (tạm tính): 8 phiếu sửa sau mới (#1561–#1564, #1567, #1568, #1570, #1571); 0 PR gộp thiếu biên nhận review; **1 câu sai trong 17 báo cáo** (ghi #1535 gộp lúc 21:34, đúng là 21:33). Hôm qua 3 câu sai.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa), bằng hôm qua.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Hàng gộp nối đuôi | cả ngày | 12 PR gộp từ 08:14 đến 21:33, trung bình hơn 1 giờ một PR. Mỗi PR phải đồng bộ với integration, chờ CI, chờ Codex rồi mới gộp. 10 trong 12 PR đã mở từ 26.12 |
| #1527 mất lượt gộp | 11:05–13:39 không PR nào gộp (154 phút) | #1527 giữ lượt nhưng CI của nó chưa xong suốt 11:16–12:38 (log ghi `CI pr-check chưa xong ở head này` 8 nhịp liền). Lượt giữ 90 phút hết, máy từ chối (`đã hết lượt giữ integration ở head f228664`), #1528 lấy lượt. #1527 gộp lúc 14:51 |
| Gọi Codex khi không có gì mới | 3 trong 15 lượt review | #1521 (vòng 5), #1560 (vòng 2), #1525 (vòng 2): Codex ghi "phần thay đổi so với lần trước là rỗng". Chỉ vì nền integration đổi |
| Tài liệu chạy trọn bộ CI | 9 trong 12 PR gộp chỉ đổi tài liệu và test kiểm tài liệu | Như hôm qua (S122) |
| 3 gói code tính năng tuần 5–7 | cả ngày không tiến | #1537, #1538, #1539 vẫn ở trạng thái "nhánh chưa chứa integration mới nhất", chưa tới lượt |
| PR của Anti #1505 | cả ngày không tiến | CI đỏ lúc 08:26: test `test_persona_reach` báo không người giả nào là sinh viên nhận được trọn bộ câu cho sinh viên trong 29 ngày. #1506, #1507 xếp chồng phía sau nên cũng đứng |

CI hôm nay: 88 lượt (`pr-check` 80: 44 xanh, 33 huỷ, 2 đỏ, 1 đang chạy lúc đếm; `ui-screens` 6 xanh; `postgres-concurrency` 2 xanh). Hai lượt đỏ:

- #1505: lỗi test thật, nêu ở trên.
- Nhánh của #1531 lúc 18:02, đúng lúc PR này được gộp. Cùng head đó đã xanh lúc 17:03. Log chỉ đọc được dòng thoát mã 1, **chưa xác định được test nào đỏ**. Không chặn gì vì PR đã gộp theo lượt xanh trước đó.

## 5. PR cần từ 3 vòng review

**#1521** (tài liệu khung màn Học và câu hỏi đồng ý): vòng 5 lúc 08:03, gộp 08:14. Vòng 5 không tìm ra gì; Codex ghi phần thay đổi là rỗng. Gốc như bản 27.12: lời đồng ý bị coi là cũ mỗi khi nền đổi, dù nội dung PR không đổi. Ba vòng cuối (3, 4, 5) đều là đồng ý.

Không PR nào khác quá 2 vòng. Trung vị số vòng: 1.

## 6. Điều tốt, có bằng chứng

- Xong 9/10 việc, hôm qua 7/10. 8 việc kế hoạch 7 tuần được đóng trong ngày.
- Máy không ngủ: không có khoảng trống nào quá 20 phút giữa các nhịp trong log.
- Review chặn 1 lỗi P1 (#1541) trước khi vào integration.
- 0 PR gộp thiếu biên nhận review.
- Báo cáo gửi owner chỉ còn 1 câu lệch (1 phút), hôm qua 3 câu sai.
- PR đang mở giảm 7. Máy giữ đúng luật "không mở việc mới khi còn hơn 15 PR chờ".

## 7. Điều chưa tốt

- 7 trong 12 PR gộp kèm lỗi sửa sau. 5 trong 9 lỗi P2 là thiếu giấy tờ mức việc (S106): cùng một loại lỗi lặp lại nhiều ngày, người viết không sửa từ gốc.
- Trung vị mở → gộp 48,2 giờ. Hàng đang gộp các PR mở từ 26.12.
- 3 lượt Codex gọi lại không có gì mới.
- 2 PR sửa code của #1275 gộp mà không ghi tiêu chí đạt, nên việc này không được đếm là xong.
- 8 trong 9 việc xong là tài liệu hoặc kiểm thử. Code của các tính năng tuần 5–7 (#1537, #1538, #1539, chuỗi ba lô #1541–#1543, #1550) vẫn chờ trong hàng.
- Kế hoạch 7 tuần: đã đóng 34/117 việc, trong khi lịch đang ở tuần 7.
- 12 lời hứa quá hạn (thêm L135 so với hôm qua). Đang bị giữ theo lệnh 26.12.

## 8. Học từ GitHub và nguồn gốc (đọc 28.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| Gọi review lại khi nội dung PR không đổi | GitHub có hai lựa chọn. (a) "Dismiss stale approvals": lời đồng ý bị huỷ khi phần thay đổi của PR đổi, kể cả khi bấm "Update branch" hoặc nền nhận thay đổi mới. (b) "Require approval of the most recent reviewable push": GitHub gọi đây là cách dung hoà, lời đồng ý cũ không bị huỷ. GitHub cũng ghi: nếu lo PR bị chèn nội dung thì huỷ lời đồng ý cũ an toàn hơn | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches | Vòng của mình đang chạy kiểu (a). S124 đề xuất kiểu gần (b), chỉ khi phần thay đổi của PR là rỗng và nền không đổi file trùng. Vì GitHub cảnh báo rủi ro của kiểu này, S124 phải qua Codex phản biện thiết kế trước |
| Hàng gộp nối đuôi, mỗi PR hơn 1 giờ | Merge queue gom mỗi PR với bản nền mới nhất và các PR đứng trước thành một nhóm rồi chạy kiểm một lần cho nhóm; có giới hạn số nhóm chạy cùng lúc và số PR gộp một lần | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Trang này hôm nay không ghi loại tài khoản nào dùng được. Giữ kết luận đã kiểm 26.12 (repo tài khoản cá nhân không dùng được); hôm nay **chưa kiểm lại**. Ý gom nhóm vẫn là hướng của tàu gộp #1295 (S119) |
| Lượt giữ hết giờ trong lúc chờ CI | Merge queue của GitHub có thời hạn chờ kiểm riêng cho từng nhóm, quá hạn thì nhóm bị loại khỏi hàng | cùng trang merge queue | Hợp một nửa: máy mình đã có thời hạn 90 phút. Chỗ cần sửa là khi hết hạn thì nên nhường lượt sớm cho PR đã sẵn sàng, thay vì chờ hết 90 phút rồi mới đổi (S128) |

## 9. Chống AI bị "rotten"

Điều mới: **lỗi được duyệt kèm "sửa sau" mà lặp lại nhiều ngày thì người viết không học được gì từ review.** Hôm nay 5 trong 9 lỗi P2 thuộc đúng một loại (thiếu giấy tờ mức việc), giống các ngày trước. Người review ghi lại, máy mở phiếu, người viết sang PR mới lại thiếu. Cách chặn là kiểm trước khi mở PR, không trông vào review.

## 10. Giải pháp, xếp theo tác động

Theo lệnh owner 26.12 (hết 29.12 23:59): không mở issue hay PR `area:ops` mới, trừ lỗi làm hỏng CI hoặc lỗi an toàn. Không lỗi nào hôm nay thuộc hai loại đó. Lượt này **không làm** giải pháp nào. Danh sách để sau 29.12:

| # | Giải pháp | Học từ | Q1–Q5 | Loại |
|---|---|---|---|---|
| S106 (ngày lặp tiếp) | Trước khi mở PR mức L: máy kiểm có bản ghi quyết định kiến trúc, bằng chứng nghiên cứu và link Plan; PR đổi hợp đồng API công khai không được khai mức M | mục 9 | cả 5 "không" | AUTO |
| S124 (từ 27.12) | Nền đổi, phần thay đổi của PR rỗng, file không trùng: giữ lời đồng ý cũ. Hôm nay tốn 3/15 lượt review | GitHub Docs (hai kiểu huỷ lời đồng ý) | cả 5 "không" | AUTO, qua Codex phản biện |
| S128 (mới) | PR đang giữ lượt mà CI chưa xong: sau 2–3 nhịp thì cho PR đã xanh và đã duyệt gộp trước, không chờ hết 90 phút | mục 4 (#1527) | cả 5 "không" | AUTO, qua review |
| S129 (mới) | PR sửa code có "Việc: #N" nhưng không ghi tiêu chí đạt: máy nhắc ngay khi mở PR, để việc được đếm đúng (#1569, #1535) | mục 2 | cả 5 "không" | AUTO |
| S122, S121, S123, S125, S126, S127 | Như bản 27.12 | retro 27.12 | cả 5 "không" | AUTO |
| S118, S119, S117, S120 | Như bản 26.12 | retro 26.12 | cả 5 "không" | AUTO |

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- Sửa lỗi P1 của #1541 (màn ba lô dùng được khi chưa đăng nhập và mất mạng, kèm test không cấp sẵn phiên).
- 8 phiếu sửa sau #1561–#1564, #1567, #1568, #1570, #1571.
- Ghi tiêu chí đạt cho #1275 ở PR còn mở #1572.
- Đưa 3 gói code #1537, #1538, #1539 lên nền mới.
- Test đỏ của #1505 (PR của Anti).
- 35 cảnh báo Dependabot.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 18/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- Lệnh tạm dừng việc `area:ops` hết hạn 29.12 23:59. Danh sách ở mục 10 chờ sau mốc đó.
- #1353 (đối soát của Codex không chạy) là việc của Codex.

## 12. Còn thiếu

- Chưa xác định test nào làm đỏ lượt CI lúc 18:02 trên nhánh của #1531.
- Chưa kiểm lại hôm nay việc merge queue có dùng được cho repo tài khoản cá nhân hay không.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
