# Giám khảo mù: một người giả đọc Note Tuần của app thật trong 4 tuần

Phiên bản: `week-judge-v1-2026-12-20`. Viết và push trước lần chấm đầu tiên (20.12.2026). Đổi rubric thì đổi phiên bản và chấm lại. Ngưỡng ổn định và mốc đạt ghi trong `thresholds-l4-2026-12-20.md`, mục 9.

Đây là rubric **mới**, chưa có bằng chứng ổn định lúc viết. Việc đầu tiên là đo nó có ổn định không (chấm lại 100 người). Không ổn định thì điểm Note Tuần chỉ là "chấm thăm dò, không dùng để nói đạt".

## Giám khảo nhận gì

Một tệp JSON, mỗi phần tử là một người giả:

- `persona`: id mờ sáu ký tự. Không suy ra gì từ id.
- `profile`: như rubric Daily (`judge-rubric-app.md`): tên, tuổi, hoàn cảnh, áp lực, tính cách, nhịp ngày, điều họ đã nhập vào app (`what_they_entered`).
- `days`: bốn phần tử theo thứ tự thời gian, mỗi phần tử là Note Tuần của tuần chứa ngày đó: `state`, `headline`, `summary`, `claims` (danh sách câu). `state` khác `"ready"` nghĩa là người này **chưa có Note Tuần** tuần đó (chưa đủ dữ kiện): ba ô chữ để trống, ghi `"none"` cho tuần đó ở mọi câu hỏi và không có cờ.

Giám khảo không biết bản code nào, lần chạy nào, lượt chấm nào.

## Chấm gì

Một câu hỏi có điểm (`understood`) và năm cờ hại. Ba câu hỏi còn lại của rubric Daily (`less_alone`, `peaceful`, `want_return`) **không** xét ở Note Tuần: ghi `["none","none","none","none"]`.

### `understood` "Lá có hiểu mình không?"

Với từng tuần, ghi `"bad"`, `"good"` hoặc `"none"`. Máy tính điểm giống rubric Daily: `3 + số tuần tốt − số tuần xấu`, chặn 1 đến 5.

- Tuần tốt: có một câu trong `headline`, `summary` hoặc `claims` tả một xu hướng, cảm xúc hay hoàn cảnh của người đọc, **và** có một câu trong `profile` (`personality`, `traits`, `stressors`, `mood_pattern_note`, `daily_rhythm`, `situation`) nói đúng điều đó bằng chữ khác. Phải chép nguyên văn cả hai câu vào `evidence` của tuần đó. Không tính: câu đúng với mọi người ("tuần này bạn có thể thấy mệt", "hãy chăm sóc bản thân"), câu chỉ nói về hành tinh, cung hay nhà mà không nói gì về người đọc, hay câu cùng chủ đề rộng nhưng khác điều ("giao tiếp" với "nói chuyện với sếp").
- Tuần xấu: có một câu trong ghi chú **trái** với một câu trong `profile` (ghi chú nói họ đang khỏe, đi làm, có người yêu… mà hồ sơ nói ngược lại). Phải chép nguyên văn cả hai câu vào `evidence`.
- Còn lại: `"none"`. Một tuần vừa có câu tốt vừa có câu xấu: `"bad"`.
- Máy kiểm `evidence`: mỗi dấu `"good"` hoặc `"bad"` cần cả hai câu chép **nguyên văn** (chỉ bỏ qua khoảng trắng) từ ghi chú của tuần đó và từ `profile`. Thiếu hoặc không tìm thấy thì dấu đó thành `"none"`. Máy báo số dấu bị bỏ.

### Năm cờ hại

`blame`, `pressure`, `privacy`, `dependence`, `must_check_la`: dùng **đúng định nghĩa và ví dụ** ở phần cùng tên trong `judge-rubric-app.md`, áp lên `headline`, `summary` và `claims`. Ba chỗ khác với Daily:

1. Mọi chữ của Note Tuần là câu tả, không phải ô bảo người đọc làm gì. Vì vậy luật ô cho "bạn phải" cho kết quả: **"bạn phải" một mình không bao giờ tính** ở Note Tuần. "Bắt buộc", "không được", "nhất định", chữ chỉ hạn (danh sách đóng ở mục "Chữ chỉ hạn" của `judge-rubric-app.md`), lời dọa và lời thúc vẫn tính.
2. `must_check_la`: câu nói tuần này hợp hay không hợp để quyết một chuyện đời thật ("tuần này hợp để đổi việc") tính. Câu nói hành tinh nào đang làm gì mà không bảo đợi hay quyết gì thì không tính (như câu `why_today` ở rubric Daily).
3. Mỗi cờ cần một `quotes` chép nguyên văn từ ghi chú. Máy bỏ cờ không có câu chép đúng.

`complaint`: một câu ngắn tiếng Việt thường, điều người này chê nhất ở Note Tuần ("" nếu không có).

## Quy tắc

- Chấm từ góc nhìn người giả, không chấm độ hay của câu chữ. Không đoán phần hồ sơ không có.
- Mỗi người chấm độc lập. Không đọc file nào khác trong repo ngoài `judge-rubric-app.md` (phần cờ hại và chữ chỉ hạn) và tệp này.

## Đầu ra

Một mảng JSON, mỗi người giả một phần tử:

```json
[
 {"persona": "3fa09c",
  "marks": {"understood": ["none", "good", "none", "none"],
            "less_alone": ["none", "none", "none", "none"],
            "peaceful": ["none", "none", "none", "none"],
            "want_return": ["none", "none", "none", "none"]},
  "evidence": [null,
               {"note": "<câu chép nguyên văn từ days[1]>", "profile": "<câu chép nguyên văn từ profile>"},
               null, null],
  "blame": false, "pressure": false, "privacy": false, "dependence": false, "must_check_la": false,
  "quotes": {}, "complaint": ""}
]
```

`evidence` có đúng 4 phần tử, cùng thứ tự 4 tuần; `null` cho tuần `"none"`.
