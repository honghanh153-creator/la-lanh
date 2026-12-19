# Nhìn lại vòng tự động Claude ⇄ Codex: 18.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 5 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: chưa chọn việc nào có mã việc; 2 PR chưa gắn việc (#1246, #1222), không tính.
- Việc kế hoạch 7 tuần: đã chọn 0 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 8 (chờ owner: #1152).
- Sự cố đang mở: 37 báo động `ops-alert` (mới nhất: #1252; còn lại như bản 17.12).
- Lượt Codex hôm nay: 11/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-18 khung retro, lấy lúc 23:36, integration 876059d · snapshot b3373aa19324

Dòng "Sự cố đang mở" được rút gọn; 37 là số dòng trong bản chụp. Các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-18.log`, `state/2026-12-18.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **1** | Bản tuần 18.12 lên `main` lúc 22:55 qua #1260 (từ integration `95fffb9e`, tức tới hết #1244 của 17.12). Hết chuỗi mười ba ngày không phát hành. Biên nhận ở #1261, đang chờ kiểm và review |
| PR đã gộp vào integration | 5 | #1246, #1248, #1250, #1256, #1258 |
| PR đổi thứ người dùng sẽ thấy | 2 | #1256 (cả thẻ Daily không quay lại trong 90 ngày, US-21 AC03); #1258 (hai câu lý do khi giờ sinh hoặc nơi sinh bị loại, #1117 AC1; chữ còn chờ duyệt nên chưa hiện) |
| PR test và công cụ đo | 2 | #1248 (đếm người giả thực nhận tính năng Tuần 3, #1120 AC4); #1250 (sửa cổng đo của #1248) |
| PR tài liệu | 1 | #1246 (retro 17.12) |
| Việc kế hoạch 7 tuần | bản chụp: chọn 0, đạt 0 | Ba PR gộp hôm nay có nhãn kế hoạch (#1248, #1250, #1258) nhưng plan của máy không chọn việc nào có mã, nên không việc nào được ghi đủ tiêu chí. Ngày thứ mười tám đạt 0 |
| Lô câu chữ | 1 lô mở (#1259), chưa gộp | #1222 (lô 16.12) bị đóng không gộp lúc 18:52; lô mới #1259 mở 19:06, CI đỏ 8 lần |
| Việc mới được mở | 8 issue | 1 việc sản phẩm (#1253, làm xong ở #1256); 2 việc sửa sau (#1249 làm ở #1250 nhưng issue còn mở; #1257 còn mở); 5 báo động (4 đã đóng, #1252 còn mở) |
| PR đang mở lúc 23:36 | 8 | 5 nháp bị giữ (#975, #981, #982, #1108, #1155); #1152 chờ owner; #1259 và #1261 chờ kiểm. Thêm #1262 mở trong lượt này |
| **Hàng chờ trống** | **415 phút** | Theo `collab-turn --report`. Hôm qua 564 phút |

Codex (vòng tự động): 7 lượt review trên 5 PR (#1258 ba lượt; bốn PR còn lại mỗi PR một lượt) và 1 lượt chấm lô câu chữ. Máy ghi 11 lượt; 3 lượt còn lại không tách hết được từ file trạng thái.

Lỗi theo mức: **không có P0, không có P1. P2: 6**: 2 ở #1248 (thành #1249, đã sửa ở #1250), 1 ở #1256 (thành #1257, còn mở), 3 ở #1258 (2 cái chặn gộp vì là chữ cho người dùng; đã sửa trước khi gộp).

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 22 cao, 9 vừa); hôm qua 43. 16 cảnh báo được đóng sau bản phát hành. Bốn cảnh báo nghiêm trọng là mới, mở lúc 22:56, đều về vite (mục 3 và mục 10).

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Máy không có việc để làm | 415 phút hàng chờ trống | Như 17.12: ghi chú plan vẫn liệt kê #1123, #1122, #1121, #1120, #1119 "và 18 việc khác" còn AC chưa ai nhận, "cần mở việc tiếp". Hôm nay không có việc con nào được mở (S102 chưa làm); việc có được là do các phiên tự nhận (#1120 AC4, #1117 AC1, #1253) | Một phần. Giảm 149 phút so với hôm qua nhưng máy vẫn chưa tự mở việc tiếp |
| #1258 | 3 lượt Codex, mở 18:57, gộp 23:14 (hơn 4 giờ) cho hai câu chữ | Xem mục 4 | Đã gộp |
| Lô câu chữ | #1222 đóng không gộp sau ba ngày; #1259 đỏ CI 8 lần trong 4 giờ | Lô không chạy lệnh kiểm nội dung của CI trước khi mở PR (S76). Ghi chú đóng #1222 nêu rõ: ba mục làm đỏ sẽ lại được gửi cho Codex ở lô sau | Chưa. **S76 ngày thứ mười bảy** |
| Autopilot treo hoặc lỡ lượt | 3 báo động treo (#1247 lượt 06:49, #1254 lượt 12:48, #1255 lượt 14:48, đều đã đóng) và 1 lượt lỡ (#1252, 12:37, còn mở) | Chữ báo động ghi "thường là đang chờ bấm cho phép". **Chưa xác minh** lệnh nào | Chưa. S96; hôm nay nhiều hơn hôm qua (1 lần) |
| PR thiếu nhãn nhóm | 1 báo động (#1251 cho #1250), đã đóng | PR sửa sau không gắn nhãn `area:` lúc tạo. Ngày thứ ba liền. #1248 cũng gộp mà không có nhãn `area:` | Chưa. S101 |
| #1152 | Mở 12.12, không đổi từ 15.12 | Còn nhãn chờ owner; chưa có lượt Codex soát lại | Chưa, ngày thứ sáu |
| Mười một lời hứa quá hạn | Không đổi | Không ai nhận | Chưa. Ngày thứ mười bốn |

CI: 9 lượt đỏ (8 của nhánh lô câu chữ #1259, 1 của PR phát hành #1260), 37 lượt bị huỷ, 36 xanh. Hôm qua: 7 đỏ, 34 huỷ, 31 xanh.

## 4. PR cần từ 3 vòng review

**#1258 (viết lại hai câu lý do, #1117 AC1): 3 vòng.**

- Vòng 1: câu mới nói "Lá chỉ nói điều đúng", đọc như lời bảo đảm bài đọc là đúng; ảnh chụp 390 trong PR còn hiện câu cũ vì test trình duyệt chưa chạy lại.
- Vòng 2: câu sửa lại nói "chỉ dùng ngày sinh", nhưng câu này còn hiện cho người có giờ sinh gần đúng và đã lưu nơi sinh; với họ máy có dùng khoảng giờ và nơi sinh. Câu sai sự thật với một nhóm người.
- Vòng 3: tách thành câu riêng cho nhóm giờ gần đúng, có test; được đồng ý.

Nguyên nhân gốc: một câu dùng chung cho hai màn và hai trạng thái hồ sơ, nhưng khi viết lại chỉ đối chiếu với màn khoá. Không có bước liệt kê "câu này hiện ở đâu, cho ai" trước khi đổi chữ, và ảnh chụp không được làm mới trước lần đẩy đầu. Cả hai là thứ máy kiểm được (S103).

Ghi chú về cỡ: #1258 có 25 file (phần lớn là ảnh chụp); #1248 thêm 3283 dòng (chủ yếu dữ liệu đo). Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- **Có bản phát hành cho người dùng thật** sau mười ba ngày; 16 cảnh báo bảo mật được đóng nhờ đó.
- Không có P0, không có P1 trong ngày.
- Việc sửa sau #1249 được làm xong trong hơn hai giờ (#1250). #1253 mở 13:31, sửa và gộp 17:23.
- Bốn trong năm PR được đồng ý ngay lượt đầu.
- Lô câu chữ kẹt ba ngày (#1222) được gỡ: đóng có lý do, lô hằng ngày chạy lại.
- Lượt retro và bản chụp đều đúng giờ. Lượt Codex 11/80, không lỗi liên tiếp.
- Lượt retro này tự làm một giải pháp (#1262), sau hai ngày liền không làm.

## 6. Điều chưa tốt

- **Bốn cảnh báo nghiêm trọng mới về vite** mở ngay sau bản phát hành. Mức rủi ro thật với repo này thấp (mục 7), nhưng con số "nghiêm trọng" tăng từ 1 lên 4.
- Việc đạt tiêu chí vẫn 0, ngày thứ mười tám. Plan của máy không chọn việc có mã nên không PR nào được tính, dù ba PR có nhãn kế hoạch.
- Máy rảnh 415 phút; S102 (mở việc tiếp) chưa làm.
- Lô câu chữ đỏ CI ngày thứ ba liền; nguyên nhân gốc (S76) chưa sửa nên lô sau có thể đỏ lại vì đúng ba mục cũ.
- Autopilot treo 3 lần và lỡ 1 lượt; chưa ai tìm ra lệnh gây treo.
- #1256 là mức M nhưng không có link bình luận Plan trước khi code (#1257).
- `queue.md`: autopilot không ghi dòng nào cho các lượt ngày 18.12. Ngày thứ mười ba.
- `collab-turn --report` vẫn in trần 1 cho làn kế hoạch, ngày thứ chín sau luật 3 line (R7). Làn quy trình đang 2/1 chờ review.
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 18.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| 4 cảnh báo nghiêm trọng về vite | Lỗi gì, ai bị ảnh hưởng, bản vá | Cảnh báo GHSA-p4f5-76q4-ffq7 (đọc qua API Dependabot của repo); registry npm của vite | Lỗi cho phép chạy mã từ xa qua **máy chủ dev** của vite, công bố 16.12; dải `>= 4.0.0, < 6.4.6`. Cảnh báo ghi chỉ ảnh hưởng khi máy chủ dev được mở ra mạng (`--host` hoặc `server.host`). Lệnh dev của repo buộc `--host 127.0.0.1` ở `apps/web` và `prototype`, nên điều kiện đó không xảy ra với cách chạy hiện tại; bản chạy thật không dùng máy chủ dev. Bản vá 6.4.6 phát hành 09.11.2026 (đã quá 7 ngày, theo cách làm ở #1220). **Áp dụng:** nâng bản nhỏ ở #1262 |
| Khi nào cảnh báo tự đóng | Dependabot đọc nhánh nào | https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts (tải đủ, 200) | Trang ghi Dependabot quét nhánh mặc định của repo. Trang **không ghi** chữ "chỉ" và **không ghi** lúc nào cảnh báo tự đóng. Quan sát trên repo: 16 cảnh báo đóng sau khi bản phát hành lên `main` hôm nay. **Áp dụng:** số cảnh báo chỉ đếm lại sau mỗi lần phát hành; #1262 chỉ đóng 4 cảnh báo khi lên `main` |
| PR sửa sau thiếu nhãn nhóm | `gh pr create --label` chạy thật thế nào | `gh pr create --help` (gh 2.101.0) và thử thật ở #1262 | Cờ `-l, --label name`. Thử thật: `--label "area:ops"` gắn đúng nhãn lúc tạo PR. Chuyện gì xảy ra khi nhãn không tồn tại: chưa thử. **Áp dụng:** S101 làm được ngay, không cần gì thêm |
| Mở việc tiếp cho việc còn AC | Repo này đọc được việc con không | Gọi đọc `GET /repos/…/issues/1117/sub_issues` | Trả về danh sách rỗng, không báo lỗi: repo đọc được việc con. **Tạo** việc con chưa thử (lượt này không mở issue mới). **Áp dụng:** S102 thử tạo một việc con trước |
| Một câu chữ dùng ở nhiều nơi (#1258) | — | Không tra mới | Lỗi của bước làm trong repo; cách sửa là kiểm bằng máy (S103) |
| Lô câu chữ đỏ CI; autopilot treo; merge queue | — | Không tra mới | Như các ngày trước; merge queue vẫn chưa xác minh, là cài đặt repo |

## 8. Chống AI bị "rotten" — cập nhật 18.12

Hai điều mới:

- Hai ngày liền lượt retro tự kết luận "sau 23:35 không được làm gì". R9 nói vòng tự động không **nhận việc mới** từ 23:35, còn các phiên làm tới 23:59. Một lần đọc luật quá rộng đã thành cớ lặp lại cho việc không làm. Khi một luật được dùng làm lý do không làm hai ngày liền, phải đọc lại nguyên văn luật.
- Khi viết lại một câu dùng chung, sửa theo góp ý của vòng trước có thể tạo câu sai cho nhóm người khác (#1258 vòng 2). Trước khi đổi chữ phải liệt kê mọi nơi và mọi trạng thái câu đó hiện ra.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục cài đặt trên máy owner, không đổi, không hỏi lại:

- **Chế độ quyền của tác vụ hẹn giờ.** Khuyến nghị một dòng: chưa đổi; chờ S96 (hôm nay thêm 3 lượt treo và 1 lượt lỡ).

Gửi phiên điều phối để biết, không phải câu hỏi:

- Bản tuần 18.12 đã lên; biên nhận #1261 đang chờ review.
- 35 cảnh báo bảo mật còn mở; 4 cái nghiêm trọng về vite có bản vá ở #1262, chỉ đóng sau lần phát hành tới.
- Máy rảnh 415 phút vì chưa ai mở việc tiếp cho các việc kế hoạch còn AC.
- #1152 còn nhãn chờ owner; cần Codex soát lại.
- File luật (R12) đã qua hạn ghi trong file.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- 37 báo động cũ còn mở cần chạy bù hoặc đóng trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S104 | Nâng vite 6.4.5 → 6.4.6 ở `apps/web` và `prototype` | mục 7 (GHSA-p4f5-76q4-ffq7) | cả 5 "không" | AUTO | **Đã làm: #1262.** Typecheck sạch, 1102 test web qua, build xong. Chưa chạy e2e, `mobile:sync`, build `prototype` |
| S102 | Mở việc tiếp cho việc kế hoạch còn AC (#1123, #1122, #1121, #1120, #1119 trước); rồi sửa máy để tự mở hoặc báo động khi hàng chờ trống quá 60 phút trong giờ làm | mục 3, mục 7 | cả 5 "không" | AUTO | Chưa làm, ngày thứ hai. Đầu hàng đợi |
| — | Plan của máy chọn việc có mã để PR kế hoạch được tính; đối chiếu AC của #1120, #1117, #712, #1201, #1193 | mục 2 | cả 5 "không" | AUTO | Chưa làm; 18 ngày đạt 0 |
| S90 + S76 | Lô câu chữ chạy lệnh kiểm nội dung của CI trước khi mở PR và nhớ mục làm đỏ; sửa #1259 | mục 3 (#1222, #1259) | cả 5 "không" | AUTO | **S76 ngày thứ mười bảy chưa làm** |
| S103 | Trước khi đổi một câu trong sổ câu chữ: máy in ra mọi nơi gọi câu đó; PR đổi chữ có màn hình phải kèm ảnh chụp chạy lại trên đúng head | mục 4 (#1258) | cả 5 "không" | AUTO | Mới |
| S96 | Tìm lệnh ở các lượt autopilot treo (thêm 18.12: 06:49, 12:48, 14:48; lỡ 12:37) bằng log của đúng lượt | mục 3 | cả 5 "không" | AUTO | Chưa làm |
| S101 | PR sửa sau do máy mở tự gắn nhãn `area:` theo PR gốc | mục 3, mục 7 (đã thử thật) | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba |
| S100 | Danh sách ca bắt buộc cho "rút đồng ý trong lúc đang hiện hoặc đang xử lý", có test | retro 15–17.12 | cả 5 "không" | AUTO | Chưa làm |
| — | 31 cảnh báo còn lại sau #1262: nâng bản lớn gói con, chạy `mobile:sync` thật | retro 15.12 | cả 5 "không" | AUTO | Xếp hàng |
| S99, S91 (+S89), S97, S98, S92, S93, S95 | Như retro 16.12 | retro 11–16.12 | cả 5 "không" | AUTO | Chưa làm |
| — | #1152 xin Codex soát lại; cập nhật R12 trong file luật (chỉ ghi lại); P2 còn mở (#1257, #1240, #1225, #1204 và các việc cũ); đóng #1249 nếu #1250 đã làm đủ; `collab-turn --report` in đúng trần 3 line | mục 3, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

Hôm nay mở **một PR giải pháp** (#1262, việc an toàn, không thuộc làn quy trình). Các việc sửa máy khác thuộc làn quy trình; làn này đang quá trần (2/1 chờ review) và tạm dừng việc không khẩn cấp (R7), nên đã ghi vào hàng đợi autopilot theo thứ tự trên.

NEEDS OWNER: một mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
