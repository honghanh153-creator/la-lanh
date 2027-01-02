# US-27 — Trang chủ gọn và nghỉ sau 1 chạm

> **Trạng thái (21.12): ĐÃ LÀM, TẮT SẴN.** Code Trang chủ gọn (ba khối), nút Nghỉ một chạm, trang Nghỉ và thanh dưới gọn nằm sau cờ `HOME_COMPACT_ON = false` (#1277), có test đơn vị và e2e ở 360 và 390 px. Chưa bật cho ai. Từ 26.12 (#1277) có thêm test cho AC-HG04 (bảng đường đi ≤ 2 chạm, một bảng đi hết), AC-HG16 (slot chỉ nhận `noteDate`), AC-HG17 (không request và không khóa lưu mới so với Trang chủ cũ) và AC-HG19 (nút tạm dừng chuyển động của app cũng dừng vòng thở trang Nghỉ). Dòng hỗ trợ trang Nghỉ chưa có câu đã duyệt, nên cờ chưa được bật (AC-HG11). Từ 28.12 (#1277) e2e đo thêm: ở năm trạng thái, lần chạm [Nghỉ] không gửi request và không ghi storage (AC-HG08, HG09); AC-HG13 ở 360×640 và 390×844: axe, chữ thân ≥ 16 px, chữ 200% không bị cắt mép, đích ≥ 44 px, thứ tự đọc và heading; ảnh ở `docs/reviews/2026-12-28-home-compact-1277/`. Từ 29.12 (#1277) AC-HG13 "nút luôn có chữ" đạt trong e2e: khi cờ bật, nút biểu tượng (tạm dừng chuyển động, Trang cá nhân, ẩn câu của Lá, để bản mới lại sau, Trúng, Chưa trúng, Chia sẻ note, góc đang đọc) hiện thêm đúng tên mà trình đọc màn hình đang đọc (CSS lấy từ `aria-label`, không có chữ mới, không sửa component dùng chung; riêng nút mặt trăng chuyển vào trong thẻ Note); chữ của ô bản đọc mới cũng được đưa lên 16 px. Cũng 29.12, sau khi Codex duyệt #1566: nút [Nghỉ] đứng đầu khối 1 (trên hàng của Lá), để ở chữ 200% vẫn thấy và chạm được mà không cuộn (AC-HG07, HG08); e2e đo ở chữ 100% và 200%, năm cỡ màn từ 320×568 đến 430×932, bảy trạng thái (năm trạng thái của AC-HG08, có bản đọc mới, đang xem bản đã lưu). Chưa đo: các bảng mở ra từ màn đầu (chọn tâm trạng, góc đọc, chia sẻ) và máy thật. Từ 30.12 (#1277), sau lượt đo AC-HG14 không đạt (#1596): ở 360×640 và 390×844 tiêu đề, dòng chữ và "Đọc đầy đủ" của Note nằm trên thanh đáy không cần cuộn (nút góc đọc chuyển xuống cuối thẻ, khoảng trống trên Note nhỏ lại); ảnh ở `docs/reviews/2026-12-30-home-compact-1277/`. Đo lại cùng ngày bằng phép đo thay thế (chấm ảnh, cờ tắt so cờ bật): đạt ngưỡng sát nút (2,559 so 2,529), 24/34 màn bản gọn vẫn bị chấm là rối; so với mốc Tuần 3 thì chưa đo. Từ 01.01.2027 (#1277): màn đầu bản gọn bỏ bớt khung, "Đọc đầy đủ" là một nút trắng; đo lại một lượt bằng cùng phép đo thay thế thì **không đạt** (2,324 so 2,353), 26/34 màn bản gọn bị chấm là rối (bản cũ 8/34, nhãn này phụ thuộc mạnh vào giám khảo); mốc Tuần 3 cho nhóm ít quen điện thoại không có trong kho nên không so đúng nguyên văn được; xem `docs/reviews/2027-01-01-home-compact-1277/`. Còn lại: AC-HG11, AC-HG14. Nguồn: issue "Tuần 4 · Trang chủ gọn" #1277; [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 4 và §Cách đo; ý tưởng gốc `docs/reviews/2026-11-15-sang-tao-viral.md` mục "Trang chủ gọn" và S5.
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt.** Chữ mới đi qua cờ chờ duyệt (Q2 trong `decision-checklist.md`); chữ về hỗ trợ khi khủng hoảng không viết ở phía code (xem AC-HG11).
>
> Chốt do Claude theo lệnh chị 19.12 (Q1–Q5 đều "không": không thu dữ liệu mới, không đảo quyết định đã chốt, không tốn tiền, không ảnh hưởng người dùng thật vì tắt sẵn).

## User story

Là người đang rất mệt, tôi muốn mở app và nghỉ được ngay chỉ bằng một chạm, không phải đọc hay chọn gì trước. Là người ít quen điện thoại, tôi muốn màn đầu có ít thứ, chữ to, nút có chữ, để không bị lạc. Là người đã quen, tôi vẫn đọc được Note hôm nay và chọn tâm trạng như cũ.

## Phạm vi

**Bao gồm:**
- Màn đầu (Trang chủ) khi cờ bật: tối đa **3 khối**, từ trên xuống: (1) Lá, một câu theo tâm trạng, chọn tâm trạng và nút Nghỉ; (2) chỗ chừa cho "Gánh hôm nay" (làm ở việc khác); (3) Note hôm nay thu gọn (tiêu đề và một dòng, bấm để mở) và chỗ chừa cho ba lá chọn góc (làm ở việc khác).
- Trang Nghỉ: chỉ đọc, thở, không giao việc.
- Chỗ chừa (slot) để hai việc khác gắn khối vào mà không sửa bố cục.
- Đường đi tới mọi chỗ đã bị dời khỏi màn đầu (Tarot, Khám phá, Hợp gu, Tuần, Mình, Hỏi tháng).

**Không bao gồm:** nội dung Gánh hôm nay; nội dung ba lá chọn góc và góc Tiền bạc; Che nhanh (xem US-28); thanh dưới có "Chơi" và "Lời mở" (chưa có tính năng đó); thông báo đẩy; lưu bất cứ thứ gì về người dùng; đổi cách tính hay nội dung Note.

## Điều kiện và kết quả

- Tiền điều kiện: có phiên (US-01). Trang Nghỉ mở được cả khi chưa có hồ sơ và khi mất mạng.
- Kết quả khi cờ bật: màn đầu gọn như trên; người rất mệt nghỉ được sau 1 chạm.
- **Công tắc: `HOME_COMPACT_ON`, mặc định tắt.** Tắt thì Trang chủ giữ nguyên như hiện nay. Chỉ bật sau khi owner duyệt phát hành (R2 loại 2). Một test giữ cờ này là `false`.

## Định nghĩa dùng trong AC

- **Khối** = vùng có `data-home-block` ở màn đầu. Giá trị: `lead` (Lá), `pack` (chỗ Gánh hôm nay), `note` (Note thu gọn và chỗ ba lá chọn góc).
- **1 chạm** = một lần chạm hoặc nhấn Enter trên nút, tính từ khi màn đầu đã hiện, không cuộn, không mở menu, không gõ.
- **Màn nhỏ** = 360×640 và 390×844 CSS px.
- **Người rất mệt** = người dùng bất kỳ khi mood là Đuối, hoặc chưa chọn mood, hoặc đang mất mạng, hoặc Note đang tải hay lỗi. Nút Nghỉ không được phụ thuộc vào các trạng thái này.

## User flow

```mermaid
flowchart TD
  A["Mở Trang chủ (cờ bật)"] --> B["Khối 1: Lá + câu + mood + [Nghỉ]"]
  B -->|1 chạm [Nghỉ]| N["Trang Nghỉ: đọc, thở, không việc"]
  N -->|Quay lại Hôm nay| A
  B --> C["Khối 2: chỗ Gánh hôm nay (trống nếu chưa bật)"]
  C --> D["Khối 3: Note thu gọn + chỗ ba lá chọn góc"]
  D -->|chạm Note| E["Note đầy đủ (US-03)"]
```

## Acceptance Criteria

### Bố cục

- **AC-HG01 — Tắt sẵn:** Given `HOME_COMPACT_ON=false`, When mở Trang chủ, Then DOM và hành vi giống bản hiện tại (các test Trang chủ hiện có đều đạt không sửa), không có `data-home-block`.
- **AC-HG02 — Tối đa 3 khối, đúng thứ tự:** Given cờ bật, When màn đầu hiện, Then có không quá 3 phần tử `data-home-block` theo thứ tự `lead`, `pack`, `note`; khối `pack` chỉ hiện khi có nội dung (không để khoảng trống); chỗ `angles` nằm trong khối `note` (`data-home-slot`), không phải khối riêng. Đo bằng test đếm.
- **AC-HG03 — Không thêm khối:** Given cờ bật, When so với Trang chủ hiện tại, Then các khối "Muốn hỏi chuyện khác?", thẻ Radar tuần, ô thông báo phụ và ô "Còn lá ẩn" không còn ở màn đầu. Chỗ nào còn cần thì dời theo AC-HG04, không mất đường vào. Quyết định: thanh dưới khi bật cờ là Hôm nay · Tuần này · Tarot · Hợp gu · Khám phá; "Mình" đã có ở đầu Trang chủ; đường Hỏi tháng nằm dưới note khi tính năng đó mở. Ba ô nhắc phụ (Còn lá ẩn, recap, nhắc đêm) rời màn đầu; món quà bản đọc mới ở lại vì nó mở bản đọc của chính note.
- **AC-HG04 — Không mất đường vào:** Given cờ bật, When tìm đường tới Tarot, Khám phá, Hợp gu, Tuần này, Mình, Hỏi tháng (nếu đang mở), Lưu, Then mỗi đường tới được trong **không quá 2 chạm** từ màn đầu. Đo bằng test duyệt bảng đường đi (một bảng khai báo, test đi hết bảng).
- **AC-HG05 — Mood không đổi:** Given cờ bật, When chọn tâm trạng, Then ghi mood đúng như US-04 (cùng API, cùng cách ghi khi mất mạng) và câu của Lá đổi theo mood. Bộ test US-03/US-04 chạy với cờ bật vẫn đạt.
- **AC-HG06 — Note thu gọn:** Given Note đã tải, When đọc khối 3, Then thấy ngày của Note, tiêu đề và một dòng (không khung việc nhỏ); chạm vào mở Note đầy đủ (US-03). Ngày luôn hiện để Note cũ trong cache không đứng như Note hôm nay. Không cắt giữa chữ, không cuộn ngang; khi Note lỗi hay offline vẫn hiện bản đã có theo US-03.

### Nghỉ sau 1 chạm (đo bằng máy)

- **AC-HG07 — Nút Nghỉ luôn thấy:** Given cờ bật, When màn đầu hiện ở màn nhỏ, Then nút [Nghỉ] nằm trong khối 1, thấy được mà không cuộn, có chữ "Nghỉ" (không chỉ biểu tượng), kích thước từ 44×44 px.
- **AC-HG08 — 1 chạm:** Given mỗi trạng thái của "người rất mệt" (mood Đuối; chưa chọn mood; offline; Note đang tải; Note lỗi), When chạm [Nghỉ] một lần, Then trang Nghỉ hiện nội dung. Test Playwright đếm số lần chạm và phải bằng 1 ở cả năm trạng thái, ở hai kích thước màn.
- **AC-HG09 — Không chờ mạng:** Given đang tải Note hay mất mạng, When chạm [Nghỉ], Then trang Nghỉ hiện không chờ bất kỳ yêu cầu mạng nào (đo: 0 request từ lúc chạm tới lúc hiện).
- **AC-HG10 — Trang Nghỉ chỉ nghỉ:** Given trang Nghỉ, When xem hết, Then không có việc nhỏ, không nút giao việc, không ô nhập, không đếm giờ hay chuỗi ngày, không câu ra lệnh; có phần thở (vòng thở bằng CSS; ai tắt chuyển động thì chỉ có chữ tĩnh); có [Quay lại Hôm nay]. Test quét DOM: không `input`, `textarea`, `select`.
- **AC-HG11 — Dòng hỗ trợ:** Given trang Nghỉ, Then có chỗ cho dòng thông tin hỗ trợ khi nghĩ tới việc làm hại mình, nhưng app **chưa có câu đã duyệt nào ở phía máy người dùng** (câu đó đi từ máy chủ) và trang Nghỉ không gọi mạng, nên dòng này để trống (`REST_SUPPORT_LINE = null`) và **chặn phát hành**: một test từ chối `HOME_COMPACT_ON=true` khi dòng còn trống. Việc cần chị: duyệt một câu cho trang này (nhãn `owner-release-check`, R2 loại 3). Không viết câu mới ở phía code.
- **AC-HG12 — Trang Nghỉ không ghi gì:** Given vào và ra trang Nghỉ, Then không ghi `localStorage`, `sessionStorage`, IndexedDB, cookie; không gửi request; không đổi URL ngoài đường dẫn của trang. Đo bằng test so ảnh chụp storage trước và sau.

### Người ít quen điện thoại

- **AC-HG13 — Dễ dùng:** Given màn đầu cờ bật, Then chữ thân từ 16 px; mọi nút và link chạm được từ 44×44 px; nút luôn có chữ; không cử chỉ vuốt hay giữ lâu; zoom chữ 200% ở màn nhỏ không cuộn ngang; thứ tự đọc của trình đọc màn hình đi đúng `lead`, `pack`, `note`; heading mỗi khối rõ. Đo bằng test layout và axe.
- **AC-HG14 — Điểm không tụt:** Given lượt chấm Tuần 4 (cùng bộ người giả, cùng cách chấm với Tuần 3), When so nhóm người ít quen điện thoại, Then điểm "thấy được hiểu" không thấp hơn Tuần 3. Điểm của người giả là mô phỏng, không chứng minh người thật; việc đo do line nghiệm thu thực hiện.

### Chỗ chừa cho việc khác

- **AC-HG15 — Chỗ chừa:** Given file chỗ chừa (`homeSlots.tsx`), When một việc khác muốn gắn khối, Then chỉ sửa một dòng trỏ tới component của họ, không sửa bố cục. Mỗi chỗ chừa có error boundary riêng: khối gắn vào lỗi thì chỉ khối đó biến mất, Trang chủ vẫn dùng được. Test: ném lỗi trong slot, Nghỉ và Note vẫn còn.
- **AC-HG16 — Slot không rò dữ liệu:** Given slot, Then slot không nhận dữ liệu cá nhân qua props ngoài `noteDate`; không tự thêm storage hay request; khối gắn vào chịu trách nhiệm cờ và privacy của chính nó.

### Chung

- **AC-HG17 — Không thu thêm dữ liệu:** Given cờ bật, When dùng hết màn đầu, Then không khóa storage mới, không request mới so với bản hiện tại (test so sánh), không analytics, không đếm lượt bấm [Nghỉ] ở máy chủ. Việc "bao nhiêu người nghỉ" chỉ đo bằng người giả.
- **AC-HG18 — Màn nhỏ:** Given 360×640 và 390×844, Then không cuộn ngang, nút không bị che bởi thanh dưới hay bàn phím. Ảnh chụp hai kích thước đính vào PR.
- **AC-HG19 — Chuyển động:** Given người tắt chuyển động (hệ thống hoặc nút của app), Then không có hoạt hình ở màn đầu và trang Nghỉ.

## Quyền riêng tư và an toàn

Không thu, lưu, suy ra hay gửi dữ liệu cá nhân mới. Trang Nghỉ không đọc mood hay lá số để đổi nội dung (nên không lộ gì cho người nhìn qua vai). Chữ về hỗ trợ khủng hoảng: chưa có câu để dùng lại, xem AC-HG11. Chữ mới về quyền riêng tư (nếu có) dán nhãn `owner-release-check`. Mô hình mối đe dọa: người cầm máy dùng chung thấy màn đầu; vì màn đầu gọn và Note chỉ hiện tiêu đề và một dòng, lượng chữ riêng lộ ra ít hơn; phần che hẳn là US-28.

## Cách đo và nguồn mốc

| Mốc Tuần 4 | AC | Cách đo |
|---|---|---|
| Người rất mệt nghỉ được sau 1 chạm | HG07–HG09 | Máy: Playwright đếm chạm, năm trạng thái, hai kích thước |
| Người ít quen điện thoại không chấm thấp hơn Tuần 3 | HG13, HG14 | Máy (layout, axe) và người giả cùng bộ với Tuần 3 |

Ghi chú nguồn ngoài: WCAG 2.2 SC 2.5.8 đặt mức tối thiểu 24×24 px; SC 2.5.5 (Enhanced) dùng 44 px. Lá Lành chọn 44 px vì người dùng mục tiêu hay mệt và dùng một tay.

## Việc còn lại sau tài liệu này

Code theo thứ tự: chỗ chừa và cờ; bố cục ba khối; trang Nghỉ; ảnh 360/390 và test chạm. Mỗi bước một PR nhỏ, đều tắt sẵn.

## Chuyển hóa sang issue

Issue #1277: "Tuần 4 · Trang chủ gọn: ba khối và nghỉ sau 1 chạm" (nhãn `ke-hoach-7-tuan`). Mức M.
