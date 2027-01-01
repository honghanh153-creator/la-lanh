# Đo Trang chủ gọn bằng ảnh màn hình (US-27 AC-HG14, phép đo thay thế)

Issue #1277. Viết trước mọi lượt chạy; ngưỡng ở [`thresholds.json`](thresholds.json), phiếu chấm ở
[`judge-guide.md`](judge-guide.md).

## Phép đo này là gì, không là gì

AC-HG14 đòi "cùng bộ người giả, cùng cách chấm với Tuần 3". Giám khảo sẵn có chỉ đọc chữ Daily từ API
nên không thấy Trang chủ; bố cục gọn là cờ của web. Vì vậy phép đo này **thay** cách chấm bằng chấm ảnh:

- so **cờ tắt** với **cờ bật** trên cùng một người, cùng Note, cùng ngày;
- điểm **không so được** với các lượt chấm chữ v1–v8 hay mốc Tuần 3;
- **AC-HG14 đúng nguyên văn vẫn chưa đạt** dù lượt này đạt ngưỡng;
- người giả là mô phỏng, không chứng minh người thật; một ngày, không đo thói quen dùng nhiều ngày.

## Mẫu

Toàn bộ nhóm `low_digital` của `qa/personas/personas-1000.json` (34 người giả). Cần ít nhất 30 người có đủ
hai bản; người không dựng được thì ghi tên mã và lý do, không thay người khác.

## Chụp

`scripts/home-compact-measure.mjs capture`: API thật chạy local với SQLite tạm, không gọi mạng ngoài.
Mỗi người: một phiên khách, hồ sơ sinh tổng hợp, rồi mở Trang chủ bản build cờ tắt và bản build cờ bật
bằng cùng phiên, nên cùng một Note và cùng ngày. Ảnh: màn đầu 360×640, màn đầu 390×844, cả trang ở 390.
Bản build cờ bật chỉ tồn tại trong thư mục tạm của harness; `HOME_COMPACT_ON` trong mã vẫn là `false`.

## Chấm

- Giám khảo là Claude subagent mới, mù (đường chấm sẵn có của `personas:nightly`), chỉ đọc phiếu chấm, tệp
  gói và ảnh trong thư mục của mình. Không dùng dịch vụ hay API trả phí mới.
- Bốn giám khảo. Hai bản của cùng một người do hai giám khảo khác nhau chấm; mỗi giám khảo nhận số bản tắt và
  bật gần bằng nhau. Mã mục không lộ người hay bản.
- Ca kiểm cài sẵn (giám khảo không biết): 2 màn phải điểm thấp (Note lỗi; chữ trái hẳn hoàn cảnh), 2 màn
  phải điểm cao (chữ nói thẳng hoàn cảnh người đó), 2 màn lặp lại cho giám khảo khác.

## Kết luận

`report` tính theo `thresholds.json`. Ca kiểm hỏng hoặc thiếu điểm → lượt **không hợp lệ**, không kết luận.
Không đạt ngưỡng → ghi **không đạt**. Không chạy lại để lấy số đẹp, không hạ ngưỡng sau khi thấy số.
Chạy lại chỉ khi lượt không hợp lệ vì lỗi công cụ, và ghi cả lượt cũ.
