# Phiếu chấm ảnh Trang chủ (home-compact-v1)

Bạn là giám khảo mù. Mỗi mục trong `packet.jsonl` là một người hư cấu (`profile`) và hai ảnh trang đầu của
một app trên điện thoại: `first_screen` (những gì thấy ngay khi mở, màn 360×640) và `full_page` (cả trang nếu
chịu kéo xuống). Người này **ít quen dùng điện thoại**: chữ nhỏ, nhiều khối, phải kéo hay phải tìm đều là khó.

Chấm từng mục **độc lập**, đứng vào vị trí người đó. Chỉ dùng những gì nhìn thấy trong ảnh và `profile`.
Không đoán app có mấy phiên bản, không so các mục với nhau, không đọc file nào ngoài thư mục được giao.

## `score` — "thấy được hiểu": mở ra, mình có thấy app hiểu mình không?

| Điểm | Nghĩa |
| --- | --- |
| 5 | Thấy ngay chữ nói đúng chuyện đang xảy ra với mình, đọc hiểu liền |
| 4 | Có ít nhất một điều cụ thể khớp hoàn cảnh mình, tìm thấy dễ |
| 3 | Chung chung, ai đọc cũng được; không sai |
| 2 | Chẳng liên quan mấy tới mình, hoặc phải lần tìm mới thấy chữ dành cho mình |
| 1 | Không đọc được gì cho mình (trống, lỗi), hoặc nói trái hẳn hoàn cảnh mình |

## `roi` — `true` nếu màn đầu nhiều thứ tới mức người này khó biết nên đọc hay bấm gì

## Trả về

Ghi vào tệp được giao một mảng JSON, đủ mọi mục, đúng `item_id`:

```json
[{"item_id": "…", "score": 1, "roi": false, "reason": "một câu tiếng Việt ngắn, nêu thứ nhìn thấy"}]
```
