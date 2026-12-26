# Nhìn lại vòng tự động Claude ⇄ Codex: 26.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 9 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1406, #1407), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 50 (chờ owner: #1378).
- Sự cố đang mở: #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 17/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L89).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 6 việc (tuần 1: 2, tuần 3: 1, tuần 4: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 2/8, tuần 4 1/5, tuần 5 0/28, tuần 6 0/21, tuần 7 0/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:50; 2 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-26 khung retro, lấy lúc 23:36, integration 1fb403b · snapshot b73646c39045

Số ở các mục dưới lấy từ `logs/tick-2026-12-26.log`, `state/2026-12-26.json`, `collab-turn --report`, `gh`, kết luận Codex trên PR, lượt CI và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Bản thật vẫn là bản 18.12.
- Mục tiêu 10 việc mỗi ngày: máy đóng **6 việc kế hoạch** (#1317, #1286, #1121, #1119, #951, #698; hai việc cuối là việc quy trình). Theo cách đếm "đạt đủ tiêu chí" là 0/3. Hai cách đếm đang lệch nhau.
- 9 PR gộp: **1 đổi thứ người dùng sẽ thấy** khi phát hành (#1548: phản hồi không còn gửi góc đang đọc), 1 là nền cho nút Che nhanh chưa hiện (#1407), 3 đổi công cụ quy trình (#1415, #1417, #1419), 3 tài liệu (#1406, #1532, #1534), 1 test (#975).
- Chỗ nghẽn là **xếp hàng gộp**: việc làm xong nhiều hơn việc gộp kịp.

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` ở #1260 (18.12) |
| PR đã gộp | 9 | Hôm qua 7 |
| PR đang mở | 50, trong đó 16 nháp | Hôm qua 6 |
| Lượt Codex | 17/80 | 14 lượt review PR, còn lại là lô câu chữ, soát đêm, người giả |
| Kết luận trên 10 PR | 11 đồng ý, 3 yêu cầu sửa | |

Lỗi theo mức, đếm từ 3 kết luận yêu cầu sửa: **P0: 0. P1: 2** (#1415, #1419). **P2: 10** (#1415: 2, #1417: 5, #1419: 3). Ngoài ra 4 PR được đồng ý kèm 2 P2 sửa sau mỗi PR (#1407, #975, #1417, #1496).

- #1415 (P1): ký duyệt theo nền hiện tại chứ không phải nền đã đọc.
- #1419 (P1): không đọc được trạng thái giữ chỗ thì vẫn cho miễn trừ.
- #1417 (P2): người ngoài gắn được dấu làm máy bỏ qua việc đóng issue.
- Lặp ở cả 3 kết luận: **mức M thiếu link Plan**. Ở 2/3: sửa sự cố mà không ghi bài học.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa), bằng hôm qua.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Hàng gộp một làn | cả ngày | Mỗi PR phải đồng bộ với integration, chạy CI (trung vị 38 phút, 90% dưới 64 phút, tính từ lúc tạo lượt tới lúc xong), rồi Codex, rồi gộp; mỗi lần gộp làm các PR sau phải đồng bộ lại. `--report`: 27 PR máy làm tiếp được, nên không mở việc mới |
| #1496 | 13:26 → 23:35 mới được duyệt, chưa gộp lúc chụp | Chờ tới lượt trong hàng |
| #1419 | khoảng 10,5 giờ | 1 lượt yêu cầu sửa (20:20), đồng ý 22:16 |
| #1417 | khoảng 7 giờ | 1 lượt yêu cầu sửa, rồi đồng ý |
| Lô câu chữ #1409 | chưa gộp | CI đỏ: `WeekNotePage.test.tsx` đòi `web.week.entry` ở trạng thái chờ trong khi lô đã duyệt. Cùng loại lỗi với #1395 hôm qua. Sau đó chờ #1541 vì chung file |
| CI | 337 lượt: 185 xanh, 127 huỷ, 25 đỏ | Đã đọc 3 lượt đỏ: (1) câu chữ ở trên; (2) Che nhanh: hai cấu hình trình duyệt ghi đè ảnh chụp của nhau; (3) #1275: test nhập giờ sinh có đồng ý trượt ở cả mobile và desktop. 22 lượt còn lại chưa đọc |

Ước tính, chưa đo: với 9 PR mỗi ngày, 27 PR đang làm tiếp được cần khoảng 3 ngày để dọn, chưa tính việc mới.

## 5. PR cần từ 3 vòng review

Không có PR đã gộp hôm nay cần từ 3 vòng.

## 6. Điều tốt, có bằng chứng

- 6 việc kế hoạch đóng trong một ngày (hôm qua 0).
- #975 mở từ 28.11 đã gộp, nhờ đường duyệt mới cho PR do Codex viết (#1415).
- Máy đã có bước tự mở việc tiếp cho việc còn tiêu chí (#1417, xử lý S116 trên integration). Chưa đo tác dụng qua một ngày.
- Review chặn được 2 lỗi P1 trước khi vào integration.
- Clarity ratchet xanh ở 2 lượt CI đã đọc (#1278, #1275).

## 7. Điều chưa tốt

- Nâng trần lên 10–12 việc và làn 6 + 6 trong khi hàng gộp đã đầy: việc mở thêm, chờ nhiều hơn.
- PR đang mở tăng từ 6 lên 50.
- Cả 3 lượt review bị trả về hôm nay đều là PR quy trình.
- Lô câu chữ lại đỏ CI vì không chạy test trước khi mở PR (S117 chưa làm).
- Lời hứa quá hạn tăng từ 9 lên 11.

## 8. Học từ GitHub và nguồn gốc (đọc 26.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| Hàng gộp nối đuôi | Merge queue của GitHub | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Không dùng được: chỉ cho repo thuộc tổ chức; repo này thuộc tài khoản cá nhân |
| Như trên | Gộp theo lô rồi chia đôi khi đỏ (bors) | https://github.com/bors-ng/bors-ng | Hợp với tàu gộp #1295 (đang chế độ bóng). Lô chỉ lợi khi tỉ lệ đỏ thấp; hôm nay 25/210 lượt chạy tới cùng là đỏ. Đề xuất: đo chế độ bóng trước khi bật |
| Như trên | Lô và chia đôi ở công cụ thương mại | https://docs.mergify.com/merge-queue/batches.md | Không cài: là app ngoài, cần owner; chỉ học cách làm |
| 127 lượt CI bị huỷ | `concurrency` + `cancel-in-progress` | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Đã nhóm theo số PR từ trước (đọc 25.12). Không đổi |

## 9. Chống AI bị "rotten"

Điều mới: **đo chỗ nghẽn trước khi nâng chỉ tiêu.** Tăng số việc mở không làm tăng số việc tới người dùng khi khâu gộp chạy nối đuôi. Và khi hai cách đếm cho 6 và 0, phải ghi cả hai, không chọn số đẹp hơn.

## 10. Giải pháp, xếp theo tác động

Theo lệnh owner 26.12 (hết 29.12 23:59): không mở issue hay PR `area:ops` mới, trừ lỗi làm hỏng CI hoặc lỗi an toàn. Lượt này **không làm** giải pháp nào. Danh sách để sau 29.12:

| # | Giải pháp | Học từ | Q1–Q5 | Loại |
|---|---|---|---|---|
| S118 (mới) | Khi còn hơn 15 PR chờ gộp: dồn sức gộp và không chuẩn bị thêm PR mới; báo cáo thêm dòng "PR chờ gộp, ước số ngày dọn" | mục 4 | cả 5 "không" | AUTO |
| S119 (mới) | Đọc kết quả chế độ bóng của tàu gộp #1295, ghi số lượt CI tiết kiệm được, rồi mới bật | bors | cả 5 "không" | AUTO |
| S117 | Lô câu chữ chạy test câu chữ web và API trước khi mở PR (đỏ hai ngày liền) | mục 4 | cả 5 "không" | AUTO |
| S106 | Link Plan ngay khi mở PR mức M (3/3 kết luận trả về) | retro 19.12 | cả 5 "không" | AUTO |
| S120 (mới) | Máy đếm "việc đạt tiêu chí" tính cả việc kế hoạch đóng trong ngày | retro 21.12 | cả 5 "không" | AUTO |

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay: test #1275 và Che nhanh đang đỏ (mục 4); 35 cảnh báo Dependabot.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80 cho tới khi Codex duyệt lại; hôm nay mới dùng 17/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- #1409 đang chờ #1541; test `web.week.entry` cần khớp trạng thái câu trước khi lô gộp được.
- #1353 (đối soát của Codex không chạy) là việc của Codex.

## 12. Bước bị chặn

Không có bước nào bị chặn quyền lúc viết. Tóm tắt đăng ở #133.
