# Bản nháp câu privacy: chip "Mình đang…" được nhớ trên máy (#707)

Trạng thái: **pending**. Người duyệt: **chưa có**. Chữ privacy là việc của owner (R2 loại 3): owner duyệt từng chữ, chữ chưa duyệt **chặn phát hành, không chặn merge**. Bản này **không nằm trong** `copy_registry.json`, không nằm trong code, không được phục vụ cho ai. Cờ `SITUATION_CHIP_ON` vẫn `false`.

Nhập vào `copy_registry.json` (loại `privacy`, `pending`, không người duyệt) là **một bước tuần tự sau**, làm bằng một PR registry riêng khi kho chữ không bị PR khác giữ. Bước đó không thuộc PR này.

## Căn cứ

- Quyết định của owner ngày 18.11.2026, trả lời "ab2" trên #707: chip được nhớ trên máy người dùng giữa các lần mở; chỉ trên máy, không gửi lên máy chủ, không vào nhật ký, báo lỗi, đường link hay ảnh; có nút xóa ngay cạnh chip; tự xóa khi người dùng xóa lịch sử, xóa hồ sơ hoặc đăng xuất.
- Mẫu giọng: câu owner đã duyệt `privacy.la-line-device-memory` (19.11.2026), ngắn, đời thường, không nói cơ chế (R15).

## Hai câu đề xuất (để owner sửa, duyệt hoặc bỏ)

| Mã đề xuất | Chỗ dùng | Chữ đề xuất (pending) |
|---|---|---|
| `privacy.situation-chip-device-memory` | Câu trên trang `/privacy` | "Lá nhớ lựa chọn trong mục Mình đang… ngay trên máy này, để lần sau bạn không phải chọn lại. Lựa chọn đó không gửi đi đâu. Bạn bấm Bỏ chọn là xoá ngay; xoá lịch sử, xoá hồ sơ hay đăng xuất cũng xoá nó." |
| `privacy.situation-chip-notice` | Dòng ngắn ngay dưới chip (chỉ nếu owner muốn có) | "Lá nhớ lựa chọn này trên máy bạn. Bấm Bỏ chọn là xoá." |

Điều chữ phải đúng với việc app làm (đã có test): chỉ nằm trên máy; không gửi đi; Bỏ chọn xoá ngay; xoá lịch sử, xoá hồ sơ, đăng xuất và đổi phiên xoá nó.

Điều chữ chưa nói (owner quyết): người dùng máy dùng chung. App không cho người đăng nhập khác thấy lựa chọn này, nhưng người cầm máy xem được bộ nhớ trình duyệt bằng công cụ của trình duyệt. Có ghi vào câu hay không là việc của owner.

## Còn lại

- Owner duyệt từng chữ (hoặc bỏ dòng dưới chip); sau đó PR registry riêng nhập, PR nhỏ thêm dòng thông báo vào chip và trang `/privacy`, rồi mới tới lệnh bật cờ (R2 loại 4).
- Nếu owner quyết không cần thông báo, cần ghi quyết định đó bằng chữ của owner.
