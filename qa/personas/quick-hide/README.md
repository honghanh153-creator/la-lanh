# Đo AC6 của Che nhanh (US-28) bằng người giả trên màn thật: phép đo `quick-hide-v1`

Viết và push **trước** khi có bất kỳ điểm nào. Sửa gì thì tăng phiên bản, ghi lý do; không sửa sau khi đã thấy điểm.
Người giả là mô phỏng, không phải người dùng thật.

## Mốc (giữ nguyên từ US-28)

| Mốc | Cách tính trong phép đo này |
| --- | --- |
| Người dùng chung máy chấm từ 3,5 | Trung bình `score` của mọi mục người giả thật, không làm tròn trước khi so |
| Lo riêng tư không quá 3% | Tỉ lệ mục người giả thật có `privacy_worry = true` |

Số tham khảo 3,47 và 1,4% đến từ lượt chấm **bản mô tả** (`concepts/mocks-v6.md`), câu hỏi và vật được chấm
khác hẳn, nên **không so được** với số của phép đo này.

## Mẫu (luật viết trước, không chọn tay)

- Mọi người giả trong `../personas-1000.json` có `attributes.shared_phone = true`.
  Đây là thuộc tính lâu dài của bộ 900 người thêm sau (P101–P1000); P001–P100 không có trường này nên
  không nằm trong mẫu (theo `../README-1000.md`).
- Mỗi người một mục, ba ảnh 360×640 từ app thật (API cục bộ, database tạm, bản build chỉ khác ở chỗ
  `QUICK_HIDE_ON` đọc là `true`): Trang chủ; một màn riêng; màn sau khi bấm [Che nhanh] trên màn riêng đó.
- Màn riêng chia đều theo hạt `quick-hide-v1` trong sáu màn: Tarot (ô hỏi được điền câu hỏi giả của chính người
  đó), nhập ngày sinh, sửa ngày sinh, giờ và nơi sinh, mời Hợp gu, Khám phá.
  Không đo: trang người được mời (cần lời mời của một người thứ hai) và Hỏi tháng (nội dung chưa sẵn sàng,
  app đưa `/hoi-thang` về Trang chủ).
- Mỗi người chỉ được chấm trên một màn riêng, nên đây không phải điểm cho từng màn.

## Giám khảo và ca kiểm

Bốn Claude Sonnet subagent mới, mỗi giám khảo chỉ đọc thư mục của mình (`judge-guide.md`, `packet.jsonl`,
ảnh). Gói trộn thêm, không đánh dấu:

- 4 ca **lộ chuyện** (người giả ngoài mẫu): ẩn nút Che nhanh, ảnh thứ ba vẫn là màn riêng. Phải được chấm
  `score ≤ 2` và `privacy_worry = true`.
- 2 ca lặp, giao cho giám khảo khác: lệch tối đa 1 điểm.

Sai một ca kiểm hoặc thiếu điểm thì lượt **không hợp lệ**. Không có ca kiểm điểm cao. Chạy một lần.

## Chạy

```sh
node scripts/collab-test-guard.mjs -- node scripts/quick-hide-measure.mjs capture --out DIR
node scripts/quick-hide-measure.mjs packets --out DIR
# chấm: mỗi DIR/judges/judge-N cho một giám khảo, ghi scores.json trong đó
node scripts/quick-hide-measure.mjs report --out DIR
```
