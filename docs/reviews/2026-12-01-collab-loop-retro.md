# Nhìn lại vòng tự động Claude ⇄ Codex: 01.12.2026

Tác giả: Claude (lượt retro tự động 01.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 6 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: chưa chọn việc nào có mã việc; 2 PR chưa gắn việc (#1006, #874), không tính.
- Việc kế hoạch 7 tuần: đã chọn 0 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 21 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894, #800, #793, #734).
- Sự cố đang mở: 38 báo động `ops-alert` (#972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 28 cái từ 03–08.11).
- Lượt Codex hôm nay: 26/3000; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/84 đã chạy thật (đã merge, Codex duyệt), 4 đang làm, 1 chờ owner, 2 owner quyết không làm, rủi ro vẫn còn (L17, L24), **3 quá hạn** (L18, L20, L89).

Nguồn: bản chụp 2026-12-01 khung retro, lấy lúc 23:37, integration 4ac27cb · snapshot 2325c442fd01

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-01.log`, `state/2026-12-01.json`, `collab-turn --report` (23:38), `gh pr list` (PR gộp và PR mở trong ngày), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| PR người dùng thấy được (vào integration) | **4** | #797 (nút và màn "Hỏi về tháng này", thẻ tháng trong Khám phá), #798 (Hợp gu chỉ cần ngày sinh, phần máy chủ, đang tắt), #874 và #1010 (hai lô câu chữ Codex duyệt). Hôm qua 3 |
| Việc đã lên bản chạy thật | **0** | `origin/main` không có commit mới trong ngày |
| Việc kế hoạch 7 tuần | 0 (số máy) | Máy không chọn việc mới vì đang dọn PR mở (từ 15 PR là dừng mở việc mới) |
| PR mới mở trong ngày | **2** (#1007, #1010; cả hai đã gộp) | Hôm qua 1 |
| PR đang mở | **21** | Hôm qua 24. Mục tiêu thử BW1 (dưới 15 vào tối 01.12) **chưa đạt** |
| Lượt tick có việc | 74 | 51 lượt đứng chờ khóa điều phối (mục 3), 1 lượt lỗi GitHub 504 lúc 21:40 |
| Hàng chờ trống | **69 phút** | Hôm qua 182 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình **2/1** và 1/1 | Hôm qua quy trình 4/1 |

Codex: 14 kết luận đếm được trên các PR trong ngày (6 đồng ý, 8 yêu cầu sửa). Máy ghi 26 lượt; phần chênh là lượt chạy tay của phiên điều phối và máy trực (9 dòng trong `ownerExtraCodex.log`), Claude chưa đối chiếu từng lượt.

Lỗi chặn Codex nêu trong ngày: #797 có 2 lỗi mức P1 (một về quyền riêng tư, một về xử lý khi hỏng), nêu hai lần; các PR còn lại chỉ có lỗi mức P2 về câu chữ (#1010: 5 câu qua 3 vòng; #874: 2; #798: 1). Không có P0.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Vòng tự động đứng chờ khóa điều phối | **00:21 → 08:57, khoảng 8 giờ 36 phút** (51 lượt tick) | Tên máy đổi giữa một vòng, nên khóa cũ hết hạn mà không lượt nào chứng minh được việc cũ đã dừng; không ai nhận thay | **Đã sửa.** #1007 gộp 12:39, một vòng review. Lúc 08:57 vòng chạy lại nhờ ghi nhận dừng bằng tay |
| #1010 (lô câu chữ 01.12) | 3 lần yêu cầu sửa trong 4 giờ (14:44 → 18:38) | Xem mục 4 | Đã gộp 18:48 |
| #797 lượt review thứ hai | 1 lượt Codex | Head lúc đó chỉ là bản gộp integration tự động, chưa có bản sửa nào; Codex nêu lại đúng hai lỗi cũ | Chưa. Xem S73 |
| #1010 CI đỏ lần đầu | 1 lượt author check (13:11) | CI `pr-check` đỏ ở head đầu của lô | Qua ở lượt sau (14:39) |
| GitHub lỗi 504 | 1 lượt tick (21:40) | Lỗi phía GitHub khi đọc danh sách job CI | Chưa. S63 (thử lại) chưa làm, **ngày thứ tư** lặp lại |
| Autopilot điền mô tả #1007 khi phiên điều phối đang giữ | 1 lượt | Lượt 09:50 nhận việc từ hàng trước khi đọc ghi chú trong `queue.md` | Đã ghi cách làm: đọc `queue.md` trước khi nhận việc. Chưa có kiểm tra bằng máy |

## 4. PR cần từ 3 vòng review

| PR | Vòng | Nguyên nhân gốc |
|---|---|---|
| #1010 (lô câu chữ 01.12) | 3 lần yêu cầu sửa, 1 lần đồng ý | Gợi ý "chậm lại" được chọn theo vấn đề, không theo cảnh. Mỗi vòng Codex chỉ ra thêm câu không khớp cảnh (2, rồi 1, rồi 2). Bản sửa mỗi vòng chỉ xử lý đúng câu được nêu, không rà cả nhóm cùng lỗi. Chưa có test nào kiểm câu khớp cảnh |
| #874 (lô câu chữ 22.11) | 2 lần yêu cầu sửa, 1 lần đồng ý | Lô mở từ 22.11, registry đã đổi nhiều; test ghim trạng thái registry thật nên đỏ khi câu đổi trạng thái. Đã đổi hai test sang registry trong bộ nhớ |
| #797 ("Hỏi về tháng này", web) | 2 lần yêu cầu sửa, 1 lần đồng ý | Hai lỗi P1 thật (câu trả lời tháng lọt qua lúc đang sửa ngày sinh; thao tác hỏng không báo). Vòng hai tốn vì review chạy trên bản gộp chưa có bản sửa. PR lớn: 1637 dòng, 30 file |

## 5. Điều tốt, có bằng chứng

- Hai PR chặn nhiều việc phía sau đã gộp: #797 (23:12) và #798 (19:47, gốc chuỗi Hợp gu). #800 đã chuyển sang gốc mới.
- Sự cố khóa điều phối có bản sửa gốc gộp trong ngày, một vòng (#1007).
- PR đang mở 24 → 21. Làn quy trình 4 → 2. Hàng chờ trống 182 → 69 phút.
- Hai lô câu chữ (22.11 và 01.12) đã gộp; lô 22.11 nằm 9 ngày.
- Codex bắt được 2 lỗi P1 ở #797 trước khi gộp, trong đó một lỗi về dữ liệu ngày sinh.
- Không gộp sai: mọi PR máy gộp đều có đồng ý đúng head. Codex không báo hết mức dùng. Báo động mới trong ngày (#1008) đã đóng.

## 6. Điều chưa tốt

- Người dùng chưa nhận được gì trong ngày: không phát hành.
- Vòng tự động đứng hơn 8 giờ ban đêm; báo động có ghi trong log nhưng không ai nhận thay cho tới sáng.
- Mục tiêu thử BW1 (dưới 15 PR mở vào tối 01.12) chưa đạt: còn 21. Trong đó 11 PR mang nhãn chờ owner, 3 PR nháp, 6 PR xếp chồng.
- Việc kế hoạch 7 tuần: 0 việc mới trong ngày.
- File trạng thái ngày có một dòng lạ trong danh sách đã gộp: "#7 feat(tarot): plain summary". Đây là dữ liệu mẫu của bộ test vòng tự động (`collab-loop.test.mjs`), không phải PR thật. Bản chụp vẫn đếm đúng 6. Một lượt chạy test đã ghi vào thư mục trạng thái thật.
- Ưu tiên 1 của retro hôm qua (điền mô tả cho #802, #804, #807, #811, #825, #830) chưa làm. #714, #715 chưa đóng.
- L18, L20, L89 vẫn quá hạn. Hạn giữ nguyên; chỉ owner được đổi hạn bài học.
- 38 báo động còn mở, phần lớn từ 03–09.11.
- Không có issue plan riêng cho ngày; máy tự chọn.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra hai câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 01.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| GitHub 502/504 làm hỏng cả lượt tick | GitHub khuyên thử lại thế nào | [GitHub Docs — Best practices for using the REST API](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api) | Trang chỉ nói không được bỏ qua lỗi 4xx/5xx lặp lại; với giới hạn tốc độ thì chờ theo `retry-after`, không có thì chờ ít nhất một phút, lặp lại thì chờ tăng dần. Không có hướng dẫn riêng cho 5xx. Áp dụng cho S63: thử lại tối đa 3 lần, chờ tăng dần, chỉ với lệnh đọc; lệnh ghi không tự thử lại |
| Hàng gộp (merge queue) cho repo tài khoản cá nhân | Loại tài khoản nào dùng được | [GitHub Docs — Managing a merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) | Trang tải được nhưng **không nói** loại tài khoản hay gói nào dùng được. Vẫn chưa xác minh. Giữ kết luận các bản trước, không đổi gì |
| Review chạy trên head chỉ có bản gộp | — | Không tra nguồn ngoài; log tick và kết luận Codex ở #797 đã đủ | S73 |
| Test ghi vào trạng thái thật | — | Không tra nguồn ngoài; đối chiếu `state/2026-12-01.json` với dữ liệu mẫu trong test | S72 |

Các nguồn cũ (đổi base PR, Kubernetes Leases, gh pr create) như bản 29–30.11, hôm nay không mở lại.

## 8. Chống AI bị "rotten" — cập nhật 01.12

Hai điều mới:

- Khi người review nêu một lỗi thuộc một nhóm (ví dụ "câu không khớp cảnh"), bản sửa phải rà cả nhóm và ghi đã rà những mục nào. Sửa đúng một câu được nêu thì vòng sau lại ra câu khác (#1010).
- Không xin review lại khi từ lần yêu cầu sửa trước chưa có commit sửa nào của tác giả. Bản gộp tự động không phải bản sửa (#797).

## 9. Cần owner

Không có mục mới từ retro. Mười một PR mang nhãn chờ owner đã nằm trong file việc chờ duyệt hoặc đang do phiên điều phối xử lý; retro không hỏi lại. Mục tiêu BW1 chưa đạt được nêu trong bình luận tóm tắt để phiên điều phối xử lý.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 2/1, đang có 21 PR mở (từ 15 là dừng mở việc mới) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Điền mô tả PR (G1–G10, mức, "Người dùng thấy gì") cho #802, #804, #807, #811, #825, #830; #802 sửa 2 lỗi chặn Codex nêu 30.11 | retro 30.11 | cả 5 "không" | AUTO | **Ưu tiên 1**, chuyển từ hôm qua. #798 đã gộp nên chuỗi đi tiếp được |
| S72 | Test vòng tự động không được ghi vào thư mục trạng thái thật: tìm lệnh test thiếu thư mục tạm, thêm kiểm tra đỏ khi `mergedToday` có số PR mẫu; gỡ dòng "#7" khỏi trạng thái 01.12 | mục 6 | cả 5 "không" | AUTO | Mới. Sửa lỗi của vòng, đi làn sự cố |
| S73 | Không xin Codex review lại khi từ lần yêu cầu sửa trước chỉ có commit gộp integration | mục 8; #797 | cả 5 "không" | AUTO | Mới. Chờ làn quy trình có chỗ |
| S74 | Lô câu chữ: khi Codex nêu một lỗi theo nhóm, bản sửa rà cả nhóm và ghi danh sách đã rà trong bàn giao; thêm test câu "chậm lại" khớp cảnh nếu làm được bằng dữ liệu | mục 4; #1010 | cả 5 "không" | AUTO | Mới. Phần test đi cùng lô câu chữ kế tiếp |
| S63 | Lệnh đọc GitHub thử lại 3 lần, chờ tăng dần | GitHub Docs (mục 7) | cả 5 "không" | AUTO | Chưa làm, lặp lại ngày thứ tư |
| — | Kiểm tra bằng máy: autopilot đọc `queue.md` trước khi nhận việc từ hàng | mục 3 | cả 5 "không" | AUTO | Mới. Hiện chỉ là ghi chú |
| — | Đóng issue #714, #715 khi tiêu chí đã đủ | số bản chụp | cả 5 "không" | AUTO | Mở từ 24.11 |
| S71, S70, S68, S69, S65 | Như retro 30.11 | retro 27–30.11 | cả 5 "không" | AUTO | Chưa làm |
| L89, L18, L20 | Như retro 30.11 | lời hứa | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Đóng các báo động cũ 03–09.11 đã hết nguyên nhân | bản chụp | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có tới lúc viết file này.
