# #1120 Tuần 3: nghiệm thu output thật (15.12.2026)

Đây là **mô phỏng và kiểm máy**, không phải người dùng thật. Kết luận: **chưa đạt, #1120 giữ OPEN**. Chỉ có một mốc đo được bằng máy (200 cặp tuần–ngày) và nó đạt. Mọi mốc cần điểm chấm hoặc tỉ lệ mở đều **chưa đo**, vì chưa có đường đo thật cho chúng (lý do ở từng mục).

## Điều kiện chạy (AC1, AC5)

| Mục | Giá trị |
|---|---|
| SHA | `1a45bcccdd0f4e78128ea0e23005d67a7e49ef7b` (collab/integration, 15.12) |
| Cờ | `week_note_enabled` mặc định `False`, không bật cờ nào; bộ đo gọi thẳng hàm dựng tuần, không qua cờ. Không production, không DB thật, không mạng |
| Bộ đo | `apps/api/scripts/week_matrix.py` (manifest v2, hạt giống `week-matrix-v1`, 40 đơn vị + dự phòng); `qa/personas/personas-1000.json` (đếm); test sẵn có |
| Lệnh | `uv run --directory apps/api python -m scripts.week_matrix --sha 1a45bcccdd0f --out ../../qa/personas/runs/week3-1120-2026-12-15/week_matrix.json`, chạy qua `scripts/collab-test-guard.mjs` (R10) |
| Chưa có baseline trước/sau | Không có bản "trước" cùng bộ đo cho các mốc dưới. Không dùng số trong bảng Plan ("26% mở; 3,38"...) làm nền so sánh, đúng cách đo của Plan |

## AC2, Note Tuần

| Mốc | Kết quả | Trạng thái |
|---|---|---|
| 200 cặp tuần–ngày không nói ngược nhau | 225 cặp đã xét, **200 cặp đạt tính**, **0 mâu thuẫn** (6 loại C1–C6 đều 0); 6 cặp cố ý sai đều bị bắt; 0 lệch khi phát lại; 5 đơn vị thiếu dữ kiện (25 cặp) không tính, dùng 5 đơn vị dự phòng; tỉ lệ thiếu ngoài thiết kế 7,9% (≤10%) | **Đạt** (theo bộ đo) |
| Người mở chấm ≥ 3,5 | Không đo. Cần giám khảo AI (không dùng trong việc này) hoặc người thật | **Chưa đo** |
| Mở tab Tuần ≥ 25% | Không đo. Mô phỏng người giả chưa có tab Tuần; thêm mô hình mở sẽ là luật tự đặt, không phải output thật. Tab sau cờ `week_note_enabled`=OFF nên chưa có người thật nào thấy | **Chưa đo** |

