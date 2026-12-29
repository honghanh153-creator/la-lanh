# US-34 — Thẻ "Bạn đáp câu nào?" và sticker ở 3 chỗ (Tuần 5)

## Trạng thái

> **ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Cỡ L (gửi ảnh ra ngoài app). Chưa có code, chưa có hình, chưa có số đo, chưa bật cho ai. Việc: #1446. Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 5 và §Luật chung; [`2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md) (S10, "Luật nhây", A4 "24 sticker", mục "Lan truyền"); chuẩn lưu và chia sẻ [US-05](US-05-luu-va-chia-se-note.md).
>
> **Mọi câu chữ trong tài liệu này là chữ giữ chỗ, chờ duyệt.** Câu chạm riêng tư, đồng ý, khủng hoảng hay an toàn: **chữ giữ chỗ, chờ duyệt (owner-release-check)**.

## Không nhầm với

- **Thẻ note (US-05), Lá Khai Sinh, thẻ Hợp gu:** ảnh đã có, làm từ nội dung của chính người dùng. US-34 làm ảnh từ **nội dung chung có sẵn**, không lấy gì của người dùng.
- **Sticker nhỏ trên thẻ ảnh hiện có** (nhãn cung, nhãn tính cách trong `features/card/shareArt.ts`): đó là nhãn trang trí trên thẻ, không phải bộ sticker để gửi.
- **Lá nhây (Lá tự đổi dáng):** việc khác. US-34 chỉ dùng hình Lá để làm sticker người dùng tự chọn.

## User story

- Là người đang dùng Lá Lành, tôi muốn chọn một sticker vui của Lá để lưu hoặc gửi cho bạn, mà không lộ chuyện gì của tôi.
- Là người đọc xong một bài, tôi muốn gửi bạn một câu đố "Bạn đáp câu nào?", mà người nhận không biết tôi đang học gì hay đang gặp chuyện gì.

## Mốc đo (từ kế hoạch 7 tuần, không hạ)

Dòng Tuần 5, chép nguyên văn:

> | Thẻ "Bạn đáp câu nào?" và sticker ở 3 chỗ | Chấm riêng mỗi thứ: gửi hoặc rủ tăng ít nhất 5 điểm; ảnh không chứa dữ liệu riêng (đo bằng máy); gửi hoặc rủ của cả app từ 18% | Sticker chấm riêng tăng 40,7 điểm; cả app 10,5%. Không cộng mức tăng chấm riêng vào số cả app |

Luật chung, chép nguyên văn:

> 1. Người dùng tới tính năng đó chấm "thấy được hiểu" từ 3,5 trở lên (thang 1–5).
> 2. Mỗi loại hại không quá 3%: thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết. Không có ca lộ dữ liệu riêng nào.
> 3. Khi chấm riêng, nó làm "thấy được hiểu" tăng ít nhất 0,2, hoặc làm tỉ lệ gửi ảnh hay rủ người khác tăng ít nhất 5 điểm phần trăm.

Cách đo theo kế hoạch: một tính năng cần ít nhất 30 người giả dùng tới thì mới kết luận, ít hơn thì ghi "chưa đủ bằng chứng"; đo riêng ba bước gặp, mở, làm hết; không tăng tỉ lệ mở bằng cách ép hiện lên màn hình; mốc ghi trước khi chấm. Người giả chỉ là mô phỏng. Số 10,5% và 40,7 đến từ bản mô tả bằng chữ, **không dùng làm nền để so với bản chạy thật**.

## Phạm vi

**Bao gồm:**

- Sticker đợt 1 (8 cái), bảng chọn sticker, xem trước, [Gửi] và [Lưu ảnh].
- Ba chỗ đặt: sau khi làm xong việc, trong mục Chơi, một hàng riêng.
- Thẻ "Bạn đáp câu nào?": 2 ảnh, xem trước, [Gửi] và [Lưu ảnh].
- Đủ trạng thái tải, rỗng, lỗi, hủy, ngoại tuyến, tắt chuyển động.
- Kiểm bằng máy là ảnh không chứa dữ liệu riêng.

