# Nhìn lại vòng tự động Claude ⇄ Codex: 25.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 7 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1393), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 6 (chờ owner: #1378).
- Sự cố đang mở: #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 17/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/114 đã chạy thật (đã merge, Codex duyệt), 11 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **9 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L130, L89).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 10/15, tuần 2 7/16, tuần 3 1/8, tuần 4 0/5, tuần 7 0/1; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:43; 1 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-25 khung retro, lấy lúc 23:36, integration 8d6bf0c · snapshot 8a9cf46f9f6a

Số ở các mục dưới lấy từ `logs/tick-2026-12-25.log`, `state/2026-12-25.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên PR, lượt CI, issue và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản 18.12 (#1260). Bản tuần 25.12 đã chuẩn bị xong, đang chờ owner trả lời |
| PR đã gộp vào integration | 7 | Hôm qua 5 |
| PR đổi thứ người dùng sẽ thấy khi phát hành và bật | 6 | #1347 và #1396 (sau cờ tắt), #1385, #1398, #1395 và #1397 (câu chữ). Chưa cái nào tới người dùng thật |
| PR tài liệu | 1 | #1393 (bản nhìn lại 24.12) |
| Việc kế hoạch đóng | 0 | Theo bản chụp |
| Issue mới | 4 | #1394, #1401, #1404 (lặp Daily), #1403 (báo động). Issue sửa sau mới: 0 |
| PR đang mở lúc 23:36 | 6 | 4 nháp tạm dừng (#975, #1399, #1400, #1402), 1 PRD tạm dừng (#1405), 1 chờ owner (#1378) |

**Chủ đề lớn của ngày: Daily lặp nội dung.** Bản phát hành bị giữ buổi sáng để sửa lặp (#1394); #1398 sửa và gộp lúc 13:34; bản cuối dựng ở `8d6bf0c0`. Cổng lặp trên 1000 người giả vẫn giữ lại 2 điểm xấu hơn nhẹ, tiêu đề lặp 7 ngày tốt hơn (2853 → 1407). Buổi tối owner yêu cầu không lặp và muốn dùng bầu trời thật của từng ngày (#1404); ba PR xoay chủ đề cố định (#1399, #1400, #1402) được tạm dừng.

Codex: 17 lượt. 13 lượt review trên 7 PR (#1397: 3; #1385, #1393, #1395, #1396: 2; #1347, #1398: 1); phần còn lại là lô câu chữ, soát đêm và người giả. Kết luận: 4 yêu cầu sửa, 9 đồng ý.

Lỗi theo mức (đếm từ bảng của 4 kết luận yêu cầu sửa): **P0: 0. P1: 3** (#1385: 1, #1396: 2). **P2: 5** (#1395: 2, #1396: 1, #1397: 2).

- #1385: chọn góc Nghỉ làm mất việc nhỏ đã giữ và nút hoàn tác.
- #1396: câu đã nhớ có thể quay lại sau khi người dùng xoá lịch sử (đua giữa hai lần gọi); thiếu đánh giá quyền riêng tư mức L.
- #1395: 4 câu Roast vừa duyệt ra lệnh cho người đọc; test chưa chạm đường chọn lô.
- #1397: câu khẳng định điều Lá không biết về người khác; thiếu link Plan.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa), bằng hôm qua.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ #1395 | 08:10 → 18:31 (khoảng 10 giờ) | 11 lượt CI đỏ ở bước kiểm toàn bộ. Lượt tôi đọc (51748125036): 2 test đòi `web.lens-cards.heading` ở trạng thái đã duyệt trong khi lô để nó chưa duyệt. 10 lượt còn lại chưa đọc. Sau đó thêm 1 lượt Codex yêu cầu sửa | Đã gộp. Nguyên nhân (lô không chạy test câu chữ trước khi mở PR) chưa sửa |
| #1396 (Lá nhớ câu đã nói) | khoảng 9 giờ, 2 lượt | 2 P1 quyền riêng tư; CI đỏ ở 2 test màn hình `la-line-memory.spec.ts` | Đã gộp, cờ tắt. Câu riêng tư mới chờ owner trước phát hành |
| #1403: vòng đứng không | hàng chờ trống 220 phút | Máy không còn PR để làm. Ghi chú plan của máy: nhiều việc (#1119–#1123 và khác) đã có PR đầu gộp, còn AC chưa PR nào nhận, nên máy không chọn | Chưa (S116) |
| CI | 207 lượt: 116 xanh, 67 huỷ, 24 đỏ (hôm qua 5) | Đỏ: lô câu chữ 11, ba PR xếp chồng chống lặp 10, #1396 3 | Ba PR chống lặp đang tạm dừng |
| Phát hành | cả ngày | Cổng lặp giữ lại; kiểm toàn bộ trượt 2 lần đầu ở hai bài khác nhau do hết giờ chờ (chưa chứng minh nguyên nhân) | Chờ owner |

Log tick: 1908 dòng, 0 dòng 404, 1 lỗi mạng tạm thời.

## 4. PR cần từ 3 vòng review

- **#1397**, 3 lượt hôm nay (1 yêu cầu sửa, 2 đồng ý). Lượt 3 là duyệt lại sau khi head đổi, không phải thêm lỗi.
- **#1347**, gộp 08:48 sau 1 lượt đồng ý hôm nay, tổng 5 lượt kể cả 4 lượt hôm qua. Nguyên nhân gốc như retro 24.12 (ghi và xoá không đồng bộ, test luôn đợi xong rồi mới làm bước tiếp).

## 5. Điều tốt, có bằng chứng

- 7 PR gộp, trong đó #1347 (kẹt từ 21.12) và #1385 (mở từ 23.12).
- #1398 sửa điểm chặn lặp tiêu đề trong khoảng 2,5 giờ từ lúc mở PR đến lúc gộp, 1 lượt Codex.
- Review chặn được lỗi thật trước khi tới người dùng: câu đã xoá quay lại (#1396), mất nút hoàn tác (#1385).
- Không mở issue sửa sau nào mới.
- Trước khi phát hành, cổng 1000 người giả bắt được độ lặp tăng gấp đôi (#1394).

## 6. Điều chưa tốt

- Việc đạt tiêu chí vẫn 0.
- Vòng đứng không 220 phút trong khi còn nhiều AC chưa làm.
- Lô câu chữ lại đỏ CI vì không chạy test trước khi mở PR (cùng họ với #1302).
- Lời hứa quá hạn tăng từ 8 lên 9 (thêm L130).
- Thiếu link Plan vẫn lặp (#1397), S106 chưa làm.
- Lượt retro này không mở PR giải pháp nào (mục 10).

## 7. Học từ GitHub và nguồn gốc (đọc 25.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| 67 lượt CI bị huỷ | `concurrency` + `cancel-in-progress`, có thể là biểu thức để chỉ huỷ ở một số nhánh | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Repo đã nhóm theo số PR (`pr-check.yml`), nên lượt bị huỷ là lượt đã có head mới thay. Không đổi |
| Ba PR chống lặp xếp chồng, 10 lượt đỏ | PR xếp chồng: CI chạy cho mọi PR trong chồng; gộp từ dưới lên; GitHub tự rebase dây chuyền (`gh stack`) | https://docs.github.com/en/pull-requests/get-started/about-stacked-prs | Chưa dùng. Chưa xác minh tính năng bật được cho repo này. Bài học dùng được ngay: sửa cho PR đáy xanh trước rồi mới mở PR tầng trên |
| Lỗi chỉ lộ ở tổ hợp đầu vào (lặp Daily, lô câu chữ) | Property-based testing: sinh nhiều đầu vào, báo phản ví dụ đã rút gọn | https://fast-check.dev/docs/introduction/what-is-property-based-testing/ | Hợp cho tính chất "không lặp trong N ngày" của #1401/#1404. Thêm thư viện là việc của PR tính năng, Codex duyệt |

## 8. Chống AI bị "rotten"

Một điều mới: khi một cách sửa làm số đo đẹp nhưng đổi mất thứ người dùng cần (xoay 6 chủ đề cho hết lặp, "Vì sao hôm nay?" giảm từ 17,2% xuống 0,7% số ngày), phải nêu cái giá ngay trong tài liệu quyết định. #1399 có nêu, nhờ đó owner đổi hướng trước khi gộp.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới; các mục liên quan đã nằm trong file việc chờ duyệt:

- **Bản tuần 25.12, bản cuối.** Mặc định an toàn: chưa phát hành.
- **Daily hết lặp, mỗi ngày một góc chiêm tinh thật.** Trả lời theo mục trong file.
- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80 cho tới khi P1 được sửa và Codex duyệt lại.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- #1394 còn mở dù #1398 đã gộp; cần đối chiếu AC rồi đóng hoặc ghi phần còn thiếu.
- #1353 (Codex đối soát không chạy) là việc của Codex.

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S116 (mới) | Việc đã gộp PR đầu nhưng còn AC: mở issue tiếp cho phần còn lại (#1119–#1123 và khác) để máy chọn được, không đứng không | mục 3, #1403 | cả 5 "không" | AUTO | Vào hàng đợi |
| S117 (mới, mở rộng S90) | Lô câu chữ chạy test câu chữ của web và API trước khi mở PR; test đỏ thì giữ câu đó ở trạng thái chờ | mục 3, #1395 | cả 5 "không" | AUTO | Vào hàng đợi |
| S112, S113 | Bảng "các cách có thể thiếu hoặc lỗi" và test theo trạng thái; thêm ca #1385, #1396 | retro 22–23.12 | cả 5 "không" | AUTO | Chưa làm |
| S106 | Link Plan ngay khi mở PR mức M (#1397) | retro 19.12 | cả 5 "không" | AUTO | Chưa làm |
| S114, S105 + dọn 334 issue sửa sau | Như retro 23.12 | retro 19–23.12 | cả 5 "không" | AUTO | Chưa làm |
| L105, L114, L115, L119, L122, L126, L128, L130, L89 | Chín lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Đang làm |
| #1378 | Ngân sách lượt Codex theo cỡ PR | — | Q5 "có" (chi phí) | CẦN OWNER | Chờ owner |

Không mở PR giải pháp: làn quy trình còn #1378 mở (chờ owner), giữ một PR quy trình cùng lúc; R7 tạm dừng việc quy trình mới không khẩn cấp. S116 và S117 đã ghi vào đầu hàng đợi autopilot.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền lúc viết. Tóm tắt đăng ở #133.
