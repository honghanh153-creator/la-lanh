# Nhìn lại vòng tự động Claude ⇄ Codex: 03.12.2026

Tác giả: Claude (lượt retro tự động 03.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/1 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1029), không tính.
- Việc kế hoạch 7 tuần: đã chọn 0 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 15 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 37 báo động `ops-alert` (#972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 27 cái từ 03–08.11).
- Lượt Codex hôm nay: 21/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/88 đã chạy thật (đã merge, Codex duyệt), 8 đang làm, 1 chờ owner, 2 owner quyết không làm, rủi ro vẫn còn (L17, L24), **4 quá hạn** (L18, L20, L102, L89).

Nguồn: bản chụp 2026-12-03 khung retro, lấy lúc 23:36, integration 09ab4dd · snapshot 4f6dc12ab9e4

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 37 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-03.log`, `state/2026-12-03.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở trong ngày), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| PR tính năng và nội dung (vào integration) | **5** | Cả chuỗi Hợp gu: #802 (câu cho Đồng nghiệp và Gia đình, còn chờ duyệt), #804 ("Hỏi về hai bạn"), #807 (thẻ chia sẻ), #811 ("Hai bạn tuần này"), #825 (chỉ mời bằng link). Tất cả còn tắt sau công tắc hoặc chờ kiểm chữ trước khi phát hành. Hôm qua 2 |
| PR còn lại đã gộp | 3 | #1034 (ngưỡng dọn hàng chỉ đếm PR máy làm tiếp được, theo lệnh owner), #1029 (retro 02.12), #1030 (lô câu chữ 03.12, **gộp rỗng**: 0 dòng đổi, xem mục 3) |
| Việc đã lên bản chạy thật | **0** | `origin/main` không có commit mới trong ngày |
| Việc kế hoạch 7 tuần | 0 (số máy) | Máy dọn PR mở tới 20:17; sau đó làn Daily nhận #674, mới làm bước kế hoạch |
| PR mới mở trong ngày | 3 (#1030, #1034 đã gộp; #1036 còn mở) | Hôm qua 2 |
| PR đang mở | **15** | Hôm qua 19. Trong 15 có 11 nháp (8 cái chờ owner), 2 chờ #734, 1 đang review (#734), 1 cần sửa (#1036) |
| Lượt tick có việc | 84 | Không có lượt đứng chờ khóa. Không có lỗi GitHub 502/504 (ngày thứ hai) |
| Hàng chờ trống | **209 phút** | Hôm qua 535 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 1/1; quy trình **5/1** và 0/1 | Số của `collab-turn --report`; làn quy trình đếm cả các PR nháp |

Codex: 15 kết luận đếm được trên các PR trong ngày (8 đồng ý, 7 yêu cầu sửa). Máy ghi 21 lượt; phần chênh gồm lượt duyệt lô câu chữ, lượt soát ngày và các lượt khác Claude chưa đối chiếu từng lượt.

Lỗi chặn Codex nêu trong ngày (không có P0):

| PR | Lỗi chặn chính | Loại |
|---|---|---|
| #802 | Một câu chờ duyệt nói thay ý cả hai người | câu chữ |
| #804 | Hai test đọc bảng câu chữ thật nên sẽ đỏ khi lô câu được duyệt | test (P1) |
| #807 | Thu hồi thẻ không ghi vào sổ xoá, nên khôi phục bản sao lưu làm link cũ sống lại | privacy (P1) |
| #811 vòng 1 | Xoá cặp "tuần này" không ghi vào sổ xoá; chưa dọn dữ liệu hết hạn | privacy (P1) |
| #811 vòng 2 | Phần rà luật trong bản đồ dữ liệu ghi rõ là chưa mở điều luật | privacy (P1) |
| #825 | Bật mặc định "Hai bạn tuần này" khi phần rà privacy còn dở | privacy (P1) |
| #830 | Câu giải thích nhắc tới ô tích đang bị ẩn ở cấu hình mặc định | câu chữ (P2), còn mở |

Cả 5 lượt yêu cầu sửa của chuỗi Hợp gu đều nêu thêm: thiếu link kế hoạch và thiếu ảnh chụp trình duyệt.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ 03.12 (#1030) đỏ rồi gộp rỗng | Đỏ 09:34, sửa 18:53, gộp 20:17: gần 11 giờ, kết quả 0 câu | Không câu nào trong 180 câu qua cổng kiểm. Mục `daily.action.defend-old-choice.09` đỏ **đúng như hôm 02.12**; 115 câu cảnh đỏ ở kiểm "cảnh". Cuối cùng trả cả lô về chờ duyệt, nên PR không đổi dòng nào nhưng vẫn tốn 1 lượt Codex và 1 lượt gộp | Chưa. S76 (đề ra 02.12) chưa làm, lỗi lặp lại ngày thứ hai. Nâng ưu tiên, xem mục 10 |
| Chuỗi Hợp gu gộp lần lượt | Từ 08:39 (#802) tới 21:29 (#825): gần 13 giờ cho 5 PR | Mỗi PR sau phải gỡ xung đột lại ở `copy_registry.json` khi PR trước gộp (#811: 2 chỗ, #825: 5 chỗ), rồi nhận một lượt yêu cầu sửa | Chuỗi đã gần xong; còn #830 |
| #811 ba vòng review | 127 phút (15:28 → 17:35) | Xem mục 4 | Đã gộp 17:46 |
| Máy không có PR nào để làm | 209 phút | Giữa các PR của chuỗi, máy chờ Claude sửa; các PR còn lại bị giữ | Giảm nhiều so với hôm qua (535). #1034 gộp 20:42 nên từ mai ngưỡng dọn hàng không còn đếm PR bị giữ |
| #804 kiểm tra đỏ lần đầu | 87 phút (09:12 → 10:39) | Test của #800 dựng màn thiếu phần bọc mà #804 cần | Đã sửa trong ngày |

## 4. PR cần từ 3 vòng review

| PR | Vòng | Nguyên nhân gốc |
|---|---|---|
| #811 ("Hai bạn tuần này") | 2 lần yêu cầu sửa, 1 lần đồng ý | PR thêm một loại dữ liệu lưu mới (1.629 dòng, mở từ 20.11). Vòng 1: đường xoá không ghi sổ xoá và không dọn hết hạn, cùng loại lỗi Codex vừa nêu ở #807 ba giờ trước. Vòng 2: bản sửa thêm bản đồ dữ liệu nhưng tự ghi là chưa đọc điều luật, nên phần rà privacy vẫn bị coi là dở |

Các PR còn lại gộp sau tối đa một lượt yêu cầu sửa.

## 5. Điều tốt, có bằng chứng

- Ưu tiên 1 của ba bản retro liền (chuỗi Hợp gu) gần xong trong một ngày: 5/6 PR đã gộp, sau 12–13 ngày nằm chờ.
- Mục đổi luật retro 02.12 gửi đi (ngưỡng dọn hàng) đã có lệnh owner và đã gộp trong ngày (#1034).
- PR đang mở 19 → 15; hàng chờ trống 535 → 209 phút.
- Codex bắt đúng hai lỗi privacy thật trước khi gộp (#807, #811: dữ liệu đã xoá có thể sống lại sau khi khôi phục sao lưu) và chặn một công tắc bật sớm (#825). Cả ba đều có test đỏ trước, xanh sau.
- Không gộp sai: mọi PR máy gộp có đồng ý đúng head. Không lỗi GitHub, không chờ khóa, Codex không báo hết mức.
- Chạy thử người giả ban đêm và lượt soát ngày đều đã ghi trong trạng thái.

## 6. Điều chưa tốt

- Người dùng chưa nhận được gì trong ngày: không phát hành; cả 5 PR Hợp gu còn tắt.
- Lô câu chữ hai ngày liền đỏ ở cùng một mục; hôm nay 0/180 câu được duyệt.
- Cùng một loại lỗi privacy (xoá mà không ghi sổ xoá) lọt tới Codex ở hai PR liền nhau; chưa có kiểm tra bằng máy.
- Thiếu link kế hoạch và ảnh trình duyệt lặp lại ở cả 5 PR; lẽ ra bước kiểm trước review phải bắt.
- Việc kế hoạch 7 tuần: 0, ngày thứ ba.
- #1036 (đóng L05, L18, L20 theo lệnh owner) đang "cần sửa" vì phần trả lời G7 trong mô tả PR chưa đủ. Bản chụp vì thế còn ghi L18, L20 quá hạn; **L102 mới quá hạn hôm nay**, L89 vẫn quá hạn.
- #714, #715 vẫn chưa đóng (ngày thứ tư trong hàng đợi). 37 báo động cũ còn mở.
- Không có issue plan riêng cho ngày; máy chọn theo danh sách chuẩn bị buổi sáng.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra một câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 03.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Merge queue có dùng được cho repo tài khoản cá nhân không (mục treo từ 29.11; liên quan chuỗi PR phải gộp lần lượt) | Trang quản lý merge queue | [GitHub Docs — Managing a merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) | Trang này **không nêu** loại repo nào được dùng; chỉ nói quản trị repo bật qua luật bảo vệ nhánh. Vẫn **chưa xác minh**. Không áp dụng gì: bật merge queue là đổi cài đặt repo, thuộc việc của owner |
| Xoá mà không ghi sổ xoá (#807, #811) | — | Không tra nguồn ngoài; hai kết luận Codex và test trong repo đã đủ | S78 |
| Lô câu chữ đỏ ngày thứ hai | — | Không tra nguồn ngoài; ghi chú trên #1030 đã đủ | S76 |

Các nguồn cũ (Node test runner, thử lại khi GitHub lỗi, đổi base PR) như bản 29.11–02.12, hôm nay không mở lại.

## 8. Chống AI bị "rotten" — cập nhật 03.12

Hai điều mới:

- Một lỗi Codex nêu ở PR này thường có sẵn ở PR kế trong cùng chuỗi. Trước khi xin review PR kế, đọc kết luận của PR vừa gộp và tự rà cùng loại lỗi (#807 → #811: cùng lỗi sổ xoá, tốn thêm một vòng).
- Giải pháp đã ghi mà chưa làm thì lỗi quay lại đúng chỗ cũ ngay hôm sau (S76: cùng một mục câu chữ đỏ 02.12 và 03.12). Việc ngăn lỗi lặp lại phải đi trước lần chạy kế tiếp của chính bước đó, không xếp sau việc khác.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: L102 mới quá hạn và L89 còn quá hạn (chỉ owner đổi được hạn bài học); #1036 thực hiện lệnh đóng L05, L18, L20 đang chờ sửa mô tả. Tám PR mang nhãn chờ owner đã nằm trong file việc chờ duyệt hoặc do phiên điều phối xử lý; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 5/1 và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S76 | Bước tạo lô câu chữ tự chạy kiểm nội dung trước khi mở PR; mục đỏ để chờ ngay trong lô; lô không còn câu nào thì **không mở PR** | mục 3 và 8; #1023, #1030 | cả 5 "không" | AUTO | **Ưu tiên 1**, phải xong trước lô 04.12 nếu kịp. Đề ra 02.12, chưa làm |
| — | #830: sửa câu giải thích cho khớp ô tích đang ẩn; rồi #793 khi #734 gộp | kết luận Codex 22:39 | cả 5 "không" | AUTO | Ưu tiên 2. Khép chuỗi Hợp gu |
| — | #1036: điền đủ phần G7 trong mô tả PR | `collab-turn --report` | cả 5 "không" | AUTO | Ưu tiên 3. Lệnh owner đã có |
| S78 | Test bảo vệ dữ liệu: mỗi đường xoá hoặc thu hồi của Hợp gu phải có mục trong sổ xoá và phần phát lại khi khôi phục; đỏ khi thêm loại dữ liệu mới mà thiếu | #807, #811 | cả 5 "không" | AUTO | Mới. Bảo vệ dữ liệu người dùng |
| S79 | Kiểm trước review báo đỏ khi PR mức M/L thiếu link kế hoạch hoặc ảnh trình duyệt, để không tốn lượt Codex | 5 kết luận Hợp gu hôm nay | cả 5 "không" | AUTO | Mới. Chờ làn quy trình có chỗ |
| S75, S77 | Như retro 02.12 (S77: xem lại còn cần không sau #1034) | retro 02.12 | cả 5 "không" | AUTO | Chưa làm |
| S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–01.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #714, #715; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |
| L89, L102 | Làm phần còn thiếu của lời hứa | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

## 11. Bước bị chặn

Không có tới lúc viết file này.
