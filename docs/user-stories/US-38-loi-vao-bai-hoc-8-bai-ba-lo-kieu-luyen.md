# US-38 — Lối vào bài học, 8 bài khớp ba lô và kiểu luyện

## Trạng thái

**ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Cỡ L, rủi ro: chữ lá số nói quá, mã bài lộ chuyện riêng. Việc #1436 (T5-13).

Nối tiếp US-33 (khung màn Học và câu hỏi đồng ý, việc #1435, PR #1521, chưa gộp). US này dùng lại quyết định, cờ và bảng khớp của US-33, không đặt lại. Phần code Tuần 5–6 chỉ làm sau khi mốc Tuần 4 có kết quả.

Nguồn: kế hoạch `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (bảng Tuần 5; "Điều kiện bắt đầu, đã chốt 16.11"); `docs/reviews/2026-11-15-sang-tao-viral.md` mục B3 và Phụ lục E mục H; `docs/content/learn-red-lines.md`; hai bản nháp bài `docs/content/2026-12-12-learn-*-draft.md`; US-27, US-28, US-29.

Câu trên màn hình nêu ở đây là **chữ giữ chỗ**. Câu thuộc nhóm riêng tư, đồng ý, khủng hoảng, an toàn là **chờ duyệt (owner-release-check)**; câu khác chờ Codex duyệt. Câu đã được chị duyệt chỉ chép nguyên văn.

## Hôm nay app đang có gì

- Chưa có màn Học: `apps/web/src/app/router.tsx` không có đường nào cho Học.
- Trang chủ: Lá nói một câu ngắn trong bong bóng (`features/home/companionLine.ts`, hàm `homeCompanionLine`). Đã chọn mood thì Lá đáp mood; thông báo nghi thức, đang tải, lỗi giữ chỗ trước. Người dùng đóng được câu này trong lần mở (`HomePage.tsx`). Bản Trang chủ gọn (US-27) có tối đa ba khối và đang tắt.
- Ba lô (US-29): `features/ganh-hom-nay/` mới có mã món, hàm ghép lời đáp, câu chữ và cờ; chưa có màn. Chỗ cắm `pack` trong `features/home/homeSlotBlocks.ts` đang để trống.
- Khám phá (`/insights`, `features/insights/InsightsPage.tsx`) chưa có mục Học.
- Che nhanh dùng chung: `apps/web/src/shared/privacy/quickHide.ts`.

## User story

Là người dùng đang lo một chuyện cụ thể, tôi muốn thấy đường vào một bài ngắn đúng chuyện đó ở nơi tôi đang đứng, tự chọn cách luyện, và bỏ qua được mà không bị nhắc ép.

## Mốc đo (chép nguyên văn từ kế hoạch, bảng Tuần 5; không sửa sau khi thấy điểm)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Lối vào bài học | Trong người gặp lời mời, ít nhất 15% mở bài; trong người chọn "Một bước đầu", ít nhất 40% mở. Không ép hiện | 300 người trên mô tả: 236 thấy lối vào, 104 mở bài (44% số người thấy), 91 đọc tới việc thử |
| 8 bài khớp chuyện trong ba lô | Người mở bài chấm "thấy được hiểu" và "bình yên" đều từ 3,5 (mốc đã ghi trước); người mở bài nêu được việc mình sẽ thử; câu chê "thiếu một bước cụ thể để làm" giảm một nửa | Trên mô tả: thấy được hiểu 3,91, đạt; **bình yên 3,41, chưa đạt**. Sửa trước khi dựng: việc thử là tùy chọn, mood thấp thì bài chỉ có phần đọc |
| Kiểu luyện theo lá số | Thấy nói quá không quá 3% | Trên mô tả: 4 trên 286, tức 1,4% |

Áp cả "Luật chung" và điều kiện cả gói của kế hoạch (tối thiểu 30 người giả để kết luận; mỗi loại hại không quá 3%; không tăng tỉ lệ mở bằng cách ép). Số hiện có là mô phỏng trên mô tả, chưa nói gì về người thật.

## Phạm vi

**Trong:** ba lối vào; danh sách 8 bài và món ba lô tương ứng; bố cục một bài; chọn kiểu luyện; luật máy kiểm chữ lá số và mã bài.

**Ngoài:** câu hỏi đồng ý, dòng `/privacy`, tắt trong Mình (US-33); chữ từng bài; khóa Tán crush và lời dẫn từ Check kín (Tuần 6); hai khóa còn lại (Tuần 7); đoán chuyện tương lai; hợp đôi; lưu tiến độ học; giọng khác ngoài giọng Lá hiện có.

## Quyết định thiết kế (theo `decision-checklist.md`, Q1–Q5)

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | Theo US-33: chọn bài trên máy, bài không có đường dẫn riêng, cờ `HOC_THEO_BAN_ON = false` (web) và `LEARN_PERSONAL_ENABLED = false` (máy chủ) | Một chỗ bật tắt; không thêm cờ |
| D2 | Lời mời ở Trang chủ **thay** câu trong bong bóng của Lá, giống nhau cho mọi người, không nêu tên bài hay chuyện | Không thêm khối; người cạnh bên không đọc được chuyện |
| D3 | Lời mời ở Trang chủ chỉ hiện khi chưa chọn mood; người đã bấm [Đồng ý] thì thêm cả mood không thấp, từ lần vào Trang chủ sau khi Lá đã đáp mood | Chưa đồng ý thì Học không đọc mood (AC-HH-01 của US-33) |
| D4 | Nút ở ba lô giống nhau cho mọi món khi chưa đồng ý; chỉ sau [Đồng ý] mới khớp món với bài | Khớp món là "dùng chuyện trong ba lô", phải hỏi trước |
| D5 | Ba lô có món nhạy cảm (`tense_home`, `unsaid`, `tired_body`) thì không có nút bài | AC-B16 của US-29: không gợi nên nói với người nhà |
| D6 | Mã bài chỉ là số thứ tự `learn.ba-lo.01` tới `.08`, dùng trong app, không ra URL, log, báo lỗi | Đúng cách đánh mã của bản nháp bài; vẫn coi mã là chuyện riêng |
| D7 | Kiểu luyện theo lá số chỉ được **đánh dấu gợi ý**; chưa bấm thì chưa kiểu nào được chọn | Issue AC4 và mục B3: "Lá số không chọn thay người dùng" |
| D8 | Không analytics, không lưu mới, không AI | Không chi phí và không dữ liệu mới |

## Ba lối vào

| Lối | Hiện khi | Người dùng thấy | Bấm vào |
|---|---|---|---|
| Một dòng của Lá ở Trang chủ | Cờ bật, bong bóng không bị thông báo, đang tải hay lỗi giữ chỗ, đúng D3, chưa hiện trong lần mở app này | Một câu mời 3 phút kèm [Xem bài] ngay trong bong bóng | Mở Học (danh sách; đã đồng ý thì có bài gợi ý) |
| Nút trong ba lô | Đã chọn [Một bước đầu], mức không phải `too_heavy`, không có món nhạy cảm; đã đồng ý thì món phải có bài | Dòng "Có bài 3 phút cho đúng chuyện này. [Xem bài]" dưới lời công nhận, trên phần chọn việc. Chưa đồng ý thì dùng câu không nói "đúng chuyện này" | Đã đồng ý: mở bài ngay trong lần mở ba lô. Chưa hỏi: câu hỏi của US-33. Đã chọn bài chung: danh sách bài |
| Khám phá | Cờ bật | Một thẻ "Học" ở màn Khám phá, hiện cả khi chưa có bản đọc lá số hoặc bản đọc lỗi | Mở Học |

Không lối nào tự mở, bật hộp thoại, gửi thông báo, hiện chấm đỏ, đếm ngược hay nhắc lại trong cùng lần mở. Không hiện ở [Chỉ cần được nghe], [Được phép nghỉ] và màn Nghỉ.

## 8 bài và món ba lô tương ứng

Mã món lấy từ `apps/web/src/features/ganh-hom-nay/items.ts`. Bảng khớp giống US-33. Tên bài là chữ giữ chỗ.

| Mã bài | Bài | Mã món | Ghi chú |
|---|---|---|---|
| `learn.ba-lo.01` | Phỏng vấn đỡ run | `job_search` | Đã có bản nháp |
| `learn.ba-lo.02` | Bắt đầu việc khó bằng 10 phút | `coursework`, `exam` | |
| `learn.ba-lo.03` | Nói điều khó với nhà (luôn có lối lui) | `parents_expect`, `unsaid` | Theo D5, từ ba lô chỉ `parents_expect` tới được; bài chạm chuyện nặng |
| `learn.ba-lo.04` | Nói chuyện tiền | `tuition`, `month_end`, `family_money` | Bài chạm chuyện nặng; không giả định người đọc có tiền |
| `learn.ba-lo.05` | Xin đổi ca mà không mất lòng | `shift_work`, `side_job` | |
| `learn.ba-lo.06` | Nói "không" với việc thêm | `boss_pressure` | |
| `learn.ba-lo.07` | Kết bạn ở chỗ mới | `stay_or_leave`, `roommates` | |
| `learn.ba-lo.08` | Không ai soi bạn kỹ như bạn nghĩ | `compare` | Dùng chung chữ với `learn.tu-tin.01`, không viết bản thứ hai |

Không có bài: `tense_home`, `tired_body`, `unnamed`; `someone` chờ Tuần 6. Chọn nhiều món: lấy món có bài đầu tiên theo thứ tự đã chọn.

## Bố cục một bài

Từ trên xuống:

1. Tên bài và nút quay lại.
2. **Một ý chính**, tối đa 2 câu.
3. Lá diễn: một câu dễ làm mình tự hạ, một câu nói rõ hơn.
4. Kiểu luyện (mục dưới).
5. **Việc thử, tùy chọn**, nằm sau nút [Muốn thử]. Mở ra có [Đổi việc khác] và [Chưa sẵn sàng]. Hết việc để đổi thì ẩn [Đổi việc khác].
6. Câu tự xem [Làm rồi] [Ngại quá] [Chưa thử]: chỉ đổi màn hiện tại, **không lưu**, không chấm, không khen chê.
7. **Dòng nguồn**: ý này lấy từ đâu và dùng được tới đâu.
8. Bài chạm chuyện nặng: câu kết đã duyệt (AC-HH-15 của US-33).

**Mood thấp** ("Đuối" hoặc "Căng", đã đồng ý): chỉ còn mục 1, 2, 3, 7, 8.

## Kiểu luyện

Ba kiểu cố định (tên là chữ giữ chỗ): "Viết ra 3 ý rồi nói", "Nói thử trước gương", "Kể cho một người bạn". Không có ai để kể thì hai kiểu còn lại vẫn đủ bài.

Người dùng tự bấm chọn và đổi bất cứ lúc nào. Đã đồng ý và lá số đủ chắc thì một kiểu có dấu "Lá gợi ý" kèm một dòng nói đã dùng phần nào của lá số, ví dụ (chữ giữ chỗ): "Người xem chiêm tinh thường gắn vị trí này với kiểu nói chậm mà chắc. Bạn thấy đúng thì thử." Không đủ chắc thì không gợi ý. Lựa chọn hết lần mở là mất.

## Các trạng thái

| Trạng thái | Lối vào và bài |
|---|---|
| Đang tải | Bong bóng giữ câu đang tải sẵn có, chưa mời; thẻ ở Khám phá mở được; trong Học là khung giữ chỗ, nút chưa bấm được |
| Rỗng (chưa bài nào được duyệt) | Ẩn cả ba lối vào; vào thẳng đường Học thì một câu ngắn và đường quay về |
| Rỗng một phần | Chỉ liệt kê bài đã duyệt; món chưa có bài thì không có nút |
| Lỗi | Một câu ngắn và [Thử lại]; lỗi riêng phần lá số thì bài vẫn mở, không có dấu gợi ý |
| Ngoại tuyến | Bài đã tải đọc được; chưa tải thì như Lỗi. Không xếp hàng gửi sau |
| Giảm chuyển động | Không hoạt hình, không trượt; mở việc thử hiện ngay |
| 320, 360, 390 px, chữ 200% | Một cột, không tràn ngang, ba kiểu luyện xuống dòng, nút cao ít nhất 44 px; dòng mời không đẩy mood ra khỏi trang |
| Bàn phím | Tới mọi nút theo thứ tự đọc, thấy focus; mở bài đưa focus tới tên bài, đóng trả về nút đã bấm |
| Trình đọc màn hình | Tên bài là tiêu đề; kiểu luyện là nhóm nút có trạng thái chọn, dấu "Lá gợi ý" được đọc thành chữ; thay việc thử được báo qua vùng live |

## Luật máy kiểm

**Chữ lá số không nói quá.** Test quét mọi câu `learn.*` và câu kiểu luyện trong `copy_registry.json`:

- Cấm: "chắc chắn", "bạn là người", "bạn luôn", "bạn sẽ", "sinh ra để", "hợp nhất", "định mệnh", "đảm bảo", "hợp đôi".
- Câu nói về căn cứ lá số phải có ít nhất một cụm rào: "thường gắn", "có thể" hoặc "bạn thấy đúng thì".
- Không có giờ sinh: câu trả về không chứa "nhà" theo nghĩa cung nhà, không chứa "cung Mọc".
- Cài một câu sai vào dữ liệu test thì test phải đỏ.

Luật này không thay mốc "nói quá không quá 3%", mốc đó vẫn đo bằng người giả.

**Mã bài không mang chuyện riêng ra ngoài.** Sau một lần dùng đủ luồng, test tìm mã bài, tên bài, mã món và mã kiểu luyện trong: URL, `history.state`, `document.title`, localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, đường và thân request, console, báo lỗi, tên file và ảnh chia sẻ. Không được thấy. Câu lỗi trong code không ghép mã bài vào chữ. Cố tình cho lộ một chỗ thì test phải đỏ.

## Tiêu chí đạt (AC)

### Lối vào

- **AC-LV-01 — Dòng của Lá (Issue AC1):** Given cờ bật và đúng điều kiện ở bảng lối vào, When vào Trang chủ, Then câu mời nằm trong bong bóng Lá sẵn có, số khối `data-home-block` và thứ tự khối không đổi, ở cả hai bản Trang chủ.
- **AC-LV-02 — Nhường chỗ (Issue AC1):** Given bong bóng đang có thông báo, đang tải, lỗi, hoặc Lá đang đáp mood, Then không có câu mời; đóng câu mời thì không hiện lại trong lần mở app.
- **AC-LV-03 — Mood và đồng ý (Issue AC1):** Given chưa đồng ý, Then việc hiện câu mời không phụ thuộc giá trị mood nào ngoài luật bong bóng sẵn có; Given đã đồng ý và mood "Đuối" hoặc "Căng", Then không mời.
- **AC-LV-04 — Nút trong ba lô (Issue AC1):** Given đã chọn [Một bước đầu], Then nút hiện đúng theo bảng lối vào; Given [Chỉ cần được nghe], [Được phép nghỉ], `too_heavy` hoặc có món nhạy cảm, Then không có nút.
- **AC-LV-05 — Chưa đồng ý (Issue AC1):** Given chưa đồng ý, Then câu và nút ở ba lô giống hệt nhau với mọi món không nhạy cảm; bấm không mở bài khớp món trước khi có [Đồng ý].
- **AC-LV-06 — Khám phá (Issue AC1):** Given cờ bật, Then màn Khám phá có thẻ Học dùng được cả khi bản đọc lá số lỗi hoặc chưa có.
- **AC-LV-07 — Không ép (Issue AC1):** Given bất kỳ lối nào, Then không tự mở, không hộp thoại, không thông báo, không chấm đỏ, không đếm ngược; bỏ qua thì màn hiện tại dùng như cũ.
- **AC-LV-08 — Cờ tắt (Issue AC1):** Given `HOC_THEO_BAN_ON = false`, Then ba lối vào không tồn tại và Trang chủ, ba lô, Khám phá giống hệt trước; test giữ cờ ở tắt.

### Danh sách bài

- **AC-LV-09 — Đủ 8 bài (Issue AC2):** Given bảng ở mục 8 bài, Then code có đúng 8 mã `learn.ba-lo.01` tới `.08` khớp đúng món; mỗi mã trong `ITEM_CODES` hoặc thuộc đúng một bài, hoặc nằm trong danh sách không có bài (test).
- **AC-LV-10 — Chỉ bài đã duyệt (Issue AC2):** Given một bài còn câu `pending`, Then người dùng không thấy bài đó và không có lối dẫn tới.

### Bố cục một bài

- **AC-LV-11 — Thứ tự (Issue AC3):** Given mở một bài, Then các phần đúng thứ tự mục "Bố cục một bài", một ý chính tối đa 2 câu, có dòng nguồn.
- **AC-LV-12 — Việc thử tùy chọn (Issue AC3):** Given chưa bấm [Muốn thử], Then việc thử không hiện; mở ra có [Đổi việc khác] (đổi sang việc khác của cùng bài, hết thì ẩn) và [Chưa sẵn sàng] (đóng việc thử, không hỏi lý do).
- **AC-LV-13 — Mood thấp chỉ đọc (Issue AC3):** Given đã đồng ý và mood "Đuối" hoặc "Căng", Then không có kiểu luyện, [Muốn thử], việc thử hay câu tự xem.
- **AC-LV-14 — Câu tự xem không lưu (Issue AC3):** Given bấm một câu tự xem, rời bài rồi vào lại, Then không nút nào còn chọn; không có request hay khóa lưu mới.

### Kiểu luyện

- **AC-LV-15 — Người dùng chọn (Issue AC4):** Given mở bài, Then chưa kiểu nào ở trạng thái đã chọn; bấm kiểu nào kiểu đó được chọn, đổi được; gợi ý không tự đổi lựa chọn.
- **AC-LV-16 — Gợi ý có rào (Issue AC4):** Given đã đồng ý và lá số đủ chắc, Then đúng một kiểu có dấu "Lá gợi ý" và một dòng căn cứ; ngoài trường hợp đó không có dấu nào.
- **AC-LV-17 — Không đoán, không hợp đôi (Issue AC4):** Given mọi câu của bài và kiểu luyện, Then không nói chuyện sắp xảy ra, không chấm hợp với ai, không hỏi dữ liệu người khác, không ô gõ chữ; qua luật máy kiểm chữ lá số và `learn-red-lines.md`.

### Dữ liệu và truy cập

- **AC-LV-18 — Mã bài kín (Issue AC3):** Given dùng đủ luồng, Then luật "Mã bài không mang chuyện riêng ra ngoài" đạt, kèm bài thử cố tình lộ.
- **AC-LV-19 — Che nhanh (Issue AC3):** Given đang xem bài, When bấm [Che nhanh], ẩn tab, rời màn, quay lại từ bfcache, xóa dữ liệu hoặc đăng xuất, Then bài gợi ý, kiểu đã chọn và câu tự xem bị xóa.
- **AC-LV-20 — Trạng thái và truy cập (Issue AC1, Issue AC3):** Given từng trạng thái ở bảng "Các trạng thái", Then đúng mô tả; có ảnh 360 và 390 px khi dựng.

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Đổi sang "Đuối" hoặc "Căng" khi đang mở bài | Giấu ngay kiểu luyện, việc thử, câu tự xem |
| Đổi món trong ba lô sau khi đã thấy nút | Nút tính lại theo món mới |
| Ba lô tắt (`GANH_HOM_NAY_ON=false`) mà Học bật | Chỉ còn hai lối |
| Tắt đồng ý trong Mình khi đang xem bài gợi ý, ở cửa sổ này hoặc cửa sổ khác | Xóa dấu gợi ý và lời mời ngay, về bài chung; không đợi lần chọn bài sau; bỏ cả phản hồi kiểu luyện đang chờ. Trình duyệt không có `BroadcastChannel` thì không có dấu gợi ý hay lời mời cá nhân hóa nào ngay từ đầu, nên không có gì để rút, và không dựa vào sự kiện hiện lại hay focus. Theo US-33 D9, AC-HH-23, AC-HH-24, AC-HH-25 (không viết lại ở đây) |
| Sang ngày mới khi app vẫn mở | Không mời lại trong cùng lần mở app |
| Tải lại trang | Câu mời có thể hiện lại (không lưu gì để nhớ) |
| Bài bị rút duyệt | Lối vào tới bài đó biến mất; không báo lỗi có mã bài |

## Bản đồ dữ liệu — Kiểm tra bản đồ dữ liệu

| Dữ liệu | Học dùng thế nào | Lưu thêm | Gửi đi | Xóa |
|---|---|---|---|---|
| Món, mức nặng, điều muốn (ba lô) | Ẩn hiện nút và khớp bài trên máy | Không | Không | Hết lần mở |
| Mood hôm nay | Đã đồng ý: ẩn lời mời và việc thử | Không | Không thêm request | Như US-04 |
| Lá số đã có | Đã đồng ý: dấu gợi ý kiểu luyện (endpoint của US-33) | Không | Trả về đúng phiên, no-store | Tắt trong Mình |
| Đã mời trong lần mở này | Không mời lại | Chỉ trong bộ nhớ trang | Không | Đóng app |
| Kiểu đã chọn, câu tự xem | Hiển thị | Không | Không | Hết lần mở |
| Bài đã mở, tiến độ | Không có | Không | Không | — |

Đường máy chủ mới ngoài US-33: không có.

## Mô hình đe dọa

| # | Đe dọa | Chặn bằng | Kiểm |
|---|---|---|---|
| T1 | Người cạnh bên đọc chuyện từ Trang chủ | Câu mời không nêu tên bài, chuyện | AC-LV-01 |
| T2 | Mã bài lộ qua đường dẫn, lịch sử, log, báo lỗi | Không đường dẫn riêng, luật máy kiểm | AC-LV-18 |
| T3 | Dùng chuyện trong ba lô trước khi hỏi | D4 | AC-LV-05 |
| T4 | Đẩy người đọc nói chuyện khó với nhà khi không an toàn | D5, lối lui, câu kết đã duyệt | AC-LV-04, AC-LV-17 |
| T5 | Chữ lá số làm người đọc tin chắc về mình | Câu rào, người dùng tự chọn, luật máy kiểm | AC-LV-15, AC-LV-16 |

## Phụ thuộc và vùng file

- US-33 (PR #1521) gộp và dựng trước; US-29 phải có màn thì mới có lối từ ba lô; US-28 Che nhanh.
- Vùng dự kiến: `apps/web/src/features/hoc/**`, `features/home/companionLine.ts` và `HomeCompanion` (bong bóng nhận thêm một đường bấm), một dòng trong `features/ganh-hom-nay/`, `features/insights/InsightsPage.tsx`, `copy_registry.json`.

## Còn thiếu

1. **Cần chị quyết: "mỗi ngày tối đa một lần".** Phụ lục E muốn mời tối đa một lần mỗi ngày. Nhớ qua lần tải lại cần lưu thêm một ngày trên máy. Mặc định an toàn khi chưa quyết: không lưu, mời tối đa một lần mỗi lần mở app.
2. D3 hẹp hơn Phụ lục E (mời khi mood ổn, vui hoặc chưa chọn): người chưa đồng ý mà đã chọn mood thì không được mời. Nếu muốn mời cả nhóm này, cần chị quyết vì phải đọc mood cho Học trước khi đồng ý.
3. Chưa đồng ý thì Học không đọc mood, nên "mood thấp chỉ đọc" chưa áp được; việc thử vẫn nằm sau [Muốn thử].
4. US-33 AC-HH-10 viết "Lá chọn sẵn một trong các kiểu luyện"; US này hiểu là đánh dấu gợi ý, chưa bấm thay (D7). Cần sửa chữ US-33 cho khớp.
5. Chưa có: chữ bài 02–07; việc thử thứ hai cho mỗi bài (để [Đổi việc khác] có chỗ đổi); bảng vị trí lá số ra kiểu nào (Codex duyệt); chữ câu mời, thẻ Học, tên kiểu, dấu gợi ý.
6. Chữ chờ duyệt (owner-release-check): mọi câu đồng ý, riêng tư, an toàn, khủng hoảng mới phát sinh.
7. Chưa đo được mốc nào trên người thật (không có analytics). Mốc "bình yên" trên mô tả đang chưa đạt (3,41).
8. Chưa có code, ảnh 360/390 px, kiểm native. AC-LV-01 tới AC-LV-20 đều chưa đạt; file này chỉ là tài liệu.
9. Dòng README cho US-38 sẽ thêm sau.
