# Nhìn lại vòng tự động Claude ⇄ Codex: 23.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại (bản 22.12 đã gộp hôm nay: #1379).

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 9 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1379, #1302), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 7 (chờ owner: #1378).
- Sự cố đang mở: #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 20/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 95/110 đã chạy thật (đã merge, Codex duyệt), 10 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **7 quá hạn** (L105, L114, L115, L119, L122, L126, L89).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 10/15, tuần 2 7/16, tuần 3 1/8, tuần 4 0/5, tuần 7 0/1; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:54; 45 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-23 khung retro, lấy lúc 23:36, integration ed1de33 · snapshot 2ca1127ec891

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-23.log`, `state/2026-12-23.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

Ngày thứ tư chạy nhiều line song song.

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 9 | Hôm qua 11 |
| PR đổi thứ người dùng sẽ thấy | 3 | #1370 (góc đọc không còn nằm trong địa chỉ trang), #1299 (giải thích Daily không lặp trong 7 ngày; 180 câu mới còn chờ duyệt), #1339 (Trang chủ gọn và nút Nghỉ, cờ tắt). Chưa cái nào tới người dùng thật |
| PR nghiệm thu | 1 | #1342 (S2 trên 1000 người giả) |
| PR sửa máy của vòng tự động | 4 | #1377 (luật lõi K1–K12), #1381, #1383 (PR kẹt ở bước sửa quá 60 phút thì cho người khác nhận), #1387 |
| PR tài liệu | 1 | #1379 |
| Việc kế hoạch 7 tuần | bản chụp: chọn 2, đạt 0, đóng 0 | Ngày thứ hai mươi ba đạt 0 |
| Việc mới được mở | 6 issue | Cả 6 là việc sửa sau (#1380, #1382, #1384, #1386, #1388, #1389) |
| PR đang mở lúc 23:36 | 7 | 1 nháp (#975), 1 chờ owner (#1378), 2 chờ kiểm (#1302, #1365), 1 chờ sửa (#1344), 2 xung đột với integration (#1347, #1385) |
| Hàng chờ trống | 0 phút | |

Codex (vòng tự động): 17 lượt review trên 11 PR, 2 lượt soát đêm (chốt ngày 22.12 và lượt của 23.12), 1 lượt người giả. Cộng đúng 20.

Lỗi theo mức: **không có P0. P1: 9** (#1299: 4, #1344: 2, #1370: 1, #1339: 1, #1378: 1). **P2 sửa sau: 6 issue mới, 8 mục.** Codex yêu cầu sửa 7 lượt: #1299 (3), #1370, #1378, #1339, #1344. Đồng ý 10 lượt.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa); bằng hôm qua. Bản vá 4 cái nghiêm trọng vẫn chờ lần phát hành tới.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| #1299 (giải thích Daily không lặp) | Mở 20.12, gộp 17:59 hôm nay: khoảng 84 giờ, 6 lượt Codex (4 lượt hôm nay) | Mỗi lượt Codex tìm ra một cách khác làm thẻ đã lưu đổi câu khi kho câu đổi: sửa câu Roast, sửa câu thường, rồi câu đã lưu bị so nhầm sang vấn đề khác. Test viết theo từng ca được nêu, không thử mọi thứ tự "mở thẻ → sửa/rút/duyệt câu → mở lại" | Đã gộp. Nguyên nhân gốc chưa có cách chặn (S113, mục 10) |
| #1339 (Trang chủ gọn) | Mở 21.12, gộp 21:09 hôm nay: khoảng 56 giờ. 3 lượt CI đỏ; 1 lượt bị máy trả vì 405 dòng mã (trần 400) | Lượt 1: bản gọn bỏ mất ngày của Note đang hiện từ bộ nhớ tạm; test chỉ chạy một cỡ màn hình, không đúng 360×640 và 390×844; không có link Plan; ảnh chỉ nằm trên máy | Đã gộp; còn 1 P2 (#1388: lúc đang tải và lúc lỗi vẫn hiện bố cục cũ) |
| #1342 (nghiệm thu S2) | Mở 21.12, gộp 11:46: khoảng 47 giờ | Hôm nay được duyệt hai lần: lần gộp đầu lỗi 502 phía GitHub lúc 11:06, PR đồng bộ lại nên phải duyệt lại ở bản mới | Đã gộp. Tốn thêm 1 lượt Codex và khoảng 40 phút |
| #1370 (góc đọc) | 22 giờ, 5 lượt Codex (1 yêu cầu sửa hôm nay) | Lượt 4: chọn góc ở Trang chủ, đợi quá 30 giây rồi mở trang note khi máy chủ lỗi thì mất góc đã chọn. Cùng loại "đường lỗi" với 3 lượt hôm qua | Đã gộp 14:50 |
| Lô câu chữ #1302 | Mở 20.12, chưa gộp, ngày thứ tư | Hôm nay CI **không đỏ lần nào** trên nhánh này (hôm qua 17 lượt đỏ). Còn kẹt vì mỗi lần integration đổi thì CI chạy lại và lượt trước bị huỷ; lúc 23:36 vẫn "chưa có Author check ở bản mới nhất" | Một phần |
| #1378 (ngân sách duyệt theo cỡ PR) | Mở 23:32 ngày 22.12, chờ owner từ 09:08 | Codex yêu cầu sửa 1 P1 (cách tính mới không được vòng hẹn giờ gọi tới) và ghi đây là việc cần owner (đổi trần lượt Codex, loại "chi phí") | Chưa. Chờ owner; P1 chưa sửa |
| CI bị huỷ | 91 lượt bị huỷ trên 192 lượt | Mỗi PR gộp xong thì các PR khác đồng bộ và chạy lại | Chưa. Hàng đợi gộp PR (#1376) chưa có code chạy |
| Dòng "Not Found (HTTP 404)" trong log tick | 2005 dòng trên 2520 dòng của log hôm nay | Như retro 22.12 (S111) | **Đã sửa:** #1387 gộp 22:12; sau đó không còn dòng 404 nào |
| Hai PR xung đột với integration | #1347 (mở 21.12), #1385 | Cùng sửa file với #1299 và #1339 vừa gộp | Chưa |
| Việc sửa sau dồn lại | 333 issue `fix-forward` đang mở (hôm qua 327) | Mở 6, đóng 0 | Chưa |
| Codex đối soát 22:15 (#1353) | Còn mở, đêm thứ mười tám | Việc của Codex | Chưa |

CI: 192 lượt (hôm qua 219): 3 đỏ (cả 3 ở nhánh Trang chủ gọn), 91 bị huỷ, 97 xanh, 1 đang chạy lúc đếm. Lượt đỏ giảm từ 30 xuống 3.

## 4. PR cần từ 3 vòng review

- **#1299** (giải thích Daily không lặp), 6 lượt, 5 lượt yêu cầu sửa. Nguyên nhân gốc: thẻ đã mở phải hiện lại đúng câu cũ, trong khi câu nằm ở kho có thể bị sửa, rút hay duyệt bất cứ lúc nào. Mỗi lượt vá một thứ tự thao tác, lượt sau Codex thử thứ tự khác và lại thấy lỗi. Không có test nào tự sinh các thứ tự ấy.
- **#1370** (góc đọc), 5 lượt, 4 lượt yêu cầu sửa (3 hôm qua, 1 hôm nay). Nguyên nhân gốc như retro 22.12: đổi cách giữ trạng thái mà không lập bảng trạng thái trước khi code.
- **#1342** (nghiệm thu S2), 3 lượt: lượt 1 yêu cầu sửa (22.12, 1 P2 quyền riêng tư tính là chặn), lượt 2 đồng ý, lượt 3 đồng ý lại sau lỗi 502 lúc gộp. Lượt 3 không phải do chất lượng PR.

## 5. Điều tốt, có bằng chứng

- Luật lõi K1–K12 đã chạy (#1377, #1381): mỗi phiên nạp 12 câu thay cho cả tờ luật.
- Lượt CI đỏ giảm từ 30 xuống 3; lô câu chữ không còn đỏ.
- Log tick sạch lại sau #1387 (hết 404 từ 22:12).
- Lời hứa đã chạy thật tăng từ 87/105 lên 95/110; quá hạn giảm từ 8 xuống 7.
- Bản sửa góc đọc trong địa chỉ trang (#1370) đã gộp, sẵn cho lần phát hành tới.
- PR mở giảm từ 11 xuống 7.
- Bốn PR quy trình gộp nhanh: #1381 và #1387 khoảng 2 giờ, #1383 dưới 4 giờ.
- Soát đêm của Codex: 0/9 PR gộp thiếu biên nhận review.

## 6. Điều chưa tốt

- Số việc đạt tiêu chí vẫn 0, ngày thứ hai mươi ba; máy đếm theo nhãn cũng ghi đóng 0 việc kế hoạch.
- 9 PR gộp, ít hơn hôm qua 2.
- Ba PR mức M hôm nay bị Codex ghi thiếu link Plan (#1339, #1344, #1377). S106 chưa làm, ngày thứ năm.
- #1344 (ngày chỉ đọc) lượt đầu có 2 P1: việc đang giữ bị ẩn cùng lời mời hôm nay; lời mở hứa "việc nhẹ hơn" khi không có việc nhẹ nào được duyệt. Thêm 1 P2: câu mới còn chờ duyệt nhưng bật cờ là hiện ngay, không qua kiểm duyệt.
- Cả 6 PR được duyệt kèm P2 đều mở issue sửa sau mới; không issue sửa sau nào được đóng.
- 91 lượt CI bị huỷ, gần bằng số lượt xanh.
- Soát đêm của Codex ghi báo cáo trong ngày có 2 câu sai so với nguồn (bản tạm tính, đăng ở #133).
- `collab-turn --report` vẫn in trần 1 cho mỗi làn ("đang làm 3/1").
- Không có phát hành; 4 cảnh báo bảo mật nghiêm trọng vẫn mở trên bản chạy thật.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10).

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 23.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| #1299 cần 6 lượt vì mỗi lượt lộ một thứ tự thao tác mới | Có cách để máy tự thử các thứ tự thao tác không | https://hypothesis.readthedocs.io/en/latest/stateful.html (tải đủ, 200) | Test theo trạng thái (`RuleBasedStateMachine`): khai báo các thao tác cơ bản và điều phải luôn đúng; thư viện tự sinh chuỗi thao tác, tìm chuỗi làm sai và rút gọn nó. Trang này chỉ mô tả cách làm, không so sánh độ phủ với test theo ví dụ. **Áp dụng (S113):** với thẻ đã lưu, thao tác là "mở thẻ, sửa câu, rút câu, duyệt câu, đổi giọng, mở lại"; điều phải đúng là "thẻ đã mở hiện lại đúng câu cũ". Cần kiểm trước xem repo đã có Hypothesis chưa; thêm thư viện là việc của PR riêng, Codex duyệt |
| 91 lượt CI bị huỷ; hàng đợi gộp PR (#1376) | Merge queue của GitHub dùng được cho repo công khai của tài khoản cá nhân không | Trang "managing a merge queue" trên docs.github.com: **không tải được (404)** hôm nay | **Chưa xác minh**, lần thứ tư. Là cài đặt repo, không tự bật. #1376 tiếp tục bản tự viết. Không tra lại nữa cho tới khi có người cần bật |
| #1370, #1339, #1344: lỗi ở trạng thái đang tải, lỗi, dữ liệu cũ | — | Không tra mới; đọc kết luận Codex | Như retro 22.12 (S112). Hôm nay thêm 3 ca cùng loại |
| Thiếu link Plan | — | Không tra mới | Như 19–22.12 (S106) |
| Gộp lỗi 502 rồi phải duyệt lại (#1342) | — | Không tra mới; đọc log tick | Lỗi tạm thời phía GitHub. **Áp dụng (S114):** lệnh gộp gặp 5xx thì thử lại một lần ở đúng head đã duyệt trước khi đồng bộ PR |

## 8. Chống AI bị "rotten" — cập nhật 23.12

Một điều mới:

- Khi lượt review thứ ba vẫn tìm ra lỗi cùng họ, viết thêm test theo ví dụ không còn đủ: người viết chỉ thử thứ tự mình nghĩ ra, người review nghĩ ra thứ tự khác. Lúc đó đổi sang để máy sinh thứ tự thao tác (#1299).

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục đang chờ owner, do Codex ghi, không phải mục mới của retro:

- **#1378** (ngân sách lượt Codex theo số và cỡ PR): Codex xếp vào loại chi phí. Khuyến nghị: giữ trần 80 như hiện nay cho tới khi P1 của PR được sửa và Codex duyệt lại. Phiên điều phối ghi vào file việc chờ duyệt nếu chưa có.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Số việc đạt tiêu chí 0; máy đếm đóng 0 việc kế hoạch hôm nay.
- Bản sửa góc đọc (#1370) đã gộp; phiên phát hành xét đưa vào lần phát hành tới hay hotfix (R12). Quyền hotfix hiện tại hết hạn cuối ngày 31.12.
- #1347 và #1385 xung đột với integration; #1344 có 2 P1 chờ sửa.
- 333 việc sửa sau đang mở; 35 cảnh báo bảo mật, 4 nghiêm trọng chờ phát hành.
- Bảy lời hứa quá hạn.
- Tác vụ Codex đối soát 22:15 chưa chạy (#1353); việc của Codex.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh); tự xóa nhánh sau khi gộp; chế độ quyền của tác vụ hẹn giờ (S96).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S113 (mới) | Test theo trạng thái cho thẻ đã lưu: máy sinh thứ tự mở thẻ, sửa, rút, duyệt câu, đổi giọng; kiểm thẻ đã mở không đổi câu | mục 4, mục 7 | cả 5 "không" (chỉ thêm test) | AUTO | Mới, vào hàng đợi |
| S112 | PR đổi cách đọc hoặc chuyển trạng thái có bảng "các cách có thể thiếu hoặc lỗi" và test từng dòng | retro 22.12; hôm nay thêm #1339, #1344, #1370 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai |
| S106 | PR mức M có link Plan ngay lúc mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ năm (3 PR hôm nay) |
| #1376 | Hàng đợi gộp PR | mục 3 | cả 5 "không" (bật thật là đổi cổng merge, mức L, Codex duyệt) | AUTO | Việc đã mở; chưa có code chạy |
| S114 (mới) | Lệnh gộp gặp lỗi 5xx thì thử lại một lần ở đúng head đã duyệt | mục 3 (#1342) | cả 5 "không" | AUTO | Mới, vào hàng đợi |
| S105 + dọn | Không mở issue sửa sau mới khi góp ý đã có issue mở; gộp cái trùng, đóng cái đã sửa trong 333 issue | retro 19.12 | cả 5 "không" | AUTO | Chưa làm |
| S90 + S76 | Lô câu chữ chạy lệnh đo của CI trước khi mở PR | retro 02.12 trở đi | cả 5 "không" | AUTO | Một phần: #1302 hết đỏ hôm nay; bước đo trước khi mở PR chưa có |
| — | Tách báo động "PR bị yêu cầu sửa quá 30 phút" khỏi #1350 | retro 22.12 | cả 5 "không" | AUTO | Chưa làm |
| — | Máy đếm "việc đạt tiêu chí" tính cả việc kế hoạch đóng trong ngày; `--report` in đúng trần làn | retro 21.12 | cả 5 "không" | AUTO | Một phần |
| S110, S109, S96, S103, S100, S99, S91, S97, S98, S92, S93, S95 | Như retro 16–22.12 | retro 11–22.12 | cả 5 "không" | AUTO | Chưa làm |
| L105, L114, L115, L119, L122, L126, L89 | Bảy lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Đang làm |
| #1378 | Ngân sách lượt Codex theo cỡ PR | — | Q5 "có" (chi phí) | CẦN OWNER | Chờ owner; xem mục 9 |

Đã xong so với retro 22.12: S111 (#1387, hết 404 trong log), bản nhìn lại 22.12 (#1379), luật lõi (#1377).

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do: làn quy trình còn 1 PR mở chưa gộp (#1378, khác phạm vi với các giải pháp trên), đúng mức một PR quy trình cùng lúc; R7 tạm dừng việc quy trình mới không khẩn cấp. Các mục trên đã ghi vào hàng đợi autopilot theo thứ tự.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 (issue tìm theo chữ "plan" là #1360, một issue sự cố, không phải plan của ngày).
