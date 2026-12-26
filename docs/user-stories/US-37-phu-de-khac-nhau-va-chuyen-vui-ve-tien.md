# US-37 — "Phụ đề khác nhau" và chuyện vui về tiền (Tuần 6)

## Trạng thái

> **ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Chưa có code, chưa có số đo, chưa bật cho ai. Việc: #1466. Làm tiếp ở #1467 (Phụ đề khác nhau), #1468 (chuyện vui về tiền), chấm ở #1469.
>
> **Chữ trong ngoặc kép của hai trò là chữ giữ chỗ, chờ duyệt (owner-release-check).** Không câu nào đã được duyệt để hiện cho người dùng. Chữ chạm nỗi buồn, tiền, riêng tư, đồng ý do chủ dự án duyệt. Chỉ các đoạn ghi "nguyên văn" là chép từ kế hoạch.

Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) (lịch tuần 6, mốc, điều kiện 5); [`2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md) mục S6 và S9; [US-28](US-28-che-nhanh-may-dung-chung.md) (Che nhanh; màn che khi chuyền máy là việc riêng của trò chơi); [US-05](US-05-luu-va-chia-se-note.md) (lưu và chia sẻ ảnh); [quyết định kiến trúc Góc Tiền bạc](../decisions/2026-11-25-goc-tien-bac-kien-truc.md).

## App hôm nay có gì

- **Chưa có mục "Chơi"**, chưa có đường nào tới trò chơi (`apps/web/src/app/router.tsx`, `apps/web/src/shared/ui/AppNav.tsx`). "Mục Chơi" mới chỉ có trong tài liệu đề xuất.
- Chưa có chuyện vui chọn kết thúc nào trên web.
- `docs/user-stories/game/` là bộ truyện của dòng game riêng, đang là bản nháp. US-37 chỉ mượn cách viết, không dùng chung code hay dữ liệu.
- Có sẵn để dùng lại: tạo ảnh ngay trên máy (`features/card/shareArt.ts`, `shareRaster.ts`), tín hiệu Che nhanh (`shared/privacy/quickHide.ts`), khung kiểm phiên (`app/SessionBoundary.tsx`).

## Không nhầm với

- **Góc Tiền bạc (#709, #711, #712, #935):** một góc đọc note, có bước đồng ý riêng, lựa chọn được gửi đi cho lần đọc đó. Chuyện vui về tiền **không** gọi, không đọc và không đổi gì ở góc này.
- **Lá Dám** (thẻ giấy, #1470) và **bộ sticker** (#1448, #1449): việc khác.

## User story

- **US-37a:** Là hai người ngồi cạnh nhau, chúng tôi muốn chuyền một máy, mỗi người đặt phụ đề cho cùng một cảnh mà người kia chưa thấy, rồi lật ra xem, để có chuyện nói với nhau mà không ai bị chấm.
- **US-37b:** Là người đang dùng app, tôi muốn đọc một chuyện cười nhẹ về tiền, tự chọn kết thúc, mà không bị hỏi hay bị đoán mình có bao nhiêu tiền.

## Mốc đo (từ kế hoạch 7 tuần, nguyên văn, không hạ)

Lịch tuần 6: `| 6 | Khóa "Tán crush kiểu tử tế" đủ 7 bài và bộ chặn câu thao túng; truyện ngắn 4 bản; lời mở; chuyện vui về tiền; "Phụ đề khác nhau"; thử Lá Dám bằng thẻ giấy với 2 nhóm bạn thật | — |`

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| "Phụ đề khác nhau", chuyện vui về tiền | Chạm nỗi buồn không quá 1% người chơi; 100% hiểu luật và biết dừng; chấm riêng gửi hoặc rủ tăng ít nhất 5 điểm | 1 trên 75; 75 trên 75; tăng 14,3 điểm |

Luật chung (nguyên văn):

1. Người dùng tới tính năng đó chấm "thấy được hiểu" từ 3,5 trở lên (thang 1–5).
2. Mỗi loại hại không quá 3%: thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết. Không có ca lộ dữ liệu riêng nào.
3. Khi chấm riêng, nó làm "thấy được hiểu" tăng ít nhất 0,2, hoặc làm tỉ lệ gửi ảnh hay rủ người khác tăng ít nhất 5 điểm phần trăm.

Điều kiện 5, chủ dự án đã chốt 16.11 (nguyên văn, là điều kiện của Góc Tiền bạc; US này giữ theo hai câu "Không hỏi số tiền, không giả định ai đang thiếu"):

5. **Góc Tiền bạc** (Claude và Codex tự quyết): làm với 4 chuyện con: thiếu học phí hoặc tiền nhà, cuối tháng cạn, phải gửi tiền về nhà, bị rủ đi chơi tốn tiền. Không hỏi số tiền, không giả định ai đang thiếu. Lựa chọn chỉ được gửi đi cho lần đọc đó, như các góc đọc hiện có. Cần lưu ở đâu thì phải hỏi chị.

Người giả chỉ là mô phỏng. Dưới 30 người giả dùng tới thì ghi "chưa đủ bằng chứng" (lần thử trên ý tưởng, "Phụ đề khác nhau" mới có 26 người). Không ép hiện lên màn hình để tăng tỉ lệ mở.

## Phạm vi

**Bao gồm:** một trang "Chơi" và một lối vào trong "Khám phá"; trò "Phụ đề khác nhau" (luật, màn che, lật, dừng, bỏ cảnh, ảnh khi cả hai đồng ý); một chuyện vui về tiền có ba kết thúc; lọc chuyện đang nặng; hai cờ tắt sẵn.

**Không bao gồm:** tài khoản, phòng chơi, chơi hai máy, link mời; điểm số, xếp hạng, "hiểu nhau"; ô tự gõ phụ đề; lưu ván, lưu lịch sử; API mới; thêm ô trên thanh dưới; ảnh cho chuyện vui về tiền; chuyện thứ hai trở đi.

## Quyết định thiết kế (theo Q1–Q5 của `decision-checklist.md`; đảo lại được, chưa thu dữ liệu mới)

1. **Lối vào:** một thẻ trong "Khám phá" mở `/choi`. Đã cân: thêm ô thanh dưới (loại: thanh đã kín, trò chơi là phần ít người dùng nhất khi thử ý tưởng); đặt trên Trang chủ (loại: đụng bố cục, dễ thành ép).
2. **Chỉ chạy trên máy:** hai trò dùng nội dung có sẵn trong bản dựng, không gọi API của trò chơi. Lựa chọn chỉ nằm trong bộ nhớ của trang.
3. **Cả ván ở một địa chỉ.** Các bước không ghi vào lịch sử trình duyệt, nên bấm Quay lại là rời trò (mất ván), không lộ lại lượt trước.
4. **Dừng là dừng ngay**, một chạm, không hỏi lại, không chữ níu.
5. **Ảnh có hai phụ đề không ghi của ai**, xếp theo thứ tự cố định của danh sách, để người nhận không biết ai chọn câu nào.
6. **`/choi` là trang riêng tư** (qua `SessionBoundary` như mặc định), vì app chỉ cho người từ 18 tuổi và bộ lọc đọc tín hiệu của phiên. Đã cân: để công khai cho dễ chơi ngoại tuyến (loại: bỏ qua bước vào app).

## Điều kiện và kết quả

- Tiền điều kiện: người dùng đã vào app; cờ của trò đang bật.
- Cờ build mới, **mặc định tắt**: `CAPTION_GAME_ON` và `MONEY_STORY_ON`, bật tắt riêng. Cả hai tắt thì không có `/choi`, không có lối vào. Bật cờ và phát hành do chủ dự án quyết.
- Đề xuất điều kiện bật `MONEY_STORY_ON`: ít nhất một nguồn tín hiệu của bộ lọc (chip hoàn cảnh hoặc "Gánh hôm nay") đang bật.
- Code chỉ làm khi mốc tuần 4 đã có kết quả (theo kế hoạch).

## Luật chơi và các màn (US-37a)

Trước ván, một màn luật (chữ giữ chỗ): "Hai người, một máy, khoảng 3 phút." · "Mỗi người chọn một phụ đề khi người kia không nhìn." · "Lật ra xem cùng nhau. Không có đúng sai." · "Muốn nghỉ thì bấm Dừng, lúc nào cũng được." Nút [Bắt đầu] và [Để sau].

Một ván tối đa 5 cảnh hư cấu vẽ pixel, mỗi cảnh 3 phụ đề chọn sẵn. Ví dụ giữ chỗ (từ S6): mèo ngồi trước laptop lúc 2 giờ sáng; "Deadline lúc 8 giờ" / "Đang chờ người ấy nhắn lại" / "Chỉ là không ngủ được". Cảnh và phụ đề tránh mất người thân, bệnh, bạo lực, ngoại hình, chuyện nhà, chuyện tiền.

| Bước | Hiện gì | Nút |
|---|---|---|
| Che trước lượt | "Đưa máy cho người thứ nhất (hoặc thứ hai)." Không có cảnh đã chọn, không có lựa chọn nào | [Mình cầm máy rồi] · [Dừng] |
| Chọn | Cảnh và 3 phụ đề; chọn rồi mới bấm được [Xong] | [Xong] · [Bỏ cảnh này] · [Dừng] |
| Che giữa hai lượt | "Đưa máy cho người kia." | [Mình cầm máy rồi] · [Dừng] |
| Lật | Hai phụ đề cạnh nhau. "Cùng một cảnh, hai bạn thấy hai chuyện. Muốn kể cho nhau vì sao không? Không kể cũng được." Trùng nhau thì: "Lần này hai bạn chọn giống nhau." | [Cảnh tiếp] · [Lưu ảnh cảnh này] · [Dừng] |
| Hết ván | "Hết 5 cảnh rồi." Không điểm, không tổng kết | [Chơi ván mới] · [Xong] |

[Bỏ cảnh này] sang cảnh sau, không hỏi lý do, không nói ai bỏ.

### Khi dừng giữa chừng và các tình huống khác

| Tình huống | App làm |
|---|---|
| Một người bấm [Dừng], đưa máy trả lại, hoặc rời trang | Xóa hết lựa chọn, về màn đầu. Lựa chọn chưa lật **không bao giờ** hiện ra |
| Một người bỏ đi mà không bấm gì | Máy nằm ở màn đang mở; khóa máy hay chuyển app thì về màn che (dòng dưới) |
| Chuyển app, khóa máy, tab ẩn | Về màn che ngay; lựa chọn chưa bấm [Xong] bị bỏ. Quay lại thấy màn che |
| Xoay máy, đổi cỡ cửa sổ | Giữ nguyên bước và lựa chọn trong bộ nhớ; màn che vẫn là màn che |
| Mất mạng khi đang chơi | Chơi tiếp được: cảnh, hình, chữ đã nằm trong bản đã tải |
| Quay lại app lúc đang mất mạng | `SessionBoundary` che trang: "Lá chưa bắt được sóng…" kèm [Thử lại] (hành vi hiện có). Có mạng lại thì về màn che của ván |
| Mở `/choi` lúc đang mất mạng | Như trên, không vào được trò |
| Tải lại trang, đóng app | Ván mất, mở lại từ màn đầu |
| Bấm Che nhanh (`useQuickHideClearer`) | Bỏ ván, xóa lựa chọn và ảnh trong bộ nhớ |
| Đổi phiên hoặc đổi lá số | Bỏ ván (hành vi `SessionBoundary`) |
| Người sau dùng chung máy | Không thấy gì của ván trước: không lưu vào máy, địa chỉ, lịch sử hay máy chủ. Riêng ảnh cả hai đã đồng ý lưu thì nằm trong máy |

### Ảnh (chỉ Phụ đề khác nhau)

1. [Lưu ảnh cảnh này] mở hai lượt hỏi riêng, mỗi lượt có màn che: [Đồng ý lưu ảnh] / [Không lưu]. **Luôn hỏi đủ cả hai**, kể cả khi người đầu đã không đồng ý.
2. Chỉ khi cả hai đồng ý mới tạo ảnh. Thiếu một thì: "Ván này không có ảnh." App không hiện ai không đồng ý và không nhớ câu trả lời.
3. Ảnh có: hình cảnh, hai phụ đề (không ghi của ai), tên trò. **Không có** tên, biệt danh, cung, hành tinh, ngày giờ nơi sinh, mã, link, ngày giờ chơi. Ảnh không lấy gì từ lá số (không dùng `element` của người dùng). Tên tệp cố định, ví dụ `la-lanh-phu-de.png`.
4. Dựng ảnh ngay trên máy, không tải lên đâu. Chia sẻ bằng bảng chia sẻ của máy, không được thì tải xuống (như US-05). Dựng lỗi: "Chưa tạo được ảnh." và [Thử lại].

## Chuyện vui về tiền (US-37b)

- Một chuyện hư cấu, ba kết thúc (chữ giữ chỗ, từ S9): "Cả nhóm rủ đi lẩu." → [Đi luôn] · [Rủ cả nhóm nấu ở nhà] · [Để hôm khác]. Kết thúc nào cũng vui và ổn; không câu nào chê người muốn giữ tiền, không câu nào khen chi tiền là "chơi đẹp".
- **Không đoán túi tiền, không hỏi số tiền:** không ô nhập, không số tiền trong chữ hay hình, không câu nào nói người đọc đang thiếu hay dư, không đọc Góc Tiền bạc hay lịch sử.
- **Tên chủ đề hiện trước khi mở:** thẻ ghi "Chuyện vui về tiền", có [Mở] và [Để sau]. Không tự bật, không nhắc lại, không chấm đỏ.
- **Lọc chuyện đang nặng:** thẻ **không hiện** khi trong phiên này người dùng đã chọn chip "Tiền đang eo hẹp" (`money_tight`), hoặc trong "Gánh hôm nay" đã chọn `tuition`, `month_end`, `family_money` hoặc `compare`. Không hiện câu giải thích (người bên cạnh không suy ra được). Tín hiệu bật lên khi đang đọc dở thì đóng chuyện, không báo gì.
- Bộ lọc **chỉ biết điều người dùng đã chọn trong app**. Không chọn gì thì thẻ hiện, lúc đó tên chủ đề và [Để sau] là lối tránh. Không hỏi "bạn có đang lo tiền không".
- Đọc xong: [Đọc lại] · [Xong]. Không lưu kết thúc đã chọn, không ảnh.

## Trạng thái giao diện

| Trạng thái | Phụ đề khác nhau | Chuyện vui về tiền |
|---|---|---|
| Đang tải | Màn chờ của `SessionBoundary`; lúc dựng ảnh khóa nút, ghi "Đang tạo ảnh…" | Màn chờ của `SessionBoundary` |
| Rỗng | Không có cảnh hợp lệ: không hiện thẻ trò | Bị lọc hoặc không có chữ đã duyệt: không hiện thẻ. `/choi` không còn gì thì ghi "Chưa có trò nào lúc này." |
| Lỗi | Lỗi hình một cảnh: bỏ cảnh đó; lỗi cả trang: [Thử lại], không ghi lựa chọn vào báo lỗi | [Thử lại] |
| Ngoại tuyến | Theo bảng trên | Đã mở thì đọc tiếp được |
| Giảm chuyển động | Không lật, không trượt; hiện luôn | Như bên |
| 320 / 360 / 390 px, chữ 200%, ngang máy | Không cắt chữ, không cuộn ngang; [Dừng] luôn thấy; hai phụ đề xếp dọc khi hẹp | Ba kết thúc xếp dọc |
| Bàn phím | Thứ tự Tab: nội dung → nút chính → [Dừng]; sang bước mới thì tiêu điểm ở tiêu đề bước; phụ đề là nhóm chọn một | Kết thúc là nút bấm |
| Trình đọc màn hình | Đọc tiêu đề mỗi bước; hình có mô tả; lựa chọn đã che không còn trong cây trợ năng | Đọc tên chủ đề trước nút [Mở] |

Mọi nút bấm ≥ 44 px.

## Tiêu chí đạt (AC)

Phụ đề khác nhau:

- **AC-PD-01 — Chuyền máy, che kín (Issue AC1):** Given người thứ nhất đã bấm [Xong], When ở màn che hoặc lượt người thứ hai, Then lựa chọn đó không có trong DOM, cây trợ năng, tiêu đề trang, địa chỉ; bấm Quay lại, chuyển app, xoay máy cũng không làm hiện.
- **AC-PD-02 — Không lưu gì (Issue AC1):** Given chơi trọn một ván và một ván dừng giữa, When kiểm localStorage, sessionStorage, IndexedDB, Cache, địa chỉ, `history.state`, nhật ký, báo lỗi và đường mạng, Then không có lựa chọn, cảnh đã chơi hay câu trả lời đồng ý (canary máy, có một ca cố ý rò để thấy đỏ).
- **AC-PD-03 — Không chấm điểm hiểu nhau (Issue AC1):** Given mọi màn và ảnh, Then không điểm, phần trăm, xếp hạng, huy hiệu, chữ "hiểu nhau" hay "hợp", kể cả khi hai người chọn giống nhau.
- **AC-PD-04 — Luật rõ (Issue AC2):** Given mở trò, Then màn luật hiện trước [Bắt đầu], nói đủ: hai người một máy, chọn kín, lật xem, không đúng sai, dừng lúc nào cũng được.
- **AC-PD-05 — Dừng và bỏ lượt (Issue AC2):** Given bất kỳ bước nào của ván, Then có [Dừng]; một chạm là xóa ván, không hỏi lại, không hiện lựa chọn chưa lật; [Bỏ cảnh này] không hỏi lý do và không nêu ai bỏ.
- **AC-PD-06 — Người sau không thấy (Issue AC1):** Given rời trang, tải lại, Che nhanh hoặc đổi phiên, When mở lại, Then là màn đầu, không còn dấu ván trước.
- **AC-PD-07 — Ảnh cần cả hai (Issue AC4):** Given bốn tổ hợp trả lời, Then chỉ "đồng ý, đồng ý" tạo ảnh; ba tổ hợp còn lại cùng một màn, cùng một câu, không tạo tệp nào; luôn hỏi đủ hai lượt.
- **AC-PD-08 — Ảnh không có dữ liệu riêng (Issue AC4):** Given ảnh và tên tệp, Then chỉ có hình cảnh, hai phụ đề trong kho chữ, tên trò; canary tên, ngày giờ nơi sinh, cung, mã phiên đều vắng; không link, không ghi ai chọn gì; không có yêu cầu mạng khi dựng ảnh.

Chuyện vui về tiền:

- **AC-CT-01 — Không đoán, không hỏi (Issue AC3):** Given mọi chữ và hình của chuyện, Then không ô nhập, không số tiền hay đơn vị tiền, không câu giả định người đọc thiếu hay dư, không chê người giữ tiền; máy quét chữ bắt được số tiền và đơn vị tiền, người duyệt đọc phần còn lại.
- **AC-CT-02 — Lọc chuyện đang nặng (Issue AC3):** Given từng tín hiệu (`money_tight`, `tuition`, `month_end`, `family_money`, `compare`), Then thẻ chuyện không hiện và chuyện đang mở đóng lại, không câu giải thích, không ghi hay gửi gì thêm.
- **AC-CT-03 — Chọn mới mở (Issue AC3):** Given thẻ đang hiện, Then tên chủ đề đọc được trước khi mở; không tự mở; [Để sau] ẩn thẻ tới khi rời trang, không lưu.

Chung:

- **AC-PD-09 — Cờ tắt:** Given hai cờ tắt, Then không có route `/choi`, không có lối vào, "Khám phá" giống hệt trước, không yêu cầu mạng mới.
- **AC-PD-10 — Truy cập:** Given các dòng trong "Trạng thái giao diện", Then đạt ở 320/360/390 px, chữ 200%, bàn phím, giảm chuyển động; thử tay với một trình đọc màn hình thật.
- **AC-PD-11 — Chữ và cảnh đã duyệt:** Given mọi chữ người dùng thấy, Then có mục trong `copy_registry.json`, trạng thái `pending` tới khi được duyệt; còn `pending` thì trò đó không hiện.
- **AC-PD-12 — Đo trước khi bật:** Given bộ người giả (#1469), Then chấm riêng từng trò theo đúng "Mốc đo"; dưới 30 người thì ghi "chưa đủ bằng chứng".

## Đối chiếu AC của issue

| Issue | Ý | AC trong tài liệu |
|---|---|---|
| Issue AC1 | Hai người chuyền máy, không lưu gì, không chấm điểm hiểu nhau | AC-PD-01, 02, 03, 06 |
| Issue AC2 | Luật chơi và nút dừng rõ | AC-PD-04, 05 |
| Issue AC3 | Không đoán túi tiền, không hỏi số tiền, lọc chuyện đang nặng | AC-CT-01, 02, 03 |
| Issue AC4 | Ảnh gửi đi không có dữ liệu riêng | AC-PD-07, 08 |

## Edge cases

- Bấm nhanh hai lần [Xong] hay [Mình cầm máy rồi]: chỉ tính một lần, không nhảy qua màn che.
- Hai người chọn giống nhau: chỉ nói là giống, không kết luận gì.
- Người thứ hai nhìn trộm hoặc đứng cạnh: app không chặn được; màn che chỉ che màn hình.
- Ảnh chụp thu nhỏ của hệ điều hành khi chuyển app có thể chụp trước khi web kịp che; thử trên máy thật và ghi kết quả.
- Trình đọc màn hình đọc thành tiếng thì người bên cạnh nghe thấy lựa chọn; câu nhắc dùng tai nghe (nếu thêm) chờ duyệt.
- Người thứ hai thấy "không có ảnh" sau khi mình đồng ý thì tự đoán ra người kia không đồng ý. App không nói, nhưng với hai người thì không giấu được hẳn.
- Chơi với người chưa đủ 18 tuổi: app chỉ nhận người từ 18; không hỏi tuổi người cầm máy thứ hai.

## Rủi ro riêng tư (ngắn)

| Nguy cơ | Chặn bằng |
|---|---|
| Người chơi cùng thấy lựa chọn kín | Màn che, gỡ khỏi DOM, về che khi tab ẩn (AC-PD-01) |
| Người dùng máy sau thấy ván cũ | Không lưu, xóa khi rời (AC-PD-02, 06) |
| Ảnh bị chuyển tiếp | Ảnh không có gì về người chơi; cần cả hai đồng ý (AC-PD-07, 08) |
| Thẻ chuyện vắng mặt làm lộ chuyện tiền | Không có chữ giải thích; chỉ ẩn |
| Lựa chọn lọt vào nhật ký, báo lỗi | Canary (AC-PD-02) |

## Phụ thuộc và vùng file

- Phụ thuộc: #1427 (cảnh, theo #1467); chip hoàn cảnh và "Gánh hôm nay" cho bộ lọc; #1469 cho số đo.
- Vùng file dự kiến: `apps/web/src/features/play/**` (mới), route trong `app/router.tsx`, một thẻ trong màn "Khám phá", `copy_registry.json`, test e2e.
- Bộ lọc cần đọc lựa chọn của "Gánh hôm nay": đưa sang bằng bộ nhớ trong ứng dụng, không lưu, không gửi; bỏ khi Che nhanh hoặc đổi phiên. Người làm #1468 phối hợp với chủ vùng đó trên issue.

## Kiểm tra bản đồ dữ liệu

| Dữ liệu | Ở đâu | Gửi đi | Giữ bao lâu |
|---|---|---|---|
| Phụ đề đã chọn, câu trả lời đồng ý ảnh, kết thúc đã chọn | Bộ nhớ của trang | Không | Tới khi rời ván |
| Chip hoàn cảnh (đã có, chỉ đọc) | Trên máy, theo phiên | Không | Như hiện tại |
| Món trong "Gánh hôm nay" (đã có, **thêm mục đích: ẩn thẻ chuyện**) | Bộ nhớ ứng dụng | Không | Như hiện tại |
| Ảnh cả hai đồng ý lưu | Máy của người dùng | Chỉ khi người dùng tự chia sẻ | Do người dùng |

Không thu trường dữ liệu cá nhân mới, không API mới, không đổi `/privacy`, Apple App Privacy hay Google Data Safety. Nếu khi làm mà phải lưu hoặc gửi bất cứ thứ gì ở trên, dừng và ghi vào file việc chờ duyệt (cần chị quyết).

## Còn thiếu

- Chưa có code, hình, cảnh. Mới có một cảnh ví dụ, cần đủ 5.
- Toàn bộ chữ (luật, phụ đề, màn che, câu hỏi đồng ý ảnh, chuyện và ba kết thúc) chưa duyệt.
- Bộ lọc chỉ có tín hiệu khi chip hoàn cảnh (`SITUATION_CHIP_ON`) hoặc "Gánh hôm nay" (`GANH_HOM_NAY_ON`) được bật; hôm nay cả hai đang tắt.
- Chưa đo gì. Số tham khảo trong bảng mốc là thử trên ý tưởng, không phải trên bản làm thật.
- Dòng cho US-37 trong `docs/user-stories/README.md` thêm sau.
