# #1118 — Bộ chữ người làm ca: soát cả thẻ và đo qua route Daily thật (31.12.2026)

- Đầu đã đo: `collab/integration` `ff77ab87`. Không đổi runtime, câu chữ, registry hay engine.
- US/AC: US-03 AC18, US-21 AC11; issue #1118 AC1–AC4.
- Test giữ lại: `apps/api/tests/content/test_shift_worker_served_cards.py`.
- Mọi người đọc trong tài liệu này là persona tổng hợp. Mô phỏng không phải người dùng thật.

## 1. Kết luận

Hai bộ vừa đủ duyệt (`decision-fatigue.14`, `quick-reply.13`) **đã tới người đọc thành thẻ đủ bộ** qua `GET /v1/daily-note`, cùng năm bộ còn lại. Không có bộ chọn "người làm ca": bộ đã duyệt đi vào vòng tình huống chung, nên người ngoài nhóm cũng gặp. Soát cả thẻ thấy một lỗi ghép câu (mục 4, F1) chưa sửa.

## 2. Số đo qua route thật

Cách đo: hàm `run_persona` của `apps/api/scripts/persona_reach.py` (tạo người đọc, gọi Daily qua HTTP trong tiến trình, `WINDOW_DAYS` = 29 ngày, từ mốc `PRODUCTION_DAILY_VARIETY_FROM`), UUID cố định bằng `install_seeded_uuids`, chạy với bản nháp người làm ca (`DRAFTS["shift_worker"]`). "Đủ bộ" nghĩa là headline, scene và việc thường cùng một bộ, cùng một ngày. "Trước" là cùng lượt đo nhưng ép ba câu duyệt ở #1603 về pending (`tests/content/copy_state.registry_with_pending`).

Nhóm làm ca = persona thuộc `SEGMENTS["shift_worker"]`: 96 người, đủ 29 ngày, không lỗi dựng.

| Bộ | Trước (3 câu pending) | Sau (đã duyệt), nhóm làm ca | Sau, 904 persona còn lại |
| --- | --- | --- | --- |
| `changed-plan.14` | 2 | 2 | 22 |
| `changed-plan.15` | 0 | 0 | 13 |
| `decision-fatigue.14` | **0 (chưa phục vụ)** | **2** | 5 |
| `too-many-open-loops.13` | 1 | 1 | 20 |
| `capacity-before-agreement.15` | 2 | 2 | 19 |
| `automatic-caretaking.13` | 2 | 2 | 34 |
| `quick-reply.13` | **0 (chưa phục vụ)** | **6** | 31 |
| Người gặp ít nhất một bộ | 7/96 | 14/96 (14,6%) | 137/904 (15,2%) |

Đọc đúng: số là "người gặp bộ ít nhất một lần trong 29 ngày". Tỉ lệ hai nhóm gần bằng nhau nên không có nhắm riêng cho người làm ca. Phần lớn người làm ca (82/96) không gặp bộ nào trong cửa sổ này.

Test giữ lại đi bộ 9 persona chỉ định (6 nhóm làm ca, 3 ngoài nhóm), ép mọi bộ ngoài 7 bộ này về pending để lô duyệt sau không làm đỏ test. Ca âm: ép một phần bất kỳ (headline, scene hoặc việc) của hai bộ mới về pending thì bộ đó không còn được phục vụ.

## 3. Soát cả thẻ

Máy soát (test): cả 21 câu `approved`, người duyệt `codex`, chữ khớp bản nháp, digest đúng, NFC, không trùng câu trong registry, tag việc đúng digest và shape, hai khe việc nhẹ của mỗi tình huống đã duyệt; `registry_problems` và `bundle_problems` rỗng.

Người viết soát (không phải người dùng, không chấm điểm):

| Bộ | Cảnh (ca/giờ nghỉ) | Việc thường tự làm một mình? | Việc nhẹ | Ghi chú cả thẻ |
| --- | --- | --- | --- | --- |
| `changed-plan.14` | chuyển sang ca đêm, lịch ngủ/ăn | Có (ghi lịch, chọn giờ ngủ) | 2, đều một mình | đạt |
| `changed-plan.15` | quản lý hỏi ở lại thêm giờ | Không: nhắn bạn bè | 2, đều một mình | cảnh giả định tối đó có hẹn bạn; việc không buộc trả lời quản lý |
| `decision-fatigue.14` | hết ca đêm, chưa chọn món | Có | 2, đều một mình | đạt |
| `too-many-open-loops.13` | nghỉ giữa ca, việc dở | Có | 2, đều một mình | đạt |
| `capacity-before-agreement.15` | đồng nghiệp nhờ đổi ca | Không: nhắn đồng nghiệp trả lời nhận hay không | 2, đều một mình | được phép từ chối; không ép nhận |
| `automatic-caretaking.13` | vừa hết ca, được nhờ thêm | Không: nói với người nhờ | 2, đều một mình | đề nghị nghỉ trước hoặc dời hôm; không ép |
| `quick-reply.13` | dậy sau giấc ngủ ngày, tin nhắn nhóm | Một phần: đọc một mình, rồi trả lời | 2, đều một mình | đạt |

