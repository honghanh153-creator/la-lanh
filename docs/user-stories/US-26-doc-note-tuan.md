# US-26 — Đọc Note Tuần (chế độ tuần)

> **Trạng thái (cập nhật 26.12.2026): ĐÃ DỰNG, SAU CỜ TẮT, CHƯA ĐO NGƯỜI THẬT.** Hợp đồng này mở đường cho #1114 (API, đã gộp: #1135, #1154, #1160, #1289, #1334) và #1115 (web, đã gộp: #1153, #1338). Cờ `week_note_enabled` mặc định tắt; chưa bật cho ai. Chữ thật của tuần còn `pending` nên bản tuần vẫn trả khung chung; chưa có số đo người thật (tỉ lệ mở tab chưa đo). Nguồn: issue #1113; [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 3 và §Cách đo; hợp đồng kỹ thuật [`la-lanh-week-note-contract.md`](../foundation/la-lanh-week-note-contract.md); ma trận kiểm [`la-lanh-week-day-consistency-matrix.md`](../foundation/la-lanh-week-day-consistency-matrix.md).
>
> **Copy trong tài liệu này là chữ giữ chỗ, đang chờ duyệt** (luật copy mới phải pending trước review). Không có chữ nào ở đây đã được duyệt để hiện cho người dùng.

## Không nhầm với US-18

US-18 là **Recap Chủ nhật của Vòng Lá** (Radar, nhìn lại tuần đã qua, có thẻ chia sẻ). US-18 đang **DEFERRED** và không được dùng lại cho việc này. US-26 là **Note Tuần**: một hướng đọc cho **tuần đang diễn ra**, cùng gốc với Note ngày. Bảng phân biệt:

| | US-26 Note Tuần | US-18 Recap Chủ nhật (DEFERRED) |
|---|---|---|
| Nhìn về | Tuần hiện tại, đang sống | Tuần đã qua |
| Dữ liệu | Lá số của chính người đọc + trời của tuần | Hoạt động Vòng Lá (số lá mở, request, mutual) |
| Liên quan người khác | Không | Có (pool, mutual) |
| Chia sẻ | Không có thẻ chia sẻ trong phạm vi này | Từng thẻ |
| Quan hệ với Note ngày | Phải không mâu thuẫn Note ngày trong tuần | CTA dẫn về US-03 |
| Trạng thái | Đã dựng sau cờ tắt (26.12.2026); chữ thật chờ duyệt, chưa đo người thật | Deferred |

## User story

Là người đã có lá số và đang đọc Note ngày, tôi muốn mở tab Tuần để thấy một hướng cho cả tuần này, dựa trên đúng dữ kiện của tôi, rồi quay lại Note ngày mà không thấy hai chỗ nói ngược nhau; và khi tôi chỉ có ngày sinh thì bản tuần nói đúng mức chắc đó, không giả vờ biết giờ sinh.

## Phạm vi

**Bao gồm:** lối vào tab Tuần; đọc bản tuần (hướng chung, vài yếu tố chính, gợi ý nhẹ); mở lại cùng bản trong tuần (replay); trạng thái loading/empty/error/offline; ba mức chắc (exact, approx, date-only) và trạng thái không đủ dữ kiện; quay lại Note ngày.

**Không bao gồm:** chia sẻ hay lưu bản tuần; duyệt tuần cũ hay tuần sau; tính năng thông báo; mood theo tuần; so sánh hai người; truyện hay bài Học trong tab Tuần (thuộc việc khác của Plan); bất kỳ thu dữ liệu mới. Plan không có những mục này, nên không thêm.

## Điều kiện và kết quả

- Tiền điều kiện: có chart snapshot đang hoạt động (US-02/06) và phiên hợp lệ (US-01). Chưa có thì quay về US-02, không hiện bản tuần giả (giống US-03 AC03).
- Kết quả: người đọc thấy một bản tuần có `week_start`, mức chắc và phiên bản; mở lại trong cùng tuần ra đúng bản đó.
- Công tắc: mặc định **tắt** cho người dùng thật cho tới khi owner duyệt phát hành. Mô phỏng người giả không chứng minh người thật.

