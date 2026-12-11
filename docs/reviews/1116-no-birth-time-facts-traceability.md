# #1116 Không có giờ sinh: chỉ dùng dữ kiện chắc (bảng yêu cầu, caller, test)

Tuần 3 của kế hoạch 7 tuần. Đối chiếu trước khi sửa (AC1); phần "Đủ" giữ nguyên.

| Yêu cầu | Caller / code | Test | Kết luận |
|---|---|---|---|
| US-06 AC03 giờ exact/approx/unknown, lưu kèm precision | `birth/service.py` `_resolve_time`, `add_supplement` | `tests/birth/test_approx_window.py` | Đủ |
| US-06 AC05 approx không coi là exact | `_effective_precision`, planner trả `precision=approximate` | `tests/readings/test_application.py` (approximate), `tests/readings/test_no_birth_time_facts.py::test_projection_of_an_approximate_chart...` | Đủ |
| US-06 AC06 unknown: không House/Rising | `date_only_reduction`, `readable_chart`, `chart_for_config` | `tests/readings/test_date_only_sky.py`, `tests/birth/test_historical_offset_charts.py` | Đủ |
| US-06 AC13 / US-07 AC06 không House/Rising khi giờ chưa chắc | chart lưu cho giờ gần đúng **vẫn có houses/angles**; `POST /birth-profile/supplement` và `GET /birth-profile` trả nguyên | không có | **Hở (G2)** |
| US-07 AC06 chỉ factor ổn định trong cả khoảng | `readings/planner.py` `time_stable_bodies` | `test_planner.py`, nhưng giả định mọi khoảng ngắn hơn 1 ngày | **Hở (G1)**: khoảng "Đêm" rộng ±25 giờ |
| AC2 thiếu nơi sinh thì nới khoảng | thiếu nơi: không dựng được lá giờ gần đúng, rơi về lá chỉ có ngày sinh (±14 giờ, không Mặt Trăng) | `tests/birth/test_approximate_houses_withheld.py::test_an_approximate_time_without_a_place...`; `interval_transits` tests cho zone None | Đủ, thêm test |
| AC2 khoảng theo múi giờ nơi sinh | `daily/sky_selection.contact_eligibility`, `interval_transits.window_half_width_days` | `tests/daily/test_sky_selection.py`, `test_interval_transits.py` | Đủ; planner chưa dùng cùng định nghĩa (G1) |
| US-07 AC07 truy vết config/ephemeris/content | `ReadingPlan.config_hash`, `knowledge_version`, revision `renderer/content/rules/gate` version, `InsightReading.provenance` | `test_no_birth_time_facts.py::test_projection...`, `::test_approximate_plan_reads_only_sign_placements...` | Đủ, thêm test |
| US-21 AC08 ngày sinh: không Mặt Trăng, cung mọc, nhà | `date_only` plan, `sky_selection.natal_domains` | `tests/readings/test_date_only_sky.py` | Đủ |
| AC4 snapshot/replay, không dữ liệu sinh trong URL/log/share | snapshot giữ nguyên chart; chỉ phản hồi bỏ houses/angles | `test_projection...` (replay cùng revision), `tests/privacy` | Đủ |

## Hai chỗ hở và bằng chứng đỏ rồi xanh

- **G1** `time_stable_bodies` coi mọi khoảng ngắn hơn một ngày (nửa ngày mỗi bên). Khoảng "Đêm" (lưu 23:00, có thể chứa mọi giờ trong ngày dương lịch) và mốc giờ không phải 5 mốc ban ngày rộng ±25 giờ. Ví dụ 21.03.1990 23:00: Mặt Trời đi qua 0 độ Bạch Dương trong khoảng nhưng vẫn được đọc. Sửa: `astro/birth_window.py` (một định nghĩa khoảng) và planner dùng bề rộng đó. Đỏ cũ: 3 test (đêm 23:00, mốc 07:30, ca Mặt Trời). Xanh mới: cả file.
- **G2** API trả houses/angles (cung Mọc tại giữa khoảng) cho giờ gần đúng. Sửa ở route `birth_profiles.py`; snapshot lưu giữ nguyên. Đỏ cũ: 3 test (dawn, noon, night). Xanh mới: cả file.

## Còn lại, không sửa ở PR này

- Khoảng giờ theo múi giờ nơi sinh được suy từ giờ trung điểm, mặc định múi giờ Việt Nam (danh mục nơi sinh chỉ có Việt Nam; test khóa điều này).
- `contact_eligibility` (daily) mặc định múi giờ Việt Nam khi thiếu zone, còn `interval_transits` nới sang "Đêm"; hai chỗ chưa nối vào request path, thuộc vùng daily, chưa sửa.
- Mặt Trăng và góc chiếu của lá giờ gần đúng vẫn có trong phản hồi thô của `/birth-profile` (kèm nhãn `time_precision`); các màn đọc đã lọc qua `readable_chart`.
