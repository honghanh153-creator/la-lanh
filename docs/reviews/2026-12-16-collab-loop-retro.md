# Nhìn lại vòng tự động Claude ⇄ Codex: 16.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

**Bản chụp khung retro của hôm nay bị cũ.** Lượt chạy bù sáng nay (retro 15.12, chạy lúc 07:13 ngày 16.12) đã gọi lệnh bản chụp trước khi biết mình chạy muộn. Mỗi khung chỉ được ghi một lần, nên khung retro 16.12 giữ số của 07:13 sáng. Bản đó chép nguyên ở dưới; ngay sau là bản chụp khung 22:00, cũng là bản chính thức, gần cuối ngày hơn. Không sửa, không xoá bản chụp nào.

Bản chụp khung retro (lấy 07:13, cũ):

- Đã gộp vào integration hôm nay: 0 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: chưa đo được (chưa đọc được trạng thái ngày).
- PR đang mở: 9 (chờ owner: #1152).
- Sự cố đang mở: 33 báo động `ops-alert` (gần nhất: #1206, #1157, #1146, #1141, #1042, #1041; còn lại như bản 15.12).
- Lượt Codex hôm nay: chưa đo được (chưa có trạng thái ngày).
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-16 khung retro, lấy lúc 07:13, integration 9318d08 · snapshot 33c2023a854b

Bản chụp khung 22:00 (dùng làm số trong ngày):

- Đã gộp vào integration hôm nay: 9 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/3 việc đã chọn đạt đủ tiêu chí; 2 PR chưa gắn việc (#1220, #1221), không tính.
- Việc kế hoạch 7 tuần: đã chọn 3 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 11 (chờ owner: #1152).
- Sự cố đang mở: 36 báo động `ops-alert` (mới trong ngày: #1233, #1217, #1216; còn lại như trên).
- Lượt Codex hôm nay: 18/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-16 khung 22, lấy lúc 22:05, integration 4dc73f1 · snapshot eac8255fb474

Dòng "Sự cố đang mở" được rút gọn ở cả hai bản; con số 33 và 36 là số dòng trong bản chụp. Các dòng khác chép nguyên.

Sau 22:05 có thêm việc xảy ra (hai PR gộp, năm lượt Codex). Các số "tới 23:35" ở những mục dưới lấy từ: `logs/tick-2026-12-16.log`, `state/2026-12-16.json` (đọc 23:32), `collab-turn --report`, `gh pr list`, các file kết luận Codex trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot đang mở. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới từ bản 04.12. Ngày thứ mười hai liền |
| PR đã gộp tới 23:35 | 11 | Bản chụp 22:05 ghi 9; sau đó thêm #1127 (22:23) và #1234 (22:48) |
| PR người dùng sẽ thấy ngay khi phát hành | **0** | Không PR nào hôm nay đổi thứ người dùng nhìn thấy |
| PR bảo vệ dữ liệu người dùng | 1 | #1220 (bản vá cho sáu gói, 16 cảnh báo bảo mật) |
| PR tính năng kế hoạch 7 tuần, còn sau cờ tắt | 1 | #1127 (Góc Tiền bạc API, #711), gộp sau sáu ngày |
| PR test, đo và bằng chứng | 6 | #1214 (#692), #1215 (#1122), #1223, #1227 (#1199), #1230 (#1213), #1231 (#1229) |
| PR tài liệu | 3 | #1221 (retro 15.12), #1226 (tổng kết tuần 1, #698), #1234 (#1210) |
| Câu chữ mới tới người dùng thật | **0** | Lô câu chữ 16.12 (#1222) còn mở, CI đỏ |
| Việc kế hoạch 7 tuần | chọn 3 (#692, #1122, #711), đạt 0 (số máy lúc 22:05) | Ngày thứ mười sáu đạt 0. Cả ba việc đã có PR gộp trong ngày; máy chưa ghi việc nào đủ tiêu chí |
| Việc mới được mở | 10 issue | 2 việc sửa sau (#1225, #1229), 8 báo động (4 đã đóng; #1216, #1217, #1233, #1236 còn mở) |
| PR đang mở lúc 23:35 | **9** | 5 nháp bị giữ (#975, #981, #982, #1108, #1155); #1152 chờ owner; #1222 và #1228 đỏ CI chờ sửa; #1235 đã được đồng ý, chờ gộp |
| Hàng chờ trống | 0 phút | Theo `collab-turn --report` |

Việc sửa sau từ hôm qua được làm trong ngày: #1199 (ở #1227), #1213 (ở #1230), #1210 (ở #1234), #1229 (ở #1231, mở và đóng cùng ngày).

Báo cáo `collab-turn --report` vẫn in trần 1 cho làn kế hoạch ("đang làm 1/1, chờ review 1/1"), ngày thứ bảy sau luật 3 line.

Codex (vòng tự động): 19 lượt review trên 11 PR (#1127 bốn lượt; #1223, #1226, #1231, #1234 hai lượt). Máy ghi 23 lượt lúc 23:32; 4 lượt còn lại gồm chấm lô câu chữ và soát đêm, không tách hết được từ log.

Lỗi theo mức: **không có P0. P1: 5 lượt nêu, 3 lỗi khác nhau**, đều ở #1127 và đều chặn gộp (2 lỗi lúc 07:53, đúng 2 lỗi ấy nêu lại lúc 15:03, 1 lỗi mới lúc 20:08; đồng ý lúc 22:11). **P2: 3**, không chặn gộp: 1 ở #1221 (thành #1225, còn mở), 2 ở #1215 (thành #1229, đã sửa ở #1231). P3: 1 ở #1226, nêu hai lần.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Máy ngủ qua đêm | Tick ngừng 22:55 (15.12) tới 07:18, 503 phút | Log tick ghi: Mac ngủ 22:58–07:11. Lượt retro 15.12 và lượt kiểm server 04:20 bị lỡ (#1217, #1216) | Lượt retro đã chạy bù 07:13. Giữ máy thức là cài đặt trên máy owner (mục 9) |
| Bản chụp khung retro hôm nay bị cũ | Cả ngày | Lượt chạy bù gọi lệnh bản chụp cho "hôm nay" trước; khung ghi một lần | Chưa. Thêm vào S99 |
| #1127 (Góc Tiền bạc API) | 4 lượt Codex trong ngày (3 có đăng kết luận lên PR), 5 kết luận tính từ 15.12; mở 10.12, gộp 22:23 ngày 16.12; CI đỏ 2 lần | Xem mục 4 | Đã gộp |
| Hai lỗi P1 của #1127 nêu lại y nguyên | 07:53 và 15:03, cách hơn 7 giờ | Bản sửa giữa hai lượt chưa đóng được hai lỗi. **Chưa xác minh** vì sao: chưa đọc từng commit giữa hai head | Lượt 20:08 hai lỗi này hết |
| Lô câu chữ 16.12 (#1222) | CI đỏ 4 lần; mở 08:16, còn mở | Lô thứ mười liên tiếp đỏ cùng kiểu | S76 chưa làm, ngày thứ mười lăm |
| Autopilot lỡ lượt 17:37 | Báo động #1233 lúc 18:29, còn mở | **Chưa xác minh nguyên nhân.** Lượt xong trước đó 16:55; lượt 22:48 chạy và xong 22:54 | Chưa. S96 |
| PR thiếu nhãn nhóm | 3 báo động (#1224, #1232 đã đóng; #1236 cho #1235 còn mở) | PR sửa sau do máy mở không gắn nhãn `area:` lúc tạo | Chưa. Thành S101 |
| #1228 | CI đỏ, mở 14:05, chưa sửa | Chờ lượt sửa | Chưa |
| #1152 | Mở 12.12, chưa gộp | Còn nhãn chờ owner; chưa có lượt Codex soát lại | Chưa, ngày thứ tư |
| Mười một lời hứa quá hạn | Không đổi | Không ai nhận | Chưa. Ngày thứ mười hai |
| GitHub lỗi mạng | 1 dòng trong log tick | Phía GitHub | Tick sau tự chạy lại |

CI: 11 lượt đỏ (4 của lô câu chữ, 2 của nhánh #1127, 1 mỗi nhánh của #1215, #1228, #1231, #1214, và 1 trên `main`), 93 lượt bị huỷ, 94 xanh. Hôm qua: 13 đỏ, 74 huỷ, 85 xanh. Lượt đỏ trên `main` chưa được xem là của workflow nào (chưa xác minh).

## 4. PR cần từ 3 vòng review

**#1127** (Góc Tiền bạc API, cờ tắt): 5 vòng (2 ngày 15.12, 3 ngày 16.12, chưa kể lượt 07:53 không đăng kết luận lên PR), 4 lần yêu cầu sửa.

- Các lỗi P1 hôm nay đều quanh một chỗ: giữ sự đồng ý của người dùng cho tới khi câu trả lời gửi xong, kể cả khi hết giờ hoặc khi hai việc xảy ra cùng lúc; và không xoá nhầm bài đọc của một lượt còn sống.
- Gốc rễ: PR mức L quá cỡ nhiều lần, 49 file, 6309 dòng thêm, 45 commit, mở sáu ngày. Đường rút đồng ý chạy cùng lúc với việc tạo bài đọc không có danh sách ca bắt buộc từ đầu, nên mỗi vòng Codex tìm thêm một kẽ hở bằng cách đọc code. Cùng kiểu với #1205 hôm qua (thiếu ca nhiều tab).
- Điều tốt: tính năng nằm sau cờ tắt và đóng kín khi lỗi; không lỗi P1 nào vào integration.

Ghi chú về cỡ: #1214 có 21 file, 4240 dòng thêm (phần lớn là số liệu người giả). Trần là khoảng 15 file / 400 dòng code. Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- Không có P0. Mọi lỗi P1 bị chặn trước khi gộp. Mọi PR gộp có đồng ý đúng head.
- #1127 gộp được sau sáu ngày. PR mở lâu nhất trong vòng không còn.
- PR vá bảo mật #1220 (mở trong lượt retro sáng) được đồng ý ngay lượt đầu và gộp trong ba giờ rưỡi.
- Bốn việc sửa sau được làm ngay trong ngày (#1199, #1210, #1213, #1229).
- Máy kiểm "không lộ dữ liệu" nay đi qua chip "Mình đang…" (#1215), và được siết thêm theo góp ý Codex (#1231).
- Lượt retro hôm nay chạy đúng giờ.
- Lượt Codex 23/80, không lỗi liên tiếp.

## 6. Điều chưa tốt

- **Người dùng thật chưa nhận gì, ngày thứ mười hai.** Hôm nay cũng không có PR nào đổi thứ người dùng thấy.
- Việc đạt tiêu chí 0/3, ngày thứ mười sáu.
- **Cảnh báo Dependabot đang mở vẫn 43 (1 nghiêm trọng, 28 cao, 14 vừa)**, đúng như dự báo hôm qua: #1220 đã gộp vào integration nhưng GitHub đếm trên `main`. Số này chỉ giảm sau lần phát hành tới.
- Số chính thức của khung retro bị cũ (mục 1).
- #1127 cần 5 vòng; hai lỗi P1 nêu lại y nguyên sau 7 giờ.
- Lô câu chữ đỏ CI 4 lần, lô thứ mười liên tiếp (S76); lô hôm nay chưa gộp.
- 93 lượt CI bị huỷ (hôm qua 74).
- Ba báo động PR thiếu nhãn nhóm trong một ngày.
- `queue.md`: autopilot không ghi dòng nào cho các lượt ngày 16.12 (chỉ có mục retro ghi 07:40). Ngày thứ mười một.
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật.

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 16.12, đều tải đủ, 200) | Kết quả và cách áp dụng |
|---|---|---|---|
| PR quá cỡ cần nhiều vòng (#1127) | GitHub khuyên gì về cỡ PR | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes | Trang có mục "Write small pull requests", ghi PR nhỏ, tập trung thì dễ review và an toàn hơn khi gộp; thay đổi lớn nên chia thành nhiều PR, mỗi PR một mục đích. **Áp dụng:** đúng với trần 15 file / 400 dòng đã có; thiếu là chỗ đo. Vẫn là S91 (lệnh mở PR đo cỡ), không thêm luật |
| 93 lượt CI bị huỷ | `cancel-in-progress` làm gì | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | Trang ghi: với `cancel-in-progress: true`, lượt mới trong cùng nhóm huỷ lượt đang chạy. Trang **không** ghi lượt bị huỷ có tính là hỏng không (chưa xác minh). **Áp dụng:** lượt huỷ là hành vi đúng thiết kế khi nhánh được đẩy hoặc đồng bộ nhiều lần; con số cần giảm là số lần đồng bộ nhánh, không phải số lượt huỷ. Giữ việc "gom các lần đồng bộ nhánh" trong hàng đợi |
| Merge queue cho repo tài khoản cá nhân | Trang quản lý merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | Trang **không ghi** loại tài khoản, loại repo hay gói nào dùng được; chỉ ghi quản trị repo bật qua luật bảo vệ nhánh. Vẫn **chưa xác minh**. Không áp dụng; là cài đặt repo |
| Bản chụp bị cũ; autopilot lỡ lượt; nhãn nhóm | — | Không tra mới | Lỗi của script trên máy, không phải chuyện GitHub. Nguồn về tác vụ hẹn giờ đã tra hôm qua, không đổi |

## 8. Chống AI bị "rotten" — cập nhật 16.12

Một điều mới:

- Một cơ chế chống gian lận (bản chụp ghi một lần, không ghi đè) có thể tự khoá một con số sai: lượt chạy lệch giờ ghi trước, lượt đúng giờ phải chép lại số cũ. Khi "số chính thức" có giờ lấy cách xa giờ báo cáo, phải nói rõ và đưa bản chính thức gần nhất bên cạnh, không lặng lẽ đếm lại và cũng không chép số cũ như thể còn đúng.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Hai mục cài đặt trên máy owner từ hôm qua, không đổi, không hỏi lại:

- **Giữ máy thức cho các lượt hẹn giờ.** Khuyến nghị một dòng: bật nếu máy cắm điện qua đêm. Đêm 15.12 máy ngủ 22:58–07:11 và lỡ hai lượt.
- **Chế độ quyền của tác vụ hẹn giờ.** Khuyến nghị một dòng: chưa đổi; chờ S96.

Gửi phiên điều phối để biết, không phải câu hỏi:

- Mười hai ngày liền không có gì tới người dùng thật; 43 cảnh báo bảo mật chỉ giảm sau lần phát hành tới.
- #1152 còn nhãn chờ owner; cần Codex soát lại bản có công tắc.
- File luật (R12) đã qua hạn ghi trong file.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- Báo động #1233, #1216, #1217, #1206, #1146, #1157, #1141 cần chạy bù hoặc đóng trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Kế hoạch 7 tuần: ba việc hôm nay đã có PR gộp (#692, #1122, #711) được đối chiếu AC và ghi đủ tiêu chí, hoặc mở việc tiếp cho AC còn thiếu; mỗi line làm một việc tới **đủ AC** | mục 2 | cả 5 "không" | AUTO | Đang làm dở, 16 ngày đạt 0 |
| — | 27 cảnh báo còn lại cần nâng bản lớn của gói con (công cụ dựng app native): thử ghim từng gói rồi chạy đồng bộ app native thật | retro 15.12 | cả 5 "không" | AUTO | Xếp hàng. Không làm trong lượt này: cần chạy thử dài, lượt bắt đầu sau giờ mở việc mới |
| S100 | Danh sách ca bắt buộc cho thứ ghi xuống máy; **mở rộng:** thêm danh sách ca cho đường rút đồng ý chạy cùng lúc với việc đang xử lý (hết giờ, gửi dở, hai việc cùng lúc) | mục 4 (#1205, #1127) | cả 5 "không" | AUTO | Chưa làm |
| S99 | Lượt retro chạy bù tự nhận ra ngày cần báo; **mở rộng:** lượt chạy bù không được ghi khung retro của ngày đang chạy | mục 1, mục 8 | cả 5 "không" | AUTO | Chưa làm |
| S101 | PR sửa sau do máy mở tự gắn nhãn `area:` theo PR gốc | mục 3 (#1224, #1232, #1236) | cả 5 "không" | AUTO | Mới |
| S90 + S76 | Trước mỗi lần đẩy, kể cả lô câu chữ, chạy đúng lệnh kiểm đầy đủ của CI trên máy | #1222 (đỏ 4 lần) | cả 5 "không" | AUTO | **S76 ngày thứ mười lăm chưa làm** |
| S96 | Tìm lệnh ở các lượt autopilot treo hoặc lỡ (thêm 16.12 17:37) bằng log của đúng lượt; sửa chữ báo động | mục 3 | cả 5 "không" | AUTO | Chưa làm |
| S91 (+S89) | Lệnh mở PR đo cỡ | mục 4, mục 7 | cả 5 "không" | AUTO | Chưa làm |
| S97, S98, S92, S93, S95 | Như retro 15.12 | retro 11–15.12 | cả 5 "không" | AUTO | Chưa làm |
| — | #1152: xin Codex soát lại; cập nhật R12 trong file luật (chỉ ghi lại); sửa #1222, #1228; P2 còn mở (#1225, #1201, #1204 và các việc cũ); gom các lần đồng bộ nhánh | mục 3, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

Hôm nay **không mở PR giải pháp nào**. Lý do: các việc AUTO còn lại hoặc là việc quy trình (làn quy trình đang đầy 1/1 và tạm dừng việc không khẩn cấp, R7), hoặc cần chạy thử dài (27 cảnh báo), và lượt này bắt đầu 23:36, sau giờ mở việc mới (R9). Tất cả đã ghi vào hàng đợi autopilot theo thứ tự trên.

NEEDS OWNER: hai mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
