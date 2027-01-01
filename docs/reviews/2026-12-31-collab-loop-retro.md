# Nhìn lại vòng tự động Claude ⇄ Codex: 31.12.2026

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 12 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/11 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1411), không tính.
- Việc kế hoạch 7 tuần: đã chọn 10 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 32 (chờ owner: #1378).
- Sự cố đang mở: #1614 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-31 (từ 31/12 13:26); #1597 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-30 (từ 30/12 12:29); #1583 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-29 (từ 29/12 14:28); #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1412 [ops-alert] PR chưa có nhãn area (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1353 [ops-alert] tác vụ hẹn giờ không chạy (từ 21/12 18:22); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 22/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/116 đã chạy thật (đã merge, Codex duyệt), 13 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **13 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L136, L89).
- Việc xong hôm nay: 3/10 (còn 7); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #1276, #1118, #701. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 0. PR quy trình gộp hôm nay: 4 (#1603, #1423, #1581, #1619), không tính vào số việc xong. Không tính: 3 PR chưa ghi tiêu chí (#1596, #1613, #1601).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 1 việc (tuần 3: 1); đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 3/8, tuần 4 1/5, tuần 5 6/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: im từ 20:55, hơn 2 giờ không file nào đổi.

Nguồn: bản chụp 2026-12-31 khung retro, lấy lúc 23:36, integration e0828ad · snapshot 31b03603343a

Số ở các mục dưới lấy từ `logs/tick-2026-12-31.log`, `state/2026-12-31.json`, `gh`, kết luận Codex trên PR, lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 3/10**. Hôm qua cũng 3/10.
- Gộp 12 PR, bằng hôm qua.
- Phần vào integration hôm nay: thẻ ba lô gắn vào Trang chủ, còn tắt (#1598); câu "đổi việc" cuối cùng bị loại đã viết lại (#1613); chứng minh thẻ Daily cho người làm ca hiện trọn vẹn (#1615); bảng tâm trạng → việc nhỏ được khóa bằng test (#1626); hai lô duyệt câu chữ (#1603, #1619); ba phép đo người giả (#1586, #1596, #1601). Tính năng mới đều còn tắt.
- Hai phép đo người giả **không đạt ngưỡng** và được ghi đúng như vậy: ba lô (#1586) và Trang chủ gọn (#1596). Hai việc đó vẫn mở.
- Review bắt được **1 lỗi nặng (P1)** trước khi gộp: bật ba lô lên mà Note hôm nay tải lỗi thì lối vào ba lô biến mất (#1598). Sửa xong trong 87 phút.
- Có hai quãng gần 3 giờ không gộp được gì (09:23–12:13 và 15:18–18:16). Cả hai lần đều do bộ kiểm trên GitHub **bị treo đủ 60 phút rồi tự huỷ**, phải chạy lại.
- Quyền sửa gấp (hotfix) hết hạn đêm nay. Từ 01.01 mọi bản sửa lên app thật đều chờ chị.

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 12 | Hôm qua 12 |
| PR mở mới trong ngày | 12 | #1608, #1609, #1610, #1613, #1615, #1617, #1618, #1619, #1623, #1625, #1626, #1628; 4 trong số đó đã gộp cùng ngày |
| PR đang mở | 32 | Hôm qua 31 |
| Lượt Codex | 22/80 | 18 kết luận review đọc được trên PR; còn lại là duyệt lô câu chữ, soát đêm, người giả và 1 lượt chưa phân loại |
| Kết luận của 18 lượt review | 17 đồng ý, 1 yêu cầu sửa | Hôm qua 13 đồng ý, 2 yêu cầu sửa |
| Thời gian từ mở tới gộp (trung vị, 12 PR) | khoảng 19 giờ | Tự tính từ `gh`. Hôm qua khoảng 30 giờ |

Lỗi theo mức, đếm từ bảng lỗi trong 18 kết luận: **P0: 0. P1: 1. P2: 14 dòng (10 lỗi khác nhau; 4 dòng là lỗi cũ nêu lại ở vòng sau).**

- 1 lỗi P1, chặn gộp:
  - #1598 (thẻ ba lô ở Trang chủ): lối vào ba lô chỉ hiện sau khi Note hôm nay tải xong. Note tải lỗi thì người dùng không vào được ba lô, trái AC-B02. Đã sửa: lối vào hiện cả khi đang tải, rỗng và lỗi, có test. Gộp 13:41. Cờ vẫn tắt nên người dùng chưa từng gặp.
- 10 lỗi P2, không chặn gộp:
  - Thiếu link Plan trước khi làm của mức M: #1603, #1598 (đã bổ sung), #1619, #1615. Loại S106, **ngày thứ năm liên tiếp**.
  - #1603: lô duyệt câu chữ thiếu bằng chứng sản phẩm và trạng thái hiển thị.
  - #1423: sửa sự cố #1422 nhưng chưa ghi bài học có kiểm tra bằng máy (R17).
  - #1605 (bản nhìn lại 30.12): kết luận "CI bị huỷ vì PR nhận commit mới" chỉ suy từ cấu hình, chưa đối chiếu với từng lượt. Đã đối chiếu ở mục 4 bản này: Codex đúng.
  - #1411 (Che nhanh), 3 lỗi: thiếu test trên trình duyệt và ảnh màn 390, cùng hai thiếu sót tài liệu. PR này chưa gộp.
- Phiếu sửa sau mở hôm nay: 10 (#1606, #1607, #1611, #1612, #1616, #1620, #1621, #1622, #1624, #1627). **4 phiếu trùng** với phiếu đã có của cùng lỗi (#1612, #1616, #1624, #1627). Hôm qua trùng 1.

Bản soát đêm (tạm tính, đăng 23:09 trên #133): 0/12 PR gộp thiếu biên nhận review; 9 lỗi lọt sau khi Codex duyệt (đều là các phiếu sửa sau ở trên); **3 câu sai trong 17 báo cáo** (1 ở báo cáo 14:00, 2 ở báo cáo 22:00: nói #1411 chưa tới lượt trong khi Codex đã duyệt lúc 17:37; nói câu của #1615 còn chờ duyệt trong khi đã duyệt ở #1603). Hôm qua 1 câu sai.

Cảnh báo Dependabot đang mở: **36** (4 nghiêm trọng, 23 cao, 9 vừa). Hôm qua 35. Chưa ai làm.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Bộ kiểm trên GitHub treo, lần 1 | 170 phút không gộp (09:23–12:13) | #1596 giữ lượt lúc 09:24. Bước "Full author check" chạy đủ 60 phút rồi bị huỷ vì chạm trần `timeout-minutes: 60` (lượt 52885963666, lần 1). Chạy lại lúc 10:49 thì xanh sau 47 phút. Trong lúc đó #1596 hết 90 phút giữ lượt, hàng chuyển sang #1598 |
| Bộ kiểm trên GitHub treo, lần 2 | 178 phút không gộp (15:18–18:16) | #1615 giữ lượt lúc 15:42. Cùng bước đó treo đủ 60 phút (lượt 52933453404, lần 1). Chạy lại 16:49, xanh sau 46 phút. Trước đó #1411 giữ lượt 23 phút rồi rời hàng vì đang bị giữ |
| Lượt CI bị huỷ | 58 trong 130 lượt `pr-check` | Hôm qua 66/135. Xem phần dưới bảng |
| Lượt tự chạy mỗi giờ lỡ | lượt 12:37 | #1614. Ngày thứ năm có cảnh báo loại này trong 6 ngày |
| #1423 mở 5 ngày mới gộp | 119 giờ | Bản nháp bị gác theo lệnh 26.12; hôm nay đi tiếp và gộp |

Hai lần treo: lượt này **chưa đọc ra test nào treo**. Log của lần chạy bị huỷ chưa được mở (mục 12). Một lượt xanh mất trung vị 44 phút, nên trần 60 phút chỉ phát hiện treo sau khi đã mất cả giờ.

Lượt CI bị huỷ, đối chiếu từng lượt với lượt thay nó (sửa lại bản 30.12 theo Codex, #1607):

- 57/58 lượt bị huỷ được thay bằng một lượt **cùng commit**, không phải commit mới. Chỉ 1 lượt bị huỷ vì commit mới.
- 37 lượt bị huỷ trong vòng 10 giây: hai sự kiện của cùng một PR tới gần như cùng lúc, lượt sau thay lượt trước. Loại này không tốn thời gian máy.
- 21 lượt bị huỷ khi đang chạy dở, tổng 347 phút máy. Nhánh Che nhanh (#1411) chiếm 20 lượt huỷ của cả ngày.
- Vậy gom commit sửa (S130 bản 30.12) không giải quyết được phần lớn. Nguyên nhân nằm ở việc đổi nhãn, sửa mô tả PR hoặc chạy lại trên cùng commit.

CI hôm nay: 143 lượt (`pr-check` 130: 70 xanh, 58 huỷ, 2 đang chạy lúc đếm; `ui-screens` 11 xanh; `postgres-concurrency` 2 xanh). **Không có lượt đỏ nào.**

## 5. PR cần từ 3 vòng review

Không có. Năm PR có 2 lượt review (#1423, #1605, #1598, #1619, #1615); chỉ #1598 có lượt yêu cầu sửa, bốn PR còn lại review lại vì nền đổi.

## 6. Điều tốt, có bằng chứng

- Codex bắt được lỗi P1 của #1598 trước khi gộp; sửa và duyệt lại trong 87 phút.
- 0 lượt CI đỏ. Sự cố dữ liệu thử hết hạn hôm qua không lặp lại.
- Hai phép đo không đạt được báo đúng là không đạt (#1586, #1596); #1601 ghi rõ phần chưa đo được. Không hạ ngưỡng để qua.
- 0/12 PR gộp thiếu biên nhận review. Máy không ngủ: log nhịp máy không có khoảng trống quá 20 phút.
- Trung vị mở → gộp giảm từ khoảng 30 xuống 19 giờ. Bốn PR mở và gộp trong ngày.
- Kế hoạch 7 tuần đóng 1 việc (tuần 3), sau hai ngày đóng 0.
- Bản nháp đã gác đầu tiên (#1423) đã gộp; còn 9.

## 7. Điều chưa tốt

- Xong 3/10 việc, ngày thứ hai liên tiếp. Kế hoạch 7 tuần 36/117 trong khi lịch đã ở ngày 47 trên 49.
- Hai lần CI treo làm mất gần 6 giờ hàng gộp. Chưa biết test nào treo.
- 3 câu sai trong báo cáo, tăng từ 1.
- 4 phiếu sửa sau trùng nhau (S135 lặp, nặng hơn).
- Thiếu link Plan mức M ngày thứ năm (S106).
- Log máy ghi 68 lần "chưa đủ bằng chứng có biên nhận" khi thử đóng việc (#1343, #708, #707, #689 lặp lại mỗi giờ). Hôm qua 31.
- 13 lời hứa quá hạn, không đổi ngày thứ ba.
- Lượt tự chạy mỗi giờ lỡ 1 lần.
- Dependabot tăng lên 36, chưa ai làm.

Về "3 PR chưa ghi tiêu chí" trong bản chụp: #1596 và #1601 để trống dòng tiêu chí **có chủ ý**, vì phép đo không đạt hoặc mới đạt một phần, và thân PR ghi rõ như vậy. Đây là báo đúng, không phải quên. #1613 để trống dù tiêu đề ghi "#701 AC4"; chưa xác định là quên hay AC4 chưa đủ (mục 12).

## 8. Học từ GitHub và nguồn gốc (đọc 31.12.2026)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| 57/58 lượt CI bị huỷ bởi lượt cùng commit | `cancel-in-progress: true` huỷ mọi lượt đang chạy cùng nhóm. Giá trị này và tên nhóm đều có thể là biểu thức | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Áp dụng được. `pr-check.yml` dòng 12 nhận 7 loại sự kiện, dòng 28–30 chia hai nhóm. Hướng sửa: lượt đang chạy trên đúng commit đó thì không huỷ, hoặc máy gom đổi nhãn và sửa mô tả vào một lần gọi. Cần Codex phản biện vì chạm quy tắc "lượt bị bỏ qua không được thay lượt đỏ" (S136) |
| CI treo 60 phút mới bị huỷ | Đặt trần thời gian cho từng bước, thấp hơn trần của cả job | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax | **Chưa xác nhận được từ nguồn.** Trang quá dài, lượt này không đọc tới mục `timeout-minutes`. Căn cứ hiện có là file của repo: `pr-check.yml` dòng 90 đặt 60 phút cho cả job. Trước khi sửa phải đọc lại mục đó và đọc log lần treo (S137) |
| Hàng gộp nối đuôi | Merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Không đổi so với 30.12. Lượt này tải lại trang, vẫn không thấy ô "Who can use this feature?". Kết luận "repo tài khoản cá nhân không dùng được" vẫn dựa vào phần Codex trích trên #1589 |

## 9. Chống AI bị "rotten"

Điều mới: **đếm rồi mới kết luận nguyên nhân.** Bản 30.12 sửa bản 29.12 bằng cách đọc cấu hình, rồi lại suy ra một nguyên nhân khác mà không đếm. Hôm nay đối chiếu 58 lượt bị huỷ với lượt thay nó thì cả hai bản đều sai: 57 lượt bị thay bởi lượt cùng commit. Từ nay một nguyên nhân chỉ được ghi là "đã rõ" khi có phép đếm trên dữ liệu của chính ngày đó; còn lại ghi "giả thuyết".

## 10. Giải pháp, xếp theo tác động

Lượt này **không làm** giải pháp nào. Lý do: lượt bắt đầu sau 23:35 (R9); đang có PR quy trình còn mở (#1378) và 9 bản nháp đã gác chưa đi tiếp; không giải pháp nào dưới đây cùng phạm vi với các PR đó. Tất cả đã ghi vào hàng việc của lượt tự chạy.

| # | Giải pháp | Bằng chứng nguyên nhân | Q1–Q5 | Loại |
|---|---|---|---|---|
| S137 (mới) | CI treo: đọc log hai lần treo để tìm test; đặt trần thời gian cho bước kiểm thấp hơn 60 phút; máy tự chạy lại ngay khi lượt của PR đang giữ lượt bị huỷ vì hết giờ | lượt 52885963666 và 52933453404 lần 1: bước kiểm bị huỷ ở đúng phút 60; hai quãng 170 và 178 phút | cả 5 "không" | AUTO, qua review |
| S136 (mới, thay S130) | Lượt CI đang chạy trên đúng commit không bị lượt cùng commit huỷ | 57/58 lượt huỷ có lượt thay cùng commit; 347 phút máy | cả 5 "không" | AUTO, cần Codex phản biện |
| S128 (lặp) | PR giữ lượt mà CI chưa xanh sau một lượt chạy thường (khoảng 50 phút) thì nhường cho PR đã xanh và đã duyệt | log nhịp máy: #1596 giữ lượt 09:24–10:58, #1615 15:42–17:18 | cả 5 "không" | AUTO, qua review |
| S135 (lặp, nặng hơn) | Lỗi không chặn nêu lại ở vòng sau thì dùng lại phiếu cũ | 4 phiếu trùng: #1612, #1616, #1624, #1627 | cả 5 "không" | AUTO |
| S126 (lặp) | Báo cáo 14:00 và 22:00 đọc lại trạng thái PR ngay trước khi đăng | soát đêm: 3 câu sai, đều là trạng thái đã đổi trước giờ đăng | cả 5 "không" | AUTO |
| S106 (lặp, ngày 5) | PR mức M thiếu link Plan: báo khi mở PR. Lô duyệt câu chữ tự động điền sẵn link | 4 PR hôm nay | cả 5 "không" | AUTO |
| S138 (mới) | Việc thử đóng mỗi giờ mà thiếu bằng chứng: ghi một lần mỗi ngày kèm thiếu gì, không lặp 17 lần | 68 dòng log cho 4 việc | cả 5 "không" | AUTO |
| S125 (lặp) | Lượt tự chạy mỗi giờ lỡ: chạy bù khi máy thức | #1614 | cả 5 "không" | AUTO |
| S129 (đổi nội dung) | Bản chụp tách "để trống vì chưa đạt, có ghi lý do" khỏi "quên ghi tiêu chí" | #1596, #1601 | cả 5 "không" | AUTO |
| S133, S134, S131, S132 | Như bản 29–30.12 | retro 29–30.12 | cả 5 "không" | AUTO |
| S117–S124, S127 | Như các bản 26–28.12 | retro 26–28.12 | cả 5 "không" | AUTO |

Việc đi trước mọi giải pháp mới: đưa 9 bản nháp đã gác (#1499, #1500, #1502, #1504, #1509, #1511, #1513, #1515, #1517) đi tiếp.

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- Sửa 3 lỗi P2 của #1411 (test trình duyệt, ảnh 390) trước khi PR tới lượt gộp.
- Phiếu sửa sau #1606, #1611, #1620, #1621, #1622 và các phiếu còn mở của 29–30.12; đóng 4 phiếu trùng.
- Hai phép đo không đạt (ba lô #1276, Trang chủ gọn #1277): cần quyết sửa chữ, sửa màn hay đo lại.
- 36 cảnh báo Dependabot.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 22/80.

Gửi phiên điều phối để biết:

- Quyền hotfix (R12) **hết hạn 23:59 hôm nay**. Theo R12 cần một mục trong file việc chờ duyệt để owner quyết gia hạn hay không; không tự gia hạn. Báo cáo 22:00 đã nêu.
- #1614 (lỡ lượt tự chạy 12:37) cần chạy bù bằng tay nếu chưa chạy.
- #1353 (đối soát của Codex không chạy) là việc của Codex.

## 12. Còn thiếu

- Chưa đọc log của hai lần CI treo, nên chưa biết test nào treo và có cùng một test không.
- Mục `timeout-minutes` của tài liệu GitHub chưa đọc được; S137 chưa có nguồn chính thức.
- Mục "Who can use this feature?" của trang merge queue: vẫn không tự đọc được.
- #1613 để trống tiêu chí: chưa xác định là quên hay chưa đủ.
- Chuyện bản chụp và soát đêm đọc #1576 khác nhau (30.12) vẫn chưa đối chiếu.
- Lý do phần quét Swift của CodeQL trên `main` bị huỷ ngày 30.12 vẫn chưa đọc.
- 22 lượt Codex theo bản chụp, đọc ra 18 kết luận review, 1 lô câu chữ, 1 soát đêm, 1 người giả; 1 lượt chưa phân loại.
- Trong 21 lượt CI bị huỷ khi đang chạy dở, chưa tách được bao nhiêu do đổi nhãn, bao nhiêu do sửa mô tả, bao nhiêu do chạy lại.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
- Không giải pháp nào được làm trong lượt này.
