# Nhìn lại vòng tự động Claude ⇄ Codex: 20.12.2026

Tác giả: Claude (lượt retro tự động 23:35, chạy đúng giờ). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 18 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#1298), không tính.
- Việc kế hoạch 7 tuần: đã chọn 4 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 17.
- Sự cố đang mở: #1264 [ops-alert] tác vụ hẹn giờ bị treo (từ 19/12 00:02); #917 [ops-alert] Claude dùng nhanh hơn nhịp tuần (từ 24/11 10:54).
- Lượt Codex hôm nay: 31/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/99 đã chạy thật (đã merge, Codex duyệt), 17 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **11 quá hạn** (L102, L103, L104, L105, L106, L107, L108, L109, L110, L111, L89).

Nguồn: bản chụp 2026-12-20 khung retro, lấy lúc 23:36, integration a2b3b83 · snapshot 3ba309f4ee1b

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-20.log`, `state/2026-12-20.json`, `collab-turn --report`, `gh pr list`, kết luận Codex trên các PR trong ngày, danh sách lượt CI và issue mở trong ngày, `queue.md` của autopilot, `git log origin/main`, danh sách cảnh báo Dependabot. Đây là số phụ, không thay bản chụp.

## 2. Kết quả trong ngày

Hôm nay là ngày đầu chạy 9 line song song (R7, lệnh 19.12) và chạy qua đêm (R9, lệnh 20.12).

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | 0 | `main` vẫn ở bản tuần 18.12 (#1260). Không việc nào của hôm nay lên bản chạy thật |
| PR đã gộp vào integration | 18 | Hôm qua 7 |
| PR đổi thứ người dùng sẽ thấy | 7 | #1152 và #1309 (khi giờ sinh không đủ chắc: có bài thay thế và dòng lý do trên màn Hôm nay, #1117 AC2); #1288, #1290, #1291, #1292, #1296 (câu chữ; phần lớn còn ở trạng thái chờ duyệt nên chưa tới người dùng) |
| PR test | 2 | #1272 (sửa bộ đo, #1266), #1298 (test lối lui của thẻ làm ca, #1119) |
| PR sửa máy của vòng tự động | 5 | #1304, #1308, #1311, #1324, #1327 |
| PR tài liệu | 4 | #1274 (retro 19.12), #1279 (US-29), #1282 (US-30), #1285 (file luật: R7, R9, R12) |
| Việc kế hoạch 7 tuần | bản chụp: chọn 4, đạt 0 | Ngày thứ hai mươi đạt 0. PR của #1117, #1275, #1276, #1119 đã gộp nhưng chưa việc nào được đối chiếu đủ AC |
| Việc mới được mở | 19 issue | 9 việc sửa sau, 2 báo động thiếu nhãn (đã tự đóng), 5 việc quy trình (#1284, #1293, #1294, #1295, #1300), 3 việc kế hoạch (#1286, #1316, #1317) |
| PR đang mở lúc 23:36 | 17 | 4 nháp tạm dừng; 13 đang chờ kiểm hoặc chờ PR khác cùng file |
| Báo động cũ | 38 đã đóng | Còn mở 2 (#1264, #917). Hôm qua 38 mở |
| **Hàng chờ trống** | **0 phút** | Hôm qua 90 phút. Giờ máy đang đầy: "chờ review 8/3" |

Codex (vòng tự động): 27 lượt review trên 21 PR, 1 lượt chấm lô câu chữ, 1 lượt soát đêm, 1 lượt người giả. Máy ghi 31; 1 lượt không tách được từ file trạng thái.

Lỗi theo mức: **không có P0. P1: 7** (1 ở #1287, 4 rồi 2 ở #1325; cả hai PR chưa gộp). **P2: 9 issue sửa sau, 14 mục**. Codex yêu cầu sửa 4 lượt: #1287 (1), #1308 (1, đã sửa và gộp), #1325 (2, còn mở).

Cảnh báo Dependabot đang mở: **35** (4 nghiêm trọng, 22 cao, 9 vừa), không đổi. Bản vá 4 cái nghiêm trọng vẫn chờ lần phát hành tới.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Máy hết bộ nhớ và khởi động lại | 03:34 → 05:54 không có lượt nào chạy (140 phút theo log) | #1300: dịch vụ theo dõi tệp của macOS chiếm 25,7 GB, có 198 worktree, một tiến trình git lớn tới gần 30 GB. Lệnh git cụ thể **chưa xác định được** | Một phần. #1308 (máy canh số worktree, bộ nhớ, tiến trình git) đã gộp. Công cụ dọn worktree #1325 bị Codex yêu cầu sửa hai lượt, còn mở. Số worktree hiện 51 |
| PR đứng chờ kiểm đêm 19–20.12 | Khoảng 1 giờ rưỡi chỉ 2 PR được kiểm; 8 PR chờ | #1294: lệnh kiểm chạy tay của các line mặc định chạy trên máy, giữ khóa và chặn vòng tự động | Rồi, #1304 gộp 10:29. #1293 (lượt kiểm bị bỏ đói khi nhiều line chạy test nặng) còn mở |
| #1287 nằm với yêu cầu sửa | 11:31 → 21:20, gần 10 giờ | Nhãn ghi "chờ PR khác" trong khi kết luận Codex là yêu cầu sửa (1 P1). Phiên của line L2 và L3 bị app tự lưu trữ sau khi PR gộp nên không nhận tin. #1308 và #1309 cũng nằm 2 giờ với nhãn "cần sửa" | Chưa. #1328 (máy canh line đứng, đọc kết luận thay vì nhãn) đang mở, chờ #1325 cùng file |
| Nhiều PR sửa cùng file câu chữ | #1296 13,9 giờ, #1292 13,8 giờ, #1291 10,7 giờ từ mở tới gộp | 6 PR cùng sửa `copy_registry.json`; mỗi cái gộp xong thì các cái còn lại phải đồng bộ và kiểm lại (#1295) | Chưa. #1295 mới là thiết kế |
| Lô câu chữ #1302 | Mở 08:02, 6 lượt CI đỏ, tới 23:36 chưa gộp | Bước đỏ là lượt kiểm toàn bộ; test nào đỏ **chưa xác minh** (log không in dòng lỗi ở chỗ đã đọc). Giờ đang chờ #1318 cùng file | Chưa. **S76 ngày thứ mười chín** |
| #1327 | 5 lượt CI đỏ trong 35 phút | Nhóm test "rules hook" đỏ (có test giới hạn 10.000 ký tự của bảng luật). Đã xanh trước khi gộp. Nguyên nhân gốc chưa đọc kỹ | Rồi (trong chính PR) |
| #1291 | 4 lượt CI đỏ | Chưa xác minh test nào đỏ | Đã xanh và gộp |
| Hai issue cho cùng một góp ý | #1305 và #1307 (cùng PR #1304, cùng 2 mục) | Như 19.12: mỗi lượt review mở một issue mới | Chưa. S105 ngày thứ hai |
| Mười một lời hứa quá hạn | Không đổi | PR nháp #1315 có bằng chứng nhưng đang tạm dừng | Chưa. Ngày thứ mười sáu |

CI: 392 lượt (hôm qua 84): 15 đỏ, 183 bị huỷ, 192 xanh, 2 đang chạy lúc đếm. Lượt bị huỷ tăng gấp năm vì 9 line đẩy commit và đồng bộ nhánh liên tục.

## 4. PR cần từ 3 vòng review

Một PR: **#1152** (bài thay thế khi giờ sinh không đủ chắc), 3 lượt. Hai lượt đầu 12–13.12 bị yêu cầu sửa; sau đó PR nằm 7 ngày với nhãn chờ owner, không ai xin Codex soát lại; lượt ba 20.12 được đồng ý và gộp. Từ mở tới gộp: gần 8 ngày. Nguyên nhân gốc: máy tin nhãn, không có gì nhắc khi một PR đã sửa xong mà chưa được soát lại. Đây cùng loại lỗi với #1287 ở mục 3.

Ghi chú về cỡ: #1152 thêm 1226 dòng trong 30 file, vượt trần 15 file hoặc 400 dòng. Lệnh mở PR vẫn chưa đo cỡ (S91).

## 5. Điều tốt, có bằng chứng

- 18 PR gộp, gấp hơn hai lần hôm qua; máy không có phút nào rảnh.
- #1152 gộp sau 8 ngày; cùng #1309, phần API và phần hiển thị của #1117 AC2 đã vào integration.
- 38 báo động cũ đã được đóng; còn 2.
- Sự cố đêm được chẩn đoán và sửa trong ngày: #1294 → #1304 trong chưa đầy 9 giờ; #1300 → #1308 trong 12 giờ.
- File luật đã ghi đúng R7, R9, R12 (#1285). Mục "R12 đã qua hạn" của retro trước đã xong.
- Nhãn `area:` giờ có máy canh: hai báo động #1281, #1322 mở rồi tự đóng khi nhãn được gắn. S101 coi như xong.
- Sổ tay phát hành lệch (#1270) đã có PR sửa #1321, Codex đồng ý, chờ kiểm.
- Codex chặn đúng chỗ nguy hiểm: #1325 có đường xóa mất worktree chưa gộp và file bị ẩn; #1287 có câu về lưu dữ liệu đi lọt đường duyệt của máy.

## 6. Điều chưa tốt

- Việc đạt tiêu chí vẫn 0, ngày thứ hai mươi. Bản đối chiếu 38 issue kế hoạch (#1314, "6 đủ để đóng") là PR nháp đang tạm dừng.
- 17 PR đang mở, máy đầy (chờ review 8, giới hạn 3). Nhiều việc mở hơn tốc độ kiểm và gộp.
- 7 lỗi P1 trong ngày, đều ở code mới viết vội: công cụ xóa worktree và lõi "Gánh hôm nay". Test của #1325 giả luôn phần đọc git, nên không chứng minh được gì về an toàn khi xóa.
- 9 issue sửa sau mở trong ngày, không cái nào đóng. 4 trong số đó là thiếu link Plan hoặc khai sai mức (#1297, #1312, #1323, và trên #1325).
- Lô câu chữ đỏ CI ngày thứ năm liền.
- `collab-turn --report` vẫn in trần 1 cho mỗi làn ("đang làm 2/1").
- Không có phát hành; 35 cảnh báo bảo mật không đổi.
- Lượt retro này không tự làm giải pháp nào (lý do ở mục 10).

## 7. Học từ GitHub và nguồn gốc

| Vấn đề | Tra gì | Nguồn (đọc 20.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Dọn worktree an toàn (#1325) | `git worktree remove`, `prune`, `lock` làm gì | https://git-scm.com/docs/git-worktree (tải đủ, 200) | `remove` chỉ xóa worktree sạch (không có file lạ, không có sửa đổi) nếu không có `--force`. `prune` chỉ xóa thông tin của worktree đã mất thư mục. `lock` giữ worktree khỏi bị dọn, di chuyển hay xóa. Trang **không nói** về file bị ẩn theo `.gitignore`, đúng chỗ Codex bắt ở #1325. **Áp dụng (S108):** công cụ dọn tự kiểm file bị ẩn với `--untracked-files=all`; line đang làm thì `git worktree lock` worktree của mình |
| Gộp nhiều PR một lượt CI (#1295) | Merge queue dùng được cho repo nào | Trang GitHub Docs về merge queue ở đường dẫn cũ trả 404 | **Chưa xác minh**, như các ngày trước. Là cài đặt repo, không tự bật. #1295 làm bản tự viết, chạy chế độ bóng trước |
| Nhãn nói khác kết luận (#1287, #1152) | — | Không tra mới | Lỗi của máy trong repo: nhãn do máy tự gắn và có thể cũ. **Áp dụng (#1328):** máy canh đọc kết luận Codex và commit mới nhất, không đọc nhãn |
| Hai issue cho một góp ý; lô câu chữ đỏ CI; thiếu link Plan | — | Không tra mới | Như 19.12 (S105, S76, S106) |

## 8. Chống AI bị "rotten" — cập nhật 20.12

Ba điều mới:

- Nhãn không phải sự thật. #1287 mang nhãn "chờ PR khác" gần 10 giờ trong khi việc thật là "cần sửa"; #1152 mang nhãn chờ owner 7 ngày. Muốn biết PR đang ở đâu thì đọc kết luận mới nhất và commit mới nhất.
- Thứ tăng dần mà không ai đếm sẽ làm sập máy: worktree lên 198, bộ nhớ của dịch vụ theo dõi tệp tăng mỗi ngày suốt một tuần. Chạy nhiều line hơn thì phải có số đo tài nguyên trước, không phải sau.
- Test giả luôn phần nguy hiểm thì không chứng minh an toàn (#1325). Với lệnh xóa, phải có ít nhất một test chạy thật trên thư mục tạm.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Một mục cài đặt trên máy owner, không đổi, không hỏi lại:

- **Chế độ quyền của tác vụ hẹn giờ.** Khuyến nghị một dòng: chưa đổi; tiếp tục theo dõi (S96).

Gửi phiên điều phối để biết, không phải câu hỏi:

- Máy 16 GB đã sập một lần vì hết bộ nhớ khi chạy 9 line (#1300). Nếu lặp lại thì cần giảm số line chạy cùng lúc hoặc đưa thư mục worktree ra khỏi phần Google Drive đồng bộ.
- Việc đạt tiêu chí 0 ngày thứ hai mươi; #1314 (đối chiếu 38 issue) đang tạm dừng.
- 17 PR mở, máy đầy; nên ưu tiên gộp trước khi mở việc mới.
- 35 cảnh báo bảo mật còn mở, chờ lần phát hành tới.
- Mười một lời hứa quá hạn (chỉ owner đổi được hạn bài học); #1315 đang tạm dừng.

Mục đã chốt, không hỏi lại: PR tự cập nhật của Dependabot (owner tắt 02.11); merge queue (cài đặt repo, chưa xác minh).

## 10. Giải pháp, xếp theo tác động

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S108 | Sửa 2 P1 còn lại của công cụ dọn worktree (#1325): luôn tìm file bị ẩn; từ chối số giới hạn sai; thêm test chạy thật trên thư mục tạm | mục 7, mục 8 | cả 5 "không" | AUTO | Đang làm ở #1325 (line L9) |
| #1328 | Máy canh line đứng và PR chờ sửa, đọc kết luận thay vì nhãn | mục 3, mục 4 | cả 5 "không" | AUTO | PR mở, chờ #1325 |
| — | Đối chiếu AC để việc được ghi đủ tiêu chí (#1314; #1117 sau #1152 và #1309) | mục 2 | cả 5 "không" | AUTO | Nháp, tạm dừng |
| S90 + S76 | Lô câu chữ chạy lệnh kiểm của CI trước khi mở PR | mục 3 (#1302: 6 lượt đỏ) | cả 5 "không" | AUTO | **Ngày thứ mười chín chưa làm** |
| #1295, #1293 | Gộp nhiều PR một lượt CI (chế độ bóng); lượt kiểm không bị bỏ đói | mục 3 | cả 5 "không" (bật thật là đổi cổng merge, mức L, cần Codex duyệt) | AUTO | Thiết kế; chưa có code |
| S105 | Không mở issue sửa sau mới khi PR đã có issue mở | retro 19.12 | cả 5 "không" | AUTO | Chưa làm (#1305/#1307 lặp lại) |
| S106 | PR mức M có link Plan ngay lúc mở; lô câu chữ tự đăng Plan | retro 19.12 | cả 5 "không" | AUTO | Chưa làm (thêm 4 mục P2 hôm nay) |
| S109 (mới) | Line đang làm khóa worktree của mình (`git worktree lock`) để công cụ dọn không đụng | mục 7 | cả 5 "không" | AUTO | Mới |
| S107 | Sổ tay phát hành theo biên nhận 18.12 | retro 19.12 | cả 5 "không" | AUTO | PR #1321 mở, Codex đồng ý |
| S96, S103, S100, S99, S91, S97, S98, S92, S93, S95 | Như retro 16–19.12 | retro 11–19.12 | cả 5 "không" | AUTO | Chưa làm |
| — | 31 cảnh báo cần nâng bản lớn; 9 issue sửa sau mới (#1297, #1301, #1305, #1306, #1307, #1312, #1319, #1323, #1326) và các cái cũ; `collab-turn --report` in đúng trần | mục 2, mục 6 | cả 5 "không" | AUTO | Chưa làm |
| L102–L111, L89 | Mười một lời hứa quá hạn | bản chụp | cả 5 "không" | AUTO | Quá hạn; #1315 tạm dừng |

Đã xong so với retro 19.12: S101 (nhãn `area:` có máy canh), cập nhật R12 (#1285), #1152 được soát lại và gộp, #1272 gộp.

Hôm nay lượt retro **không mở PR giải pháp nào**. Lý do: làn quy trình đã có 4 PR đang mở và 3 PR nháp (quá mức một PR quy trình cùng lúc), máy đang đầy, và R7 tạm dừng việc quy trình mới không khẩn cấp. Hai việc khẩn nhất (S108, #1328) đã có PR và có line đang giữ. Các mục còn lại đã ghi vào hàng đợi autopilot theo thứ tự trên.

NEEDS OWNER: một mục cài đặt trên máy, đã nêu ở mục 9 kèm khuyến nghị.

## 11. Bước bị chặn

Không có bước nào bị chặn quyền. Tóm tắt được đăng ở #133 vì không có issue plan của ngày.
