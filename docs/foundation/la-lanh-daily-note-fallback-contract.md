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

Hai điều chưa đổi: bài đã lưu cho hôm nay của người đã mở trước khi phát hành giữ nguyên (mỗi ngày một dòng, không ghi đè); cột `fallback_reason` là `String(32)` và không có ràng buộc giá trị, nên không cần migration. Cột không giữ mã mới: để bản trước còn đọc được dòng khi quay lại, mã mới được lưu trong cột như `ambiguous_sun` và mã chính xác nằm trong phần mã hóa của dòng; API vẫn trả `no_window_stable_factor` (quyết định ở `docs/decisions/2026-12-12-daily-ly-do-bai-thay-the-luu-tru.md`).

## Câu của Plan và trạng thái duyệt

Câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."

- Nằm trong `apps/api/app/domains/content/copy_registry.json` với id `daily-note.fallback.no-window-stable-factor`, category `reading`, trạng thái **pending**, không có người duyệt, ngày hay digest.
- Theo `copy_approval`, câu pending không bao giờ được phục vụ. Người dùng thấy nhãn đã duyệt "Chưa chốt được cung Mặt Trời" ở `context_label` cho đến khi Codex duyệt câu này (`scripts/codex-copy-review.mjs`) và entry thành approved kèm digest đúng; khi đó `context_label` là câu Plan (87 ký tự, giới hạn cột 96).
- Bản `scripts.fallback_approval` chỉ ghim câu đã duyệt, nên thêm câu pending không đổi `docs/operations/fallback-approval.json`.

## Dữ liệu cá nhân (cổng G8)

Sửa sau review của Codex (12.12.2026): bản đầu của mục này nói giá trị mới "không tiết lộ độ gần ranh giới cung" và kết luận không có trường dữ liệu nào thay đổi. Cả hai ý sai.

**Mã `no_window_stable_factor` là dữ liệu suy ra từ dữ liệu sinh.** Điều kiện sinh ra nó chính là: giờ sinh không chính xác, và Mặt Trời của ngày sinh đó nằm gần ranh giới cung đến mức một giờ khác trong khoảng có thể đổi cung. Nó được suy ra trong `service.py::_snapshot_for`, lưu theo khách (guest) cùng Note của ngày, và trả về trong `GET /v1/daily-note`. Người có quyền đọc dòng này biết được ít nhất hai điều về người đó mà trước đây dòng không nói: giờ sinh người đó đưa vào không chắc, và ngày sinh nằm sát ngày chuyển cung. Đây là dữ liệu cá nhân theo Điều 2 khoản 1 Luật 91/2025/QH15 ("dữ liệu số hoặc thông tin dưới dạng khác xác định hoặc giúp xác định một con người cụ thể"), gắn với ngày sinh (dữ liệu cơ bản, NĐ 356/2025 Điều 3 khoản 2) và nơi sinh (Điều 3 khoản 4). Hồ sơ chiêm tinh suy ra vẫn cần xem kỹ theo `AGENTS.md` mục 3.

### Bảng trước và sau

| Mục | Trước PR | Sau PR |
|---|---|---|
| Thu thập từ người dùng | Ngày sinh, nơi sinh, giờ hoặc khoảng giờ (đã có) | Không đổi; không thêm trường, không hỏi thêm, không đồng ý mới |
| Suy ra | `ambiguous_sun`, `incomplete_natal_chart`, `missing_sun` | Thêm `no_window_stable_factor`: giờ không chính xác và Mặt Trời gần ranh giới cung |
| Lưu: cột `daily_notes.fallback_reason` (chữ rõ) | Một trong 4 mã cũ hoặc null | Vẫn một trong 4 mã cũ hoặc null. Mã mới được lưu là `ambiguous_sun`, nên cột rõ **không** chứa suy luận mới |
| Lưu: phần mã hóa `content_ciphertext` (AES-GCM, cùng khóa với nội dung Note) | Tiêu đề, nội dung, nhãn | Thêm khóa `fallback_reason` chỉ khi là mã mới |
| Thời hạn lưu, xuất, xóa | Theo Note ngày: hết hạn hoặc xóa cùng Note và phiên của khách | Không đổi; mã mới nằm trong cùng dòng nên đi theo cùng đường xóa, không có bảng hay bản sao mới |
| Trả ra | `fallback_reason` trong `DailyNoteResponse` cho chính chủ phiên | Thêm giá trị enum; cùng chủ phiên, cùng `Cache-Control: no-store` |
| Log, URL, chia sẻ, bên thứ ba | Không có | Không có. Mã không vào log mới, không vào link chia sẻ hay thẻ chia sẻ, không gửi nhà cung cấp AI hay SDK |
| Mục đích | Chọn bài Daily | Cùng mục đích: tránh đọc một cung có thể sai (tối thiểu hóa: bài trung tính thay vì đoán) |

