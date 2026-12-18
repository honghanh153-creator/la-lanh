# Nhìn lại vòng tự động Claude ⇄ Codex: 17.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 6 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1222), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 7 (chờ owner: #1152).
- Sự cố đang mở: 36 báo động `ops-alert` (gần nhất: #1233, #1217, #1216, #1206, #1157, #1146, #1141; còn lại như bản 16.12).
- Lượt Codex hôm nay: 9/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-17 khung retro, lấy lúc 23:36, integration 95fffb9 · snapshot a25771c1c140

Dòng "Sự cố đang mở" được rút gọn; 36 là số dòng trong bản chụp. Các dòng khác chép nguyên. Hôm nay bản chụp lấy đúng giờ, không bị cũ như hôm qua.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-17.log`, `state/2026-12-17.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot đang mở. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ mười ba liền |
| PR đã gộp | 6 | #1235, #1228, #1237, #1238, #1242, #1244 |
| PR đổi thứ người dùng sẽ thấy | 2 | #1238 (Góc Tiền bạc trên web, còn đóng cho tới khi chữ được duyệt, #712); #1242 (câu lý do trên màn khóa Insights, #1117 AC1) |
| PR test và bằng chứng | 3 | #1235 (#1193), #1228 (#1201), #1244 (#1243: test trình duyệt và ảnh 360/390) |
| PR tài liệu | 1 | #1237 (retro 16.12) |
| Câu chữ mới tới người dùng thật | **0** | Lô câu chữ 16.12 (#1222) vẫn mở, CI đỏ; hôm nay không có lô mới |
| Việc kế hoạch 7 tuần | chọn 3 (#712, #1201, #1193), đạt 0 | Ngày thứ mười bảy đạt 0. Cả ba việc đã có PR gộp trong ngày; máy chưa ghi việc nào đủ tiêu chí |
| Việc mới được mở | 5 issue | 2 việc sửa sau (#1240 còn mở; #1243 đã làm ở #1244), 3 báo động đã đóng (#1239, #1241, #1245) |
| PR đang mở lúc 23:36 | 7 | 5 nháp bị giữ (#975, #981, #982, #1108, #1155); #1152 chờ owner; #1222 đỏ CI chờ sửa |
| **Hàng chờ trống** | **564 phút** | Theo `collab-turn --report`. Hôm qua 0 phút |

Việc sửa sau được làm trong ngày: #1193 (ở #1235), #1201 (ở #1228), #1243 (ở #1244, mở và làm xong cùng ngày).

Codex (vòng tự động): 6 lượt review trên 5 PR (#1238 hai lượt; #1228, #1237, #1242, #1244 mỗi PR một lượt; #1235 đã được đồng ý từ 16.12). Máy ghi 9 lượt; 3 lượt còn lại (soát đêm, người giả và việc khác) không tách hết được từ log.

Lỗi theo mức: **không có P0. P1: 1** (ở #1238, về quyền riêng tư: bài đọc Tiền bạc còn hiện sau khi người dùng rút đồng ý ở nơi khác; chặn gộp, đã sửa ở lượt hai). **P2: 4**: 2 ở #1238 (sửa luôn ở lượt hai), 1 ở #1237 (thành #1240, còn mở), 1 ở #1242 (thành #1243, đã làm ở #1244).

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| **Máy không có việc để làm** | 564 phút hàng chờ trống; 50 lượt tick không làm gì; từ 17:23 (gộp #1244) tới 23:36 không có PR nào vào vòng | Ghi chú plan của máy: 22 việc kế hoạch đã có một PR gộp nhưng còn AC chưa ai nhận (#1123, #1122, #1121, #1120, #1119 và 17 việc khác), máy ghi "cần mở việc tiếp" và không tự mở. Không phiên nào mở việc tiếp. Mới 9/80 lượt Codex được dùng | Chưa. Đây là việc số một ngày mai (mục 10) |
| Autopilot treo lượt 06:48 | Báo động #1239 lúc 07:21, đóng 07:33 | Chữ báo động ghi "thường là đang chờ bấm cho phép". **Chưa xác minh** lệnh nào | Chưa. S96 |
| PR thiếu nhãn nhóm | 2 báo động (#1241, #1245 cho #1244), đều đã đóng | PR sửa sau do máy mở không gắn nhãn `area:` lúc tạo. Ngày thứ hai liền | Chưa. S101 |
| Lô câu chữ 16.12 (#1222) | Thêm 4 lần CI đỏ hôm nay (8 lần trong hai ngày); nhánh không có commit mới từ 16.12 | Các lần đồng bộ nhánh chạy lại CI trên cùng nội dung đỏ; chưa phiên nào sửa | Chưa. S76 ngày thứ mười sáu |
| #1238 | 2 lượt Codex, 3 lần CI đỏ; mở tới gộp trong ngày | Xem mục 4 | Đã gộp |
| #1152 | Mở 12.12, không đổi từ 15.12 | Còn nhãn chờ owner; chưa có lượt Codex soát lại | Chưa, ngày thứ năm |
| Mười một lời hứa quá hạn | Không đổi | Không ai nhận | Chưa. Ngày thứ mười ba |

Máy thức suốt đêm: log tick không có khoảng nghỉ nào quá 20 phút. Không lượt hẹn giờ nào bị lỡ vì máy ngủ.

CI: 7 lượt đỏ (4 của lô câu chữ, 3 của nhánh #1238), 34 lượt bị huỷ, 31 xanh. Hôm qua: 11 đỏ, 93 huỷ, 94 xanh. Ít hơn vì ít việc hơn, không phải vì đã sửa.

## 4. PR cần từ 3 vòng review

Không có. Nhiều nhất là #1238 với 2 vòng.

Ghi chú về #1238: lỗi P1 lại là kiểu "rút đồng ý ở nơi khác trong lúc đang hiện nội dung", cùng họ với #1127 (16.12) và #1205 (15.12). Ba PR trong ba ngày vấp cùng một kiểu ca; danh sách ca bắt buộc (S100) vẫn chưa có.

Ghi chú về cỡ: #1238 có 21 file, 1516 dòng thêm (11 file là test); #1244 có 26 file, trong đó 24 là ảnh chụp. Trần là khoảng 15 file / 400 dòng code. Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- Không có P0. Lỗi P1 duy nhất bị chặn trước khi gộp và được sửa trong ba giờ.
- Hai PR hôm nay đổi thứ người dùng sẽ thấy (#1238, #1242); hôm qua không có PR nào như vậy.
- Việc sửa sau #1243 được làm xong trong hai giờ rưỡi, có test trình duyệt và ảnh 360/390.
- Bốn trong năm PR được đồng ý ngay lượt đầu.
- Máy thức cả đêm; lượt retro chạy đúng giờ; bản chụp lấy đúng giờ.
- Lượt Codex 9/80, không lỗi liên tiếp.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ mười ba.**
- **Máy rảnh 564 phút trong khi 22 việc kế hoạch còn thiếu AC.** Đây là lãng phí lớn nhất của ngày.
- Việc đạt tiêu chí 0/3, ngày thứ mười bảy. Ba việc được chọn đều có PR gộp nhưng không ai đối chiếu AC để ghi đủ hay mở việc tiếp.
- **Cảnh báo Dependabot đang mở vẫn 43 (1 nghiêm trọng, 28 cao, 14 vừa).** Chỉ giảm sau lần phát hành tới.
- Lô câu chữ #1222 đỏ ngày thứ hai, không ai sửa; không có lô câu chữ mới.
- Lỗi "rút đồng ý trong lúc đang hiện" lặp lại lần thứ ba trong ba ngày.
- `queue.md`: autopilot không ghi dòng nào cho các lượt ngày 17.12. Ngày thứ mười hai.
- `collab-turn --report` vẫn in trần 1 cho làn kế hoạch, ngày thứ tám sau luật 3 line (R7).
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 17.12, đều tải đủ, 200) | Kết quả và cách áp dụng |
|---|---|---|---|
| Việc có PR gộp nhưng còn AC, không ai mở việc tiếp | GitHub chia việc lớn thế nào | https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues | Trang ghi sub-issue dùng để chia việc lớn thành việc nhỏ; tối đa 100 việc con mỗi việc cha, tám tầng; có lệnh `gh issue create --parent` và `gh issue edit --add-sub-issue`. Trang **không ghi** giới hạn theo loại tài khoản (chưa xác minh trên repo này). Trang không ghi việc cha tự hiện số việc con đã xong; tiến độ xem trong Projects. **Áp dụng:** khi một PR gộp mà việc còn AC, mở ngay một việc con cho phần AC còn lại, gắn vào việc cha. Thử một việc trước để biết repo có dùng được không. Đây là dùng tính năng issue có sẵn, không đổi cài đặt |
| PR sửa sau thiếu nhãn nhóm | `gh pr create` gắn nhãn lúc tạo được không | https://cli.github.com/manual/gh_pr_create | Có cờ `-l, --label <name>`, mô tả "Add labels by name". Trang **không ghi** cách truyền nhiều nhãn và chuyện gì xảy ra khi nhãn không tồn tại (chưa xác minh). **Áp dụng:** S101: lệnh mở PR sửa sau truyền `--label` theo nhãn `area:` của PR gốc |
| Lô câu chữ đỏ CI; autopilot treo | — | Không tra mới | Lỗi của script và lượt chạy trên máy. Nguồn đã tra các ngày trước, không đổi |
| Merge queue | — | Không tra lại | Như 16.12: trang GitHub không ghi loại tài khoản; vẫn chưa xác minh; là cài đặt repo |

## 8. Chống AI bị "rotten" — cập nhật 17.12

Một điều mới:

- Máy có thể "bận đúng luật" mà không làm ra gì: plan ghi rõ 22 việc "cần mở việc tiếp", mọi cổng đều xanh, không báo động nào đỏ, và hàng chờ trống hơn chín giờ. Một ghi chú "cần làm X" mà không có ai được giao làm X là việc bị bỏ rơi. Dòng ghi chú kiểu này phải đi kèm một hành động máy tự làm hoặc một báo động.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục cài đặt trên máy owner, không đổi, không hỏi lại:

- **Chế độ quyền của tác vụ hẹn giờ.** Khuyến nghị một dòng: chưa đổi; chờ S96 (hôm nay thêm một lượt treo, #1239).

Mục "giữ máy thức" của hôm qua: đêm nay máy thức đủ, không cần làm gì thêm.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Mười ba ngày liền không có gì tới người dùng thật; 43 cảnh báo bảo mật chỉ giảm sau lần phát hành tới.
- Máy rảnh 564 phút hôm nay vì không ai mở việc tiếp cho 22 việc kế hoạch còn thiếu AC.
- #1152 còn nhãn chờ owner; cần Codex soát lại bản có công tắc.
- File luật (R12) đã qua hạn ghi trong file.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- 36 báo động cũ còn mở cần chạy bù hoặc đóng trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S102 | **Mở việc tiếp cho việc kế hoạch còn AC.** Trước hết làm tay: sáng 18.12 mở việc con cho phần AC còn lại của #712, #1117, #1122, #1123, #1121 để ba line có việc. Sau đó sửa máy: khi plan ghi "cần mở việc tiếp" thì tự mở việc con (hoặc báo động nếu hàng chờ trống quá 60 phút trong giờ làm) | mục 3, mục 7 (sub-issue), mục 8 | cả 5 "không" | AUTO | Mới. Xếp đầu hàng đợi |
| — | Đối chiếu AC của #712, #1201, #1193 (và #692, #1122, #711 từ hôm qua) để ghi đủ tiêu chí hoặc nêu AC còn thiếu | mục 2 | cả 5 "không" | AUTO | Đang làm dở, 17 ngày đạt 0 |
| S100 | Danh sách ca bắt buộc cho "rút đồng ý trong lúc đang hiện hoặc đang xử lý" và cho thứ ghi xuống máy, có test | mục 4 (#1205, #1127, #1238) | cả 5 "không" | AUTO | Chưa làm; lần thứ ba vấp |
| — | 27 cảnh báo còn lại cần nâng bản lớn của gói con: thử ghim từng gói rồi chạy đồng bộ app native thật | retro 15.12 | cả 5 "không" | AUTO | Xếp hàng; cần chạy thử dài |
| S90 + S76 | Sửa #1222; trước mỗi lần đẩy, kể cả lô câu chữ, chạy đúng lệnh kiểm của CI trên máy | #1222 (đỏ 8 lần trong hai ngày) | cả 5 "không" | AUTO | **S76 ngày thứ mười sáu chưa làm** |
| S101 | PR sửa sau do máy mở tự gắn nhãn `area:` theo PR gốc (`gh pr create --label`) | mục 3, mục 7 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai |
| S96 | Tìm lệnh ở các lượt autopilot treo (thêm 17.12 06:48, #1239) bằng log của đúng lượt | mục 3 | cả 5 "không" | AUTO | Chưa làm |
| S99, S91 (+S89), S97, S98, S92, S93, S95 | Như retro 16.12 | retro 11–16.12 | cả 5 "không" | AUTO | Chưa làm |
| — | #1152: xin Codex soát lại; cập nhật R12 trong file luật (chỉ ghi lại); P2 còn mở (#1240, #1225, #1204 và các việc cũ); `collab-turn --report` in đúng trần 3 line | mục 3, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

Hôm nay **không mở PR giải pháp nào**. Lý do: lượt này bắt đầu 23:36, sau giờ mở việc mới (R9); các việc sửa máy thuộc làn quy trình, làn này đang đầy 1/1 và tạm dừng việc không khẩn cấp (R7). Tất cả đã ghi vào hàng đợi autopilot theo thứ tự trên, S102 ở đầu.

Tự nhận: đây là ngày thứ hai liền bản nhìn lại không tự làm giải pháp nào vì chạy sát nửa đêm. Lệnh của owner 02.11 là giải pháp phải chạy thật. Giờ chạy 23:35 và luật 23:35 không mở việc mới chặn nhau; việc này ghi vào hàng đợi để phiên điều phối xử lý (không đổi lịch trong lượt này).

NEEDS OWNER: một mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