Không thấy câu trách người mệt, ép quyết định lớn, đoán nghề hay thu nhập. Cảnh nói "Khi bạn …" là giả định tình huống, nhưng người không làm ca đêm vẫn có thể gặp (F2).

## 4. Phát hiện chưa sửa

- **F1 — lời dẫn lĩnh vực không khớp cảnh (lỗi ghép, người đọc có giờ sinh chính xác).** `daily_psychology.lead_scene` gắn lời dẫn theo lĩnh vực của người đọc vào trước cảnh cố định. Ví dụ quan sát được qua route thật: "Trong công việc hoặc chuyện học, khi bạn vừa hết ca đêm, bạn đứng trước tủ lạnh …"; "Với người kia, khi bạn dậy sau giấc ngủ ban ngày, bạn thấy nhiều tin nhắn nhóm …"; "Với người kia, khi bạn chuyển sang ca đêm …"; "Trong giờ nghỉ ngơi, khi đồng nghiệp nhờ bạn đổi ca cuối tuần …". Câu lẻ đạt, ghép lại thì lệch nghĩa. Cơ chế dùng chung cho bộ Daily, không riêng người làm ca. Cần sửa ở engine (ngoài phạm vi PR này; nhiều PR Daily đang mở ở vùng đó).
- **F2 — không có bộ chọn "người làm ca".** 137/904 persona ngoài nhóm cũng gặp cảnh ca. Chọn theo nghề cần dữ liệu cá nhân mới: là quyết định sản phẩm, không làm ở đây. Ca âm "người ngoài nhóm không được thấy" vì vậy không áp dụng; test giữ hành vi thật.
- **F3 — câu bỏ qua chỉ có ở bản đủ giờ sinh chính xác.** Chỉ khi có `experiment` thẻ mới in "… bỏ qua". Người đọc còn lại thấy việc dạng chữ thường (kèm nút đổi việc nhẹ), không bị buộc làm nhưng không có câu bỏ qua. Cờ `keep_action_all_profiles` đang tắt; không đổi cờ. **Đã sửa sau đợt đo (31.12.2026):** trang note in câu bỏ qua đã phát hành "Không hợp với tình huống của bạn thì bỏ qua." dưới việc nhỏ cả khi server không gửi `experiment` (`ReadingContent.tsx`). Chỉ đổi web; không đổi API, cờ hay dữ liệu. Đính chính: cờ mặc định tắt trong code, còn theo `docs/operations/hetzner-supabase-release-runbook.md` production đã bật từ bản 28.11, nên khoảng hở áp dụng cho môi trường tắt cờ và note còn hiển thị sau khi đổi giờ hoặc nơi sinh. Bằng chứng: `2026-12-31-1118-skip-line-evidence/` (body thật của `GET /v1/daily-note`), `ReadingContent.test.tsx`, `daily-skip-line.spec.ts`.
- Việc nhẹ riêng của từng bộ trong bản nháp (`lighter.shift.*`) không được nhập hay phục vụ; thẻ dùng hai khe việc nhẹ đã duyệt của tình huống.

## 5. Trạng thái AC

| AC | Trạng thái | Bằng chứng / phần thiếu |
| --- | --- | --- |
| AC1 cảnh ca cụ thể, không đoán; đủ 4 phần | Đạt ở cấp bộ, có ghi chú | mục 3; việc nhẹ là khe của tình huống, không phải câu riêng của bộ; F1 có thể làm cảnh lệch |
| AC2 tự làm và bỏ qua; không trách, không ép | **Đạt một phần** | mục 3; ba việc thường cần liên hệ, đường một mình là việc nhẹ; câu bỏ qua thiếu với người không có giờ sinh chính xác (F3) |
| AC3 tags/shape/NFC/digest, soát cả thẻ, không trùng | Đạt | test + mục 3. Chữ "pending" trong AC là giai đoạn nhập kho (#1169); nay đã được Codex duyệt |
| AC4 caller/catalog, clarity, test, bảng trước/sau | Đạt | mục 2 và 6 |

Không khẳng định mốc điểm ≥ 3,5 hay giảm một nửa câu chê: hai mốc đó thuộc #1120 và chưa đo.

## 6. Cổng đã chạy

Chạy tại `apps/api`, qua `scripts/collab-test-guard.mjs`, ngày 31.12.2026:

| Lệnh | Kết quả |
| --- | --- |
| `python -m scripts.grammar_build --check` | exit 0, "grammar build current" |
| `python -m scripts.fallback_approval --check` | exit 0, "fallback approval current" |
| `python -m scripts.audit_content_matrix` | exit 0, 630 biến thể Daily |
| `python -m scripts.audit_daily_why_today` | exit 0, 1200 note giả, oracle 374/374 |
| `pytest` clarity ratchet, `test_shift_worker_*`, `test_persona_reach`, `test_daily_bundles` | 390 đạt, 0 lỗi, 0 bỏ qua |
| `mypy app tests scripts`; `ruff check` và `ruff format --check` tệp test mới | đạt |

Không tạo lại artifact nào vì không cổng nào đòi.

## 7. Bảo mật, quyền riêng tư

Không thêm thu thập, lưu hay gửi dữ liệu; không đổi route, quyền hay cờ. Test dùng persona tổng hợp và database tạm.
