# Nhìn lại vòng tự động Claude ⇄ Codex: 27.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 10 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 4/10 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1552, #1505), không tính.
- Việc kế hoạch 7 tuần: đã chọn 9 (tối thiểu 2 khi có việc sẵn sàng), đạt 4.
- PR đang mở: 41 (chờ owner: #1378).
- Sự cố đang mở: #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 17/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L89).
- Việc xong hôm nay: 7/10 (còn 3); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1277, #1424, #1431, #1457, #1425, #1446, #1462. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 4 (#1431, #1457, #1425, #1462). PR quy trình gộp hôm nay: 2 (#1421, #1540), không tính vào số việc xong.
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 4 việc (tuần 5: 3, tuần 6: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 2/8, tuần 4 1/5, tuần 5 3/28, tuần 6 1/21, tuần 7 0/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: hoạt động mới nhất lúc 21:45; 1 file đổi trong 2 giờ qua.

Nguồn: bản chụp 2026-12-27 khung retro, lấy lúc 23:36, integration 6503579 · snapshot 4a37a40929e2

Ghi chú của người viết: bản chụp xếp #1540 vào "PR quy trình", nhưng #1540 là PR sửa giao diện web (nhãn `area:feature`). Số được chép nguyên; chỗ lệch này ghi ở mục 10.

Số ở các mục dưới lấy từ `logs/tick-2026-12-27.log`, `state/2026-12-27.json`, `collab-turn --report`, `gh`, kết luận Codex trên PR, lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Bản thật vẫn là bản 18.12.
- Mục tiêu 10 việc mỗi ngày: **xong 7/10**. Trong 7 việc, 6 việc là tài liệu mô tả tính năng (tuần 5–6) và 1 việc là test cho Trang chủ.
- 10 PR gộp: **1 PR sửa thứ người dùng sẽ thấy** khi phát hành (#1540: 6 lỗi hiển thị ở màn hình nhỏ và thẻ kết quả Radar). 6 PR tài liệu tính năng, 1 PR test, 1 PR công cụ đếm việc (#1421), 1 bản nhìn lại hôm qua.
- Máy tính **ngủ từ 17:47 đến 21:28** (gần 4 giờ). Trong lúc đó không PR nào được gộp và tác vụ chạy mỗi giờ lỡ lượt (#1558).
- PR đang mở giảm từ 50 xuống 41. Máy không mở việc mới cả ngày, chỉ dọn hàng.

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` ở #1260 (18.12) |
| PR đã gộp | 10 | Hôm qua 9 |
| PR đang mở | 41, trong đó 16 nháp | Hôm qua 50 |
| Lượt Codex | 17/80 | 14 lượt review PR, 2 lượt soát đêm, 1 lượt người giả |
| Kết luận trên 10 PR được review | 11 đồng ý, 3 yêu cầu sửa | #1496 được duyệt từ 26.12 |
| Thời gian từ mở tới gộp (trung vị) | 20,7 giờ | Bản soát đêm trên #133, tạm tính |

Lỗi theo mức, đếm từ 3 kết luận yêu cầu sửa: **P0: 0. P1: 1** (#1540). **P2: 3** (#1521).

- #1540 (P1): cách sửa thanh điều hướng làm chữ không phóng to đủ 200% cho người cần chữ lớn; test mới không đo điều này. Sửa trong 1 vòng.
- #1521 (P2, quyền riêng tư): tài liệu cho phép cửa sổ thứ hai vẫn cá nhân hoá sau khi người dùng đã rút đồng ý ở cửa sổ kia. Vòng 2 vẫn còn một trường hợp sót.
- #1521 (P2): mức L thiếu bản ghi quyết định kiến trúc.

Bản soát đêm (tạm tính): **6 PR được duyệt kèm lỗi sửa sau** (#1553–#1557, #1559). 3 trong 6 là thiếu giấy tờ của mức việc (link Plan, bản ghi quyết định, bằng chứng nghiên cứu). Soát đêm cũng thấy **3 câu sai trong báo cáo gửi owner**: hai lần viết "hôm nay chỉ có tài liệu, test, tính năng tắt" trong khi #1540 đã gộp lúc 13:25; một lần ghi sai giờ Codex duyệt.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa) theo API, bằng hôm qua. Thông báo khi push ghi 36.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Máy tính ngủ | 17:47–21:28, vòng dừng 232 phút | Dòng log `tick ngừng ... Mac ngủ`. Từ 17:05 đến 22:52 không PR nào gộp. Autopilot lỡ lượt 20:37 (#1558) |
| Hàng gộp nối đuôi | cả ngày | 10 PR gộp từ 07:08 đến 22:52. Mỗi PR phải đồng bộ với integration, chờ CI, chờ Codex rồi mới gộp: khoảng 1 đến 1,5 giờ mỗi PR. `--report` cuối ngày: 18 PR máy làm tiếp được, 14 PR chưa có kiểm tra ở nền hiện tại |
| #1521 | 4 lượt Codex, **được duyệt 2 lần, vẫn chưa gộp** | Xem mục 5 |
| Tài liệu chạy trọn bộ CI | 7/10 PR gộp là PR tài liệu (6 PR tính năng chỉ đổi tài liệu và test kiểm tài liệu trong `scripts/`, 1 bản nhìn lại) | Mỗi PR vẫn chờ một lượt CI đầy đủ sau mỗi lần đồng bộ |
| #1505 (PR của Anti) | cả ngày không tiến | Thân PR thiếu các cổng G1–G10; nằm trong plan nhưng không gắn việc |

CI hôm nay: 70 lượt (`pr-check` 68: 35 xanh, 32 huỷ, 1 đang chạy lúc đếm; `ui-screens` 2 xanh). **Không lượt nào đỏ.** Hôm qua 337 lượt, 25 đỏ. Giảm vì không mở việc mới và máy ngủ gần 4 giờ.

## 5. PR cần từ 3 vòng review

**#1521** (tài liệu khung màn Học và câu hỏi đồng ý): 4 vòng, chưa gộp.

- Vòng 1 và 2 (12:59, 14:26): yêu cầu sửa thật. Lần sửa đầu chỉ vá đúng câu bị nêu; trường hợp "hai cửa sổ cùng mở, cửa sổ kia không được báo" vẫn hở. Gốc: khi bị nêu lỗi rút đồng ý, không liệt kê hết các trạng thái cửa sổ trước khi sửa.
- Vòng 3 (15:33): đồng ý. Nhưng lúc đó #1522 đang giữ lượt gộp; #1522 gộp xong thì nền đổi, lời đồng ý thành cũ.
- Vòng 4 (21:41): đồng ý lần nữa, Codex ghi rõ "phần thay đổi so với lần trước là rỗng". Máy vừa thức dậy thì từ chối giữ lượt cho #1521 (`đã hết lượt giữ integration ở head 5fdfe38`): lượt giữ 90 phút đã hết trong lúc máy ngủ. #1524 lấy lượt và gộp trước, nền lại đổi.

Gốc của hai vòng thừa: thời gian giữ lượt vẫn chạy khi máy ngủ, và PR đã được duyệt không được gộp trước khi PR khác lấy lượt.

## 6. Điều tốt, có bằng chứng

- Xong 7/10 việc, 4 việc kế hoạch đóng đủ tiêu chí. Hôm qua cách đếm này là 0/3.
- Công cụ đếm "xong x/10" (#1421) đã chạy trong bản chụp ngay ngày đầu.
- 0 lượt CI đỏ.
- PR đang mở giảm 9. Máy giữ đúng luật "không mở việc mới khi còn hơn 15 PR chờ" (ghi chú plan trong file trạng thái).
- Review chặn 1 lỗi P1 về chữ lớn và 1 lỗ hổng rút đồng ý trước khi vào integration.
- Soát đêm tự bắt được 3 câu sai trong báo cáo.

## 7. Điều chưa tốt

- Máy ngủ gần 4 giờ giữa buổi tối, không có gì giữ máy thức hay chạy bù.
- #1521 tốn 4 lượt Codex, 2 lượt cuối không tìm ra gì mới.
- 6/10 PR gộp kèm lỗi sửa sau (soát đêm, tạm tính); một nửa là thiếu giấy tờ mức việc (S106, lặp nhiều ngày).
- Báo cáo gửi owner có 3 câu sai với nguồn.
- 6 trong 7 việc xong là tài liệu. Phần code của các tính năng tuần 5–7 (#1537, #1538, #1539, #1541) vẫn chờ trong hàng.
- 11 lời hứa quá hạn, không đổi (đang bị giữ theo lệnh 26.12).

## 8. Học từ GitHub và nguồn gốc (đọc 27.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| Mỗi lần gộp bắt PR sau đồng bộ và chạy lại | GitHub có hai chế độ: "strict" (nhánh phải mới nhất, chạy nhiều lượt hơn) và "loose" (ít lượt hơn, có thể đỏ sau khi gộp). Nhánh đông người thì GitHub khuyên dùng merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches | Vòng của mình tự áp chế độ strict cho mọi PR. Đề xuất S121: PR chỉ đổi tài liệu, đã được duyệt và CI xanh thì không cần chạy lại khi nền chỉ đổi ở file khác. Merge queue vẫn không dùng được cho repo tài khoản cá nhân (đã kiểm 26.12) |
| PR tài liệu chạy trọn bộ CI | Không dùng lọc đường dẫn để bỏ qua workflow bắt buộc: check sẽ treo "Pending" và chặn gộp. Thay vào đó cho workflow chạy và bỏ qua job bằng điều kiện; job bị bỏ qua báo "Success" | https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks | Hợp. Đề xuất S122: `pr-check` vẫn chạy với mọi PR, nhưng các job nặng (e2e, build) bỏ qua khi PR chỉ đổi tài liệu và test kiểm tài liệu. Các job kiểm tài liệu và dữ liệu riêng tư giữ nguyên |
| Hàng gộp nối đuôi | Gộp theo lô (bors) | https://github.com/bors-ng/bors-ng | Như hôm qua: chờ đọc số của tàu gộp #1295 ở chế độ bóng (S119). Hôm nay 0 lượt đỏ, là điều kiện tốt cho gộp theo lô |

## 9. Chống AI bị "rotten"

Điều mới: **lời đồng ý của người review gắn với nội dung, không gắn với vị trí trong hàng.** Khi phần thay đổi là rỗng, gọi review lại chỉ tốn lượt và làm người review quen bấm đồng ý. Và báo cáo viết từ trí nhớ đầu ngày sẽ sai khi ngày đổi: câu "hôm nay chỉ có tài liệu" phải đọc lại danh sách PR đã gộp ngay trước khi gửi.

## 10. Giải pháp, xếp theo tác động

Theo lệnh owner 26.12 (hết 29.12 23:59): không mở issue hay PR `area:ops` mới, trừ lỗi làm hỏng CI hoặc lỗi an toàn. Không lỗi nào hôm nay thuộc hai loại đó. Lượt này **không làm** giải pháp nào. Danh sách để sau 29.12:

| # | Giải pháp | Học từ | Q1–Q5 | Loại |
|---|---|---|---|---|
| S123 (mới) | Thời gian giữ lượt gộp không tính lúc vòng dừng (máy ngủ); PR đã được duyệt ở đúng head được gộp trước khi PR khác lấy lượt | mục 5 | cả 5 "không" | AUTO |
| S124 (mới) | Nền đổi nhưng phần thay đổi của PR là rỗng và file không trùng: giữ lời đồng ý cũ, không gọi Codex lại. Cần Codex phản biện thiết kế trước vì đụng cổng gộp | mục 9 | cả 5 "không" | AUTO, qua review |
| S122 (mới) | PR chỉ đổi tài liệu và test kiểm tài liệu: bỏ qua job nặng bằng điều kiện ở job, không lọc đường dẫn | GitHub Docs | cả 5 "không" | AUTO |
| S121 (mới) | PR tài liệu đã duyệt không phải chạy lại CI khi nền đổi ở file khác | GitHub Docs (strict/loose) | cả 5 "không" | AUTO, qua review |
| S125 (mới) | Giữ máy thức khi vòng đang chạy (`caffeinate` quanh tiến trình tick) và chạy bù lượt lỡ khi máy thức dậy. Không giữ được nếu máy bị gập | mục 4 | cả 5 "không" (trên máy, gỡ được) | AUTO |
| S126 (mới) | Trước khi gửi báo cáo 14:00 và 22:00: đọc lại danh sách PR đã gộp, câu "chỉ có tài liệu/test" do máy tính ra | soát đêm | cả 5 "không" | AUTO |
| S127 (mới) | Bản chụp xếp nhầm #1540 (sửa giao diện) vào "PR quy trình": phân loại theo nhãn `area:` thay vì theo cách hiện tại | mục 1 | cả 5 "không" | AUTO |
| S118, S119, S117, S106, S120 | Như bản 26.12. S120 đã được #1421 làm một phần (dòng "xong x/10") | retro 26.12 | cả 5 "không" | AUTO |

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay: sửa 6 lỗi sửa sau #1553–#1557, #1559; bổ sung cổng cho #1505; 35 cảnh báo Dependabot; khi sửa lỗi rút đồng ý thì liệt kê hết trạng thái cửa sổ trước (bài học từ #1521).

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 17/80.

Gửi phiên điều phối để biết:

- Máy ngủ 17:47–21:28 làm vòng dừng gần 4 giờ. Nếu muốn máy chạy buổi tối thì cần cắm điện và không gập máy; S125 chỉ giúp được phần còn lại.
- Quyền hotfix (R12) hết hạn cuối ngày 31.12; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- #1521 đã được Codex duyệt 2 lần, chỉ còn chờ lượt gộp.
- #1353 (đối soát của Codex không chạy) là việc của Codex.