Giới hạn của 200 cặp (từ bộ đo): cặp lấy từ các hàm lập kế hoạch Daily dùng, **chưa so với đường Daily thật được phục vụ** (PR #1160 chưa merge); nội dung tuần `week-content-v1-pending` và catalog `week-catalog-v0-pending` còn chờ duyệt; đổi phiên bản chỉ là một chuỗi giả; không có chặn số thống kê.

## AC2, Không có giờ sinh

| Mốc | Kết quả | Trạng thái |
|---|---|---|
| Người chỉ có ngày sinh | Bộ 1000 có **300** người chỉ ngày sinh, **200** giờ gần đúng, 500 giờ chính xác. Trong bộ tuần: 12 đơn vị chỉ-ngày-sinh sẵn sàng (60 cặp, 0 mâu thuẫn), 12 giờ gần đúng (60 cặp), 16 chính xác (80 cặp) | Số mẫu có; **điểm chưa đo** |
| Chấm ≥ 3,5; không thấp hơn exact quá 0,2; chấm riêng tăng ≥ 0,2 | Cần giám khảo AI/người thật; không có | **Chưa đo** |
| Không câu nói chắc quá mức, không House/Rising khi giờ chưa chắc | Test máy hiện có xanh (mục "Test chạy" bên dưới). Đây là kiểm luật, không phải điểm cảm nhận | Đạt phần kiểm máy |
| Hiển thị lý do trên web | PR #1140 còn nháp; fallback #1152 chờ owner. Chưa có output để chấm | **Thiếu bằng chứng** |

## AC3, Người đi làm

| Nhóm | Người giả (bộ 1000) | Output thật có sẵn ở SHA này | Kết luận |
|---|---|---|---|
| Làm ca | 96 (shift_work 46 + shift_work_young 50): 52 chính xác, 15 gần đúng, 29 chỉ ngày sinh | 7 bó nháp (#1118), **21/21 dòng còn `pending`** trong `copy_registry.json`; chưa duyệt, chưa phục vụ | **Thiếu bằng chứng**, không chấm thay |
| Áp lực từ sếp | 51 (difficult_boss): 23 chính xác, 12 gần đúng, 16 chỉ ngày sinh | 7 bó (#1119), **21/21 dòng `approved`** trong registry | Có chữ đã duyệt; **chưa có đường chọn theo nhóm** (bản nháp ghi rõ "bộ chọn theo nghề chưa có và không xây", chọn theo tình huống) và chưa có người giả nào được phục vụ bó này, nên điểm nhóm sếp **chưa đo** |
| Câu chê "không hợp ca làm, giờ giấc" giảm một nửa | Cần cùng phân loại câu chê ở hai lượt; chưa có lượt "sau" | **Chưa đo** |

Giám khảo hiện có (`judge-prompt.md`) là mô hình AI, ngoài phạm vi việc này nên không chạy lượt chấm mới.

## AC4, cỡ mẫu và ba bước

Quy tắc: cần ≥ 30 người giả thực tới tính năng; dưới đó ghi "chưa đủ bằng chứng".

| Nhóm | Người đủ điều kiện (trong bộ) | Người giả **thực tới** tính năng | Kết luận |
|---|---|---|---|
| Tab Tuần | 1000 | 0 (mô phỏng chưa có tab; cờ OFF) | **Chưa đủ bằng chứng** |
| Chỉ ngày sinh | 300 | 0 được chấm | **Chưa đủ bằng chứng** (mẫu đủ, chưa chạy) |
| Làm ca | 96 | 0 (bó chưa duyệt) | **Chưa đủ bằng chứng** |
| Áp lực từ sếp | 51 | 0 (chưa có đường chọn/phục vụ trong mô phỏng) | **Chưa đủ bằng chứng** |

Ba bước gặp / mở / làm hết: cả ba chưa có số cho các tính năng này, ghi tách riêng là "chưa đo"; không ép tỉ lệ mở bằng cách đẩy lên màn hình. Luật chung (hại từng loại ≤ 3%, không lộ dữ liệu, chấm riêng tăng ≥ 0,2 hoặc gửi/rủ +5 điểm): **chưa đo** cho cả bốn nhóm. Về lộ dữ liệu, các test riêng tư sẵn có không bị đụng tới và bộ đo không ghi ngày sinh thật (hồ sơ là dữ liệu tổng hợp từ hạt giống).

## Test chạy (qua guard, SHA trên)

`uv run --directory apps/api pytest -q tests/readings/test_no_birth_time_facts.py tests/readings/test_date_only_sky.py tests/birth/test_approximate_houses_withheld.py tests/week_note tests/content/test_shift_worker_daily_draft.py tests/content/test_boss_pressure_daily_draft.py tests/content/test_boss_pressure_registry_import.py tests/content/test_shift_worker_registry_import.py`: **193 passed**, 0 lỗi.

## Cổng (AGENTS.md)

- Tài liệu/hợp đồng: đối chiếu Plan §Tuần 3 và §Cách đo, issue #1120 AC1–AC5. Không đổi API, migration hay copy người dùng.
- Bảo mật: chỉ chạy tại máy, không endpoint, không token, không log dữ liệu cá nhân mới.
- Riêng tư: chỉ dùng hồ sơ giả; không thu hay suy thêm dữ liệu; Apple/Google/privacy policy không đổi.

## Việc còn mở (để #1120 giữ OPEN)

1. Tuần: cần đường đo mở tab và điểm chấm (người thật hoặc giám khảo được cho phép); chờ #1160 để so đường Daily thật; chờ owner duyệt nội dung tuần.
2. Không giờ sinh: chờ #1140 (lý do web), #1152 (fallback); cần lượt chấm trước/sau cùng cohort.
3. Làm ca: duyệt 7 bó (21 dòng pending) rồi mới chấm. Áp lực từ sếp: cần đường phục vụ bó cho đúng nhóm trước khi đo.
4. Cả bốn nhóm: chưa nhóm nào có ≥ 30 người giả thực tới tính năng.
5. Mô phỏng không thay người thật và không thay quyền release.
