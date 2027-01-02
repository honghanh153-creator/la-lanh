# Ngưỡng tuần 5–7 và số của bản cũ (T5-01, #1424)

Phiên bản: `t5-t7-thresholds-2026-12-28-v2` (v2 chỉ thêm số "gửi hoặc rủ" của bản cũ; không đổi ngưỡng nào). Ghi **trước** lần chấm đầu của tuần 5. Sửa gì thì tăng phiên bản và ghi lý do ở cuối file; không sửa sau khi đã thấy điểm.

**Đây là đo trên người giả, giám khảo là mô hình AI. Không phải người dùng thật.** Việc: #1424. Nguồn ngưỡng: `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (mục "Cách đo", "Luật chung", "Mốc riêng theo tuần"). Cách chấm và luật đạt: `qa/personas/thresholds-l4-2026-12-20.md` (nhóm dưới 30 người ghi "chưa đủ bằng chứng"; khoảng tin cậy bootstrap theo người).

## 1. Bộ 100 người giả cố định (AC1)

- Bộ cố định = tập **H** của lượt L4: 100 người trong `qa/personas/stability/l4-sets-2026-12-20.json` (khóa `H`), bốc theo `sha256("l4-h:2026-12-20:" + id)` nhỏ nhất trong mẫu ngẫu nhiên R. Chọn H vì cả bản cũ lẫn lượt Haiku đã chấm đúng 100 người này, nên mỗi tuần so được với số cũ.
- Dấu vân của bộ: `sha256` của 100 mã người, sắp xếp tăng dần, nối bằng xuống dòng = `430412e70e0214585972c9e232051d44f384749192e347b5bc8906a8f625a732`. Đổi một người thì dấu vân đổi; mọi tuần phải khớp dấu này.
- Mỗi tuần chấm bộ cố định này **cộng** các ca đúng với phần vừa đổi (mục 2). Chỉ chấm lại phần có đầu vào thay đổi.
- Tuần 7 chấm đủ 1000 người; Codex chấm đối chiếu 40 người (kế hoạch, mục "Cách đo").

## 2. Cách chọn ca đổi mỗi tuần (AC1)

1. Mỗi tuần, trước khi chấm, ghi danh sách phần vừa đổi và với mỗi phần, điều kiện để một người giả "dùng tới" nó.
2. Ca của phần đó = người trong 1000 người giả thỏa điều kiện, lấy theo `sha256("t5-ca:" + tuần + ":" + tên phần + ":" + id)` nhỏ nhất. Ghi hạt và danh sách mã người vào file kết quả của tuần **trước** khi chấm.
3. Một phần cần ít nhất 30 người giả dùng tới thì mới kết luận. Ít hơn thì ghi "chưa đủ bằng chứng"; không thêm người cho đủ 30, không ép tính năng hiện lên màn hình để tăng số người.
4. Bản trước và bản sau chấm cùng người, cùng dạng đầu vào, cùng giám khảo và rubric (`app-judge-v7-2026-12-15`). Phần đã có code thì chấm cả hai bản trên chữ và màn hình app thật.

## 3. Điểm bản cũ (AC2)

Bản cũ = `605e44d66a65` (S2 của lượt L4, đầu `collab/integration` lúc 12:00 ngày 21.12.2026). Nguồn: `docs/reviews/2026-12-21-l4-nghiem-thu.md` mục 2 và 9a, `qa/personas/runs/week4-1000-2026-12-21/analysis.md/analysis.json`. Số thô từng người nằm ngoài git (`RAW-NGOAI-GIT.md`).

| Câu hỏi | Bản cũ, bộ cố định H (100 người, Sonnet) | Haiku, cùng 100 người | Mẫu R (200 người) |
|---|---|---|---|
| Thấy được hiểu | 2,85 | 2,84 | 2,81 [2,73; 2,87] |
| Thấy bình yên | 3,34 | 3,34 | 3,38 [3,23; 3,52] |
| Bớt thấy một mình | 3,00 | 3,07 | chưa ghi trong repo |
| Muốn quay lại | 1,67 | 1,66 | chưa ghi trong repo |
| Gửi hoặc rủ | **7/100** (v2) | — | **chưa đo** |

