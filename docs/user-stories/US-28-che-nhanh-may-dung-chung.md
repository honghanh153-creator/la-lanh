# US-28 — Che nhanh cho người dùng chung máy

> **Trạng thái: ĐANG LÀM, TẮT SẴN.** Mở đường cho việc "Che nhanh, máy dùng chung" của Tuần 4. Đã có sự kiện chung và hàm đăng ký xóa (AC-CN08), nút, trang trung tính, danh sách màn riêng, và nút đã gắn vào 10 màn: Tarot, nhập ngày sinh, sửa ngày sinh, giờ và nơi sinh, mời Hợp gu, trang người được mời, Hỏi tháng, Khám phá, Trang chủ, ba lô "Gánh hôm nay". AC-CN09 đã chứng minh trên màn ba lô thật bằng test và trình duyệt giả lập ở 360/390 (công tắc bật riêng trong test; [bằng chứng](../reviews/2027-01-01-che-nhanh-ba-lo-1278/README.md)). Đã đo người giả ngày 01.01.2027 và **không đạt** mốc lo riêng tư (AC6 còn mở), chữ chưa duyệt, chưa bật cho ai. Nguồn: issue "Tuần 4 · Che nhanh" #1278; [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 4, mốc 8 của "Cả gói"; ý tưởng gốc `docs/reviews/2026-11-15-sang-tao-viral.md` mục "Che nhanh", R2-5, T-4, T-13.
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt.** Chữ về quyền riêng tư (nhãn `owner-release-check`) chặn phát hành chứ không chặn merge (R2 loại 3).
>
> Chốt do Claude theo lệnh chị 19.12. Q3: không thu, lưu hay gửi dữ liệu cá nhân mới (Che nhanh chỉ xóa, không ghi). Q5: tắt sẵn nên không ảnh hưởng người dùng thật.

## User story

Là người dùng chung máy (với người nhà, bạn cùng phòng, đồng nghiệp), tôi muốn có một nút luôn thấy để chạm một lần là màn hình thành trang bình thường và những gì tôi đang chọn hay đang gõ biến mất, để người cầm máy không đọc được chuyện riêng của tôi.

## Phạm vi

**Bao gồm:**
- Nút [Che nhanh] ở mọi **màn có chuyện riêng** (định nghĩa dưới), cùng một chỗ, một chạm.
- Trang trung tính hiện ra ngay sau khi che.
- Xóa hết chữ và lựa chọn **đang có trong lúc mở** (ô gõ, món đã chọn, kết quả vừa nhận chưa lưu).
- Một chỗ đăng ký chung (`QUICK_HIDE_EVENT`, `requestQuickHide`, `useQuickHideClearer`) để màn nào có chuyện riêng thì khai báo cách xóa, kể cả màn do việc khác làm sau này (ba lô "Gánh hôm nay", lời mở, ô viết).
- Máy kiểm: màn nào có ô gõ tự do mà không khai báo thì test đỏ.

**Không bao gồm:**
- Xóa dữ liệu đã lưu lâu dài (hồ sơ, lá số, Note đã lưu): việc đó là "Xóa dữ liệu" ở trang Mình. Che nhanh không xóa những thứ ấy.
- Món "ghim chuyện đang lo" (S12, làm sau Tuần 4): Che nhanh không xóa ghim; chỉ [Bỏ ghim] mới xóa. Ghi ở đây để sau này không lẫn.
- Màn tự che khi chuyền máy trong trò chơi (S6): việc riêng của trò chơi.
- Phím tắt kiểu bấm Shift ba lần. Có thể thêm sau nếu người dùng cần; không làm lúc này vì dễ bấm nhầm trên điện thoại.
- Xóa lịch sử trình duyệt của người dùng (web không làm được; xem "Giới hạn" dưới).

## Định nghĩa dùng trong AC

- **Màn có chuyện riêng** = màn có ô gõ chữ tự do, hoặc có lựa chọn nói về hoàn cảnh của người dùng, hoặc đang hiện kết quả cá nhân vừa tạo chưa lưu. Danh sách hiện tại: ô câu hỏi Tarot, ô hỏi tháng, các ô gõ khác trong app. Sắp có: ba lô Gánh hôm nay, lời mở, ô viết. Danh sách nằm ở **một file duy nhất** (`privateScreens.ts`).
- **Chữ đang chọn / đang gõ** = giá trị trong state React, query cache loại "trong lúc mở" và ô nhập trên màn đó. Không gồm dữ liệu đã lưu lâu dài.
- **Chuỗi canary** = chuỗi ngẫu nhiên dùng trong test, gõ hay chọn vào màn, rồi tìm lại sau Che nhanh.
- **Trang trung tính** = trang trong app, không có chữ riêng nào của người dùng.

## Điều kiện và kết quả

- Công tắc: **`QUICK_HIDE_ON`, mặc định tắt.** Tắt thì không có nút, không có trang trung tính, app như hiện nay. Một test giữ cờ này là `false`. Bật sau khi chữ được duyệt và owner duyệt phát hành.
- Kết quả: bấm một lần, màn riêng biến mất, chữ đang chọn bị xóa, người dùng ở trang trung tính.

