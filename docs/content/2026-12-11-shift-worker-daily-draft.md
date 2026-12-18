# Nội dung cho người làm ca: bản nháp Daily (#1118)

Trạng thái: **pending**. Tiêu đề, cảnh và việc thường (21 mục) đã vào `copy_registry.json` ở trạng thái pending, có tag nhóm hình trong `normal_action_tags.json`; chưa duyệt, chưa phục vụ. Việc nhẹ chưa vào kho (xem cuối file). Nguồn dữ liệu: `2026-12-11-shift-worker-daily-draft.json`; test: `apps/api/tests/content/test_shift_worker_daily_draft.py`.

Mỗi bộ có tiêu đề, cảnh, việc thường (tự làm, kèm nhóm hình) và việc nhẹ (tùy chọn). "Bỏ qua" là nút sẵn có của thẻ Daily ("Không hợp thì bỏ qua."); không câu nào bắt buộc. Cảnh viết theo tình huống ("Khi ..."), không đoán nghề, thu nhập hay chuyện đã xảy ra.

| ID bộ | Tình huống | Tiêu đề | Cảnh | Việc thường (nhóm hình) | Việc nhẹ (nhóm hình) |
|---|---|---|---|---|---|
| `daily.bundle.changed-plan.14` | ca xoay sang ca đêm | Khi lịch ca tuần sau xoay sang ca đêm. | Khi lịch ca tuần sau xoay sang ca đêm, bạn chưa biết giờ ngủ và giờ ăn sẽ xếp ở đâu. | Ghi giờ ca mới vào lịch, rồi xếp một khung giờ ngủ quanh nó. (rest) | Ngồi yên ba phút, chưa cần xếp giờ ngủ cho cả tuần. (rest) |
| `daily.bundle.changed-plan.15` | về muộn, hẹn bạn bè | Khi quản lý hỏi bạn ở lại thêm một tiếng. | Khi quản lý hỏi bạn ở lại thêm một tiếng, bạn đang tính lại lịch hẹn tối với bạn bè. | Kiểm tra giờ bạn thật sự rảnh sau ca rồi nhắn bạn bè giờ bạn tới dự kiến. (connection) | Tắt điện thoại năm phút, chưa cần tính giờ hẹn tối. (rest) |
| `daily.bundle.decision-fatigue.14` | vừa hết ca đêm | Khi vừa hết ca đêm, chọn gì cũng thấy nặng. | Khi vừa hết ca đêm, bạn đứng trước tủ lạnh mà chưa chọn được nên ăn hay ngủ trước. | Chọn một món có sẵn, ăn xong rồi mới quyết có ngủ ngay hay không. (body) | Uống một ly nước, chưa cần chọn gì trong năm phút. (body) |
| `daily.bundle.too-many-open-loops.13` | nghỉ giữa ca | Khi nghỉ giữa ca, việc dở trong đầu còn nhiều. | Khi tới giờ nghỉ giữa ca, bạn cầm điện thoại xem lại mấy việc lặt vặt còn dở. | Chọn một việc dở cần xong hôm nay, ghi vào ghi chú, gác các việc còn lại tới sau ca. (study_work) | Đi bộ vài bước ở chỗ nghỉ, việc dở để sang sau ca. (body) |
| `daily.bundle.capacity-before-agreement.15` | đổi ca cuối tuần | Khi đồng nghiệp nhờ bạn đổi ca cuối tuần. | Khi đồng nghiệp nhờ bạn đổi ca cuối tuần, bạn muốn gật đầu dù lịch nghỉ của mình đã định. | Kiểm tra lịch nghỉ của bạn rồi trả lời đồng nghiệp là bạn đổi được hay chưa. (boundary) | Uống nước, nghỉ hai phút, chuyện đổi ca để sang lát nữa. (rest) |
| `daily.bundle.automatic-caretaking.13` | về nhà sau ca | Khi vừa hết ca, có người nhờ bạn giúp thêm. | Khi vừa hết ca về tới nhà, có người nhờ bạn giúp thêm một việc nữa và bạn định nhận luôn. | Nói với người nhờ giờ bạn giúp được sau khi nghỉ, hoặc hẹn họ để hôm sau. (boundary) | Ngồi xuống uống nước ba phút, việc nhờ thêm hoãn tới lát nữa. (rest) |
| `daily.bundle.quick-reply.13` | ngủ ngày dậy thấy tin nhóm | Khi ngủ ngày dậy, tin nhắn nhóm chưa đọc hết. | Khi ngủ ngày dậy, bạn thấy nhiều tin nhắn nhóm chưa đọc hết và muốn trả lời nhanh về giờ ca. | Đọc hết tin nhắn nhóm một lượt rồi mới trả lời tin về giờ ca. (connection) | Nghỉ ba phút, uống nước rồi hãy cầm điện thoại lên. (rest) |

## Đã nhập kho (pending) và phần còn lại

- Đã thêm 3 mục `daily.bundle.<issue>.<nn>.{headline,scene,action}` của mỗi bộ ở trạng thái pending, tag việc thường trong `normal_action_tags.json` (digest NFC như trong JSON). Chữ không đổi so với bản nháp đã review.
- Việc nhẹ (`lighter.shift.*`) chưa nhập: mỗi tình huống chỉ có 2 khe việc nhẹ đã đóng băng trong `ISSUE_LIGHT_CATALOG`; cần catalog mới có version stamp (quyết định sản phẩm riêng), không thêm vào khe cũ.
- Bộ chọn "người làm ca" chưa có và không xây: các bộ này là bộ chung theo tình huống; chọn theo nghề cần thu hay suy ra dữ liệu cá nhân mới.
- Duyệt do Codex theo luật hiện hành; không câu nào thuộc privacy, consent, crisis hay safety.
