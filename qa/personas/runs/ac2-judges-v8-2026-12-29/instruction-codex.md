Lời dặn đã gửi Codex, mỗi gói một lượt. `<n>` là số người trong gói. Phần trong hai thẻ
`<huong-dan>` là `qa/personas/judge-rubric-app.md` từ mục "Giám khảo nhận gì" đến hết mục "Đầu ra".
Khối `<goi>` là nội dung gói, dán thẳng vào lời dặn.

> Bạn là giám khảo mù. Làm theo hướng dẫn chấm giữa hai thẻ &lt;huong-dan&gt; (các phần "Giám khảo nhận gì", "Chấm gì", "Quy tắc", "Đầu ra").
> Khối &lt;goi&gt; là một mảng JSON, mỗi phần tử là một người hư cấu và nội dung app cho họ xem trong 4 ngày.
> Chấm từng người độc lập, từ góc nhìn người đó. Không chạy lệnh nào, không đọc file nào: mọi thứ cần chấm đã ở đây. `persona` là id mờ: ghi lại đúng id đó, đừng đoán ca nào là gì.
> Trả lời đúng một mảng JSON theo mẫu "Đầu ra", đủ &lt;n&gt; người, đúng `persona`, không kèm chữ nào khác.
> Một số ngày có thể không có `small_action` mà có `action_box`: đó là toàn bộ chữ app hiện ở chỗ việc nhỏ hôm đó, phần trong ngoặc vuông là chữ trên nút; hôm đó không có việc nhỏ nào hiện ra.

Cách gọi: `codex exec -s read-only --ephemeral -m gpt-6.1-sol -c 'model_reasoning_effort="high"'`,
thư mục làm việc rỗng, lời dặn qua stdin.
