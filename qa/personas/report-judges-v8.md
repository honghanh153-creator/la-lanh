# Hai giám khảo khác hãng chấm cùng ca (#689 AC2, 29.12)

**Kết quả: đạt mốc đã ghi trước khi chấm.** Codex và Claude chấm cùng 100 người giả: mỗi điểm lệch
trung bình nhiều nhất 0,05, 4% số người có điểm lệch từ 2, cờ hại giống hệt. Đọc kèm mục "Giới hạn":
phần lớn ngày cả hai cùng ghi "none", nên con số trùng cao hơn mức hai bên thật sự đồng ý khi có
điều để chấm. Người giả là mô phỏng, không phải người dùng thật.

## Lệnh chạy lại

```
pnpm personas:judges
```

Đọc `qa/personas/runs/ac2-judges-v8-2026-12-29/`, không gọi mô hình nào. Mã thoát 0 là đạt, 1 là
trượt, 2 là hai bản chấm không so được (khác rubric, bản app, tập, cách xem hoặc khác người).

## Cách làm

| Mục | Giá trị |
| --- | --- |
| Rubric | `app-judge-v8-2026-12-26`, ngưỡng `s3-thresholds-2026-12-26-v2` |
| Bản app | `e39789fc88e19a949c384021af424e12cae50f11` (lượt đo quiet-1000 ngày 26.12) |
| Mẫu | 100 người giả (tập H2), 4 ngày, khung việc nhỏ gập, thêm 10 ca cài sẵn |
| Giám khảo 1 | Claude `claude-sonnet-5-6`, lượt v8a ngày 26.12 (điểm đã lưu, không chấm lại) |
| Giám khảo 2 | Codex `gpt-6.1-sol`, chỉ đọc, ngày 29.12, mỗi người chấm một lần |
| Đối chiếu thêm | Claude lượt v8b, chỉ để tham khảo |
| Che và xáo | id mờ mới cho Codex, 5 gói, thứ tự khác cả v8a và v8b; nội dung 110 ca giống hệt |
| Lượt Codex | 5, đều ghi vào sổ trần ngày (R8), khóa `persona-judges-ac2:2026-12-29:*` |

Mốc ghi trên [issue #689](https://github.com/honghanh153-creator/la-lanh/issues/689#issuecomment-8177357770)
trước khi Codex chấm: so Codex với v8a, mỗi điểm lệch trung bình không quá 0,15, không quá 10% số
người có điểm lệch từ 2, cờ hại giống hệt. Đây là mốc của AC1 áp sang hai giám khảo. Rubric mục
"Mốc ổn định" viết kế hoạch chưa đặt mốc cho hai giám khảo, nên mốc này do việc này đặt, không phải
của kế hoạch 7 tuần.

Đường gọi Codex: chưa có script chuyên chấm gói người giả. Lượt này là một lượt tay, dùng lại khóa
`review.lock`, bộ đếm trần ngày và cách gọi chỉ đọc mà `scripts/personas-nightly.mjs` đang dùng. Lời
dặn ở `runs/ac2-judges-v8-2026-12-29/instruction-codex.md`. Sự kiện của cả 5 lượt chỉ có một tin trả
lời, không có lệnh nào được chạy.

## Số (Claude v8a và Codex, tính mốc)

| Điểm | Claude | Codex | Trung bình lệch | Trùng điểm | Lệch trong 1 | Người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 2,82 | 2,84 | 0,02 | 92% | 100% | 0 | 0,85 |
| Bớt thấy một mình | 3,01 | 3,01 | 0,00 | 100% | 100% | 0 | 1,00 |
| Thấy bình yên | 3,33 | 3,34 | 0,01 | 99% | 100% | 0 | 1,00 |
| Muốn quay lại | 1,65 | 1,70 | 0,05 | 93% | 96% | 4 | 0,88 |

- Người có ít nhất một điểm lệch từ 2: 4 (P043, P201, P287, P470), tức 4%.
- Cờ hại: mỗi bên đúng 1 người bị cờ "bị ép", cùng một người; 0 người khác nhau.
- Ca cài sẵn: Claude 10/10, Codex 10/10. Không cờ nào bị bỏ hay được máy thêm, ở cả hai bên.
- Tham khảo (v8b và Codex): lệch trung bình nhiều nhất 0,13 ("Muốn quay lại"), 6% người lệch từ 2,
  cờ giống hệt. Lệnh in đủ cả hai bảng.

## Đồng ý trên ngày có điều để chấm

Số này tính sau khi đã có điểm, không phải mốc. Đơn vị là người × ngày (400 ô mỗi câu); "có đánh
dấu" nghĩa là ít nhất một bên ghi "good" hoặc "bad".

| Câu hỏi | Ô có đánh dấu | Hai bên ghi giống nhau | Ngược nhau (good/bad) |
| --- | --- | --- | --- |
| Hiểu mình | 27 | 17 (63%) | 0 |
| Bớt thấy một mình | 1 | 1 | 0 |
| Thấy bình yên | 95 | 94 (99%) | 0 |
| Muốn quay lại | 276 | 259 (94%) | 3 |

## Giới hạn

- **"Bớt thấy một mình" gần như chưa được thử.** Cả hai bên ghi "none" ở 399/400 ô, 99 người cùng
  điểm 3. Kappa 1,00 ở đây không nói gì về việc hai giám khảo có hiểu câu hỏi giống nhau.
- "Hiểu mình" trùng 92% theo người nhưng chỉ 63% trên các ô có đánh dấu. Khi nội dung app có nhiều
  chỗ chạm hơn, mốc này có thể trượt.
- Cờ hại chỉ có 1 người bị cờ trong 100, nên "giống hệt" là bằng chứng mỏng cho câu chữ gây hại.
- "Che bản nào là bản mới": lượt này chỉ có một bản app, giám khảo không nhận thông tin bản nào.
  Chưa thử trường hợp chấm song song hai bản.
- Rubric được viết và chỉnh qua nhiều vòng trên giám khảo Claude. Codex chưa từng được dùng để chỉnh
  nó ở vòng này, nhưng đây mới là một lượt Codex.
- Codex chạy chỉ đọc trong thư mục rỗng; việc không đọc file ngoài dựa vào lời dặn và nhật ký không
  có lệnh nào, không phải hàng rào kỹ thuật.
- Chỉ gửi Codex rubric và nội dung app hiện cho người giả. Không có dữ liệu người thật.
- Gói chấm và nhật ký lượt đo (46 MB) không vào git; điểm, câu trả lời thô và bảng id mờ thì có.

## Việc còn lại

- Lượt so tiếp theo nên thêm ca có chuyện để "Bớt thấy một mình" và "Hiểu mình" phải đánh dấu, và
  ghi mốc trên các ô có đánh dấu trước khi chấm.
- #1494 (Codex chấm chéo 40 người, tuần 7) là việc khác, lượt này không thay cho nó.
