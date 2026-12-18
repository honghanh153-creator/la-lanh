# Chip "Mình đang…" (#706) trên trình duyệt, 360 và 390 px

Bằng chứng cho #1084 (sửa tiếp sau review tự động của PR #1080). Ảnh do `apps/web/tests/e2e/situation-chip-width.spec.ts` chụp, project `mobile-chromium` (iPhone 13, WebKit), dữ liệu tổng hợp, API giả.

Cờ `SITUATION_CHIP_ON` trong mã nguồn vẫn là `false`; bản build thật không có chip (ca đầu của spec). Ảnh lấy từ một bản build riêng chỉ dựng trong lúc chạy test, trong đó module cờ trả `true`. Bản build đó nằm trong `test-results/`, không phát hành.

| Ảnh | Nội dung |
|---|---|
| `home-390-chip.png` | Home 390 px, chip ở giữa màn, chưa chọn |
| `home-390-chip-story.png` | Home 390 px, chọn "Đang tìm việc", hiện một chuyện và nút "Bỏ chọn" |
| `home-360-chip.png` | Như trên ở 360 px |
| `home-360-chip-story.png` | Như trên ở 360 px |

Spec kiểm ở cả hai độ rộng và cả hai project: nút cao ≥ 44 px, không bị cắt, không nằm dưới thanh tab, không cuộn ngang; Enter và Space chọn; "Bỏ chọn" trả focus; không có request, URL, tiêu đề, storage, cookie hay history nào đổi trong lúc dùng chip.

Thiếu sót có thật: #706 không có comment Plan trước khi code (§7.2). Bản ghi phương án viết sau khi làm nằm ở [comment trên #706](https://github.com/honghanh153-creator/la-lanh/issues/706#issuecomment-7455630983), ghi rõ là viết sau.
