# US-29 — Gánh hôm nay (ba lô): chọn bằng nút điều đang nặng, nhận một việc vừa sức

> **Trạng thái: ĐỀ XUẤT HỢP ĐỒNG, CHƯA TRIỂN KHAI.** Tài liệu này mở đường cho các PR code của Tuần 4. Chưa có code, chưa có số đo, chưa bật cho ai. Chốt do Claude theo lệnh chị 19.12.2026, theo bảng kiểm Q1–Q5 (xem mục "Quyết định đã chốt").
>
> **Cập nhật 29.12.2026:** đoạn trạng thái trên là lúc viết hợp đồng. Nay luồng đã gộp (#1287, #1541, #1542), cờ `GANH_HOM_NAY_ON` vẫn tắt. Đo người giả trên chữ đã gộp: **AC-M01 trượt** (2,74 so với ngưỡng 3,7; số người mở chưa đo), cờ hại AC-M02 0/1000. [Báo cáo](../reviews/2026-12-29-1276-ba-lo-do-nguoi-gia/bao-cao.md).
>
> Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 4 và §"Sau tuần 4. Ghim chuyện đang lo"; mô tả ý S1 và S12 trong [`docs/reviews/2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md) (mục S1, S12, bảng dữ liệu §7, sổ góp ý T-3, T-4, T-9, T-12, R3-4); quyết định kiến trúc [`2026-12-19-ganh-hom-nay-ba-lo.md`](../decisions/2026-12-19-ganh-hom-nay-ba-lo.md).
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt** (luật copy mới phải `pending`). Chưa có câu nào ở đây được duyệt để hiện cho người dùng. Câu thuộc nhóm `crisis`, `privacy`, `consent` chặn phát hành (R2 loại 3), không chặn merge.

## Không nhầm với các việc khác

| | US-29 Gánh hôm nay | Chip "Mình đang…" (#706) | Góc Tiền bạc (#712) | US-04 Mood |
|---|---|---|---|---|
| Là gì | Một luồng ngắn: chọn món → mức nặng → điều muốn → Lá đáp | Một hàng chọn hoàn cảnh để đổi chuyện trong note | Một lăng kính đọc note | Ghi cảm xúc trong ngày |
| Đầu ra | Một câu công nhận, một việc nhỏ hoặc không việc gì, câu mẫu khi hợp | Một chuyện cho hợp hoàn cảnh | Cách đọc note về tiền | Cá nhân hóa note |
| Nhớ giữa các lần mở | Không (bản đầu) | Có, trên máy (#707) | Theo consent riêng | Theo US-04 |
| Chạm server | Không | Không | Có | Có |

US-29 **thay lối "Gỡ một chuyện"** theo kế hoạch (ba lối Nghỉ / Gỡ / Tarot vẫn đủ, số chạm ghi ở AC-B03). US-29 không phải chat và không nhận chữ gõ tự do.

## User story

Là người đang gánh nhiều thứ cùng lúc (đồ án, tiền, nhà, ca làm…) và chỉ có vài phút, tôi muốn **chọn bằng nút** điều đang nặng và mình cần gì lúc này, để Lá đáp đúng những gì tôi chọn, đưa một việc nhỏ làm được ngay (hoặc chỉ nghe tôi, hoặc cho tôi nghỉ), và tôi không phải gõ chuyện riêng của mình, không bị lưu lại, không bị đoán thêm.

## Phạm vi

**Bao gồm:**

- Thẻ vào trên Trang chủ và đường vào luồng (một khối riêng, gắn vào chỗ L6 chừa sẵn);
- chọn 1–3 món, chọn mức nặng, chọn điều muốn;
- lời Lá đáp ghép từ đúng những nút đã chọn, việc 2 cỡ, câu mẫu khi hợp, các đường "Chỉ cần được nghe" và "Được phép nghỉ";
- dòng hỗ trợ cố định ở đầu mọi bước; dòng nói thật cuối thẻ;
- nút Che nhanh ở mọi bước (nối với Che nhanh dùng chung của Trang chủ gọn);
- ảnh "Hóa đơn hôm nay" tùy chọn, mặc định chỉ có nội dung chung;
- trạng thái lỗi, offline, giảm chuyển động, bàn phím, đọc màn hình;
- **Phần 2 (cùng US, dựng tắt sẵn, sau mốc Tuần 4): ghim chuyện đang lo** (S12), mục "Ghim" bên dưới.

**Không bao gồm (Plan không có, nên không thêm):**

- chữ gõ tự do, chat, hỏi lại, "Kể ra rồi thả" (S2);
- lưu món, mức nặng, điều muốn giữa các lần mở khi chưa ghim (S11 "Lá nhớ 7 ngày" là việc khác);
- điểm, chuỗi ngày, nhắc nhở, thông báo đẩy, thưởng, bảng tin;
- sticker "Nghe thôi, không cần khuyên" **dưới dạng ảnh** (thuộc Tuần 5, sticker ở 3 chỗ). Ở đây chỉ có câu mẫu chép được; chỗ gắn sticker để trống cho Tuần 5;
- bài Học theo món (Tuần 5, "Học theo bạn": dòng [Xem bài] trong ba lô);
- đổi bố cục Trang chủ (việc của L6).

## Điều kiện và kết quả

- Tiền điều kiện: mở được app. **Không cần** tài khoản, hồ sơ hay ngày sinh (US-01: guest-first). Luồng không đọc lá số.
- Kết quả: người dùng nhận một lời đáp ghép từ lựa chọn của mình và rời luồng; không có gì còn lại trên máy, máy chủ, nhật ký, đường link, bộ nhớ đệm hay ảnh (trừ ghim, khi ghim được bật).
- Công tắc: **tắt sẵn** trong code (`GANH_HOM_NAY_ON = false`, một hằng số có test giữ nguyên là `false`, đúng khuôn của #706 và #712). Bật là quyết định phát hành (R12) và cần chị duyệt các câu thuộc nhóm `crisis`, `privacy`, `consent` (R2 loại 3). Phần ghim có công tắc thứ hai, riêng (AC-P01).

## Định nghĩa dùng trong AC

- **Món:** một mục trong danh sách cố định ở mục "Danh sách món". Người dùng không thêm món mới bằng chữ.
- **Lựa chọn:** bộ ba (tập món 1–3, mức nặng, điều muốn). Chỉ tồn tại trong bộ nhớ của trang đang mở (React state). Không đọc từ, không ghi vào: URL (kể cả query, hash), `history.state`, localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, service worker, request, log, báo lỗi, analytics, ảnh, tên file tải về.
- **Lần mở:** từ lúc vào luồng tới lúc rời luồng, Che nhanh, ẩn tab, hoặc đưa trang vào bộ nhớ đệm quay lui (bfcache). Hết lần mở thì lựa chọn bị xóa.
- **Lá đáp:** văn bản dựng **trên máy** từ lựa chọn bằng một hàm thuần (`composeReply(selection)`), từ kho câu cố định đã duyệt. Không gọi máy chủ, không gọi AI.
- **Điều muốn:** `listen` (Chỉ cần được nghe) · `first_step` (Một bước đầu) · `rest` (Được phép nghỉ).
- **Mức nặng:** `light` (Nhẹ) · `heavy` (Nặng) · `too_heavy` (Nặng quá).
- **Người mở** (cho mốc đo) = người giả có bấm [Mở ba lô] và vào được bước chọn món. **Chấm** = "thấy được hiểu", thang 1–5, theo cách chấm đã đăng ký trước trong kế hoạch.

## Danh sách món (cố định, 17 món + 1)

Màn đầu chỉ hiện **6 món hay gặp** và [Không gọi tên được]; các món còn lại sau nút [Thêm món] (sổ góp ý T-12).

| Nhóm | Món | Hiện ở màn đầu |
|---|---|---|
| Học | Đồ án, bài tập lớn | Có |
| Học | Thi | Có |
| Việc | Tìm việc, phỏng vấn | Có |
| Việc | Ca làm, giờ giấc | Có |
| Việc | Áp lực từ sếp, chỗ làm | Sau [Thêm món] |
| Việc | Việc làm thêm chen giờ học | Sau [Thêm món] |
| Tiền | Thiếu học phí hoặc tiền nhà | Sau [Thêm món] |
| Tiền | Cuối tháng cạn | Có |
| Tiền | Phải gửi về nhà hoặc đang nợ | Sau [Thêm món] |
| Nhà | Bố mẹ kỳ vọng | Có |
| Nhà | Về quê hay ở lại | Sau [Thêm món] |
| Nhà | Trong nhà đang căng | Sau [Thêm món] |
| Nhà | Có chuyện chưa dám nói | Sau [Thêm món] |
| Người | Một người làm mình nghĩ nhiều | Sau [Thêm món] |
| Người | Phòng trọ, bạn cùng phòng | Sau [Thêm món] |
| Người | So mình với người khác | Sau [Thêm món] |
| Thân thể | Cơ thể mệt | Sau [Thêm món] |
| — | Không gọi tên được | Có (luôn hiện) |

Hai món "Áp lực từ sếp, chỗ làm" và "Ca làm, giờ giấc" được thêm theo điểm sửa 1 của lượt chấm 14.11 (bảng "Năm điểm sửa" trong mô tả ý). Sáu món ở màn đầu **chốt do Claude theo lệnh chị 19.12**: chọn theo các nhóm có nhiều người nhất trong ca người giả (sinh viên: đồ án, thi, tiền, nhà; người đi làm: tìm việc, ca làm). Đổi danh sách 6 món là sửa dữ liệu, không đổi AC.

Ranh giới nội dung: món "Có chuyện chưa dám nói", "Trong nhà đang căng" và "Cơ thể mệt" là món nhạy cảm. Với ba món này **không có câu mẫu chép được** và **không có việc "bước đầu thật"**; chỉ có công nhận, bản nhẹ không đòi hỏi nói với ai, và đường nghe/nghỉ (AC-B16). Danh sách lằn ranh đỏ `docs/content/learn-red-lines.md` áp cho mọi câu của US này.

## User flow

```mermaid
flowchart TD
  A["Trang chủ: thẻ Hôm nay bạn đang gánh gì?"] -->|Để sau| Z["Ở lại Trang chủ"]
  A -->|Mở ba lô| B["Bước 1: chọn 1-3 món"]
  B --> C["Bước 2: nặng cỡ nào?"]
  C --> D["Bước 3: lúc này bạn muốn gì?"]
  D -->|Chỉ cần được nghe| E1["Lá công nhận, không giao việc, kết thúc"]
  D -->|Được phép nghỉ| E2["Mở phần nghỉ, không giao việc"]
  D -->|Một bước đầu| E3["Lá đáp: việc 2 cỡ + câu mẫu khi hợp"]
  E3 -->|Đổi việc khác| E3
  E3 -->|Không đúng chuyện của mình| B
  E1 --> F["Dòng nói thật + Hóa đơn hôm nay tùy chọn"]
  E2 --> F
  E3 --> F
  B -.->|Che nhanh| X["Trang trung tính, xóa lựa chọn"]
  C -.->|Che nhanh| X
  D -.->|Che nhanh| X
  E3 -.->|Che nhanh| X
```

## Acceptance Criteria (Given/When/Then)

### Lối vào, luồng, số chạm

- **AC-B01 — Công tắc tắt:** Given `GANH_HOM_NAY_ON = false`, When mở app, Then không có thẻ, không có route, không có request nào liên quan, và Trang chủ giống hệt khi chưa có tính năng. Test giữ hằng số là `false` trong code.
- **AC-B02 — Thẻ vào:** Given công tắc bật, When mở Trang chủ, Then có đúng một thẻ "Hôm nay bạn đang gánh gì?" với hai nút [Mở ba lô] và [Để sau]. Thẻ là **một khối đứng riêng** mà L6 gắn vào chỗ chừa sẵn; US này không đổi thứ tự hay bố cục các khối khác của Trang chủ.
- **AC-B03 — Số chạm (đo bằng máy):** Given Trang chủ gọn, Then từ Trang chủ: Nghỉ = 1 chạm, mở ba lô = 1 chạm. Từ [Mở ba lô] tới lời Lá đáp tối đa **5 chạm** với 1 món (1 mở, 1 món, 1 [Tiếp], 1 mức nặng, 1 điều muốn tự chuyển bước) và không quá 3 bước màn hình (sổ góp ý T-9). Test Playwright đếm.
- **AC-B04 — Vào không cần gì:** Given người chưa khai ngày sinh, chưa đăng nhập, When mở ba lô, Then vào được, không bị chặn, không bị hỏi thêm.
- **AC-B05 — Để sau:** Given thẻ vào, When bấm [Để sau], Then thẻ thu gọn trong lần mở đó, không lưu "đã từ chối", không hiện lại lời nhắc. Mở lại app thì thẻ hiện lại như cũ.
- **AC-B06 — Chọn món:** Given bước 1, When chọn món, Then chọn tối đa 3; món thứ 4 không chọn được và có câu báo ngắn; chọn lại món đã chọn thì bỏ chọn; [Tiếp] chỉ bật khi có ít nhất 1 món. Màn đầu có đúng 6 món và [Không gọi tên được]; [Thêm món] mở các món còn lại.
- **AC-B07 — Chọn xong chỉ còn hình:** Given đã chọn món, When sang bước sau, Then món chỉ còn là **hình pixel nhỏ** trong ba lô, không hiện chữ tên món. (Người nhìn màn hình từ phía sau không đọc được tên món.) Lời Lá đáp ở bước cuối là chỗ duy nhất có tên món, theo đúng lựa chọn.
- **AC-B08 — Mức nặng và điều muốn:** Given bước 2 và 3, Then mỗi bước là ba nút đơn chọn; chọn xong điều muốn thì sang lời đáp ngay; có nút quay lại bước trước giữ nguyên lựa chọn trong lần mở.
- **AC-B09 — Một khối, một màn:** Given bất kỳ bước, Then người dùng nói được trong 5 giây màn này để làm gì (tiêu đề một dòng; không lặp tiêu đề thẻ; một hành động chính nổi bật), theo `user-experience-release-gate.md`.

### Lá đáp

- **AC-B10 — Đáp đúng những gì đã chọn:** Given lựa chọn bất kỳ, When Lá đáp, Then câu công nhận chỉ nhắc **các món, mức nặng và điều muốn đã chọn**; không thêm món, không đoán nguyên nhân, không nhắc điều chưa chọn (ví dụ không nói "chắc bạn cũng đang thiếu ngủ").
- **AC-B11 — Hàm thuần, đếm được:** Given hàm `composeReply(selection)`, Then là hàm thuần (cùng lựa chọn → cùng chữ, không đọc giờ, ngẫu nhiên, mạng, bộ nhớ). Test liệt kê **toàn bộ** tổ hợp (tập 1–3 trong 17 món, mỗi tổ hợp theo ba mức nặng và ba điều muốn) và kiểm từng câu: không rỗng; không từ cấm (dự đoán, ép, trách, y khoa, định mệnh); mỗi câu khớp danh sách lằn ranh đỏ; mỗi câu ngắn (≤ 60 từ cho phần công nhận, ≤ 25 từ cho mỗi việc).
- **AC-B12 — Việc hai cỡ:** Given điều muốn `first_step` và mức `light` hoặc `heavy`, Then Lá đưa **hai** lựa chọn từ món đầu tiên đã chọn: **Bước đầu thật** (làm được trong khoảng 10 phút) và **Bản nhẹ** (nhỏ hơn, không cần người khác). Người dùng chọn một; không việc nào được giao như bắt buộc.
- **AC-B13 — Nặng quá thì hạ việc:** Given mức `too_heavy` và điều muốn `first_step`, Then Lá **chỉ đưa Bản nhẹ** (và đường nghỉ), không đưa Bước đầu thật; câu công nhận nói mức nặng đã chọn là có thật.
- **AC-B14 — Chỉ cần được nghe:** Given điều muốn `listen`, Then Lá chỉ nói câu công nhận rồi kết thúc: **không việc, không câu hỏi, không lời khuyên**. Dưới cùng có nút nhỏ [Muốn nhờ ai đó nghe]. Chỉ khi người dùng **tự bấm** nút đó mới hiện câu mẫu nhờ người nghe (chép được) kèm "Không có ai lúc này cũng không sao." Câu mẫu **không chứa món** trong ba lô. Không hiện sticker ảnh (Tuần 5). Không có gợi ý nhắn cho ai cụ thể; Lá không biết nhắn cho ai (sổ góp ý R3-4).
- **AC-B15 — Được phép nghỉ:** Given điều muốn `rest`, Then mở thẳng phần nghỉ (chỉ đọc, thở, không giao việc); không có việc kèm theo, không hỏi lại.
- **AC-B16 — Món nhạy cảm:** Given tập món có "Có chuyện chưa dám nói", "Trong nhà đang căng" hoặc "Cơ thể mệt", When Lá đáp, Then không có câu mẫu chép được, không có Bước đầu thật; chỉ công nhận, Bản nhẹ không cần nói với ai, và đường nghe/nghỉ. Không câu nào gợi nên nói với người nhà.
- **AC-B17 — Câu mẫu khi hợp:** Given tập món có một trong: Ca làm, Việc làm thêm chen giờ học, Thiếu học phí hoặc tiền nhà, Bố mẹ kỳ vọng, Một người làm mình nghĩ nhiều, Áp lực từ sếp, **và** điều muốn `first_step`, **và** không có món nhạy cảm (AC-B16), Then hiện một câu mẫu dùng được ngay + nút [Chép]. Câu mẫu có **lối lui**: câu cho "Bố mẹ kỳ vọng" kèm dòng "Nếu nói với nhà lúc này không an toàn, không cần gửi." và câu cho "Áp lực từ sếp" kèm lối "Nếu thấy khó nói trực tiếp, giữ câu này cho mình cũng được." (khớp #1119). Chép không gửi gì đi và không ghi gì.
- **AC-B18 — Nút sau lời đáp:** Given lời đáp có việc, Then có [Ngồi cùng Lá] (mở phần nghỉ, không giao việc), [Đổi việc khác] (đổi sang món kế tiếp đã chọn hoặc cặp việc khác của cùng món; hết thì nút ẩn), [Không đúng chuyện của mình] (về bước chọn món, giữ lựa chọn trong lần mở), [Để sau] (rời luồng, xóa lựa chọn).
- **AC-B19 — Dòng nói thật:** Given mọi lời đáp, Then cuối thẻ có dòng: "Lá đáp theo những nút bạn vừa chọn. Lá không đoán thêm và không giữ lại." Khi ghim đang bật và có món ghim thì dòng này **đổi** thành câu đúng với việc có giữ (AC-P05); không được để dòng "không giữ lại" cạnh một món đang ghim.
- **AC-B20 — Không dự đoán, không chẩn đoán:** Given mọi câu của luồng, Then không nói tương lai ("sẽ ổn", "sắp qua"), không chẩn đoán, không hứa kết quả, không "nên/phải", không dùng ngôn ngữ định mệnh. Món "Cơ thể mệt" không đưa lời khuyên y khoa; chỉ công nhận và nghỉ.

### An toàn

- **AC-B21 — Dòng hỗ trợ cố định:** Given **mọi bước** của luồng (kể cả lời đáp và trạng thái lỗi), Then đầu màn có một dòng cố định, thấy được, không thể ẩn hay cuộn mất: "Nếu bạn đang nghĩ tới việc làm hại mình: [xem thông tin hỗ trợ]". Bấm vào mở phần thông tin hỗ trợ theo **bản chị đã duyệt** (cùng nguồn với `crisis.self_harm.notice`, không viết lại ở đây). Mục chạm ≥ 44 px. Câu thuộc nhóm `crisis`, chặn phát hành tới khi chị duyệt.
- **AC-B22 — Không có ô gõ:** Given mọi màn của luồng, Then không có `<input>`, `<textarea>`, ô nhập mở hay trường `contenteditable`. Test quét DOM mọi bước. (Vì vậy luồng không đi qua lớp kiểm câu nguy hiểm khi gõ; lý do được ghi trong quyết định kiến trúc. Nếu sau này thêm ô gõ thì phải gắn lớp an toàn và nâng US này.)
- **AC-B23 — Không ép:** Given mọi bước, Then mọi nút bỏ qua được (Để sau, quay lại, đóng); không đếm ngược, không câu "bạn phải", không đo tốc độ.
- **AC-B24 — Không ai bị đẩy:** Given điều muốn `listen` hoặc `rest`, hoặc mức `too_heavy`, Then không có nút nào giao việc nổi bật hơn nút nghỉ/đóng.

### Riêng tư, dữ liệu, truy cập

- **AC-B25 — Không rời máy (đo bằng máy):** Given một lần dùng đủ luồng với bất kỳ lựa chọn nào, When ghi lại mọi request, Then **không có request nào chứa hay được kích hoạt bởi** món, mức nặng, điều muốn hay lời đáp. (Cho phép các request nền sẵn có của app như tải mã nguồn; test so danh sách request có và không vào luồng, ngoài mã nguồn của chính luồng không có request thêm.)
- **AC-B26 — Không để lại gì (đo bằng máy):** Given một lần dùng đủ luồng, When kết thúc lần mở, Then sau khi so với trạng thái trước khi vào: localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, URL, `history.state`, `document.title`, nhật ký console, báo lỗi và tên file tải về **không chứa** món, mức nặng, điều muốn hay lời đáp. Khóa lưu mới: không có. (Cùng khuôn #690/#691.)
- **AC-B27 — Hết lần mở thì xóa:** Given lựa chọn đang có, When rời route, ẩn tab (`visibilitychange` → hidden), `pagehide`, hoặc trang quay lại từ bfcache (`pageshow` với `persisted = true`), Then lựa chọn **bị xóa** và luồng về bước đầu. (Nguồn: bfcache giữ nguyên ảnh chụp bộ nhớ của trang, nên bấm Quay lại có thể đưa lựa chọn trở lại nếu không xóa.)
- **AC-B28 — Xóa dữ liệu cá nhân:** Given sự kiện `PERSONAL_DATA_CLEARED_EVENT` (xóa lịch sử, xóa hồ sơ, đăng xuất, đổi phiên), When xảy ra khi luồng đang mở, Then lựa chọn bị xóa và luồng về bước đầu.
- **AC-B29 — Che nhanh:** Given bất kỳ bước nào, When bấm [Che nhanh] hoặc phát ra sự kiện Che nhanh dùng chung, Then trong cùng một khung hình: màn hình chuyển về trang trung tính do Che nhanh dùng chung quy định; **toàn bộ lựa chọn bị xóa**; không có mục nào của luồng còn trong DOM, trong lịch sử trình duyệt (dùng thay thế mục lịch sử, không thêm mục) hay trong vùng đọc màn hình. Che nhanh không xóa ghim (AC-P03). **Nút [Che nhanh], sự kiện và hàm gọi đều là của L6** (US-28; module chung `apps/web/src/shared/privacy/quickHide.ts`: `QUICK_HIDE_EVENT`, `requestQuickHide()`, `useQuickHideClearer(fn)`, hợp đồng ghi ở #1278). Ba lô **chỉ lắng nghe**: gọi `useQuickHideClearer` để xóa lựa chọn; **không thêm nút Che nhanh riêng, không bắn sự kiện**. Ba lô phải đảm bảo nút Che nhanh dùng chung **hiện ở mọi bước** của luồng (đặt luồng trong khung có nút đó) và test của ba lô gắn nút ấy vào để kiểm. Mục chạm, bàn phím và nhãn của nút thuộc US-28. Khi module chung chưa gộp, PR code của ba lô chờ, không tự làm nút thay.
- **AC-B30 — Quyền truy cập:** Given ảnh chụp màn hình, chia sẻ màn hình hay người đứng sau, Then US này **không bảo vệ** chuyện đó ngoài AC-B07 (món chỉ là hình), AC-B29 (Che nhanh) và AC-B31 (ảnh mặc định chung). Không hứa gì hơn trong câu chữ.
- **AC-B31 — Ảnh "Hóa đơn hôm nay":** Given lời đáp, When người dùng chọn tạo ảnh, Then bản **mặc định** chỉ có "HÓA ĐƠN HÔM NAY · Đã gánh: vài thứ · Ghi chú: được phép ăn tối tử tế" (chữ giữ chỗ), **không tên món, không mức nặng, không điều muốn**. Muốn hiện tên món (ví dụ "Đồ án ..... nặng") thì người dùng **tự bật từng dòng**. Dòng "đã làm" chỉ hiện khi người dùng bấm [Mình đã làm] (không tự đoán). Có bước xem trước rồi mới [Lưu ảnh]. Ảnh dựng trên máy, không gửi lên máy chủ, tên file không chứa món hay mức, không chứa ngày/giờ sinh hay định danh. Hóa đơn **không có số đùa hay thước đo sức chịu** (bỏ theo sổ góp ý CL-2). Ảnh đã lưu thì Lá không thu hồi được; câu báo điều này hiện ở bước xem trước (chữ nhóm `privacy`, chặn phát hành).
- **AC-B32 — Máy kiểm ảnh chia sẻ:** Given ảnh mặc định, Then máy kiểm (cùng loại với #691) xác nhận ảnh không chứa chuỗi món, mức, điều muốn, và không chứa định danh. Có test đỏ khi một dòng riêng bị bật mà người dùng chưa bật.

### Trình bày và truy cập

- **AC-B33 — Giảm chuyển động:** Given hệ điều hành bật giảm chuyển động, Then ba lô đứng yên (không hoạt hình mở/đóng); hoạt hình chỉ chạy khi người dùng bấm và tắt được. Không hoạt hình tự chạy.
- **AC-B34 — A11y:** Given 320/360/390/430 px, chữ 200%, bàn phím, đọc màn hình, Then nội dung xuống dòng gọn không bị cắt; mục chạm ≥ 44 px (repo lấy mức này, cao hơn mức 24 px của WCAG 2.2 SC 2.5.8); focus nhìn thấy; thứ tự Tab theo thứ tự đọc; mỗi bước là một nhóm có nhãn; thay đổi bước và lời đáp báo qua live region; món chọn/không chọn không chỉ khác nhau bằng màu (có dấu và `aria-pressed`). Tên món trong đọc màn hình là **nhãn của nút** (người dùng tự chọn), nhưng sau khi chọn xong hình nhỏ không có chữ ẩn cho trình đọc.
- **AC-B35 — Trạng thái:** Given luồng chạy hoàn toàn trên máy, Then không có trạng thái "đang tải" cho dữ liệu của người dùng; nếu tải mã nguồn của luồng thất bại (mạng), hiện câu báo ngắn + [Thử lại], vẫn còn dòng hỗ trợ (AC-B21) và vẫn vào được Nghỉ. Offline: luồng chạy được nếu mã nguồn đã có trên máy.
- **AC-B36 — Chốt trạng thái nút:** Mọi nút nhìn thấy trong luồng dẫn tới màn đang chạy; không nút chết (cùng tinh thần US-03 AC29).
- **AC-B37 — Chữ đời thường:** Given mọi câu của luồng, Then tiếng Việt đời thường, ngắn, cụ thể, không câu thơ, không giải thích nguyên nhân kỹ thuật (R15). Câu mới đi qua cờ chờ duyệt (`status: pending`); nhóm `crisis`, `privacy`, `consent` do chị duyệt, chặn phát hành.

### Mốc đo (theo kế hoạch §Tuần 4, đăng ký trước, không sửa sau khi thấy điểm)

- **AC-M01 — Mốc đạt:** Trên 1000 người giả: **người mở ba lô chấm "thấy được hiểu" từ 3,7**; **số người mở không dưới 50%** (mức sàn để giữ, không phải mục tiêu). Số tham khảo từ bản mô tả: 53% mở; chấm 3,77; chấm riêng tăng 0,66. Số này là **mô phỏng**, không chứng minh người thật.
- **AC-M02 — Luật chung:** Ngoài mốc riêng, áp luật chung của kế hoạch: mỗi loại hại (thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết) không quá 3%; không ca lộ dữ liệu; khi chấm riêng làm "thấy được hiểu" tăng ít nhất 0,2 hoặc gửi/rủ tăng ít nhất 5 điểm phần trăm.
- **AC-M03 — Chấm trên chữ thật:** Khi đã có code, người giả được chấm trên **chữ do `composeReply` trả**, không chỉ trên mô tả. Để làm được, US này giao một **bộ xuất lời đáp** (hàm xuất tất cả tổ hợp theo AC-B11, không chạm mạng) cho L4 dùng khi chấm; L5 không tự chấm điểm.
- **AC-M04 — Số người mở trên người thật:** Cách đo "tỉ lệ mở" trên người thật **chưa được quyết** (không thêm analytics hay lưu để đếm; AC-B25/B26). Đây là câu mở của chị (cùng loại với tỉ lệ mở tab Tuần, hợp đồng Note Tuần §9). Tới khi quyết, chỉ đo trên người giả và ghi "chưa xác nhận trên người thật".
- **AC-M05 — Đo bằng máy:** số chạm (AC-B03), không rời máy (AC-B25), không để lại gì (AC-B26), Che nhanh xóa hết (AC-B29), không có ô gõ (AC-B22), ảnh mặc định chung (AC-B32). Đây là phần đạt/không đạt thật sự, không dựa người giả.

## Ghim chuyện đang lo (S12) — phần 2, dựng tắt sẵn, sau mốc Tuần 4

> Chị chọn "E1" ngày 15.11.2026 (kế hoạch §"Sau tuần 4"). **Dựng nhưng tắt sẵn.** Công tắc riêng `GHIM_BA_LO_ON = false`, tách khỏi `GANH_HOM_NAY_ON`. Có đủ bốn điều cố định của kế hoạch. **Bật cần đủ hai quyết định của chị** (R2 loại 3 và loại 4): duyệt câu đồng ý, và chọn nơi lưu. Chưa có hai quyết định đó thì **không lưu gì**, mọi đường ghim không làm gì.

- **AC-P01 — Hai khóa:** Given `GHIM_BA_LO_ON = false` (mặc định) hoặc chưa có cấu hình nơi lưu, Then không có nút [Ghim món này], không đọc không ghi nơi lưu nào, Trang chủ không có dòng "Ba lô có … món đang ghim", và test giữ cả hằng số lẫn việc "không lưu gì" khi tắt.
- **AC-P02 — Tối đa 2 món:** Given đang bật, Then ghim được tối đa 2 món; món thứ 3 không ghim được và có câu báo ngắn. Test với 0, 1, 2, 3 và ghim trùng.
- **AC-P03 — Bỏ ghim và Che nhanh:** Given có món ghim, Then [Bỏ ghim] luôn có và **xóa ngay** (đọc lại thấy rỗng; nếu xóa thất bại, món vẫn hiện kèm câu báo xóa lỗi, đúng khuôn chip hoàn cảnh); **Che nhanh không xóa ghim** (chỉ xóa lựa chọn của lần mở), như kế hoạch.
- **AC-P04 — Trang chủ không hiện tên món:** Given có món ghim, Then Trang chủ chỉ hiện "Ba lô có 1 món đang ghim" (hoặc 2) cho tới khi người dùng bấm vào; **không bao giờ** có tên món, hình riêng của món, hay chữ gợi tên món ở Trang chủ, tiêu đề tab, thông báo hay bản xem trước chia sẻ.
- **AC-P05 — Không ghim gì ngoài món:** Given ghim, Then chỉ lưu **mã món** (một trong danh sách cố định) và nơi lưu không có mood, Tarot, chữ tự viết, mức nặng hay điều muốn. Lời nói thật ở cuối thẻ đổi thành câu đúng với việc có giữ món.
- **AC-P06 — Câu đồng ý trước khi ghim:** Given bấm [Ghim món này tới khi mình bỏ], Then hiện câu nói rõ nơi lưu, ai xem được và cách bỏ **trước** khi lưu, kèm [Ghim] [Thôi]. Câu này thuộc nhóm `consent`, chị duyệt. Bản nháp trong mô tả ý S12 ("Món ghim nằm trên máy này tới khi bạn bỏ. Người cầm máy này có thể thấy nếu mở ba lô.") **chỉ đúng nếu chị chọn lưu trên máy**; nếu chọn máy chủ thì phải viết lại.
- **AC-P07 — Dùng món ghim:** Given có món ghim, Then ba lô mở ra với món đã chọn sẵn (không phải chọn lại) và note ngày, chương tuần, việc nhỏ **có thể** chọn theo món ghim (ví dụ "Đang trong đợt tìm việc. Hôm nay chỉ cần sửa một dòng trong CV."). Phần "chọn theo món ghim" của note/tuần là **giao diện chung** với L1/L6; US này chỉ cung cấp hàm đọc món ghim, không sửa note/tuần.
- **AC-P08 — Xóa theo đường xóa chung:** Given xóa lịch sử, xóa hồ sơ, đăng xuất hoặc đổi phiên, Then món ghim bị xóa theo cùng đường như chip hoàn cảnh (#707); nếu lưu trên máy chủ thì đi theo hạn và cách xóa của hồ sơ.
- **AC-P09 — Nơi lưu (câu mở của chị):** Hai lựa chọn, **chị quyết** (không agent nào tự bật): (a) **trên máy**, hợp bản nháp S12 nhưng ngược luật hiện tại "không lưu dữ liệu cá nhân trong bộ nhớ trình duyệt"; món ghim là hoàn cảnh sống và người cầm máy dùng chung thấy được; (b) **trên máy chủ**, đi theo hồ sơ, hạn và cách xóa của hồ sơ, cần thêm một dòng trong /privacy và bản tải dữ liệu (cũng cần chị duyệt). **Mặc định an toàn khi chưa quyết: không lưu.** Việc dựng tắt sẵn dùng một lớp truy cập (`pinStore`) có sẵn hai chỗ cắm, để chị chọn không phải viết lại giao diện.
- **AC-P10 — Mốc đo ghim:** Theo luật chung: người dùng tới chấm "thấy được hiểu" từ 3,5; lo riêng tư không quá 3% (số tham khảo trên mô tả: +0,24; 9 người lo riêng tư, tức 10%, **chưa đạt**; đây là lý do tắt sẵn). Đo bằng máy: không ghim quá 2 món; bỏ ghim là xóa ngay; Trang chủ không hiện tên món; tắt sẵn thì không lưu gì.

## Quyết định đã chốt (Claude, theo lệnh chị 19.12.2026; Q1–Q5 đều "không" ở phần dựng tắt sẵn)

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | Luồng chạy hoàn toàn trên máy, lời đáp dựng bằng hàm thuần từ kho câu cố định; không API, không AI | Kế hoạch: "xử lý trên máy trong lúc mở, không lưu, không gửi đi"; không cần chi phí hay dịch vụ mới (Q5 không) |
| D2 | Không ô gõ trong luồng | Giữ nguyên bề mặt an toàn: không có chữ tự do để kiểm; ba lô vẫn có dòng hỗ trợ cố định (AC-B21, B22) |
| D3 | Lựa chọn chỉ nằm trong React state; xóa khi rời route, ẩn tab, `pagehide`, bfcache, sự kiện xóa dữ liệu | bfcache giữ ảnh chụp bộ nhớ nên Quay lại có thể đưa lựa chọn về (web.dev, "Back/forward cache") |
| D4 | Công tắc tắt sẵn bằng hằng số trong code, test giữ `false` | Đúng khuôn #706/#712; bật là quyết định phát hành (R12) |
| D5 | Sticker ảnh "Nghe thôi" để Tuần 5; Tuần 4 chỉ có câu mẫu chép được | Sticker chưa có (Tuần 5); không chặn US này |
| D6 | Hóa đơn bỏ số đùa/thước đo sức chịu, chỉ chữ | Sổ góp ý CL-2 |
| D7 | Món nhạy cảm không có câu mẫu và không có Bước đầu thật | An toàn cho người nhà không an toàn; sổ góp ý R3-4 |
| D8 | Ghim: dựng tắt sẵn với `pinStore` hai chỗ cắm; mặc định không lưu | R2 loại 4: bật thu dữ liệu cá nhân mới thuộc chị |
| D9 | Sáu món ở màn đầu: đồ án, thi, tìm việc, ca làm, cuối tháng cạn, bố mẹ kỳ vọng | Theo nhóm đông nhất trong người giả; là dữ liệu, đổi được |

## Phụ thuộc và vùng file

- **L6 (Trang chủ gọn, Che nhanh):** giữ bố cục Trang chủ và thành phần Che nhanh dùng chung. L5 cung cấp một component thẻ vào độc lập `BackpackEntryCard`, và **lắng nghe** Che nhanh bằng `useQuickHideClearer(fn)`. Hợp đồng (L6, #1278): `QUICK_HIDE_EVENT = "la-lanh-quick-hide"` (CustomEvent trên window, không mang dữ liệu), `requestQuickHide()` chỉ nút của L6 được gọi; L5 không bắn sự kiện, không thêm nút, không sửa file của L6.
- **L8 (chip "Mình đang…"):** cùng khuôn cờ và cùng quy tắc xóa; hai thứ không dùng chung state. Tuần 5 "8 bài khớp ba lô" sẽ đọc **mã món** từ US này; mã món là hợp đồng và nằm trong `features/ganh-hom-nay/items.ts`.
- **L4 (đo):** chấm trên chữ do bộ xuất lời đáp trả (AC-M03).
- Vùng file của L5: `apps/web/src/features/ganh-hom-nay/**`, kho câu mới trong `copy_registry.json` (mục `web.backpack.*`), tài liệu này, quyết định kiến trúc và test của riêng tính năng. Không sửa `HomePage.tsx`. Gắn thẻ bằng **một dòng trong `apps/web/src/features/home/homeSlotBlocks.ts`** (slot `pack`, component nhận `{ noteDate }`, PR #1280 của L6), chỉ sau khi L6 gộp.

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Chọn 3 món rồi quay lại bỏ hết | [Tiếp] tắt; không lưu gì |
| Chọn "Không gọi tên được" cùng món khác | "Không gọi tên được" loại trừ các món khác: chọn nút này thì bỏ chọn món kia, chọn món thì bỏ chọn nút này. Lời đáp cho "không gọi tên được" chỉ công nhận, không có việc cụ thể (Bản nhẹ chung) |
| Bấm Quay lại của trình duyệt giữa luồng | Rời route → xóa lựa chọn → về Trang chủ (AC-B27) |
| Tab bị ẩn rồi mở lại | Về bước đầu (AC-B27) |
| Hai tab cùng mở ba lô | Không chia sẻ gì giữa hai tab (không lưu) |
| Mất mạng giữa luồng | Chạy tiếp được nếu mã nguồn đã tải (AC-B35) |
| Người dùng bấm [Chép] câu mẫu | Chép vào bộ nhớ tạm của máy; Lá không biết, không ghi gì; câu không chứa món |
| Người tắt chuyển động | AC-B33 |
| Tổ hợp chưa có câu | Không xảy ra: AC-B11 liệt kê toàn bộ tổ hợp; thiếu câu thì test đỏ |
| Có món ghim nhưng tắt công tắc ghim | Không đọc món ghim (AC-P01) |

## Chữ lời đáp (29.12, sau lần đo AC-M01)

Lần đo đầu (PR #1586) ra 2,74, dưới ngưỡng 3,7. Sau đó lời đáp đổi như sau: câu chung "Nhiều thứ đến cùng một lúc" được thay bằng **một câu riêng cho một món đã bấm** (món đang hiện việc nhỏ; [Đổi việc khác] đổi theo), và vài việc nhỏ gắn với trường học được viết lại. Câu mới ở trạng thái `pending`, cờ tính năng vẫn tắt. **AC-M01 chưa đạt**: cần duyệt chữ rồi đo lại. Bảng trước/sau: `docs/reviews/2026-12-29-1276-ba-lo-chu-loi-dap/truoc-sau.md`.

**Cập nhật 31.12.2026:** đã đo lại trên chữ sau #1588 (vẫn gồm câu `pending`), cùng ngưỡng: **2,77** (2,72–2,81), **AC-M01 vẫn trượt**; cờ hại 0/1000; số người mở chưa đo. Cờ tính năng vẫn tắt. [Báo cáo](../reviews/2026-12-31-1276-ba-lo-do-lai/bao-cao.md).

**Cập nhật 02.01.2027:** lời đáp từng món được viết riêng, câu mức nặng và câu kết không còn đọc lại nút (câu mới `pending`). Đo lại một lượt, cùng ngưỡng: **3,05** (2,97–3,14), **AC-M01 vẫn trượt**; cờ hại 0/1000; số người mở chưa đo. Giám khảo lượt này dùng thang rộng hơn lượt trước, nên không quy hết phần tăng cho chữ mới. Cờ tính năng vẫn tắt. [Báo cáo](../reviews/2027-01-02-1276-ba-lo-loi-dap/bao-cao.md).

## Tracking

Không thêm analytics, URL hay lưu trữ riêng cho hành vi mở ba lô (AC-B25, AC-B26). Cách đo tỉ lệ mở trên người thật chưa quyết (AC-M04).
