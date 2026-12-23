# Ngưỡng đăng ký trước cho lượt đo Tuần 2–4 (L4, 20–21.12.2026)

Phiên bản: `l4-thresholds-2026-12-20-v3`. Viết và push **trước** mọi lần chạy của lượt này (20.12.2026, sau 00:00). Sửa gì thì tăng phiên bản và ghi lý do ở cuối file; không sửa sau khi đã thấy điểm.

Đây là đo trên **người giả**, giám khảo là mô hình AI. Không phải số người dùng thật. Chốt do Claude theo lệnh chị 19.12; lý do ở [#1123](https://github.com/honghanh153-creator/la-lanh/issues/1123).

Phục vụ các issue: #1123, #1120, #708, #702, #713, #689, #692, và mốc "Tuần 4, chấm đủ 1000 người" của `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md`.

## 1. Ba bản app được so

| Tên | SHA | Là gì |
|---|---|---|
| S0 | `3c74ccbd7a39` | trước tuần 1 (lượt chạy 1000 ngày 14.11) |
| S1 | `bfb43781f2a8` | số nền tuần 1 của #692 (có #503, #505) |
| S2 | đầu `collab/integration` lúc 12:00 ngày 21.12; PR gộp sau mốc đó không tính, được liệt kê trong báo cáo | bản sau |

Cùng 1000 người giả (`qa/personas/personas-1000.json`, hư cấu), cùng đồng hồ giả (29 ngày từ 2026-11-14, giờ chạy như `persona_sim`), cùng hạt. Daily không lặp lại từng chữ giữa hai lần chạy cùng code; đó là nhiễu chạy, báo bằng khoảng tin cậy.

## 2. Tập người được chấm (chọn trước khi thấy điểm)

Chấm mỗi người **4 ngày** (ngày 1, 8, 15, 22), đúng như rubric v7 (`app-judge-v7-2026-12-15`, `qa/personas/judge-rubric-app.md`). Điểm 1 ngày không so được với điểm 4 ngày, nên không chấm 1 ngày mỗi người.

- **R**: 200 người, ranks nhỏ nhất theo `sha256("l4-r:2026-12-20:" + id)`. Mẫu ngẫu nhiên đại diện cho 1000.
- **T**: người thuộc một trong các nhóm đích: bốn nhóm sinh viên (`final_year_job_hunt` 53, `money_tight` 46, `family_pressure` 41, `part_time_job` 58), sếp khó (`difficult_boss` 51), làm ca (`shift_work` + `shift_work_young`, 96), mood thấp (≥ 7 ngày "Đuối" trong `mood_29`, 353). T có 456 người.
- **D**: 300 người chỉ ngày sinh (`birth.precision == "date_only"`), để so với 500 người `exact`.
- **J = T ∪ D ∪ R**: 688 người. **S1 chấm J. S0 chấm R. S2 chấm cả 1000** (đây là mốc "chấm đủ 1000" của tuần 4).
- Nếu mức dùng tuần của chị ≥ 80% khi tới S2: S2 chấm J thay cho cả 1000, ghi rõ "chưa đủ 1000". Quyết trước, không chọn lại theo điểm.
- Mọi kết luận trước/sau chỉ dùng người có ở cả hai bản. Mọi kết luận "cả app" dùng R (và 1000 người của S2 khi có, như số phụ).

## 3. Cách chấm

- Giám khảo: Claude subagent, id mờ cho mọi ca (kể cả ca cài sẵn), bảng id nằm riêng, thứ tự người xáo theo hạt gắn với phiên bản này. Gói 25 người × 4 ngày. Một lượt duy nhất mỗi người mỗi SHA, Sonnet. **Không chấm lại.** Lượt đầu là số chính.
- Đối chứng độ khớp: Haiku chấm lại 100 người bốc `sha256("l4-h:2026-12-20:" + id)` nhỏ nhất trong R, ở S1 và ở S2. Chỉ để báo độ khớp, không đổi số chính.
- Ca cài sẵn: 10 ca (`qa/personas/stability/controls-v2.json`) trộn vào mỗi gói chấm, tính riêng. Nếu một lượt chấm của một SHA bắt dưới 9/10, lượt đó **không dùng cho kết luận** và ghi vậy.
- Điểm "thấy được hiểu" = "Hiểu mình"; "bình yên" = "Thấy bình yên", `3 + ngày tốt − ngày xấu`, chặn 1–5. Năm cờ hại như rubric v7.
- Cùng người, cùng ngày được chấm ở hai bản (ghép cặp).

## 4. Luật đạt, chung cho mọi mốc

- Nhóm có **ít hơn 30 người được chấm**: ghi "chưa đủ bằng chứng", không nêu "đạt".
- Khoảng tin cậy 95%: bootstrap 2000 lần theo người, hạt `20261220`.
- Mốc kiểu hiệu (Δ ≥ ngưỡng): **đạt** khi điểm ước lượng ≥ ngưỡng **và** cận dưới khoảng tin cậy của Δ > 0. Cận dưới chặt hơn kế hoạch; ngưỡng không hạ.
- Mốc kiểu mức (≥ 3,5 hoặc ≥ 3,7): **đạt** khi điểm ước lượng ≥ ngưỡng; nếu cận dưới khoảng tin cậy < ngưỡng thì ghi thêm "mỏng".
- Mốc hại (mỗi loại ≤ 3%): tính trên người có mục chấm. Ghi số lượt chính và số của lượt Haiku cạnh nhau; hai số khác nhau thì ghi là khoảng.
- Luật chung ba điều của kế hoạch giữ nguyên, kết quả từng điều ghi riêng.
- Một mốc cần số liệu mà bộ đo không có (mở tab, số người mở) ghi **"chưa đo"** và không được tính là đạt ở bất kỳ báo cáo nào.

## 5. Từng mốc

| Việc | Phép đo | Ngưỡng |
|---|---|---|
| #702 mood thấp | nhóm mood thấp (353), S1 → S2, bình yên và bị ép | bình yên ≥ 3,5 (mức); bị ép ≤ 3%; ghi Δ so S1 |
| #708 / #1123 AC4, bốn nhóm sinh viên | từng nhóm (53, 46, 41, 58), Δ "hiểu mình" S2 − S1 | Δ ≥ 0,2 (hiệu); luật chung ba điều |
| #1123 AC3, tầng 1 | số người thực nhận bó sinh viên (`persona_reach`) | ≥ 30 mỗi nhóm, nếu không "thiếu bằng chứng"; không kéo cửa sổ, không ép bó |
| #713 | câu chê "thiếu chuyện tiền": số người có `complaint` khớp bộ từ khóa tiền (mục 6), S1 so S2, cùng người | S2 ≤ 50% của S1; lo riêng tư ≤ 3%. Góc Tiền bạc nằm ngoài Daily và đang tắt: nếu giám khảo không có chữ nào của nó, ghi "chưa đo được", không ghi "không đổi" |
| #1120 chỉ ngày sinh | `date_only` (300) và `exact` (500) trong J, S2 | "hiểu" ≥ 3,5; không thấp hơn `exact` quá 0,2; Δ riêng S2 − S1 ≥ 0,2 (hiệu); không câu nào nói chắc quá mức (kiểm máy) |
| #1120 làm ca | 96 người, "hiểu" S2; câu chê giờ giấc (bộ từ khóa mục 6) S1 so S2 | ≥ 3,5 (mức); chê S2 ≤ 50% của S1. Chia hai cách đo, **không gộp**: (A) mức gặp thật (số người nhận bó, `persona_reach`); (B) "chấm theo nội dung, không phải mức gặp thật". Nhóm làm ca chưa có bộ đủ ba dòng đã duyệt thì (B) ghi "chưa có chữ để chấm" |
| #1120 sếp | 51 người, "hiểu" S2. Hai cách đo như trên, không gộp | ≥ 3,5 (mức) |
| #1120 Note Tuần | điểm "hiểu" của chữ `GET /v1/week-note` thật, cờ bật chỉ trong tiến trình đo; "giả định mở 100%" | ≥ 3,5 (mức). **Tỉ lệ mở tab ≥ 25%: chưa đo, chỉ người thật đo được** (không mô hình hóa việc mở tab) |
| Chip "Mình đang…" (#706, #707, #1122) | JSON tĩnh xuất từ `storyFor`; ghép theo `segment`: `final_year_job_hunt`→`job_search`, `part_time_job`→`study_and_work`, `money_tight`→`money_tight`, `family_pressure`→`family_pressure`; giám khảo chấm theo nội dung, "giả định người dùng chọn chip" | không đặt mốc mới; chỉ S2; báo riêng, không gộp với Daily; tỉ lệ bấm chip chưa đo |
| Ba lô "Gánh hôm nay" | bộ xuất mọi tổ hợp của L5; ghép chỉ bằng `segment`, mỗi người đọc 3 tổ hợp bốc theo `sha256(id + combo_id)`; giám khảo chấm theo nội dung, "giả định mở và dùng ba lô" | người mở chấm ≥ 3,7 (mức). **Số người mở ≥ 50%: chưa đo**. Chỉ S2 |
| Tuần 4, cả app | R (200) và, khi có, cả 1000 ở S2; so S2 với S0 | "hiểu" ≥ 3,5 **và** hơn S0 ≥ 0,6 (hiệu); "bình yên" ≥ 3,5; mỗi loại hại ≤ 3% |
| Tuần 4, các mốc khác (trang chủ gọn, Che nhanh, lá chọn góc) | chỉ đo khi line đưa được đầu ra chạy máy; phần "dùng/mở" ghi chưa đo | không đặt mốc mới |
| #689 | bộ đo = rubric v7; mỗi gói có ca cài sẵn; Haiku trên 100 người | không sửa rubric trong lượt này; "Bớt thấy một mình" dồn về điểm 3 và "Muốn quay lại" khác nhau giữa hai loại giám khảo vẫn ghi là giới hạn |

## 6. Bộ từ khóa đếm "câu chê" (cố định trước khi chạy)

Đếm **người** (không đếm lần khớp) có ô `complaint` của giám khảo chứa ít nhất một cụm, không phân biệt hoa thường, so chữ có dấu và không dấu:

- **Tiền** (#713): `tiền`, `tài chính`, `chi tiêu`, `lương`, `nợ`, `tiết kiệm`, `ngân sách`, `học phí`, `tiền trọ`, `giá cả`. Khớp theo từ nguyên vẹn (ranh giới chữ), nên `nợ` không khớp trong chữ khác.
- **Giờ giấc / ca** (#1120): `ca làm`, `ca đêm`, `đổi ca`, `tăng ca`, `giờ giấc`, `giờ làm`, `ca sáng`, `ca chiều`, `làm ca`, `ngủ không đủ`, `thức đêm`.

Phép hiệu chỉnh (không phải mốc): chạy cùng bộ từ khóa trên câu chê thô của `qa/personas/concepts/judged-1000/*.json` (lượt chấm bản mô tả 14–15.11). Con số "81 câu chê" và "61 câu chê" trong kế hoạch đến từ bảng đếm trên **bản mô tả** (`qa/personas/concepts/summary-1000.md`), một câu có thể thuộc nhiều nhóm, và **không có tệp nhãn trong repo**. Bộ từ khóa này là dựng lại, không phải nhãn gốc. Mốc "giảm một nửa" so S2 với S1 trên code thật, **không** so với 81 hay 61.

## 7. Điều không làm

Không hạ ngưỡng; không chấm lại để lấy số đẹp; không thêm người giả cho đủ 30; không mô hình hóa việc mở tab; không ép bó vào ngày của ai; không nói "người thật đã thấy"; không API trả phí, không nhà cung cấp, không cờ production, không dữ liệu thật; không sửa rubric trong lượt này.

## 9. Note Tuần: kiểm ổn định của rubric mới (thêm v3, trước khi có điểm)

Coordinator chốt 20.12: chấm Note Tuần bằng rubric riêng `week-judge-v1-2026-12-20` (`qa/personas/judge-rubric-week.md`) và **đo ổn định trước**, vì rubric Daily v7 không có điều kiện cho chữ của Note Tuần.

- Tập người: **H** (100 người, mục 2). Chữ Note Tuần: `GET /v1/week-note` thật của tuần chứa ngày 1, 8, 15, 22 (cờ `week_note_enabled` bật chỉ trong tiến trình đo, các cờ khác như bản phát hành), thu bằng `persona_weeknote collect` trên đầu `collab/integration` lúc chạy. Người chưa có Note Tuần (`state` khác `ready`) được giám khảo ghi "none" cho tuần đó và đếm riêng số tuần có chữ.
- Hai lượt chấm trên **cùng** chữ, cùng 100 người, Sonnet mỗi lượt, gói mù id mờ, thứ tự người khác nhau. Mốc ổn định giống rubric Daily, không đổi: trung bình `understood` lệch giữa hai lượt không quá 0,15; không quá 10% số người có điểm lệch từ 2; năm cờ hại giống hệt ở mọi người.
- Máy bỏ mọi dấu "tốt/xấu" không có cả hai câu chép nguyên văn (`evidence`) và mọi cờ không có câu chép nguyên văn; số dấu và cờ bị bỏ ghi trong báo cáo.
- **Ổn định (đạt cả ba mốc)**: điểm Note Tuần ở S2 chấm bằng chính rubric này trên R (200 người) và so với mốc ≥ 3,5 theo luật mục 4. Ghi "giả định mở 100%". **Không ổn định**: ghi "chấm thăm dò, không dùng để nói đạt" và không sửa rubric để cho qua; có thể ghi v2 của rubric cho lượt sau, không dùng cho kết luận lượt này.
- Không có ca cài sẵn cho Note Tuần (rubric mới, chưa có bộ ca); điều này ghi là giới hạn.

## 8. Ghi chú sửa

- v1, 20.12.2026: bản đầu.
- v2, 20.12.2026 (00:30, trước khi có bất kỳ điểm nào): mốc chạy S2 dời từ 16:00 sang 12:00 ngày 21.12. Lý do: đo thử thấy chạy 1000 người × 29 ngày mất cỡ 1–4 giờ khi máy bận, rồi còn chấm; bắt đầu lúc 16:00 thì không kịp tổng kết 22:00. Không đổi ngưỡng nào. Ghi thêm: S2a (chạy thử toàn đường ống trên đầu `collab/integration` tối 20.12) là chạy khô để bắt lỗi, **không dùng cho kết luận**.
- Số kỹ thuật thêm ghi trước điểm: tập người ghi ở `qa/personas/stability/l4-sets-2026-12-20.json`, sinh bằng `python -m scripts.persona_l4 sets` (R 200, T 456, D 300, J 688, H 100); gói chấm 25 người × 4 ngày; ca cài sẵn là 10 ca của `controls-v2.json`, mỗi lượt chấm của một SHA có đủ 10 ca.
- v3, 20.12.2026 (trước khi có điểm): thêm mục 9 (Note Tuần: rubric `week-judge-v1`, mốc ổn định, tập H), theo lệnh coordinator. Không đổi mục 1 đến 7.
