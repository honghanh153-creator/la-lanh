# Lượt đo ảnh Trang chủ gọn ngày 30.12.2026 (home-compact-v1)

**Kết luận: KHÔNG ĐẠT.** Lượt hợp lệ (ca kiểm đúng, không thiếu điểm), nhưng bản cờ bật thấp hơn bản cờ
tắt, dưới ngưỡng ghi trước (`mean_on_minus_off_min = 0`). Không chạy lại, không sửa ngưỡng.

Người giả là mô phỏng, không phải người dùng thật. Đây là phép đo thay thế (xem [README](../../README.md));
AC-HG14 đúng nguyên văn vẫn chưa đạt.

## Số liệu

34 người giả nhóm `low_digital`, đủ cả hai bản, cùng Note, cùng ngày.

| | Cờ tắt | Cờ bật |
| --- | --- | --- |
| Điểm "thấy được hiểu" trung bình | 2,647 | 2,529 |
| Số người ở điểm 1 / 2 / 3 / 4 / 5 | 1 / 12 / 19 / 2 / 0 | 0 / 17 / 16 / 1 / 0 |
| Màn đầu bị chấm là rối (`roi`, không dùng để kết luận) | 0 | 30 |

Chênh trung bình từng người (bật trừ tắt): **−0,118**. Thấp hơn: 9 người; bằng: 20; cao hơn: 5.

Ca kiểm: Note lỗi 1 điểm, chữ trái hoàn cảnh 1 điểm, hai màn chữ khớp đều 5 điểm, hai màn lặp lệch 1 điểm
(trong giới hạn). Cả bốn giám khảo đều cho bản bật trung bình thấp hơn bản tắt (lệch 0,03–0,19).

## Thấy gì trên màn (quan sát của người chạy, không phải số đo)

Ví dụ cùng một người, cùng Note, 360×640: [cờ tắt](images/P087-off-first360.png),
[cờ bật](images/P087-on-first360.png). Ở bản gọn, màn đầu có nút Nghỉ, câu của Lá và hàng chọn cảm xúc đứng
trước thẻ Note; phần giải thích và "Thử một việc nhỏ" không còn thấy ở màn đầu. Đây là giả thuyết cho lần sửa
sau, chưa được kiểm riêng.

## Tệp

`capture.json` (bản mã `afd955c1`, giờ chạy, kết quả chụp; đã bỏ chữ trên màn), `manifest.json` (mục nào là
người nào, bản nào, giám khảo nào), `judge-1..4.json` (điểm và lý do), `report.json`. Không lưu 200 ảnh; chạy
`capture` lại sẽ dựng được màn tương tự, nhưng Note đổi theo ngày.

## Giới hạn và chỗ khác thường

- Giám khảo là Claude Sonnet subagent mới. Được dặn chỉ đọc thư mục của mình; chúng vẫn nhận phần hướng dẫn
  chung của repo như mọi subagent, nên "mù" không tuyệt đối. Không có giám khảo Codex đối chiếu (đường Codex
  sẵn có chỉ chấm chữ).
- Giám khảo 4 bị cổng agent của repo chặn khi ghi tệp điểm. Điểm lấy từ báo cáo cuối của chính giám khảo đó,
  người chạy chép lại vào `judge-4.json`; ba tệp còn lại do giám khảo tự ghi.
- Trong lúc chụp, log API có hai lỗi `sqlite3.OperationalError` (nội dung bị ẩn trong log). Cả 38 người vẫn
  dựng xong, màn lỗi duy nhất là ca kiểm cài sẵn.
- Trước lượt này có một lượt thử công cụ 2 người (không chấm). Sau đó sửa hai chỗ ở harness: màn lỗi cài sẵn
  không đòi khối gọn; ảnh cả trang chụp bằng khung cao để thanh tab không che chữ. Phiếu chấm và ngưỡng
  không đổi (commit `66d23a8b`, trước mọi lượt chạy).
- Một ngày, một múi giờ, chỉ người dùng mới mở lần đầu; không đo thói quen nhiều ngày, không đo chữ 200%.
- `scripts/home-compact-measure.test.mjs` chưa nằm trong `collab:test` vì `package.json` đang do PR #1582 giữ.
