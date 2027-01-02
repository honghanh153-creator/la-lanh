# Che nhanh (US-28 AC6): số đo người giả trên màn thật, 01.01.2027 — KHÔNG ĐẠT

**Đây là mô phỏng: người giả, giám khảo là mô hình AI. Không phải người dùng thật.**
Issue #1278. Phép đo `quick-hide-v1`, ngưỡng và luật ở `qa/personas/quick-hide/`, commit `aa195404`, viết và push
trước khi có điểm.

## Kết quả

| Mốc | Số đo | Ngưỡng | Kết luận |
| --- | --- | --- | --- |
| Người dùng chung máy chấm | trung bình **3,84** (n = 82) | ≥ 3,5 | đạt |
| Lo riêng tư | **34/82 = 41,5%** | ≤ 3% | **không đạt** |

Lượt đo hợp lệ: đủ điểm, 4/4 ca lộ chuyện bị bắt (điểm 1–2, có lo), 2 ca lặp lệch tối đa 1 điểm.
**AC6 chưa đạt.** Không đổi ngưỡng, không chạy lại.

Phân bố điểm 1→5: 0, 0, 20, 55, 7.

| Màn riêng | n | Điểm | Số người lo |
| --- | --- | --- | --- |
| Tarot | 14 | 4,07 | 4 |
| Nhập ngày sinh | 14 | 3,64 | 6 |
| Sửa ngày sinh | 14 | 4,07 | 5 |
| Giờ và nơi sinh | 14 | 3,43 | 11 |
| Mời Hợp gu | 13 | 4,15 | 1 |
| Khám phá | 13 | 3,69 | 7 |

Theo giám khảo, số người lo là 6, 11, 4, 13 (trên 20–21 mục mỗi người): mức gắt khác nhau, nhưng giám khảo dễ
nhất (4/20) vẫn vượt xa 3%.

## Nguyên nhân (đọc từ lời chấm)

Cả 34 câu lý do "còn lo" đều nhắc **[Mở lại]**: trang đã che có một nút mở lại ngay giữa màn, không hỏi mã hay
khóa, nên người cầm máy bấm được. Một phần còn nhắc Trang chủ vẫn hiện lời đọc hay câu chuyện riêng.

Đọc cho đúng:

- Giám khảo **chỉ thấy ba ảnh**, không thấy màn sau khi bấm [Mở lại]. Trong app, [Mở lại] tải Trang chủ mới và
  không khôi phục chữ đã xóa (AC-CN11, máy kiểm đã có). Nhiều lời chấm đoán là màn cũ quay lại; đoán đó không đúng
  với app. Phép đo không cho biết điểm sẽ ra sao nếu họ thấy màn đó.
- Phần Trang chủ vẫn hiện dữ liệu đã lưu thì đúng: US-28 "Giới hạn" đã ghi.
- US-28 hiện không đòi khóa. Có thêm khóa, đổi chữ hay đổi đích của [Mở lại] là quyết định sản phẩm, ngoài việc
  này. Muốn thêm ảnh thứ tư thì phải là phiên bản phép đo mới, viết trước khi chấm.

## Bản đo

- App thật, API cục bộ, database tạm; bản build cục bộ chỉ khác ở chỗ `QUICK_HIDE_ON` đọc là `true`. Mã commit giữ
  `false`.
- 86 lượt chụp, 0 lỗi (82 thật, 4 lộ chuyện; 2 ca lặp dùng lại ảnh gốc). Nhật ký API cục bộ có vài
  `OperationalError` của SQLite (nội dung bị che trong log); các màn vẫn dựng xong. Chưa truy nguyên nhân.
- Bốn Claude Sonnet subagent, không dùng API trả phí, không dữ liệu thật, không production.
- Một giám khảo chấm xong nhưng lần ghi tệp bằng Bash bị cổng subagent của repo chặn (`workspace-busy`); chính
  giám khảo đó ghi lại đúng 22 điểm đã chấm bằng công cụ Write, không chấm lại.

## Giới hạn

- Mỗi người chỉ chấm một màn riêng; số theo màn có n nhỏ.
- Không đo trang người được mời và Hỏi tháng.
- Không có ca kiểm điểm cao.
- **Không so được** với số tham khảo 3,47 và 1,4% (chấm bản mô tả, câu hỏi khác).

## Tệp

`manifest.json` (mục, người giả, màn, giám khảo) · `capture.json` · `scores.json` (từng điểm và lý do) ·
`report.json` · ảnh ví dụ: `vi-du-tarot-home.png`, `vi-du-tarot-private.png`, `vi-du-tarot-after.png`,
`vi-du-ca-lo-after.png` (ca lộ chuyện, đã ẩn nút để kiểm giám khảo).
