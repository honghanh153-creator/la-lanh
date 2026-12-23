# Nhìn lại vòng tự động Claude ⇄ Codex: 21.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại (bản 20.12 đã viết, đang là PR #1329 chưa gộp).

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 18 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1310, #1318), không tính.
- Việc kế hoạch 7 tuần: đã chọn 5 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 14.
- Sự cố đang mở: #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 28/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/104 đã chạy thật (đã merge, Codex duyệt), 22 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-21 khung retro, lấy lúc 23:36, integration 6864acf · snapshot 381dabdbae09

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-21.log`, `state/2026-12-21.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

Ngày thứ hai chạy 9 line song song và chạy qua đêm.

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 18 | Bằng hôm qua |
| PR đổi thứ người dùng sẽ thấy | 6 | #1303 (99 câu Note Tuần), #1348 (32 bài Daily mới), #1310 và #1318 (viết lại câu bị Codex từ chối), #1345 (thứ tự duyệt chữ Daily), #1280 (hai chỗ chừa trên Trang chủ, đang rỗng). Phần lớn chữ còn ở trạng thái chờ duyệt hoặc sau cờ tắt, nên chưa tới người dùng |
| PR test | 4 | #1332 (người chưa biết giờ sinh không bị nói quá dữ liệu, #1116), #1289, #1283, #1351 |
| PR sửa máy của vòng tự động | 5 | #1325 (dọn worktree), #1328 (canh line đứng), #1340, #1320, #1313 |
| PR tài liệu | 3 | #1333 (bảng điều kiện bật Góc Tiền bạc), #1321 (sổ tay phát hành ghi đúng bản 18.12), #1314 (đối chiếu 38 việc kế hoạch) |
| Việc kế hoạch 7 tuần | bản chụp: chọn 5, đạt 0 | Ngày thứ hai mươi mốt đạt 0 theo máy đếm. Trong ngày có 6 việc kế hoạch được đóng lúc 19:56 (#693, #694, #704, #709, #711, #1116, theo #1360); máy đếm chưa tính vì chúng không nằm trong danh sách chọn buổi sáng |
| Việc mới được mở | 17 issue | 11 việc sửa sau (1 đã đóng), 4 báo động (2 tự đóng), #1343 (việc kế hoạch), #1360 (báo cáo 22:00 sai 3 điểm) |
| PR đang mở lúc 23:36 | 14 | 1 nháp; 10 chờ kiểm; 3 chờ PR khác cùng file (#1336) |
| Hàng chờ trống | 0 phút | Máy đầy: "chờ review 10/3" |

Codex (vòng tự động): 25 lượt review trên 19 PR, 1 lượt soát đêm, 1 lượt người giả. Máy ghi 28; 1 lượt không tách được từ file trạng thái.

Lỗi theo mức: **không có P0. P1: 4** (#1328: 1, #1313: 1, #1315: 2; hai PR đầu đã sửa và gộp, #1315 còn mở). **P2: 11 issue sửa sau, 13 mục.** Codex yêu cầu sửa 6 lượt: #1303 (2), #1328, #1313, #1315, #1287. Ba trong sáu lượt là vì câu chữ (P2 nhưng chặn gộp theo luật câu chữ cho người dùng).

Cảnh báo Dependabot đang mở: **34** (4 nghiêm trọng, 22 cao, 8 vừa); hôm qua 35. Bản vá 4 cái nghiêm trọng vẫn chờ lần phát hành tới.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ #1302 | Mở 08:02 ngày 20.12, tới 23:36 ngày 21.12 chưa gộp; 13 lượt CI đỏ hôm nay (trên 19 lượt đỏ cả ngày) | **Đã xác minh** (log lượt 50844676460): máy đo rõ nội dung đỏ ở Daily: 5 câu rào đón mới, 4 câu dài quá 25 âm tiết mới, 1 câu Daily không bám ngày. Cùng loại lỗi với lô 19.12. Lô vẫn không chạy lệnh đo này trước khi mở PR | Chưa. **S76 ngày thứ hai mươi** |
| PR nằm lâu mới gộp | #1289 35 giờ, #1283 34 giờ, #1280 33 giờ, #1321 32 giờ, #1314 30 giờ | Máy đầy (chờ review 10, giới hạn 3); phiên điều phối tạm chuyển PR quy trình sang nháp để dồn lượt cho mốc S2 trưa 21.12; mỗi PR gộp xong thì các PR khác phải đồng bộ và chạy lại CI | Chưa. #1295 (gộp nhiều PR một lượt CI) vẫn là thiết kế |
| Báo động "line đứng" sai (#1350) | Mở 16:21, còn mở | Nhánh cũ còn trên GitHub có 1 commit mà nội dung đã gộp qua nhánh khác (#1332). Máy canh đếm commit chứ không so nội dung. Agent không được xóa nhánh trên GitHub nên báo động lặp mãi | Đang sửa: nhánh của L9 có test đỏ rồi xanh (#1360), chưa mở PR vì hàng PR đang quá dài |
| Báo cáo 22:00 sai 3 điểm (#1360) | — | Người viết báo cáo tự đếm tay số việc theo tuần (sót 5 việc); "LMS im" thật ra là nguồn đo không còn tín hiệu; bài học hạn đúng hôm nay không được tính quá hạn | Đang sửa cùng nhánh trên. Phần ngoài repo (tác vụ báo cáo đọc số từ bản chụp) do phiên điều phối làm |
| Codex đối soát 22:15 không chạy | 16 đêm liền từ 05.12, không ai được báo | Tác vụ từ chối chạy mỗi đêm; trước hôm nay không có gì canh | Một phần. #1313 gộp 18:11 và báo ngay (#1353). Việc để tác vụ chạy lại thuộc Codex, còn mở |
| #1287 (Gánh hôm nay) | Mở 20.12 00:49, hai lượt yêu cầu sửa, chưa gộp | Lượt 2: một câu gợi ý chuẩn bị lời nói với gia đình trong khi AC-B16 cấm với món nhạy cảm; test chỉ kiểm bước, không kiểm câu | Line đã đẩy commit mới, chờ kiểm |
| Việc sửa sau dồn lại | 320 issue `fix-forward` đang mở | Mỗi ngày mở 9–11 cái, đóng 0–1 cái | Chưa |
| Mười một lời hứa quá hạn | Không đổi | #1315 đưa bằng chứng nhưng Codex yêu cầu sửa: hai bài học (L103, L105) chưa có test tái hiện lỗi gốc hoặc chưa có chỗ gọi thật | Chưa. Ngày thứ mười bảy |

CI: 329 lượt (hôm qua 392): 19 đỏ, 155 bị huỷ, 153 xanh, 2 đang chạy lúc đếm. Lượt đỏ theo nhánh: lô câu chữ 13, Trang chủ gọn 3, ba nhánh khác mỗi nhánh 1.

## 4. PR cần từ 3 vòng review

- **#1325** (công cụ dọn worktree), 4 lượt: ba lượt đầu (20.12) bị yêu cầu sửa với 4 rồi 2 rồi 2 lỗi P1, lượt bốn (00:28) đồng ý. Nguyên nhân gốc: lệnh xóa viết vội, test giả luôn phần đọc git nên không chứng minh được an toàn; mỗi lượt sửa chỉ vá chỗ được nêu.
- **#1303** (99 câu Note Tuần), 4 lượt: hai lượt đầu bị yêu cầu sửa vì có câu đoán trước việc sẽ xảy ra (được người khác chú ý, có thêm cơ hội, công sức được đền đáp), trái AC-W22. Lượt hai còn sót 4 câu cùng loại. Nguyên nhân gốc: test an toàn dò theo từ khóa chỉ tương lai nên không bắt được câu đoán không có từ khóa; người viết sửa đúng các câu Codex nêu tên, không rà cả lô theo cùng loại lỗi. Lượt ba và bốn đồng ý.

Ghi chú về cỡ: #1303 thêm 1564 dòng trong 9 file (phần lớn là câu chữ trong sổ câu, không tính vào trần); #1348 thêm 608 dòng trong 2 file (câu chữ).

## 5. Điều tốt, có bằng chứng

- 18 PR gộp ngày thứ hai liền; máy không có phút nào rảnh.
- Hai máy canh mới làm việc ngay trong ngày: #1328 bắt 3 PR nằm với yêu cầu sửa quá 30 phút (#1287, #1313, #1315); #1313 bắt tác vụ đối soát im 16 đêm.
- #1313 từ yêu cầu sửa tới đồng ý trong 2 giờ; #1328 trong 2 giờ.
- Sổ tay phát hành đã ghi đúng bản 18.12 (#1321), kèm test. Rủi ro "quay lại nhầm bản cũ" của retro 19.12 đã hết.
- Bản đối chiếu 38 việc kế hoạch (#1314) đã gộp và 6 việc đủ tiêu chí đã được đóng.
- Nguyên nhân lô câu chữ đỏ lần này được đọc từ log, không còn "chưa xác minh".
- Lỗi báo cáo 22:00 được truy tới nguyên nhân và có test trong chưa đầy 2 giờ (#1360).
- Không có sự cố hết bộ nhớ như đêm 20.12. Số worktree hiện 91 (hôm qua 51, lúc sập 198), cần theo dõi.

## 6. Điều chưa tốt

- Máy đếm "việc đạt tiêu chí" vẫn 0 ngày thứ hai mươi mốt, trong khi 6 việc kế hoạch đã đóng thật. Số chính thức và việc thật đang lệch nhau; ai đọc báo cáo cũng không biết tin số nào.
- Lô câu chữ đỏ CI ngày thứ sáu liền, cùng một loại lỗi.
- 11 issue sửa sau mở, 1 đóng; tổng đang mở 320.
- 3 trong 11 issue sửa sau vẫn là thiếu link Plan hoặc thiếu ghi đóng bài học (#1330, #1354, #1341). #1359 lặp lại đúng góp ý đã có ở #1326.
- 155 lượt CI bị huỷ, gần bằng số lượt xanh.
- `collab-turn --report` vẫn in trần 1 cho mỗi làn ("đang làm 3/1").
- Không có phát hành; 4 cảnh báo bảo mật nghiêm trọng vẫn mở trên bản chạy thật.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10).

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 21.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Nhánh cũ còn trên GitHub sau khi gộp làm máy canh báo sai (#1350) | GitHub có tự xóa nhánh sau khi gộp không | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-the-automatic-deletion-of-branches (tải đủ, 200) | Có cài đặt "Automatically delete head branches" trong Settings → General → Pull Requests; người có quyền admin bật được; luật bảo vệ nhánh có thể ngăn việc xóa. Trang **không nói** chuyện gì xảy ra với PR khác đang dựa trên nhánh bị xóa, và không nói cách khôi phục (dẫn sang trang khác, chưa đọc). **Áp dụng:** đây là cài đặt repo, không tự bật. Ngoài ra nó chỉ xóa nhánh của PR vừa gộp; nhánh trong #1350 là nhánh không có PR nên cài đặt này không gỡ được ca đó. Cách sửa trong repo (L9 đang làm): so nội dung file với integration thay vì đếm commit |
| Gộp nhiều PR một lượt CI (#1295); 155 lượt CI bị huỷ | Merge queue dùng được cho repo nào | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue (tải đủ, 200; hôm qua đường dẫn cũ trả 404) | Trang ghi admin bật bằng luật bảo vệ nhánh "Require merge queue". Trang **không ghi** loại tài khoản hay gói nào dùng được, nên vẫn **chưa xác minh** cho repo công khai của tài khoản cá nhân. Là cài đặt repo, không tự bật. #1295 tiếp tục bản tự viết |
| Lô câu chữ đỏ máy đo rõ nội dung | — | Không tra mới; đọc log CI | Lỗi trong repo: lô không chạy lệnh đo trước khi mở PR (S76) |
| Câu đoán trước lọt test từ khóa (#1303) | — | Không tra mới; đọc hai kết luận Codex | Lỗi trong repo. **Áp dụng (S110):** khi Codex nêu một loại lỗi câu chữ, người viết rà cả lô theo loại đó trước khi đẩy lại, và ghi số câu đã rà trong thân PR |
| Hai issue cho một góp ý; thiếu link Plan | — | Không tra mới | Như 19–20.12 (S105, S106) |

## 8. Chống AI bị "rotten" — cập nhật 21.12

Ba điều mới:

- Số đếm tay trong báo cáo sai ngay ở lần đầu bị kiểm (#1360: sót 5 việc đã đóng). Số trong báo cáo cho owner phải do máy đếm; người viết chỉ chép.
- "Không có tín hiệu" không phải là "im". Nguồn đo ngừng ghi thì phải báo "chưa đo được", không được kết luận về thứ đang đo.
- Sửa đúng những chỗ reviewer nêu tên mà không rà cả loại lỗi thì tốn thêm một vòng (#1303 lượt 2, #1325 lượt 2–3). Một góp ý là một loại lỗi, không phải một dòng.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Hai mục cài đặt, kèm khuyến nghị một dòng, gửi phiên điều phối ghi vào file việc chờ duyệt nếu thấy cần:

- **Chế độ quyền của tác vụ hẹn giờ** (trên máy owner; mục cũ, không hỏi lại). Khuyến nghị: chưa đổi; tiếp tục theo dõi (S96).
- **Tự xóa nhánh sau khi gộp** (cài đặt repo, mới). Khuyến nghị: chưa bật. Nó không gỡ được ca #1350, và chưa đọc được nó ảnh hưởng thế nào tới các PR chờ nhau cùng file; cách sửa trong code đã có.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Số "việc đạt tiêu chí" của máy (0) lệch với 6 việc đã đóng thật; cần sửa máy đếm trước khi dùng số này trong báo cáo.
- Tác vụ Codex đối soát 22:15 chưa chạy thật lần nào từ 05.12 (#1353); việc của Codex.
- 14 PR mở, máy đầy; lô câu chữ #1302 đỏ hai ngày.
- 320 việc sửa sau đang mở.
- 34 cảnh báo bảo mật còn mở, 4 nghiêm trọng chờ lần phát hành tới.
- Mười một lời hứa quá hạn; #1315 bị yêu cầu sửa (L103, L105).

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S90 + S76 | Lô câu chữ chạy lệnh đo rõ nội dung của CI trước khi mở PR; câu làm đỏ thì để lại ở trạng thái chờ | mục 3 (#1302: 13 lượt đỏ, nguyên nhân đã đọc từ log) | cả 5 "không" | AUTO | **Ngày thứ hai mươi chưa làm.** Đầu hàng đợi |
| #1360 | Số theo tuần do máy đếm trong bản chụp; "chưa đo được" thay cho "im"; bài học hạn hôm nay tính quá hạn; máy canh so nội dung thay vì đếm commit | mục 3, mục 8 | cả 5 "không" | AUTO | L9 đã có nhánh và test; chưa mở PR |
| — | Máy đếm "việc đạt tiêu chí" tính cả việc kế hoạch được đóng trong ngày | mục 2, mục 6 | cả 5 "không" | AUTO | Mới |
| S110 (mới) | Khi bị nêu một loại lỗi câu chữ: rà cả lô theo loại đó, ghi số câu đã rà trong thân PR | mục 4, mục 7 | cả 5 "không" (thêm bước làm, không đổi luật) | AUTO | Mới |
| #1295, #1293 | Gộp nhiều PR một lượt CI (chế độ bóng); lượt kiểm không bị bỏ đói | mục 3, mục 7 | cả 5 "không" (bật thật là đổi cổng merge, mức L, cần Codex duyệt) | AUTO | Thiết kế; chưa có code |
| S105 | Không mở issue sửa sau mới khi góp ý đã có issue mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba (#1359 lặp #1326) |
| S106 | PR mức M có link Plan ngay lúc mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm (#1330, #1354) |
| — | Dọn 320 việc sửa sau: gộp cái trùng, đóng cái đã sửa | mục 3 | cả 5 "không" | AUTO | Mới |
| S109 | Line đang làm khóa worktree của mình | retro 20.12 | cả 5 "không" | AUTO | Chưa làm; số worktree 91 |
| S96, S103, S100, S99, S91, S97, S98, S92, S93, S95 | Như retro 16–20.12 | retro 11–20.12 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | #1315 bị yêu cầu sửa |
| — | Tự xóa nhánh sau khi gộp | mục 7 | Q: đổi cài đặt repo | NEEDS OWNER | Khuyến nghị chưa bật |

Đã xong so với retro 20.12: S108 (#1325 gộp), #1328 gộp, S107 (#1321 gộp), bản đối chiếu #1314 gộp.

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do: làn quy trình đang có 3 PR mở chờ kiểm (#1315, #1329, #1357) và 1 nháp, quá mức một PR quy trình cùng lúc; máy đầy (chờ review 10/3); line L9 đang tự giữ PR của mình lại vì hàng quá dài; R7 tạm dừng việc quy trình mới không khẩn cấp. Các mục trên đã ghi vào hàng đợi autopilot theo thứ tự.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
