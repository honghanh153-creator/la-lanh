# Bỏ giọng Cà khịa và nút chọn giọng (cập nhật US-20, US-21, US-22) — T5-03

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Tài liệu này sửa lại yêu cầu. Chưa có code nào đổi. Việc gỡ trên app là #1432, việc gỡ chữ ở kho chữ và máy chủ là #1433. Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) ("Lá nhây thay nút Vibe; bỏ hẳn nội dung Cà khịa"; tuần 5 "bỏ Cà khịa"), issue #1431.
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt**, trừ nhãn "Theo ngày sinh" do chủ dự án ghi trong việc #1431. Không câu nào đã được duyệt để hiện cho người dùng.

Cỡ M: bỏ hành vi đã có, không thêm dữ liệu. US cũ liên quan: [US-20](US-20-tarot-tra-loi-dung-cau-hoi.md) (AC19), [US-21](US-21-note-ngay-rieng-va-doi-moi-ngay.md) (đổi giọng, mẫu ghép), [US-22](US-22-hop-gu-rieng-tung-cap.md) (AC10), [US-03](US-03-doc-note-hom-nay.md) (note đọc theo giọng), [README](README.md) (nhãn).

## Không nhầm với

- **Lá nhây (US-32, việc #1425):** Lá nhây là việc của chính Lá, không phải một giọng đọc. Không dùng lại câu Cà khịa cũ.
- **Giọng đọc của Radar ("Giọng đọc · …", `playful_grounded` và các giọng khác ở `radarOptions.ts`):** đây là cách nói của một bản đọc cho người khác, người dùng chọn khi tạo. **Không nằm trong việc này, không bỏ.**
- **Lựa chọn hình bạn đồng hành (Cửa sổ trời hay Mầm Aura, khóa `la-lanh-companion-style-v1`):** không đổi trong việc này; thuộc US-32.

## User story

Là người dùng, tôi muốn app chỉ nói một giọng thẳng và dễ hiểu, không có nút chọn giọng và không có câu chọc, để tôi khỏi phải chọn và không bị chọc lúc đang mệt.

## Hôm nay app làm gì (đã đọc trong code)

- Nút chọn giọng "Giọng của Lá" ở trang Hồ sơ (`apps/web/src/features/profile/ProfilePage.tsx`, `apps/web/src/shared/vibe/VibePicker.tsx`) có hai lựa chọn: "Thẳng & dễ hiểu" và "Cà khịa" (`VIBE_LABEL` trong `apps/web/src/shared/vibe/vibe.ts`).
- Lựa chọn lưu **chỉ trên máy** ở `localStorage`, khóa `la-lanh-vibe-v1`, giá trị `direct` hoặc `roast`; không gửi đi trừ khi gắn vào lần đọc đó.
- Kiểu `TarotReading` ở `apps/web/src/shared/api/client.ts` có `voice` nhận giá trị `roast`, nghĩa là Tarot đã lưu có thể mang giọng cũ.
- Máy chủ nhận `voice=roast` khi đọc Daily (`apps/api/app/api/v1/routes/daily_notes.py`, hàm `_voiced_note`) và khi hỏi Tarot (`apps/api/app/api/v1/routes/tarot.py`). Với Daily, giọng chỉ là cách trình bày lúc đọc: **bản lưu, bản chia sẻ và bản đã lưu luôn là chữ thẳng.**
- Kho chữ có các dòng `.roast` (`apps/api/app/domains/content/copy_registry.json`) và bản đọc giọng Cà khịa (`apps/api/app/domains/readings/voice.py`).
- Thẻ chia sẻ công khai còn nhãn "Vibe · một lớp" (`apps/api/app/domains/share/service.py`).

## Mốc đo

Việc này không có mốc đo riêng trong kế hoạch. Mốc "Bỏ nút giọng và Cà khịa; thay Lá tím" của tuần 5 ghi trong kế hoạch: "Không còn màn nào hiện Lá tím hay nút giọng; bài đã lưu vẫn mở được (đo bằng máy)". Tài liệu này chép đúng câu đó làm điều kiện đạt của AC-CK-01 và AC-CK-03.

## Quyết định thiết kế (theo Q1–Q5 của `docs/operations/decision-checklist.md`)

1. **Bỏ hẳn nút chọn giọng, không ẩn sau cờ.** Chỉ còn một giọng: thẳng. Lý do: kế hoạch đã chốt "bỏ hẳn nội dung Cà khịa"; một nút chỉ có một lựa chọn là thừa.
2. **Lựa chọn đã lưu trên máy không còn tác dụng.** Dù máy có `la-lanh-vibe-v1 = roast`, app đọc như `direct`. App xóa khóa này một lần khi mở (việc dọn trên máy mình, không gửi đi đâu). Giữ được vì đây là dữ liệu tùy chọn trên máy, không phải dữ liệu cá nhân.
3. **Bài đã lưu và bản chia sẻ mở được như cũ.** Daily: bản lưu vốn là chữ thẳng nên mở như thường. Tarot đã lưu giọng cũ: mở được, giữ đúng chữ đã lưu, không viết lại, không hiện nhãn giọng.
4. **Máy chủ nhận `voice=roast` từ bản app cũ nhưng trả chữ thẳng**, không báo lỗi. Lý do: người còn bản app cũ không bị hỏng màn. Chữ Cà khịa trong kho gỡ ở #1433 sau khi bước này chạy.
5. **Phương án đã cân:** (A) bỏ hẳn nút, đọc mọi máy như thẳng, máy chủ nhận tham số cũ (chọn); (B) giữ nút nhưng tắt sau cờ (loại: giữ code chết, không còn người dùng nào cần); (C) xóa tham số `voice=roast` ở máy chủ ngay (loại: bản app cũ gặp lỗi 4xx).

## Phạm vi

**Bao gồm:** gỡ nút "Giọng của Lá" và chữ "Cà khịa" ở app; đọc lựa chọn cũ trên máy như `direct` và dọn khóa; máy chủ coi `voice=roast` như `direct` (Daily và Tarot); gỡ các dòng `.roast` khỏi kho chữ và các khung Cà khịa khỏi ngữ pháp nội dung; sửa tài liệu (US-20 AC19, US-21, US-22 AC10, chuẩn nội dung, README); đổi nhãn thẻ chia sẻ "Vibe · một lớp" thành "Theo ngày sinh".

**Không bao gồm:** Giọng đọc của Radar; hình bạn đồng hành; Lá nhây; câu chọc mới thay thế; đổi tên tính cách (như "Rực").

## Trạng thái giao diện

| Màn | Trước | Sau |
|---|---|---|
| Hồ sơ → "Giọng của Lá" | hai lựa chọn | **không còn mục này**; không để ô trống hay tiêu đề lẻ |
| Daily, Tarot (đang tải, rỗng, lỗi) | đổi theo giọng | cùng chữ thẳng ở mọi trạng thái; không câu chờ nào kiểu Cà khịa |
| Máy có lựa chọn `roast` cũ | hiện chữ Cà khịa | hiện chữ thẳng, không báo gì |
| Tarot đã lưu giọng Cà khịa | mở được | mở được, đúng chữ đã lưu, không nhãn giọng |
| Thẻ chia sẻ công khai | "Vibe · một lớp" | "Theo ngày sinh" |
| Ngoại tuyến, giảm chuyển động, 320/360/390 px, bàn phím, trình đọc màn hình | như cũ | như cũ; bỏ mục thì thứ tự Tab và tiêu đề trang Hồ sơ vẫn đúng |

## Tiêu chí đạt (AC)

Đối chiếu issue #1431: AC1 → AC-CK-01, AC-CK-02, AC-CK-07; AC2 → AC-CK-03, AC-CK-04, AC-CK-05; AC3 → AC-CK-06.

- **AC-CK-01 — Không còn nút giọng (issue AC1/AC2):** Given app sau việc #1432, When mở Hồ sơ, Then không có "Giọng của Lá", không có chữ "Cà khịa" ở bất kỳ màn nào; test quét chuỗi nguồn web và đạt (kể cả khi `la-lanh-vibe-v1` là `roast`).
- **AC-CK-02 — US và luật nội dung không còn đòi Cà khịa (issue AC1):** Given bộ tài liệu, Then US-20 AC19, US-22 AC10, US-21 (đổi giọng, mẫu ghép), chuẩn nội dung và README đều ghi đã bỏ và chỉ đến tài liệu này; không còn câu "owner duyệt câu Cà khịa" như yêu cầu đang hiệu lực. Test của PR này kiểm đúng điều đó.
- **AC-CK-03 — Lựa chọn cũ trên máy (issue AC2):** Given máy có `la-lanh-vibe-v1 = roast`, When mở app, Then mọi màn hiện chữ thẳng, khóa bị xóa đúng một lần, không có lỗi và không có chữ báo cho người dùng.
- **AC-CK-04 — Bài đã lưu mở được (issue AC2):** Given Daily đã lưu và Tarot đã lưu trước khi bỏ, When mở lại, Then mở được, không lỗi; Tarot giữ đúng chữ đã lưu, không nhãn giọng.
- **AC-CK-05 — Bản app cũ không hỏng (issue AC2):** Given bản app cũ gửi `voice=roast`, Then máy chủ trả 200 với chữ thẳng, cùng nội dung như `direct`; test API cho Daily và Tarot.
- **AC-CK-06 — Nhãn thẻ chia sẻ (issue AC3):** Given thẻ chia sẻ của bản đọc theo ngày sinh, Then nhãn là "Theo ngày sinh", không có chữ "Vibe"; nhãn của bản đọc tổng hòa lá số ("Aura · bản đọc tổng hòa") chưa đổi và ghi ở mục Còn thiếu. Tên tính cách (ví dụ "Rực") giữ nguyên.
- **AC-CK-07 — Kho chữ sạch (issue AC1):** Given sau #1433, Then không còn dòng `.roast` nào trong kho chữ và không khung Cà khịa trong ngữ pháp nội dung; test kho chữ và gate nội dung đạt; các dòng thẳng không đổi một chữ.
- **AC-CK-08 — Không lưu thêm gì:** Given việc gỡ, Then không có trường dữ liệu mới, không gọi mạng mới; việc dọn khóa `la-lanh-vibe-v1` chỉ xảy ra trên máy.

## Edge cases

- Máy dùng chung, người khác từng chọn Cà khịa: khóa bị xóa như AC-CK-03, không để lại gì.
- Người đang mở app lúc phát hành: lần tải sau mới áp dụng; không cần đăng nhập lại.
- Liên kết chia sẻ cũ: vẫn mở, nhãn mới "Theo ngày sinh" hiện cho thẻ theo ngày sinh.
- Tarot ở câu hỏi nhạy cảm: vốn đã bị ép khỏi giọng Cà khịa; giữ nguyên.
- Radar còn nút "Giọng đọc": không đụng.

## Phụ thuộc và vùng file

- Phụ thuộc: #1432 (gỡ nút giọng trên app), #1433 (gỡ nội dung Cà khịa ở kho chữ và máy chủ), US-32 (Lá nhây) không chặn việc này.
- Vùng file dự kiến (do #1432/#1433, không thuộc PR này): `apps/web/src/shared/vibe/*`, `apps/web/src/features/profile/ProfilePage.tsx`, `apps/api/app/api/v1/routes/daily_notes.py`, `tarot.py`, `apps/api/app/domains/readings/voice.py`, `apps/api/app/domains/content/copy_registry.json`, `apps/api/app/domains/share/service.py`.
- Vùng file của PR này: `docs/user-stories/US-20-*`, `US-21-*`, `US-22-*`, `README.md`, tài liệu này, `docs/foundation/la-lanh-plain-vietnamese-content-standard.md`, `scripts/us-bo-ca-khia.test.mjs`.

## Kiểm tra bản đồ dữ liệu (G-privacy)

Không thêm trường dữ liệu cá nhân nào. Lựa chọn giọng vốn chỉ nằm trên máy (`la-lanh-vibe-v1`); việc này xóa nó. Không đổi `/privacy`, Apple App Privacy hay Google Data Safety vì không có dữ liệu mới và không có dữ liệu bị gửi thêm. Nếu #1432 phát hiện chữ nào trong `/privacy` nhắc "giọng Cà khịa", đó là chữ riêng tư: đưa vào danh sách chờ chủ dự án duyệt, không tự sửa.

## Còn thiếu hôm nay

- Chưa có code: #1432 và #1433 làm các AC-CK-01, 03 đến 08.
- Nhãn của bản đọc tổng hòa lá số ("Aura · bản đọc tổng hòa") và dòng "Aura · Tổng hòa lá số" ở Insight chưa có nhãn mới; cần chữ chờ duyệt, không nằm trong #1431.
- Chưa xác minh trên app thật số máy đang còn lựa chọn `roast`; app không gửi số này đi nên không đo được, chỉ biết qua người thật.
