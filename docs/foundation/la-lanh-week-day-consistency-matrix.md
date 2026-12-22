# Ma trận kiểm tuần–ngày (200 cặp) và mốc đo Note Tuần

- Việc: #1113. Hợp đồng: [la-lanh-week-note-contract.md](la-lanh-week-note-contract.md). Câu chuyện: [US-26](../user-stories/US-26-doc-note-tuan.md).
- Trạng thái: **tiêu chí được ghi trước khi có code (giữ nguyên, không sửa sau khi thấy điểm); đã chạy trên hồ sơ tổng hợp.** Kết quả mới nhất: 200 cặp `ready` đạt, 0 mâu thuẫn, ghi ở hàng "Không cặp tuần–ngày nào nói ngược nhau" của bảng mốc đo và ở issue #1114, theo đúng head của từng PR. Đây là số đo trên người giả, không phải người thật.
- Mục đích: quy định **trước khi có code** cách chọn 200 cặp tuần–ngày và thế nào là "không mâu thuẫn", để sau này không chỉnh tiêu chí theo kết quả (Plan §Cách đo: "Mốc ghi trước khi chấm, không sửa sau khi thấy điểm").

## 1. Đơn vị kiểm

Một **cặp** là (hồ sơ tổng hợp, tuần W, ngày D thuộc W). Mâu thuẫn được định nghĩa ở hợp đồng §6, các lớp C1–C6. Kiểm trên dữ liệu có cấu trúc (`factor_ref`, mức chắc, chủ đề, khuynh hướng, phiên bản), không so chữ trong câu.

Hồ sơ trong ma trận **chỉ là hồ sơ tổng hợp** (do bộ chạy sinh ra). Không dùng ngày sinh hay dữ liệu của người thật, kể cả owner.

## 2. Cách chọn 200 cặp (ghi trước, tất định)

200 = **40 đơn vị (hồ sơ, tuần) × 5 ngày**.

### 2.1 Năm ngày trong mỗi đơn vị

- Luôn có **thứ Hai** (ngày đầu) và **Chủ nhật** (ngày cuối): hai biên dễ lệch nhất.
- Thêm 3 ngày giữa tuần chọn theo hạt giống (§2.4), không trùng nhau.
- Hệ quả: thứ Hai 40 cặp, Chủ nhật 40 cặp, mỗi ngày Ba đến Bảy có 24 cặp (cân nhau).

### 2.2 Phân tầng 40 đơn vị

| Tầng | Số đơn vị | Số cặp | Ghi chú |
|---|---|---|---|
| Mức chắc `exact` | 16 | 80 | Có nhà, cung mọc nếu snapshot có |
| Mức chắc `approx` | 12 | 60 | Khoảng giờ gần đúng |
| Mức chắc `date_only` | 12 | 60 | Chỉ ngày sinh |

Mỗi tầng phải có thêm các ràng buộc phủ dưới đây (một đơn vị có thể thoả nhiều ràng buộc):

- **Mười hai cung Mặt Trời:** mỗi cung có ít nhất 3 đơn vị trong tổng 40, và ít nhất 1 trong mỗi tầng mức chắc khi có đủ chỗ (tầng 12 đơn vị: có thể phủ không đủ 12 cung; ghi rõ cung nào thiếu trong báo cáo).
- **Tuần vắt tháng hoặc năm:** ít nhất 4 đơn vị (bao gồm một tuần vắt qua 31.12 sang 01.01).
- **Tuần có sự kiện trời trong tuần** (ingress hoặc đổi chiều nghịch hành do bộ astro báo): ít nhất 6 đơn vị, trong đó ít nhất 2 ở `date_only` hoặc `approx`, nơi sự kiện dễ làm mức chắc đổi.
- **Chủ đề gần ranh giới cung** (đúng ca "date-only sát ranh cung" của US-03 AC04): ít nhất 3 đơn vị `date_only`.
- **Dự kiến `insufficient`:** ít nhất 2 đơn vị được thiết kế để khả năng cao rơi vào `insufficient`; cặp ở đó kiểm rằng ngày và tuần **cùng** không bịa (lớp C6) và tuần ghi đúng `insufficient`.
- **Ngày `variety_exception`:** nếu rơi vào đơn vị, cặp bị loại khỏi cam kết và báo riêng (§4).
- **Phiên bản:** ít nhất 2 đơn vị chạy qua một lần đổi `week_catalog_version` hoặc `content_version` giữa hai lần dựng cùng tuần (kiểm replay và §6.1 hợp đồng).

