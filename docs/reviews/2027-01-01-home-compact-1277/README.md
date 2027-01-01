# Trang chủ gọn bớt khung: lượt đo ảnh 01.01.2027 (home-compact-v1, issue #1277)

**Kết quả: phép đo thay thế KHÔNG ĐẠT** (bật trừ tắt −0,029, ngưỡng ghi trước `≥ 0`). Màn đầu bản gọn bị
chấm là rối 26/34, bản cũ 8/34. Lượt này **không cho thấy việc bỏ khung làm bớt rối**. AC-HG14 **chưa đạt**.
Không chạy lại, không đổi ngưỡng, công cụ dùng nguyên. Người giả là mô phỏng, không phải người dùng thật.

Mã app đem đo: `c27a7d54`.

## Đã sửa gì (chỉ bản gọn; cờ vẫn tắt)

Bỏ khung và nền của nút hồ sơ (tên một dòng), nút chuyển động, câu của Lá và hộp kính lồng trong thẻ Note;
"Đọc đầy đủ" thành một nút trắng rõ. Không bỏ nút, không đổi chữ, đích chạm từ 44 px, chữ từ 16 px.
Test giao diện mới đỏ trước khi sửa và xanh sau khi sửa.

Đã xét và không làm: ẩn "Trúng / Chưa trúng / Chia sẻ note" (mất chức năng, trang đọc Note không có phần
phản hồi này); bỏ dòng nội dung bị cắt (trái AC-HG06); đưa Note lên trên Lá (đổi AC-HG02, phải sửa
`HomePage.tsx`).

## Số liệu

34 người giả nhóm `low_digital`, đủ hai bản, cùng Note, cùng ngày.

| | Cờ tắt | Cờ bật |
| --- | --- | --- |
| Điểm "thấy được hiểu" trung bình | 2,353 | 2,324 |
| Số người ở điểm 1 / 2 / 3 / 4 / 5 | 3 / 19 / 9 / 3 / 0 | 2 / 20 / 11 / 1 / 0 |
| Màn đầu bị chấm là rối (`roi`, không dùng để kết luận) | 8 | 26 |

Chênh từng người: cao hơn 5, bằng 23, thấp hơn 6. Lượt hợp lệ (ca kiểm đạt, không thiếu điểm).

## Đọc số "rối" thế nào

Nhãn `roi` phụ thuộc rất mạnh vào giám khảo (chỉ tính màn của người giả, không tính ca kiểm):

| Giám khảo | Bản gọn bị chấm rối | Bản cũ bị chấm rối |
| --- | --- | --- |
| 1 | 8/8 | 0/9 |
| 2 | 9/9 | 0/8 |
| 3 | 9/9 | 0/8 |
| 4 | 0/8 | 8/9 |

Mỗi giám khảo gần như gắn cùng một nhãn cho cả một bản. Nên 26/34 không so được với 24/34 của lượt 30.12
(khác giám khảo, khác Note), và một lượt này không đủ để kết luận bố cục nào rối hơn. Trong 26 màn bản gọn
bị chấm rối, 18 lý do nhắc "nút". Muốn bớt nút thì phải quyết về sản phẩm (bỏ hoặc dời ba nút phản hồi, hoặc
đổi thứ tự khối), không phải chỉnh khung.

## AC-HG14 đúng nguyên văn: không so được

AC đòi điểm "được hiểu" không thấp hơn Tuần 3, cùng bộ người giả và cùng cách chấm. Trong kho:

- [nghiệm thu Tuần 3](../2026-12-15-1120-week3-acceptance.md) ghi mọi mốc cần chấm điểm là "chưa đo":
  không có điểm Tuần 3 cho nhóm `low_digital`;
- lượt nghiệm thu Tuần 2–4 (`docs/reviews/2026-12-21-l4-nghiem-thu.md`, nhánh `agent/claude/l4-do-nghiem-thu`)
  chấm chữ Daily lấy từ API (`app-judge-v7`). Cách này không thấy Trang chủ, nên cờ tắt và cờ bật ra cùng
  điểm ngay từ cách làm.

Còn thiếu một trong hai: một mốc Tuần 3 đo bằng cách thấy được màn hình, hoặc quyết định đổi AC-HG14 sang
phép đo bằng ảnh. Đến khi đó không ghi AC-HG14 là đạt.

## Chỗ khác thường

- Log API của lượt chụp có 3 lần đọc Note lỗi `sqlite3.OperationalError` (máy đang tải nặng). Cả 38 người vẫn
  dựng xong; màn lỗi duy nhất là ca kiểm cài sẵn.
- Giám khảo: bốn Claude Sonnet subagent mới, được dặn chỉ đọc thư mục của mình; vẫn nhận hướng dẫn chung của
  repo nên không mù tuyệt đối. Giám khảo 2 và 3 lần đầu ghi tệp điểm bằng shell bị cổng `collab-agent-gate`
  chặn (shell đứng trong worktree đã có chủ); họ ghi đúng điểm đã chấm bằng công cụ ghi tệp, cổng cho phép.
  Không chấm lại.
- Không có giám khảo Codex đối chiếu. Người chạy lượt đo cũng là người sửa bố cục.

## Ảnh ví dụ (360×640)

Cùng người, cùng Note: [cờ tắt](P087-off-first360.png), [cờ bật](P087-on-first360.png). Từ test giao diện,
dữ liệu tổng hợp: [360](words-360.png), [390](words-390.png).

Tệp số liệu: `report.json`, `scores.json`.
