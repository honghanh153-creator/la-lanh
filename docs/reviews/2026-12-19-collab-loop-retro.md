# Nhìn lại vòng tự động Claude ⇄ Codex: 19.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 7 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/2 việc đã chọn đạt đủ tiêu chí; 3 PR chưa gắn việc (#1261, #1262, #1263), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 6 (chờ owner: #1152).
- Sự cố đang mở: 38 báo động `ops-alert` (mới nhất: #1264; còn lại như bản 18.12).
- Lượt Codex hôm nay: 14/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/94 đã chạy thật (đã merge, Codex duyệt), 12 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-19 khung retro, lấy lúc 23:36, integration 5988bab · snapshot d8d514334fb7

Dòng "Sự cố đang mở" được rút gọn; 38 là số dòng trong bản chụp. Các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-19.log`, `state/2026-12-19.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 7 | #1108, #1259, #1261, #1262, #1263, #1265, #1269 |
| PR đổi thứ người dùng sẽ thấy | 3 | #1108 (người có giờ sinh gần đúng được thêm góc đọc theo cung Mặt Trời, #701, một phần; AC5 chưa đạt); #1259 và #1269 (hai lô câu chữ Codex duyệt) |
| PR bảo vệ người dùng | 1 | #1262 (vite 6.4.6, vá 4 cảnh báo nghiêm trọng; chỉ đóng cảnh báo sau lần phát hành tới) |
| PR test và công cụ đo | 1 | #1265 (đếm người giả thực nhận bốn bó sinh viên, #1123 AC3) |
| PR tài liệu | 2 | #1261 (biên nhận bản 18.12), #1263 (retro 18.12) |
| Việc kế hoạch 7 tuần | bản chụp: chọn 2, đạt 0 | Plan của máy hôm nay **có** chọn việc có mã (#1123, #701), khác 18 ngày trước. Cả hai PR đã gộp nhưng việc chưa đủ tiêu chí (#701 còn AC5; #1123 còn AC khác). Ngày thứ mười chín đạt 0 |
| Lô câu chữ | 2 lô gộp | #1259 (lô 18.12) gộp 11:52; #1269 (lô 19.12) mở 12:06, gộp 22:58 sau 11 lượt CI đỏ |
| Việc mới được mở | 7 issue | 6 việc sửa sau (#1266, #1267, #1268, #1270, #1271, #1273) và 1 báo động (#1264). Tất cả còn mở |
| PR đang mở lúc 23:36 | 6 | 4 nháp bị giữ (#975, #981, #982, #1155); #1152 chờ owner; #1272 (sửa #1266) chờ kiểm từ 21:59 |
| **Hàng chờ trống** | **90 phút** | Theo `collab-turn --report`. Hôm qua 415 phút, hôm kia 564 phút |

Codex (vòng tự động): 10 lượt review trên 7 PR (#1262, #1263, #1269 mỗi PR hai lượt vì có commit mới sau lượt đầu; bốn PR còn lại một lượt) và 1 lượt chấm lô câu chữ. Máy ghi 14 lượt; 3 lượt còn lại không tách hết được từ file trạng thái (trong ngày có 1 lượt soát đêm và 1 lượt người giả).

Lỗi theo mức: **không có P0, không có P1. P2: 6 issue, 4 nguyên nhân khác nhau**: bộ đo có thể báo đạt khi lượt đi Daily hỏng hết (#1266, đang sửa ở #1272); thiếu link bình luận Plan cho PR mức M (#1267 cho #1108; #1268, #1271, #1273 cho hai lô câu chữ); sổ tay phát hành còn ghi bản chạy thật cũ (#1270).

Cả 7 PR được Codex đồng ý ngay lượt đầu. Không lượt nào bị yêu cầu sửa.

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 22 cao, 9 vừa), không đổi so với hôm qua. Bản vá vite (#1262) đã vào integration; 4 cảnh báo nghiêm trọng chỉ đóng khi bản này lên `main`.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Lô câu chữ #1269 | Gần 11 giờ từ lúc mở tới lúc gộp; 11 lượt CI đỏ (toàn bộ CI đỏ trong ngày) | Hai nguyên nhân, cả hai do autopilot ghi trên PR: (1) ba mục `situation.pair` khi được duyệt làm đỏ máy đo rõ nội dung (câu rào đón, câu quá dài, câu không bám ngày); (2) lô duyệt nhãn "Quay lại" nhưng cờ đã duyệt trong mã web còn tắt nên hai test đỏ. Lô vẫn không chạy lệnh kiểm của CI trước khi mở PR | Chưa. **S76 ngày thứ mười tám.** Ghi chú đóng #1222 đã báo trước ba mục làm đỏ sẽ quay lại ở lô sau; chưa đối chiếu từng mục ở (1) có đúng là ba mục đó không |
| Ba issue cho cùng một góp ý | #1268, #1271, #1273 | Lô câu chữ tự ghi "Mức: M" trong thân PR nhưng không có link bình luận Plan mà mức M đòi (quy trình §7.2). Codex nêu lại ở mỗi lượt review, và máy mở issue mới cho mỗi lượt, kể cả khi #1273 ghi rõ "đã theo dõi ở #1271" | Chưa. Giải pháp S105 và S106 (mới) |
| "pnpm check" chạy quá 30 phút | 1 lần (#1264, bắt đầu 23:11 ngày 18.12, bị dừng khi hết giờ) | **Chưa xác minh.** Chưa đọc log của đúng lượt nên chưa biết bước nào chậm | Chưa. Không lặp lại trong ngày 19.12 |
| #1272 chờ kiểm | Mở 21:59, tới 23:36 chưa có biên nhận author check | Máy qua giờ mở việc mới; PR sẽ được kiểm sáng 20.12 | Chờ |
| Sổ tay phát hành lệch | — | Biên nhận 18.12 ghi bản chạy thật và bản quay lại mới, nhưng `hetzner-supabase-release-runbook.md` còn ghi bản 04.12. Người làm theo sổ tay khi cần quay lại sẽ chọn bản cũ hơn (#1270) | Chưa. Gửi phiên phát hành (phiên này giữ lịch sử phát hành) |
| #1152 | Mở 12.12, không đổi từ 15.12 | Còn nhãn chờ owner; chưa có lượt Codex soát lại | Chưa, ngày thứ bảy |
| Mười một lời hứa quá hạn | Không đổi | Không ai nhận | Chưa. Ngày thứ mười lăm |

CI: 11 lượt đỏ (đều của nhánh lô câu chữ #1269), 36 lượt bị huỷ, 35 xanh, 2 đang chạy lúc đếm. Hôm qua: 9 đỏ, 37 huỷ, 36 xanh.

Autopilot: hôm nay **không có** báo động treo hay lỡ lượt mới (hôm qua 3 treo, 1 lỡ). Hai lượt 12:48 và 13:48 có ghi chẩn đoán trên #1269.

## 4. PR cần từ 3 vòng review

Không có. PR nhiều lượt nhất là hai lượt, và lượt hai chỉ là soát lại commit mới, đều được đồng ý.

Ghi chú về cỡ: #1265 thêm 2965 dòng (chủ yếu dữ liệu đo), #1108 thêm 951 dòng trong 6 file. Lệnh mở PR vẫn chưa đo cỡ (S91). #1265 gộp mà không có nhãn `area:` (S101, ngày thứ tư).

## 5. Điều tốt, có bằng chứng

- Máy rảnh ít hơn hẳn: 90 phút, so với 415 và 564 phút hai ngày trước.
- Plan của máy lần đầu sau 18 ngày chọn việc có mã (#1123, #701), nên bản chụp ghi "đã chọn 2".
- Cả 7 PR được đồng ý ngay lượt đầu; không P0, không P1.
- Bản vá 4 cảnh báo nghiêm trọng (#1262) vào integration trong chưa đầy 11 giờ kể từ lúc mở.
- Việc sửa sau #1266 có PR ngay trong ngày (#1272).
- Không có lượt autopilot treo hay lỡ mới. Lượt retro và bản chụp đúng giờ. Lượt Codex 14/80.
- Biên nhận bản phát hành 18.12 (#1261) đã được review và gộp.

## 6. Điều chưa tốt

- Việc đạt tiêu chí vẫn 0, ngày thứ mười chín. Hai việc được chọn đều có PR gộp nhưng còn AC chưa xong; không việc nào được đối chiếu AC để đóng.
- Lô câu chữ đỏ CI ngày thứ tư liền, . S76 chưa ai làm.
- 6 issue sửa sau mở trong ngày, không cái nào đóng; 3 trong số đó là một góp ý lặp lại.
- Sổ tay phát hành ghi sai bản chạy thật hiện tại (#1270). Đây là rủi ro thật khi cần quay lại gấp.
- S102 (mở việc tiếp cho việc còn AC) vẫn chưa làm; ghi chú plan vẫn liệt kê #1122, #1121, #1120, #1119, #1118 "cần mở việc tiếp".
- `collab-turn --report` vẫn in trần 1 cho làn kế hoạch, ngày thứ mười sau luật 3 line (R7).
- File luật còn ghi quyền hotfix (R12) "tới hết 13.12"; chưa có PR cập nhật.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10).

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 19.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Ba issue cho cùng một góp ý | Tìm issue đang mở theo nhãn và chữ trong thân trước khi mở cái mới | https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests (tải đủ, 200) | Trang có ghi `in:body`, `is:open`, `label:`. Trang **không ghi** việc tìm có khớp chữ nằm trong chú thích HTML hay không; dấu `fix-forward pr=N` của máy nằm trong chú thích HTML. **Áp dụng (S105):** không dựa vào tìm kiếm; liệt kê issue mở có nhãn `fix-forward` rồi so dấu trong thân bằng mã. Nếu đã có issue mở cho cùng PR thì ghi thêm bình luận vào issue đó và dùng lại link |
| "pnpm check" quá 30 phút | Cách đặt giới hạn thời gian cho từng bước | https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions (tải được, 200; trang dài, đọc qua bản tóm tắt chứ không đọc nguyên văn) | Có giới hạn theo job và theo từng bước (`timeout-minutes`); mặc định của job được tóm tắt là 360 phút, **chưa đối chiếu nguyên văn**. Máy của mình đã có giới hạn 30 phút và dừng cả cây tiến trình (đúng như #1264 ghi). **Áp dụng:** không đổi gì; việc còn thiếu là giữ log của lượt bị dừng để biết bước nào chậm (gộp vào S96) |
| Lô câu chữ ghi "Mức: M" mà không có Plan | — | Không tra mới; đọc `scripts/codex-copy-review.mjs` dòng 167 và quy trình §7.2 | Câu "Mức: M" là chữ cứng trong mã tạo thân PR. Đổi mức hay miễn Plan cho lô máy là đổi luật quy trình, không tự làm. **Áp dụng (S106):** cách không đổi luật là để lô tự đăng một bình luận Plan trên issue việc của lô (ba cách: duyệt hết, duyệt từng mục, giữ lại) rồi dẫn link trong thân PR |
| Sổ tay phát hành lệch biên nhận | — | Không tra mới | Lỗi của bước làm trong repo: biên nhận và sổ tay là hai file, không có kiểm tra khớp nhau. **Áp dụng (S107):** test so mã bản chạy thật trong sổ tay với biên nhận mới nhất |
| Lô câu chữ đỏ CI; merge queue; autopilot treo | — | Không tra mới | Như các ngày trước; merge queue vẫn chưa xác minh, là cài đặt repo |

## 8. Chống AI bị "rotten" — cập nhật 19.12

Một điều mới:

- Máy mở issue mới cho một góp ý nó vừa tự ghi là "đã theo dõi ở issue kia" (#1273 và #1271). Số issue mở tăng mà việc không tăng, và người đọc sau sẽ đếm thành ba lỗi. Trước khi ghi nhận một lỗi, phải kiểm lỗi đó đã có chỗ ghi chưa; đếm lỗi theo nguyên nhân, không theo số issue.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục cài đặt trên máy owner, không đổi, không hỏi lại:

- **Chế độ quyền của tác vụ hẹn giờ.** Khuyến nghị một dòng: chưa đổi; hôm nay không có lượt treo mới, tiếp tục theo dõi (S96).

Gửi phiên điều phối để biết, không phải câu hỏi:

- Sổ tay phát hành còn ghi bản chạy thật và bản quay lại của 04.12 (#1270); cần phiên phát hành cập nhật.
- 35 cảnh báo bảo mật còn mở; bản vá 4 cái nghiêm trọng đã ở integration, chờ lần phát hành tới.
- Việc đạt tiêu chí 0 ngày thứ mười chín; #701 và #1123 cần đối chiếu AC.
- #1152 còn nhãn chờ owner; cần Codex soát lại.
- File luật (R12) đã qua hạn ghi trong file.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học).
- 38 báo động cũ còn mở cần chạy bù hoặc đóng trên máy.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S107 | Cập nhật mục "bản chạy thật hiện tại" của sổ tay phát hành theo biên nhận 18.12 (#1270); thêm test so hai file | mục 3, mục 7 | cả 5 "không" (chỉ ghi lại sự thật đã có biên nhận) | AUTO | Chưa làm; gửi phiên phát hành |
| S90 + S76 | Lô câu chữ chạy lệnh kiểm nội dung và test web của CI trước khi mở PR; nhớ các mục đã làm đỏ lô trước | mục 3 (#1269: 11 lượt đỏ) | cả 5 "không" | AUTO | **S76 ngày thứ mười tám chưa làm.** Đầu hàng đợi |
| — | Đối chiếu AC của #701, #1123 (và #1120, #1117, #712) để việc được ghi đủ tiêu chí | mục 2 | cả 5 "không" | AUTO | Chưa làm; 19 ngày đạt 0 |
| S102 | Mở việc tiếp cho việc kế hoạch còn AC (#1122, #1121, #1120, #1119, #1118) | retro 17–18.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba |
| S105 | Máy review không mở issue sửa sau mới khi PR đó đã có issue đang mở: ghi bình luận vào issue cũ, dùng lại link | mục 7 | cả 5 "không" | AUTO | Mới |
| S106 | Lô câu chữ tự đăng bình luận Plan và dẫn link trong thân PR | mục 7 | cả 5 "không" | AUTO | Mới. Đổi mức của lô thì là đổi luật, không tự làm |
| S96 | Giữ log của lượt bị dừng vì quá giờ (#1264) và của các lượt autopilot treo 18.12 | mục 3, mục 7 | cả 5 "không" | AUTO | Chưa làm |
| S101 | PR do máy mở tự gắn nhãn `area:` (#1265 gộp không có nhãn) | retro 16–18.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ tư |
| S103, S100, S99, S91 (+S89), S97, S98, S92, S93, S95 | Như retro 16–18.12 | retro 11–18.12 | cả 5 "không" | AUTO | Chưa làm |
| — | 31 cảnh báo còn lại sau #1262; #1152 xin Codex soát lại; cập nhật R12 trong file luật (chỉ ghi lại); P2 còn mở (#1267, #1268, #1270, #1271, #1273, #1257, #1240, #1225, #1204); đóng #1249; `collab-turn --report` in đúng trần 3 line | mục 3, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Làm phần còn thiếu của mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do, nói thẳng: mọi giải pháp còn lại đều là sửa máy hoặc tài liệu vận hành, thuộc làn quy trình, mà R7 ghi làn này tạm dừng mở việc mới không khẩn cấp; không có việc an toàn nào mới như #1262 hôm qua. S107 gần với an toàn nhất nhưng sổ tay phát hành do phiên phát hành giữ. Tất cả đã ghi vào hàng đợi autopilot theo thứ tự trên.

NEEDS OWNER: một mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
