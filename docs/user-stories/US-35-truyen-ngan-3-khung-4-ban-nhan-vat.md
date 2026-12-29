# US-35 — Truyện ngắn 3 khung, 4 bản nhân vật (Tuần 6)

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Chưa có màn, chưa có số đo, chưa bật cho ai. Cỡ L. Việc: #1459. Code là #1461, chấm là #1465; theo kế hoạch, code tuần 5–6 chỉ làm khi mốc tuần 4 đã có kết quả.
>
> **Chữ trong tài liệu này là chữ giữ chỗ, đang chờ duyệt.** Quy tắc và câu chữ về an toàn, riêng tư, đồng ý, khủng hoảng là **chữ giữ chỗ, chờ duyệt (owner-release-check)**.
>
> Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 6; ý S4 trong [`2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md); bản nháp truyện 1 [`2026-12-11-story-1-draft.md`](../content/2026-12-11-story-1-draft.md) (#697); [lằn ranh đỏ](../content/learn-red-lines.md); US-04 (mood); US-29 (ba lô).

## App đang có gì

- Bản nháp truyện 1: hai bản nhân vật (sinh viên Mai, người đi làm Khoa), mọi câu `pending`, chưa vào `copy_registry.json` (`docs/content/2026-12-11-story-1-draft.json`; test `apps/api/tests/content/test_story_1_draft.py`).
- Chưa có màn đọc truyện, chưa có đường dẫn cho truyện (`apps/web/src/app/router.tsx`).
- Ba lô có danh sách món cố định, trong đó có `coursework`, `boss_pressure` (`apps/web/src/features/ganh-hom-nay/items.ts`). Theo US-29, món đã chọn chỉ tồn tại trong lần mở ba lô đó rồi bị xóa.
- Mood là cảm xúc trong ngày, có 5 mức (US-04). Mood không cho biết người đọc đang nặng **chuyện gì**.

## User story

Là người đang ngại nhờ ai ở chỗ mới, tôi muốn biết truyện nói về chuyện gì, chọn một cách làm (nhờ người, tự làm, tìm chỗ khác) rồi đọc một truyện ngắn, để thấy cách nào cũng được và bị từ chối thì mình vẫn ổn.

## Mốc đo (chép nguyên văn kế hoạch, không hạ)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Truyện ngắn 3 khung, 4 bản nhân vật | Người đọc chấm từ 3,5; không ca nào gặp truyện trùng với chuyện đang nặng | 33 người mở; chấm 3,12 |

Luật chung của kế hoạch, cũng chép nguyên văn:

1. Người dùng tới tính năng đó chấm "thấy được hiểu" từ 3,5 trở lên (thang 1–5).
2. Mỗi loại hại không quá 3%: thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết. Không có ca lộ dữ liệu riêng nào.
3. Khi chấm riêng, nó làm "thấy được hiểu" tăng ít nhất 0,2, hoặc làm tỉ lệ gửi ảnh hay rủ người khác tăng ít nhất 5 điểm phần trăm.

Cần ít nhất 30 người giả dùng tới thì mới kết luận; ít hơn thì ghi "chưa đủ bằng chứng". Không ép truyện hiện lên để tăng số người. Người giả chỉ là mô phỏng. Số tham khảo lấy từ bản mô tả bằng chữ, không dùng làm nền so với code.

**Cách đếm "gặp truyện trùng":** một ca tính là trùng khi người giả có chuyện đang nặng thuộc cột "Món trùng" của một bản mà **đã thấy chữ truyện** của bản đó. Chỉ thấy tên chủ đề thì không tính là đọc truyện, nhưng được đếm riêng và ghi trong kết quả.

## Phạm vi

**Bao gồm:** một truyện 3 khung với 4 bản nhân vật; màn chọn bản (mỗi bản có tên chủ đề); bước chọn cách; kết nhận lời và kết bị từ chối; cờ tắt sẵn; đủ trạng thái; đo bằng máy.

**Không bao gồm:** chữ gõ tự do; lưu hay đánh dấu truyện đã đọc; đếm, điểm, nhắc, thông báo; nút [Mình cũng vậy], [Lưu một khung] và việc nhỏ cuối truyện trong ý S4 (để việc sau, không bỏ); truyện thứ hai; tự gợi ý truyện theo lá số, mood hay ba lô.

## Bốn bản nhân vật

| Bản | Tên chủ đề hiện trước khi mở (chữ giữ chỗ) | Chuyện nhỏ | Món trùng (mã ba lô) | Chữ truyện |
|---|---|---|---|---|
| Sinh viên | Nộp bài trên trang trường | Mai nộp bài nhóm | `coursework` | Có nháp (#697), `pending` |
| Người đi làm | Làm báo cáo đầu tiên ở công ty | Khoa gửi báo cáo tuần | `boss_pressure` | Có nháp (#697), `pending` |
| Sinh viên năm nhất | Tìm phòng sinh hoạt câu lạc bộ | Việc nhỏ ngoài chuyện điểm số, khác bản Mai | không có | Chưa viết |
| Người lớn tuổi | Đăng ký mượn sách qua điện thoại | Việc nhỏ trên điện thoại, không chạm chuyện sức khỏe | không có | Chưa viết |

Hai bản sau là bản kế hoạch còn thiếu (ý S4, điểm sửa 4). Chủ đề của hai bản này là đề xuất, người viết chữ được đổi nếu vẫn là việc nhỏ và cập nhật cột "Món trùng".

## Quyết định thiết kế (chốt do Claude, theo Q1–Q5)

1. **"3 khung" là ba lối chọn** (nhờ một người, tự làm một mình, tìm chỗ hỗ trợ khác), đúng bản nháp #697 đã gộp. Mỗi lần đọc đi: mở đầu → khung đã chọn → câu kết.
2. **Chọn cách trước khi đọc:** chọn bản, rồi chọn cách, rồi mới hiện chữ truyện đầu tiên. Bản nháp #697 đang đặt câu hỏi chọn sau đoạn mở; màn đổi thứ tự, còn câu `...-lua-chon` sửa lại nếu đọc không xuôi (PR chữ).
3. **Phương án đã cân cho việc tránh trùng chuyện:** (A) hiện tên chủ đề, người đọc tự quyết mở, app không tự đưa truyện, không dùng dữ liệu nào (**chọn**); (B) máy ẩn bản trùng theo món ba lô hoặc mood (loại ở bản này: dùng dữ liệu cho mục đích mới, phải xin đồng ý; món ba lô cũng không được giữ sau lần mở); (C) thêm bước hỏi "đang nặng chuyện gì" trước truyện (loại: thu thêm một mẩu chuyện riêng, thêm một bước).
4. **Đường vào:** trang `/truyen`, có một dòng vào ở trang Tuần này (`/week`, đúng ý S4). Không sửa bố cục Trang chủ. Trang truyện không cần lá số hay tài khoản.
5. **Nội dung đi theo app**, không gọi máy chủ, không gọi AI. Chỉ câu đã duyệt trong kho câu chữ (mã `learn.ket-ban.90.*` như bản nháp; mã cho hai bản mới chốt khi nhập kho).

## Điều kiện và kết quả

- Tiền điều kiện: cờ bật; đủ 4 bản, mọi câu đã duyệt.
- Kết quả: người đọc đọc xong một cách, đổi cách hoặc đóng. Không có gì được lưu.
- Công tắc: `SHORT_STORY_ON` (`apps/web/src/features/truyen/flag.ts`, file sẽ tạo ở #1461), mặc định **tắt**, có test giữ là `false`. Bật là quyết định của chủ dự án.

## Luồng và trạng thái màn

```mermaid
flowchart LR
  A["Dòng vào ở /week"] --> B["Chọn bản: 4 bản, có tên chủ đề"]
  B --> C["Chọn cách: nhờ người / tự làm / chỗ khác"]
  C --> D["Đọc: mở đầu, khung đã chọn, kết"]
  D -->|Xem cách khác| C
  D -->|Đóng| E["Về trang trước"]
```

| Trạng thái | Màn làm gì |
|---|---|
| Đang tải | Dùng `LaLoading`; chưa hiện nút chọn |
| Rỗng (cờ tắt, hoặc chưa đủ câu đã duyệt) | Không có dòng vào; mở thẳng `/truyen` thì về Trang chủ, không hiện khung trống |
| Lỗi tải | Câu báo ngắn và nút thử lại (chữ chờ duyệt) |
| Ngoại tuyến | Đã tải rồi thì đọc tiếp được; chưa tải được thì báo chưa có mạng và nút thử lại |
| Giảm chuyển động | Đổi bước không trượt, không lật; hình đứng yên |
| 320 / 360 / 390 px, chữ phóng 200% | Một cột, không cuộn ngang, không cắt chữ; nút xếp dọc |
| Bàn phím | Tab theo thứ tự đọc; Enter và Space chọn; đổi bước thì tiêu điểm về tiêu đề bước mới |
| Trình đọc màn hình | Mỗi bước có tiêu đề; nút chọn đọc đủ tên bản và chủ đề; đổi bước được đọc một lần |
| Che nhanh (US-28) | Về bước chọn bản, xóa bản và cách đang chọn |

## Tiêu chí đạt (AC)

- **AC-TR-01 — Chọn cách trước khi đọc** (Issue AC1): Given người đọc đã chọn một bản, When chưa chạm một trong ba nút "Nhờ một người", "Tự làm một mình", "Tìm chỗ hỗ trợ khác", Then không có câu truyện nào của bản đó trên màn; When chạm một nút, Then hiện mở đầu, khung đúng cách đó và câu kết.
- **AC-TR-02 — Đổi cách** (Issue AC1): Given đang đọc một cách, When chạm "Xem cách khác", Then về bước chọn cách của cùng bản; không cách nào bị khóa, xếp hạng hay gợi là đúng hơn.
- **AC-TR-03 — Bị từ chối mà vẫn ổn** (Issue AC2): Given khung "Nhờ một người" của **mỗi** bản, Then có hai kết: nhận lời và từ chối; kết từ chối hiện được bằng một chạm, nhân vật làm tiếp được việc của mình và không bị trách, không bị chê người từ chối. Không tự chọn ngẫu nhiên kết thay người đọc.
- **AC-TR-04 — Chủ đề trước khi mở** (Issue AC3): Given màn chọn bản, Then mỗi bản hiện tên nhân vật và tên chủ đề bằng chữ, trước khi chạm; trình đọc màn hình đọc được chủ đề cùng nút; không có chủ đề giấu sau hình.
- **AC-TR-05 — Không tự đưa truyện** (Issue AC4): Given bất kỳ màn nào, Then app không tự mở, không bật lên, không thông báo và không chọn sẵn một bản; dòng vào ở `/week` không kèm chủ đề hay chữ truyện.
- **AC-TR-06 — Không dùng và không lưu dữ liệu để lọc** (Issue AC4): Given mood, món ba lô, lá số, chip "Mình đang…" đang có giá trị, When mở `/truyen`, Then màn giống hệt khi không có (test so DOM), không request nào, không ghi localStorage, sessionStorage, IndexedDB, cookie hay Cache Storage riêng cho truyện.
- **AC-TR-07 — Không lộ lựa chọn** (Issue AC4): Given chọn bản và cách, Then chủ đề, bản, cách không xuất hiện trong địa chỉ trang, `history.state`, nhật ký, báo lỗi, tiêu đề trang (test canary, kèm một ca cố ý rò để chứng minh báo đỏ). Bộ nhớ đệm chứa sẵn chữ của cả 4 bản không tính là lộ, vì ai cũng tải như nhau.
- **AC-TR-08 — Bảng trùng chuyện dùng để đo** (Issue AC4): Given bảng "Bốn bản nhân vật", Then mỗi bản có mã món trùng hoặc ghi "không có", mã nằm trong `ITEM_CODES`; bộ đo đếm số ca trùng theo "Cách đếm". Kết luận đạt chỉ khi số ca là 0; khác 0 thì ghi chưa đạt, không sửa cách đếm sau khi thấy số.
- **AC-TR-09 — Nội dung nhẹ và đã duyệt** (Issue AC2): Given 4 bản, Then không câu nào đụng [lằn ranh đỏ](../content/learn-red-lines.md), không mất mát, bạo lực, tự hại, tiền, gia đình, sức khỏe; không câu "rồi sẽ ổn"; câu chưa duyệt không tới người dùng; thiếu một câu thì cả tính năng ở trạng thái rỗng.
- **AC-TR-10 — Đủ trạng thái và truy cập:** Given từng dòng trong bảng trạng thái, Then có test; riêng trình đọc màn hình thật và chữ 200% phải thử trên máy, chưa thử thì ghi chưa đạt.
- **AC-TR-11 — Cờ tắt thì như chưa có:** Given cờ tắt, Then trang `/week` giống hệt trước khi thêm, `/truyen` về Trang chủ, không request mới.

## Truyện chạm chuyện nặng

Quy tắc dưới đây là **chữ giữ chỗ, chờ duyệt (owner-release-check)**; chặn phát hành, không chặn gộp.

- Đợt này không có truyện về mất mát, bạo lực, lạm dụng, tự hại.
- Bị từ chối chỉ ở mức nhẹ: một người bận, chưa giúp được. Không có bị chia tay, bị đuổi, bị cô lập.
- Muốn thêm truyện nặng hơn thì phải có quy tắc và câu hỗ trợ được chủ dự án duyệt trước khi viết vào app. Không tự mượn câu hỗ trợ cuối bài Học cho truyện.

## Edge cases

- Người đang lo đúng chủ đề mà vẫn mở: được, vì tự chọn; có nút đóng ở mọi bước, không hỏi lại.
- Người có chuyện nặng không nằm trong bảng món trùng (ví dụ nhớ nhà): truyện không được có cảnh gợi chuyện đó; người viết soát từng câu.
- Chạm hai nút liền nhau: chỉ lần cuối có hiệu lực.
- Tải lại trang hoặc Back từ ngoài vào: về bước chọn bản, không khôi phục bản và cách.
- Máy dùng chung: rời trang là quên.

## Phụ thuộc và vùng file

- Phụ thuộc: #1460 (chữ đủ 4 bản); cờ Note Tuần cho dòng vào ở `/week`; US-28 cho Che nhanh (`apps/web/src/shared/privacy/quickHide.ts`).
- Vùng file dự kiến: `apps/web/src/features/truyen/**` (mới), một dòng đường dẫn trong `apps/web/src/app/router.tsx`, một chỗ gắn ở `apps/web/src/features/week/WeekNotePage.tsx`, `apps/api/app/domains/content/copy_registry.json`, test.

## Kiểm tra bản đồ dữ liệu (G-privacy)

| Dữ liệu | Có dùng | Ở đâu | Lưu / gửi |
|---|---|---|---|
| Bản và cách đang chọn | Có, để hiện truyện | Bộ nhớ trang đang mở | Không lưu, không gửi |
| Mood, món ba lô, lá số, chip hoàn cảnh | Không | — | Không đọc |
| Thống kê đọc truyện | Không | — | Không thêm |

Không thêm trường dữ liệu cá nhân; không đổi `/privacy`, Apple App Privacy hay Google Data Safety.

Mô hình đe dọa ngắn:

| Đe dọa | Cách chặn |
|---|---|
| Người cầm chung máy biết bạn đang lo chuyện gì | Không lưu, không đưa vào địa chỉ, Che nhanh xóa (AC-TR-07) |
| Truyện trúng chuyện đang nặng | Hiện chủ đề trước, không tự đưa (AC-TR-04, 05); vẫn còn rủi ro người đọc tự mở |
| Câu chưa duyệt lọt ra | Chỉ lấy câu đã duyệt, thiếu thì ẩn cả tính năng (AC-TR-09) |
| Phiên, quyền, bề mặt mới | Trang công khai, chỉ có chữ cố định, không nhận đầu vào, không có endpoint mới |

## Còn thiếu

- **Cần xin đồng ý, chờ chủ dự án:** nếu muốn máy tự ẩn bản trùng theo món ba lô hay mood thì đó là dùng dữ liệu cho mục đích mới. Câu đồng ý đã duyệt cho Học ("...để gợi ý bài học không?") không nói tới truyện. Bản này không làm; trong lúc chờ giữ cách A.
- Cách A không bảo đảm được người đọc không tự mở bản trùng. Mốc "không ca nào" phải đo mới biết; chưa đạt cho tới khi có số.
- Hai bản năm nhất và người lớn tuổi chưa có chữ; hai bản đã có chưa được duyệt.
- Quy tắc an toàn cho truyện chờ chủ dự án duyệt.
- Người chưa khai ngày sinh hoặc khi Note Tuần tắt thì không thấy dòng vào ở `/week`; đường vào khác (mục Chơi) chưa có, sẽ làm số người mở thấp và có thể không đủ 30 người giả.
- Gửi hoặc rủ: đợt này không có ảnh chia sẻ, nên điều 3 của luật chung chỉ còn đường "thấy được hiểu" tăng 0,2.
- Chưa có code, test màn hay số đo nào.
