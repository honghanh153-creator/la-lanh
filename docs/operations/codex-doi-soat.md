# Codex đối soát 22:15: ai cấp `approved.json`

Tác vụ launchd `com.lalanh.codex-doi-soat` (22:15 mỗi ngày, mã nằm ngoài repo, trong thư mục `report/` của kho trạng thái trên máy owner) chỉ chạy lượt thật khi `state/codex-doi-soat/approved.json` (version 2) liệt kê sha256 của mọi file trong vỏ chạy và của hai bản chạy `node`, `codex`.

- **Chủ của tệp: Codex (người nghiệm thu).** Chỉ Codex được ghi sau khi đọc bản kê (`node codex-doi-soat.mjs --manifest`). Claude và phiên điều phối không tạo, không sửa, không sao chép bản giữ lại thành `approved.json`: làm vậy là duyệt giả.
- Thiếu tệp thì tác vụ từ chối trước khi tốn lượt Codex, ghi một dòng "chưa có bản kê đã nghiệm thu" vào `codex-doi-soat.out`. Từ 04.12 tới 19.12 tệp chưa từng được tạo, nên không có lượt đối soát nào chạy.
- Vỏ chạy gồm các script ops đang sống, nên bản kê lệch mỗi khi ops đổi. Đổi thiết kế (đóng băng bản sao script cho tác vụ) là việc của Codex, ghi ở sổ điều phối.

## Trạng thái: đã tắt hẳn (02.01.2027)

Phiên điều phối đã tắt hẳn tác vụ này. Lý do: bản kê `approved.json` v2 phải ghim hash của cả script ops, vốn đổi hằng ngày, nên không giữ được; tác vụ đã từ chối chạy 28 đêm liền. Việc đối soát ban đêm do Soát đêm M1–M10 (Codex chấm) làm. Vì vậy `scripts/collab-task-out-watch.mjs` không còn canh tác vụ này (bảng `outWatched` để trống), tick không đọc `codex-doi-soat.out`, không mở cảnh báo và không in dòng trong plan ngày. Cơ chế L122 giữ nguyên cho tác vụ hẹn giờ khác: thêm một mục vào `outWatched`.
