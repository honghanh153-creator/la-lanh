# #1115 AC2 — Note Tuần: 360/390, đích chạm, bàn phím, trình đọc màn hình, chữ 200% (02.01.2027)

Yêu cầu: US-03 AC30, US-26 AC-W24 (và AC-W07, AC-W10, AC-W13). Dữ liệu giả, cờ `week_note_enabled` vẫn tắt, không thêm câu chữ.

## Chỗ hở tìm thấy và đã sửa

Bốn test dưới đây đỏ trên `572cd9b8` (cả mobile WebKit và desktop Chromium), xanh sau khi sửa. Tên test trong `apps/web/tests/e2e/week-note.spec.ts`.

| Chỗ hở | Sửa | Test |
| --- | --- | --- |
| Đang tải có hai vùng `status` cùng đọc một câu | Dòng chữ của Lá chỉ để nhìn; vùng thông báo của màn đọc một lần | `AC2 screen reader: loading is announced by one status region, not two` |
| Câu báo qua tuần và nhãn "bản đã mở trước đó" không vào vùng thông báo | Vùng thông báo đọc đúng câu đó khi trạng thái đổi | `AC2 screen reader: the new-week notice and the saved-copy label reach the status region` |
| Bấm "Thử lại" bằng bàn phím: nút biến mất, focus rơi về đầu trang | Focus chuyển tới tiêu đề của trạng thái mới | `AC2 keyboard: pressing retry keeps focus on the screen` |
| Bấm "Xem tuần mới" bằng bàn phím: như trên | Như trên | `AC2 keyboard: pressing 'Xem tuần mới' moves focus to the new week's heading` |

## Bảng bằng chứng theo phần của AC2

Trạng thái: đang tải, có nội dung, qua tuần, bản đã lưu, chưa đủ dữ kiện, lỗi, offline.

| Phần | Bằng chứng | Kết quả |
| --- | --- | --- |
| 360px và 390px, không cuộn ngang, không cắt tiêu đề và đoạn chữ | `AC2 <trạng thái>: 360 and 390px …` (7 test) | có test |
| Link và nút trong màn ≥ 44×44px, nằm trong khung | cùng 7 test; lối vào trên Note ngày: `AC2 entry on the daily note …` | có test |
| Chữ 200% (phóng cỡ chữ gốc) ở 360 và 390 | cùng 7 test và test lối vào; ảnh `*-text200.png` | có test |
| Kiểm tự động axe trên từng trạng thái | cùng 7 test | có test |
| Thứ tự Tab, focus nhìn thấy, Enter quay lại (desktop) | `AC2 keyboard: tab order in every state …` | có test |
| Thao tác bàn phím không mất focus | hai test bàn phím ở bảng trên | đã sửa |
| Trạng thái đổi được thông báo | hai test trình đọc màn hình ở bảng trên; lỗi và offline dùng `role="alert"` (các test error/offline có sẵn) | đã sửa |
| Giảm chuyển động (AC-W24) | `320 and 430px with reduced motion …` (có sẵn) | có test |

Ảnh: `mobile-chromium/`, mỗi trạng thái ở 360 và 390, cỡ thường và 200%.

## Giới hạn, nói rõ

- Trình đọc màn hình được kiểm qua vai trò, tên và vùng thông báo trong trang. **Chưa nghe thử bằng VoiceOver hay TalkBack trên máy thật.**
- Chữ 200% là phóng cỡ chữ gốc, chưa phải cài đặt chữ lớn của hệ điều hành trên máy thật.
- Tab bàn phím chỉ chạy ở desktop Chromium (giả lập cảm ứng không có focus bằng Tab).
- AC4 (đo tỉ lệ mở) không làm, còn chờ quyết.
