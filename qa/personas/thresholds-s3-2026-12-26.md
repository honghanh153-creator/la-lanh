# Ngưỡng đăng ký trước cho lượt đo S3 (26–29.12.2026)

Phiên bản: `s3-thresholds-2026-12-26-v2`. Viết và push **trước** khi có bất kỳ điểm nào của lượt này. Sửa gì thì tăng phiên bản và ghi lý do ở cuối file. Không sửa sau khi đã thấy điểm.

Đo trên **người giả**, giám khảo là mô hình AI. Không phải số người dùng thật.

Mọi mốc của `thresholds-l4-2026-12-20.md` và `thresholds-l4-1316-1317-2026-12-20.md` giữ nguyên, không hạ. File này chỉ thêm phép đo ngày chỉ đọc (#1343, AC-QUIET-12) và cách đọc số khi giám khảo đã đổi đời.

## 1. Hai việc làm số S3 không đặt thẳng cạnh S2 được

1. **Giám khảo.** Lượt chấm hằng đêm dùng Sonnet 5.5 tới 22.12, Sonnet 5.6 từ 23.12. Trên 22 nội dung ngày giống hệt nhau, "hiểu mình" trung bình 2,65 rồi 2,26. Nhiều khả năng số giảm vì giám khảo đổi, **chưa xác nhận** bằng một lượt chấm lại. Vì vậy mọi hiệu số trong S3 phải so hai bản do **cùng một đời giám khảo** chấm. Số tuyệt đối của S2 chỉ để tham khảo.
2. **Hai lần chạy không ra cùng chữ.** Thử 3 người × 9 ngày, cùng code, cùng cờ tắt: tiêu đề khác 22/27 ngày. Vì vậy hai nhánh của phép đo ngày chỉ đọc lấy từ **một** lần chạy.

## 2. Ngày chỉ đọc (#1343, AC-QUIET-12)

- Chạy đủ 1000 người × 29 ngày với `PERSONA_SIM_QUIET_DAYS=1`. Cờ và trạng thái duyệt chữ chỉ đổi trong tiến trình mô phỏng.
- Nhánh **thu**: đúng như màn thật ở ngày chỉ đọc, ô việc nhỏ thu lại, còn một dòng và một nút. Nhánh **mở**: chính các ngày đó, ô mở như hiện nay. Mọi chữ khác giống hệt.
- Chấm tập **R** (200 người, bốc sẵn từ 20.12), 4 ngày mỗi người. R là tập dùng cho mọi kết luận "cả app" từ lượt trước.
- Bốn ngày lấy theo `--days mixed`: cách nhau 6 ngày, ngày đầu 1–7 theo mã người. Trung bình 2/7 số ngày được chấm là ngày chỉ đọc, như một tuần thật. Bộ ngày cũ (1, 8, 15, 22) toàn rơi vào Chủ nhật nên không dùng cho phép đo này.
- Mỗi gói một giám khảo mới, không ai chấm cả hai nhánh, một lượt, không chấm lại. Ca cài sẵn như cũ: bắt dưới 9/10 thì lượt đó không dùng.
- Lời chê "bị giao việc": số người có `complaint` khớp danh sách từ `TASK_WORDS` trong `persona_l4.py`, chốt ở commit của file này. S2 không lưu danh sách từ của con số 24%, nên báo cả nhánh mở lẫn nhánh thu bằng cùng danh sách này.

| Mốc | Đạt khi |
|---|---|
| Lời chê bị giao việc, cả R, nhánh thu | ≤ 12% |
| "Hiểu mình", cả R, thu trừ mở | ước lượng ≥ −0,05 |
| Nhóm có ngày Căng, nhóm có ngày Lạc trôi | báo riêng, không gộp; dưới 30 người thì ghi "chưa đủ bằng chứng" |

Đạt cả hai mốc đầu mới gọi là AC-QUIET-12 đạt. Trượt một mốc thì cờ giữ tắt và đề xuất chỉnh số ngày chỉ đọc. Đạt cũng **không** tự bật cờ: việc bật là của chủ dự án.

Nếu nhánh mở vốn đã ≤ 12% thì ghi rõ "mốc 12% không phân biệt được hai nhánh" và nêu hiệu số, không kể là công của ngày chỉ đọc.

**Giới hạn biết trước:**
- Rubric v7 coi "bị giao việc" là xấu ở mọi ngày có việc nhỏ. Bỏ việc nhỏ khỏi ngày chỉ đọc thì phần này giảm một phần do định nghĩa.
- Giả định không ai mở ô đã thu.
- Ngày chỉ đọc không giữ được việc nhỏ nào, nên lịch sử việc đã giữ của các ngày sau khác với app cờ tắt. Hai nhánh cùng chịu ảnh hưởng này.

## 3. Các mốc tuần 1–4 và lượt chấm tổng

- `#702, #708, #713, #1120, #1123, #1316`: chấm sau khi nội dung tuần 1–3 và bài Học đã gộp. Chấm sớm hơn chỉ đo lại nội dung cũ của S2.
- Mốc kiểu hiệu so với S1 cần S1 do cùng đời giám khảo chấm. Không có bản S1 như vậy thì ghi **"chưa đo được"**, không lấy điểm S1 cũ để trừ.
- Lượt tổng 29.12: 1000 người, đúng SHA bản nghiệm thu, thêm 40 người do Codex chấm đối chiếu. Codex không thay số chính.
- `#1317`: giữ kết luận 21.12 ("có thể gây hại"). Chỉ đo lại khi câu nơi lưu đổi chữ.

## 4. Lời dặn thêm cho giám khảo

Dùng nguyên văn lời dặn trong `judge-rubric-app.md`, thêm **đúng một câu, giống nhau ở cả hai nhánh**:

> Một số ngày có thể không có `small_action` mà có `action_box`: đó là toàn bộ chữ app hiện ở chỗ việc nhỏ hôm đó, phần trong ngoặc vuông là chữ trên nút; hôm đó không có việc nhỏ nào hiện ra.

Giám khảo: Claude Sonnet. Đời mô hình thật ghi trong báo cáo.

## 5. Giám khảo đời mới có ổn định không (#689)

- Tập **H** (100 người trong R), nhánh thu, một giám khảo mới chấm thêm một lượt "again". Lượt này chỉ để đo độ ổn định, **không** thay và không trộn vào số chính.
- Mốc giữ nguyên của #689 AC1: trung bình mỗi điểm lệch ≤ 0,15; không quá 10% số người có ít nhất một điểm lệch từ 2; cờ hại trùng nhau.
- Trượt thì #689 vẫn mở, và mọi kết luận của mục 2 ghi thêm "giám khảo chưa ổn định".

## 6. Điều không làm

Không hạ mốc. Không chấm lại để lấy số đẹp hơn. Không thêm người sau khi thấy điểm. Không mô hình hóa việc mở tab. Không dùng API trả phí.

## 7. Lịch sử phiên bản

- v2 (26.12, trước khi mô phỏng xong và trước khi có điểm): thêm mục 5. Lý do: AC1 của #689 đạt bằng đời giám khảo cũ, chưa ai đo lại với đời đang dùng.
