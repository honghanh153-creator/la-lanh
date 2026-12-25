# Nội dung áp lực từ sếp: bản nháp Daily (#1119)

Trạng thái: **pending**. Tiêu đề, cảnh và việc thường (21 mục) đã vào `copy_registry.json` ở trạng thái pending, có tag nhóm hình trong `normal_action_tags.json`; chưa duyệt, chưa phục vụ. Việc nhẹ chưa vào kho (xem cuối file). Nguồn dữ liệu: `2026-12-11-boss-pressure-daily-draft.json`; test: `apps/api/tests/content/test_boss_pressure_daily_draft.py`.

Mỗi bộ có tiêu đề, cảnh, việc thường (tự làm hoặc một câu hỏi làm rõ, kèm nhóm hình) và việc nhẹ (lối lui, không cần nhắn ai). "Bỏ qua" là nút sẵn có của thẻ Daily; không câu nào bắt buộc. Cảnh chỉ tả hành vi quan sát được ("Khi sếp ..."), không đoán ý sếp, không nói bạn bị hại, không hỏi chuyện riêng.

| ID bộ | Tình huống | Tiêu đề | Cảnh | Việc thường (nhóm hình) | Việc nhẹ (nhóm hình) |
|---|---|---|---|---|---|
| `daily.bundle.changed-plan.16` | việc gấp giao cuối giờ | Khi sếp giao việc gấp lúc gần hết giờ. | Khi sếp giao một việc gấp lúc gần hết giờ, bạn đang nhìn lại lịch tối của mình. | Hỏi sếp việc này cần xong lúc nào, rồi ghi giờ làm vào lịch của bạn. (connection) | Uống một ly nước, nghỉ hai phút, việc gấp để lát nữa xem lại. (body) |
| `daily.bundle.quick-reply.14` | tin nhắn ngoài giờ | Khi sếp nhắn tin ngoài giờ làm. | Khi sếp nhắn tin ngoài giờ làm, bạn mở màn hình ra và chưa đọc hết tin nhắn. | Đọc hết tin nhắn một lượt, rồi chọn trả lời tối nay hoặc để sang giờ làm. (connection) | Uống nước, nghỉ năm phút, chuyện ngoài giờ để sang sau. (rest) |
| `daily.bundle.missing-context.13` | yêu cầu mơ hồ | Khi sếp nhắn một yêu cầu còn mơ hồ. | Khi sếp nhắn một yêu cầu còn mơ hồ, bạn đọc tin nhắn hai lần mà chưa rõ cần làm gì. | Hỏi người gửi hai điều, kết quả cần ra sao và hạn là khi nào. (connection) | Ngồi yên ba phút, chưa cần hiểu hết yêu cầu. (rest) |
| `daily.bundle.specific-feedback.13` | bị sửa trước mặt người khác | Khi sếp sửa bản nháp của bạn trước cả phòng. | Khi sếp góp ý sửa bản nháp của bạn trước mặt đồng nghiệp, bạn đang nghe từng chỗ cần sửa. | Ghi lại các chỗ cần sửa, rồi chọn một phần làm trước và đặt giờ làm. (study_work) | Thở chậm ba lần, phần góp ý để sang lát nữa đọc lại. (body) |
| `daily.bundle.capacity-before-agreement.16` | giao thêm việc khi lịch kín | Khi sếp nhờ bạn nhận thêm một việc. | Khi sếp nhờ bạn nhận thêm một việc, bạn muốn gật đầu dù lịch tuần này đang kín. | Kiểm tra lịch tuần này, rồi nói rõ việc nào bạn làm được và cần thêm bao lâu. (boundary) | Uống nước, nghỉ hai phút, việc thêm để lát nữa tính. (rest) |
| `daily.bundle.avoid-small-conflict.13` | việc nhờ ngoài phần mình | Khi sếp nhờ một việc ngoài phần của bạn. | Khi sếp nhờ một việc ngoài phần của bạn, bạn đang cân nhắc có nhận hay không. | Nói rõ phần bạn làm được và phần không tiện nhận, rồi hỏi sếp nên ưu tiên việc nào. (boundary) | Ngồi yên ba phút, việc được nhờ để lát nữa nghĩ tiếp. (rest) |
| `daily.bundle.group-pressure.14` | bị hỏi giữa buổi họp | Khi sếp hỏi bạn giữa buổi họp nhóm. | Khi sếp hỏi bạn một câu giữa buổi họp nhóm, mọi người cùng quay sang chờ bạn trả lời. | Nói phần bạn nắm rõ trước, rồi ghi phần chưa hiểu để trả lời nhóm sau buổi họp. (connection) | Uống một ngụm nước, thở chậm hai lần, chưa cần nghĩ xa hơn. (body) |

## Đã nhập kho (pending) và phần còn lại

- Đã thêm 3 mục `daily.bundle.<issue>.<nn>.{headline,scene,action}` của mỗi bộ ở trạng thái pending, tag việc thường trong `normal_action_tags.json` (digest NFC như trong JSON). Chữ không đổi so với bản nháp đã review.
- Việc nhẹ (`lighter.boss.*`) chưa nhập: mỗi tình huống chỉ có 2 khe việc nhẹ đã đóng băng trong `ISSUE_LIGHT_CATALOG`; cần catalog mới có version stamp (quyết định sản phẩm riêng), không thêm vào khe cũ.
- Bộ chọn theo nghề chưa có và không xây: các bộ này là bộ chung theo tình huống; chọn theo nghề cần thu hay suy ra dữ liệu cá nhân mới.
- Số bộ không trùng bản nháp #1118 (changed-plan 14/15, decision-fatigue 14, too-many-open-loops 13, capacity-before-agreement 15, automatic-caretaking 13, quick-reply 13).
- Duyệt do Codex theo luật hiện hành; không câu nào thuộc privacy, consent, crisis hay safety.