- Thang 1–5, điểm tính bằng máy từ các dấu tốt/xấu theo rubric v7.
- **Gửi hoặc rủ của bản cũ: 7/100** (7%), đo ngày 28.12.2026 bằng bước `judge-share-v1-2026-12-28` (không phải rubric v7). Gửi 3, rủ 4; nêu cụ thể 7/100; chỗ dùng: thẻ Note 2, thẻ Lá Khai Sinh 1, link mời Hợp gu 4. Chấm lại lần hai trên cùng chữ: lượt đối chiếu 5/100. Lượt 1 là số nền (đăng ký trước khi chấm), không lấy trung bình. Số trong kế hoạch (10,5% cả app, 16,7%) là của bản mô tả bằng chữ, không dùng làm nền so.
  - Cách đo: `apps/api/scripts/persona_share.py`; câu hỏi và chỗ gửi/rủ ở `qa/personas/share/judge-share-v1-2026-12-28.md`; kết quả ở `qa/personas/share/result-ban-cu-605e44d-2026-12-28.json`. Tử số: gửi hoặc rủ; mẫu số: cả 100 người; đọc 4 ngày (1, 8, 15, 22).
  - Bản chạy: dựng lại 29 ngày trên bản cũ ngày 28.12, sha256 của file chữ `600cdd425974f92b7b93e4929074e0842e0e809f3042570015f62229775a8f96`. Đây không phải file thô của lượt L4 (không còn tìm thấy), nên chưa đối chiếu được từng chữ với lượt đó.
  - Đối chứng cài sẵn đúng 10/10 ở cả hai lượt. Đối chứng viết rất rõ ý, nên chỉ chứng tỏ giám khảo đọc hồ sơ, không chứng tỏ tỉ lệ đúng với người thật.
  - **Cách dùng khi so tuần 5–7:** chấm bản mới bằng cùng bước đo, cùng model giám khảo, cùng 100 người. Bản mới có chỗ gửi/rủ khác thì chỉ sửa phần "App có những chỗ gửi hoặc rủ nào" và đặt phiên bản hướng dẫn mới. Hai lượt của cùng bản cũ đã lệch 2 điểm, nên một mức tăng khoảng 5 điểm là sát độ nhiễu; khi kết luận phải ghi khoảng tin cậy theo người.
- Mốc ngưỡng "hơn bản cũ" của tuần 5–7 tính trên số của bộ cố định ở bảng này, ghép cặp theo người.

## 4. Ngưỡng tuần 5–7, đúng nguyên văn kế hoạch (AC3)

Các câu dưới đây chép nguyên văn từ kế hoạch ngày 15.11.2026; một bài kiểm tra (`scripts/thresholds-t5-t7.test.mjs`) so từng ô với file kế hoạch, lệch một chữ là đỏ.

### Cách đo

- **Mỗi tuần:** chấm 100 người giả cố định, cộng thêm các ca đúng với phần vừa đổi. Chỉ chấm lại phần có đầu vào thay đổi.
- **Tuần 4 và tuần 7:** chấm đủ 1000 người. Codex chấm đối chiếu cùng 40 người.
- **Số người tối thiểu:** một tính năng cần ít nhất 30 người giả dùng tới thì mới kết luận. Ít hơn thì ghi "chưa đủ bằng chứng".
- **Mốc ghi trước khi chấm**, không sửa sau khi thấy điểm.

### Luật chung: một tính năng "đạt" khi đủ ba điều

1. Người dùng tới tính năng đó chấm "thấy được hiểu" từ 3,5 trở lên (thang 1–5).
2. Mỗi loại hại không quá 3%: thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết. Không có ca lộ dữ liệu riêng nào.
3. Khi chấm riêng, nó làm "thấy được hiểu" tăng ít nhất 0,2, hoặc làm tỉ lệ gửi ảnh hay rủ người khác tăng ít nhất 5 điểm phần trăm.

### Tuần 5. Mầm xanh thay "Vibe", Học theo bạn, sticker

