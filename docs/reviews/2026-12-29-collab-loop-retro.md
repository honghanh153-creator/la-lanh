# Nhìn lại vòng tự động Claude ⇄ Codex: 29.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 9 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 1/10 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1573, #1409), không tính.
- Việc kế hoạch 7 tuần: đã chọn 9 (tối thiểu 2 khi có việc sẵn sàng), đạt 1.
- PR đang mở: 34 (chờ owner: #1378).
- Sự cố đang mở: #1583 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-29 (từ 29/12 14:28); #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 24/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **13 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L136, L89).
- Việc xong hôm nay: 4/10 (còn 6); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1276, #689, #1424, #1277. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 1 (#1424). PR quy trình gộp hôm nay: 0, không tính vào số việc xong. Không tính: 2 PR chưa ghi tiêu chí (#1544, #1572).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 1 việc (tuần 5: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 2/8, tuần 4 1/5, tuần 5 6/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:48; 1 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-29 khung retro, lấy lúc 23:36, integration 5bb4cb0 · snapshot 49b1bb1d0c3e

Số ở các mục dưới lấy từ `logs/tick-2026-12-29.log`, `state/2026-12-29.json`, `gh`, kết luận Codex trên PR, lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 4/10**. Hôm qua 9/10.
- Khác hôm qua ở chỗ: hôm nay gộp code tính năng thật, không phải tài liệu. Ba lô "Gánh hôm nay" đã vào đủ 3 phần (#1541, #1542, #1543) và Trang chủ gọn đọc được ở chữ 200% (#1566). Tất cả còn tắt, người dùng chưa thấy.
- 9 PR gộp: 4 PR tính năng, 4 PR đo trên người giả, 1 bản nhìn lại hôm qua.
- Review hôm nay chặn 8 lỗi nặng trước khi vào integration; 6 trong số đó là lỗi quyền riêng tư của ba lô (dữ liệu có thể còn lại hoặc quay lại sau khi người dùng xoá).
- Chậm vì hàng gộp: mỗi PR mất khoảng 1 giờ từ lúc tới lượt tới lúc gộp, và có hai quãng dài không gộp được PR nào (mục 4).

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 9 | Hôm qua 12 |
| PR mở mới trong ngày | 8 | #1574, #1576, #1578, #1579, #1581, #1582, #1586, #1588 |
| PR đang mở | 34 | Bằng hôm qua |
| Lượt Codex | 24/80 | 16 kết luận review đọc được trên PR; còn lại là soát đêm, người giả và lượt khác |
| Kết luận của 16 lượt review | 9 đồng ý, 7 yêu cầu sửa | Hôm qua 14 đồng ý, 1 yêu cầu sửa |
| Thời gian từ mở tới gộp (trung vị, 9 PR) | khoảng 64 giờ | Tự tính từ `gh`. Hôm qua 48,2 giờ |

Lỗi theo mức, đếm từ bảng lỗi trong 16 kết luận: **P0: 0. P1: 8. P2: 15.**

- **P1, 8 lỗi, đều bị chặn trước khi gộp:**
  - #1542 (ảnh Hóa đơn của ba lô), 2 lỗi: lệnh lưu ảnh đang chờ vẫn chạy tiếp sau khi người dùng bấm Che nhanh hoặc xoá dữ liệu; thiếu bằng chứng quyền riêng tư bắt buộc của mức L. Đã sửa, gộp 11:44.
  - #1543 (Ghim chuyện đang lo), 4 lỗi qua 3 vòng: xoá lịch sử hoặc hồ sơ ở màn khác không xoá ghim; thao tác ghim đang chờ ghi lại dữ liệu sau khi đã xoá; kết quả đọc về muộn vẫn được dùng sau khi đặt lại; đọc lỗi bị coi là "không có ghim" nên màn nói không còn lưu gì trong khi vẫn còn. Đã sửa, gộp 19:44.
  - #1566 (Trang chủ gọn): ở chữ 200% trên màn 360, nút Nghỉ bị đẩy xuống dưới màn đầu. Đã sửa, gộp 20:56.
  - #1550 (ba lô, chưa gộp): ở màn báo lỗi, lối "nghỉ" dẫn tới trang bắt buộc có phiên đăng nhập, nên người chưa đăng nhập hoặc mất mạng không thoát được. Cùng loại với lỗi P1 của #1541 hôm qua.
- **P2, 15 lỗi:**
  - 8 lỗi ở bộ đo người giả (#1544, #1546, #1565, #1572), 2 lỗi mỗi PR: bộ so sánh chấp nhận hai lần chạy khác nội dung chỉ vì cùng mã bản dựng; chấp nhận thiếu người đã đăng ký; kiểm câu trích sai với nội dung thật trên thẻ; bỏ qua lỗi HTTP. Cả 4 PR đã gộp kèm "sửa sau".
  - 4 lỗi ở #1543: 1 lỗi đọc hỏng bị coi là rỗng, 1 lỗi test chưa chạy tới nhánh cần kiểm, 2 lỗi Codex tự ghi là vòng review trước đã bỏ sót chỗ cùng loại.
  - 3 lỗi ở #1588 (chưa gộp): câu đáp đoán hoàn cảnh người dùng không chọn; thiếu link Plan; thiếu ảnh màn 390.
  - Trong 15 lỗi có 2 lỗi thiếu link Plan của mức M (#1572, #1588): vẫn là loại S106.

Bản soát đêm (tạm tính, đăng 23:03 trên #133): 5 phiếu sửa sau mới (#1577, #1580, #1584, #1585, #1587); 0/9 PR gộp thiếu biên nhận review; **2 câu sai trong 13 báo cáo**, cả hai ở báo cáo 14:00 ("không có phiên Codex nào chạy trong 36 giờ" trong khi Codex đã đăng review lúc 12:38 cùng ngày; "các tác vụ hẹn giờ đều chạy xong" trong khi lượt 13:48 chưa xong). Hôm qua 1 câu sai.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa), bằng hôm qua.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Mỗi PR khoảng 1 giờ từ lúc tới lượt tới lúc gộp | cả ngày | 9 PR gộp từ 08:11 đến 20:56. Lượt giữ được đặt rồi PR gộp sau 62–73 phút ở 8 trong 9 lần. Lượt `pr-check` xanh mất trung vị 43 phút; cộng đồng bộ nền và chờ Codex |
| 12:50–15:09 không PR nào gộp (139 phút) | 139 phút | #1543 giữ lượt lúc 12:50. 13:52 lượt bị nhả vì head đổi ngoài nhịp máy, rồi đặt lại. 13:53 máy báo `PR quá lớn (431 dòng mã)`, thiếu dòng `Size-exception`. 14:05 #1543 rời hàng để sửa, #1565 lấy lượt và gộp 15:09 |
| 15:09–18:38 không PR nào gộp (209 phút) | 209 phút | #1543 giữ lượt 15:09, Codex yêu cầu sửa (vòng 2 lúc 16:01), rời hàng 16:12. #1566 giữ lượt 16:12, Codex yêu cầu sửa (17:14), rời hàng 17:29. #1572 lấy lượt 17:29, gộp 18:38. Hai lượt giữ liền nhau đều kết thúc bằng "rời hàng để sửa" |
| Sau 20:56 không gộp thêm | tới lúc viết (23:36) | #1409 lấy lượt rồi bị giữ (chờ PR khác). #1550 và #1588 đều nhận yêu cầu sửa (22:00, 22:14) |
| CI bị huỷ giữa chừng | 102 trong 191 lượt `pr-check` | Hôm qua 33 trong 80. Mỗi lần nền integration đổi hoặc PR nhận commit mới, lượt đang chạy bị huỷ và chạy lại từ đầu. Hôm nay nền đổi 9 lần và các PR ba lô nhận nhiều commit sửa |
| Lượt tự chạy mỗi giờ lỡ một lần | lượt 13:37 | #1583: lượt bắt đầu 13:48 không xong; lần xong trước đó 12:50. Log nhịp máy không có khoảng trống nào quá 20 phút, nên vòng gộp vẫn chạy; chỉ lượt làm việc của Claude bị lỡ |

CI hôm nay: 220 lượt (`pr-check` 191: 80 xanh, 102 huỷ, 2 đỏ, 7 đang chạy lúc đếm; `ui-screens` 29 xanh). Hai lượt đỏ:

- Nhánh của #1579 lúc 13:17 và nhánh của #1574 lúc 21:44, đều đỏ ở bước "Full author check". Đọc log lỗi chỉ thấy các dòng test đạt; **chưa xác định được test nào đỏ**. Hai PR này còn mở, chưa gộp.

## 5. PR cần từ 3 vòng review

**#1543** (Ghim chuyện đang lo của ba lô, mức L, đang tắt): 4 vòng, 13:40 → 19:29 (yêu cầu sửa, yêu cầu sửa, yêu cầu sửa, đồng ý). Gộp 19:44.

Gốc: cả 4 lỗi P1 thuộc **một loại** là "việc đang chạy dở vẫn dùng hoặc ghi lại dữ liệu sau khi người dùng đã xoá, hoặc đọc hỏng bị coi là rỗng". Mỗi vòng chỉ sửa đúng chỗ được nêu; vòng sau Codex tìm ra chỗ khác cùng loại đã có sẵn trong PR từ đầu. Codex tự ghi điều này ở vòng 2 và vòng 3 ("vòng trước bỏ sót chỗ cùng loại"). Hai bên đều có phần: người viết không rà cả loại lỗi sau lần đầu bị nêu; người review vòng 1 không liệt kê hết các chỗ cùng loại. #1542 hôm nay cũng dính đúng loại này (lệnh lưu ảnh đang chờ sống qua lần xoá).

Không PR nào khác quá 2 vòng.

## 6. Điều tốt, có bằng chứng

- Code tính năng đã đi: ba lô đủ 3 phần và Trang chủ gọn đã vào integration. Hôm qua các gói này đứng cả ngày.
- Review chặn 8 lỗi P1 trước khi gộp, 6 lỗi về quyền riêng tư. 0 lỗi P0.
- Lỗi P1 hôm qua của #1541 (ba lô phải dùng được khi chưa đăng nhập) đã sửa và được Codex xác nhận ở vòng 2 lúc 07:58.
- 0/9 PR gộp thiếu biên nhận review.
- Máy không ngủ: không có khoảng trống nào quá 20 phút giữa các nhịp trong log.
- Cổng cỡ PR hoạt động: #1543 bị giữ lúc 13:53 vì quá 400 dòng mã mà không ghi lý do.

## 7. Điều chưa tốt

- Xong 4/10 việc, hôm qua 9/10. Kế hoạch 7 tuần chỉ đóng 1 việc; tổng 35/117 trong khi lịch đang ở tuần 7.
- Trung vị mở → gộp khoảng 64 giờ, hôm qua 48,2 giờ. 5 trong 9 PR gộp đã mở từ 26.12.
- Cùng một loại lỗi quyền riêng tư lặp ở 2 PR và qua 4 vòng (mục 5).
- 4 PR đo người giả đều gộp kèm 2 lỗi "sửa sau" về độ tin của phép đo. Số đo từ các bộ này chưa nên dùng để kết luận cho tới khi 5 phiếu sửa sau xong.
- Hơn một nửa lượt CI bị huỷ (102/191).
- 2 câu sai trong báo cáo 14:00 gửi owner.
- 2 PR có code gộp mà không ghi tiêu chí đạt (#1544, #1572), nên không được đếm. Hôm qua cũng 2 PR (S129).
- 13 lời hứa quá hạn (thêm L136). Đang bị giữ theo lệnh 26.12.

## 8. Học từ GitHub và nguồn gốc (đọc 29.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| 102 lượt CI bị huỷ giữa chừng | GitHub Actions cho đặt nhóm `concurrency`. Mặc định lượt đang chạy **không** bị huỷ; chỉ huỷ khi đặt `cancel-in-progress: true`. Giá trị này có thể là biểu thức, để một số nhánh không bị huỷ. Lượt đang chờ thì mặc định bị lượt mới hơn thay | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Hợp một phần. Huỷ lượt cũ khi PR có commit mới là đúng. Chỗ đáng sửa: PR đang giữ lượt gộp thì không nên bị huỷ CI chỉ vì một PR khác ở cuối hàng đẩy commit, và PR chưa tới lượt không cần chạy CI trên nền sắp đổi (S130) |
| Hàng gộp nối đuôi, mỗi PR khoảng 1 giờ | Merge queue: giới hạn số nhóm kiểm chạy cùng lúc (1–100), có thời hạn chờ CI trước khi coi là hỏng, và lựa chọn "chỉ gộp PR không hỏng" quyết định cách gom nhóm | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Đã kiểm lại hôm nay (việc còn nợ từ bản 28.12): trang này **không ghi** loại tài khoản nào dùng được, nên không xác nhận được từ nguồn này. Giữ kết luận đã kiểm 26.12 (repo tài khoản cá nhân không dùng được). Ý gom nhóm vẫn là hướng của tàu gộp #1295 (S119) |
| Một loại lỗi lặp qua 4 vòng review | Không tìm nguồn GitHub mới cho việc này hôm nay. Bài học lấy từ chính kết luận của Codex trên #1543 (vòng 2, vòng 3) | kết luận Codex trên #1543 | Xem mục 9 và S131 |

## 9. Chống AI bị "rotten"

Điều mới: **khi review nêu một lỗi, lỗi đó thường là một mẫu của cả một loại, không phải một chỗ.** #1543 mất 4 vòng vì mỗi vòng chỉ sửa đúng dòng được nêu. Cách chặn ở cả hai phía: người sửa phải tìm mọi chỗ cùng loại trong PR và ghi danh sách đã rà vào câu trả lời; người review khi nêu lỗi P1 thì liệt kê luôn các chỗ cùng loại đã thấy. Điều này không trái luật "chỉ sửa đúng lỗi được nêu": cùng một lỗi ở nhiều chỗ vẫn là lỗi đó; cái không được gộp vào là lỗi khác loại.

## 10. Giải pháp, xếp theo tác động

Theo lệnh owner 26.12 (hết 29.12 23:59): không mở issue hay PR `area:ops` mới, trừ lỗi làm hỏng CI hoặc lỗi an toàn. Lượt này chạy trước mốc đó và không lỗi nào hôm nay thuộc hai loại ấy. Lượt này **không làm** giải pháp nào. Danh sách để sau 29.12:

| # | Giải pháp | Học từ | Q1–Q5 | Loại |
|---|---|---|---|---|
| S131 (mới) | Khi Codex nêu lỗi P1: câu trả lời sửa phải kèm danh sách các chỗ cùng loại đã rà trong PR; mẫu review yêu cầu Codex liệt kê chỗ cùng loại đã thấy. Hôm nay tốn 3 vòng thừa ở #1543, gần 6 giờ | mục 5, mục 9 | cả 5 "không" | AUTO, qua Codex phản biện |
| S130 (mới) | CI của PR đang giữ lượt gộp không bị huỷ bởi việc của PR khác; PR chưa tới lượt không chạy lại CI mỗi lần nền đổi. Hôm nay 102/191 lượt bị huỷ | GitHub Docs (concurrency) | cả 5 "không" | AUTO, qua review |
| S128 (từ 28.12, lặp) | PR giữ lượt mà phải rời hàng để sửa: nhường ngay cho PR đã xanh và đã duyệt. Hôm nay hai quãng 139 và 209 phút không gộp | mục 4 | cả 5 "không" | AUTO, qua review |
| S132 (mới) | Kiểm cỡ PR (`Size-exception`) ngay khi mở PR, không đợi tới lúc PR giữ lượt gộp (#1543 bị giữ lúc 13:53 sau khi đã chờ 3 ngày) | mục 4 | cả 5 "không" | AUTO |
| S129 (từ 28.12, lặp) | PR code có "Việc: #N" mà không ghi tiêu chí đạt: nhắc ngay khi mở PR (#1544, #1572) | mục 7 | cả 5 "không" | AUTO |
| S126 (từ 27.12, lặp) | Báo cáo 14:00/22:00 đối chiếu nguồn trước khi viết câu về Codex và tác vụ hẹn giờ (2 câu sai hôm nay) | soát đêm | cả 5 "không" | AUTO |
| S106, S124, S122, S121, S123, S125, S127 | Như bản 28.12 và 27.12 | retro 27.12, 28.12 | cả 5 "không" | AUTO |
| S118, S119, S117, S120 | Như bản 26.12 | retro 26.12 | cả 5 "không" | AUTO |

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- Sửa lỗi P1 của #1550 (lối nghỉ ở màn lỗi dùng được khi không có phiên), kèm rà cả loại "đường dẫn ba lô bị buộc kiểm phiên".
- Sửa 3 lỗi P2 của #1588.
- 5 phiếu sửa sau #1577, #1580, #1584, #1585, #1587; trong đó 4 phiếu về độ tin của bộ đo người giả nên làm trước khi dùng số đo.
- Ghi tiêu chí đạt cho các việc #1343 và #1275 ở PR còn mở (#1579, #1574, #1578).
- Tìm test đỏ của #1579 và #1574.
- 8 phiếu sửa sau của ngày 28.12 và 35 cảnh báo Dependabot còn nguyên.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 24/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- Lệnh tạm dừng việc `area:ops` hết hạn 29.12 23:59. Từ 30.12 danh sách ở mục 10 có thể bắt đầu, theo luật một PR quy trình mỗi lúc; các bản nháp đã gác (#1423, #1499, #1500, #1502, #1504, #1509, #1511, #1513, #1515, #1517) được mở lại từ 30.12.
- #1583 (lỡ lượt tự chạy 13:37) cần chạy bù bằng tay trong app Claude nếu chưa chạy.
- #1353 (đối soát của Codex không chạy) là việc của Codex.

## 12. Còn thiếu

- Chưa xác định test nào làm đỏ hai lượt CI (#1579 lúc 13:17, #1574 lúc 21:44).
- Chưa xác nhận được từ GitHub Docs việc merge queue có dùng được cho repo tài khoản cá nhân hay không; trang đã đọc không ghi.
- 24 lượt Codex theo bản chụp, nhưng chỉ đọc ra 16 kết luận review trên các PR đã soát; 8 lượt còn lại chưa phân loại từng lượt.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
