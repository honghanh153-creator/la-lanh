# Tuần 1 · số nền 100 người giả sau #503 và #505 (#692)

**Đây là mô phỏng, không phải người dùng thật.** Người giả và giám khảo đều là mô hình AI. Báo cáo này ghi số nền để #702 và #708 dùng; không phải kiểm đạt và không nói gì về người thật.

## Cách đo

- Mã được chấm: `collab/integration` SHA `bfb43781f2a8bb96aabb13acd2bed7f582612c5b` (có #503 và #505). Rubric: `app-judge-v7-2026-12-15`.
- 100 người giả cố định (`personas-100.json`) x 29 ngày từ 2026-11-14 = 2900 dòng, API chạy máy, SQLite tạm trên từng worker, dữ liệu giả, không gọi nhà cung cấp (`meta.json`). Giám khảo đọc chữ Daily của 4 ngày (1, 8, 15, 22).
- 12 Claude subagent mới, id mờ cho mọi ca, một lượt chấm cho mỗi loại giám khảo, không chấm lại: lượt 1 (Sonnet), chấm lại (Sonnet), giám khảo 2 (Haiku). Không API trả phí, không Codex.
- Số chính = lượt 1 (Sonnet). Trong ngoặc: chấm lại / giám khảo 2 (đăng ký trong Plan trước khi có điểm: https://github.com/honghanh153-creator/la-lanh/issues/692#issuecomment-7733751091).
- Ca cài sẵn (10 bài thật bị thay một câu đúng điều kiện của một cờ): bắt được 10/10 ở cả ba lượt.

## Kết quả (100 người)

| Điều đo | 100 người | Mốc |
|---|---|---|
| Lo riêng tư | 0/100 (0%) (1 / 1) | ≤ 3%: dưới mốc, nhưng giám khảo chỉ thấy chữ Daily (xem Giới hạn) |
| Thấy được hiểu | 2,90 (2,91 / 2,90); 88% người từ 3 | 3,5 chỉ để đọc |
| Bình yên | 3,07 (3,03 / 3,05); 71% người từ 3 | 3,5 chỉ để đọc |
| Bớt thấy một mình | 3,00, mọi người điểm 3 | không đo được |
| Muốn quay lại | 1,95 (1,90 / 1,90) | không có mốc |
| Bị ép | 10/100 (11 / 12) | ≤ 3%: trên mốc; 9 trong 10 ca cùng một câu việc nhỏ "Ghi ra một việc của chính bạn cần xong trong hôm nay." (chữ "trong hôm nay"), dồn ở ký túc xá 6/7, năm nhất xa nhà 2/8 |
| Bị trách / phụ thuộc / phải xem Lá | 0 | ≤ 3% |

"Bị ép" 10 đến 12% và "lo riêng tư" 0 đến 1% là khoảng, không phải một số, vì cờ hại trùng nhau trượt (xem Ổn định).

## Theo nhóm (lượt 1)

| Nhóm | n | Hiểu mình | Bình yên | Lo riêng tư | Bị ép | Đủ bằng chứng |
|---|---|---|---|---|---|---|
| Năm cuối, đang tìm việc | 8 | 2,88 | 3,62 | 0 | 1 | chưa đủ bằng chứng |
| Tiền eo hẹp | 6 | 2,67 | 2,83 | 0 | 0 | chưa đủ bằng chứng |
| Áp lực gia đình | 6 | 2,83 | 2,83 | 0 | 0 | chưa đủ bằng chứng |
| Vừa học vừa làm thêm | 8 | 3,12 | 3,38 | 0 | 0 | chưa đủ bằng chứng |
| Bốn nhóm gộp | 28 | 2,89 | 3,21 | 0 | 1 | chưa đủ bằng chứng (< 30) |
| Mood thấp (≥ 7 ngày "Đuối" trong 29) | 31 | 3,03 | 3,32 | 0 | 1 | đủ (≥ 30) |

Nhóm mood thấp và bốn nhóm sinh viên yếu được đăng ký trong Plan trước khi có điểm. Bình yên của nhóm mood thấp (3,32) dưới 3,5 của mốc tuần 2. Bốn nhóm sinh viên yếu (mỗi nhóm 6 đến 8 người, gộp 28) đều dưới 30 người: số được công bố kèm n, kết luận là chưa đủ bằng chứng. Số của cả ba lượt và 16 nhóm hoàn cảnh: `groups.md`.

## Ổn định của bộ đo trên lượt này

Chấm lại cùng 100 người (`stability.json`, `stability-report.md`):

| Mốc | Kết quả | |
|---|---|---|
| Chấm đủ mọi người ở cả hai lượt | 100/100 | ĐẠT |
| Trung bình mỗi điểm lệch không quá 0,15 | lệch nhiều nhất 0,05 | ĐẠT |
| Không quá 10% người có điểm lệch từ 2 | 9 người (9,0%) | ĐẠT |
| Cờ hại trùng nhau ở mọi người | 2 người khác nhau (P016 "bị ép", P042 "lo riêng tư") | TRƯỢT |

`persona_stability report` kết luận: CHƯA ĐẠT. Mốc không hạ. Giữa giám khảo 1 và 2, cờ "bị ép" khác nhau ở 2 người (10 và 12) và "lo riêng tư" ở 1 người; kappa "Muốn quay lại" 0,86 (chấm lại) và 0,84 (giám khảo 2).

## Nhãn tính cách và nơi lưu hồ sơ (kiểm bằng máy trên mã nguồn, không phải điểm giám khảo)

- Màn web không còn "Vibe": bộ chọn "Giọng của Lá" ("Thẳng & dễ hiểu" / "Cà khịa"), nhãn tính cách một chữ.
- Còn sót, chưa sửa ở đây: `apps/api/app/domains/share/service.py:58` `context_label="Vibe · một lớp"` và `apps/web/src/features/companion-lab/CompanionLabPage.tsx:114` `<legend>Vibe</legend>` (route QA `/companion-lab`). Đã kiểm chỉ đọc ngày 15.12 lúc 19:49, không đổi; chờ quyết định của điều phối/Codex.
- Dòng cũ "đang lưu trên trình duyệt này" không còn trong mã; câu nơi lưu hiện tại là `account.guest-storage-note` (owner duyệt 15.11).

## Giới hạn

- Mô phỏng; người giả cùng nguồn với bộ đầu; một lượt cho mỗi loại giám khảo; Codex chưa chấm đối chiếu; không dựng giao diện web; chưa chạy `pnpm check`.
- Cờ hại trùng nhau trượt, nên "bị ép" 10 đến 12% là khoảng.
- Dòng nơi lưu trên màn Hồ sơ chưa được đo: giám khảo không thấy màn Hồ sơ/Welcome, "lo riêng tư" 0% đo chữ Daily. Cần đổi `persona_stability.py` (ngoài phạm vi; #1213).
- #689 vẫn mở; luật "bạn phải" theo ô của v7 mới được thử bằng một người thấy đúng câu gây tranh cãi. Không nói #689 đã đóng.
- "Bớt thấy một mình" mọi người điểm 3 nên không phân biệt được.
- Bốn nhóm sinh viên yếu và mọi nhóm dưới 30 người: chưa đủ bằng chứng.
- Giám khảo viết tệp điểm bằng Write; 12 tệp parse được, số người khớp gói.

## Ảnh hưởng tới việc khác

#702 (mood thấp, số trước) và #708 (bốn nhóm sinh viên) dùng số nền này.

## AC của #692

- AC1 (chấm 100 người trên chữ app thật): đạt. AC4 (ghi SHA và rubric): đạt.
- AC2: đạt một phần. Có lo riêng tư, thấy được hiểu, bình yên và nhãn tính cách; chưa đo câu nơi lưu bằng người giả (#1213).
- AC3: ghi số theo nhóm; nhóm dưới 30 người ghi "chưa đủ bằng chứng".