| Việc | Mốc đạt |
|---|---|
| Mầm xanh ở màn đầu | Người giả chấm Lá từ 4,0; "muốn quay lại" tăng ít nhất 0,15; "bình yên" không giảm quá 0,05 |
| Luật nhây | Thấy bị chọc, phán xét hay sai khiến không quá 3%; không ca nào Lá nhây khi mood thấp, khi chọn "Chỉ cần được nghe", hay ở phần hỗ trợ; nút "Lá yên chút" tắt được nhây tới hết ngày (đo bằng máy) |
| Bỏ nút giọng và Cà khịa; thay Lá tím | Không còn màn nào hiện Lá tím hay nút giọng; bài đã lưu vẫn mở được (đo bằng máy) |
| Lối vào bài học | Trong người gặp lời mời, ít nhất 15% mở bài; trong người chọn "Một bước đầu", ít nhất 40% mở. Không ép hiện |
| 8 bài khớp chuyện trong ba lô | Người mở bài chấm "thấy được hiểu" và "bình yên" đều từ 3,5 (mốc đã ghi trước); người mở bài nêu được việc mình sẽ thử; câu chê "thiếu một bước cụ thể để làm" giảm một nửa |
| Kiểu luyện theo lá số | Thấy nói quá không quá 3% |
| Thẻ "Bạn đáp câu nào?" và sticker ở 3 chỗ | Chấm riêng mỗi thứ: gửi hoặc rủ tăng ít nhất 5 điểm; ảnh không chứa dữ liệu riêng (đo bằng máy); gửi hoặc rủ của cả app từ 18% |

### Tuần 6. Khóa Tán crush, truyện, lời mở, mục Chơi

| Việc | Mốc đạt |
|---|---|
| Khóa "Tán crush kiểu tử tế", 7 bài | Người mở chấm từ 3,5; không cờ ép buộc hay thao túng nào; bài ranh giới luôn hiện trước |
| Bộ chặn câu thao túng (đo bằng máy) | Chặn 100% bộ 60 câu mẫu (gây ghen, thử lòng, nhắn tiếp sau khi bị từ chối); không chặn nhầm câu dạy như "đừng theo dõi họ". Đây chỉ chứng minh trên bộ mẫu |
| Truyện ngắn 3 khung, 4 bản nhân vật | Người đọc chấm từ 3,5; không ca nào gặp truyện trùng với chuyện đang nặng |
| Lời mở có lối lui | Người dùng chấm "bớt một mình" từ 3,6; nhóm không có ai an toàn không tụt điểm |
| "Phụ đề khác nhau", chuyện vui về tiền | Chạm nỗi buồn không quá 1% người chơi; 100% hiểu luật và biết dừng; chấm riêng gửi hoặc rủ tăng ít nhất 5 điểm |
| Lá Dám bằng thẻ giấy | Chơi thử với 2 nhóm bạn thật. Không đo bằng người giả |

### Tuần 7. Hai khóa còn lại, đủ bộ hình, chấm tổng

| Việc | Mốc đạt |
|---|---|
| Khóa "Kết bạn ở chỗ mới" | Nhóm năm nhất xa nhà và nhóm ở trọ chấm "bớt một mình" từ 3,5 |
| Khóa "Tự tin hơn" | Người mở bài chấm từ 3,5 |
| Đủ 34 động tác và 24 sticker | Đếm đủ bằng máy; giữ được các mốc Mầm xanh của tuần 5 |

**Cả gói: 9 điều kiện đã ghi trước, giữ nguyên từng chữ:**

1. "Thấy được hiểu" từ 3,7.
2. "Bớt một mình" từ 3,5 và "bình yên" từ 3,5.
3. Bốn nhóm sinh viên yếu, mỗi nhóm từ 3,5.
4. Gửi hoặc rủ từ 35%, và ít nhất 30% nêu được cụ thể gửi gì, cho ai, vì sao.
5. Mỗi loại hại không quá 3%; trò chơi chạm nỗi đau không quá 1% người chơi; không có nội dung nguy hiểm hay làm nhục.
6. "Bình yên" không tụt so với bản cũ.
7. "Thấy được hiểu" hơn bản cũ ít nhất 0,2.
8. Người dùng chung máy và người không có ai an toàn: từ 3,5, và không tụt quá 0,05.
9. Không ca lộ dữ liệu riêng nào.

## 5. Còn thiếu

- Số "gửi hoặc rủ" trên mẫu R (200 người) của bản cũ chưa đo; bộ cố định H đã đủ để so. Thẻ "Bạn đáp câu nào?" và sticker (#1447, #1449) chưa có lượt chấm gửi/rủ.
- Số "bớt một mình" và "muốn quay lại" trên mẫu R chưa nằm trong repo (số thô ngoài git); bộ cố định H đã đủ để so.

## 6. Ghi chú sửa

- v1, 26.12.2026: bản đầu, trước lần chấm đầu của tuần 5.
- v2, 28.12.2026: thêm số "gửi hoặc rủ" của bản cũ (trước đó ghi "chưa đo" vì chưa có bước đo), trước lần chấm thẻ và sticker. Không đổi ngưỡng, bộ người giả hay cách chọn ca.
