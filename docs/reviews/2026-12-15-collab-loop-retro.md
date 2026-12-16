# Nhìn lại vòng tự động Claude ⇄ Codex: 15.12.2026

Tác giả: Claude (lượt retro tự động của 15.12, chạy bù lúc 07:13 ngày 16.12). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 8 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1195), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 9 (chờ owner: #1152).
- Sự cố đang mở: 33 báo động `ops-alert` (gần nhất: #1206, #1157, #1146, #1141, #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 17 cái từ 05–08.11).
- Lượt Codex hôm nay: 15/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-15 khung retro, lấy lúc 07:14, integration 9318d08 · snapshot 698a801dadad

Dòng "Sự cố đang mở" được rút gọn so với bản chụp; các dòng khác chép nguyên. Vì lượt chạy bù sang sáng 16.12, lệnh bản chụp thường cho ra số của ngày 16.12; bản trên lấy bằng cùng script với ngày 15.12. Số "PR đang mở" và "Sự cố đang mở" là số lúc 07:14 ngày 16.12.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-15.log`, `state/2026-12-15.json`, `collab-turn --report` (07:15 ngày 16.12), `gh pr list`, kết luận Codex trên các PR có lượt review trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot đang mở (đếm lại 16.12).

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ mười một liền |
| PR người dùng sẽ thấy ngay khi phát hành | **2** | #1200 (lô câu chữ 15.12), #1160 (nhãn mức chắc của Note Tuần, #1114) |
| PR tính năng kế hoạch 7 tuần, còn sau cờ tắt | 1 | #1205 (chip "Mình đang…" được nhớ trên máy, #707) |
| PR test, đo và bằng chứng | 4 | #1140 (#1117), #1203 và #1211 (bộ chấm người giả v6, v7; #689), #1196 (báo cáo nghiệm thu tuần 3, #1120) |
| PR còn lại đã gộp | 1 | #1195 (retro 14.12) |
| Câu chữ mới tới người dùng thật | **0** | Mọi câu mới ở integration, chưa phát hành |
| Việc kế hoạch 7 tuần | chọn 3 (#1114, #712, #692), đạt 0 (số máy) | Ngày thứ mười lăm đạt 0. Máy ghi còn 18 việc đã có PR gộp nhưng thiếu AC chưa ai nhận |
| Việc mới được mở | 13 issue | 8 việc sửa sau (#1197, #1199, #1201, #1202, #1204, #1209, #1210, #1213), 5 báo động (4 đã đóng, #1206 còn mở) |
| PR đang mở | **9** (hôm qua 9) | 5 nháp bị giữ (#975, #981, #982, #1108, #1155); #1152 chờ owner; #1127, #1214, #1215 đang trong vòng |
| Hàng chờ trống | chưa đo được | Lượt chạy bù sáng 16.12 chỉ đọc được số của ngày 16.12; trạng thái ngày ghi 0 lượt tick trống |

Hai PR nháp cũ (#1160, #1140) đã ra khỏi nháp và gộp. Báo cáo `collab-turn --report` vẫn in trần 1 cho làn kế hoạch ("đang làm 1/1, chờ review 2/1"), ngày thứ sáu sau luật 3 line.

Codex (vòng tự động): 13 lượt review trên 10 PR (#1205 ba lượt, #1195 và #1127 hai lượt). Máy ghi 15 lượt; 2 lượt còn lại là chấm lô câu chữ và soát ngày.

Lỗi theo mức: **không có P0. P1: 10**, đều chặn gộp: 4 ở #1205 (3 vòng đầu, 1 vòng hai; đã sửa hết trước khi gộp) và 6 ở #1127 (4 vòng đầu, 2 vòng hai; PR còn mở). **P2: 10**, không chặn gộp: 9 thành việc sửa sau, 1 ở #1205 sửa luôn trong PR. Trong 9 việc sửa sau có một cặp trùng: #1197 và #1202 là cùng một phát hiện trên #1195.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lượt retro 23:35 không chạy | Chạy bù sau 7 giờ 38 phút | Log tick dừng ở 22:55 ngày 15.12: máy đã ngủ trước giờ hẹn. Tài liệu Claude ghi lượt rơi vào lúc máy ngủ bị bỏ, khi máy thức chỉ chạy bù một lượt (mục 7) | Chưa. Thành S99 |
| Autopilot treo hai lần, lỡ một lượt | Lượt 10:48 (báo động #1207 lúc 11:23, đóng 11:34); lượt 15:49 (#1212 lúc 16:20, đóng 16:33); lượt 10:37 không xong (#1206, còn mở) | **Chưa xác minh nguyên nhân.** Watchdog chỉ đo giờ bắt đầu và giờ xong; dòng "thường là đang chờ bấm cho phép" là phỏng đoán có sẵn, một lệnh chạy lâu cũng cho ra báo động y hệt (Codex nêu ở #1195) | Chưa. S96 |
| #1205 (chip nhớ trên máy) | 3 vòng review, mở 11:16, gộp 20:31; CI đỏ 2 lần | Xem mục 4 | Đã gộp |
| #1127 (Góc Tiền bạc API) | 2 vòng trong ngày, 6 lỗi P1; CI đỏ 4 lần | PR 41 file; đường rút đồng ý còn kẽ hở khi hai việc xảy ra cùng lúc | Chưa; còn mở |
| Lô câu chữ 15.12 (#1200) | CI đỏ 4 lần; mở 08:03, gộp 10:07 | Lô thứ chín liên tiếp đỏ cùng kiểu | S76 chưa làm, ngày thứ mười bốn |
| Một phát hiện, hai việc sửa sau | #1197 và #1202 | PR được review lại khi không có gì đổi; máy mở việc sửa sau lần nữa cho cùng phát hiện | Chưa. Thành S98 |
| #1152 | Mở 12.12, chưa gộp | Còn nhãn chờ owner; chưa có lượt Codex soát lại bản có công tắc tắt | Chưa, ngày thứ ba |
| Mười một lời hứa quá hạn | Không đổi | Không ai nhận | Chưa. Ngày thứ mười một |
| GitHub lỗi mạng | 1 dòng trong log tick | Phía GitHub | Tick sau tự chạy lại |

CI: 13 lượt đỏ (4 của nhánh #1127, 4 của lô câu chữ, 2 của #1205, 2 của nhánh #1117, 1 của #1215), 74 lượt bị huỷ, 85 xanh. Hôm qua: 16 đỏ, 43 huỷ, 67 xanh.

## 4. PR cần từ 3 vòng review

**#1205** (chip "Mình đang…" được nhớ trên máy): 3 vòng.

- Vòng 1: 3 lỗi P1 về lưu và xoá (ví dụ: mở lại app trong cùng phiên thì lựa chọn bị xoá nhầm). Vòng 2: 1 lỗi P1 (sau khi một tab khác xoá lịch sử, tab đang mở chọn lại nhưng không lưu). Vòng 3: đồng ý.
- Gốc rễ: đây là lần đầu một lựa chọn riêng tư được ghi xuống máy, mức L, 21 file, 1010 dòng thêm. Test đi kèm chỉ thử một tab, một phiên; các ca nhiều tab và mở lại app không có test nên Codex phải tìm bằng cách đọc code. Cùng kiểu lỗi đã gặp ở phần nhớ của Lá (`laLineMemory`) mà chưa thành danh sách ca bắt buộc.
- PR cũng thiếu nhãn nhóm lúc mở (báo động #1208).

Ghi chú về cỡ: #1203 có 52 file, 4179 dòng thêm; #1211 có 24 file, 3227 dòng thêm; #1205 và #1140 có 21 file. Trần là khoảng 15 file / 400 dòng code. Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- Không có P0. Cả 10 lỗi P1 đều bị chặn trước khi gộp; không lỗi P1 nào vào integration. Mọi PR gộp có đồng ý đúng head.
- Phần nhớ của chip (#1205) làm sẵn sau cờ tắt, không thu dữ liệu mới, đúng luật R2 loại 4. Chữ privacy đi kèm được gắn nhãn chờ owner trước khi phát hành, không chặn gộp, đúng R2 loại 3.
- Hai PR nháp nằm lâu (#1160 từ 13.12, #1140 từ 11.12) đã gộp.
- Việc sửa sau #1209 (từ #1203) được làm ngay trong ngày ở #1211.
- Watchdog bắt cả hai lần autopilot treo trong khoảng 35 phút.
- **Lượt retro lần này chạy trước giờ dừng nên làm được giải pháp ngay**: PR #1220 nâng bản vá cho sáu gói, đóng 16 cảnh báo bảo mật trong đó có cái nghiêm trọng (mục 10). Việc này đã xếp hàng mười ba ngày.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ mười một.** Mọi thay đổi từ 04.12 nằm ở integration.
- Việc đạt tiêu chí 0/3, ngày thứ mười lăm.
- **Cảnh báo Dependabot đang mở: 43 (1 nghiêm trọng, 28 cao, 14 vừa), đếm lại 16.12**, cả 43 đã có bản vá. GitHub chỉ quét nhánh mặc định (`main`), nên PR #1220 gộp vào integration **chưa làm con số này giảm**; nó chỉ giảm sau lần phát hành tới. Còn 27 cái cần nâng bản lớn của gói con.
- Điều mới biết khi rà: trong các gói bị cảnh báo, **chỉ thư viện điều hướng (react-router) nằm trong app người dùng tải về**. Các gói còn lại là công cụ build, lint, test, migration và công cụ dựng app native trên máy phát triển. Nhãn "runtime" của Dependabot ở đây không có nghĩa là "chạy ở máy người dùng".
- Lượt retro bị bỏ vì máy ngủ; hai lần autopilot treo chưa rõ nguyên nhân; #1206 chưa được chạy bù.
- #1205 cần 3 vòng; #1127 đã 6 lỗi P1 trong hai vòng.
- Lô câu chữ đỏ CI 4 lần, lô thứ chín liên tiếp (S76).
- Ba PR vượt xa trần cỡ (#1203, #1211, #1205).
- `queue.md`: không có dòng nào ghi ngày 15.12. Ngày thứ mười autopilot không ghi.
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 16.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Gộp PR vá vào integration có đóng cảnh báo không | Dependabot quét nhánh nào | https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts (tải đủ, 200) | Trang ghi: "Dependabot scans your repository's default branch". Trang **không** ghi cảnh báo tự đóng lúc nào, cũng không nói gì về bản vá ở nhánh khác (chưa xác minh). **Áp dụng:** PR vá vào integration là bước một; số cảnh báo chỉ được đếm lại sau khi phát hành lên `main`. Bản phát hành thứ Sáu ghi thêm số cảnh báo trước và sau |
| Lượt hẹn giờ bị bỏ khi máy ngủ | Tác vụ hẹn giờ của Claude trên máy xử lý lượt lỡ thế nào | https://code.claude.com/docs/en/desktop-scheduled-tasks (tải đủ, 200) | Trang ghi: lượt chỉ chạy khi app mở và máy thức; máy ngủ qua giờ hẹn thì lượt bị bỏ; khi máy thức, app chạy bù **đúng một lượt** cho lần lỡ gần nhất trong 7 ngày. Có cài đặt "Keep computer awake" (gập máy vẫn ngủ). **Áp dụng:** đúng với lượt retro 15.12. Phần tự làm được: lượt chạy bù phải tự nhận ra mình chạy muộn và báo đúng ngày (S99). Bật giữ máy thức là cài đặt trên máy owner, xem mục 9 |
| Autopilot treo | Lượt hẹn giờ gặp hộp hỏi quyền thì sao | Cùng trang trên | Trang ghi lượt gặp hộp hỏi quyền thì **đứng chờ**; cách tránh là bấm "Run now" một lần sau khi tạo tác vụ và chọn "always allow" cho từng hộp; mỗi tác vụ có chế độ quyền riêng. Trang **không** ghi lượt đứng chờ có tự hết giờ không. **Áp dụng:** vẫn phải tìm đúng lệnh trước (S96), vì chưa chắc hai lần treo là do hỏi quyền |
| Lô câu chữ và nhánh đỏ CI; PR quá cỡ | — | Không tra mới | Vẫn là S76, S90, S91 |
| Merge queue cho repo tài khoản cá nhân | — | Hôm nay không tra lại | Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo |

## 8. Chống AI bị "rotten" — cập nhật 15.12

Hai điều mới:

- Câu phỏng đoán in sẵn trong báo động ("thường là đang chờ bấm cho phép") đã được chép thành nguyên nhân trong retro 14.12. Chữ do máy in sẵn không phải bằng chứng; chỗ nào chưa xem log của đúng lượt đó thì ghi "chưa xác minh".
- Một con số có thể không đổi dù việc đã làm: số cảnh báo đếm trên `main`, còn việc vá nằm ở integration. Trước khi dùng một con số làm thước đo, phải biết nó đo ở đâu.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Hai mục thuộc loại cài đặt trên máy owner, gửi phiên điều phối để đưa vào file việc chờ duyệt nếu thấy cần:

- **Giữ máy thức cho các lượt hẹn giờ** ("Keep computer awake" trong cài đặt app Claude). Khuyến nghị một dòng: bật, nếu máy vẫn cắm điện qua đêm; không thì dời lượt retro về giờ máy còn thức (ví dụ 22:30).
- **Chế độ quyền của tác vụ hẹn giờ** (mục cũ từ 14.12). Khuyến nghị một dòng: chưa đổi; chờ S96 tìm đúng lệnh.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Mười một ngày liền không có gì tới người dùng thật; số cảnh báo bảo mật chỉ giảm sau lần phát hành tới.
- #1152 còn nhãn chờ owner; cần Codex soát lại bản có công tắc.
- File luật (R12) đã qua hạn ghi trong file.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- Báo động #1206, #1146, #1157, #1141 cần chạy bù tác vụ hẹn giờ trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Nâng bản vá nhỏ cho sáu gói (thư viện điều hướng, cross-spawn, ws, vite, glob, Mako): 16 cảnh báo, có cái nghiêm trọng | mục 6, mục 7 | cả 5 "không" | AUTO | **Đã làm: PR #1220.** Test web 1061/1061, build, lint, typecheck xanh |
| — | 27 cảnh báo còn lại cần nâng bản lớn của gói con (tar, minimatch, glob, uuid; đều là công cụ dựng app native): thử ghim từng gói rồi chạy đồng bộ app native thật | mục 6 | cả 5 "không" | AUTO | Xếp hàng |
| — | Kế hoạch 7 tuần: mỗi line làm một việc thiếu AC tới **đủ AC** trước khi nhận việc khác; sửa 6 lỗi P1 của #1127 | mục 2 | cả 5 "không" | AUTO | Đang làm dở, 15 ngày đạt 0 |
| S100 | Danh sách ca bắt buộc cho mọi thứ ghi xuống máy (nhiều tab, mở lại app cùng phiên, xoá ở tab khác, đổi phiên), dùng chung cho phần nhớ của Lá và của chip, có test | mục 4 (#1205) | cả 5 "không" | AUTO | Mới |
| S99 | Lượt retro chạy bù tự nhận ra ngày cần báo (ngày của giờ hẹn, không phải ngày đang chạy) và lấy bản chụp đúng ngày đó | mục 3, mục 7 | cả 5 "không" | AUTO | Mới. Lần này làm tay |
| S98 | Không mở việc sửa sau lần hai cho cùng một phát hiện khi PR được review lại mà không đổi gì | mục 3 (#1197, #1202) | cả 5 "không" | AUTO | Mới |
| S96 | Tìm lệnh ở các lượt autopilot treo (14.12: 12:39, 21:39; 15.12: 10:48, 15:49) bằng log của đúng lượt; sửa chữ báo động để không khẳng định nguyên nhân (#1197) | mục 3, mục 8 | cả 5 "không" | AUTO | Chưa làm |
| S97 | Autopilot lượt đầu buổi sáng lấy mục trên cùng của hàng đợi retro; kiểm bằng máy tác vụ hẹn giờ có giờ chạy sau `lastStartAt` | retro 14.12 | cả 5 "không" | AUTO | Chưa làm |
| S90 + S76 | Trước mỗi lần đẩy, kể cả lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1200 (đỏ 4 lần), #1127 (đỏ 4 lần) | cả 5 "không" | AUTO | **S76 ngày thứ mười bốn chưa làm** |
| S91 (+S89), S92, S93, S95 | Lệnh mở PR đo cỡ; PR đỏ do máy mở được nhận trước; kiểm đầu vào phần rà G8; nguyên nhân lượt tick dài 13.12 | #1203, #1211; retro 11–13.12 | cả 5 "không" | AUTO | Chưa làm |
| — | #1152: xin Codex soát lại; cập nhật R12 trong file luật (chỉ ghi lại); sửa các lỗi P2 còn mở (#1199, #1201, #1204, #1210, #1213 và các việc cũ) | mục 3, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| — | Các việc còn mở của retro 30.11–14.12 | retro cũ | cả 5 "không" | AUTO | Còn mở |

Hôm nay mở một PR giải pháp (#1220, bảo vệ dữ liệu người dùng, không phải PR quy trình). Không mở PR quy trình mới: làn quy trình đang tạm dừng việc không khẩn cấp (R7). Các việc AUTO còn lại đã ghi vào hàng đợi autopilot theo thứ tự trên.

NEEDS OWNER: hai mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