**Không bao gồm:** 16 sticker còn lại (#1487, #1488); đường link công khai cho sticker hay thẻ; chữ người dùng tự gõ lên ảnh; tên, chữ cái đầu, ảnh người dùng; chọn người nhận; đếm lượt gửi trên máy chủ; điểm, chuỗi ngày, thưởng vì mời bạn.

## Số sticker của đợt này

| Đợt | Việc | Số sticker | Cộng dồn |
|---|---|---:|---:|
| Đợt 1 (tuần 5) | #1448 vẽ, #1449 gắn vào app | **8** | 8 |
| Tuần 7, đợt 1 | #1487 "Vẽ một nửa số còn thiếu" | 8 | 16 |
| Tuần 7, đợt 2 | #1488 "đủ 24" | 8 | 24 |

- Tổng **24** lấy từ kế hoạch ("Đủ 34 động tác và 24 sticker: đếm đủ bằng máy") và #1488. Kế hoạch **không ghi** số của tuần 5.
- Số **8** do Claude đề xuất trong US này: mục "LN. Lá nhây" của tài liệu sáng tạo nêu 8 câu mẫu; còn lại 16 thì #1487 vẽ một nửa là 8, #1488 vẽ 8. Tám câu dưới đây chọn từ các mục "LN", "A4" và "S10" của tài liệu đó, không chép nguyên bộ 8 câu của mục "LN".

Tám câu đợt 1 (chữ giữ chỗ, chờ duyệt; #1448 vẽ hình tự làm):

| Mã | Câu trên sticker | Ghi chú |
|---|---|---|
| ST-01 | "Kính rơi rồi" | Lá tự hỏng việc. **Sticker chọn sẵn khi mở bảng.** |
| ST-02 | "Xong rồi, ghê chưa" | |
| ST-03 | "Cố lên" | |
| ST-04 | "Đang hóng" | Nhóm nhây, chỉ gửi khi người dùng tự chọn |
| ST-05 | "Lêu lêu" | Nhóm nhây |
| ST-06 | "Ừ rồi sao" | Cần soát khi duyệt chữ: người nhận có thể thấy bị gạt đi |
| ST-07 | "Ổn không đó?" | Hỏi thăm người nhận |
| ST-08 | "Nghe thôi, không cần khuyên" | Lời nhờ. US-29 để chỗ trống này cho tuần 5 |

Hai câu nói về trạng thái của người gửi, "Hôm nay héo" và "Đang sạc, đừng nhắn", **không vào đợt 1** vì dễ đi ngược yêu cầu "không tâm trạng". Xem Còn thiếu.

## Ba chỗ đặt sticker

| Chỗ | Hiện khi nào | Phụ thuộc |
|---|---|---|
| **1. Sau khi làm xong việc** | Người dùng đã giữ một việc nhỏ, bấm "Mở phần nhìn lại" và chọn "Có ích một chút" hoặc "Chưa thấy khác". Dưới dòng "Đã nhìn lại" hiện nút phụ [Gửi một sticker cho bạn] | Phần nhìn lại đã có (`shared/ui/ReadingContent.tsx`, `shared/hooks/useDailyExperiment.ts`) |
| **2. Trong Chơi** | Mục Chơi có khối "Sticker của Lá" mở bảng chọn | **Mục Chơi chưa có trong app** (thanh dưới ở `shared/ui/AppNav.tsx` và `app/router.tsx` không có); kế hoạch làm ở tuần 6 |
| **3. Một hàng riêng** | Một hàng ngang "Sticker" đứng riêng trong màn Khám phá (`/insights`); chạm một hình thì mở xem trước | Màn đã có |

Quy tắc chung:

- Không tự bật bảng chia sẻ, không hiện lớp phủ, không thông báo. Người dùng chạm mới mở.
- Chỗ 1 **ẩn** khi: chọn "Chưa thử" hoặc "Không hợp lúc này"; mood mức 1–2; đang là ngày chỉ đọc; đang ở phần hỗ trợ. (Theo luật "Không nhây khi…" của tài liệu sáng tạo.)
- Chỗ 1 không ghi thêm dấu "hoàn thành" nào. App hiện không đánh dấu hoàn thành và US này không thêm.
- Bảng chọn mở từ chỗ nào cũng giống nhau và không nhớ sticker đã chọn lần trước.

## Thẻ "Bạn đáp câu nào?"

- **Ảnh 1:** một tình huống ngắn, hai cách đáp A và B, dòng "Bạn đáp câu nào?".
- **Ảnh 2:** lời giải thích ngắn kèm Lá diễn (hình đứng).
- Nội dung là **bộ câu cố định** đi cùng bài Học đã duyệt; không lấy chữ người dùng gõ, không lấy điểm tự chấm, không lấy lá số.
- Không ghi tên khóa, không ghi "đang học", đặc biệt không ghi "đang học Tán crush". Chân ảnh chỉ có "Lá Lành".
- Mỗi cặp câu qua 13 lằn ranh trong [`learn-red-lines.md`](../content/learn-red-lines.md); không câu nào dạy ép, thử lòng hay gây ghen. Câu chưa được duyệt thì không có nút gửi.
- Nút [Gửi câu đố] đặt ở cuối bài Học. **Màn Học chưa có trong app**, nên thẻ chờ màn đó.

## Ảnh gửi đi: được có gì

| Được | Không được |
|---|---|
| Hình Lá, câu cố định của sticker, cặp câu đã duyệt, chữ "Lá Lành" | Tâm trạng Lá biết, ngày/giờ/nơi sinh, cung, tính cách, hoàn cảnh (món trong ba lô, việc đã giữ, kết quả nhìn lại), "đang học…", tên, chữ cái đầu, mã tài khoản hay mã khách, đường link, mã QR |

- **Xem trước:** luôn thấy đúng ảnh sẽ gửi (cả 2 ảnh với thẻ) trước khi có nút [Gửi] hay [Lưu ảnh] dùng được.
- **Tên tệp trung tính:** `la-lanh-sticker.png` cho mọi sticker; `la-lanh-cau-do-1.png` và `la-lanh-cau-do-2.png` cho mọi thẻ. Tên không chứa mã sticker, mã bài, chủ đề hay ngày.
- **Bảng chia sẻ của máy:** chỉ đưa tệp ảnh, tiêu đề cố định "Lá Lành", không kèm chữ, không kèm link. (Thẻ note hiện tại đưa tiêu đề note vào tiêu đề chia sẻ, `features/card/CardPage.tsx`; không chép cách đó sang đây.)
- Ảnh đã lưu hay đã gửi thì Lá không thu hồi được. Câu báo điều này: **chữ giữ chỗ, chờ duyệt (owner-release-check)**: "Ảnh đã gửi thì Lá không lấy lại được."

## Trạng thái giao diện

| Trạng thái | Hiện gì (chữ giữ chỗ) | Làm được gì |
|---|---|---|
| Đang dựng ảnh | Khung chờ "Lá đang vẽ…" (mẫu `features/card/ShareArtPreview.tsx`); [Gửi], [Lưu ảnh] khóa | Đóng |
| Sẵn sàng | Ảnh xem trước | [Gửi], [Lưu ảnh], đổi sticker, đóng |
| Rỗng (không có sticker hay cặp câu nào được duyệt) | Không hiện nút vào ở cả ba chỗ và cuối bài | — |
| Dựng ảnh lỗi | "Chưa dựng được ảnh. Bạn thử lại nhé." Không để khung trống | [Thử lại], đóng |
| Đóng bảng chia sẻ (hủy) | "Bạn đã đóng bảng chia sẻ." Ảnh vẫn còn; không tính là đã gửi; không tự lưu tệp | [Gửi] lại, [Lưu ảnh] |
| Máy không chia sẻ được tệp | Không có nút [Gửi]; chỉ [Lưu ảnh] và một dòng chỉ cách gửi từ thư viện ảnh | [Lưu ảnh] |
| Chia sẻ lỗi | "Chưa gửi được. Bạn lưu ảnh rồi tự gửi nhé." | [Lưu ảnh], thử lại |
| Lưu lỗi | "Chưa lưu được ảnh. Thử lại nhé." | Thử lại |
| Đã lưu | "Đã lưu ảnh." | Đóng |
| Ngoại tuyến | Nếu app đã mở và hình, phông đã có trong máy thì dựng, lưu, gửi bình thường; nếu chưa tải được thì như "Dựng ảnh lỗi". Không xếp hàng gửi sau | |
| Tắt chuyển động | Hình đứng yên; ảnh gửi đi luôn là ảnh đứng | |

- **Màn hẹp 320, 360, 390 px** và chữ phóng 200%: không cuộn ngang, nút cao ít nhất 44 px, câu trên sticker không bị cắt.
- **Bàn phím:** mở, chọn sticker, gửi, lưu, đóng được hết; Esc đóng; đóng xong con trỏ về nút đã mở.
- **Trình đọc màn hình:** mỗi sticker đọc tên là đúng câu trên hình; ảnh xem trước có mô tả đúng bằng chữ trên ảnh, không thêm gì; trạng thái lỗi và đã lưu được đọc lên; chỉ có một lớp hộp thoại.

## Mô hình đe dọa: lộ chuyện riêng qua ảnh

| Lộ qua đâu | Ví dụ | Cách chặn | Kiểm |
|---|---|---|---|
| Chữ trên ảnh | Câu lấy từ ba lô, mood, khóa đang học | Hàm dựng ảnh chỉ nhận **mã trong danh sách cố định**, không nhận chữ tự do hay hồ sơ | AC-ST-07, AC-ST-08 |
| Thông tin kèm tệp | Vị trí, giờ chụp trong ảnh | PNG dựng từ hình vẽ trong máy; không có khối chữ hay EXIF | AC-ST-08 |
| Tên tệp | `tan-crush-bai-3.png` | Tên cố định | AC-ST-10 |
| Tiêu đề, chữ đi kèm khi chia sẻ | Tiêu đề note, tên bài | Tiêu đề cố định, không chữ, không link | AC-ST-10 |
| Chữ mô tả ảnh | Mô tả thêm hoàn cảnh | Mô tả chỉ lặp chữ trên ảnh | AC-ST-12 |
| Bản thân câu được chọn | "Nghe thôi, không cần khuyên" cho người nhận biết người gửi đang cần nghe | Chỉ người dùng chọn; Lá không chọn theo mood; chọn sẵn luôn là ST-01; xem trước | AC-ST-07 |
| Máy dùng chung | Người khác thấy sticker đã chọn | Không nhớ lựa chọn; tệp đã lưu nằm trong máy là do người dùng tự lưu | AC-ST-09 |
| Nhật ký, đường mạng, báo lỗi, đường link | Mã sticker hay mã bài bị ghi lại | Không gửi gì lên máy chủ, không đưa vào URL hay báo lỗi | AC-ST-09 |
| Người nhận hiểu câu A/B là chiêu ép | Câu đáp "thử lòng" | 13 lằn ranh và duyệt chữ | AC-ST-13 |

## Điều kiện và cờ

- Hai cờ mới, **mặc định tắt**: `STICKER_ON = false` (cả ba chỗ) và `BAN_DAP_CARD_ON = false` (thẻ). Tắt một cờ thì không nút nào, hàng nào hiện ra và app chạy như hôm nay.
- Hình sticker dùng Lá pixel. Hiện `PIXEL_LA_ON_USER_SCREENS = false` và có test chỉ cho trang thử dùng module pixel (`shared/ui/companion/pixel/flag.test.ts`). #1448/#1449 phải chờ US cho Lá pixel trên màn người dùng, hoặc đổi test đó trong chính PR của mình và nêu lý do.
- Kế hoạch: code tuần 5–6 chỉ làm sau khi có kết quả mốc tuần 4.

## Tiêu chí đạt (AC)

Cột "Issue" nói AC nào của #1446 được AC này phủ.

- **AC-ST-01 (Issue AC1) — Sau khi làm xong việc:** Given cờ sticker bật và người dùng đang giữ một việc nhỏ, mood không phải mức 1–2, When họ nhìn lại và chọn "Có ích một chút" hoặc "Chưa thấy khác", Then có nút phụ [Gửi một sticker cho bạn]; chạm thì mở bảng chọn; không tự mở. When chọn "Chưa thử" hoặc "Không hợp lúc này", hoặc mood mức 1–2, hoặc ngày chỉ đọc, Then không có nút.
- **AC-ST-02 (Issue AC1) — Trong Chơi:** Given cờ sticker bật và mục Chơi đã có, When mở Chơi, Then thấy khối sticker mở đúng bảng chọn đó. Chưa có mục Chơi thì AC này **chưa đạt**.
- **AC-ST-03 (Issue AC1) — Một hàng riêng:** Given cờ sticker bật, When mở Khám phá, Then có một hàng "Sticker" riêng; chạm một hình thì mở xem trước đúng hình đó.
- **AC-ST-04 (Issue AC2) — Số đợt này:** Given cờ sticker bật, When mở bảng chọn, Then có đúng 8 sticker ST-01…ST-08; test đếm bằng máy và đỏ khi thiếu hay thừa.
- **AC-ST-05 (Issue AC4) — Xem trước:** Given đã chọn một sticker hay mở thẻ, When ảnh chưa dựng xong, Then [Gửi] và [Lưu ảnh] khóa; When xong, Then ảnh hiện ra trùng với tệp sẽ gửi (thẻ: đủ 2 ảnh).
- **AC-ST-06 (Issue AC3) — Chữ trên ảnh:** Given mọi sticker và mọi thẻ, Then ảnh chỉ có chữ cố định đã liệt kê; không có "đang học", tên khóa, tên người, cung.
- **AC-ST-07 (Issue AC3) — Lá không tự gắn:** Given người dùng có mood, việc đã giữ và ngày sinh giả lập, When mở bảng từ bất kỳ chỗ nào, Then sticker chọn sẵn là ST-01, thứ tự bảng không đổi, và ảnh giống hệt ảnh của người dùng không có dữ liệu nào.
- **AC-ST-08 (Issue AC3) — Đo bằng máy:** Given test dựng mọi sticker và thẻ với hồ sơ giả chứa giá trị đánh dấu (ngày, giờ, nơi sinh, mood, chữ tự gõ, tên, mã), Then không giá trị nào có trong SVG, mô tả ảnh, tên tệp hay dữ liệu chia sẻ; PNG xuất ra không có khối `tEXt`, `zTXt`, `iTXt`, `eXIf`.
- **AC-ST-09 (Issue AC3) — Không rời máy:** Given mở bảng, chọn, xem trước, lưu, gửi, Then không có yêu cầu mạng nào mang mã sticker hay mã bài, không ghi bộ nhớ trình duyệt, không đổi URL, không ghi nhật ký hay báo lỗi có nội dung chọn.
- **AC-ST-10 (Issue AC4) — Tên trung tính:** Given mọi sticker và thẻ, When lưu hoặc gửi, Then tên tệp đúng như mục "Ảnh gửi đi", tiêu đề chia sẻ là "Lá Lành", không kèm chữ hay link.
- **AC-ST-11 (Issue AC4) — Lỗi và hủy:** Given mỗi tình huống trong bảng "Trạng thái giao diện" (dựng lỗi, hủy, không chia sẻ được tệp, chia sẻ lỗi, lưu lỗi, rỗng, ngoại tuyến), Then hiện đúng dòng và nút của hàng đó; hủy không tự lưu tệp; máy không chia sẻ được thì vẫn lưu được ảnh.
- **AC-ST-12 (Issue AC4) — Dễ dùng:** Given 320, 360, 390 px, chữ 200%, chỉ bàn phím, trình đọc màn hình, tắt chuyển động, Then đạt các dòng trong mục "Trạng thái giao diện".
- **AC-ST-13 (Issue AC3) — Cặp câu an toàn:** Given mỗi cặp câu của thẻ, Then đã được duyệt và không câu nào khớp danh sách "Bị chặn"; cặp chưa duyệt không có nút gửi.
- **AC-ST-14 (Issue AC4) — Cờ tắt:** Given hai cờ tắt (mặc định), Then không chỗ nào trong ba chỗ và không bài nào có nút; màn hiện tại không đổi.

## Edge cases

- Bấm [Gửi] hai lần nhanh: chỉ mở một bảng chia sẻ.
- Đổi sticker khi ảnh trước chưa dựng xong: chỉ ảnh của lựa chọn mới nhất được gửi hay lưu.
- Người dùng bỏ giữ việc khi bảng sticker đang mở: bảng vẫn dùng được, không báo gì.
- Phông chữ không tải được: dựng bằng phông dự phòng, chữ tiếng Việt đủ dấu, không tràn.
- Chia sẻ 2 ảnh không được nhưng 1 ảnh được: không gửi lẻ; dùng [Lưu ảnh] để lưu đủ 2.
- Lưu 2 ảnh mà ảnh thứ hai lỗi: báo lỗi, cho thử lại cả hai.

## Phụ thuộc và vùng file (cho việc sau)

| Việc | Vùng dự kiến |
|---|---|
| #1448 vẽ 8 sticker | `apps/web/src/features/sticker/` (mới), hình từ `shared/ui/companion/pixel/` |
| #1449 ba chỗ và gửi | `features/sticker/`, `shared/ui/ReadingContent.tsx` (dùng chung với phần Daily, cần báo trước), `features/insights/`, mục Chơi |
| #1447 thẻ | `apps/web/src/features/card/` hoặc thư mục mới, màn Học |
| Dùng lại | `features/card/shareRaster.ts`, `shareFonts.ts`, `ShareArtPreview.tsx` |

Không cần API, bảng dữ liệu hay di trú.

## Kiểm tra bản đồ dữ liệu (G-privacy)

| Dữ liệu | Dùng làm gì | Gửi đi đâu | Lưu |
|---|---|---|---|
| Sticker đang chọn, mã cặp câu | Dựng ảnh trong máy | Không | Chỉ trong lần mở |
| Tệp ảnh | Người dùng gửi hoặc lưu | Ứng dụng do người dùng chọn trong bảng chia sẻ của máy; Lá không biết gửi cho ai | Tệp do người dùng lưu; Lá không giữ |
| Kết quả nhìn lại, mood (đã có) | Chỉ để quyết định **hiện hay ẩn** nút ở chỗ 1 | Không thêm đường gửi nào | Như hiện tại |

Không thu dữ liệu cá nhân mới. Không thêm sự kiện đo. Nếu sau này muốn đếm lượt gửi của người dùng thật thì đó là dữ liệu mới, **cần chị quyết**.

## Còn thiếu

- **Mục Chơi chưa có** (kế hoạch: tuần 6). AC-ST-02 chưa làm được ở tuần 5; #1449 chỉ đạt "đủ 3 chỗ" khi có Chơi.
- **Màn Học chưa có**, nên thẻ (#1447) chưa có chỗ đặt và chưa có cặp câu đã duyệt.
- **Chữ chưa duyệt:** 8 câu sticker, câu báo trạng thái, câu "không lấy lại được" (owner-release-check).
- **Cần chị quyết:** hai câu "Hôm nay héo", "Đang sạc, đừng nhắn" có được vào đợt sau không, vì chúng nói về trạng thái của người gửi. An toàn trong lúc chờ: không đưa vào.
- Tài liệu sáng tạo còn nêu chỗ "khi chạm Lá"; #1446 ghi "một hàng riêng". US này theo issue; chạm Lá để mở sticker không nằm trong đợt.
- **Số nền "gửi hoặc rủ" của bản chạy thật chưa đo**; công cụ chấm cần có bước gửi/rủ trước khi so với mốc 18% và +5 điểm (#1450).
- Chưa có hình sticker; US cho Lá pixel trên màn người dùng chưa có.
- Cần chờ kết quả mốc tuần 4 trước khi code.
