# Trang chủ gọn sau khi sửa màn đầu: lượt đo ảnh 30.12.2026 (home-compact-v1)

**Kết quả: phép đo thay thế ĐẠT ngưỡng ghi trước** (`mean_on_minus_off_min = 0`), nhưng sát ngưỡng.
AC-HG14 đúng nguyên văn (so với mốc Tuần 3) vẫn chưa được đo, như README của phép đo đã ghi trước.
Người giả là mô phỏng, không phải người dùng thật.

Cách đo, phiếu chấm, ngưỡng và công cụ: `qa/personas/home-compact/` và `scripts/home-compact-measure.mjs`
của PR #1596 (chưa gộp lúc đo). Dùng nguyên, không sửa. Mã app đem đo: `f07c7894`.

## Số liệu

34 người giả nhóm `low_digital`, đủ cả hai bản, cùng Note, cùng ngày.

| | Cờ tắt | Cờ bật |
| --- | --- | --- |
| Điểm "thấy được hiểu" trung bình | 2,529 | 2,559 |
| Số người ở điểm 1 / 2 / 3 / 4 / 5 | 2 / 12 / 20 / 0 / 0 | 0 / 15 / 19 / 0 / 0 |
| Màn đầu bị chấm là rối (`roi`, không dùng để kết luận) | 0 | 24 |

Chênh từng người (bật trừ tắt): +0,029. Cao hơn: 5 người; bằng: 25; thấp hơn: 4.

Ca kiểm: Note lỗi 1 điểm, chữ trái hoàn cảnh 1 điểm, hai màn chữ khớp đều 5 điểm, hai màn lặp lệch 1 và 0 điểm.
Không thiếu điểm, lượt hợp lệ. Lượt trước (#1596, bố cục cũ): 2,647 và 2,529, không đạt, rối 30/34. Hai lượt
khác ngày nên khác Note, không so điểm giữa hai lượt.

## Cái chưa tốt

- 24/34 màn đầu bản gọn vẫn bị chấm là rối; bản cũ 0/34. Nhiều lý do nhắc nhiều nút và chữ bị cắt.
- Điểm cả hai bản thấp (quanh 2,5: "chung chung"). Bố cục không sửa được chuyện đó.
- Hướng tiếp theo nếu muốn bớt rối: đưa Note lên trước Lá và câu hỏi cảm xúc (phải đổi AC-HG02).

## Ảnh ví dụ (cùng người, cùng Note, 360×640)

[cờ tắt](P087-off-first360.png), [cờ bật](P087-on-first360.png).

## Chỗ khác thường

- Lần chạy công cụ đầu dừng trước khi chụp màn nào: worktree chưa build thư viện lịch thiên văn nên API không
  sẵn sàng. Build (`make -C vendor/swisseph`) rồi chạy lại; chỉ có một lượt chụp và một lượt chấm.
- Log API của lượt chụp có 10 dòng `sqlite3.OperationalError` (nội dung bị ẩn). Cả 38 người vẫn dựng xong,
  màn lỗi duy nhất là ca kiểm cài sẵn.
- Giám khảo: bốn Claude Sonnet subagent mới, được dặn chỉ đọc thư mục của mình; vẫn nhận hướng dẫn chung của
  repo nên không mù tuyệt đối. Cả bốn tự ghi tệp điểm. Không có giám khảo Codex đối chiếu.
- Người chạy lượt đo cũng là người sửa bố cục.

Tệp: `report.json`, `scores.json` (mục, người, bản, giám khảo, điểm, lý do). Không lưu toàn bộ ảnh.
