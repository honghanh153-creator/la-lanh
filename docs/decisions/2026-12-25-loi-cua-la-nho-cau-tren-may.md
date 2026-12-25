# Lời của Lá: chọn câu kế tiếp theo câu máy đã nhớ (W1, #626, mức L)

Ngày: 25.12.2026. Người viết: Claude. Việc: [#626](https://github.com/honghanh153-creator/la-lanh/issues/626). Kế hoạch gốc: [W1 trong #626](https://github.com/honghanh153-creator/la-lanh/issues/626#issuecomment-7001994850). Owner chọn W1 ngày 17.11.2026 và duyệt câu quyền riêng tư ngày 19.11.2026. Tài liệu này không viết câu mới, không duyệt câu, không bật cài đặt.

## 1. Bối cảnh

Mỗi chủ đề Daily chỉ có một câu của Lá, nên chủ đề quay lại là câu quay lại. Kho câu có thêm các cặp `la.issue.*` đã duyệt nhưng chọn câu đang tắt. Phần nhớ câu trên máy (`laLineMemory`) đã có, chưa ai đọc.

## 2. Lựa chọn đã cân nhắc

| | Cách | Kết luận |
|---|---|---|
| A | Máy nhớ mã cặp câu đã hiện cho từng chủ đề, gửi mã trong một header; API chọn cặp đứng sau nó | **Chọn** (W1) |
| B | API tự chọn theo ngày, không nhớ gì | Chỉ dùng khi máy chưa nhớ gì. Chọn đều theo `ngày mod số câu` bị kẹt: chủ đề quay lại đúng nhịp với số câu thì luôn ra một câu. Vì vậy điểm bắt đầu lấy từ băm (hạt biên tập, chủ đề, ngày) |
| C | API lưu câu đã nói cho từng người | Loại: thêm dữ liệu ở máy chủ; owner đã chọn W1 |

## 3. Quyết định

- **Cài đặt:** `LA_LANH_DAILY_LA_LINE_MEMORY`, mặc định `false`. Khi tắt, bản trả lời và bản lưu như trước.
- **Điều kiện chọn câu:** cài đặt bật, câu `privacy.la-line-device-memory` đã duyệt, và chủ đề có ít nhất một cặp thêm đã duyệt cả hai giọng.
- **Con trỏ:** mã cặp ổn định (`la.issue.<chủ đề>.<nn>` hoặc `authored`), không phải số thứ tự. Thứ tự cặp cố định theo từng người; thêm hay rút một cặp không làm câu kế tiếp rơi lại đúng câu vừa nói.
- **Thời điểm chọn:** một lần, sau khi biết chủ đề cuối cùng và trước khi thẻ được ghi. Thẻ ghi cả hai giọng và mã cặp (`companion_pair`), nên mở lại, đổi giọng hay sửa kho câu sau đó đều giữ nguyên câu.
- **Header `X-La-Line-Memory`:** `chủ đề=mã cặp`, cách nhau dấu phẩy, tối đa 2.048 byte. Sai dạng, trùng chủ đề hoặc quá dài thì bỏ cả header và chọn như máy chưa nhớ gì. Không ghi log, không lưu.
- **Khi nào máy nhớ:** chỉ khi Trang chủ đã hiện câu đó. Nếu một thông báo đang chiếm ô của Lá, hoặc người đọc đã chọn mood nên Lá trả lời theo mood, câu của thẻ chưa được nói nên không nhớ.
- **Ai được ghi trí nhớ:** quyền ghi được lấy lúc mỗi yêu cầu bắt đầu và đi cùng đúng thẻ mà yêu cầu đó mang về (theo mã bản đọc). Yêu cầu sau không cho yêu cầu trước mượn quyền, nên câu trả lời của một yêu cầu gửi trước khi "Xoá lịch sử" không ghi lại được điều vừa xoá, kể cả khi trang đã tải lại thẻ trong lúc chờ.

## 4. Câu nào vẫn có thể lặp (AC1)

- Chủ đề có `n` câu dùng được thì câu quay lại sau `n` lần gặp chủ đề đó. Chủ đề chỉ có một câu thì vẫn lặp mỗi lần.
- Máy chưa nhớ gì (máy mới, đăng xuất, "Xoá lịch sử", chặn lưu trữ) bắt đầu bằng câu chọn theo băm, có thể trùng câu gần nhất.
- Lượt đọc mở đầu bằng góc tiền, và các nơi không gửi header, chọn như máy chưa nhớ gì.
- Thẻ do Luna viết câu riêng cho Lá không mang mã cặp và không đổi trí nhớ.

## 5. Hệ quả

- Hợp đồng thêm trường tuỳ chọn `la_line` và một header tuỳ chọn; vắng khi tắt.
- Thẻ có câu chọn là `reading-candidate/v5`. Bản cũ hơn không mở được, nên phải phát hành bản đọc được v5 (cài đặt tắt) trước khi bật.
- Mốc AC2/AC3 (≤20% ngày lặp trong 30 ngày) cần nhiều câu hơn số đã duyệt. Số đo nằm trong PR.
- Dữ liệu cá nhân, mô hình đe doạ ngắn và việc phải xong trước khi bật: `docs/legal/2026-12-25-la-line-memory-g8-review.md`.

## 6. Cách hoàn tác

- Chưa bật: không có gì để hoàn tác.
- Đã bật: đặt lại `false` và khởi động lại API. Thẻ đã ghi giữ câu của nó và vẫn cần bản đọc v5. Trí nhớ trên máy còn đó nhưng không có tác dụng, mất khi đăng xuất hoặc xoá lịch sử.
- Thứ tự bật và mốc lùi: `docs/operations/luna-rewrite-release-runbook.md`.
