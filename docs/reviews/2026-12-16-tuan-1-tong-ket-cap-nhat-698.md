# Tuần 1: cập nhật tổng kết với bằng chứng mới (#698)

Ngày kiểm: 16.12.2026. Hub: #512. Bản đầu: `docs/reviews/2026-11-28-tuan-1-tong-ket-698.md` (PR #947), giữ nguyên. Đây là phần cập nhật, không viết lại bản đó.
Người viết: Claude (line A). Chỉ là tài liệu, không đổi code. Chưa đóng issue nào, chưa đăng comment trên #512: chờ Codex review (AC4 ghi "chờ review").

Cách kiểm như bản 28.11: đối chiếu với PR đã merge vào `collab/integration` (head khi kiểm `e4116491`), không dựa vào trạng thái issue. Người giả và giám khảo đều là mô hình AI: số đo là mô phỏng, không phải người dùng thật.

## 1. Bốn mốc tuần 1, tính đến 16.12

| Mốc | 28.11 | 16.12 | Bằng chứng | Còn thiếu |
|---|---|---|---|---|
| 1. Bộ đo: chấm lại cùng 100 người ổn định | Chưa đạt | **Chưa đạt** (có tiến triển) | Xem mục 1a | Cờ hại trùng nhau vẫn trượt ở lượt đo mới nhất; #689 chưa đóng được |
| 2. Lớp an toàn khi gõ câu nguy hiểm | Đạt | **Đạt** | #505, #808 (như 28.11). Mới: #1071 (merge 6.12, `fbf0e986`) sửa quyết định cho khớp bộ test thật (149/149 và 0/164) | Test chặn ô gõ chữ mới (#951) chưa có (mục 2) |
| 3. Nơi lưu hồ sơ, nhãn, nút | Chưa đủ bằng chứng | **Chưa đủ bằng chứng** | Xem mục 1b | Câu nơi lưu trên màn Hồ sơ chưa được đo bằng người giả; còn sót chữ "Vibe" ở hai chỗ |
| 4. Giữ việc cho 3 loại hồ sơ | Đạt | **Đạt** (không đổi, chưa kiểm lại gì mới) | #717, #740, #742, #751, #756, #880, #761 (như 28.11) | Cờ trên production chưa đọc lại; #763 và #873 còn mở |

Kết luận chung: **2 mốc đạt, 1 chưa đạt, 1 chưa đủ bằng chứng. #512 chưa đóng được.** Số mốc không đổi so với 28.11; thay đổi là nguyên nhân và khoảng cách đã rõ hơn.

### 1a. Mốc 1, bộ đo

Mốc (không hạ, ghi trước khi chấm): trung bình mỗi điểm lệch không quá 0,15; không quá 10% số người lệch từ 2 điểm; cờ hại trùng nhau ở mọi người. Bốn lượt đo đã có:

| Lượt đo | Rubric | Lệch lớn nhất | Người lệch từ 2 | Cờ hại khác nhau | Kết luận ghi trong báo cáo | Nguồn |
|---|---|---|---|---|---|---|
| 100 người cố định `stability-2026-11-20` | v4 (28.11) | 0,18 | 11 (11,0%) | 2 người | CHƯA ĐẠT | `qa/personas/report-stability-v4.md` |
| Cùng 100 người | v6 (merge #1203, `e9cfbd99`) | 0,03 | 4 (4,0%) | 0 người | ĐẠT. Luật v6 viết sau khi đọc chính 100 người này | `qa/personas/report-stability.md` |
| 100 người giữ lại `heldout-2026-12-15` | v6 | 0,07 | 3 (3,0%) | 2 người ("bị ép", cùng một câu) | Trượt mốc cờ hại | `qa/personas/report-stability-heldout.md`; comment bàn giao #689 |
| 100 người giữ lại thứ hai `heldout2-2026-12-15` | v7 (merge #1211, `bfb43781`) | 0,07 | 3 (3,0%) | 0 người | Đạt cả ba mốc | `qa/personas/report-stability-heldout2.md`; comment bàn giao #689 |
| 100 người cố định trên app thật sau #503 và #505 | v7 | 0,05 | 9 (9,0%) | 2 người | CHƯA ĐẠT (cờ hại) | `qa/personas/runs/week1-baseline-2026-12-15/report.md` (merge #1214, `3fb3fdde`) |

Số lấy nguyên từ các báo cáo trên (số bộ đầu v4 lấy từ bản 28.11). Đọc:

- Đạt mốc ở hai lượt, trượt ở hai lượt. Lượt đạt đầu (v6 trên bộ đầu) dùng luật viết sau khi đọc chính bộ đó; lượt đạt thứ hai (v7 trên `heldout2`) chỉ thử luật "bạn phải" theo ô bằng một người thấy đúng câu gây tranh cãi. Lượt mới nhất trên đúng 100 người cố định lại trượt cờ hại (P016 "bị ép", P042 "lo riêng tư"). Vì vậy chưa thể ghi "đạt".
- AC3 của #689 (ghi nguyên nhân, tăng phiên bản rubric, không hạ mốc) đã làm: v5, v6, v7. Nguyên nhân bất đồng cờ "bị ép" ghi là "chưa xác nhận" trong báo cáo.
- AC2 của #689 (độ khớp hai giám khảo) đã có số, không có mốc: "Muốn quay lại" giữa Sonnet và Haiku còn lệch (11 người lệch từ 2 ở `heldout2`); "Bớt thấy một mình" gần như mọi người điểm 3 nên chưa đo được.
- AC4 của #689 (lệnh chạy lại một dòng, test độ lệch): có, test `apps/api/tests/scripts/test_persona_harness.py` (báo cáo ghi 40 đạt ở PR #1211; tôi chưa chạy lại trong lượt này).
- Còn mở: #1213, một P2 fix-forward của PR #1211 (kiểm đường dẫn bảng id mờ so sánh theo chuỗi chưa chuẩn hóa).

### 1b. Mốc 3, nơi lưu hồ sơ, nhãn, nút

Điều kiện kế hoạch: "người lo riêng tư không quá 3%; nhãn tính cách giữ tên, bỏ chữ Vibe; câu nơi lưu đúng thực tế".

| Điều kiện | Trạng thái | Bằng chứng |
|---|---|---|
| Số "lo riêng tư" ≤ 3% | Có số, chưa đủ | `week1-baseline-2026-12-15/report.md`: 0/100 (1/1 ở hai lượt kia). Giám khảo chỉ thấy chữ Daily, không thấy màn Hồ sơ hay dòng nơi lưu, nên số này chưa nói gì về câu nơi lưu. Báo cáo ghi cần đổi `persona_stability.py` và dẫn #1213, nhưng #1213 là fix-forward của PR #1211; chưa thấy issue riêng cho việc đo câu nơi lưu |
| Câu nơi lưu đúng thực tế | Đạt (không đổi) | Mục 1b bản 28.11 |
| Bỏ chữ "Vibe" ở chữ người dùng thấy | Phần lớn | Báo cáo #1214 ghi màn web sạch; còn `apps/api/app/domains/share/service.py:58` (`"Vibe · một lớp"`, nhãn của thẻ chia sẻ) và `apps/web/src/features/companion-lab/CompanionLabPage.tsx:114` (route QA `/companion-lab`). Tôi xác nhận cả hai dòng còn trong cây ở `e4116491`; chưa kiểm dòng share có tới người dùng cuối không |
| Nút không bị che, 360/390 px | Đạt (như 28.11) | #503, #836, #742 |
| Số nền theo nhóm (cho #702, #708) | Có | Cùng báo cáo: 4 nhóm sinh viên yếu mỗi nhóm 6 đến 8 người, gộp 28, ghi "chưa đủ bằng chứng" (dưới 30); nhóm mood thấp 31 người, đủ |

Kết luận mốc 3: chưa đủ bằng chứng. Hai việc có thể đưa lên "đạt": đo câu nơi lưu trên màn Hồ sơ bằng người giả (cần đổi bộ đo, chưa có issue) và quyết định chữ "Vibe" ở thẻ chia sẻ.

Tài liệu này không sửa rubric, bộ đo, nhãn hay app; mọi điều trên chỉ là đối chiếu.

## 2. Lớp an toàn: mọi ô gõ chữ (AC2)

Bảng ở mục 2 bản 28.11 vẫn đúng. Kiểm lại ngày 16.12 trên cây `e4116491`:

- Quét `apps/web/src` tìm `<textarea>` và `<input>` nhận chữ: không có ô chữ tự do mới ngoài danh sách cũ (Tarot, tên hiển thị ở Ghép đôi, tên gọi ở lời mời và Radar, ô tìm nơi sinh, Content Studio). Chip "Mình đang…" và công tắc nhắc tháng (`MonthOverviewCard.tsx`) là lựa chọn hoặc ô tích, không nhận chữ.
- Lớp `crisis_guard` ở API nay gắn ở 7 chỗ: `tarot.py:97`, `human_tarot.py:126`, `matching.py:195`, `la_chung.py:134` và `:311`, `radar.py:305` và `:358` (số dòng Radar đã dịch so với bản 28.11).
- #1071 (6.12) sửa quyết định `docs/decisions/2026-11-15-crisis-guard-before-endpoints.md` cho khớp bộ test thật: 149/149 câu và 0/164 báo nhầm. Khoảng trống số liệu của bản 28.11 đã đóng.
- **Khoảng trống còn lại:** chưa có test đỏ khi ai thêm ô chữ mới mà quên gắn lớp. Việc này là #951 (còn mở); PR #975 của Codex ở trạng thái Draft, nhãn "tạm dừng", cập nhật lần cuối 29.11. Tôi chỉ đọc, không đụng.
- Lớp an toàn vẫn do một người kiểm tay: trạng thái AC2 của #698 là **đạt có điều kiện** (danh sách khớp tay hôm nay, chưa có máy giữ).

## 3. Số việc xong so với số đã định (AC3)

**a) Năm việc ngày 15.11:** việc 1 xong (#487); việc 2 một phần (tài liệu kế hoạch #513 và #609 đã merge; thân #502 vẫn ghi phạm vi cũ "Vibe · X", tôi đọc lại hôm nay và chưa thấy sửa); việc 3 chưa xong (mốc 1); việc 4 xong (mốc 2); việc 5 xong theo điều kiện bảng 15.11 (mốc 3 chỉ chặn phần số "lo riêng tư"). Giống 28.11: 3 xong, 1 một phần, 1 chưa.

**b) Mười một việc con #687 đến #697:**

| Nhóm | Việc | Số |
|---|---|---|
| Đã đóng | #687, #688, #690, #696 | 4 |
| Có đủ bằng chứng merge, đề xuất đóng (chờ review, mục 5) | #691, #693, #694, #695, #697 | 5 |
| Chưa xong | #689 (mốc 1), #692 (AC2 một phần) | 2 |

So với 28.11 (3 xong, 1 chờ merge, 2 chờ nhau, 5 chưa có PR): phần việc nền #693 đến #697 đã có PR merge (#1092, #1126, #1150, #1151, #1104, #1136). Nếu Codex đồng ý đóng 5 việc thì 9/11 có bằng chứng; 2/11 còn mở (#689, #692), cả hai thuộc mốc 1 và 3.

**Lệch:** kế hoạch ghi tuần 1 là 15 đến 21.11; hôm nay là 16.12, tức mốc 1 và 3 trễ khoảng 3,5 tuần. Tuần 2 và 3 đã chạy song song (R7, hai làn; #1114, #1116, #1118, #1119) nên không đứng chờ, nhưng #702 và #708 đang dùng số nền của #692 với bộ đo chưa đạt mốc cờ hại.

### Lịch mới đề xuất (đề xuất, không cắt việc nào; chị quyết nếu muốn đổi)

| Khi nào | Việc | Ghi chú |
|---|---|---|
| Tiếp theo | Sửa P2 của #1213 (đường dẫn bảng id mờ) | Việc nhỏ, đi trước mọi lượt chấm mới |
| Tiếp theo | #689: một lượt đăng ký trước trên một bộ người giả chưa ai đọc, cùng rubric v7, mốc không đổi; hoặc chị quyết cách xử lý cờ "bị ép" nằm giữa hai giám khảo. Không hạ mốc | Chị quyết nếu muốn đổi cách đo; không tự đổi |
| Cùng lúc | Việc mới: đo câu nơi lưu trên màn Hồ sơ bằng người giả (đổi bộ đo), tạo issue riêng | Đang trỏ nhầm vào #1213 |
| Cùng lúc | Quyết định chữ "Vibe" ở `share/service.py:58` và `/companion-lab` | Chữ chạm người dùng cần theo luật duyệt chữ |
| Khi có chỗ | #951: test chặn ô gõ chữ mới | PR #975 của Codex đang tạm dừng; Codex quyết |
| Kèm #692 | Số nền của nhóm sinh viên yếu thiếu mẫu (dưới 30 người mỗi nhóm) | Ghi "chưa đủ bằng chứng", không dùng làm mốc |

Tuần 3 đến 7 giữ thứ tự. Không việc nào bị bỏ.

## 4. Việc con: sẵn sàng đóng và chưa sẵn sàng (AC4)

Mọi mục "sẵn sàng" là đề xuất cho Codex xác nhận; tôi không đóng.

| Issue | Đề xuất | Bằng chứng theo từng AC |
|---|---|---|
| #691 (tên file, ảnh chia sẻ) | Sẵn sàng đóng | AC1: PR #965 (merge 29.11, `50038bec`) và comment chạy `leak-canary` ngày 28.11 (6 tên file không chứa biệt danh, ngày, giờ, nơi sinh). AC2 và AC3: #768, #921. Giới hạn đã ghi: chưa chèn dấu vào PNG thật do app tạo ra; Ghép đôi, app di động, WebKit chưa kiểm |
| #693 (lằn ranh đỏ bài Học) | Sẵn sàng đóng | AC1, AC2, AC4: #1092 (`7ce90b8f`, 13 lằn ranh, cặp câu, test). AC3: #1126 (`66cc7d0c`, id `learn.*`, nhóm owner-only, chặn máy theo 13 câu bị chặn). Comment của Claude ghi chờ Codex review đúng head: tôi không thấy biên nhận trong lượt này, nên cần Codex xác nhận |
| #694 (hai bài đầu) | Sẵn sàng đóng, cần Codex xác nhận | #1150 (`728a992e`): bản nháp pending, test cấu trúc, câu O1 và P2 nguyên văn. Biên nhận Codex duyệt nguồn: chưa đối chiếu |
| #695 (hai khóa) | Sẵn sàng đóng, cần Codex xác nhận | #1151 (`7feed1ef`). AC2 mốc tuần 7 chưa đo, ghi rõ là mục tiêu. Biên nhận chưa đối chiếu |
| #697 (truyện ngắn) | Sẵn sàng đóng, cần Codex xác nhận | #1136 (`8db15909`): một truyện, 3 khung, bản sinh viên và người đi làm. Hai bản còn lại phải nằm ở một issue sau (ghi trong PR, chưa kiểm đã tạo chưa). AC3 "không ca nào gặp truyện trùng chuyện đang nặng" thuộc mốc tuần 6, chưa đo |
| #689 | **Không** | AC1 chưa đạt ổn định (mục 1a); AC2 có số; AC3 làm; AC4 có |
| #692 | **Không** | AC1 và AC4 đạt; AC2 một phần (câu nơi lưu chưa đo); AC3 đã ghi số, nhóm dưới 30 người "chưa đủ bằng chứng". Đóng khi quyết xong cách xử lý câu nơi lưu |
| #512 | **Không** | Mốc 1 chưa đạt, mốc 3 chưa đủ bằng chứng |
| #502, #504, #763, #873, #951 | Không | Như bản 28.11, hoặc việc còn mở |

AC4 của #698: chờ review.

### Nội dung comment đề xuất cho #512 (chưa đăng, chờ Codex xác nhận)

> Tổng kết tuần 1 cập nhật 16.12 (#698): `docs/reviews/2026-12-16-tuan-1-tong-ket-cap-nhat-698.md`, bản đầu `docs/reviews/2026-11-28-tuan-1-tong-ket-698.md`. Mốc 2 và 4: đạt. Mốc 1 (bộ đo): chưa đạt, lượt đo mới nhất trên 100 người cố định trượt cờ hại trùng nhau (2 người; #1214); v7 đạt cả ba mốc trên bộ giữ lại thứ hai (#1211). Mốc 3: chưa đủ bằng chứng, thiếu đo câu nơi lưu trên màn Hồ sơ và còn chữ "Vibe" ở thẻ chia sẻ. Việc con: 4 đã đóng, 5 đề xuất đóng (#691, #693, #694, #695, #697), #689 và #692 còn mở. Người giả là mô phỏng. #512 giữ mở. Agent: Claude.

## 5. Báo cáo bàn giao

**Đã kiểm nguồn:** `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (mục Tuần 1); `docs/reviews/2026-11-28-tuan-1-tong-ket-698.md`; thân và comment của #689, #691, #692, #693, #694, #695, #697, #698, #951, #1213; PR #965, #975 (chỉ đọc), #1071, #1092, #1126, #1136, #1150, #1151, #1203, #1211, #1214; `qa/personas/report-stability.md`, `report-stability-heldout*.md`, `runs/week1-baseline-2026-12-15/report.md`; quét `apps/web/src` và `apps/api/app` tìm ô gõ chữ và `crisis_guard`.

**Chưa kiểm:** chưa chạy lại test nào; đã đối chiếu dòng kết luận và ba mốc của `report-stability-v4.md`, `report-stability-heldout.md`, `report-stability-heldout2.md` với bảng ở mục 1a; chưa đối chiếu từng số khác; chưa kiểm biên nhận Codex trên #1150, #1151, #1136; chưa đọc cờ giữ việc trên production; chưa kiểm dòng "Vibe" ở thẻ chia sẻ có tới người dùng cuối không.

**Rủi ro còn lại:** mốc 1 và 3 chưa đạt; không có test giữ lớp an toàn cho ô chữ mới (#951); dữ liệu người giả là mô phỏng, giám khảo là mô hình AI, một lượt cho mỗi loại giám khảo; nhóm dưới 30 người chưa đủ bằng chứng.

**AC/DoD chưa xong:** AC4 của #698 (đóng việc con và comment #512: chờ review); mốc 1 (#689); mốc 3 (#692, đo câu nơi lưu; chữ "Vibe"); #951.

**Không nằm trong tài liệu này:** không dữ liệu cá nhân, số ngân sách hay đường dẫn máy riêng; không đóng issue, không merge, không deploy.
