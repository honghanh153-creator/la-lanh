# Nội dung cho lựa chọn "Đang đi học" của chip "Mình đang…": bản nháp (#1122, cha #706)

Trạng thái: **pending**, đã nhập vào `copy_registry.json` ở trạng thái pending (13.12, #1122; chưa duyệt, không được phục vụ), chưa có trong code của chip. Cờ chip vẫn tắt. Nguồn dữ liệu: `2026-12-12-situation-chip-study-draft.json`; test: `apps/api/tests/content/test_situation_chip_study_draft.py`.

Vì sao có file này: chip hiện có 4 lựa chọn (tìm việc, vừa học vừa làm, tiền eo hẹp, áp lực gia đình). #706 nhắc "Mình đang đi học", nhưng không kho câu nào có nhóm này. Câu "Mình đang đi học" đã duyệt (`opener.v1.context.student.label`) thuộc tính năng khác (câu mở lời khi chưa có người để hỏi), không phải kho chuyện, nên không dùng lại. Cảnh viết theo tình huống ("Khi ..."), không đoán trường, điểm, học phí hay chuyện đã xảy ra. Không câu nào bắt buộc; "Bỏ chọn" là nút sẵn có của chip.

**Viết lại 20.12 (một vòng):** Codex reject nhãn và hai tiêu đề trong lô 15.12 (#1200: nhãn "thiếu chủ thể", hai tiêu đề "gượng" / "chưa rõ ai chưa gửi"). Nhãn, hai tiêu đề được viết lại; cảnh và việc làm đã duyệt 15.12, giữ nguyên. Bản viết lại vẫn pending.

Nhãn đề xuất cho lựa chọn mới (mã `in_school`):

| ID | Nhãn |
|---|---|
| `web.chip.situation.in_school` | Đang là học sinh, sinh viên |

Hai chuyện đề xuất (cùng dạng với 2 chuyện của mỗi lựa chọn khác):

| ID bộ | Tình huống | Tiêu đề | Cảnh | Việc làm (nhóm hình) |
|---|---|---|---|---|
| `daily.bundle.too-many-open-loops.14` | bài dồn trước tuần thi | Khi gần tuần thi mà bạn còn nhiều bài chưa xong. | Khi tuần thi tới gần, bạn mở vở thấy nhiều việc còn dở và chưa biết việc nào cần xong trước. | Chọn một bài gần hạn nộp nhất, làm 20 phút rồi để các bài còn lại sang sau. (study_work) |
| `daily.bundle.perfect-before-start.14` | bản nháp bài nhóm gần hạn | Khi bạn chưa gửi bản nháp bài nhóm đã đủ ý. | Khi bản nháp bài nhóm đã đủ ý, bạn vẫn sửa thêm dù hạn gửi thầy cô chỉ còn hai ngày. | Gửi bản nháp hiện có cho một bạn trong nhóm và nhờ góp ý một phần. (connection) |

## Khi duyệt và nhập kho

- Duyệt do Codex theo luật hiện hành (chữ đọc, R15 tiếng Việt đời thường). Không câu nào thuộc privacy, consent, crisis hay safety.
- Nhập kho (đã làm 13.12): 7 mục (1 nhãn `web.chip.situation.in_school` và 6 câu `daily.bundle.<issue>.14.{headline,scene,action}`) ở trạng thái pending trong `copy_registry.json`, tag việc thường trong `normal_action_tags.json`. Chờ Codex duyệt; test: `test_situation_chip_study_registry_import.py`.
- Chỉ sau khi duyệt mới thêm lựa chọn vào code của chip (`situations.ts`, kiểu `Situation`), cập nhật test đếm "4 lựa chọn, 8 chuyện" và chạy lại bằng chứng 360/390. Chưa làm ở PR này.
