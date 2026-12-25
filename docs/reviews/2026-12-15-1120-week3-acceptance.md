# #1120 Tuần 3: nghiệm thu output thật (15.12.2026)

Đây là **mô phỏng và kiểm máy**, không phải người dùng thật. Kết luận: **chưa đạt, #1120 giữ OPEN**. Chỉ có một mốc đo được bằng máy (200 cặp tuần–ngày) và nó đạt, kèm một điều kiện: so với Daily phục vụ, 0 mâu thuẫn C4 chỉ đúng khi cắt hậu tố renderer của Daily; cách so này chờ root xác nhận (xem cập nhật 15.12 chiều). Mọi mốc cần điểm chấm hoặc tỉ lệ mở đều **chưa đo**, vì chưa có đường đo thật cho chúng (lý do ở từng mục).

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

**Cập nhật 15.12 chiều (SHA `6fa2659794cb`, collab/integration sau khi gộp #1160):** #1160 đã merge và có `apps/api/scripts/week_matrix_served.py`, so cùng 200 cặp với đường Daily thật được phục vụ (`ReadingApplicationService.project(DAILY_NOTE)`). Chạy lại qua `scripts/collab-test-guard.mjs`: 225 cặp xét, 225 có Daily phục vụ, **200 cặp đạt tính, 0 mâu thuẫn (C1–C6 đều 0) khi so renderer theo phiên bản gốc** (script cắt hậu tố kho nội dung Daily, hàm `renderer_base`), 5 đơn vị thiếu dữ kiện không tính, `reference_matrix_all_checks_pass` true. **Điều kiện:** nếu so nguyên chuỗi renderer thì C4 đỏ ở 225/225 cặp (`c4_pairs_if_renderer_compared_verbatim`: 225, dòng 73 của tệp số máy). Matrix §6 (`docs/foundation/la-lanh-week-day-consistency-matrix.md`) ghi việc chọn cách so chờ root xác nhận, nên "0 C4" **không phải** kết luận đã chốt rằng tuần và Daily tương thích đủ phiên bản. Số máy: `qa/personas/runs/week3-1120-2026-12-15/week_matrix_served-6fa2659794cb.json`. Lệnh: `uv run --directory apps/api python -m scripts.week_matrix_served --sha 6fa2659794cb --out ...`. Bảng trên vẫn là số của SHA `1a45bcccdd0f` (đường planner); câu "chưa so với Daily phục vụ" của bản đầu đã **lỗi thời**. Không bật cờ, không DB thật (kho đọc trong bộ nhớ). Không có chặn thống kê (`not_covered` trong tệp).

Giới hạn còn lại của 200 cặp: cách so renderer ở trên chưa được root xác nhận (hậu quả: 0 C4 là có điều kiện, 225 nếu so nguyên chuỗi). Script hiện tại (sau #1227, 16.12) trả mã thoát 0 chỉ khi đủ ba cổng `exit_gates`: 0 cặp mâu thuẫn, ≥ 200 cặp `ready` đã phục vụ và đạt, ma trận tham chiếu xanh. Số 225 cặp so nguyên chuỗi chỉ được in ra, không phải một cổng, nên mã thoát 0 không chứng minh C4 sạch theo cách so nguyên chuỗi. Cặp ban đầu lấy từ các hàm lập kế hoạch Daily dùng; nội dung tuần `week-content-v1-pending` và catalog `week-catalog-v0-pending` còn chờ duyệt; đổi phiên bản chỉ là một chuỗi giả; không có chặn số thống kê.

## AC2, Không có giờ sinh

| Mốc | Kết quả | Trạng thái |
|---|---|---|
| Người chỉ có ngày sinh | Bộ 1000 có **300** người chỉ ngày sinh, **200** giờ gần đúng, 500 giờ chính xác. Trong bộ tuần: 12 đơn vị chỉ-ngày-sinh sẵn sàng (60 cặp, 0 mâu thuẫn), 12 giờ gần đúng (60 cặp), 16 chính xác (80 cặp) | Số mẫu có; **điểm chưa đo** |
| Chấm ≥ 3,5; không thấp hơn exact quá 0,2; chấm riêng tăng ≥ 0,2 | Cần giám khảo AI/người thật; không có | **Chưa đo** |
| Không câu nói chắc quá mức, không House/Rising khi giờ chưa chắc | Test máy hiện có xanh (mục "Test chạy" bên dưới). Đây là kiểm luật, không phải điểm cảm nhận | Đạt phần kiểm máy |
| Hiển thị lý do trên web | PR #1140 đã merge nhưng hai câu lý do còn `pending` trong sổ copy và bị ẩn (`apps/web/src/features/insights/precisionReasonCopy.ts` dòng 7–25, `approved: false`), nên người dùng chưa thấy; fallback #1152 vẫn mở (cập nhật 15.12 chiều). Chưa có output để chấm | **Thiếu bằng chứng** |

## AC3, Người đi làm

| Nhóm | Người giả (bộ 1000) | Output thật có sẵn ở SHA này | Kết luận |
|---|---|---|---|
| Làm ca | 96 (shift_work 46 + shift_work_young 50): 52 chính xác, 15 gần đúng, 29 chỉ ngày sinh | 7 bó nháp (#1118), 21 dòng trong `copy_registry.json`. **Cập nhật 15.12 chiều (SHA `6fa2659794cb`): 8 dòng `approved` (Codex, 15.12), 13 dòng còn `pending`; không bó nào đủ 3 dòng duyệt** (ví dụ `daily.bundle.changed-plan.15`: headline và scene duyệt, action pending; registry dòng ~16805–16840), nên `approved_bundle_ordinals` (`apps/api/app/domains/content/copy_approval.py` dòng 422–444, chỉ nhận bó đủ 3 phần) không trả bó nào và Daily không phục vụ chữ làm ca. Bản đầu ghi "21/21 pending" là **lỗi thời** | **Thiếu bằng chứng**, không chấm thay |
| Áp lực từ sếp | 51 (difficult_boss): 23 chính xác, 12 gần đúng, 16 chỉ ngày sinh | 7 bó (#1119), **21/21 dòng `approved`** trong registry | Có chữ đã duyệt (21/21 `approved`, Codex 14.12). **Cập nhật 15.12 chiều:** có đường phục vụ thật nhưng **theo tình huống, không theo nhóm nghề**: `apply_daily_psychology` gọi `approved_bundle_ordinals(issue.key)` (`apps/api/app/domains/readings/daily_psychology.py` dòng 1481–1500) và test `test_real_daily_caller_serves_the_approved_boss_pressure_lines` (`apps/api/tests/content/test_boss_pressure_registry_import.py` dòng 133) xác nhận caller thật phục vụ các dòng này. Bản đầu ghi "chưa có đường phục vụ" là **sai một phần**. Vẫn **không có bộ chọn theo nhóm "áp lực từ sếp"** và chưa chạy lượt người giả nào đếm người nhóm này thực nhận bó, nên điểm nhóm sếp **chưa đo** |
| Câu chê "không hợp ca làm, giờ giấc" giảm một nửa | Cần cùng phân loại câu chê ở hai lượt; chưa có lượt "sau" | **Chưa đo** |

Giám khảo hiện có (`judge-prompt.md`) là mô hình AI, ngoài phạm vi việc này nên không chạy lượt chấm mới.

## AC4, cỡ mẫu và ba bước

Quy tắc: cần ≥ 30 người giả thực tới tính năng; dưới đó ghi "chưa đủ bằng chứng".

| Nhóm | Người đủ điều kiện (trong bộ) | Người giả **thực tới** tính năng | Kết luận |
|---|---|---|---|
| Tab Tuần | 1000 | 0 (mô phỏng chưa có tab; cờ OFF) | **Chưa đủ bằng chứng** |
| Chỉ ngày sinh | 300 | 0 được chấm | **Chưa đủ bằng chứng** (mẫu đủ, chưa chạy) |
| Làm ca | 96 | 0 (chưa bó nào đủ 3 dòng duyệt) | **Chưa đủ bằng chứng** |
| Áp lực từ sếp | 51 | 0 được đếm (chữ được phục vụ theo tình huống; chưa có lượt mô phỏng đếm người nhóm này nhận bó) | **Chưa đủ bằng chứng** |

Ba bước gặp / mở / làm hết: cả ba chưa có số cho các tính năng này, ghi tách riêng là "chưa đo"; không ép tỉ lệ mở bằng cách đẩy lên màn hình. Luật chung (hại từng loại ≤ 3%, không lộ dữ liệu, chấm riêng tăng ≥ 0,2 hoặc gửi/rủ +5 điểm): **chưa đo** cho cả bốn nhóm. Về lộ dữ liệu, các test riêng tư sẵn có không bị đụng tới và bộ đo không ghi ngày sinh thật (hồ sơ là dữ liệu tổng hợp từ hạt giống).

## Test chạy (qua guard, SHA trên)

`uv run --directory apps/api pytest -q tests/readings/test_no_birth_time_facts.py tests/readings/test_date_only_sky.py tests/birth/test_approximate_houses_withheld.py tests/week_note tests/content/test_shift_worker_daily_draft.py tests/content/test_boss_pressure_daily_draft.py tests/content/test_boss_pressure_registry_import.py tests/content/test_shift_worker_registry_import.py`: **193 passed**, 0 lỗi.

## Cổng (AGENTS.md)

- Tài liệu/hợp đồng: đối chiếu Plan §Tuần 3 và §Cách đo, issue #1120 AC1–AC5. Không đổi API, migration hay copy người dùng.
- Plan mức M có so phương án: [comment RECEIVED trên #1120](https://github.com/honghanh153-creator/la-lanh/issues/1120#issuecomment-7716714256), đăng 14.12 22:57 UTC, trước khi mở PR #1196 (22:59 UTC). Plan so hai phương án: thêm mô hình tab Tuần vào mô phỏng (loại) và chỉ chạy máy trên output thật (chọn). Body của #1196 không dẫn link này; link được bổ sung ở fix-forward #1210.
- Bảo mật: chỉ chạy tại máy, không endpoint, không token, không log dữ liệu cá nhân mới.
- Riêng tư: chỉ dùng hồ sơ giả; không thu hay suy thêm dữ liệu; Apple/Google/privacy policy không đổi.

## Việc còn mở (để #1120 giữ OPEN)

1. Tuần: cần đường đo mở tab và điểm chấm (người thật hoặc giám khảo được cho phép); đường Daily thật đã so (200/200 khi so renderer theo phiên bản gốc, xem cập nhật ở AC2); chờ duyệt nội dung tuần (`week-content-v1-pending`).
2. Không giờ sinh: #1140 đã merge nhưng hai câu lý do còn pending và ẩn; chờ duyệt copy và #1152 (fallback); cần lượt chấm trước/sau cùng cohort.
3. Làm ca: duyệt nốt 13 dòng pending để có bó đủ 3 phần rồi mới chấm. Áp lực từ sếp: chữ đã phục vụ theo tình huống; cần lượt người giả đếm đúng nhóm nhận bó trước khi đo.
4. Cả bốn nhóm: chưa nhóm nào có ≥ 30 người giả thực tới tính năng.
5. C4 với Daily phục vụ: root xác nhận cách so renderer (phiên bản gốc hay nguyên chuỗi, matrix §6). Tới lúc đó "0 C4" chỉ là kết quả có điều kiện; nếu chọn nguyên chuỗi, 225/225 cặp đang đỏ và cần xử lý hậu tố Daily trước khi báo đạt.
6. Mô phỏng không thay người thật và không thay quyền release.

## Cập nhật 20.12: cách so renderer (C4) đã chốt

Mục 5 ở trên (chờ root xác nhận cách so renderer) đã được chốt do Claude theo lệnh chị 19.12.2026: C4 so theo **phiên bản gốc** của renderer. Lý do, giới hạn và test khóa nằm ở [ma trận §6.4](../foundation/la-lanh-week-day-consistency-matrix.md). Số 225 cặp khi so nguyên chuỗi vẫn được in trong báo cáo như thông tin, không phải cổng. "0 mâu thuẫn" nay là kết quả của cách so đã chốt, không còn là kết quả có điều kiện chờ xác nhận. Các mốc về điểm chấm và tỉ lệ mở tab vẫn **chưa đo**; tỉ lệ mở ≥ 25% chỉ người thật đo được.