Kết luận: số loại dữ liệu thu thập không đổi; có **một suy luận mới** về người dùng, được giữ ở mức thấp nhất làm được (không vào cột rõ, không vào log, không rời phiên của chính chủ). Vì sao lưu mà không tính lại khi đọc: xem `docs/decisions/2026-12-12-daily-ly-do-bai-thay-the-luu-tru.md`.

### Nguồn chính thức đã đọc (truy cập 12.12.2026)

- Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, Công báo số 971+972, 24.7.2025, bản PDF của Cổng Công báo Chính phủ: https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf. Đã đọc văn bản: Điều 2 khoản 1 (định nghĩa dữ liệu cá nhân), Điều 3 khoản 2 và 3 (đúng phạm vi và mục đích; lưu phù hợp mục đích), Điều 4 khoản 1 (quyền biết, đồng ý hoặc rút lại, xem và chỉnh sửa, yêu cầu cung cấp, xóa, hạn chế xử lý, phản đối), Điều 9 (đồng ý: tự nguyện, biết rõ loại dữ liệu và mục đích, theo từng mục đích, im lặng không phải đồng ý), hiệu lực từ 01.01.2026.
- Nghị định 356/2025/NĐ-CP ngày 31.12.2025, Công báo số 18 ngày 18.01.2026: https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/356signed-1768638052103952849513.pdf. Đã đọc: Điều 3 (danh mục dữ liệu cơ bản: khoản 2 ngày tháng năm sinh, khoản 4 nơi sinh, khoản 11 thông tin khác gắn với một con người cụ thể), Điều 4 (danh mục dữ liệu nhạy cảm: không có mục nào khớp rõ ràng với giờ sinh hay hồ sơ chiêm tinh), hiệu lực 01.01.2026.

### Điều chưa kiểm được, nói thẳng

- Không phân loại được chắc chắn mã mới là "cơ bản" hay "nhạy cảm": danh mục của Điều 4 không nêu giờ sinh, hồ sơ chiêm tinh hay suy luận từ chúng. Cách thận trọng đã áp dụng: coi là dữ liệu cá nhân gắn với dữ liệu cơ bản, bảo vệ như dữ liệu trong cùng dòng (mã hóa, không log, không chia sẻ). Không có văn bản hướng dẫn nào đã đọc nói riêng về "dữ liệu suy ra".
- Chưa đọc các điều về đánh giá tác động xử lý dữ liệu và thông báo vi phạm của Luật và Nghị định, nên không kết luận việc có phải lập hồ sơ đánh giá cho thay đổi này hay không. Việc đó cần người có thẩm quyền xem; không do PR này quyết.
- Chưa đối chiếu hướng dẫn mới hơn của Bộ Công an hay văn bản sau 18.01.2026, và chưa đối chiếu chính sách App Privacy của Apple, Data Safety của Google Play bản hiện hành: PR này không thêm thu thập hay chia sẻ nên khai báo hiện có là đối tượng cần kiểm lại khi phát hành, không phải thứ PR này sửa.
- Chữ về quyền riêng tư và đồng ý cho người dùng (màn hình sinh, chính sách) chưa được đọc lại cho khớp với suy luận mới; xem mục "Việc cho owner trước phát hành" ở thân PR.

## Đối chiếu yêu cầu

- #1117 AC2, phần API: đạt (xem test `apps/api/tests/daily/test_no_window_stable_factor.py`).
- US-06 AC05 (giờ gần đúng không coi là chính xác), AC06 (giờ không rõ không tạo nhà, cung Mọc): bài không đọc nhà hay cung Mọc, và không đọc cung Mặt Trời khi nó có thể sai.
- US-07 AC14: không khẳng định chắc; bài trung tính không nêu cung.
- Còn lại: web chưa đọc `fallback_reason` để hiện riêng; câu Plan chờ duyệt copy; bài đọc của planner (`readings`) có đường fallback riêng, không đổi ở đây.
