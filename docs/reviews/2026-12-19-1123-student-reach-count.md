# #1123 AC3: đếm người giả thực nhận bốn bộ sinh viên, và đo lại sáu nhóm sau #1256 (19.12.2026)

Đây là **mô phỏng chạy máy trên người giả**, không phải người dùng thật. Việc này làm phần đo của AC3 trong [#1123](https://github.com/honghanh153-creator/la-lanh/issues/1123) (mỗi nhóm sinh viên ≥ 30 người giả **thực sự được phục vụ** một trong bốn bộ đã duyệt) và cập nhật AC4 của [#1120](https://github.com/honghanh153-creator/la-lanh/issues/1120). **#1123 và #1120 vẫn OPEN.** Cả hai nhóm sinh viên đều **dưới 30**; không có gì được chỉnh để đẩy số lên.

## Kết quả (SHA đo `876059decac7`, 1000 người giả, 29 ngày Daily từ 18.12.2026)

"Gặp" = đường thật (API thật chạy trong tiến trình, SQLite tạm) trả **đủ ba dòng** (tiêu đề, cảnh, việc thường) của một bó đã duyệt cho người đó. Định nghĩa từng nhóm ở mục "Cách đếm".

**Cấu hình A, giống ví dụ phát hành (`prod_like`)**: chỉ bật xoay vòng Daily; cờ Note Tuần bật tại máy.

| Nhóm | Đủ điều kiện | Gặp | 18.12 (cùng cấu hình) | Kết luận |
|---|---|---|---|---|
| Đang tìm việc (mới) | 53 | **4** | chưa đo bằng bộ này (12.12, đếm tay: 6/53) | **Thiếu bằng chứng** (4 < 30) |
| Vừa học vừa làm (mới) | 58 | **5** | chưa đo bằng bộ này (12.12, đếm tay: 2/58) | **Thiếu bằng chứng** (5 < 30) |
| Note Tuần (cả 1000) | 1000 | 626 | 626 | Đủ mẫu để gặp |
| Chỉ ngày sinh | 300 | 0 | 0 | Thiếu bằng chứng (300/300 tuần là `insufficient`; Daily chỉ-ngày-sinh phục vụ 300/300) |
| Làm ca | 96 | 0 | 0 | Thiếu bằng chứng (0 bó đủ ba dòng đã duyệt) |
| Áp lực từ sếp | 51 | 9 (cách khớp cũ: 8) | 8 | Thiếu bằng chứng |

**Cấu hình B, thêm hai cờ ngày chỉ-ngày-sinh bật tại máy (`date_only_sky_on`)**: `daily_topic_schedule_from` và `daily_date_only_sky_from` = `2026-01-01`. Không có bằng chứng trong repo rằng production bật hai cờ này.

| Nhóm | Đủ điều kiện | Gặp | 18.12 (cùng cấu hình) | Kết luận |
|---|---|---|---|---|
| Đang tìm việc (mới) | 53 | **2** | chưa đo bằng bộ này | **Thiếu bằng chứng** (2 < 30) |
| Vừa học vừa làm (mới) | 58 | **3** | chưa đo bằng bộ này | **Thiếu bằng chứng** (3 < 30) |
| Note Tuần | 1000 | 899 | 899 | Đủ mẫu để gặp |
| Chỉ ngày sinh | 300 | 273 | 273 | Đủ mẫu để gặp (27 `insufficient`) |
| Làm ca | 96 | 0 | 0 | Thiếu bằng chứng |
| Áp lực từ sếp | 51 | 6 (cách khớp cũ: 5) | 5 | Thiếu bằng chứng |

Số "gặp" của hai nhóm sinh viên theo từng bó (người có thể gặp bó của nhóm khác, vì bó chọn theo tình huống của ngày, không theo nghề):

| | A: tìm việc | A: học và làm | B: tìm việc | B: học và làm |
|---|---|---|---|---|
| `perfect-before-start` | 1 | 2 | 1 | 0 |
| `defend-old-choice` | 3 | 2 | 2 | 2 |
| `changed-plan` | 0 | 1 | 0 | 1 |
| `decision-fatigue` | 0 | 0 | 0 | 0 |
| Gặp bó **của đúng nhóm** (mức "viết cho nhóm này") | 4 | 1 | 2 | 1 |

### Trước và sau #1256 (US-21 AC03, thẻ Daily không quay lại trong 90 ngày)

#1256 đã vào ở SHA đo này; số 18.12 đo ở `95fffb9e8d5b`, trước #1256. Với **cùng cách khớp chữ** và cùng người giả, id cố định theo mã người giả:

- Note Tuần, chỉ ngày sinh, làm ca: giống hệt ở cả A và B (626/0/0 và 899/273/0).
- Áp lực từ sếp: 8 → 8 (A) và 5 → 5 (B). Con số thấy được "9" và "6" ở bảng trên cao hơn đúng một người mỗi cấu hình **chỉ vì cách khớp mới** (mục dưới), không vì #1256.
- Bốn bộ sinh viên không có số 18.12 cùng bộ đo (bộ đo chưa có nhóm này), nên không có so trước/sau cho hai nhóm sinh viên. Số tay 12.12 (6/53 và 2/58) là một lần rút ngẫu nhiên, id khác, bộ đo khác: không so trực tiếp được.

Kết luận: không thấy #1256 làm đổi số người gặp của nhóm nào trong bốn nhóm đã đo ngày 18.12. Đây là phát hiện từ số máy, không phải suy ra từ mã.

## Vì sao dưới 30 (điều quan sát được)

- Không có lỗi dựng hồ sơ nào (0 `setup_error`), và **53/53 và 58/58** người đi đủ 29 ngày Daily. Nên số thấp không do bộ đo hụt hay phiên hỏng.
- Có đối chứng dương: ở cả hai cấu hình có người gặp bó (A: 4 và 5; B: 2 và 3), và một test chạy Daily thật tìm ra người được phục vụ bó rồi ép bó `pending` thì người đó không còn gặp.
- Mỗi người chỉ gặp bó vào đúng ngày của bó trong lịch của họ (cửa sổ 97 ngày mỗi bó), nên 29 ngày chỉ phủ một phần lịch. Tỉ lệ gặp quan sát được khoảng 4% đến 9% mỗi nhóm; để chạm 30 với tỉ lệ đó cần cỡ vài trăm người giả mỗi nhóm hoặc cửa sổ dài hơn nhiều lần. Bộ 1000 chỉ có 53 và 58 người cho hai nhóm; phiên khách chỉ sống 30 ngày nên không kéo dài cửa sổ được ở bộ đo này. Đổi bộ đo hay thêm người giả là quyết định riêng, **không làm ở đây**, và không ép bó vào ngày của ai (kế hoạch cấm).
- Bó chọn theo tình huống: người nhóm khác cũng gặp bó sinh viên. Mẫu 30 người ngoài mọi nhóm (không sếp, không làm ca, không sinh viên): 3 người gặp một bó ở A, 4 người ở B. Họ **không** được tính vào nhóm nào. Điều đó xác nhận tính theo hồ sơ chứ không theo thứ được phục vụ.

## Cách đếm (định nghĩa "gặp")

- **Hai nhóm sinh viên (mới):** người có `segment` là `final_year_job_hunt` (53) hoặc `part_time_job` (58) trong `qa/personas/personas-1000.json`. Trong 29 ngày từ 18.12.2026, `GET /v1/daily-note` thật trả **đủ ba dòng** (tiêu đề, cảnh, việc thường) của **một trong bốn bó** `daily.bundle.<bộ>.13.*` đã duyệt (`perfect-before-start`, `defend-old-choice`, `changed-plan`, `decision-fatigue`). Chữ lấy từ `copy_registry.json` hiện hành. Một dòng lẻ không tính (việc thường có thể xuất hiện riêng từ kho việc thường). Cả hai nhóm đều đếm với cả bốn bó, như báo cáo 12.12; số "bó của đúng nhóm" ghi riêng.
- Các nhóm còn lại giữ định nghĩa của báo cáo 18.12 ([`2026-12-18-1120-reach-count.md`](2026-12-18-1120-reach-count.md)).
- **Sửa cách khớp cảnh (đã thấy khi làm):** khi khung nền thêm câu dẫn ("Trong công việc hoặc chuyện học, khi ..."), chữ cảnh đổi chữ cái đầu thành chữ thường (`daily_psychology.lead_scene`). Cách khớp 18.12 chỉ khớp đúng chữ nên bỏ sót ca đó. Bộ đo giờ chấp nhận biến thể này cho cảnh bắt đầu bằng "Khi ", và vẫn ghi số theo cách khớp cũ cạnh số mới (`served_exact_text_matcher`) để so được. Ảnh hưởng thực tế: nhóm sếp +1 người mỗi cấu hình, nhóm sinh viên +0, làm ca +0.

## Mở và làm hết: chưa đo, lý do

Giữ nguyên báo cáo 18.12: bộ người giả không có mô hình mở tab (mô hình tự đặt đã bị loại 15.12) và chỉ mô hình việc **giữ** hành động, không phải **làm xong**. Không bịa số. "Thấy được hiểu tăng ≥ 0,2" (AC4 của #1123) vẫn **chưa đo**: cần mốc #692, bộ chấm ổn định (#689) và giám khảo AI hoặc người thật, đều ngoài phạm vi.

## Điều kiện chạy

| Mục | Giá trị |
|---|---|
| SHA đo | `876059decac7` (`collab/integration` lúc chạy, có #1256 và #1258). PR này chỉ thêm/sửa bộ đo, test, tệp số máy và báo cáo; không đổi app, registry, ngưỡng |
| Cờ (chỉ trong tiến trình đo) | `week_note_enabled=True`; `daily_variety_from=2026-10-19`; cấu hình B thêm `daily_topic_schedule_from` và `daily_date_only_sky_from` = `2026-01-01`. Không production, không DB thật (SQLite tạm), không mạng, không provider, không giám khảo AI |
| Người giả | `qa/personas/personas-1000.json` (hư cấu); đồng hồ giả, 12:00 giờ Việt Nam từ 18.12.2026; id hồ sơ cố định theo mã người giả (hai lần chạy giống hệt) |
| Tệp số máy | `qa/personas/runs/week3-1123-student-reach-2026-12-19/reach-prod_like.json` và `reach-date_only_sky_on.json` (mỗi người giả một dòng: nhóm, trạng thái tuần, ngày gặp bó; không có ngày/giờ/nơi sinh hay chữ người gõ) |
| Lệnh chạy lại | `node scripts/collab-test-guard.mjs -- uv run --directory apps/api python -m scripts.persona_reach --sha 876059decac7 --config prod_like --workers 3 --out <đường dẫn tuyệt đối trong worktree>/qa/personas/runs/week3-1123-student-reach-2026-12-19` và cùng lệnh với `--config date_only_sky_on`. Mã thoát 0 chỉ khi các đối chứng đạt; số dưới 30 không làm lệnh đỏ. Cần `make -C vendor/swisseph` |
| Thời gian | ~11 phút mỗi cấu hình (tính cả đối chứng) |

## Đối chứng (đều đạt ở cả hai cấu hình)

| Đối chứng | Kết quả |
|---|---|
| Bó sinh viên `pending` ép trên registry bản sao | 24 người (12 mỗi nhóm) đi 29 ngày: 0 bó đủ, 0 dòng lẻ lên thẻ |
| Thẻ chỉ có 2/3 dòng bó sinh viên | Không tính là bó đủ; thẻ đủ ba dòng thì tính |
| Người ngoài nhóm | Hồ sơ không thuộc nhóm nào chỉ có `week_note`; nhóm sinh viên chỉ chứa đúng segment của mình |
| Bó đã duyệt (đối chứng dương) | Có người trong từng nhóm sinh viên được phục vụ bó đủ ba dòng (A: 4 và 5; B: 2 và 3); cổng đỏ nếu cả hai nhóm cùng 0 |
| Cờ tắt, bó sếp/làm ca `pending`, bó sếp/làm ca duyệt giả lập, thẻ thiếu dòng của sếp | Như báo cáo 18.12, đạt |
| Lỗi dựng hồ sơ | Người lỗi ghi `setup_error`, không tính là gặp (lần này 0 lỗi) |

Hai lỗi của chính bộ đo đã bắt được và sửa **trước** khi ghi số cuối: bó sinh viên đã duyệt được phục vụ cho người sếp bị đếm là "rò" trong đối chứng `pending` của sếp/làm ca (nay ép `pending` cả ba tập), và ngược lại cho đối chứng `pending` sinh viên. Hai lần chạy đầu bị bỏ.

## Test chạy

`apps/api/tests/scripts/test_persona_reach.py` (35 test, qua `collab-test-guard`): thêm luật nhóm sinh viên (53 và 58), bốn bó đọc từ registry, câu dẫn trước cảnh, thẻ thiếu dòng không tính, tổng hợp hai nhóm (bó của đúng nhóm, cách khớp cũ), cổng đỏ cho từng đối chứng sinh viên hỏng hoặc thiếu, Daily thật phục vụ một bó sinh viên rồi ép `pending` thì không còn, và tệp số máy đã lưu (18.12 và 19.12) vẫn khớp tổng hợp.

## Cổng (AGENTS.md)

- **Tài liệu / hợp đồng:** #1123 AC3 và #1120 AC4; báo cáo 12.12 và 18.12; US-21 (xoay vòng Daily). Không đổi API, migration, copy hay hợp đồng.
- **Bảo mật:** chỉ chạy tại máy, không endpoint mới, không token, không log dữ liệu cá nhân mới. Việc thay `uuid.uuid4` chỉ xảy ra trong tiến trình đo.
- **Riêng tư:** chỉ hồ sơ giả hư cấu; tệp số máy không có ngày/giờ/nơi sinh, tọa độ hay chữ người gõ. Không thu, suy hay gửi thêm dữ liệu cá nhân; App Privacy, Data Safety và chính sách quyền riêng tư không đổi.
- **Nguồn đã kiểm:** mã hiện tại (`persona_reach.py`, `daily_psychology.py`, `copy_approval.py`, `copy_registry.json`), báo cáo 12.12 và 18.12, #1123 và #1120 kèm comment. Không có chuẩn bên ngoài đổi liên quan.

## Giới hạn còn lại (chưa đo)

1. Mô phỏng không thay người thật và không thay quyền release.
2. Mỗi người giả đi một phiên khách 29 ngày; số "gặp" là mức sàn của một phiên, người thật không mở Daily mỗi ngày nên thực nhận ngoài đời nhỏ hơn.
3. "Mở", "làm hết", điểm "thấy được hiểu", tỉ lệ mở tab, luật chung (hại ≤ 3%, không lộ dữ liệu) cho sáu nhóm: chưa đo.
4. Mỗi bộ chỉ có chữ chưa qua người thật; ảnh 360/390 là việc đã xong ở báo cáo 12.12, không lặp lại ở đây.
5. Chưa có số so trước/sau #1256 cho hai nhóm sinh viên, vì không có lần đo cùng bộ đo trước #1256.

## AC còn mở

- **#1123 AC3:** chưa đạt (cả hai nhóm dưới 30 ở A và B). Vẫn cần quyết định của người giữ bộ đo về số người giả hoặc cách đo (đã ghi trước ở báo cáo 12.12), áp cho cả mốc nền lẫn lượt sau.
- **#1123 AC4:** chưa đủ bằng chứng (không đổi).
- **#1120 AC4:** làm ca (0/96), sếp (9/51 và 6/51) dưới 30; chỉ-ngày-sinh dưới 30 ở cấu hình A; "mở / làm hết" chưa đo.
