# Lý do bài thay thế của Daily: cách lưu để quay lại bản trước vẫn đọc được

- Ngày ghi: 12.12.2026. Việc: #1117 AC2, PR #1152, mức **L** (thêm giá trị vào enum công khai `DailyNoteResponse.fallback_reason`, `product-development-process.md` §0).
- Thứ tự thật, không ghi lùi: code của PR (mã `no_window_stable_factor`, cách chọn bài) và Plan gốc của #1117 có trước. Sau review của Codex (REQUEST_CHANGES ở head `a0bf70ba`, 12.12.2026), phần lưu trữ, mức L, nghiên cứu bên ngoài, kịch bản QC và bằng chứng trình duyệt được làm sau đó. Plan bổ sung đăng trên PR trước khi sửa mã: https://github.com/honghanh153-creator/la-lanh/pull/1152#issuecomment-7654716720. File này **không** phải biên bản trước code và không phải lời duyệt của owner hay Codex.

## Vấn đề

Cột `daily_notes.fallback_reason` là text, không ràng buộc giá trị. Bản trước (base `collab/integration` @ `4c8d4d25`) đọc bằng `FallbackReason(row.fallback_reason)` ở `daily/postgres.py` (đường `get_or_create`, `find`) và ném `ValueError` với mã lạ. `_refresh` thoát sớm khi `content_version`, `persona_version`, `chart_snapshot_id` không đổi, nên dòng đã lưu không được viết lại. Hậu quả nếu lưu mã mới thẳng vào cột rồi quay lại bản trước: `GET /v1/daily-note`, mood, lưu, chia sẻ (mọi đường đọc Note đó) lỗi cho tới hết ngày.

## Các cách

| | Cách | Được | Mất |
|---|---|---|---|
| A | **Cột lưu mã cũ cùng nghĩa (`ambiguous_sun`); mã mới nằm trong phần mã hóa của dòng (`content_ciphertext`)** | Không migration, không bước tay khi quay lại, bản trước đọc được (bỏ qua khóa lạ); API vẫn trả mã mới; "gần ranh giới cung" không nằm trong cột rõ | Cột và API lệch nhau cho đúng một mã (có chủ ý, có test); thống kê SQL trên cột sẽ gộp mã mới vào `ambiguous_sun` |
| B | Nâng `content_version` để bản cũ làm mới dòng | Không đổi cách lưu | Chỉ `get_or_create` gọi `_refresh`; `find` và các đường đọc theo chủ giải mã thẳng và vẫn ném lỗi. Không đủ |
| C | Script chuyển mã mới về mã cũ trước khi quay lại | Cột đúng nghĩa | Cần bước tay đúng lúc, dễ quên, quay lại gấp là lúc dễ quên nhất |
| D | Bản đọc mới chịu mã lạ, thêm ràng buộc hoặc migration | Chống lỗi về sau | Không giúp bản **trước** đọc dòng mới (đó là lỗi cần chặn); migration dùng chung là việc chồng lấn |
| E | Không lưu mã mới, tính lại khi đọc | Không đổi cách lưu | Dòng đã lưu không có đủ dữ liệu để tính lại ở đường đọc (cần lá số và khoảng giờ), thêm lời gọi engine vào đường đọc; đổi hành vi theo ngày |

**Chọn A.** Mã cũ được chọn là `ambiguous_sun` vì cùng nghĩa với bài người dùng thấy ("Chưa chốt được cung Mặt Trời", bài trung tính "Đừng vội rep."), và bản trước đã phục vụ đúng cặp này cho hồ sơ chỉ có ngày sinh.

## Hệ quả

- Ánh xạ nằm ở một chỗ: `_ROLLBACK_SAFE_COLUMN` trong `daily/postgres.py`; mã khác không đổi. Thêm một mã mới về sau phải quyết định nó có thuộc bảng này không. Test `test_a_stored_new_reason_row_is_readable_by_the_previous_release` giữ quy tắc cho mã hiện có.
- Dòng cũ không có khóa `fallback_reason` trong phần mã hóa vẫn đọc như trước. Dòng có khóa mà cột không khớp ánh xạ thì bản mới tin cột (không tin khóa), nên một dòng bị sửa tay không đổi nghĩa lặng lẽ.
- Cách quay lại: không có bước tay. Dòng đã lưu với mã mới được bản trước đọc là `ambiguous_sun`.
- Không migration, không đổi cột, không đổi contract OpenAPI/TS ngoài enum đã có trong PR.

## Nghiên cứu bên ngoài (mục 1b)

- Quy tắc "mở rộng rồi thu hẹp" (expand/contract) cho thay đổi lược đồ có thể quay lại: bản ghi do code mới ghi phải đọc được bởi code cũ cho tới khi code cũ hết được dùng. Dự án này gọi đó là "rollback floor" (`product-development-process.md` G4). Cách A là một dạng: thêm thông tin mới ở nơi code cũ bỏ qua (trường lạ trong JSON), giữ nghĩa cũ ở nơi code cũ đọc.
- Không thêm thư viện hay bên thứ ba. Không tìm lời giải GitHub nào cần chép; giải pháp là mẫu của repo (`ReadingCandidate` ghi cùng ý ở G4).
- Luật dữ liệu cá nhân Việt Nam: xem mục G8 trong `docs/foundation/la-lanh-daily-note-fallback-contract.md`.

## Threat model ngắn (G7, mức L)

| Luồng | Rủi ro | Xử lý |
|---|---|---|
| Mã mới ghi vào cột rõ | Lộ "giờ sinh không chắc và Mặt Trời gần ranh giới" cho người đọc DB/backup/log ở dạng rõ | Cột chỉ giữ `ambiguous_sun`; mã chính xác nằm trong phần AES-GCM cùng khóa với nội dung Note |
| Khóa trong phần mã hóa bị sửa | Đổi nghĩa lặng lẽ | Chỉ tin khi khớp ánh xạ của cột; mã lạ không có trong enum làm `ValueError` rõ, không chạy tiếp |
| Quay lại bản trước | Lỗi đọc hàng loạt | Cách A, có test dòng-mới-đọc-bằng-bộ-đọc-cũ |
| Phản hồi API | Mã mới đã công khai trong enum; không thêm trường | Không đổi phiên, quyền, route, log, link chia sẻ |

## Kịch bản QC thủ công ngắn (mức L, 360/390 px)

1. Hồ sơ tổng hợp: sinh `1990-03-21`, giờ gần đúng (buổi tối), nơi sinh trong danh mục. Mở Hôm nay (`/home`) và Note (`/note/today`) ở 360 và 390 px.
2. Mong đợi: thẻ bài đọc từ kế hoạch bài đọc (không nói cung Mặt Trời trong căn cứ); khi không có bài đọc thì bài "Đừng vội rep." với nhãn đã duyệt; không có chữ kỹ thuật; không cuộn ngang.
3. Đối chứng: sinh `1990-09-01`, cùng giờ gần đúng: vẫn đọc theo cung Mặt Trời Xử Nữ.
4. Máy làm sẵn: `apps/web/tests/e2e/daily-no-window-stable-factor.spec.ts` (6 test) và ảnh ở `docs/reviews/2026-12-12-1117-no-window-evidence/screens/`. Kiểm tay trên máy thật chưa làm.
