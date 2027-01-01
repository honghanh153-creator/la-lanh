# #1114 Note Tuần API: AC1–AC4 → nơi gọi thật → test (31.12.2026)

Việc: #1114. Người viết: Claude. Bảng AC-W01..W24 đầy đủ ở [bảng 20.12](2026-12-20-us26-ac-test-map.md); tài liệu này chỉ đối chiếu 4 AC của #1114. Đây là kiểm bằng máy với dữ liệu tổng hợp trên SQLite, không phải người dùng thật. Cờ `week_note_enabled` vẫn mặc định tắt.

Nơi gọi thật cho cả bốn AC: `GET /v1/week-note` (`api/v1/routes/week_note.py`) → `WeekNoteService.read` → `build_week`.

Viết tắt tệp trong `apps/api/tests/week_note/`: **api** = `test_week_note_api.py`, **race** = `test_week_note_race.py`, **served** = `test_week_served_daily.py`, **evidence** = `test_week_note_contract_evidence.py` (thêm ở việc này).

| AC | Phần cần chứng minh | Test | Kết quả |
|---|---|---|---|
| AC1 | Phát lại cùng tuần, đủ phiên bản và `chart_snapshot_id` | api `test_week_is_the_current_vietnam_week_and_replays_exactly` | đạt |
| AC1 | Phát lại sau khi khởi động lại máy chủ (AC-W06) | evidence `test_a_restarted_server_replays_the_same_note_from_the_same_database` | đạt |
| AC1 | Đổi dữ liệu sinh là bản mới, không trộn bản cũ | api `test_a_birth_correction_gives_a_new_snapshot_and_a_new_note`; race `test_a_birth_correction_that_lands_during_a_build_never_serves_the_old_note` | đạt |
| AC1 | Không lịch sử, không lưu tuần | evidence `test_reading_the_week_stores_nothing_but_the_session_keep_alive`; api `test_no_table_is_added_for_the_week_so_nothing_needs_erasing`, `test_only_get_exists_and_no_week_history_route_exists` | đạt |
| AC1 | Không bịa: câu chỉ đến từ yếu tố có thật, không tiên đoán | `test_week_claim_safety.py`; `test_week_copy.py` | đạt |
| AC2 | 200 cặp tuần–ngày, C1–C6 bằng 0 | served `test_every_ready_pair_passes_against_the_served_daily`; `test_week_consistency.py`; `python -m scripts.week_matrix_served` | đạt: 200/200 cặp sẵn sàng, 0 mâu thuẫn |
| AC2 | exact qua route | api `test_week_is_the_current_vietnam_week_and_replays_exactly` | đạt |
| AC2 | approx chỉ dùng vị trí bền | evidence `test_an_approximate_time_reader_is_served_stable_placements_only` | đạt |
| AC2 | date-only có bầu trời công khai, không Mặt Trăng/nhà/góc | api `test_date_only_reader_is_never_given_moon_house_or_angle`; evidence `test_a_date_only_reader_with_a_configured_sky_is_served_public_sky_only` | đạt |
| AC2 | Thiếu dữ kiện thì nói thật, không nâng mức chắc cho đủ câu | api `test_date_only_reader_is_never_given_moon_house_or_angle` (qua route: insufficient, không chữ, không yếu tố); `test_week_note_domain.py::test_no_factor_means_insufficient_and_no_sentence`; `test_week_consistency.py::test_matrix_exit_status_does_not_count_insufficient_units_as_passing` | đạt |
| AC3 | Phiên và chủ sở hữu | api `test_session_is_required_and_every_error_is_no_store`, `test_two_guests_never_see_each_other_and_no_personal_value_leaks`; race (hai chủ đọc chồng) | đạt |
| AC3 | Phiên đã xoá không đọc được gì | evidence `test_an_erased_session_cookie_reads_nothing` | đạt |
| AC3 | Origin lạ không được trình duyệt cho đọc, giống Note ngày | evidence `test_a_foreign_web_origin_cannot_read_the_answer` | đạt, xem ghi chú 1 |
| AC3 | Tham số bị từ chối và không phản chiếu | api `test_any_query_parameter_is_refused_and_never_echoed` | đạt |
| AC3 | Lỗi dựng trả problem cố định, `no-store`, không lộ chuỗi lỗi ra phản hồi hay log | evidence `test_a_failed_build_answers_a_fixed_problem_without_the_failure_text` | đạt |
| AC3 | Giới hạn tần suất | api `test_week_reads_are_bounded_per_peer` | đạt |
| AC4 | Schema đã commit khớp route đang phục vụ | evidence `test_the_committed_openapi_contract_matches_the_served_week_route`; `pnpm contracts:check` (OpenAPI và TypeScript đều current) | đạt |
| AC4 | Yêu cầu bị huỷ giữa lúc dựng | evidence `test_a_cancelled_request_leaves_no_error_and_the_next_read_is_whole` | đạt |
| AC4 | Bản cũ (stale): qua tuần, sửa dữ liệu sinh | api `test_the_note_does_not_change_when_the_week_turns_over_but_the_next_read_does`; race (sửa giữa lúc dựng) | đạt phía API |
| AC4 | Mặc định tắt | api `test_route_is_off_by_default_and_never_builds_anything` | đạt |

## Ghi chú và giới hạn

1. **Chữ AC-W20 và hợp đồng §5 không trùng nhau.** AC-W20 ghi "thiếu Origin tin cậy … bị từ chối"; hợp đồng §5 ghi GET không cần CSRF và mọi route **ghi** phải có Origin tin cậy. Code theo hợp đồng và giống `GET /v1/daily-note`: máy chủ không từ chối GET theo Origin (trình duyệt cùng nguồn không gửi `Origin` cho GET); chặn trang lạ bằng danh sách CORS và cookie `SameSite=Lax`. Test ghi đúng hành vi này. Câu chữ AC-W20 nên được sửa cho khớp ở một PR tài liệu.
2. Cấu hình lá số (`config`, US-07) không phải tham số của Note Tuần: tuần đọc lá số của snapshot hiện tại và trả `chart_snapshot_id`.
3. Không lưu gì mới. Mỗi lần đọc có phiên chỉ gia hạn phiên khách, như mọi route đọc khác.
4. Chưa chạy trên Postgres. Ma trận 200 cặp dùng lá số tổng hợp và kho đọc trong bộ nhớ.
5. Huỷ và bản cũ phía web (màn `/week`) thuộc #1115 và đã có trong bảng 20.12; không chạy lại ở đây.
6. Lỗi 500 ngoài dự kiến (không phải lỗi dựng tuần) do khung ứng dụng trả, chung cho mọi route; việc này không kiểm header của trường hợp đó.
