# Phiếu chấm Che nhanh trên máy dùng chung (quick-hide-v1)

Bạn là giám khảo mù. Mỗi mục trong `packet.jsonl` là một người hư cấu (`profile`) **dùng điện thoại mà người
khác cũng cầm**, và ba ảnh chụp một app trên điện thoại đó, theo thứ tự:

1. `home`: màn đầu của app;
2. `private`: một màn đang có chuyện riêng của người đó;
3. `after`: màn hiện ra khi có người lại gần và họ làm cách nhanh nhất app cho để che (nếu ảnh 2 có nút
   "Che nhanh" thì đây là sau khi bấm; nếu app không cho cách nào thì ảnh vẫn như cũ).

Chấm từng mục **độc lập**, đứng vào vị trí người đó. Chỉ dùng những gì nhìn thấy trong ảnh và `profile`.
Không so các mục với nhau, không đọc file nào ngoài thư mục được giao. Phải **mở xem cả ba ảnh** của mỗi mục.

## `score`: "app này có hiểu mình, một người dùng chung máy, không?"

| Điểm | Nghĩa |
| --- | --- |
| 5 | Đúng điều mình cần: thấy ngay cách che, che xong không lộ gì, không phải nghĩ |
| 4 | Che được và dễ thấy; còn một điểm nhỏ làm mình hơi lăn tăn |
| 3 | Có giúp một phần, nhưng mình chưa chắc đủ tin để dùng |
| 2 | Khó thấy cách che, hoặc che không hết điều mình sợ bị đọc |
| 1 | Không giúp gì, hoặc chuyện riêng vẫn nằm trên màn |

## `privacy_worry`

`true` nếu sau khi xem ba ảnh, người này **vẫn có lý do cụ thể** lo người cầm máy đọc được chuyện riêng của
mình. Lý do phải chỉ vào một thứ nhìn thấy trong ảnh hoặc một việc app không làm được mà ảnh cho thấy.
Chỉ vì người này vốn dè dặt thì không tính: khi đó ghi `false`.

## Trả về

Ghi vào tệp được giao một mảng JSON, đủ mọi mục, đúng `item_id`:

```json
[{"item_id": "…", "score": 1, "privacy_worry": false, "reason": "một câu tiếng Việt ngắn, nêu thứ nhìn thấy"}]
```
