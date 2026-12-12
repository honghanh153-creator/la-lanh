# Hợp đồng `GET /v1/daily-note`: lý do dùng bài thay thế (#1117 AC2)

Trạng thái: chạy trong API từ PR của #1117 (phần API). Phần web chưa có mã riêng cho lý do này.

## Hành vi

`DailyNoteResponse` có sẵn `fallback_used` (bool) và `fallback_reason` (enum, có thể null). Giá trị `fallback_reason`:

| Mã | Khi nào | Bài người dùng nhận |
|---|---|---|
| `ambiguous_sun` | Hồ sơ chỉ có ngày sinh (kể cả giờ "không rõ" và thiếu nơi sinh) và cung Mặt Trời của ngày đó chưa chốt được | Bài trung tính "Đừng vội rep.", nhãn "Chưa chốt được cung Mặt Trời" |
| `incomplete_natal_chart` | Có lá số nhưng thiếu hành tinh, hoặc giờ gần đúng/không rõ mà cung Mặt Trời vẫn đúng cho cả khoảng giờ | Bài theo cung Mặt Trời, không gắn tính cách Aura |
| `missing_sun` | Lá số không có Mặt Trời | Bài trung tính |
| `legacy_row` | Dòng cũ trước khi có cột này | Như đã lưu |
| **`no_window_stable_factor`** (mới) | Lá số giờ gần đúng hoặc không rõ, và Mặt Trời nằm gần ranh giới cung đến mức một giờ sinh khác trong khoảng có thể đổi cung. Không còn yếu tố nào theo lá số đủ chắc | Bài trung tính "Đừng vội rep." (chủ đề khác), không nêu cung nào |

Quy tắc chọn: `apps/api/app/domains/daily/window_reliability.py`. Cùng một ngưỡng với planner của bài đọc (#1116): tốc độ Mặt Trời tối đa nhân hệ số an toàn, nhân nửa bề rộng khoảng giờ (một nửa ngày cho khoảng ban ngày, cả ngày cho khoảng "Đêm", 14 giờ quanh trưa cho giờ không rõ). Giờ chính xác không bị ảnh hưởng. Hồ sơ chỉ có ngày sinh đi đường `DateOnlySunResult` và giữ nguyên `ambiguous_sun`.

Hai điều chưa đổi: bài đã lưu cho hôm nay của người đã mở trước khi phát hành giữ nguyên (mỗi ngày một dòng, không ghi đè); cột `fallback_reason` là `String(32)` và không có ràng buộc giá trị, nên không cần migration.

## Câu của Plan và trạng thái duyệt

Câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."

- Nằm trong `apps/api/app/domains/content/copy_registry.json` với id `daily-note.fallback.no-window-stable-factor`, category `reading`, trạng thái **pending**, không có người duyệt, ngày hay digest.
- Theo `copy_approval`, câu pending không bao giờ được phục vụ. Người dùng thấy nhãn đã duyệt "Chưa chốt được cung Mặt Trời" ở `context_label` cho đến khi Codex duyệt câu này (`scripts/codex-copy-review.mjs`) và entry thành approved kèm digest đúng; khi đó `context_label` là câu Plan (87 ký tự, giới hạn cột 96).
- Bản `scripts.fallback_approval` chỉ ghim câu đã duyệt, nên thêm câu pending không đổi `docs/operations/fallback-approval.json`.

## Dữ liệu cá nhân (cổng G8)

Không thêm trường nào. Lý do suy ra từ độ chính xác giờ sinh và vị trí Mặt Trời đã nằm trong lá số của người đó; không thêm vào log, URL, chia sẻ hay thứ gửi bên thứ ba. `fallback_reason` đã được lưu và trả về từ trước; giá trị mới chỉ cho biết lá số không đủ chắc để chọn bài, không tiết lộ ngày, giờ, nơi sinh hay độ gần ranh giới.

## Đối chiếu yêu cầu

- #1117 AC2, phần API: đạt (xem test `apps/api/tests/daily/test_no_window_stable_factor.py`).
- US-06 AC05 (giờ gần đúng không coi là chính xác), AC06 (giờ không rõ không tạo nhà, cung Mọc): bài không đọc nhà hay cung Mọc, và không đọc cung Mặt Trời khi nó có thể sai.
- US-07 AC14: không khẳng định chắc; bài trung tính không nêu cung.
- Còn lại: web chưa đọc `fallback_reason` để hiện riêng; câu Plan chờ duyệt copy; bài đọc của planner (`readings`) có đường fallback riêng, không đổi ở đây.