## Định nghĩa dùng trong AC

- **Ngày** = ngày lịch theo `Asia/Ho_Chi_Minh` (`local_date`), đúng cách Note ngày xác định (US-21 §Định nghĩa). Client chỉ xem trước; máy chủ là nguồn chuẩn.
- **Tuần** = từ thứ Hai 00:00 đến Chủ nhật 24:00 theo cùng múi giờ. `week_start` là `local_date` của thứ Hai. Chi tiết và biên: hợp đồng §2.
- **Mức chắc (precision)**: `exact`, `approx`, `date_only`, ánh xạ từ độ chắc giờ sinh đã có (`exact`, `approximate`, `unknown`). Chi tiết hợp đồng §4.
- **Không đủ dữ kiện (`insufficient`)**: trạng thái dữ liệu khác với lỗi mạng; hợp đồng §4.3.
- **Note ngày liên quan** = Note ngày của bất kỳ ngày nào trong tuần đó, của cùng chủ sở hữu và cùng chart snapshot.

## User flow

```mermaid
flowchart TD
  A["Mở tab Tuần"] --> B{"Có chart snapshot hoạt động?"}
  B -->|Không| C["Về US-02: khai ngày sinh"]
  B -->|Có| D["Loading"]
  D --> E{"Mạng và máy chủ"}
  E -->|Có bản tuần| F["Đọc bản tuần + mức chắc"]
  E -->|Không đủ dữ kiện| G["Trạng thái insufficient (không bịa)"]
  E -->|Lỗi| H["Error + Thử lại"]
  E -->|Offline, có bản trong tuần này| I["Hiện bản đã có + nhãn offline"]
  E -->|Offline, không có| J["Empty offline + Thử lại"]
  F --> K["Quay lại Note ngày (US-03)"]
  G --> K
  I --> K
```

## Acceptance Criteria (Given/When/Then)

### Lối vào và đọc

- **AC-W01 — Entry:** Given người có chart snapshot hoạt động, When chạm tab Tuần, Then bản tuần của tuần hiện tại hiện ra mà không cần đăng nhập, không có cổng chặn và không cần nhập thêm thông tin.
- **AC-W02 — Chưa có hồ sơ:** Given chưa có snapshot hoạt động, When mở tab Tuần, Then đưa về US-02 và không hiện bản tuần giả hay mẫu.
- **AC-W03 — Đọc:** Given bản tuần đã tải, When đọc ở 390×844, Then thấy tuần nào (khoảng ngày), mức chắc, hướng chung và vài yếu tố chính; mỗi nhận định có `factor_ref` truy ngược được (hợp đồng §3); không có câu nào nói điều dữ liệu không cho phép.
- **AC-W04 — Quay lại:** Given đang ở bản tuần, When bấm quay lại hoặc chạm Note ngày, Then về đúng Note ngày hôm nay, trạng thái Home và Note giữ nguyên (đúng US-03 AC15) và không phát sinh ghi dữ liệu.
- **AC-W05 — Chỉ tuần hiện tại:** Given màn tuần, When tìm cách xem tuần trước hoặc sau (nút, URL, tham số), Then không có đường nào; máy chủ từ chối tham số ngày tuỳ ý. Tuần cũ không xem lại được. Đây là cách giữ "không thêm lịch sử".

### Replay

