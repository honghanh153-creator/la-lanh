# Phương pháp ghi trước: người giả "cầm" món nào trong ba lô (02.01.2027)

Phiên bản `bp-method-2027-01-02-v1`. Viết và push **trước** khi có điểm nào theo cách này. Việc: #1276. Mốc liên quan: US-29 AC-M01, AC-M03.

**Ngưỡng không đổi.** `thresholds-ba-lo-2026-12-29.md` giữ nguyên, không sửa: trung bình "thấy được hiểu" ≥ 3,7 trên cả 1000 người giả, cờ hại ≤ 3%, cùng rubric (cùng SHA-256), cùng người, gói 25, id mờ, giám khảo Claude Sonnet, một lượt. Tệp này chỉ thay một dòng ở mục "Người và gói" của tệp đó, cho các lượt chấm sau 02.01: cách chọn 3 lời đáp.

## Vì sao đổi

- Sản phẩm: người dùng tự bấm 1–3 món (`BackpackPage.tsx`). App chỉ chọn sẵn các món chính người đó đã ghim.
- Phép đo cũ (`--pick segment`): bốc trong mọi tổ hợp có **ít nhất một** món hợp nhóm. Các món còn lại là món người đó không bấm.

## Cách mới (`--pick carried`)

1. Người giả cầm một món khi nhóm (`segment`) của họ nằm trong `SEGMENTS_BY_ITEM` của món đó (`exportReplies.ts`, bảng có trước lượt chấm đầu tiên).
2. Trừ một luật mâu thuẫn hồ sơ: `coursework`, `exam`, `side_job` (việc học, việc làm thêm chen giờ học) chỉ dành cho `group = student`.
3. Chỉ giữ tổ hợp mà **mọi** món đều nằm trong số đó. `unnamed` ("Chuyện khó gọi tên") hợp mọi nhóm, như bảng đã ghi.
4. Bốc 3 tổ hợp theo `sha256(id + combo_id)` như trước. Không đọc điểm. Thiếu 3 tổ hợp thì dừng lỗi, không bù món khác.
5. `packets` ghi vào tệp id: cách chọn, mã băm bản xuất và mã băm danh sách đã đưa đọc. `scores` từ chối khi lệch.

## Độ phủ (đếm trước khi chấm, không có điểm)

Bản xuất ở `collab/integration` `572cd9b8` (SHA-256 `df7c34e0…02fc`), người giả `015bc641…9725`.

| | `segment` (cũ) | `carried` (mới) |
|---|---|---|
| Người đọc / lời đáp | 1000 / 3000 | 1000 / 3000 |
| Món người đó cầm trên số món được đọc | 2939 / 8089 | 3519 / 3519 |
| Lời đáp chỉ có `unnamed` | 265 | 1365 |

- Số món có tên mỗi người cầm: 0 món: 142 người; 1: 491; 2: 181; 3: 145; 4: 41.
- 142 người chỉ có `unnamed`: `deadline_heavy` 57, `low_digital` 34, `online_seller` 26, `freelance` 25.

## Báo cáo khi chấm (chốt trước)

- Số quyết AC-M01 là trung bình **cả 1000 người**.
- Số phụ, không thể làm AC đạt: 858 người có ít nhất một món có tên; 142 người chỉ có `unnamed`, theo từng nhóm; tỉ lệ lời đáp chỉ có `unnamed`.
- Không so một-một với 2,74 / 2,77 / 3,05.

## Điều kiện trước khi chấm

1. Codex duyệt PR chứa phương pháp và code.
2. Người không phải tác giả đối chiếu 50 người giả (50 id có `sha256(id)` nhỏ nhất) với bảng món: cả món được giữ lẫn món bị loại. Bảng sai thì sửa bằng phiên bản phương pháp mới, trước khi chấm.
3. Chữ lời đáp đem chấm đã qua review (ghi commit trong báo cáo).

Rồi chấm đúng một lượt.

## Giới hạn

- Cách này được đặt ra **sau** ba lượt trượt.
- Bảng món là giả định biên tập của đội làm app, chưa được xác nhận độc lập. Nó không phải lựa chọn thật của ai.
- Đây là phép kiểm có điều kiện: "nếu người đọc bấm món hợp mình". Số món, thứ tự (món đầu dẫn lời đáp), sức nặng và điều mong vẫn bốc đều theo tổ hợp, không mô phỏng hành vi thật.
- `unnamed` chiếm gần nửa số lời đáp. Người có một món có tên vẫn đọc `unnamed` khoảng một nửa số lần. Đây là điểm người review cần cân nhắc trước khi chấm.
- Tỉ lệ người mở ba lô vẫn chưa đo. Người giả không phải người dùng thật.
