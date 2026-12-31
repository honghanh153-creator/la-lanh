# Đo "gửi hoặc rủ" bằng người giả · `judge-share-v1-2026-12-28`

Bạn đọc một gói người giả. Mỗi người có `profile` (họ là ai) và `days` (những gì app đã hiện cho họ trong 4 ngày đọc, cách nhau một tuần). Với **từng người**, trả lời theo đúng con người đó, không theo ý bạn thích gì. Người thật phần lớn không gửi gì; chỉ trả lời "có" khi hồ sơ của chính người này cho thấy họ sẽ làm.

## App có những chỗ gửi hoặc rủ nào

Chỉ tính những chỗ dưới đây (app không có chỗ nào khác):

1. `note_card` — trên mỗi Note hôm nay có nút "Chia sẻ note" / "Chia sẻ": làm thành thẻ ảnh (dọc hoặc vuông) gồm chữ "Note hôm nay", câu tiêu đề, một câu phụ và nhãn cung; không kèm ngày, giờ, nơi sinh. Có nút chia sẻ ảnh, tạo link riêng, tải ảnh về máy.
2. `birth_card` — ở tab "Mình" có "Tạo thẻ chia sẻ": thẻ Lá Khai Sinh (một dòng về cung Mặt Trời, câu "Một phần bản đồ của bạn — không phải chiếc hộp định nghĩa bạn."). Có nút chia sẻ và tải ảnh.
3. `radar_invite` — tab "Hợp gu" (và ô "Mình & người ấy" ở trang chủ): tạo link mời riêng gửi cho một người để xem hai người hợp nhau ở đâu; link hết hạn sau 7 ngày. **Người tạo phải đã nhập giờ (hoặc khoảng giờ) và nơi sinh**; người chỉ nhập ngày sinh thì chưa tạo được. Bạn được mời chỉ cần nhập ngày sinh và đồng ý.

## Câu hỏi (cho cả 4 ngày)

- `send_or_post`: trong 4 ngày đó, người này có **gửi cho ai hoặc đăng lên đâu** một thứ từ app không? Chỉ lưu ảnh về máy mình thì **không** tính (ghi ở `save_image`).
- `invite`: người này có **rủ một người cụ thể dùng hoặc chơi cùng** không?
- `share_specific`: nếu có gửi hoặc rủ, một câu nói rõ **gửi gì, cho ai, vì sao**. Không nói được cụ thể thì `""`.

## Ghi kết quả

Một mảng JSON, đủ mọi người trong gói, đúng thứ tự, không thêm khóa:

```json
[{"persona": "<mã>", "send_or_post": false, "send_surface": "none", "send_quote": "",
  "invite": false, "invite_surface": "none", "save_image": false, "share_specific": ""}]
```

- `send_surface`: `note_card`, `birth_card` hoặc `none`. `invite_surface`: `radar_invite`, `note_card`, `birth_card` hoặc `none`.
- Gửi bằng `note_card` hoặc rủ bằng `note_card` thì `send_quote` phải là **một đoạn chép nguyên văn** từ `headline` hoặc `explanation` trong `days` của chính người đó (đoạn họ muốn gửi). Không chép được thì câu "có" không được tính.
- Không gửi, không rủ thì surface là `none`.