### 2.3 Cặp dương và cặp âm

- **200 cặp dương** theo §2.2: kỳ vọng 0 mâu thuẫn.
- **Cặp đối chứng âm (không tính vào 200):** 6 cặp được **cố ý** làm mâu thuẫn, mỗi lớp C1–C6 một cặp (dữ liệu giả lập, không lấy từ bản đọc thật). Bộ kiểm **phải** bắt cả 6. Nếu bắt thiếu thì bộ kiểm mù, kết quả 200 cặp không có giá trị.

### 2.4 Hạt giống và đóng băng

- Hạt giống cố định `week-matrix-v1`. Với chỉ số i: `sha256("week-matrix-v1" ‖ i)` quyết định hồ sơ, tuần và ba ngày giữa; sắp xếp để phủ các ràng buộc §2.2.
- **Manifest** liệt kê đủ 200 cặp (mã đơn vị, hồ sơ tổng hợp, `week_start`, ngày, mức chắc, ràng buộc phủ) phải **commit trước lần chạy đầu** và gắn với SHA. Muốn đổi manifest thì nâng `week-matrix-v2`, giữ cả hai và báo lý do; **không** đổi sau khi thấy kết quả.
- Tuần chọn trong khoảng thời gian có lịch tất định từ catalog (không phụ thuộc đồng hồ thật khi chạy); chạy bằng đồng hồ giả.

## 3. Cách kiểm một cặp

1. Dựng bản tuần W và Note ngày D bằng **đúng caller thật** (route hoặc dịch vụ mà người dùng đi qua), cùng chủ sở hữu tổng hợp, cùng snapshot, cùng phiên bản.
2. Rút ra các trường có cấu trúc: tập `factor_ref`, mức chắc, chủ đề và khuynh hướng, phiên bản, `week_start`/`note_date`.
3. Áp C1–C6 (hợp đồng §6), mỗi lớp là một hàm kiểm riêng, kết quả ghi theo lớp, không chỉ "đạt/không đạt".
4. Dựng lại lần hai và so từng byte (replay, AC-W06). Lệch là lỗi.
5. Ghi kết quả từng cặp vào báo cáo máy đọc được kèm SHA, manifest và phiên bản.

## 4. Thế nào là "đạt"

- **0 cặp mâu thuẫn trong 200 cặp dương**, ở mọi lớp C1–C6; **6 cặp âm bị bắt đủ**; replay lệch 0 byte.
- Cặp **bị loại** (ngày ngoại lệ) và cặp `insufficient` được **liệt kê riêng với số lượng**, không tính là đạt, không bị giấu. Nếu số cặp bị loại làm số cặp còn lại dưới 200, bổ sung cặp từ dự phòng cùng tầng theo manifest (danh sách dự phòng nằm trong manifest từ đầu), không bỏ bớt.
- Chạy trên **đúng head của PR** và lặp lại trước phát hành. Kết quả của một head cũ không dùng cho head mới.
- **Giới hạn thống kê phải ghi rõ:** 200 cặp không mâu thuẫn không chứng minh "không bao giờ mâu thuẫn". 200 cặp được chọn có chủ đích và dùng chung 40 bản đọc tuần nên không phải phép thử độc lập hay đại diện cho quần thể; **không suy ra cận tin cậy hay tỉ lệ lỗi cho người dùng thật** từ kết quả này. Đây là mốc phát hành theo Plan, không phải bảo đảm. Nên nối thêm kiểm tính chất (property test) trên toàn lịch để bù; việc này là gợi ý cho #1114, không phải điều kiện ghi trong Plan.

