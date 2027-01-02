# Nhìn lại vòng tự động Claude ⇄ Codex: 02.01.2027

Tác giả: Claude (lượt retro tự động 23:35). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật. Không ngày nào trước đó thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 12 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/10 việc đã chọn đạt đủ tiêu chí.
- Việc kế hoạch 7 tuần: đã chọn 10 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 31 (chờ owner: #1378).
- Sự cố đang mở: #1665 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2027-01-02 (từ 02/01 18:22); #1661 [ops-alert] PR chưa có nhãn area (từ 02/01 15:22); #1637 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2027-01-01 (từ 01/01 16:44); #1636 [ops-alert] tick ngừng không rõ lý do (từ 01/01 16:44); #1614 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-31 (từ 31/12 13:26); #1597 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-30 (từ 30/12 12:29); #1583 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-29 (từ 29/12 14:28); #1558 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-27 (từ 27/12 21:36); #1413 [ops-alert] lỡ lượt chạy la-lanh-autopilot 2026-12-26 (từ 26/12 11:19); #1403 [ops-alert] collab loop (từ 25/12 20:51); #1350 [ops-alert] tác vụ hẹn giờ bị treo (từ 21/12 16:21); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 16/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 98/117 đã chạy thật (đã merge, Codex duyệt), 14 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **13 quá hạn** (L105, L114, L115, L119, L122, L126, L128, L129, L130, L131, L135, L136, L89).
- Việc xong hôm nay: 3/10 (còn 7); xong là PR có "Việc: #N" và ít nhất một tiêu chí đã gộp vào integration, có Codex APPROVE ở đúng head, không tính báo cáo, retro hay PR chỉ sửa quy trình. Đã xong: #689, #1123, #1278. Việc kế hoạch 7 tuần đóng đủ tiêu chí hôm nay: 0. PR quy trình gộp hôm nay: 5 (#1642, #1649, #1656, #1657, #1662), không tính vào số việc xong. Không tính: 3 PR chưa ghi tiêu chí (#1648, #1638, #1663).
- Kế hoạch 7 tuần (máy đếm theo nhãn): hôm nay đóng 0 việc; đã đóng/tổng: tuần 1 12/15, tuần 2 7/16, tuần 3 4/8, tuần 4 1/5, tuần 5 6/28, tuần 6 6/21, tuần 7 1/24; 10 việc chưa gắn tuần (#1343, #1123, #1122, #1121, #951, #950, #686, #512, #504, #502).
- LMS: im từ 20:48, hơn 2 giờ không file nào đổi.

Nguồn: bản chụp 2027-01-02 khung retro, lấy lúc 23:36, integration 5a22852 · snapshot 118a286c1816

Số ở các mục dưới lấy từ `logs/tick-2027-01-02.log`, `state/2027-01-02.json`, `gh`, kết luận Codex trên PR, log các lượt CI, bản soát đêm trên #133 và `queue.md`. Đây là số phụ, không thay bản chụp.

## 2. Nói ngắn cho owner

- App người dùng đang dùng **chưa đổi**. Không có phát hành nào hôm nay.
- Mục tiêu 10 việc mỗi ngày: **xong 3/10**, ngày thứ tư liên tiếp ở mức 3/10. Không việc nào của kế hoạch 7 tuần đóng đủ tiêu chí. Hôm nay là ngày 49/49 của kế hoạch; đã đóng 37/117 việc.
- Gộp 12 PR (hôm qua 11). Phần có ích cho người dùng, mọi tính năng mới vẫn tắt:
  - Thẻ chia sẻ không còn giao ảnh đang dựng dở sau khi người dùng xoá dữ liệu hoặc bấm Che nhanh (#1642).
  - Che nhanh có trên ba lô "Gánh hôm nay" (#1640).
  - Test riêng tư của trang Nghỉ được sửa cho đúng (#1663). Nghi ngờ hôm qua đã làm rõ: test đếm nhầm lời gọi của Trang chủ, trang Nghỉ không gửi gì đi.
- Hai phép đo vẫn **không đạt** và được ghi đúng như vậy: Che nhanh (#1638), hai nhóm sinh viên (#1666, còn mở). Ba lô đo lại được 3,05, mốc 3,7 (#1644, còn mở).
- Review hôm nay không có lỗi nặng: 13 lượt đều đồng ý, 9 lỗi nhẹ.
- Chỗ mất thời gian lớn nhất: bộ kiểm trên GitHub bị cắt ở phút 60 **9 lần** (hôm qua 3). Mỗi lần mất trọn một giờ rồi phải chạy lại. Bản sửa (#1668, nâng trần lên 90 phút) đã mở từ 19:58 nhưng chưa gộp.
- Vòng tự động chạy đều cả ngày, không ngừng quãng nào (hôm qua ngừng 89 phút).

## 3. Kết quả và lỗi

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | |
| PR đã gộp | 12 | Hôm qua 11 |
| PR mở mới trong ngày | 16 | 8 đã gộp trong ngày; 8 còn mở (#1643, #1644, #1645, #1650, #1659, #1664, #1666, #1668) |
| PR đang mở | 31 | Hôm qua 26 |
| Lượt Codex | 16/80 | 13 kết luận review, 1 lượt soát đêm, 1 lượt người giả; 1 lượt chưa đối chiếu được là gì |
| Kết luận của 13 lượt review | 13 đồng ý, 0 yêu cầu sửa | Hôm qua 13 đồng ý, 1 yêu cầu sửa |
| Thời gian từ mở tới gộp (trung vị, 12 PR) | khoảng 6 giờ | Tự tính từ `gh`. Hôm qua khoảng 28 giờ. Soát đêm tính 5,4 giờ trên 11 PR |

Lỗi theo mức, đếm từ bảng lỗi trong 13 kết luận: **P0: 0. P1: 0. P2: 9.**

- Sửa sự cố mà không ghi bài học (R17): 3 PR (#1648, #1657, #1663). **Loại mới, ba lần trong một ngày.**
- PR mức M thiếu link Plan: 3 PR (#1625, #1640, #1642). Loại S106, **ngày thứ bảy liên tiếp**.
- Khai mức S trong khi phải là M: 2 PR (#1635 đổi giao diện; #1642 đụng xoá và xuất dữ liệu cá nhân).
- Thiếu bằng chứng trên trình duyệt thật: #1642.
- 1 lỗi về code: #1657 (canary rò rỉ) vẫn báo đỏ giả khi mốc giờ trong đường dẫn có khoảng trắng mã hoá. Ghi ở phiếu #1669.

Phiếu sửa sau mở hôm nay: 7 (#1646, #1651, #1654, #1658, #1669, #1670, #1671). Không phiếu nào trùng (hôm qua trùng 1).

Bản soát đêm (tạm tính, đăng 23:11 trên #133): 0/11 PR gộp thiếu biên nhận review; 5 lỗi lọt sau khi Codex duyệt (là các phiếu sửa sau ở trên); **1 câu sai trong 16 báo cáo**: báo cáo 21:00 viết canary "không đỏ giả" trong khi review lúc 20:48 đã chỉ ra một trường hợp vẫn đỏ giả. Hôm qua 2 câu sai.

Cảnh báo Dependabot đang mở: **36** (4 nghiêm trọng, 23 cao, 9 vừa). Không đổi ngày thứ ba. Chưa ai làm.

## 4. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao |
|---|---|---|
| Bộ kiểm bị cắt ở phút 60 | 9 lượt, khoảng 550 phút máy | Nhánh #1625 (3 lượt), #1663 (2), #1657 (1, và chạy lại cũng bị cắt), #1649, một nhánh ba lô của #1276, một nhánh của Anti. Phiếu #1667 đọc log: không test nào lỗi hay treo; lượt bị cắt chậm hơn lượt xanh khoảng 1,35 lần ở mọi bước. Vì sao máy của GitHub lúc nhanh lúc chậm: chưa rõ |
| Vòng nhãn mở lại CI | khoảng 2 giờ trên #1625 (10:48–12:46) | Máy đổi nhãn trạng thái → nhãn mở lượt CI mới → máy thấy CI chưa xong → đổi nhãn lại. Mỗi vòng phí một lượt CI 45 phút. Phát hiện, sửa và gộp trong ngày (#1655 → #1656, gộp 16:16) |
| CI đỏ giả do canary rò rỉ | 1 lượt, kéo theo vòng nhãn ở trên | Phút chạy trùng với giờ sinh của dữ liệu mẫu (#1653 → #1657, gộp 21:00). Còn sót một trường hợp (#1669) |
| Quãng dài nhất không gộp được gì | 158 phút (17:20–19:58) | Các lượt CI của #1663 và #1657 bị cắt ở phút 60 đúng quãng này |
| Lượt CI bị huỷ | 73 trong 150 lượt `pr-check` | Hôm qua 37/81. 36 lượt huỷ trong vài giây đầu, không tốn máy. 37 lượt huỷ khi đang chạy dở |
| Lượt CI đỏ | 6 | Hôm qua 6. Xem dưới bảng |
| Lượt tự chạy mỗi giờ lỡ | lượt 17:37 | #1665. Ngày thứ bảy có cảnh báo loại này trong 8 ngày |

Máy gộp lần lượt từng PR, mỗi PR cần một lượt kiểm 45–50 phút ở đúng head. Vì vậy cả ngày chỉ gộp được khoảng một PR mỗi giờ, và mỗi lượt bị cắt ở phút 60 đẩy cả hàng lùi một giờ.

**6 lượt CI đỏ:**

- Nhánh của Anti (2 lượt): một lượt đỏ vì màn Học có ô nhập chữ chưa nằm trong danh sách Che nhanh (AC-CN02), tức bộ kiểm riêng tư làm đúng việc; một lượt đỏ ở test phục vụ bộ Daily cho người làm ca.
- Nhánh #1644 (2 lượt): đỏ sau 2–3 phút. Chưa đọc được dòng lỗi.
- Nhánh #1642 và #1660 (mỗi nhánh 1 lượt): đỏ ở bước test trình duyệt. Chưa xác định được test nào; cả hai PR sau đó xanh và đã gộp.

CI hôm nay: 168 lượt (`pr-check` 150: 68 xanh, 73 huỷ, 6 đỏ, 3 đang chạy lúc đếm; `ui-screens` 14 xanh; `postgres-concurrency` 3 xanh, 1 huỷ). Lượt `pr-check` xanh mất trung vị 45,8 phút (hôm qua 46).

## 5. PR cần từ 3 vòng review

Không có. Cả 12 PR gộp hôm nay đều qua sau đúng 1 lượt review.

## 6. Điều tốt, có bằng chứng

- Ba giải pháp của bản nhìn lại hôm qua đã thành code trong một ngày: test riêng tư trang Nghỉ (S140 → #1663, đã gộp); bộ kiểm dài sát trần (S139 → #1667, #1668 đang chờ); test ba lô chập chờn (#1650 đang chờ).
- Hai sự cố của vòng tự động được tìm ra bằng cách đọc log và code, rồi sửa và gộp trong ngày (#1656, #1657).
- 13/13 lượt review đồng ý ngay vòng đầu; không có P0, P1.
- Thời gian từ mở tới gộp giảm từ khoảng 28 giờ xuống khoảng 6 giờ.
- 0/11 PR gộp thiếu biên nhận review. Phiếu sửa sau trùng: 0.
- Ba phép đo không đạt đều được báo là không đạt, không hạ ngưỡng.
- Vòng tự động không ngừng quãng nào quá 25 phút.

## 7. Điều chưa tốt

- Xong 3/10 việc, ngày thứ tư liên tiếp. Kế hoạch 7 tuần hết lịch hôm nay ở mức 37/117.
- 5 trong 12 PR gộp là sửa quy trình, cộng 1 bản nhìn lại và 1 PR bằng chứng. Gần một nửa sức trong ngày đi vào chính cái máy.
- Bộ kiểm bị cắt ở phút 60 tăng từ 3 lên 9 lượt. Bản sửa nằm trong chính hàng chờ mà nó cần gỡ.
- PR đang mở tăng từ 26 lên 31.
- Log máy ghi 75 lần "còn PR mở nêu việc này" và 69 lần "chưa đủ bằng chứng có biên nhận" khi thử đóng việc (hôm qua 64 và 62).
- Ba PR sửa sự cố gộp mà không ghi bài học, trái R17.
- Thiếu link Plan mức M ngày thứ bảy (S106); khai mức thấp hơn thật 2 PR.
- 13 lời hứa quá hạn, không đổi ngày thứ năm. 9 bản nháp quy trình gác từ 26.12 vẫn chưa đi tiếp.
- Dependabot 36, chưa ai làm.
- Lượt tự chạy mỗi giờ lại lỡ một lượt.

## 8. Học từ GitHub và nguồn gốc (đọc 02.01.2027)

| Vấn đề | Thực hành | Nguồn | Áp dụng hay không, vì sao |
|---|---|---|---|
| Bộ kiểm bị cắt ở phút 60 | Mỗi job trên máy của GitHub được chạy tối đa 6 giờ, nên trần 60 phút là số repo tự đặt, nâng lên 90 không chạm giới hạn nào của GitHub | https://docs.github.com/en/actions/reference/limits | Áp dụng: #1668 đang làm đúng việc này. Đây là thuốc giảm đau, bộ kiểm vẫn dài 45–50 phút |
| Máy chạy lúc nhanh lúc chậm | Repo công khai dùng máy chuẩn 4 CPU, 16 GB RAM (repo riêng tư: 2 CPU, 8 GB) | https://docs.github.com/en/actions/reference/runners/github-hosted-runners | Chỉ để biết: máy đã là loại lớn nhất miễn phí. Không có nguồn nào giải thích độ lệch 1,35 lần; cần đo thêm trước khi kết luận |
| Bộ kiểm dài | `--shard=x/y` chia test trình duyệt ra nhiều job; với `fullyParallel: true` test được chia theo từng test nên các phần đều nhau, không thì chia theo file | https://playwright.dev/docs/test-sharding | Áp dụng được sau #1668. Vẫn cần Codex phản biện vì lệnh CI đang phải giống lệnh ở máy tác giả (S139) |
| Trần thời gian mặc định của job và trần từng bước | `timeout-minutes` | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax | **Vẫn chưa đọc được từ nguồn**, ngày thứ ba: trang quá dài, công cụ đọc không tới mục này. Không dùng để quyết việc gì |
| Hàng gộp nối đuôi | Merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Không đổi. Trang đọc lại hôm nay vẫn không ghi loại tài khoản nào dùng được. Kết luận "repo tài khoản cá nhân không dùng được" vẫn chỉ dựa vào phần Codex trích trên #1589 |

## 9. Chống AI bị "rotten"

Điều mới: **sửa xong sự cố chưa phải là xong, phải để lại cái bẫy.** Hôm nay ba sự cố được sửa nhanh và đúng (#1648, #1657, #1663), cả ba đều có test cho đúng lỗi đó, nhưng không cái nào được ghi vào sổ bài học. Sổ bài học là thứ máy dùng để theo dõi lời hứa và hạn; thiếu nó thì lần sau lỗi quay lại ở dạng khác sẽ không ai biết đã từng gặp. Việc này hiện chỉ do Codex nhắc ở mức lỗi nhẹ sau khi PR đã xong; nên kiểm ngay khi mở PR (S143).

## 10. Giải pháp, xếp theo tác động

Lượt này **không làm** giải pháp nào. Lý do: lượt bắt đầu sau 23:35 (R9); đang có PR quy trình còn mở (#1668, #1378) và 9 bản nháp đã gác; không giải pháp nào dưới đây cùng phạm vi với các PR đó. Tất cả đã ghi vào hàng việc của lượt tự chạy.

| # | Giải pháp | Bằng chứng nguyên nhân | Q1–Q5 | Loại |
|---|---|---|---|---|
| S139 (đang làm) | Gộp #1668 (trần 90 phút) trước mọi việc quy trình khác; sau đó tách hoặc chia test trình duyệt để lượt kiểm ngắn lại | 9 lượt bị cắt; #1667 đọc log thấy không test nào lỗi | cả 5 "không" | AUTO, cần Codex phản biện phần chia test |
| S143 (mới) | PR sửa sự cố của vòng tự động phải kèm một mục trong sổ bài học; kiểm ngay lúc mở PR | #1654, #1669, #1671 | cả 5 "không" | AUTO |
| S144 (mới) | Khi mở PR, máy so mức khai (S/M/L) với file đổi: đụng giao diện hoặc dữ liệu cá nhân mà khai S thì báo ngay | #1646, #1651 | cả 5 "không" | AUTO, gộp chung với S106 |
| S106 (lặp, ngày 7) | PR mức M thiếu link Plan: báo khi mở PR | #1658, #1670, #1651 | cả 5 "không" | AUTO |
| S145 (mới) | Đo vì sao máy GitHub lệch 1,35 lần: ghi thời gian từng bước của mỗi lượt vào một bảng, xem lệch theo giờ hay theo bước | #1667 ghi "chưa xác định" | cả 5 "không" | AUTO, chỉ đo |
| S136 (lặp) | Lượt CI đang chạy trên đúng commit không bị lượt cùng commit huỷ | 37 lượt huỷ giữa chừng hôm nay; chưa đối chiếu lại từng cặp như hai ngày trước | cả 5 "không" | AUTO, cần Codex phản biện |
| S126 (lặp) | Báo cáo đọc lại nguồn ngay trước khi đăng | 1 câu sai ở báo cáo 21:00 | cả 5 "không" | AUTO |
| S141, S142, S138, S135, S129, S128, S125 | Như bản 01.01 | retro 01.01 | cả 5 "không" | AUTO |
| S131–S134, S117–S124, S127 | Như các bản 26–30.12 | retro 26–30.12 | cả 5 "không" | AUTO |

S140 của bản 01.01: **xong** phần trang Nghỉ (#1663); phần test ba lô đang ở #1650.

Việc đi trước mọi giải pháp mới: gộp #1668, rồi đưa 9 bản nháp đã gác (#1499, #1500, #1502, #1504, #1509, #1511, #1513, #1515, #1517) đi tiếp.

Không thuộc `area:ops`, làn việc đang chạy có thể làm ngay:

- Phiếu sửa sau có lỗi thật về code: #1669 (canary còn đỏ giả một trường hợp).
- Phiếu sửa sau còn lại: #1646, #1651, #1654, #1658, #1670, #1671 và các phiếu của ngày 01.01.
- Ba phép đo không đạt (ba lô #1276, Che nhanh #1278, hai nhóm sinh viên #1123): cần quyết sửa chữ, sửa màn hay đo lại.
- 36 cảnh báo Dependabot.

## 11. Cần owner

Không hỏi trong báo cáo này (R3). Không thêm mục mới.

- **#1378** (trần lượt Codex). Khuyến nghị: giữ trần 80; hôm nay dùng 16/80.

Gửi phiên điều phối để biết:

- Kế hoạch 7 tuần hết lịch hôm nay ở 37/117 việc. Cần một kế hoạch tiếp theo cho phần còn lại.
- #1665 (lỡ lượt tự chạy 17:37) cần chạy bù bằng tay nếu chưa chạy.
- #1640 mang nhãn chờ owner xem trước khi phát hành (chữ liên quan riêng tư của Che nhanh trên ba lô). Không chặn gộp.
- Quyền hotfix (R12) đã hết hạn từ 31.12; mọi bản sửa lên app thật chờ owner.

## 12. Còn thiếu

- Bốn trong sáu lượt CI đỏ chưa đọc được tới dòng lỗi (hai lượt của #1644, một của #1642, một của #1660).
- Vì sao máy GitHub lúc chậm hơn 1,35 lần: chưa rõ.
- Số phút máy của các lượt bị huỷ tính từ lúc tạo tới lúc kết thúc, gồm cả thời gian xếp hàng; là số ước lượng.
- Chưa đối chiếu từng lượt bị huỷ với lượt thay nó như hai ngày trước.
- Một lượt Codex trong 16 lượt chưa biết là lượt gì.
- Bản chụp ghi #1648, #1638, #1663 "chưa ghi tiêu chí": chưa mở thân PR để kiểm.
- Chưa kiểm mười việc của kế hoạch ngày có việc nào máy không sửa được như hôm qua không (S141).
- Mục `timeout-minutes` của tài liệu GitHub và mục "ai dùng được" của merge queue: vẫn chưa đọc được từ nguồn.
- Chuyện #1576 (30.12), phần quét Swift của CodeQL (30.12) và `launchd.err` quãng 15:15–16:44 ngày 01.01 vẫn chưa đối chiếu.
- Số soát đêm là tạm tính, chốt sau nửa đêm.
- Không giải pháp nào được làm trong lượt này.