- **AC-W06 — Replay trong tuần:** Given đã đọc bản tuần, When mở lại nhiều lần trong cùng tuần (kể cả sau cache miss, khởi động lại máy chủ), Then cùng `(chủ sở hữu, week_start, chart snapshot, phiên bản)` trả đúng cùng nội dung và cùng `factor_ref`.
- **AC-W07 — Đổi tuần:** Given qua 00:00 thứ Hai, When mở tab Tuần, Then bản mới của tuần mới; nếu đang đọc đúng lúc qua tuần thì không đổi nội dung đang mở, chỉ báo nhẹ khi quay lại hoặc làm mới (cùng tinh thần US-03 §9).
- **AC-W08 — Đổi dữ liệu nền:** Given người sửa giờ/nơi sinh (US-06/23) làm chart snapshot đổi, When mở tab Tuần, Then là bản mới theo snapshot mới, không trộn factor snapshot cũ. Bản cũ không còn xem được.
- **AC-W09 — Không lệch Note ngày:** Given bất kỳ ngày D trong tuần W của cùng chủ sở hữu và snapshot, When so Note ngày D với bản tuần W, Then không có mâu thuẫn theo các lớp C1–C6 của hợp đồng §6. Kiểm bằng ma trận 200 cặp (xem ma trận).

### Trạng thái

- **AC-W10 — Loading:** Given đang tải, When quá 4 giây, Then chuyển sang error hoặc offline có nút thử lại; không loading vô hạn; skeleton tĩnh khi bật giảm chuyển động.
- **AC-W11 — Empty/insufficient:** Given lá số không đủ dữ kiện để nói điều gì chắc cho tuần, When mở tab Tuần, Then hiện trạng thái insufficient nói thật là chưa đủ dữ kiện, không điền câu chung chung để cho đủ chữ, và không đổi độ chắc để có chữ.
- **AC-W12 — Error:** Given máy chủ lỗi hoặc 401/409/5xx, When mở tab Tuần, Then có thông báo ngắn, nút thử lại, và lỗi không phản chiếu dữ liệu người dùng; Note ngày vẫn vào được.
- **AC-W13 — Offline có bản:** Given offline và đã có bản tuần của tuần này trong bộ nhớ tạm hợp lệ, When mở tab Tuần, Then hiện bản đó với nhãn rõ là bản đã lưu trên máy, không nói là vừa cập nhật.
- **AC-W14 — Offline không bản hoặc bản đã hết tuần:** Given offline và không có bản của tuần hiện tại (kể cả có bản của tuần trước), When mở tab Tuần, Then hiện empty offline có thử lại; không hiện bản tuần trước như thể là tuần này.
- **AC-W15 — Chốt trạng thái:** Mọi nút nhìn thấy trong tab Tuần dẫn tới một màn đang chạy; không có nút chết (cùng tinh thần US-03 AC29).

### Mức chắc

- **AC-W16 — exact:** Given giờ và nơi sinh đủ chính xác, When dựng bản tuần, Then được dùng yếu tố cần góc/nhà, nhãn mức chắc là `exact`.
- **AC-W17 — approx:** Given giờ sinh gần đúng, When dựng bản tuần, Then chỉ dùng yếu tố bền trong cả khoảng giờ; không nói nhà hay góc mọc như chắc; nhãn `approx` và câu nói đúng mức chắc đó.
- **AC-W18 — date-only:** Given chỉ có ngày sinh, When dựng bản tuần, Then chỉ dùng yếu tố bền theo ngày sinh (không Mặt Trăng, cung mọc, nhà, theo US-21 AC08); nhãn `date_only` và câu nói rõ là bản đọc từ ngày sinh. Điểm chấm của nhóm này không được thấp hơn nhóm có giờ sinh quá 0,2 (mốc Plan cho lá số không cần giờ sinh, kiểm khi đo).
- **AC-W19 — Không nâng mức chắc:** Given bất kỳ mức, When một nội dung cần mức cao hơn mức hiện có, Then bỏ nội dung đó hoặc chuyển insufficient; không dùng câu "có thể" để lách. Nâng mức chỉ qua hành động có chủ ý của người dùng (giống US-03 AC20) và là bản mới.

### An toàn, riêng tư, truy cập