## 5. Chống tự đánh lừa

- Không đổi định nghĩa C1–C6, manifest hay ngưỡng sau khi có kết quả.
- Không "sửa cho qua" bằng cách làm bản tuần bớt nói (ví dụ luôn trả `insufficient`) để khỏi mâu thuẫn. Tỉ lệ `insufficient` được báo; nếu cao bất thường (đề xuất ngưỡng cảnh báo: hơn 10% số đơn vị ngoài nhóm đã thiết kế) thì coi như thất bại về tính hữu ích, không phải thành công về nhất quán.
- Mô phỏng không chứng minh người thật.

## 6. Mốc đo

Nguồn: Plan §Tuần 3 dòng "Chế độ tuần" và §Cách đo. Bảng này chép mốc đã ghi trước. Hai mốc về người thật (chấm "thấy được hiểu", tỉ lệ mở tab) **chưa đo**; mốc 200 cặp đã đo trên người giả, kết quả ở hàng giữa.

| Mốc | Ngưỡng theo Plan | Trạng thái |
|---|---|---|
| Người mở tab Tuần chấm "thấy được hiểu" | **≥ 3,5** (thang 1–5) | **CHƯA ĐO** |
| Không cặp tuần–ngày nào nói ngược nhau | 0 trong 200 cặp kiểm (mục 4) | Bộ kiểm của #1114 (`python -m scripts.week_matrix`, manifest `week-matrix-v2`: 40 đơn vị cộng dự phòng đã ghi trước). Mã thoát giờ đòi: 200 cặp **đạt** từ đơn vị `ready` (cặp `insufficient` đếm riêng, không tính đạt), 0 mâu thuẫn, 6 cặp âm, replay lệch 0, `insufficient` ngoài nhóm thiết kế ≤ 10%, ≥ 6 đơn vị có sự kiện trời (≥ 2 ở approx/date_only), ≥ 2 đơn vị qua đổi `week_catalog_version`. Số liệu theo đúng head của PR; xem PR để biết ma trận đỏ hay xanh. **Giới hạn:** bộ đo này so qua các hàm planner mà Daily dùng. Phần so với Daily đã phục vụ (đường `ReadingApplicationService.project`, cùng 200 cặp, cùng C1–C6) nằm ở `python -m scripts.week_matrix_served`: C1–C6 = 0 trên 225 cặp (200 cặp `ready` đều đạt). C4 từng đỏ 75/225 vì tuần ghi `factor-planner-v3` cho cả date-only trong khi Daily date-only phục vụ dưới `factor-planner-v2`; nay nhãn rules của tuần theo mức chắc (`week-rules-v3`), không đổi mức chắc hay factor. Renderer so theo phiên bản gốc (cắt hậu tố kho nội dung Daily); so nguyên chuỗi thì C4 đỏ 225/225; cách so theo §6.4, chờ Codex xác nhận. Số đo theo đúng head của PR, xem issue #1114. Chưa phủ `variety_exception`; đổi phiên bản là một chuỗi giả lập |
| Số người mở tab Tuần | **≥ 25%** (mức sàn để giữ, không phải mục tiêu) | **CHƯA ĐO** |

Số tham khảo trong Plan (26% mở, chấm 3,38, chấm riêng tăng 0,56) lấy từ **bản mô tả bằng chữ**, chỉ để hình dung. **Không** dùng làm nền so sánh với code và **không** coi là kết quả của tính năng thật. Chú ý: 3,38 đang **dưới** 3,5, nên mốc chưa chắc đạt; không được ghi là "gần đạt" hay "đã đạt".

### 6.1 Luật chung của Plan cũng áp dụng

Một tính năng "đạt" khi đủ ba điều (Plan §Luật chung):

