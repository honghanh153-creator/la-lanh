# Nhìn lại vòng tự động Claude ⇄ Codex: 01.01.2027

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 11 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 1/9 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1411), không tính.
- Việc kế hoạch 7 tuần: đã chọn 9 (tối thiểu 2 khi có việc sẵn sàng), đạt 1.
- PR đang mở: 26 (chờ owner: #1378).
- Sự cố đang mở: #1637 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2027-01-01 (từ 01/01 16:44); #1636 [ops-alert] tick ngừng không rõ lý do (từ 01/01 16:44); #1614 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-31 (từ 31/12 13:26); #1597 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-30 (từ 30/12 12:29); #1583 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-29 (từ 29/12 14:28); #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 17/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **13 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L136, L89).
- Việc xong hôm nay: 3/10 (còn 7); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1118, #1115, #1277. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 1 (#1118). PR quy trình gộp hôm nay: 1 (#1411), không tính vào số việc xong. Không tính: 6 PR chưa ghi tiêu chí (#1602, #1608, #1547, #1610, #1617, #1623).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 1 việc (tuần 3: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 4/8, tuần 4 1/5, tuần 5 6/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: im từ 20:55, hơn 26 giờ không file nào đổi.

Nguồn: bản chụp 2027-01-01 khung retro, lấy lúc 23:36, integration 572cd9b · snapshot cf4d6b24176b

Số ở các mục dưới lấy từ `logs/tick-2027-01-01.log`, `state/2027-01-01.json`, `gh`, kết luận Codex trên PR, log các lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 3/10**, ngày thứ ba liên tiếp ở mức 3/10.
- Gộp 11 PR (hôm qua 12).
- Phần vào integration hôm nay, tất cả tính năng mới còn tắt: câu bỏ qua việc nhỏ cho người không rõ giờ sinh (#1628); Trang chủ gọn để chữ Note hiện ngay màn đầu (#1602) và trang Nghỉ đứng yên khi máy tắt chuyển động (#1618); Note Tuần có nút Thử lại và tiêu đề đọc được ở chữ to (#1609, #1608); bản đọc theo ngày sinh không còn tự nhận là dựa trên lá số (#1610); nút Che nhanh và việc gắn nó vào chín màn riêng tư (#1411, #1547); hai PR bằng chứng cho ba lô (#1617, #1623).
- Phép đo ba lô sau khi sửa chữ **vẫn không đạt** (2,77, mốc 3,7) và được ghi đúng như vậy (#1623).
- Review bắt được **1 lỗi nặng (P1)** trước khi gộp: bật Che nhanh lên thì khi cuộn trang hoặc mở bảng chọn, nút Che nhanh bị che hoặc trôi khỏi màn (#1547). Sửa và duyệt lại trong 109 phút. Cờ vẫn tắt nên người dùng chưa từng gặp.
- Một quãng hơn 4 giờ không gộp được gì (12:33–16:46). Trong đó vòng tự động **ngừng 89 phút (15:15–16:44), chưa rõ vì sao** (#1636).
- Điều mới tìm ra hôm nay: các lần bộ kiểm trên GitHub "treo 60 phút" **không phải do một test treo**. Bộ kiểm vẫn đang chạy tiếp từng test thì bị cắt vì chạm trần 60 phút. Bộ kiểm đã dài sát trần. Kết luận của bản 31.12 sai ở chỗ này.

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 11 | Hôm qua 12 |
| PR mở mới trong ngày | 4 | #1632, #1635, #1638, #1640. Kế hoạch sáng chủ ý không mở thêm vì hàng đang đầy |
| PR đang mở | 26 | Hôm qua 32 |
| Lượt Codex | 17/80 | 14 kết luận review; 2 lượt soát đêm (bản chốt 31.12 lúc 00:09, bản tạm tính 01.01); 1 lượt người giả |
| Kết luận của 14 lượt review | 13 đồng ý, 1 yêu cầu sửa | Hôm qua 17 đồng ý, 1 yêu cầu sửa |
| Thời gian từ mở tới gộp (trung vị, 11 PR) | khoảng 28 giờ | Tự tính từ `gh`. Hôm qua khoảng 19 giờ. Hai PR Che nhanh mở từ 26.12 mất 6 ngày |

Lỗi theo mức, đếm từ bảng lỗi trong 14 kết luận: **P0: 0. P1: 1. P2: 12 dòng (9 lỗi khác nhau; 3 dòng là lỗi cũ của #1411 nêu lại ở vòng sau).**

- 1 lỗi P1, chặn gộp:
  - #1547 (Che nhanh trên chín màn): khi mở bảng tâm trạng hay bảng hoàn cảnh ở Trang chủ, lớp phủ che nút Che nhanh và bàn phím không tới được nút; cuộn trang thì nút trôi khỏi màn. Trái AC-CN01 (nút luôn thấy, không bị che). Đã sửa, có test cho cả chín màn và năm bảng. Gộp 16:46.
- 9 lỗi P2, không chặn gộp:
  - Thiếu link Plan trước khi làm của mức M: #1628, #1411, #1547 (đã bổ sung trước khi gộp), #1610. Loại S106, **ngày thứ sáu liên tiếp**.
  - Thiếu ảnh màn 390 hoặc test trên trình duyệt: #1628, #1411.
  - #1411 nên xếp mức L (tính năng mới) thay vì M.
  - Test chưa chặt: #1608 (phép kiểm "không ghi gì" cho phép đổi bất kỳ cột nào của phiên khách); #1610 (hai trường hợp không có lá số thoát ra trước khi kiểm, vẫn được đếm là đạt).
- Phiếu sửa sau mở hôm nay: 5 (#1630, #1631, #1633, #1634, #1639). **1 phiếu trùng**: #1634 ghi lại đúng 3 lỗi của #1630 cho cùng PR #1411. Hôm qua trùng 4.

Bản soát đêm (tạm tính, đăng 23:11 trên #133): 0/11 PR gộp thiếu biên nhận review; 5 lỗi lọt sau khi Codex duyệt (là 5 phiếu sửa sau ở trên); **2 câu sai trong 17 báo cáo**, cả hai ở báo cáo 22:00:

- Báo cáo nói 6 PR không được tính vì chưa ghi tiêu chí. Soát đêm đọc thấy #1547 và #1617 **có ghi** tiêu chí. Con số 6 này lấy từ bản chụp, nên có thể chính bản chụp đọc sai hai PR đó (mục 12).
- Báo cáo ghi lượt tự chạy bị lỡ là 15:48; cảnh báo #1637 ghi 15:37.

Cảnh báo Dependabot đang mở: **36** (4 nghiêm trọng, 23 cao, 9 vừa). Không đổi so với hôm qua. Chưa ai làm.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Không gộp được gì | 253 phút (12:33–16:46) | Ba việc nối nhau trên #1547: Codex trả về lúc 13:26 (lỗi P1), sửa xong 14:11; bộ kiểm chạy khoảng một giờ, Codex duyệt lại 15:15; ngay sau đó vòng tự động ngừng tới 16:44 |
| Vòng tự động ngừng | 89 phút (15:15–16:44) | **Chưa rõ.** Máy tự ghi: Mac không ngủ, không khởi động lại (#1636). Lượt này chưa đọc `launchd.err` |
| Bộ kiểm bị cắt ở phút 60 | 3 lượt, khoảng 183 phút máy | Lượt 53105195473, 53121216419 (nhánh #1547) và 53124354184 (nhánh #1638). Xem phần dưới bảng |
| Lượt CI bị huỷ | 37 trong 81 lượt `pr-check` | Hôm qua 58/130 |
| Lượt CI đỏ | 6 | Hôm qua 0. Xem phần dưới bảng |
| Lượt tự chạy mỗi giờ lỡ | lượt 15:37 | #1637, trùng quãng vòng tự động ngừng. Ngày thứ sáu có cảnh báo loại này trong 7 ngày |
| Ba gói lớn của Anti (#1537, #1538, #1539) | cả ngày không vào hàng | Nhánh chưa lấy bản chung mới; máy không có quyền sửa thay Anti. Ba việc này nằm trong 10 việc của ngày |

**Bộ kiểm bị cắt ở phút 60 (sửa lại bản 31.12).** Lượt này đọc log của ba lượt hôm nay và một lượt hôm qua (52885963666, lần 1):

- Cả bốn lượt đều **đang chạy tiếp bình thường** lúc bị cắt. Hai lượt đang ở giữa test Python (67–77%), hai lượt đang chạy test trình duyệt, mỗi test qua trong vài giây.
- Không có test nào đứng yên. Vậy không có "test treo" để tìm.
- Một lượt xanh hôm nay mất trung vị 46 phút, lượt xanh chậm nhất 60,2 phút. Bộ kiểm đã dài sát trần 60 phút; máy chạy của GitHub chậm hơn một chút là bị cắt.
- Nhánh Che nhanh thêm test trình duyệt cho chín màn và năm bảng, nên dễ vượt trần nhất. Mỗi PR thêm test lại đẩy cả hàng tới gần trần hơn.

**Lượt CI bị huỷ**, đối chiếu từng lượt với lượt thay nó:

- 35/37 lượt bị huỷ có lượt thay **cùng commit** (hôm qua 57/58). Kết luận của bản 31.12 đứng vững ngày thứ hai.
- 21 lượt bị huỷ trong vòng 10 giây, không tốn thời gian máy.
- 16 lượt bị huỷ khi đang chạy dở, tổng khoảng 410 phút máy (gồm 3 lượt bị cắt ở phút 60). Nhánh #1547 chiếm 12 lượt huỷ.

**6 lượt CI đỏ:**

- #1610: test của chính PR đỏ (4 trường hợp), đã sửa trước khi gộp. Đây là CI làm đúng việc.
- #1640 (PR mới, chưa gộp): 4 lượt đỏ. Hai lượt đầu đỏ sau 8–12 phút, chưa đọc lý do. Lượt thứ ba đỏ ở test của chính PR. Lượt thứ tư đỏ ở test "trang Nghỉ không gọi API nào" trên màn điện thoại: mong không có lời gọi nào, nhận được 3. **Cùng commit đó, lượt chạy song song lại xanh**, và cùng test đó trên màn máy tính cũng xanh.
- Nhánh #1608: đỏ ở một test của ba lô (`BackpackRoute.test.tsx`), trong khi PR này chỉ thêm test cho API Note Tuần.

Hai dòng cuối là **hai test nghi chập chờn** (lúc xanh lúc đỏ trên cùng code). Test trang Nghỉ mới vào hôm nay cùng #1618 và là test giữ lời hứa riêng tư "trang Nghỉ không gửi gì đi". Chưa biết đó là test đếm sai thời điểm hay trang thật sự thỉnh thoảng có lời gọi nền. Cần làm rõ trước khi bật cờ Trang chủ gọn.

CI hôm nay: 97 lượt (`pr-check` 81: 36 xanh, 37 huỷ, 6 đỏ, 2 đang chạy lúc đếm; `ui-screens` 16 xanh).

## 5. PR cần từ 3 vòng review

- **#1411 (nút Che nhanh): 3 lượt review** (1 hôm qua, 2 hôm nay), cả ba đều đồng ý. Không vòng nào do lỗi chặn. Nguyên nhân: nền integration đổi trong lúc PR chờ, nên biên nhận cũ hết hiệu lực và Codex phải đọc lại. Ba lỗi P2 không ai sửa giữa các vòng, nên mỗi vòng nêu lại đúng ba lỗi đó và mở thêm một phiếu sửa sau (#1630, #1634). PR mở từ 26.12, chờ 6 ngày.
- #1547 và #1629: 2 lượt. #1547 vì lỗi P1; #1629 vì nền đổi.

## 6. Điều tốt, có bằng chứng

- Codex bắt được lỗi P1 của #1547 trước khi gộp; sửa và duyệt lại trong 109 phút.
- 0/11 PR gộp thiếu biên nhận review.
- Phép đo không đạt được báo đúng là không đạt (#1623; #1635 và #1638 đang mở cũng ghi rõ chưa đạt). Không hạ ngưỡng để qua.
- Kế hoạch sáng chủ ý không mở PR mới để dọn hàng: PR đang mở giảm từ 32 xuống 26.
- Phiếu sửa sau trùng giảm từ 4 xuống 1; câu sai trong báo cáo giảm từ 3 xuống 2.
- Hai PR Che nhanh gác từ 26.12 đã gộp.
- Kế hoạch 7 tuần đóng thêm 1 việc (#1118, tuần 3).
- Tìm ra nguyên nhân thật của các lần CI bị cắt ở phút 60 bằng cách đọc log, không suy từ cấu hình.

## 7. Điều chưa tốt

- Xong 3/10 việc, ngày thứ ba liên tiếp. Kế hoạch 7 tuần 37/117 khi lịch đã ở ngày 48 trên 49.
- 3 trong 10 việc của ngày (ba gói của Anti) không nhúc nhích cả ngày. Chọn chúng vào kế hoạch ngày khi máy không sửa được là chọn việc chắc chắn không xong.
- Vòng tự động ngừng 89 phút không rõ lý do.
- Bộ kiểm dài sát trần 60 phút; 3 lượt bị cắt.
- 6 lượt CI đỏ, trong đó 2 test nghi chập chờn, một cái là test riêng tư.
- Thiếu link Plan mức M ngày thứ sáu (S106).
- Log máy ghi 62 lần "chưa đủ bằng chứng có biên nhận" và 64 lần "còn PR mở nêu việc này" khi thử đóng việc. Hôm qua 68.
- 13 lời hứa quá hạn, không đổi ngày thứ tư. 9 bản nháp quy trình gác từ 26.12 vẫn chưa đi tiếp dù lệnh tạm dừng đã hết hạn 29.12.
- Dependabot 36, chưa ai làm.
- Bản nhìn lại 31.12 kết luận "CI treo" mà chưa đọc log. Đây là lần thứ ba trong 4 ngày bản nhìn lại ghi một nguyên nhân chưa kiểm.

## 8. Học từ GitHub và nguồn gốc (đọc 01.01.2027)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| Bộ kiểm dài sát trần 60 phút | Chia test trình duyệt thành nhiều phần chạy song song bằng `--shard=x/y`, mỗi phần một job trong `strategy.matrix`; gom báo cáo bằng `merge-reports` | https://playwright.dev/docs/test-sharding | Áp dụng được, miễn phí với repo công khai. Cần Codex phản biện: bước kiểm hiện dùng chung một lệnh với máy tác giả ("same command as the Mac author check"), chia ra thì hai nơi khác nhau. Hướng an toàn hơn để làm trước: tách test trình duyệt thành job riêng, giữ nguyên lệnh (S139) |
| Test lúc xanh lúc đỏ | Playwright mặc định không chạy lại test đỏ. Bật `retries` thì test đỏ lần đầu, xanh lần sau được xếp riêng là "flaky" trong báo cáo | https://playwright.dev/docs/test-retries | Áp dụng một phần. `retries` giúp **nhìn ra** test chập chờn. Không dùng cho test riêng tư: test "không gọi API nào" mà đỏ một lần thì phải tìm nguyên nhân, chạy lại cho xanh là che lỗi (S140) |
| Lượt CI cùng commit huỷ nhau | `cancel-in-progress` nhận biểu thức; tài liệu có ví dụ chỉ huỷ theo điều kiện | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Như bản 31.12 (S136). Hôm nay thêm một ngày số liệu: 35/37 |
| Trần thời gian của job và của từng bước | `timeout-minutes` | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax | **Vẫn chưa xác nhận được từ nguồn**, ngày thứ hai. Trang quá dài, công cụ đọc không tới mục này. Hôm nay không còn cần gấp: nguyên nhân là bộ kiểm dài, không phải test treo, nên hạ trần từng bước sẽ làm hỏng thêm |
| Hàng gộp nối đuôi | Merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Không đổi. Trang đọc lại hôm nay không có câu nào nói loại tài khoản nào dùng được. Kết luận "repo tài khoản cá nhân không dùng được" vẫn chỉ dựa vào phần Codex trích trên #1589 |

## 9. Chống AI bị "rotten"

Điều mới: **"đã đếm" chưa đủ, phải mở đúng thứ mình đang kết luận.** Bản 31.12 đếm đúng hai lượt CI bị cắt ở phút 60, rồi gọi đó là "treo" và đề xuất đi tìm test treo và hạ trần thời gian. Hôm nay mở log thì bộ kiểm vẫn đang chạy tiếp; giải pháp đề xuất hôm qua sẽ làm mọi thứ tệ hơn. Từ nay một giải pháp chỉ được xếp "AUTO, làm được" khi nguyên nhân của nó đã được đọc từ bằng chứng trực tiếp (log, diff, dữ liệu); còn lại ghi là "giả thuyết, bước đầu là đọc log".

## 10. Giải pháp, xếp theo tác động

Lượt này **không làm** giải pháp nào. Lý do: lượt bắt đầu sau 23:35 (R9); đang có PR quy trình còn mở (#1378) và 9 bản nháp đã gác chưa đi tiếp; không giải pháp nào dưới đây cùng phạm vi với các PR đó. Tất cả đã ghi vào hàng việc của lượt tự chạy.

| # | Giải pháp | Bằng chứng nguyên nhân | Q1–Q5 | Loại |
|---|---|---|---|---|
| S139 (mới, thay S137) | Bộ kiểm dài sát trần: tách test trình duyệt thành job riêng chạy song song với phần còn lại; sau đó mới xét chia nhỏ (`--shard`). Không hạ trần thời gian | log 4 lượt bị cắt đều đang chạy tiếp; lượt xanh trung vị 46 phút, chậm nhất 60,2 | cả 5 "không" | AUTO, cần Codex phản biện |
| S140 (mới) | Hai test nghi chập chờn: chạy lặp tại máy để xác nhận; với test "trang Nghỉ không gọi API" phải tìm ra 3 lời gọi đó là gì trước khi bật cờ | lượt 53154412723 đỏ, lượt 53154412742 cùng commit xanh; lượt 53083184453 đỏ ở test ngoài phạm vi PR | cả 5 "không" | AUTO, không thuộc `area:ops`, làm được ngay |
| S141 (mới) | Kế hoạch ngày không chọn việc mà máy không sửa được (nhánh của agent khác chưa lấy bản chung); ghi chúng ở mục "chờ người khác" | #1537, #1538, #1539: 3/10 việc đứng yên cả ngày | cả 5 "không" | AUTO |
| S142 (mới) | Vòng tự động ngừng không rõ lý do: khi phát hiện, máy chép ngay đoạn cuối `launchd.err` và log nhịp máy vào cảnh báo | #1636 không kèm dòng log nào | cả 5 "không" | AUTO |
| S136 (lặp) | Lượt CI đang chạy trên đúng commit không bị lượt cùng commit huỷ | 35/37 hôm nay, 57/58 hôm qua | cả 5 "không" | AUTO, cần Codex phản biện |
| S135 (lặp, nhẹ hơn) | Lỗi không chặn nêu lại ở vòng sau thì dùng lại phiếu cũ | #1634 trùng #1630 | cả 5 "không" | AUTO |
| S106 (lặp, ngày 6) | PR mức M thiếu link Plan: báo khi mở PR | 4 PR hôm nay | cả 5 "không" | AUTO |
| S129 (lặp) | Bản chụp đếm "chưa ghi tiêu chí": đối chiếu với cách soát đêm đọc thân PR | #1547, #1617 | cả 5 "không" | AUTO |
| S126 (lặp) | Báo cáo đọc lại nguồn ngay trước khi đăng | 2 câu sai ở báo cáo 22:00 | cả 5 "không" | AUTO |
| S138, S128, S125 | Như bản 31.12 | 126 dòng thử đóng việc; #1637 | cả 5 "không" | AUTO |
| S131–S134, S117–S124, S127 | Như các bản 26–30.12 | retro 26–30.12 | cả 5 "không" | AUTO |

S137 của bản 31.12 (tìm test treo, hạ trần thời gian từng bước) **rút lại**: nguyên nhân nó dựa vào không đúng.

Việc đi trước mọi giải pháp mới: đưa 9 bản nháp đã gác (#1499, #1500, #1502, #1504, #1509, #1511, #1513, #1515, #1517) đi tiếp.

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- S140 ở trên.
- Phiếu sửa sau #1630, #1631, #1633, #1639; đóng phiếu trùng #1634.
- Hai phép đo không đạt (ba lô #1276, Trang chủ gọn #1277) và phép đo Che nhanh (#1638): cần quyết sửa chữ, sửa màn hay đo lại.
- 36 cảnh báo Dependabot.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 17/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) đã hết hạn 23:59 ngày 31.12. Từ hôm nay mọi bản sửa lên app thật chờ owner.
- #1637 (lỡ lượt tự chạy 15:37) cần chạy bù bằng tay nếu chưa chạy.
- Test riêng tư của trang Nghỉ nghi chập chờn (S140): nên làm rõ trước bản phát hành nào bật Trang chủ gọn.
- #1353 (đối soát của Codex không chạy) là việc của Codex.

## 12. Còn thiếu

- Chưa đọc `launchd.err` quanh 15:15–16:44, nên chưa biết vì sao vòng tự động ngừng.
- Hai test nghi chập chờn: mới thấy mỗi test đỏ một lần; chưa chạy lặp để xác nhận, chưa biết 3 lời gọi API ở trang Nghỉ là gì.
- Hai lượt đỏ đầu của #1640 (8–12 phút): chưa đọc lý do.
- Bản chụp ghi #1547 và #1617 "chưa ghi tiêu chí", soát đêm đọc thấy có ghi: chưa đối chiếu ai đúng.
- Mục `timeout-minutes` của tài liệu GitHub và mục "ai dùng được" của merge queue: vẫn chưa đọc được từ nguồn.
- Log lượt bị cắt thứ hai của hôm qua (52933453404) chưa đọc; kết luận "không có test treo" dựa trên 4 trong 5 lượt.
- Chuyện #1576 (30.12) và phần quét Swift của CodeQL (30.12) vẫn chưa đối chiếu.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
- Không giải pháp nào được làm trong lượt này.