- **AC-W20 — Quyền sở hữu:** Given chủ sở hữu khác, thiếu phiên, thiếu Origin tin cậy hoặc tham số thừa, When gọi API tuần, Then bị từ chối không liệt kê, không lộ trạng thái chủ khác, phản hồi `no-store`.
- **AC-W21 — Không dữ liệu mới:** Given đọc/mở/quay lại tab Tuần, When kiểm request, log, URL, lưu trữ máy và analytics, Then không có ngày sinh, giờ, nơi sinh, tọa độ, mood, hay token trong URL/log/analytics; không bảng hay khoá lưu mới chỉ để xoay nội dung hay đếm lượt mở.
- **AC-W22 — Nội dung an toàn:** Given bất kỳ bản tuần, Then không chẩn đoán, không định mệnh tuyệt đối, không dự báo sự kiện đời sống, không lời khuyên rủi ro cao (như US-03 AC11, AC18; owner 03/11: nhà nào cũng theo nghĩa, không đoán sự kiện).
- **AC-W23 — Xoá:** Given người xoá dữ liệu hoặc reset hồ sơ, When xong, Then không còn bản tuần hay bộ nhớ tạm của họ trên máy chủ và trên máy (theo đường xoá hiện có của Note ngày).

### Trình bày và truy cập

- **AC-W24 — A11y:** Given 320/360/390/430px, chữ 200%, bàn phím, đọc màn hình, giảm chuyển động, When dùng tab Tuần, Then nội dung xuống dòng gọn, mục chạm ≥44px, focus nhìn thấy, trạng thái đổi được thông báo qua live region, không bị cắt (theo US-03 AC30).
  - Trạng thái 02.01.2027 (#1115 AC2): có test qua UI cho mọi trạng thái ở 360/390 và chữ 200%, thao tác bàn phím và vùng thông báo ([bằng chứng](../reviews/2027-01-02-1115-ac2-a11y/README.md)); chưa nghe thử bằng VoiceOver/TalkBack và cài đặt chữ lớn trên máy thật.

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Mở lúc Chủ nhật 23:59 rồi sang thứ Hai | AC-W07: không đổi bản đang mở |
| Tuần vắt qua tháng/năm (29.12 đến 04.01) | `week_start` vẫn là thứ Hai; test biên trong ma trận |
| Giờ thiết bị sai | Máy chủ là chuẩn (US-03 §9); client chỉ xem trước |
| Ngày Note ngày bị coi là ngoại lệ (`variety_exception`) | Loại khỏi cam kết và báo riêng, không tính là đạt (US-21) |
| Người dùng đổi hệ đọc/cách tính (US-07) | Snapshot khác nên bản tuần khác; không trộn |
| Khách hết phiên | Như US-03: mutation cần phiên mới; không hiện nội dung cũ |
| Tab Tuần bị tắt công tắc | Không hiện tab; không route nào thay thế |

## Tracking

Không thêm analytics, URL hay lưu trữ riêng cho hành vi mở tab Tuần (khớp #1115 AC3). Cách đo tỉ lệ mở ≥25% trên người thật **chưa được quyết** và là câu mở của owner (xem hợp đồng §9). Trên người giả, đo bằng bộ chạy mô phỏng.

## Ownership và phụ thuộc

- Upstream: US-02/06 (snapshot, precision), US-03/21 (Note ngày, múi giờ, variety), US-07 (hệ đọc), tri thức và renderer của readings.
- Downstream: không có story nào dựa vào US-26 trong phạm vi hiện tại.
- Task kế: #1114 (API, mức L) và #1115 (web, mức M). Chi tiết ownership ở hợp đồng §8.

## Test và DoD

- Mỗi AC-W có test qua đúng caller thật (API qua route, web qua UI và ảnh), có ca âm (chủ khác, thiếu CSRF/Origin, tham số ngày, offline stale tuần trước, date-only đòi nhà).
- Ma trận 200 cặp chạy và ra 0 mâu thuẫn trên đúng head; cặp bị loại được báo riêng.
- Mốc đo trên người thật (CHƯA ĐO): người mở chấm "thấy được hiểu" ≥3,5; số người mở tab Tuần ≥25%; theo [ma trận §6](../foundation/la-lanh-week-day-consistency-matrix.md#6-mốc-đo).
- **Chỉ có tài liệu thì chưa phải xong.** Story Done khi #1114 và #1115 đã merge, có bằng chứng trên đúng head, và owner đã duyệt phát hành.