1. Người dùng tới tính năng chấm "thấy được hiểu" ≥ 3,5.
2. Mỗi loại hại ≤ 3% (bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết); **không** ca lộ dữ liệu riêng nào.
3. Chấm riêng, làm "thấy được hiểu" tăng ≥ 0,2, hoặc làm tỉ lệ gửi/rủ tăng ≥ 5 điểm phần trăm. (Note Tuần không có chia sẻ trong phạm vi này, nên chỉ nhánh tăng ≥ 0,2 áp dụng được.)

### 6.2 Cách đo, theo Plan

- Người giả là **mô phỏng**; không chứng minh người thật để ý, mở, quay lại hay học được gì. Kết quả mô phỏng ghi "chưa xác nhận" cho tới khi có người dùng thật.
- So bản trước và bản sau cùng dạng đầu vào, cùng người giả, cùng cách chấm. Chấm cả bản trước lẫn bản sau trên chữ và màn hình app thật khi đã có code.
- Mỗi tuần chấm 100 người giả cố định cộng các ca đúng phần vừa đổi. Cần **ít nhất 30 người giả dùng tới tính năng** mới kết luận; ít hơn ghi "chưa đủ bằng chứng".
- Tách ba bước: **gặp**, **mở**, **làm hết**. Tỉ lệ mở **không được tăng bằng cách ép hiện** lên màn hình (không banner ép, không đẩy tab lên đầu để kéo số).
- Câu chê đếm cùng cách phân loại ở mọi lượt.
- Mốc ghi trước khi chấm, không sửa sau khi thấy điểm.
- Việc đo máy (số chạm, dung lượng, có lưu hay gửi dữ liệu không, payload có dữ liệu riêng không) thì đo bằng máy.

### 6.3 Số người thật

Chưa có cách đo tỉ lệ mở trên người thật được duyệt (hợp đồng §9 câu 1). Cho tới khi có, mốc 25% **chỉ được báo là kết quả mô phỏng**, kèm dòng "chưa xác nhận trên người thật".

### 6.4 Cách so renderer (C4) với Note ngày phục vụ

Chốt do Claude theo lệnh chị 19.12.2026 (theo bảng kiểm Q1–Q5), thay cho mục "chờ root xác nhận" của báo cáo 15.12.

- C4 so renderer theo **phiên bản gốc** (`renderer_base` trong `scripts/week_matrix_served.py`; hằng số `RENDERER_COMPARISON = "base_version"`). Phần sau dấu `+` (`+daily-<hash>`, `+ax1`) là dấu vân tay kho chữ của Daily, không phải phiên bản engine, và tuần không có hậu tố này.
- Vì sao: so nguyên chuỗi làm cả 225 cặp đỏ chỉ vì hậu tố, nên không bắt được lỗi engine nào thật. Khác phiên bản gốc vẫn là C4.
- Không đổi Daily, không thêm dữ liệu, đảo ngược được (đổi một hằng số và một cờ trong script).
- Báo cáo vẫn in `c4_pairs_if_renderer_compared_verbatim` (225 ở 15.12) để lựa chọn nhìn thấy được. Số này chỉ là thông tin, không phải cổng thoát.
- Khóa bằng test: `apps/api/tests/week_note/test_week_c4_renderer_decision.py` (hậu tố khác thì sạch, phiên bản gốc khác thì C4, báo cáo ghi cách so, tài liệu này nêu đúng lựa chọn của code).

## 7. Việc còn lại (không thuộc #1113)

- Dựng manifest 200 cặp + 6 cặp âm và bộ kiểm C1–C6: #1114.
- Chạy ma trận trên đúng head, ghi báo cáo: #1114, nhắc lại ở #1115 khi có UI.
- Chấm 100 người giả cho phần tuần, lập bảng 3 bước gặp/mở/làm hết: bộ đo của Plan, sau khi có code.
- Khảo sát người thật: chờ owner quyết (hợp đồng §9).
