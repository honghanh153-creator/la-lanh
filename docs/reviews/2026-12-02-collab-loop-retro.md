# Nhìn lại vòng tự động Claude ⇄ Codex: 02.12.2026

Tác giả: Claude (lượt retro tự động 02.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/1 việc đã chọn đạt đủ tiêu chí; 4 PR chưa gắn việc (#1014, #1015, #1016, #1017), không tính.
- Việc kế hoạch 7 tuần: đã chọn 0 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 19 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894, #793, #734).
- Sự cố đang mở: 37 báo động `ops-alert` (#972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 27 cái từ 03–08.11).
- Lượt Codex hôm nay: 30/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/88 đã chạy thật (đã merge, Codex duyệt), 8 đang làm, 1 chờ owner, 2 owner quyết không làm, rủi ro vẫn còn (L17, L24), **3 quá hạn** (L18, L20, L89).

Nguồn: bản chụp 2026-12-02 khung retro, lấy lúc 23:36, integration e366328 · snapshot 04c62479910a

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 37 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-02.log`, `state/2026-12-02.json`, `collab-turn --report` (23:37), `gh pr list` (PR gộp và PR mở trong ngày), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| PR người dùng thấy được (vào integration) | **2** | #800 (màn Hợp gu chỉ cần ngày sinh, năm bối cảnh, mời trước; đang tắt sau công tắc, còn chờ kiểm chữ trước khi phát hành) và #1023 (lô câu chữ 02.12). Hôm qua 4 |
| PR còn lại đã gộp | 6 | #799 (test 1000 người giả cho "Hỏi về tháng này"), #1015, #1016, #1017, #1026 (quy trình thử "shadow"), #1014 (retro 01.12) |
| Việc đã lên bản chạy thật | **0** | `origin/main` không có commit mới trong ngày |
| Việc kế hoạch 7 tuần | 0 (số máy) | Máy không chọn việc mới vì đang dọn PR mở (từ 15 PR là dừng mở việc mới) |
| PR mới mở trong ngày | **2** (#1023, #1026; cả hai đã gộp) | Hôm qua 2 |
| PR đang mở | **19** | Hôm qua 21. Đợt thử BW1 hết hạn hôm nay; mục tiêu dưới 15 **chưa đạt** |
| Lượt tick có việc | 89 | Không có lượt nào đứng chờ khóa (hôm qua 51). Không có lỗi GitHub 502/504 trong log |
| Hàng chờ trống | **535 phút** | Hôm qua 69. Xem mục 3 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình **2/1** và 1/1 | Như hôm qua |

Codex: 14 kết luận đếm được trên các PR trong ngày (11 đồng ý, 3 yêu cầu sửa). Máy ghi 30 lượt; phần chênh gồm 10 dòng chạy tay trong `ownerExtraCodex.log` (phần lớn là các lượt tối 21:31–23:37 về cách làm việc với Antigravity), Claude chưa đối chiếu từng lượt.

Lỗi chặn Codex nêu trong ngày: #1015 hai lần yêu cầu sửa (00:38, 01:13) rồi đồng ý (01:33); #802 một lần yêu cầu sửa (22:51, sau khi gỡ xung đột). Không có P0.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Máy không có PR nào để làm | **535 phút** (gần 9 giờ, số của `collab-turn --report`) | 19 PR mở nhưng 10 cái chờ owner, 3 cái nháp, 5 cái xếp chồng chờ PR gốc. Luật dọn hàng (từ 15 PR mở) chặn mở việc mới, nên không có gì chảy vào hàng | Chưa. Xem S77 và mục 9 |
| #1016 và #1017 xung đột cùng một dòng | 2 lượt autopilot (07:48, 09:48), thêm 2 lượt Codex duyệt lại | Lệnh `collab:test` trong `package.json` là một dòng liệt kê 56 file test. PR nào thêm file test cũng sửa đúng dòng đó, nên PR gộp sau luôn xung đột | Chưa. Xem S75 |
| #1023 (lô câu chữ 02.12) CI đỏ | 3 lượt kiểm tra đỏ (trước 08:52, 09:48, 11:37), gộp lúc 12:55 | Lô duyệt một câu có cụm chữ bị cổng kiểm nội dung cấm, và duyệt 10 ô "nhẹ hơn" của nhóm sinh viên khi nhóm câu gốc còn chờ. Cả hai đều là kiểm tra có sẵn, chạy được trước khi mở PR | Bản sửa đã gộp. Cách ngăn lặp lại: S76 |
| #1015 ba vòng review | 55 phút (00:38 → 01:33) | Xem mục 4 | Đã gộp 07:04 |
| Chuỗi Hợp gu sau #800 | #800 gộp 22:00; #802 gỡ xung đột 22:48 rồi nhận yêu cầu sửa 22:51 | #800 nằm chờ từ 20.11; 5 PR phía sau phải gộp lại từng cái | Đang đi tiếp, xem mục 10 |

Dòng "error connecting to api.github.com" trong log là của một lượt Codex chạy không có mạng (đúng thiết kế, chỉ đọc), không phải lỗi GitHub.

## 4. PR cần từ 3 vòng review

| PR | Vòng | Nguyên nhân gốc |
|---|---|---|
| #1015 (bốn lỗi P1 Codex nêu ở quy trình thử) | 2 lần yêu cầu sửa, 1 lần đồng ý | PR sửa bốn hợp đồng khác nhau trong một lần (trần Codex theo ngày, trạng thái, khóa, giờ đêm). Mỗi vòng Codex tìm thêm chỗ chưa khớp ở một hợp đồng khác. 480 dòng |

Các PR còn lại gộp sau một kết luận đồng ý trên head cuối. #800, #1016, #1017 có hai lần đồng ý vì head đổi sau khi gộp integration.

## 5. Điều tốt, có bằng chứng

- #800 đã gộp (22:00) sau 12 ngày nằm chờ; đây là PR gốc của 5 PR Hợp gu còn lại.
- Không còn lượt nào đứng chờ khóa điều phối (hôm qua hơn 8 giờ). Bản sửa #1007 giữ được qua một đêm.
- Không có lỗi GitHub 502/504 sau bốn ngày liên tiếp có.
- File trạng thái ngày sạch: không còn dòng "#7" dữ liệu mẫu như hôm qua. (S72 vẫn mở: chưa có kiểm tra bằng máy, chỉ là hôm nay không lặp lại.)
- PR đang mở 21 → 19. Chạy thử 200 người giả ban đêm và lượt soát ngày đều đã ghi trong trạng thái.
- Không gộp sai: mọi PR máy gộp đều có đồng ý đúng head. Codex không báo hết mức dùng.

## 6. Điều chưa tốt

- Người dùng chưa nhận được gì trong ngày: không phát hành.
- Máy rảnh gần 9 giờ trong khi còn 19 PR mở và 0 việc kế hoạch 7 tuần được chọn. Luật dọn hàng đang chặn việc mới nhưng hàng không tự dọn được vì phần lớn PR chờ owner hoặc chờ PR gốc.
- Đợt thử BW1 hết hạn hôm nay, mục tiêu dưới 15 PR mở chưa đạt (19).
- Làn quy trình vẫn 2/1. Sáu trong tám PR gộp hôm nay là quy trình hoặc test.
- Ưu tiên 1 của retro 30.11 và 01.12 (điền mô tả cho #802, #804, #807, #811, #825, #830) vẫn chưa xong: mới gỡ xung đột #802. #714, #715 chưa đóng.
- Bản chụp ghi trần Codex 30/80, hôm qua ghi 26/3000: trạng thái hôm nay chưa có dòng ghi phần owner cho thêm (`ownerExtraCodex.granted`). Chưa vượt 80 nên không ảnh hưởng, nhưng số trần hiển thị không ổn định giữa các ngày.
- L18, L20, L89 vẫn quá hạn. Hạn giữ nguyên; chỉ owner được đổi hạn bài học.
- 37 báo động còn mở, phần lớn từ 03–09.11.
- Không có issue plan riêng cho ngày; máy tự chọn.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra một câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 02.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Nhiều PR cùng sửa một dòng liệt kê file test | Trình chạy test của Node có nhận mẫu tên file không | [Node.js Docs — Test runner](https://nodejs.org/api/test.html) | Có: `node --test` nhận một hay nhiều mẫu glob, mẫu phải đặt trong dấu nháy kép. Máy đang dùng Node v24. Áp dụng cho S75: đổi `collab:test` sang mẫu `"scripts/collab-*.test.mjs"` (cộng các file ngoài mẫu nếu có), kèm một test so danh sách trước và sau để không rơi file nào |
| Máy rảnh vì hàng toàn PR bị giữ | — | Không tra nguồn ngoài; `collab-turn --report` và số "hàng chờ trống" đã đủ | S77 |
| Lô câu chữ đỏ ở kiểm tra có sẵn | — | Không tra nguồn ngoài; ghi chú autopilot 08:52 và log tick đã đủ | S76 |

Các nguồn cũ (thử lại khi GitHub lỗi, merge queue, đổi base PR, Kubernetes Leases) như bản 29.11–01.12, hôm nay không mở lại. Merge queue cho repo tài khoản cá nhân vẫn chưa xác minh.

## 8. Chống AI bị "rotten" — cập nhật 02.12

Hai điều mới:

- Danh sách dùng chung viết trên một dòng (như lệnh liệt kê file test) là điểm xung đột chắc chắn khi nhiều phiên làm song song. Dùng mẫu tên file, hoặc mỗi mục một dòng, để hai PR thêm mục không đụng nhau (#1016, #1017).
- Giới hạn số việc đang mở chỉ có tác dụng khi việc trong hàng tự chảy được. Khi phần lớn hàng bị giữ bởi lý do bên ngoài (chờ owner, chờ PR gốc), giới hạn biến thành đứng yên. Nên đếm riêng PR "máy làm tiếp được" và PR "bị giữ" (hôm nay 535 phút rảnh).

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục gửi phiên điều phối để cân nhắc đưa vào file việc chờ duyệt, vì là đổi luật:

- **Ngưỡng dọn hàng (từ 15 PR mở là dừng việc mới) có nên chỉ đếm PR máy làm tiếp được không.** Hôm nay 10/19 PR mở chờ owner, máy rảnh 535 phút, việc kế hoạch 7 tuần 0. Khuyên: có, chỉ đếm PR không mang nhãn chờ owner và không phải nháp; mặc định an toàn khi chưa trả lời là giữ luật hiện tại. Đợt thử BW1 hết hạn hôm nay nên đây là lúc quyết giữ hay đổi.

Mười PR mang nhãn chờ owner đã nằm trong file việc chờ duyệt hoặc đang do phiên điều phối xử lý; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 2/1, đang có 19 PR mở (từ 15 là dừng mở việc mới) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Chuỗi Hợp gu: #802 điền mô tả theo phạm vi mới (2 file), xử lý yêu cầu sửa 22:51; rồi #804, #807, #811, #825, #830 | retro 30.11, 01.12 | cả 5 "không" | AUTO | **Ưu tiên 1**, ngày thứ ba. #800 đã gộp nên cả chuỗi đi được |
| S75 | `collab:test` dùng mẫu tên file thay cho dòng liệt kê 56 file; test so danh sách trước/sau | Node.js Docs (mục 7) | cả 5 "không" | AUTO | Mới. Chờ làn quy trình có chỗ |
| S76 | Lô câu chữ: trước khi mở PR, bước tạo lô tự chạy kiểm nội dung và kiểm "ô nhẹ chỉ duyệt khi nhóm gốc đã duyệt"; mục nào đỏ thì để chờ ngay trong lô | mục 3; #1023 (và CI đỏ lần đầu của #1010 hôm qua) | cả 5 "không" | AUTO | Mới. Đi cùng lô câu chữ kế tiếp |
| S77 | Báo cáo và `collab-turn --report` tách hai số: PR máy làm tiếp được và PR bị giữ (chờ owner, nháp, xếp chồng). Chỉ đổi cách hiển thị, **không** đổi ngưỡng | mục 8 | cả 5 "không" | AUTO | Mới. Đổi ngưỡng là đổi luật, xem mục 9 |
| — | Ghi phần Codex owner cho thêm vào trạng thái mỗi ngày để số trần trong bản chụp ổn định | mục 6 | cả 5 "không" | AUTO | Mới, việc nhỏ |
| S72, S73, S74, S63 | Như retro 01.12 | retro 01.12 | cả 5 "không" | AUTO | Chưa làm. S72 và S63 hôm nay không lặp lại |
| — | Kiểm tra bằng máy: autopilot đọc `queue.md` trước khi nhận việc từ hàng | retro 01.12 | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng issue #714, #715 khi tiêu chí đã đủ | số máy | cả 5 "không" | AUTO | Mở từ 24.11 |
| S71, S70, S68, S69, S65 | Như retro 30.11 | retro 27–30.11 | cả 5 "không" | AUTO | Chưa làm |
| L89, L18, L20 | Như retro 30.11 | lời hứa | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Đóng các báo động cũ 03–09.11 đã hết nguyên nhân | bản chụp | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có tới lúc viết file này.
