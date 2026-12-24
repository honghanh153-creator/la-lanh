# Nhìn lại vòng tự động Claude ⇄ Codex: 22.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại (bản 20.12 và 21.12 đã gộp hôm nay: #1329, #1361).

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 11 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/2 việc đã chọn đạt đủ tiêu chí; 3 PR chưa gắn việc (#1315, #1329, #1357), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 11.
- Sự cố đang mở: #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 23/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 87/105 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **8 quá hạn** (L105, L113, L114, L115, L117, L118, L121, L89).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 10/15, tuần 2 7/16, tuần 3 1/8, tuần 4 0/5, tuần 7 0/1; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 23:35; 1974 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-22 khung retro, lấy lúc 23:36, integration f4c52c3 · snapshot f1e8d2806018

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-22.log`, `state/2026-12-22.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

Ngày thứ ba chạy 9 line song song.

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 11 | Hôm qua 18 |
| PR đổi thứ người dùng sẽ thấy | 3 | #1287 (Gánh hôm nay, phần lõi và 99 câu chờ duyệt), #1334 (Note Tuần đổi yếu tố theo tuần), #1336 (ba lá chọn góc trên Trang chủ). Cả ba còn sau cờ tắt hoặc câu chờ duyệt, nên chưa tới người dùng |
| PR test | 1 | #1338 (Note Tuần, #1115) |
| PR sửa máy của vòng tự động | 4 | #1366 (báo cáo 22:00 hết 3 chỗ sai, máy canh so nội dung), #1373, #1315, #1357 |
| PR tài liệu | 3 | #1369, #1329, #1361 |
| Việc kế hoạch 7 tuần | bản chụp: chọn 2, đạt 0, đóng 0 | Ngày thứ hai mươi hai đạt 0 |
| Việc mới được mở | 10 issue | 7 việc sửa sau, #1367 (góc đọc nằm trong địa chỉ trang), #1375 và #1376 (workflow v3 đợt 1) |
| PR đang mở lúc 23:36 | 11 | 1 nháp; 5 chờ kiểm; 4 chờ PR khác cùng file; 1 chờ sửa (#1370) |
| Hàng chờ trống | 0 phút | Máy đầy: "chờ review 5/3" |

Codex (vòng tự động): 20 lượt review trên 14 PR, 2 lượt soát đêm (chốt ngày 21.12 và lượt của 22.12), 1 lượt người giả. Cộng đúng 23.

Lỗi theo mức: **không có P0. P1: 13** (#1299: 6, #1370: 4, #1366: 2, #1336: 1). #1342 có 1 lỗi P2 về quyền riêng tư được tính là chặn gộp. **P2 sửa sau: 7 issue mới, 9 mục** (#1362, #1363, #1364, #1368, #1371, #1374, và #1372). Codex yêu cầu sửa 9 lượt: #1370 (3), #1299 (2), #1366 (2), #1336, #1342.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa); hôm qua 34. Bản vá 4 cái nghiêm trọng vẫn chờ lần phát hành tới.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ #1302 | Mở 08:02 ngày 20.12, tới 23:36 ngày 22.12 chưa gộp; 17 lượt CI đỏ hôm nay (trên 30 lượt đỏ cả ngày) | **Đã xác minh** (log lượt 51076389537): vẫn đúng 5 câu rào đón mới và 4 câu dài quá 25 âm tiết mới ở Daily, cùng các câu của hôm qua. Không ai sửa 9 câu này trong hai ngày; mỗi lần integration đổi thì lô chạy lại CI và đỏ lại. Ngoài ra lô đang chờ #1299 cùng file | Chưa. **S76 ngày thứ hai mươi mốt** |
| Góc đọc trong địa chỉ trang (#1367, PR #1370) | Mở 16:25, ba lượt yêu cầu sửa, chưa gộp | Lượt 1: chia sẻ ở giọng Roast mất góc đã chọn. Lượt 2: mất góc khi dữ liệu cũ đang tải lại, và khi tải góc lỗi thì lặng lẽ chia sẻ bản khác. Lượt 3: mất góc khi tải lại note gốc lỗi. Cả ba là "đường lỗi" của cùng một cơ chế mới; PR mức M không có bản Plan trước khi code | Chưa. Máy đã ghi "3 lần yêu cầu sửa: rà cùng loại lỗi toàn repo" |
| PR nằm lâu mới gộp | #1287 54 giờ, #1315 44 giờ, #1329 35 giờ, #1336 30 giờ, #1338 26 giờ | Máy đầy; mỗi PR gộp xong thì các PR khác đồng bộ và chạy lại CI (105 lượt CI bị huỷ); 4 PR đang chờ nhau vì cùng file, lần dò gần nhất 3 cặp đều xung đột | Chưa. #1376 (hàng đợi gộp PR) mới mở việc, chưa có code chạy |
| #1299 (giải thích Daily không lặp) | Mở 20.12, hai lượt yêu cầu sửa hôm nay (4 rồi 2 lỗi P1), 7 lượt CI đỏ | Câu duyệt xong làm đổi bản đã phát mà dấu vân tay nội dung không đổi; giọng Roast gom 4 câu thành 1; ngày liền nhau vẫn lặp trên đường lịch. Test chỉ phủ đường người có ngày sinh | Chưa, đang chờ kiểm lại |
| Báo động #1350 dùng lại cho chuyện khác | Còn mở | #1366 đã sửa ca gốc (nhánh cũ đếm theo commit). Nhưng cùng issue giờ nhận tin "PR bị yêu cầu sửa quá 30 phút" (#1342 lúc 19:42, #1370 lúc 21:42), nên không đóng được và tên issue không còn đúng | Một phần |
| 238 dòng "Not Found (HTTP 404)" trong log tick | Từ 20:36, 17 dòng mỗi lượt | Sau #1366, máy canh hỏi GitHub từng file một; file chưa có trên integration trả 404, đó là câu trả lời đúng nhưng bị ghi ra log như lỗi. Không làm sai kết quả; làm log khó đọc và tốn 17 lần gọi mỗi lượt | Chưa. S111 mới |
| Codex đối soát 22:15 (#1353) | Còn mở, đêm thứ mười bảy | Việc của Codex | Chưa |
| Việc sửa sau dồn lại | 327 issue `fix-forward` đang mở (hôm qua 320) | Mở 7, đóng 0 | Chưa |

CI: 219 lượt (hôm qua 329): 30 đỏ, 105 bị huỷ, 81 xanh, 3 đang chạy lúc đếm. Lượt đỏ theo nhánh: lô câu chữ 17, giải thích Daily 7, Trang chủ gọn 6.

## 4. PR cần từ 3 vòng review

- **#1287** (Gánh hôm nay), 3 lượt: hai lượt yêu cầu sửa (20.12, 21.12), lượt ba đồng ý 07:10. Nguyên nhân gốc đã ghi ở retro 21.12: test kiểm bước, không kiểm câu.
- **#1366** (sửa báo cáo 22:00), 3 lượt trong 5 giờ: lượt 1, lỗi đọc GitHub bị coi là "file không có"; lượt 2, danh sách file bị cắt ở 300 và file đổi tên bị bỏ sót; lượt 3 đồng ý, còn 2 P2 cùng loại (quét thư mục bị cắt theo độ sâu; mốc giờ chụp). Nguyên nhân gốc: PR này sửa đúng lỗi "đọc thiếu mà kết luận như đọc đủ", rồi chính nó mắc lại lỗi ấy ba lần ở ba chỗ đọc khác nhau. Mỗi lượt vá chỗ được nêu, không liệt kê trước mọi cách một lần đọc có thể thiếu.
- **#1370** (góc đọc không qua địa chỉ trang), 3 lượt, còn mở: xem mục 3. Nguyên nhân gốc: thay địa chỉ trang bằng bộ nhớ tạm mà không lập bảng trạng thái (dữ liệu cũ, đang tải, tải lỗi, đổi giọng) trước khi code; thiếu Plan mức M.

## 5. Điều tốt, có bằng chứng

- Bản chụp chính thức giờ có số kế hoạch theo tuần và tình trạng LMS do máy đếm (#1366, #1373). Ba chỗ sai của báo cáo 22:00 hôm qua được sửa trong chưa đầy một ngày.
- Lời hứa quá hạn giảm từ 11 xuống 8; đã chạy thật 87/105 (hôm qua 77/104). #1315 được duyệt sau khi bổ sung test.
- Codex bắt được một lỗi quyền riêng tư trước khi ba lá chọn góc được gộp (#1336 lượt 1), và việc ấy dẫn tới phát hiện luồng cũ cũng mắc (#1367).
- #1369 và #1373 từ mở tới gộp trong khoảng 1 giờ rưỡi.
- Hai bản nhìn lại còn treo (20.12, 21.12) đã gộp.
- Máy canh PR bị yêu cầu sửa quá 30 phút hoạt động (báo #1342, #1370).

## 6. Điều chưa tốt

- Số việc đạt tiêu chí vẫn 0, ngày thứ hai mươi hai; hôm nay máy đếm theo nhãn cũng ghi đóng 0 việc kế hoạch.
- 11 PR gộp, ít hơn hôm qua 7, trong khi máy đầy cả ngày.
- Lô câu chữ đỏ ngày thứ bảy liền; 9 câu làm đỏ không đổi từ hôm qua.
- Bốn PR mức M trong ngày thiếu link Plan (#1299, #1336, #1342, #1370). S106 chưa làm, ngày thứ tư.
- #1336 được gộp khi 2 P2 của lượt 1 còn nguyên (bấm nhanh hai lần gọi hai lượt; ô rỗng khi cờ tắt); đã chuyển sang #1368.
- Góc đọc trong địa chỉ trang (#1367) có trên `main` theo code. Không phải dữ liệu định danh, nhưng trái US-03 AC23; bản sửa chưa gộp.
- 105 lượt CI bị huỷ, nhiều hơn số lượt xanh.
- `collab-turn --report` vẫn in trần 1 cho mỗi làn ("đang làm 3/1").
- Không có phát hành; 4 cảnh báo bảo mật nghiêm trọng vẫn mở trên bản chạy thật.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10).

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 22.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| 17 lần gọi và 17 dòng 404 mỗi lượt khi máy canh so nội dung nhánh | Có cách lấy mã nội dung của mọi file trong một lần gọi không | https://docs.github.com/en/rest/git/trees (tải đủ, 200) | "Get a tree" với `recursive` trả danh sách file kèm `sha` của từng file. Giới hạn 100.000 mục và 7 MB; trường `truncated` báo bị cắt; khi bị cắt thì lấy từng cây con. Trang **không nói** vượt 7 MB thì `truncated` có bật không. **Áp dụng (S111):** lấy cây của integration một lần mỗi lượt, tra `sha` trong đó thay cho gọi từng file; `truncated` là "chưa đọc được", không phải "không khác". Ít nhất, không ghi 404 đã lường trước ra log như lỗi |
| Hàng đợi gộp PR (#1376); 105 lượt CI bị huỷ | Merge queue của GitHub dùng được cho repo nào | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request-with-a-merge-queue và trang "managing a merge queue" (cả hai tải đủ, 200) | Hai trang chỉ nói vai trò (admin bật bằng luật bảo vệ nhánh; người có quyền ghi thêm PR vào hàng). **Không trang nào ghi** loại tài khoản hay gói. Vẫn **chưa xác minh** cho repo công khai của tài khoản cá nhân, lần thứ ba tra. Là cài đặt repo, không tự bật. #1376 tiếp tục bản tự viết |
| #1366 và #1370 cần 3 lượt | — | Không tra mới; đọc sáu kết luận Codex | Lỗi trong repo. **Áp dụng (S112):** PR đổi cách đọc hoặc cách chuyển trạng thái ghi trong thân PR một bảng "các cách có thể thiếu hoặc lỗi" (lỗi mạng, bị cắt, dữ liệu cũ, đang tải, đổi chế độ) và test cho từng dòng, trước lượt review đầu |
| Lô câu chữ đỏ | — | Không tra mới; đọc log CI | Như 19–21.12 (S76) |
| Thiếu link Plan | — | Không tra mới | Như 19–21.12 (S106) |

## 8. Chống AI bị "rotten" — cập nhật 22.12

Hai điều mới:

- Bản sửa cho một loại lỗi dễ mắc lại đúng loại lỗi ấy (#1366: sửa "đọc thiếu mà kết luận", rồi đọc thiếu ba kiểu khác). Khi sửa một loại lỗi, kiểm chính bản sửa bằng loại lỗi đó trước khi gửi review.
- Câu trả lời bình thường mà ghi ra log như lỗi (238 dòng 404) làm người đọc quen bỏ qua dòng lỗi. Log lỗi chỉ dành cho thứ cần người xem.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Hôm nay không có mục mới cần owner quyết.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Góc đọc nằm trong địa chỉ trang trên bản đang chạy theo code (#1367); bản sửa #1370 bị yêu cầu sửa 3 lượt, chưa gộp. Khi gộp xong, phiên phát hành xét có đưa vào lần phát hành tới hay hotfix (R12).
- Lô câu chữ #1302 đỏ ba ngày vì 9 câu không ai sửa.
- 11 PR mở, máy đầy; 3 cặp PR cùng file đang xung đột.
- Số việc đạt tiêu chí 0 và máy đếm đóng 0 việc kế hoạch hôm nay.
- #1350 đang nhận tin của loại báo động khác; nên tách hoặc đổi tên.
- 327 việc sửa sau đang mở.
- 35 cảnh báo bảo mật còn mở, 4 nghiêm trọng chờ lần phát hành tới.
- Tám lời hứa quá hạn.
- Tác vụ Codex đối soát 22:15 chưa chạy (#1353); việc của Codex.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh); tự xóa nhánh sau khi gộp (khuyến nghị chưa bật, retro 21.12); chế độ quyền của tác vụ hẹn giờ (S96).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S90 + S76 | Lô câu chữ chạy lệnh đo rõ nội dung của CI trước khi mở PR; câu làm đỏ thì để lại ở trạng thái chờ. Trước mắt: sửa hoặc rút 9 câu đang làm đỏ #1302 | mục 3 | cả 5 "không" | AUTO | **Ngày thứ hai mươi mốt chưa làm.** Đầu hàng đợi |
| S112 (mới) | PR đổi cách đọc hoặc chuyển trạng thái có bảng "các cách có thể thiếu hoặc lỗi" và test từng dòng | mục 4, mục 7 | cả 5 "không" (thêm bước làm, không đổi luật) | AUTO | Mới |
| #1376 | Hàng đợi gộp PR | mục 3, mục 7 | cả 5 "không" (bật thật là đổi cổng merge, mức L, Codex duyệt) | AUTO | Việc đã mở; chưa có code chạy |
| S106 | PR mức M có link Plan ngay lúc mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ tư (4 PR hôm nay) |
| S111 (mới) | Máy canh lấy cây file integration một lần; không ghi 404 đã lường trước như lỗi | mục 7 (Git trees) | cả 5 "không" | AUTO | Mới |
| — | Tách báo động "PR bị yêu cầu sửa quá 30 phút" khỏi #1350 | mục 3 | cả 5 "không" | AUTO | Mới |
| — | Máy đếm "việc đạt tiêu chí" tính cả việc kế hoạch được đóng trong ngày | retro 21.12 | cả 5 "không" | AUTO | Một phần: bản chụp đã có dòng đếm theo nhãn (#1366); dòng "đạt" chưa đổi |
| S105 | Không mở issue sửa sau mới khi góp ý đã có issue mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm |
| — | Dọn 327 việc sửa sau: gộp cái trùng, đóng cái đã sửa | mục 3 | cả 5 "không" | AUTO | Chưa làm |
| S110, S109, S96, S103, S100, S99, S91, S97, S98, S92, S93, S95 | Như retro 16–21.12 | retro 11–21.12 | cả 5 "không" | AUTO | Chưa làm |
| L105, L113–L115, L117, L118, L121, L89 | Tám lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Đang làm |

Đã xong so với retro 21.12: #1360 (gộp ở #1366 và #1373), bằng chứng bài học quá hạn (#1315), hai bản nhìn lại treo.

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do: làn quy trình đang có 2 PR mở chờ kiểm (#1377, #1378), quá mức một PR quy trình cùng lúc; máy đầy (chờ review 5/3); R7 tạm dừng việc quy trình mới không khẩn cấp. Các mục trên đã ghi vào hàng đợi autopilot theo thứ tự.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 (issue tìm theo chữ "plan" hôm nay là #1360, một issue sự cố, không phải plan của ngày).
