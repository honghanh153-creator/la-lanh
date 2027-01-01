# US-30 — Mở lá chọn góc (Tuần 4)

> **Trạng thái (26.12.2026): ĐÃ CÓ CODE, CỜ TẮT, CHỮ CHỜ DUYỆT, CHƯA BẬT CHO AI.** AC-LC-01…06, 08, 10, 12 có test. AC-LC-07, AC-LC-09 và AC-LC-11 đạt một phần (AC-LC-11: đã đếm "gặp", chưa đo "mở" và "làm hết"); xem "Còn thiếu hôm nay". Tài liệu này mở đường cho phần web "Mở lá chọn góc". Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 4 và §Cách đo; ý tưởng S5 trong [`2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md); US-03 §"Đổi góc đọc" (AC22, AC23, AC27, AC30, AC39). Chốt do Claude theo lệnh chị 19.12.
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt.** Không câu nào đã được duyệt để hiện cho người dùng. Chữ nào chạm riêng tư hay đồng ý gắn `owner-release-check`.

## Không nhầm với

- **"Đổi góc đọc" (US-03):** chỗ chọn góc đã có trong app. US-30 **không thêm góc mới và không đổi cách máy chủ làm việc**. Nó chỉ là một cách chọn khác, ngay trên Trang chủ.
- **Góc Tiền bạc (#709, #711, #712, #935):** một góc riêng có bước đồng ý riêng. Không nằm trong US-30 và không hiện trong ba lá.
- **Trang chủ gọn (line L6):** L6 giữ bố cục Trang chủ. US-30 là **một khối riêng** (`LensCards`) để gắn vào chỗ L6 mở sẵn (slot `angles` trong `homeSlots.tsx`). Không sửa bố cục Trang chủ trong việc này.

## User story

Là người đang đọc Note hôm nay, tôi muốn thấy ngay trên Trang chủ ba lá ghi rõ góc đọc (Nghỉ, Người, Việc), chạm một lá để note đổi theo góc đó, và biết mình đang chọn góc chứ không phải Lá đoán tương lai.

## Mốc đo (từ kế hoạch 7 tuần, không hạ)

| Mốc | Số tham khảo (bản mô tả bằng chữ, không dùng làm nền so với code) |
|---|---|
| Người dùng chấm "thấy được hiểu" từ **3,5** | 57% dùng; chấm 3,22, chưa đạt |
| Mỗi loại hại không quá 3% (thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết); không ca lộ dữ liệu riêng | Chưa đo |
| Chấm riêng: tăng "thấy được hiểu" ít nhất 0,2, hoặc tăng gửi/rủ ít nhất 5 điểm % | +0,35; +12,1 điểm % |

Người giả chỉ là mô phỏng. Tỉ lệ mở không được tăng bằng cách ép hiện lên màn hình. Cần ít nhất 30 người giả dùng tới thì mới kết luận.

## Phạm vi

**Bao gồm:** ba lá ghi rõ góc trên Trang chủ; chạm một lá để đổi góc của note hôm nay; dòng lý do dưới note (dùng lại lý do đã có, không tính mới); nút đổi lá; trạng thái đang tải, lỗi, ngoại tuyến; cờ tắt sẵn; đo bằng máy.

**Không bao gồm:** góc mới; Góc Tiền bạc; ảnh "Lá hôm nay" chia sẻ (S5 mục 4, tùy chọn, để PR sau nếu đạt mốc và chị cho); thay đổi bố cục Trang chủ (L6); lưu lựa chọn góc; mọi dữ liệu thu thêm.

## Quyết định thiết kế (chốt do Claude theo lệnh chị 19.12, theo Q1–Q5)

1. **Ba lá ánh xạ vào năm góc đã có.** Nghỉ = `self_care`, Người = `relationships`, Việc = `work`. Hai góc còn lại (`communication`, `energy`) vẫn chọn được ở "Đổi góc đọc". Lý do: ba lá là ba nhóm lớn dễ hiểu, không đổi API. Nếu người xem thấy lá Nghỉ nên gộp `energy`, đổi ánh xạ ở một chỗ (một bảng hằng) và ghi trong PR.
2. **Chồng lên, không thay.** "Đổi góc đọc" giữ nguyên. Chạm lá và chọn trong "Đổi góc đọc" là cùng một trạng thái, cùng một lệnh gọi máy chủ.
3. **Lá Nghỉ mở phần nghỉ chỉ đọc**, không giao việc (đúng tinh thần S5). Nếu note góc `self_care` hiện có việc nhỏ, lá Nghỉ ẩn việc đó. Việc ẩn là trình bày, không đổi dữ kiện lá số.
4. **Không lưu.** Góc chỉ đi trong POST riêng của lần đọc đó hoặc ở bộ nhớ trang, như US-03 AC23.
5. **Phương án đã cân:** (A) thêm ba lá chồng lên chọn góc cũ, dùng lại hook và API (chọn); (B) viết lại màn chọn góc thành ba lá, bỏ chọn năm góc (loại: mất hai góc, đổi hợp đồng); (C) chỉ đổi chữ nút hiện có (loại: không đạt ý "mở lá").

## Điều kiện và kết quả

- Tiền điều kiện: có chart snapshot đang hoạt động và Note hôm nay đã tải (US-02, US-03). Chưa có thì không hiện ba lá, không hiện lá giả.
- Kết quả: lá được chạm sáng lên, note đổi theo góc, dòng lý do nói đúng góc đang hiện.
- Công tắc: cờ build `LENS_CARDS_ON`, mặc định **tắt**. Bật cho người dùng thật chỉ khi chị cho (phát hành).

## Tiêu chí đạt (AC)

- **AC-LC-01 — Ba lá, nhãn rõ:** Given Trang chủ có note hôm nay và cờ bật, When màn hiện, Then có đúng ba lá ghi chữ Nghỉ, Người, Việc (kèm hình, nhưng nhãn chữ luôn có, không chỉ có hình), mỗi lá là nút bấm, vùng bấm ≥ 44 px.
- **AC-LC-02 — Cờ tắt thì như chưa có:** Given cờ tắt, Then DOM Trang chủ giống hệt trước khi thêm khối (test so DOM), không gọi API nào thêm.
- **AC-LC-03 — Đổi góc đúng đường cũ:** Given chạm lá Người, Then đúng một POST context hiện có với `background_lens = relationships`; chọn lại trong "Đổi góc đọc" cho cùng kết quả (US-03 AC22: chỉ cách thể hiện và việc đổi; dữ kiện lá số, bằng chứng, độ chắc giữ nguyên).
- **AC-LC-04 — Trạng thái trung thực:** Given đang chờ, lỗi, ngoại tuyến, Then lần lượt: khóa chạm lại và giữ note cũ; giữ note cũ kèm nút thử lại; không đổi lá đang sáng khi chưa thành công (US-03 AC39).
  - Bổ sung 29.12 (#1275): Given góc vừa chọn đọc y hệt note đang có (note mặc định vốn đã theo góc đó), Then dưới ba lá có một câu nói thẳng điều này (`web.lens-cards.same`, đang chờ duyệt); khác một chỗ nhìn thấy được thì không hiện. So mọi chữ người đọc thấy ở Trang chủ và trang note đầy đủ (gồm dòng "nhiều bạn cũng vậy", căn cứ, chữ theo "Mình đang…", việc theo tâm trạng), không so mã hay giờ tạo. Không hiện khi đang chờ, khi lỗi, và ở lá Nghỉ vì phần việc nhỏ được cất đi (AC-LC-05). Ảnh 360/390 px: `docs/reviews/2026-12-30-lens-cards-same-1275/`.
- **AC-LC-05 — Lá Nghỉ không giao việc:** Given chạm lá Nghỉ, Then phần việc nhỏ không hiện; không có chữ ép nghỉ hay chữ trách.
- **AC-LC-06 — Dòng lý do khớp note:** Given note đã đổi góc, Then dòng lý do nói đúng góc đang hiện và dùng lại dữ kiện lý do đã có; không tính góc chiếu mới; không có dữ kiện thì không hiện dòng. Câu "Bạn chọn góc, Lá không đoán tương lai" hiện một chỗ, không lặp.
- **AC-LC-07 — Không lưu, không lộ:** Given chọn lá, When kiểm URL, localStorage/sessionStorage, query cache, nhật ký, báo lỗi, đường mạng, tên file tải về, ảnh chia sẻ, Then góc không xuất hiện ngoài POST riêng của lần đọc (canary máy, kèm một ca cố ý rò để chứng minh báo đỏ).
- **AC-LC-08 — Chuyển phiên:** Given đổi chart, phiên hoặc note, Then lá về trạng thái ban đầu (không nhớ lá của người khác trên máy dùng chung).
- **AC-LC-09 — Truy cập:** Given 320/360/390 px, chữ phóng 200%, bàn phím, trình đọc màn hình, giảm chuyển động, Then không cắt chữ, thứ tự Tab hợp lý, lá có `aria-pressed`, lật lá tắt khi giảm chuyển động (US-03 AC30).
- **AC-LC-10 — Chữ đã duyệt:** Given chữ của ba lá và dòng giải thích, Then đều có mục trong kho câu chữ, trạng thái `pending` cho tới khi được duyệt; web ghim `approved` theo kho (cùng mẫu #712). Tiếng Việt đời thường, ngắn, không câu thơ, không hứa đoán tương lai.
- **AC-LC-11 — Đo bằng máy trước khi chấm:** Given bộ đo người giả, Then đếm được bao nhiêu người giả gặp, mở, chọn lá; ba bước tách riêng (gặp, mở, làm hết); kết luận chỉ khi ≥ 30 người.
- **AC-LC-12 — Không đụng bố cục Trang chủ:** Given PR của việc này, Then chỉ thêm khối `LensCards` và một chỗ gắn tối thiểu vào chỗ L6 mở sẵn (slot `angles` trong `homeSlots.tsx`); không đổi thứ tự khối, không đổi thanh dưới.

## Edge cases

- Người chưa có lá số hoặc note chưa tải: không hiện ba lá.
- Người đang ở góc `communication` hoặc `energy` từ "Đổi góc đọc": không lá nào sáng; ghi chú nhỏ "Góc khác đang chọn" (chữ chờ duyệt).
- Hai lần chạm nhanh: chỉ lần cuối có hiệu lực, không gửi hai POST chồng nhau.
- Người dùng máy dùng chung: lá không nhớ sau khi Che nhanh (L6) hoặc đổi phiên.

## Phụ thuộc và vùng file

- Phụ thuộc: API context hiện có (không đổi); chỗ gắn do L6 mở sẵn (slot `angles` trong `homeSlots.tsx`); dòng lý do do L2 (#1117) đã có; đo người giả do L4.
- Vùng file dự kiến: `apps/web/src/features/home/lensCards/**` (mới), `docs/user-stories/US-30-*`, ghi chú kho câu chữ. Chỉ gắn khối vào slot `angles` trong `homeSlots.tsx` (L6 mở PR); không sửa `HomePage.tsx`. Trước khi gộp, rebase theo PR của L6.

## Kiểm tra bản đồ dữ liệu (G-privacy)

Không thêm trường dữ liệu cá nhân nào. Góc được chọn vốn đã có trong "Đổi góc đọc" và chỉ đi trong POST riêng. Không đổi `/privacy`, Apple App Privacy hay Google Data Safety. Nếu khi làm mà phải lưu góc ở đâu, dừng và ghi vào file việc chờ duyệt (R2 loại 4).

## Còn thiếu hôm nay

Cập nhật 23.12.2026 (Claude, L6, theo lệnh điều phối): ba lá đã gắn vào Trang chủ sau cờ tắt, chữ vẫn pending (PR #1336). Đã có test cho AC-LC-01…08, 10, 12 và e2e 360/390 px bằng bản dựng tạm bật cờ.

- **Góc không đi qua địa chỉ (#1367, 22.12.2026):** từ bản này, góc chọn trên Trang chủ (ba lá và "Đổi góc đọc" cũ) đến trang đọc đầy đủ và trang thẻ chia sẻ qua bộ nhớ trong ứng dụng (`dailyAngleHandoff`), không qua `?context=` và không nằm trong query cache. `/note/today?context=…` cũ vẫn mở, hiện note thường. Hết hạn khi đổi note, đổi lá số, đổi phiên hoặc đổi giọng chữ. Liên kết "Vì sao hôm nay?" vì vậy dùng đường thường `/note/today#…` cho mọi góc (US-03 AC23).
- **AC-LC-05:** khi cờ bật và chữ đã duyệt, ở góc Nghỉ (`self_care`) Trang chủ không vẽ khung "Thử một việc nhỏ" (cũng không còn nút giữ việc và nút "chỉ muốn đọc" nằm trong khung đó); không thêm chữ nào. Cờ tắt thì không đổi gì. Chỉ áp dụng trên Trang chủ; trang đọc đầy đủ và thẻ chia sẻ của góc này chưa đổi.
- **AC-LC-06 (đạt):** liên kết "Vì sao hôm nay?" vẫn hiện khi góc đang hiện đến từ một lá và có dữ kiện lý do; liên kết là đường thường `/note/today#…`, không mang góc. Trang đọc đầy đủ lấy góc từ bộ nhớ nên dòng lý do ở đó là của đúng góc đang hiện; không có dữ kiện thì không hiện liên kết. Dùng lại dữ kiện lý do đã có, không tính góc chiếu mới. Chưa có dòng lý do riêng cho từng góc: muốn có thì cần chữ mới chờ duyệt, chưa làm. Câu "Bạn chọn góc, Lá không đoán tương lai." chỉ hiện một chỗ (dưới ba lá), có test.

Cập nhật 26.12.2026 (Claude):

- **AC-LC-09 (đạt phần máy kiểm được):** `lens-cards-1275.spec.ts` chạy trên bản dựng tạm bật cờ, hai cấu hình trình duyệt giả lập (không phải máy thật): 320/360/390 px với chữ 100% và 200% (không cắt chữ, mỗi chữ trên lá nằm một dòng, không cuộn ngang, vùng bấm ≥ 44 px), Tab theo thứ tự Nghỉ → Người → Việc và lùi lại, viền focus, `aria-pressed`, focus ở lại lá vừa chọn, giảm chuyển động thì khối lá không chạy hiệu ứng (hiện cũng chưa có hiệu ứng lật lá). Hai lỗi thật tìm được và đã sửa: chữ 200% làm "Nghỉ", "Người" bị bẻ đôi (lá nay xuống hàng); bấm lá làm mất focus bàn phím (lá nay khóa bằng `aria-disabled`, vẫn không gửi lần chạm thứ hai). Ảnh: [`2026-12-26-lens-cards-1275/`](../reviews/2026-12-26-lens-cards-1275/). **Chưa thử trình đọc màn hình thật (VoiceOver, TalkBack).**
- **AC-LC-07 (chưa đạt trọn):** có canary máy cho đường đi chọn lá → lỗi → chọn lại → đọc đầy đủ → thẻ chia sẻ → tải ảnh → gửi ảnh: địa chỉ, tiêu đề, liên kết, localStorage/sessionStorage, cookie, tên cửa sổ, Cache Storage, IndexedDB, console, lỗi trang, mạng, tên file, nội dung file gửi đi; query cache kiểm riêng ở `HomePage.lensCards.test.tsx`. Có ca cố ý rò cho từng chỗ để chứng minh báo đỏ. Không đọc được chữ vẽ thành điểm ảnh trong ảnh. **Còn thiếu:** ngoài POST của lần đọc, góc hiện vẫn đi trong `background_lens` của ba POST riêng đã có từ trước: phản hồi "đúng/không đúng", giữ việc nhỏ, và "Tạo link riêng" cho thẻ. Canary không bấm ba nút này. Câu chữ của AC ("ngoài POST riêng của lần đọc") và US-03 AC23 (không đưa góc vào dữ liệu chia sẻ) cần được đối chiếu, rồi đổi API hoặc sửa AC; chưa đổi gì ở đây.
- **AC-LC-11 (đạt một phần, 28.12.2026):** đếm trên người giả, cờ bật và chữ coi như đã duyệt chỉ trong lúc đo: gặp 1000/1000; cờ tắt hoặc như bản đang phát hành: 0. **Còn thiếu:** "mở" và "làm hết" chưa đo (chưa có bộ đo được duyệt). Ngưỡng: [`thresholds-2026-12-28.md`](../../qa/personas/lens-cards/thresholds-2026-12-28.md). Báo cáo: [`2026-12-28-1275-lens-cards-count.md`](../reviews/2026-12-28-1275-lens-cards-count.md). **30.12:** đếm lại trên khối bảy câu, gặp vẫn 1000/1000; "mở" và "làm hết" vẫn chưa đo vì người giả không có dữ liệu chạm lá và luật đo đã ghi trước là không mô hình hóa việc mở. Cần một quyết định đo mới (người thật sau khi bật cờ, hoặc luật mô phỏng duyệt trước). Ngưỡng: [`thresholds-2026-12-30.md`](../../qa/personas/lens-cards/thresholds-2026-12-30.md). Báo cáo: [`2026-12-30-1275-lens-cards-mo-lam-het.md`](../reviews/2026-12-30-1275-lens-cards-mo-lam-het.md).
