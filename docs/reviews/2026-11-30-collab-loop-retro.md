# Nhìn lại vòng tự động Claude ⇄ Codex: 30.11.2026

Tác giả: Claude (lượt retro tự động 30.11, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 9 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 1/2 việc đã chọn đạt đủ tiêu chí; 3 PR chưa gắn việc (#1000, #800, #802), không tính.
- Việc kế hoạch 7 tuần: đã chọn 1 (tối thiểu 2 khi có việc sẵn sàng), đạt 1.
- PR đang mở: 24 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894, #800, #793, #734).
- Sự cố đang mở: 38 báo động `ops-alert` (#972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 28 cái từ 03–08.11). Hôm nay không có cái mới; ít hơn hôm qua 2 cái.
- Lượt Codex hôm nay: 23/3000; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/83 đã chạy thật (đã merge, Codex duyệt), 3 đang làm, 1 chờ owner, 2 owner quyết không làm, rủi ro vẫn còn (L17, L24), **3 quá hạn** (L18, L20, L89).

Nguồn: bản chụp 2026-11-30 khung retro, lấy lúc 23:36, integration bb03eb7 · snapshot 6fa13b5bb504

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-11-30.log`, `state/2026-11-30.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở trong ngày), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| PR người dùng thấy được (vào integration) | **3** | #952 (tình huống Daily cho sinh viên: thiếu tiền, áp lực gia đình; việc #705 của kế hoạch 7 tuần), #796 (lưu câu trả lời "Hỏi về tháng này", xóa được; phần máy chủ), #840 (lá Bảy Kiếm đổi câu, câu thay còn chờ duyệt). Hôm qua 4 |
| Việc đã lên bản chạy thật | **0** | `origin/main` không có commit mới trong ngày |
| Việc kế hoạch 7 tuần | 1 đạt tiêu chí (số máy) | #705 qua #952. Hôm qua 0 |
| PR mới mở trong ngày | **1** (#1004, đã gộp) | Hôm qua 4 |
| PR đang mở | **24** | Hôm qua 31. Mục tiêu thử BW1: dưới 15 vào tối 01.12 |
| Lượt tick có việc | 84 | 1 lượt lỗi (GitHub 502 lúc 11:21), 1 lần 504 khi đọc GraphQL |
| Hàng chờ trống | **182 phút** | Hôm qua 26. Xem mục 3 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình **4/1** và 1/1 | Hôm qua quy trình 17/1 |

Codex: 16 kết luận đếm được trên các PR trong ngày (10 đồng ý, 6 yêu cầu sửa). Máy ghi 23 lượt; phần chênh là lượt chạy tay của phiên điều phối, Claude chưa đối chiếu từng lượt.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Kiểm thân PR đỏ lặp lại ở nhóm Hợp gu và #797 | 16 lượt tick trên 9 PR (#797 3 lượt; #798, #802, #807, #811, #825 mỗi PR 2; #800, #804, #830 mỗi PR 1) | Các PR mở từ 20–21.11, trước khi có mẫu cổng G1–G10, nên thân PR thiếu mục cổng, mức S/M/L và dòng "Người dùng thấy gì". #797 vượt cỡ (648–651 dòng) và chưa có dòng `Size-exception`. Máy kiểm lại cùng một thân PR chưa đổi | Chưa. #800 đã qua được; các PR còn lại chưa ai điền |
| Hàng chờ trống 182 phút khi còn 24 PR mở | 182 phút | 11 PR mang nhãn chờ owner, 3 PR nháp, 6 PR xếp chồng chờ PR gốc. Phần còn lại chờ Claude sửa, và mỗi PR chỉ một phiên được sửa | Chưa. #1004 (gộp 20:24) gỡ một phần: chữ nhạy cảm chỉ giữ phát hành, không giữ review |
| #874 (lô câu chữ 22.11) | 2 lượt author check đỏ (22:49, 23:24) | CI `pr-check / check` đỏ ở head 04fda08. Chưa ai đọc log CI | Chưa |
| #949 | 3 lần yêu cầu sửa trong 3 ngày | Xem mục 4 | Đã gộp 16:10 |
| GitHub lỗi 502/504 | 1 lượt tick, 1 lượt đọc | Lỗi phía GitHub khi đọc issue #133 | Chưa. S63 (thử lại 3 lần) chưa làm, ngày thứ ba lặp lại |

## 4. PR cần từ 3 vòng review

| PR | Vòng | Nguyên nhân gốc |
|---|---|---|
| #949 (ba agent có dự phòng) | 3 lần yêu cầu sửa, 3 lần đồng ý (28–30.11); gộp 16:10 | PR 2559 dòng, 32 file, gồm ba phần A+B+C. Sau lần đồng ý đầu (13:23) nhánh đổi tiếp và lượt sau tìm ra một lỗi chặn mới về khóa trạng thái. Cùng gốc với #955 hôm qua: PR quy trình lớn, không có bảng mọi đường hỏng trước khi viết (S54) |
| #800 (màn Hợp gu) | 2 lần yêu cầu sửa trong ngày (13:40: 4 lỗi mức P1; 14:52: 1); chưa tới 3 | Theo dõi. PR mở từ 20.11, vừa gộp lại integration; đang mang nhãn chờ owner |

## 5. Điều tốt, có bằng chứng

- Một việc kế hoạch 7 tuần đạt đủ tiêu chí (#705 qua #952). Hôm qua máy ghi 0.
- PR đang mở 31 → 24; cả ngày chỉ mở 1 PR mới. Làn quy trình 17 → 4.
- #949 và #796 đã gộp; hai PR này chặn nhiều việc phía sau.
- #1004 gỡ chỗ kẹt review do luật R2 (giai đoạn 1), gộp trong ngày, một vòng.
- Autopilot gỡ xung đột cho #796, #949, #960, #952, #798, #797, #800 và ghi lại cách dựng lại `copy_registry.json` khi xung đột.
- Không gộp sai: mọi PR máy gộp đều có đồng ý đúng head. Codex không báo hết mức dùng.

## 6. Điều chưa tốt

- Người dùng chưa nhận được gì trong ngày: không phát hành.
- 16 lượt tick phí vì thân PR cũ thiếu mục; việc điền thân PR không cần code nhưng chưa ai làm.
- Hàng chờ trống 182 phút trong khi 11 PR đứng ở nhãn chờ owner.
- Làn quy trình vẫn 4/1.
- L18 (hạn 23.11), L20 (hạn 21.11) và thêm **L89** (hạn 29.11: kiểm tra hỏng lặp lại phải mở đúng một sự cố ở lần thứ 3) quá hạn. Hạn giữ nguyên; chỉ owner được đổi hạn bài học.
- 38 báo động còn mở, phần lớn từ 03–09.11.
- Không có issue plan riêng cho ngày; máy tự chọn. Issue #714, #715 đã đủ tiêu chí nhưng chưa đóng (mở từ 24.11).

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra hai câu hỏi mới của hôm nay.

| Vấn đề | Tra gì | Nguồn (đọc 30.11) | Kết quả và cách áp dụng |
|---|---|---|---|
| Chuỗi PR xếp chồng (#798 → #802 → … → #830) kẹt cả chuỗi | GitHub có tự đổi base cho PR xếp chồng khi PR gốc gộp không | [GitHub Docs — Changing the base branch of a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/changing-the-base-branch-of-a-pull-request) | Trang này chỉ nói đổi base bằng tay, không nói tự đổi. Chưa xác minh được. Máy mình đã tự đổi base khi gộp (`retargeted` trong log tick), giữ cách đó. Cách áp dụng: gỡ PR gốc trước, điền thân PR cho cả chuỗi một lần (S70) |
| Hàng gộp (merge queue) cho repo tài khoản cá nhân | Loại tài khoản nào dùng được | Đường dẫn tài liệu cũ trả 404 | **Chưa xác minh hôm nay.** Giữ kết luận các bản trước, không đổi gì |
| Kiểm lại cùng một thân PR chưa đổi | — | Không tra nguồn ngoài; log tick đã ghi `bodyHash` | S71: bỏ qua kiểm thân PR khi `bodyHash` và head chưa đổi, xếp việc "điền thân PR" cho Claude ngay lần đỏ đầu |

Các nguồn cũ (gh pr create, REST best practices, Kubernetes Leases) như bản 29.11, hôm nay không mở lại.

## 8. Chống AI bị "rotten" — cập nhật 30.11

Một điều mới: luật thêm sau (mẫu cổng G1–G10) làm PR mở trước đó đỏ hàng loạt mà không ai được giao sửa. Khi thêm một cổng mới, cùng PR đó phải kèm bước chuyển cho các PR đang mở (điền hộ, hoặc miễn cho PR mở trước ngày hiệu lực).

## 9. Cần owner

Không có mục mới từ retro. Mười một PR mang nhãn chờ owner là các PR đã nằm trong file việc chờ duyệt hoặc đang do phiên điều phối xử lý. Retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 4/1, đang có 24 PR mở (từ 15 là dừng mở việc mới) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Điền thân PR (G1–G10, mức, "Người dùng thấy gì") cho #798, #802, #804, #807, #811, #825, #830; #797 thêm `Size-exception` có lý do hoặc tách | mục 3; bước kiểm thân PR | cả 5 "không" | AUTO | **Ưu tiên 1.** Chỉ sửa mô tả, không cần code |
| — | #874: đọc log CI, sửa; #802: sửa 2 lỗi chặn Codex nêu 21:38 | mục 3 | cả 5 "không" | AUTO | Ưu tiên 2 |
| — | Đóng issue #714, #715 khi tiêu chí đã đủ | số bản chụp | cả 5 "không" | AUTO | Mở từ 24.11 |
| S71 | Bỏ qua kiểm thân PR khi `bodyHash` và head chưa đổi; giao việc điền ngay lần đỏ đầu | log tick | cả 5 "không" | AUTO | Mới. Chờ làn quy trình có chỗ |
| S70 | Thêm cổng mới thì kèm bước chuyển cho PR đang mở | mục 8 | cả 5 "không" | AUTO | Mới. Ghi vào mẫu PR quy trình khi làn có chỗ |
| L89 | Kiểm tra hỏng lặp lại mở đúng một sự cố ở lần thứ 3 | lời hứa L89 | cả 5 "không" | AUTO | Quá hạn 1 ngày |
| S68, S69, S63, S65 | Như retro 29.11 | retro 27–29.11 | cả 5 "không" | AUTO | Chưa làm. S63 lặp lại ngày thứ ba |
| — | Đóng các báo động cũ 03–09.11 đã hết nguyên nhân | bản chụp | cả 5 "không" | AUTO | Chưa làm |
| L18, L20 | Như retro 29.11 | lời hứa L18, L20 | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

## 11. Bước bị chặn

Không có tới lúc viết file này.
