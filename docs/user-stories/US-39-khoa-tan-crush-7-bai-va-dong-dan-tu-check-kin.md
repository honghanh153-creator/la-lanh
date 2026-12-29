# US-39 — Khóa "Tán crush kiểu tử tế" 7 bài và một dòng dẫn từ Check kín

> Trạng thái: **ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Cỡ L, rủi ro cao (tuổi, sự đồng ý, thao túng). Việc #1452 (T6-01). Nguồn: kế hoạch `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (bảng Tuần 6; "Điều kiện bắt đầu, đã chốt 16.11" mục 2, 3, 4, 7, 8); `docs/reviews/2026-11-15-sang-tao-viral.md` mục B4 và Phụ lục D, H; `docs/content/learn-red-lines.md`; `docs/content/2026-12-12-learn-first-lessons-draft.md`; US-12, US-13 (Check kín).
>
> Liên quan nhưng chưa gộp khi viết file này: US-33 (khung màn Học và câu hỏi đồng ý, PR #1521) và tiêu chuẩn bộ chặn câu thao túng (#1457, PR #1520).
>
> Câu chép **đúng nguyên văn** từ kế hoạch: câu mở khóa (O1) và câu hỗ trợ cuối bài (P2). **Mọi câu khác về riêng tư, đồng ý, khủng hoảng, an toàn, kể cả dòng dẫn từ Check kín, là chữ giữ chỗ, chờ duyệt (owner-release-check).** Chữ bài học còn lại do Codex duyệt.

## Hôm nay app đang có gì

- Chưa có màn Học và chưa có khóa nào: `apps/web/src/app/router.tsx` không có đường cho Học; `apps/api/app/domains/content/copy_registry.json` chưa có câu `learn.*`. Bài 1 mới có bản nháp chờ duyệt (`learn.tan-crush.01`) trong `docs/content/2026-12-12-learn-first-lessons-draft.md`; bài 2–7 chưa có chữ.
- Màn kết quả của người gửi là `radar/result/:requestId` (`apps/web/src/features/radar/RadarOwnerResultPage.tsx`, dựng bằng `RadarResultView` trong `RadarContinuePage.tsx`). Màn này chưa có dòng nào dẫn sang Học.
- Lối "Check kín" tự nhập người kia đã ngừng: `POST /v1/radar/private-checks` trả `410` (`apps/api/app/api/v1/routes/radar.py`; `docs/foundation/la-lanh-radar-hop-gu-spec.md` §1a). Kết quả mới đến từ lời mời, người kia tự nhập ngày sinh. Vì vậy trong US này, "kết quả Check kín" là **màn kết quả Hợp gu của người gửi**, cả kết quả từ lời mời lẫn kết quả check kín cũ còn hạn.
- Kết quả phía người gửi có trường `context` (`apps/web/src/shared/api/client.ts`, kiểu `RadarResult`): `crush`, `friend`, `coworker`, `partner`, `family`, `someone`.
- Cuối màn kết quả đã có khối "Muốn xem thêm một người?" với nút "Xem thêm một người" (`RadarResultFooter`). Khối này có từ trước, US này không sửa (xem "Còn thiếu").
- Ba lô (US-29) có món `someone` (`apps/web/src/features/ganh-hom-nay/items.ts`), chưa gắn bài nào.

## User story

Là người từ 18 tuổi đang để ý một người, tôi muốn học cách mở lời mà không ép ai, biết dừng khi họ nói không, và không phải khai gì về họ.

## Mốc đo (chép nguyên văn từ kế hoạch, bảng Tuần 6; không sửa sau khi thấy điểm)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Khóa "Tán crush kiểu tử tế", 7 bài | Người mở chấm từ 3,5; không cờ ép buộc hay thao túng nào; bài ranh giới luôn hiện trước | Chưa đo |

Áp cả "Luật chung" và 9 điều kiện cả gói của kế hoạch. Chưa có số đo nào cho khóa này.

## Phạm vi

**Trong:** màn đầu khóa; 7 bài; khóa thứ tự để bài ranh giới đứng trước; câu "Bạn đang ở đoạn nào?"; một dòng dưới kết quả Check kín; lối từ ba lô cho món `someone`; cờ tắt.

**Ngoài:** khung màn Học và câu hỏi đồng ý (US-33); khóa "Kết bạn ở chỗ mới" và "Tự tin hơn" (Tuần 7); gợi ý theo lá số trong khóa này; chọn kiểu luyện cho 7 bài; thẻ chia sẻ và sticker từ khóa; lời mời hai người (đợt sau, điều kiện 3); Lá Dám; lưu tiến độ học.

## Bảy bài

Mã bài theo `learn-red-lines.md`: `learn.tan-crush.<số hai chữ>.<phần>`. Tên bài 2–7 là **chữ giữ chỗ** lấy từ `docs/reviews/2026-11-15-sang-tao-viral.md` mục B4, chờ Codex duyệt khi viết bài. Mỗi bài dưới 3 phút đọc: một ý chính, một việc thử (không bắt buộc), một dòng nguồn.

| Số | Tên bài (giữ chỗ) | Ý chính | Việc thử | Nguồn đề xuất |
|---|---|---|---|---|
| 01 | Ranh giới trước khi mở lời | Im lặng hay trả lời cho có chưa phải lời mời; "không" là xong; không mở lời với người đang say, dưới 18 tuổi, đang phục vụ bạn hoặc phụ thuộc bạn | Không có | Kitzinger, Frith 1999 |
| 02 | Không ai soi bạn kỹ như bạn nghĩ | Người khác để ý bạn ít hơn bạn tưởng | Làm một việc nhỏ hơi khác thường ngày | Gilovich 2000 |
| 03 | Có thể bạn đang tự chấm mình quá khắt khe | Nói chuyện xong, người ta thường được quý hơn mình nghĩ; không nói gì về chuyện người kia có thích mình | Ghi một điều mình đã làm ổn, không đi tìm dấu hiệu | Boothby 2018 |
| 04 | Hỏi tiếp một câu | Hỏi tiếp điều họ vừa kể, không hỏi dồn | Hỏi một câu tiếp trong một cuộc nói chuyện thường | Huang 2017 (phần hẹn hò nhanh còn tranh cãi, bài phải ghi rõ) |
| 05 | Kể một chút về mình, từng nấc | Kể từng ít, để họ có quyền không kể | Kể một điều nhỏ về mình | Aron 1997 |
| 06 | Mở lời bằng thứ đang ở trước mắt | Một câu ngắn về chỗ hai người đang đứng | Nói một câu như vậy | Epley, Schroeder 2014 |
| 07 | Rủ một việc cụ thể, có lối lui. Khi họ nói không | Rủ rõ việc, để họ từ chối dễ; nhận lời từ chối và từ chối người khác cho tử tế; dừng nhắn | Tập một câu nhận lời "không" và một câu từ chối | Ferrari 2019 |

Bài 01 và 07 chạm chuyện nặng (đề xuất), cuối bài có câu P2. Nguồn phải được đọc và kiểm khi viết bài; bài nào không kiểm được nguồn thì không nói "nghiên cứu cho thấy".

## Quyết định thiết kế (theo `docs/operations/decision-checklist.md`, Q1–Q5)

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | Khóa chung: mọi người thấy cùng 7 bài, cùng chữ. Khóa không đọc kết quả Check kín, lá số hay tên ai | Điều kiện 3 (N1) |
| D2 | Bài 02–07 chỉ mở sau khi đã đọc hết bài 01 và bấm nút cuối bài **trong lần mở app đó**. Lá không nhớ, mở lại app thì qua bài 01 lần nữa | Câu O1 và mốc "bài ranh giới luôn hiện trước"; điều kiện 2: không lưu tiến độ. Giá phải trả: người học dở phải lướt lại bài 01 |
| D3 | Dòng dẫn chỉ hiện khi người gửi đã chọn `crush` cho kết quả đó. Cùng một câu cho mọi mức, mọi điểm | Câu tán tỉnh dưới kết quả với gia đình hay đồng nghiệp là sai chỗ (`2026-11-15-sang-tao-viral.md`, R5-7). Chọn phía hẹp, xem "Còn thiếu" |
| D4 | Bấm dòng dẫn thì tới đường chung của màn Học, không tham số, không `history.state`; việc "mở khóa nào" chỉ nằm trong bộ nhớ trang | Không đưa chủ đề, mã kết quả hay tên vào URL, lịch sử, nhật ký |
| D5 | Vào khóa từ dòng dẫn không hiện câu hỏi đồng ý của US-33 và không đọc mood, lá số, ba lô | Hỏi ngay sau kết quả dễ hiểu nhầm là Lá sẽ dùng kết quả đó |
| D6 | "Bạn đang ở đoạn nào?" hỏi **sau** bài 01, bỏ qua được, chỉ giữ trong bộ nhớ | Ranh giới đứng trước; Issue AC4: không lưu |
| D7 | Không ô gõ chữ nào trong khóa | Không có chỗ khai về người đang để ý; kế hoạch mục 7 |
| D8 | Cờ web `KHOA_TAN_CRUSH_ON = false`; test giữ ở tắt. Cờ tắt thì không có khóa, không có dòng dẫn, không có lối từ ba lô | Tính năng mới tắt sẵn; bật là quyết định phát hành |
| D9 | Không hỏi thêm tuổi và không lưu gì về tuổi; dùng câu O1 ở đầu khóa | Không thu thêm dữ liệu. Lá đã yêu cầu 18+ khi nhập ngày sinh, nhưng người đọc bài chung chưa chắc đã nhập |
| D10 | Không thêm analytics, không gọi AI, không dịch vụ mới | Q5 |

## Đầu khóa

Đúng nguyên văn (điều kiện 4, O1), hiện ở đầu khóa dù vào từ lối nào:

> Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau.

Ngay dưới là bài 01, rồi danh sách 02–07 ở trạng thái chưa mở (tên bài thấy được, chưa bấm được, có chữ nói vì sao, giữ chỗ).

## "Bạn đang ở đoạn nào?"

Hiện sau khi xong bài 01. Câu hỏi và các lựa chọn là chữ giữ chỗ, chờ duyệt, lấy từ Phụ lục D. Chọn một mục thì Lá chỉ đánh dấu bài nên đọc; mọi bài 02–07 vẫn mở như nhau.

| Lựa chọn (giữ chỗ) | Bài đầu gợi ý | Bài có việc thử đi kèm |
|---|---|---|
| Chưa nói chuyện lần nào, ngại mở lời | 02 | 06 |
| Đã nói chuyện nhưng nhạt | 04 | 05 |
| Nhắn tin thì họ trả lời chậm, ngắn | 01 (đọc lại) | — |
| Muốn rủ gặp | 07 | 07 |
| Vừa bị từ chối | 07 (phần "Khi họ nói không": thôi nhắn, làm một việc tử tế cho mình) | 07 |
| Không biết họ có thích mình không | 03 | 03 |

Không có lựa chọn nào bảo người đọc đi tìm dấu hiệu hay đoán lòng người kia.

## Một dòng dẫn từ Check kín

| Điều | Quy định |
|---|---|
| Ở đâu | Một dòng dưới nội dung kết quả, trên khối "Tiếp theo" và không nằm trong khối đó |
| Khi nào | Cờ bật, bài 01 đã được duyệt, đang là màn của người gửi (`ownerView`), `context` của kết quả là `crush`, kết quả đã tải xong |
| Không hiện | Màn của người được mời; các bối cảnh khác; đang tải, lỗi, kết quả hết hạn hay đã xóa; thẻ và ảnh chia sẻ; lịch sử kết quả; Trang chủ; thông báo |
| Chữ | **Giữ chỗ, chờ duyệt (owner-release-check):** "Muốn tập cách mở lời tử tế? Mở khóa Tán crush." (đề xuất trong Phụ lục D, chưa được chị duyệt). Chưa duyệt thì không hiện dòng nào |
| Hình thức | Một liên kết chữ. Không thẻ, không hộp, không huy hiệu, không nhắc lại, không nút đóng cần nhớ |
| Không chứa | Tên gọi người kia, điểm, mức, nhận xét từ kết quả; không câu nào rủ xem thêm người khác |

Bấm thì mở đầu khóa (câu O1 và bài 01). Quay lại thì về đúng màn kết quả.

## Trạng thái

| Trạng thái | Người dùng thấy |
|---|---|
| Cờ tắt | Không khóa, không dòng dẫn, không lối từ ba lô; màn kết quả như hôm nay |
| Vào khóa lần đầu trong lần mở | Câu O1, bài 01, danh sách 02–07 chưa mở |
| Đã xong bài 01 | 02–07 mở; câu "Bạn đang ở đoạn nào?" bỏ qua được |
| Bài chưa được duyệt | Bài đó không có trong danh sách. Bài 01 chưa duyệt thì không có cả khóa và dòng dẫn |
| Đang tải | Khung giữ chỗ; câu O1 và bài 01 chưa tải xong thì chưa mở được bài sau |
| Rỗng | Chưa có bài nào được duyệt: không hiện khóa. Ai đang đứng ở màn khóa thì thấy một câu ngắn (giữ chỗ) và đường quay về |
| Lỗi | Một câu ngắn (giữ chỗ) và [Thử lại]; không giải thích kỹ thuật; không mở bài sau khi bài 01 chưa hiện |
| Ngoại tuyến | Bài đã tải trong lần mở vẫn đọc được; chưa tải thì như Lỗi. Không lưu bài xuống máy để đọc sau |
| Mood thấp ("Đuối", "Căng") | Theo US-33: nếu người dùng đã đồng ý, chỉ phần đọc; nếu chưa, việc thử nằm sau nút [Muốn thử] |
| Giảm chuyển động | Không hoạt hình tự chạy; mở bài không trượt, không nhấp nháy |
| Màn 320, 360, 390 px, chữ 200% | Một cột, không tràn ngang, tên bài xuống dòng, nút và dòng dẫn cao ít nhất 44 px |
| Bàn phím | Tới được mọi mục theo thứ tự đọc, thấy focus; bài chưa mở không nhận bấm nhưng vẫn đọc được tên |
| Trình đọc màn hình | Bài chưa mở được đọc là chưa mở, kèm lý do; mở khóa sau bài 01 được báo một lần qua vùng live |
| Che nhanh, ẩn tab, đổi phiên | Lựa chọn đoạn và việc "đã đọc bài 01" bị xóa; về danh sách chung |

## Tiêu chí đạt (AC)

### Đầu khóa và bài ranh giới

- **AC-TC-01 — Câu mở khóa (Issue AC1):** Given cờ bật, When mở khóa từ bất kỳ lối nào, Then đầu khóa có đúng nguyên văn: "Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau." Có test so từng ký tự với kế hoạch.
- **AC-TC-02 — Đúng 7 bài, ranh giới số 1 (Issue AC2):** Given đủ 7 bài đã duyệt, Then danh sách đúng 7 bài theo thứ tự 01–07, bài 01 là bài ranh giới.
- **AC-TC-03 — Ranh giới luôn trước (Issue AC2):** Given chưa xong bài 01 trong lần mở này, When bấm bài 02–07, dùng đường dẫn, Quay lại, tải lại trang hoặc lối từ ba lô, Then không bài nào trong 02–07 mở ra; bài 01 hiện trước.
- **AC-TC-04 — Không bán lẻ bài sau (Issue AC2):** Given bài 01 chưa được duyệt, Then không có khóa, không có dòng dẫn, dù bài khác đã duyệt.

### Dòng dẫn từ Check kín

- **AC-TC-05 — Chỉ một dòng (Issue AC3):** Given kết quả `crush` của người gửi, cờ bật, câu dẫn đã duyệt, Then dưới kết quả có đúng một liên kết sang khóa, nằm ngoài khối "Tiếp theo".
- **AC-TC-06 — Đúng chỗ (Issue AC3):** Given màn người được mời, bối cảnh khác `crush`, đang tải, lỗi, hết hạn, đã xóa, hoặc cờ tắt, Then không có dòng nào.
- **AC-TC-07 — Không mang dữ liệu (Issue AC3):** Given hai kết quả khác tên, khác mức, khác điểm, When bấm dòng dẫn ở mỗi cái, Then chữ dòng dẫn, URL đích, `history.state`, danh sách request và nội dung khóa giống hệt nhau. URL, nhật ký, báo lỗi, console, `document.title`, tên file và ảnh không chứa mã kết quả, tên gọi, điểm, mức, bối cảnh hay mã bài.
- **AC-TC-08 — Không rủ kiểm người khác (Issue AC3):** Given dòng dẫn, màn đầu khóa và cả 7 bài, Then không câu, nút hay liên kết nào rủ xem, check hoặc mời thêm một người, và không liên kết nào sang `/radar`.
- **AC-TC-09 — Không ép (Issue AC3):** Given đã bỏ qua dòng dẫn, Then không có cửa sổ bật, chấm đỏ, thông báo, phần thưởng hay bài khóa lại để kéo người dùng vào khóa.

### Không hỏi, không lưu về người kia

- **AC-TC-10 — Không hỏi (Issue AC4):** Given đi hết khóa, Then không có ô gõ chữ, ô chọn ngày hay câu hỏi nào về tên, tuổi, ngày sinh, ảnh, tài khoản hay câu chuyện của người đang để ý.
- **AC-TC-11 — "Bạn đang ở đoạn nào?" không lưu (Issue AC4):** Given chọn một đoạn, Then localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, URL, `history.state` và request không chứa lựa chọn; đóng app, Che nhanh hoặc rời khóa thì mất; không có lựa chọn chọn sẵn; bỏ qua vẫn đọc đủ 7 bài.
- **AC-TC-12 — Không tiến độ (Issue AC4):** Given đọc xong bất kỳ bài nào, Then không có "đã học", chuỗi ngày, thanh tiến độ hay bản ghi nào ở máy chủ hoặc máy.

### Không ép buộc, không thao túng

- **AC-TC-13 — Lằn ranh đỏ (Issue AC2):** Given chữ của 7 bài, câu dẫn và 6 lựa chọn, Then qua danh sách `learn_red_lines.json` và Codex duyệt từng bài theo đủ 13 lằn ranh; không bài nào dạy gây ghen, thử lòng, nhắn tiếp sau từ chối, theo dõi, "giành lại", làm mắc nợ, nói chắc người kia nghĩ gì hay hứa kết quả.
- **AC-TC-14 — Bộ chặn thao túng (Issue AC2):** Given bộ chặn của #1457 đã được dựng, Then toàn bộ chữ khóa chạy qua và không câu nào bị chặn; câu nào bị chặn thì sửa chữ, không nới bộ chặn. **Chưa dựng được bộ chặn thì chưa bật khóa.**
- **AC-TC-15 — Câu hỗ trợ (Issue AC1):** Given bài 01 và 07, Then cuối bài có đúng câu: "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp."

### Trình bày, truy cập, bật cờ

- **AC-TC-16 (Issue AC1):** Given từng dòng trong bảng "Trạng thái", Then có test hoặc ảnh tương ứng; 320, 360, 390 px, chữ 200%, bàn phím, trình đọc màn hình, giảm chuyển động, ngoại tuyến đều đạt.
- **AC-TC-17 — Lối từ ba lô (Issue AC4):** Given US-33 đã dựng, người dùng đã đồng ý, chọn món `someone` và [Một bước đầu], Then có dòng [Xem bài] mở đầu khóa; món đã chọn không rời máy. Mức `too_heavy`, [Chỉ cần được nghe], [Được phép nghỉ] thì không có dòng này.
- **AC-TC-18 — Trước khi bật (Issue AC3):** Given chuẩn bị bật cờ, Then máy kiểm nhật ký, đường mạng, báo lỗi, đường link, tên file tải về và ảnh chia sẻ (kế hoạch mục 8); có ảnh 360 và 390 px; câu giữ chỗ nhóm riêng tư, đồng ý, an toàn đã được chị duyệt.

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Vừa bị từ chối, đang rất buồn | Bài 07 có phần "Khi họ nói không" và câu P2; việc thử theo mood; không bài nào hứa giúp quên nhanh |
| Người đang để ý dưới 18 tuổi hoặc đang phục vụ, phụ thuộc người đọc | Bài 01 nói rõ không mở lời |
| Người để ý người ở vị trí trên mình (sếp, người dạy) | Bài 01 cần nhắc: cân nhắc kỹ, không ép, được phép không làm gì (chữ chờ duyệt) |
| Kết quả check kín cũ sắp hết hạn | Dòng dẫn mất cùng kết quả; khóa đã mở vẫn đọc được vì không phụ thuộc kết quả |
| Xóa kết quả khi đang ở khóa | Quay lại thì thấy màn "không còn khả dụng" sẵn có |
| Người khác cầm máy | Không lưu bài đã đọc; Che nhanh xóa lựa chọn; Trang chủ không nhắc khóa. Lịch sử trình duyệt chỉ có đường chung của Học |
| Cờ khóa bật nhưng khung Học (US-33) chưa bật | Khóa không chạy được một mình: coi như cờ tắt |

## Bản đồ dữ liệu — Kiểm tra bản đồ dữ liệu

| Dữ liệu | Ở đâu | Khóa dùng thế nào | Lưu thêm | Gửi đi |
|---|---|---|---|---|
| `context` của kết quả | Đã có, máy chủ trả cho người gửi | Chỉ để hiện hay không hiện dòng dẫn, ngay trên màn kết quả | Không | Không |
| Tên gọi, điểm, mức, nội dung kết quả | Đã có | Không dùng | Không | Không |
| Đã đọc bài 01 | Bộ nhớ trang | Mở bài 02–07 | Không | Không |
| Lựa chọn "Bạn đang ở đoạn nào?" | Bộ nhớ trang | Đánh dấu bài nên đọc | Không | Không |
| "Mở khóa nào" khi bấm dòng dẫn hay [Xem bài] | Bộ nhớ trang | Đưa tới đầu khóa | Không | Không |
| Món ba lô `someone` | Bộ nhớ trang (US-29) | Hiện [Xem bài] | Không | Không |
| Mood | Đã có (US-04) | Như US-33 | Không | Không |
| Tuổi | Không hỏi trong khóa | — | Không | Không |

Không thu dữ liệu cá nhân mới. Bài học là nội dung giống nhau cho mọi người.

## Mô hình đe dọa

| # | Đe dọa | Chặn bằng | Kiểm |
|---|---|---|---|
| T1 | Người kia bị lộ qua URL, nhật ký hay ảnh khi người gửi sang khóa | D4 | AC-TC-07, 18 |
| T2 | Người cạnh bên đoán ra đang tán ai | Không tên trong khóa; không lưu bài đã đọc; không đổi tiêu đề tab. Không bảo vệ được người đang nhìn màn | AC-TC-07, 12 |
| T3 | Bài bị dùng để ép, thử lòng, bám theo | Bài 01 trước; lằn ranh đỏ; bộ chặn #1457 | AC-TC-03, 13, 14 |
| T4 | Người dưới 18 tuổi đọc khóa | Câu O1 và yêu cầu 18+ sẵn có của Lá. **Không xác minh được tuổi** | AC-TC-01 |
| T5 | Dòng dẫn đẩy người dùng check thêm người | D3, AC-TC-08 | AC-TC-08 |
| T6 | Người được mời thấy người gửi coi mình là "crush" | Dòng dẫn chỉ ở màn người gửi, không vào ảnh chia sẻ | AC-TC-06 |

## Liên hệ với bộ chặn câu thao túng (#1457)

#1457 (PR #1520) viết tiêu chuẩn: bộ chặn soát câu trong kho câu chữ, bản nháp bài và chữ viết lại, với 60 câu phải chặn và các câu dạy đúng phải được qua; cờ `MANIPULATION_GUARD_ON` mặc định tắt. Bộ chặn **chưa có code**. Vì vậy mốc "không cờ ép buộc hay thao túng nào" của khóa chưa đo được bằng máy; AC-TC-14 giữ khóa tắt tới lúc đo được.

## Phụ thuộc và vùng file

- US-33 (khung Học), #1436 (bố cục một bài và lối vào), #1457 (bộ chặn), US-28 (Che nhanh, `apps/web/src/shared/privacy/quickHide.ts`), US-29 (ba lô).
- Theo lịch: phần code Tuần 5–6 chỉ làm sau khi mốc Tuần 4 có kết quả.
- Vùng dự kiến: `apps/web/src/features/hoc/**` (mới), một dòng trong `apps/web/src/features/radar/RadarContinuePage.tsx`, một dòng [Xem bài] trong `features/ganh-hom-nay/`, bản nháp `docs/content/*-draft.*`, `copy_registry.json`.

## Còn thiếu

1. **Cần chị quyết: dòng dẫn hiện ở bối cảnh nào.** Kế hoạch viết "Dưới kết quả chỉ có một dòng", không nói bối cảnh. (a) chỉ `crush` — đề xuất, theo R5-7 và là mặc định trong US này; (b) mọi kết quả của người gửi.
2. **Cần chị quyết: khối "Muốn xem thêm một người?" có sẵn dưới kết quả.** Điều kiện 3 nói "không rủ check thêm ai khác". (a) Giữ khối cũ, chỉ cấm dòng Học rủ thêm; (b) ẩn khối đó ở kết quả `crush` khi khóa bật — đề xuất; (c) bỏ khối ở mọi kết quả. Trước khi chị quyết: không sửa khối cũ, cờ khóa tắt.
3. Chữ chờ chị duyệt (owner-release-check): dòng dẫn, câu nói vì sao bài chưa mở, nút cuối bài 01, câu "Bạn đang ở đoạn nào?" và 6 lựa chọn, mọi câu đồng ý hoặc an toàn trong bài (kể cả `learn.tan-crush.01.dong-y-nguoi-say` và câu về người ở vị trí trên mình).
4. Chữ bài 02–07 chưa viết; bài 01 còn chờ duyệt; các nguồn mới chỉ lấy tên từ tài liệu review, chưa đọc lại.
5. Chỉ có câu khai "từ 18 tuổi", không xác minh tuổi.
6. Lớp "Lá số nói gì về kiểu này" và chọn kiểu học trong Phụ lục D không có trong Issue AC, nên nằm ngoài US này; cần một việc riêng nếu kế hoạch giữ.
7. US-12 còn mô tả lối tự xác nhận đã ngừng từ AP2; US này theo code và spec, không sửa US-12.
8. Bộ chặn #1457 chưa dựng; mốc "Người mở chấm từ 3,5" chưa đo; chưa có cách đo trên người thật (không thêm analytics).
9. Chưa có code, test giao diện, ảnh 360/390 px hay kiểm native. AC-TC-01 tới AC-TC-18 đều chưa đạt; file này chỉ là tài liệu.
10. Dòng README cho US-39 sẽ thêm sau.
