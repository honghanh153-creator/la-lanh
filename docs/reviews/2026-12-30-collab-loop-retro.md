# Nhìn lại vòng tự động Claude ⇄ Codex: 30.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 12 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/9 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1589), không tính.
- Việc kế hoạch 7 tuần: đã chọn 8 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 31 (chờ owner: #1378).
- Sự cố đang mở: #1597 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-30 (từ 30/12 12:29); #1583 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-29 (từ 29/12 14:28); #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 19/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **13 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L136, L89).
- Việc xong hôm nay: 3/10 (còn 7); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1276, #1275, #689. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 0. PR quy trình gộp hôm nay: 2 (#1593, #1409), không tính vào số việc xong. Không tính: 6 PR chưa ghi tiêu chí (#1588, #1574, #1599, #1576, #1600, #1579).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 2/8, tuần 4 1/5, tuần 5 6/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: im từ 21:12, hơn 2 giờ không file nào đổi.

Nguồn: bản chụp 2026-12-30 khung retro, lấy lúc 23:36, integration d60576d · snapshot 19687c84bb4d

Số ở các mục dưới lấy từ `logs/tick-2026-12-30.log`, `state/2026-12-30.json`, `gh`, kết luận Codex trên PR, lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 3/10**. Hôm qua 4/10.
- Gộp 12 PR, nhiều hơn hôm qua (9). Hàng gộp chạy đều cả ngày: cứ khoảng 1 giờ một PR, không còn quãng 3 giờ đứng im như hôm qua.
- Phần vào integration hôm nay: ba lô có câu đáp riêng cho từng món và chạy được ở màn nhỏ, chữ to (#1588, #1550); lá chọn góc đọc nói rõ khi lời không đổi (#1574); link chia sẻ không còn mang theo góc đọc (#1578); dòng thông báo cho chip nhớ trên máy (#1576); 8 câu Daily viết lại (#1599, #1600); hai phép đo người giả (#1579, #1582). Tính năng mới đều còn tắt.
- Số việc xong thấp một phần vì **6 PR đã gộp không ghi tiêu chí đạt**, nên máy không đếm. Đây là ngày thứ ba liên tiếp có chuyện này (2, 2, rồi 6 PR).
- Review hôm nay không có lỗi nặng nào (P0: 0, P1: 0). Một lô duyệt câu chữ (#1409) định duyệt 19 câu giọng Cà khịa đã bỏ; Codex chặn lại trước khi gộp.
- Bộ kiểm màn hình bị đỏ khoảng 3 giờ buổi sáng vì dữ liệu thử có ngày hết hạn đúng 30.12; đã sửa lúc 10:00 (#1593).

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 12 | Hôm qua 9 |
| PR mở mới trong ngày | 8 | #1593, #1596, #1598, #1599, #1600, #1601, #1602, #1603; 3 trong số đó đã gộp cùng ngày |
| PR đang mở | 31 | Hôm qua 34 |
| Lượt Codex | 19/80 | 15 kết luận review đọc được trên PR; còn lại là duyệt lô câu chữ, soát đêm, người giả |
| Kết luận của 15 lượt review | 13 đồng ý, 2 yêu cầu sửa | Hôm qua 9 đồng ý, 7 yêu cầu sửa |
| Thời gian từ mở tới gộp (trung vị, 12 PR) | khoảng 30 giờ | Tự tính từ `gh`. Hôm qua khoảng 64 giờ. Soát đêm tạm tính 29,3 giờ trên 11 PR |

Lỗi theo mức, đếm từ bảng lỗi trong 15 kết luận: **P0: 0. P1: 0. P2: 9 dòng (8 lỗi khác nhau; 1 lỗi của #1588 được nêu lại ở vòng sau).**

- 2 lỗi P2 chặn gộp:
  - #1574 (lá chọn góc đọc): máy báo "lời không đổi" trong khi một câu trên màn có đổi, vì phép so bỏ sót một câu chung và phần lời theo hoàn cảnh. Đã sửa, gộp 12:18.
  - #1409 (lô duyệt câu chữ 26.12): duyệt 19 câu giọng Cà khịa, trong khi bộ chuẩn nội dung từ 26.12 cấm duyệt câu Cà khịa. Đã trả 19 câu về "chờ duyệt", gộp 22:01. Lô hôm nay (#1603) không có câu Cà khịa nào được duyệt (đã kiểm phần thay đổi của PR).
- 6 lỗi P2 không chặn gộp:
  - #1588: thiếu link Plan trước khi làm của mức M (loại S106, ngày thứ tư liên tiếp). Phiếu sửa sau #1590, #1595 (hai phiếu cho cùng một lỗi).
  - #1574: thiếu test trên trình duyệt và ảnh màn 390 cho dòng thông báo mới.
  - #1589 (bản nhìn lại 29.12), 2 lỗi: nêu sai nguyên nhân CI bị huỷ; nói nguồn GitHub không ghi ai dùng được merge queue trong khi trang có ghi. Sửa ở mục 8 bản này. Phiếu #1591.
  - #1593: sửa sự cố CI nhưng chưa ghi bài học có kiểm tra bằng máy (R17). Phiếu #1594.
  - #1582 (hai giám khảo chấm người giả): công cụ vẫn báo "đạt" khi giám khảo bắt sót ca cài sẵn. Kết quả 10/10 đã ghi vẫn đúng. Phiếu #1604.

Bản soát đêm (tạm tính, đăng 23:09 trên #133): 4 phiếu sửa sau mới (#1590, #1591, #1594, #1595; #1604 mở sau đó); 0/11 PR gộp thiếu biên nhận review; **1 câu sai trong 15 báo cáo**, ở báo cáo 22:00 (nói #1576 chưa ghi tiêu chí, trong khi PR có ghi "Tiêu chí đạt: AC2"). Hôm qua chốt 3 câu sai.

Điểm cần lưu ý: bản chụp ở mục 1 cũng xếp #1576 vào "6 PR chưa ghi tiêu chí". Soát đêm nói PR có ghi. Hai nguồn lệch nhau; chưa xác định bên nào đọc sai (mục 12).

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 23 cao, 8 vừa), bằng hôm qua. Chưa ai làm.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Mỗi PR 60–75 phút từ lúc tới lượt tới lúc gộp | cả ngày | 11 lần giữ lượt kết thúc bằng gộp, lần nào cũng 60–75 phút. Lượt `pr-check` xanh mất trung vị 45 phút; cộng đồng bộ nền và chờ Codex. Với nhịp này một ngày gộp được nhiều nhất khoảng 15 PR |
| 4 lần giữ lượt không gộp được | 210 phút | #1574 07:10–08:19 (Codex yêu cầu sửa); #1576 08:20–08:57 (bị giữ); #1409 13:29–14:11 (bị giữ); #1409 18:30–19:32 (Codex yêu cầu sửa). Hôm qua hai quãng 139 và 209 phút |
| Bộ kiểm màn hình đỏ | khoảng 3 giờ (07:00–10:00) | Dữ liệu thử ghi sẵn ngày hết hạn 30.12.2026 ở 25 chỗ. Tới ngày thì mọi PR web đỏ ở `ui-screens`. Phát hiện 08:20, PR sửa mở 08:56, gộp 10:00 (#1592, #1593) |
| CI bị huỷ giữa chừng | 66 trong 135 lượt `pr-check` | Hôm qua 102 trong 191. Ba nhánh chiếm 38 lượt huỷ: nhánh Che nhanh (14), lô câu chữ #1409 (13), nhánh lá chọn góc đọc (11). Mỗi PR có nhóm CI riêng, nên lượt bị huỷ là do **chính PR đó** nhận commit mới (sửa theo review, hoặc máy đồng bộ nền) khi lượt cũ chưa xong |
| Lượt tự chạy mỗi giờ lỡ hai lần | lượt 11:37 và 17:37 | #1597. Log nhịp máy không có khoảng trống nào quá 20 phút, nên vòng gộp vẫn chạy; chỉ lượt làm việc của Claude bị lỡ. Ngày thứ tư có cảnh báo loại này trong 5 ngày |
| #1409 mở 4,5 ngày mới gộp | 110 giờ | Lô câu chữ 26.12 bị giữ hai lần rồi bị yêu cầu sửa vì 19 câu Cà khịa |

CI hôm nay: 156 lượt (`pr-check` 135: 66 xanh, 66 huỷ, 3 đang chạy lúc đếm; `ui-screens` 19: 16 xanh, 2 đỏ, 1 huỷ; CodeQL 1 đỏ; 1 lượt khác xanh).

- 2 lượt `ui-screens` đỏ lúc 08:20 và 08:22 là sự cố dữ liệu thử hết hạn ở trên, đã sửa.
- 1 lượt CodeQL trên `main` lúc 04:21 báo đỏ vì phần quét Swift bị huỷ; 4 phần quét còn lại xanh. Chưa đọc ra lý do phần Swift bị huỷ (mục 12).

## 5. PR cần từ 3 vòng review

Không có. #1588 có nhãn vòng "auto-3" nhưng hai lượt hôm nay đều là đồng ý (vòng sau chỉ vì nền đổi); #1574 và #1409 mỗi PR 2 vòng.

## 6. Điều tốt, có bằng chứng

- Hàng gộp đều tay: 12 PR từ 08:19 đến 23:10, quãng lâu nhất không gộp là 137 phút (18:30–20:47). Hôm qua 209 phút.
- Sự cố CI buổi sáng được tìm đúng nguyên nhân và sửa trong 100 phút kể từ lúc phát hiện.
- 13/15 kết luận là đồng ý ngay; 0 lỗi P0, P1. PR nhỏ đi nhanh: #1593, #1599, #1600 mở và gộp trong khoảng 75 phút.
- Codex chặn được 19 câu Cà khịa trước khi tới người dùng.
- 0/11 PR gộp thiếu biên nhận review. Máy không ngủ.
- Số PR mở giảm từ 34 xuống 31. Trung vị mở → gộp giảm từ 64 xuống khoảng 30 giờ.
- Codex soát lại bản nhìn lại hôm qua và bắt 2 chỗ sai về nguồn; đã sửa ở mục 8.

## 7. Điều chưa tốt

- Xong 3/10 việc. Kế hoạch 7 tuần đóng 0 việc; tổng vẫn 35/117 trong khi lịch đã ở cuối tuần 7.
- 6 PR code gộp mà không được đếm vì thiếu dòng tiêu chí đạt (S129, lặp ngày thứ ba và nặng hơn).
- Log máy ghi 31 lần "chưa đủ bằng chứng có biên nhận" khi thử đóng việc: việc đã có PR gộp nhưng chưa đóng được.
- Lô duyệt câu chữ tự động đưa câu của giọng đã bỏ vào danh sách duyệt (#1409).
- Dữ liệu thử có ngày hết hạn cố định làm đỏ CI đúng ngày đó; chưa có kiểm tra bằng máy để chuyện này không lặp (#1594).
- Lượt tự chạy mỗi giờ lỡ 2 lần.
- 13 lời hứa quá hạn, không đổi so với hôm qua. Lệnh tạm dừng việc quy trình đã hết hạn từ 00:00 hôm nay nhưng chưa lời hứa nào được đóng; 10 bản nháp đã gác vẫn là nháp.
- 1 câu sai trong báo cáo 22:00.

## 8. Học từ GitHub và nguồn gốc (đọc 30.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| 66 lượt CI bị huỷ giữa chừng | `cancel-in-progress: true` chỉ huỷ lượt **cùng nhóm** `concurrency`. Giá trị này có thể là biểu thức, ví dụ không huỷ trên một số nhánh | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | **Sửa lại bản 29.12.** `pr-check.yml` đặt nhóm theo số PR, nên PR khác không huỷ được CI của PR này. Lượt bị huỷ là do chính PR nhận commit mới. Hướng đúng: gom các commit sửa và lần đồng bộ nền thành ít lần push hơn, và không đồng bộ nền cho PR chưa tới lượt (S130 viết lại) |
| Hàng gộp nối đuôi, mỗi PR khoảng 1 giờ | Merge queue gom nhiều PR vào một lượt kiểm | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | **Sửa lại bản 29.12.** Codex đọc trang này và trích mục "Who can use this feature?": chỉ repo thuộc tổ chức (công khai, hoặc riêng tư trên Enterprise Cloud). Repo này thuộc tài khoản cá nhân nên không dùng được. Lượt này tải trang ở dạng văn bản thì không thấy ô đó, nên dựa vào phần Codex trích. Kết luận không đổi; hướng thay thế vẫn là tàu gộp #1295 (S119) |
| Dữ liệu thử có ngày cố định làm đỏ CI | Không tìm nguồn GitHub riêng cho việc này. Bài học lấy từ #1592: ngày trong dữ liệu thử phải tính từ "bây giờ" hoặc đặt rất xa | #1592, #1593 | Áp dụng: bài học có kiểm tra bằng máy theo R17 (S134) |

## 9. Chống AI bị "rotten"

Điều mới: **bản nhìn lại cũng phải kiểm nguyên nhân với cấu hình thật trước khi đề xuất sửa.** Bản 29.12 kết luận "PR khác đẩy commit làm huỷ CI" mà không mở file cấu hình CI; cấu hình cho thấy điều đó không thể xảy ra. Nếu làm theo thì đã sửa nhầm chỗ. Từ nay mỗi giải pháp trong bản nhìn lại ghi kèm dòng bằng chứng của nguyên nhân (file và dòng, hoặc dòng log).

## 10. Giải pháp, xếp theo tác động

Lệnh tạm dừng `area:ops` hết hạn 29.12 23:59. Lượt này vẫn **không làm** giải pháp nào, vì luật giữ một PR quy trình mỗi lúc: đang có #1417, #1419, #1421 còn mở và 10 bản nháp đã gác chưa đi tiếp; không giải pháp nào dưới đây cùng phạm vi với các PR đó. Tất cả đã ghi vào hàng việc của lượt tự chạy.

| # | Giải pháp | Bằng chứng nguyên nhân | Q1–Q5 | Loại |
|---|---|---|---|---|
| S129 (lặp, nặng hơn) | PR code có "Việc: #N" mà thiếu dòng tiêu chí đạt: báo ngay khi mở PR, không đợi tới lúc đếm. Kèm việc đối chiếu vì sao bản chụp và soát đêm đọc #1576 khác nhau | bản chụp: 6 PR không tính; soát đêm r15 | cả 5 "không" | AUTO |
| S133 (mới) | Lô duyệt câu chữ tự động bỏ qua câu của giọng đã bỏ (đuôi `.roast`), và thêm test: duyệt một câu Cà khịa thì đỏ | kết luận Codex trên #1409; bộ chuẩn nội dung dòng 25 | cả 5 "không" | AUTO, qua review |
| S134 (mới) | Bài học R17 cho #1592: test đỏ khi dữ liệu thử dưới `apps/web/tests` có ngày hết hạn cố định trong vòng 1 năm tới | #1592; phiếu #1594 | cả 5 "không" | AUTO |
| S130 (viết lại) | Giảm số lần push lên cùng một PR khi CI đang chạy: gom commit sửa, chỉ đồng bộ nền khi PR tới đầu hàng | `pr-check.yml` dòng 28–30; 38/66 lượt huỷ ở 3 nhánh | cả 5 "không" | AUTO, qua review |
| S128 (lặp) | PR giữ lượt mà bị giữ hoặc bị yêu cầu sửa: nhường ngay cho PR đã xanh. Hôm nay mất 210 phút | log nhịp máy, 4 dòng "rời hàng" | cả 5 "không" | AUTO, qua review |
| S135 (mới) | Một lỗi không chặn nêu lại ở vòng sau thì dùng lại phiếu sửa sau cũ, không mở phiếu mới (#1590 và #1595 trùng nhau) | kết luận Codex trên #1588 | cả 5 "không" | AUTO |
| S125 (lặp) | Lượt tự chạy mỗi giờ lỡ: chạy bù khi máy thức (#1597, 2 lượt) | #1597 | cả 5 "không" | AUTO |
| S106, S126, S131, S132 | Như bản 29.12 | retro 29.12 | cả 5 "không" | AUTO |
| S117–S124, S127 | Như các bản 26–28.12 | retro 26–28.12 | cả 5 "không" | AUTO |

Việc đi trước mọi giải pháp mới: đưa 10 bản nháp đã gác (#1423, #1499, #1500, #1502, #1504, #1509, #1511, #1513, #1515, #1517) đi tiếp, vì chúng đóng 8 trong 13 lời hứa quá hạn.

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- Ghi dòng tiêu chí đạt cho các việc của 6 PR không được đếm, để việc đã làm được tính.
- Phiếu sửa sau #1590, #1594, #1604 và 5 phiếu của ngày 29.12 (#1577, #1580, #1584, #1585, #1587).
- Test trình duyệt và ảnh màn 390 cho dòng thông báo của #1574.
- 35 cảnh báo Dependabot còn nguyên từ nhiều ngày.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 19/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) hết hạn cuối ngày **31.12**; hết hạn thì ghi một mục chờ duyệt, không tự gia hạn.
- #1597 (lỡ lượt tự chạy 11:37 và 17:37) cần chạy bù bằng tay trong app Claude nếu chưa chạy.
- #1353 (đối soát của Codex không chạy, 26 đêm liền) là việc của Codex.

## 12. Còn thiếu

- #1576 có ghi tiêu chí đạt hay không: bản chụp nói không, soát đêm nói có. Chưa đối chiếu.
- Chưa đọc ra lý do phần quét Swift của CodeQL trên `main` bị huỷ lúc 04:21.
- Hai lượt CI đỏ của ngày 29.12 (#1579, #1574) vẫn chưa xác định được test nào đỏ; cả hai PR đã gộp hôm nay với CI xanh.
- Mục "Who can use this feature?" của trang merge queue: lượt này không tự đọc được, dựa vào phần Codex trích trên #1589.
- 19 lượt Codex theo bản chụp, đọc ra 15 kết luận review; 4 lượt còn lại chưa phân loại từng lượt.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
- Không giải pháp nào được làm trong lượt này.