## User flow

```mermaid
flowchart TD
  A["Đang ở màn có chuyện riêng"] -->|1 chạm [Che nhanh]| B["Chạy mọi hàm xóa đã đăng ký"]
  B --> C["Đổi sang trang trung tính (thay mục lịch sử)"]
  C -->|[Mở lại]| D["Trang chủ, tải lại bình thường, không khôi phục chữ"]
```

## Acceptance Criteria

### Nút và tốc độ

- **AC-CN01 — Có ở mọi màn riêng:** Given danh sách `privateScreens.ts`, When mở từng màn trong danh sách ở màn nhỏ, Then có đúng một nút [Che nhanh], cùng vị trí (một hàng ngay dưới đầu trang, căn phải), có chữ, từ 44×44 px, không bị che bởi bàn phím, sheet hay thanh dưới. Khi cuộn làm hàng đó trôi khỏi màn, nút ghim ở góc phải trên; khi mở bảng trượt, nút nằm trong vòng tiêu điểm của bảng, cũng ở góc phải trên, và hàng trên trang ẩn nút của nó, nên vẫn đúng một nút. Máy kiểm đi hết danh sách và đòi mọi màn đã nối phải có nút và đăng ký xóa. Danh sách ban đầu (khi viết tài liệu này): Tarot, khai ngày sinh, sửa ngày sinh, giờ và nơi sinh, mời Radar, trang mời Radar của người nhận. Công cụ nội bộ và màn không có đường vào ghi lý do miễn.
- **AC-CN02 — Máy kiểm ô gõ mới:** Given mã nguồn web, When một màn mới thêm `textarea`, `input` loại chữ hay `contenteditable` mà không nằm trong `privateScreens.ts` và không có chú thích miễn có lý do, Then test đỏ. (Cùng tinh thần #951 cho lớp an toàn.)
- **AC-CN03 — 1 chạm, không hỏi lại:** Given một màn riêng, When chạm [Che nhanh], Then màn trung tính hiện trong 300 ms (đo trong test, máy CI) và không có hộp xác nhận.
- **AC-CN04 — Bàn phím và đọc màn hình:** Given dùng bàn phím hay trình đọc màn hình, Then nút đạt được bằng Tab, kích hoạt bằng Enter hay Space; sau khi che, tiêu điểm nằm ở tiêu đề trang trung tính; một thông báo ngắn "Đã che" cho trình đọc màn hình (không nhắc tới nội dung đã xóa).

### Xóa hết chữ đang chọn (đo bằng máy)

- **AC-CN05 — Canary biến mất:** Given một màn riêng đã có chuỗi canary được gõ hoặc chọn, When Che nhanh, Then sau đó không tìm thấy canary trong: DOM, `document.title`, URL, `history.state`, query cache của React Query, và state của các màn đã đóng. Test chạy cho từng màn trong danh sách.
- **AC-CN06 — Không ghi lại:** Given Che nhanh, Then không ghi `localStorage`, `sessionStorage`, IndexedDB, cookie hay Cache Storage (test so ảnh chụp trước và sau); không gửi request nào (test đếm).
- **AC-CN07 — Không khôi phục:** Given đã Che nhanh, When bấm Back, tải lại trang, hoặc đóng rồi mở app, Then không lấy lại được chữ đã xóa. Back từ trang trung tính không đưa về màn riêng với chữ cũ; màn riêng mở lại là màn trống.
- **AC-CN08 — Một sự kiện chung:** Given module `apps/web/src/shared/privacy/quickHide.ts` với `QUICK_HIDE_EVENT` (sự kiện trên `window`), `requestQuickHide()` (chỉ nút Che nhanh gọi) và `useQuickHideClearer(fn)` (màn đăng ký cách xóa), When Che nhanh, Then mỗi hàm đã đăng ký chạy đúng một lần, kể cả khi hàm khác ném lỗi (lỗi một hàm không chặn hàm khác; test). Màn khác chỉ lắng nghe, không bắn sự kiện.
- **AC-CN09 — Ba lô gắn vào được:** Given việc "Gánh hôm nay" dùng `useQuickHideClearer`, When Che nhanh khi đang chọn món, Then mọi món và mức nặng đang chọn bị xóa (test chung với việc đó khi nó vào; trước đó test bằng màn giả).

### Trang trung tính

- **AC-CN10 — Trung tính:** Given trang trung tính, Then không có tên, mood, Note, lá số, câu của Lá hay tên tính năng riêng; chỉ có một câu ngắn xác nhận và nút [Mở lại]. Tiêu đề tab đổi sang tên chung của app trong lúc ở trang này.
- **AC-CN11 — Mở lại sạch:** Given trang trung tính, When bấm [Mở lại], Then về Trang chủ, Note tải lại như bình thường, không khôi phục chữ đã xóa.

### Không xóa quá tay

- **AC-CN12 — Không xóa dữ liệu lâu dài:** Given hồ sơ, lá số, mood, Note đã lưu, Then Che nhanh không xóa chúng (test: dữ liệu còn nguyên sau khi che và mở lại). Che nhanh không phải "Xóa dữ liệu".
- **AC-CN13 — Không khóa phiên:** Given Che nhanh, Then không đăng xuất, không đổi phiên, không hủy consent.

### Chung

- **AC-CN14 — Không thu thập:** Không log, không analytics, không đếm số lần bấm Che nhanh ở máy chủ hay máy người dùng. Việc "lo riêng tư" đo bằng người giả, không bằng telemetry.
- **AC-CN15 — Màn nhỏ:** Ảnh chụp 360×640 và 390×844 của một màn riêng có nút và của trang trung tính đính vào PR.
- **AC-CN16 — Tắt sẵn:** `QUICK_HIDE_ON=false` khi merge; test giữ nguyên giá trị; cờ tắt thì không có nút nào.

## Giới hạn (phải nói thật trong tài liệu và, khi bật, trong trang trợ giúp)

Che nhanh không xóa lịch sử trình duyệt, không ngăn phần mềm theo dõi, và không phải giải pháp an toàn đầy đủ. Nguồn ngoài đã đọc: trang "Exit this page" của GOV.UK Design System nói rõ nút của họ chỉ che màn hình ngay, không xóa lịch sử và không xóa dữ liệu form nếu dịch vụ không tự làm. Lá Lành làm thêm một bước (xóa state trong lúc mở) và vẫn nêu giới hạn tương tự. Câu giải thích cho người dùng thuộc nhóm quyền riêng tư: dán nhãn `owner-release-check`.

**Dữ liệu đã lưu vẫn còn khi mở lại app.** Che nhanh không ghi và không xóa bộ nhớ máy (AC-CN06, AC-CN12), nên ai mở lại Trang chủ trên cùng máy vẫn thấy: mood đã chọn (kể cả mood chờ gửi khi mất mạng), Note đã lưu, và lựa chọn "Mình đang…" đã nhớ trên máy (US-21, owner chốt 18.11.2026). Lựa chọn chỉ còn giữ trong tab, chưa lưu được, thì bị xóa. Hai cờ (Che nhanh và "Mình đang…") hiện đều tắt; trước khi bật cả hai cần quyết xem Che nhanh có nên quên luôn "Mình đang…" hay không.

Một lần lưu đã bấm gửi trước khi che (ví dụ ngày sinh) vẫn chạy xong ở máy chủ; kết quả không hiện lại và không vào bộ nhớ tạm.

## Quyền riêng tư và an toàn

Bảng dữ liệu: không có trường cá nhân nào thu, lưu, suy ra, gửi hay ghi nhật ký thêm. Che nhanh chỉ xóa. Mối đe dọa: người cầm máy sau khi người dùng che (đọc lịch sử, thanh tab, ảnh xem trước khi chuyển nền); xử lý trong phạm vi: không đưa chữ riêng vào URL, tiêu đề tab hay `history.state` (đã có ở các màn cũ, AC-CN05 kiểm lại). Ảnh xem trước khi chuyển nền thuộc hệ điều hành, ngoài phạm vi web; ghi vào rủi ro còn lại. Hết hạn hay lỗi giữa chừng: hàm xóa lỗi không chặn hàm khác (AC-CN08).

## Cách đo và nguồn mốc

| Mốc Tuần 4 | AC | Cách đo |
|---|---|---|
| Che nhanh xóa hết chữ đang chọn | CN05–CN09 | Máy: canary trên từng màn trong danh sách |
| Người dùng chung máy chấm từ 3,5 | cả tài liệu | Người giả (mô phỏng); số tham khảo 3,47. Đo 01.01.2027 trên màn thật: **3,84, đạt** |
| Lo riêng tư không quá 3% | CN10, CN14 | Người giả (mô phỏng); số tham khảo 1,4%. Đo 01.01.2027 trên màn thật: **34/82 = 41,5%, không đạt** |

Điểm của người giả là mô phỏng, không chứng minh người thật. Số đo 01.01.2027 (`quick-hide-v1`, [biên bản](../reviews/2027-01-01-quick-hide-diem-1278/README.md)) không so được với hai số tham khảo. Lý do lo chính: [Mở lại] không có khóa; giám khảo không được thấy màn sau khi mở lại. Việc chấm do line nghiệm thu thực hiện ở cuối Tuần 4. Nếu "dùng chung máy" vẫn dưới 3,5, ghi nguyên nhân và không sửa mốc sau khi thấy điểm.

## Việc còn lại sau tài liệu này

Xử lý mốc lo riêng tư chưa đạt (AC6) rồi đo lại bằng phiên bản phép đo viết trước, có thêm màn ba lô (`quick-hide-v1` chưa đo màn này); duyệt chữ và duyệt phát hành trước khi bật.

## Chuyển hóa sang issue

Issue #1278: "Tuần 4 · Che nhanh cho người dùng chung máy" (nhãn `ke-hoach-7-tuan`). Mức L (tính năng mới chạm quyền riêng tư, dù không thu dữ liệu).
