# US-26 Note Tuần: bảng AC → caller → test (20.12.2026)

Việc: #1115, #1114, #1113. Người viết: Claude (line L1). Đây là kiểm tra bằng máy trên code ở `collab/integration`, không phải người dùng thật. Cờ `week_note_enabled` vẫn tắt.

Mục đích: mỗi AC-W của [US-26](../user-stories/US-26-doc-note-tuan.md) có một test chạy qua đúng caller thật, hoặc ghi rõ còn hở. Tìm theo nhãn `AC-W..` chỉ thấy một phần vì nhiều test không mang nhãn, nên bảng này đối chiếu theo hành vi.

Cách đọc cột: **API** = `apps/api/tests/week_note/`, **Web** = `apps/web/src/features/week/WeekNotePage.test.tsx`, **E2E** = `apps/web/tests/e2e/week-note.spec.ts` (360/390 px, trình duyệt thật, API giả bằng dữ liệu tổng hợp).

| AC | Caller thật | Test | Trạng thái |
|---|---|---|---|
| W01 Vào tab Tuần | Lối vào ở Note ngày, `GET /v1/week-note` | E2E "entry, read and back at 360 and 390px"; API `test_session_is_required_and_every_error_is_no_store` | đạt |
| W02 Chưa có hồ sơ | Màn `/week` | Web "goes home when the server has the week note switched off, and to the birth page when there is no profile" | đạt |
| W03 Đọc bản tuần | Màn `/week` | Web "reads the week: range, precision sentence, headline, claims…"; E2E (đủ 360/390) | đạt |
| W04 Quay lại | Nút quay lại, liên kết Note hôm nay | Web (cùng test W03); E2E "entry, read and back…" | đạt |
| W05 Chỉ tuần hiện tại | Route, client | API `test_any_query_parameter_is_refused_and_never_echoed`, `test_only_get_exists_and_no_week_history_route_exists`; Web "keeps nothing of its own: no storage write, no URL change"; E2E (không tham số) | đạt |
| W06 Phát lại trong tuần | `WeekNoteService.read` | API `test_week_is_the_current_vietnam_week_and_replays_exactly`, `test_replay_returns_identical_text_and_refs`, `test_overlapping_reads_of_one_owner_replay_exactly_one_note`, `test_overlapping_builds_on_a_cold_engine_equal_the_sequential_ones` | đạt (SQLite; chưa Postgres) |
| W07 Đổi tuần | Route, màn đọc | API `test_the_note_does_not_change_when_the_week_turns_over_but_the_next_read_does`; Web nhóm "the week ends while reading…"; E2E "the week ends while reading…", hai ca lệch đồng hồ (#1167) | đạt |
| W08 Đổi dữ liệu nền | Route, bộ nhớ truy vấn | API `test_a_birth_correction_gives_a_new_snapshot_and_a_new_note`, `test_a_birth_correction_that_lands_during_a_build_never_serves_the_old_note`; Web "a successful answer for a changed snapshot replaces the open week"; E2E tương ứng | đạt |
| W09 Không lệch Note ngày | `build_week` so với Note ngày phục vụ | API `test_week_consistency.py` (200 cặp, 6 cặp âm), `test_week_served_daily.py::test_every_ready_pair_passes_against_the_served_daily`, `test_week_c4_renderer_decision.py` (cách so C4, #1289) | đạt, theo cách so renderer đã chốt ở ma trận §6.4 |
| W10 Loading ≤ 4 giây | Màn đọc | Web "past 4 seconds of loading it stops loading and offers a retry"; E2E "error, then retry reads; a slow answer stops loading after 4 seconds" | đạt |
| W11 Insufficient | Route + màn | Web "insufficient is its own state…"; E2E "insufficient is stated plainly…"; API `test_no_factor_means_insufficient_and_no_sentence` | đạt |
| W12 Lỗi | Màn đọc | Web "error shows a retry that reloads and then reads", "a ready answer without content is an error"; E2E; API `test_session_is_required…` (lỗi không phản chiếu input) | đạt |
| W13 Offline có bản | Màn đọc | Web "offline after reading this week keeps that copy, labelled as not updated"; E2E "offline: empty offline with retry; after reading, the same week is kept" | đạt |
| W14 Offline không bản / bản cũ | Màn đọc | Web "offline never shows a copy of an earlier week as this week", "offline with no earlier copy is an empty offline state"; E2E | đạt |
| W15 Không nút chết | Màn đọc, lối vào | E2E "switched off: no entry on the daily note, and /week goes home", "switched off after a good read…"; Web các ca lối vào ẩn khi tắt/lỗi | đạt cho lối vào, quay lại, thử lại, xem tuần mới; không có nút nào khác |
| W16–W18 Mức chắc | `build_week` + câu mức chắc | API `test_approximate_time_uses_only_stable_placements_never_transits_or_moon`, `test_date_only_never_reads_moon_house_or_angle_and_needs_a_certain_sign`, `test_date_only_reader_is_never_given_moon_house_or_angle`; E2E "the precision sentence follows the server's label" | đạt |
| W19 Không nâng mức chắc | `build_week` | API `test_a_week_never_claims_a_contact_the_daily_cannot_use`, `test_day_keys_follow_what_the_real_daily_planner_accepts`; matrix C3 | đạt |
| W20 Quyền sở hữu | Route | API `test_session_is_required_and_every_error_is_no_store`, `test_two_guests_never_see_each_other_and_no_personal_value_leaks`, `test_any_query_parameter_is_refused…`, `test_week_reads_are_bounded_per_peer` | đạt |
| W21 Không dữ liệu mới | Route, client | API `test_no_table_is_added_for_the_week_so_nothing_needs_erasing`, `test_claims_only_cite_listed_factors_and_carry_no_personal_values`; Web "keeps nothing of its own"; E2E (storage trước/sau bằng nhau, không ghi) | đạt |
| W22 Nội dung an toàn | `render` / `_claim_for` | Matrix C6 (danh sách ngắn trên 200 tuần mẫu) **và mới** API `test_week_claim_safety.py`: dựng **toàn bộ** câu catalog có thể sinh, quét nhóm từ chẩn đoán, định mệnh, dự báo, lời khuyên rủi ro cao; có phép thử âm | đạt cho catalog giữ chỗ. Câu thật (#1303, đã gộp, còn `pending`) có thêm test từ khoá và luật "câu đầu nói về người đọc" trong `test_week_copy.py`; đây chỉ là lưới thô, **không chứng minh cả bộ đạt W22**, người duyệt phải đọc từng câu |
| W23 Xoá | `clearChartDerivedData`, không có bảng mới | API `test_no_table_is_added_for_the_week_so_nothing_needs_erasing`; **mới** `clearChartDerivedData.test.ts` "withdraws the week note with the rest of the chart-derived reads"; Web "the open week does not outlive its data being withdrawn from memory" | đạt (máy chủ không lưu gì; trên máy chỉ có bộ nhớ truy vấn) |
| W24 A11y | Màn đọc | E2E 360/390, 200% chữ, bàn phím + focus, 44 px, axe; **mới** E2E 320/430 px với giảm chuyển động, vùng thông báo `role=status`, không có animation | đạt trên trình duyệt thật; **chưa kiểm bằng trình đọc màn hình thật** |

## Còn mở (không đánh dấu đạt)

- Điểm chấm "thấy được hiểu" ≥ 3,5 và chấm riêng tăng ≥ 0,2: L4 chấm theo giả định mở 100%, đây là mô phỏng, chưa xác nhận trên người thật.
- **Tỉ lệ mở tab Tuần ≥ 25%: chưa đo, chỉ người thật đo được.** Không ép hiện để tăng số.
- Chạy ghi chồng đọc trên Postgres: chưa có Postgres ở máy này.
- Chữ tuần còn `pending` (116 câu trong registry, đã gộp ở #1303); duyệt chữ do Codex, không thuộc PR này. Test chữ chỉ bắt các cách nói đã gặp ở hai vòng review.
- Trình đọc màn hình thật (VoiceOver/TalkBack): chưa kiểm.
