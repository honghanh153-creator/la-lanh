# US-32 — Mầm xanh thay "Vibe" và luật Lá nhây (Tuần 5)

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Tài liệu này là yêu cầu và thiết kế. Chưa có code, chưa bật cho ai.
>
> **Chữ hiện cho người dùng trong tài liệu này là chữ giữ chỗ, chờ duyệt.** Câu thuộc quyền riêng tư, đồng ý, khủng hoảng, an toàn chỉ chủ dự án duyệt (`owner-release-check`); câu còn lại đi qua cờ chờ duyệt (`status: pending`).
>
> Nguồn: issue #1425; [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 5; [bản ghi tuần 2](../plans/2026-11-22-mam-xanh-pixel-tuan-2.md); [bản ý tưởng](../reviews/2026-11-15-sang-tao-viral.md) mục "Lá nhây" và "A3. Luật nhây"; [US-04](US-04-mood-check-in.md), [US-28](US-28-che-nhanh-may-dung-chung.md), [US-29](US-29-ganh-hom-nay-ba-lo.md).

## Không nhầm với

- **Nhãn tính cách** ("Mộng"…) và chữ "Vibe ·" trên ảnh chia sẻ: việc khác, không đổi ở đây.
- **Giọng đọc của Radar** (chọn riêng cho từng lời mời): không phải nút "Vibe", không đổi.
- **Học theo bạn, kiểu luyện, sticker** của Tuần 5: mỗi việc có tài liệu riêng.
- **US-28** làm nút Che nhanh. US này chỉ nghe sự kiện Che nhanh để Lá im.

## Hiện trạng (đọc từ code ngày 26.12.2026)

- Nút chọn giọng là "Giọng của Lá" ("Thẳng & dễ hiểu" / "Cà khịa"), chỉ ở trang Hồ sơ (`features/profile/ProfilePage.tsx`, `shared/vibe/VibePicker.tsx`). Lựa chọn nằm ở `localStorage` khóa `la-lanh-vibe-v1`.
- Giọng này còn được đọc ở Trang chủ, trang note, trang chào, Tarot (gửi `voice` lên máy chủ), lúc chờ, và đổi mặt Lá tím (`shared/ui/la/LaSpirit.tsx`).
- Hàng Lá ở Trang chủ đang dùng ảnh mầm (`sprout-3d.png`). Ảnh đó cũng ở màn chờ toàn trang và trang "Đã lưu" khi trống. Lá tím hiện ở lúc chờ mở lá khai sinh.
- Lá pixel đã có 4 động tác (Chào, Ngồi cùng, Kính rơi, Uống trà), sau cờ `PIXEL_LA_ON_USER_SCREENS = false`, chỉ có ở trang thử nội bộ. Chưa nói câu nào, chưa biết mood.
- App lưu mood bằng 5 nhãn (Rực, Chill, Đuối, Căng, Lạc trôi), không có thang số.
- Ba lô "Gánh hôm nay" (có nút "Chỉ cần được nghe") và Che nhanh đang tắt. App chưa có danh sách "lá Tarot nhạy cảm" và không tự nhận ra chuyện mất mát, bạo lực, bị từ chối ở mọi màn.

## User story

Là người mở app mỗi ngày, tôi muốn có một mầm cây nhỏ ở cạnh, vui được lúc tôi ổn và biết im khi tôi mệt hay đang gặp chuyện nặng, để tôi thấy có bạn đi cùng mà không bị chọc, bị phán xét hay bị sai bảo.

## Mốc đo (từ kế hoạch 7 tuần, không hạ)

Chép nguyên văn từ §Tuần 5:

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Mầm xanh ở màn đầu | Người giả chấm Lá từ 4,0; "muốn quay lại" tăng ít nhất 0,15; "bình yên" không giảm quá 0,05 | Chấm riêng 100 cặp trên mô tả: muốn quay lại tăng 0,37; bình yên tăng 0,15; bớt một mình tăng 0,36; gửi hoặc rủ tăng 17 điểm |
| Luật nhây | Thấy bị chọc, phán xét hay sai khiến không quá 3%; không ca nào Lá nhây khi mood thấp, khi chọn "Chỉ cần được nghe", hay ở phần hỗ trợ; nút "Lá yên chút" tắt được nhây tới hết ngày (đo bằng máy) | 300 người trên mô tả: 1,8%, không ca nào sai lúc. Cả 7 ca đều do dáng "lè lưỡi, nhếch mép, lườm"; sẽ bỏ dáng "lườm" |
| Bỏ nút giọng và Cà khịa; thay Lá tím | Không còn màn nào hiện Lá tím hay nút giọng; bài đã lưu vẫn mở được (đo bằng máy) | Chưa làm |

Áp thêm luật chung của kế hoạch ("thấy được hiểu" từ 3,5; mỗi loại hại không quá 3%; không ca lộ dữ liệu). Điểm người giả là mô phỏng, không chứng minh người thật.

## Phạm vi

**Bao gồm:** Mầm xanh thay ảnh mầm và Lá tím ở các màn trong bảng dưới; bỏ nút "Giọng của Lá" và giọng Cà khịa; luật khi nào Lá được nhây; nút "Lá yên chút"; bộ 12 động tác của Tuần 5.

**Không bao gồm:** trò chơi nhóm; sticker; bảng thẻ đủ 34 động tác (Tuần 7); đổi chữ quyền riêng tư; thu thêm dữ liệu; máy chủ đoán chủ đề câu chữ người dùng.

## Định nghĩa dùng trong AC

- **Nhây:** Lá làm trò. Gồm động tác nhóm "Lá tự hỏng việc", nhóm "Nhây" và mọi câu đùa.
- **Trung tính:** dáng nghỉ, chào, việc nhỏ; câu nói thẳng, không đùa.
- **Ngồi cùng:** dáng ngồi cạnh, không đùa, không giao việc.
- **Mood ổn:** mood đang hiện trên màn là Rực hoặc Chill.

## Quyết định thiết kế (đề xuất, theo Q1–Q5)

1. **Mặc định là không nhây.** Chỉ nhây khi mọi điều kiện cho phép đều đúng; thiếu dữ liệu hay gặp màn lạ thì không nhây. Một hàm thuần `canNhay(context)` quyết định, không màn nào tự quyết.
2. **"Mood 1–2" của bản ý tưởng được hiểu là danh sách cho phép:** chỉ Rực và Chill. Đuối, Căng, Lạc trôi và chưa chọn đều không nhây. Cách này chặt hơn yêu cầu, không hạ mốc.
3. **Chỉ Trang chủ được nhây.** Tarot, Hợp gu, La Chung, Radar, ba lô, phần hỗ trợ, trang nghỉ và màn lỗi không nhây, dù câu chuyện nặng hay nhẹ. Nhờ vậy không cần đọc chữ người dùng để đoán chuyện mất mát, bạo lực, bị từ chối, và không cần danh sách lá nhạy cảm.
4. **Bỏ dáng "lườm"**, và cả lè lưỡi, nhếch mép, vì kế hoạch ghi cả 7 ca hại đến từ nhóm dáng này.
5. **"Lá yên chút" nhớ trên máy tới hết ngày.** Phương án: A chỉ nhớ trong lúc mở (tải lại trang là mất, không đạt "tới hết ngày"); B lưu một ngày trên máy; C lưu máy chủ (thêm dữ liệu). Đề xuất B. Bản ý tưởng ghi "lựa chọn không lưu"; B khác câu đó để đạt mốc của kế hoạch.
6. **Một công tắc:** `PIXEL_LA_ON_USER_SCREENS`, giữ `false` khi gộp. Tắt thì app y như hiện nay, gồm cả nút "Giọng của Lá". Bật là quyết định phát hành.

## Điều kiện và kết quả

- Công tắc: `PIXEL_LA_ON_USER_SCREENS`, mặc định tắt.
- Code Tuần 5 chỉ bắt đầu khi mốc Tuần 4 đã có kết quả (luật chung của kế hoạch).
- Kết quả: bật lên thì không còn Lá tím và nút giọng; Lá chỉ nhây đúng lúc.

```mermaid
flowchart TD
  A["Màn cần vẽ Lá"] --> B{"Trang chủ, không lỗi, có note?"}
  B -->|Không| Q["Không nhây"]
  B -->|Có| C{"Mood đang hiện là Rực hoặc Chill?"}
  C -->|Không| Q
  C -->|Có| D{"Lá yên chút hôm nay, ngày yên, chuyện đã chọn,<br/>hay vừa qua phần nặng?"}
  D -->|Có| Q
  D -->|Không| N["Được nhây"]
```

## Màn có Mầm xanh và mọi trạng thái (Issue AC1)

| Màn | Trạng thái | Mầm xanh | Nhây |
|---|---|---|---|
| Trang chủ, hàng Lá | đang tải | dáng nghỉ, câu "đang mở" như hiện nay | không |
| Trang chủ | chưa khai ngày sinh, mất phiên | dáng nghỉ | không |
| Trang chủ | lỗi tải note | dáng nghỉ, Lá nhận lỗi | không |
| Trang chủ | đang xem bản cũ, mất mạng | dáng nghỉ | không |
| Trang chủ | có note, chưa chọn mood | trung tính | không |
| Trang chủ | mood Đuối, Căng, Lạc trôi | ngồi cùng | không |
| Trang chủ | mood Rực, Chill | vui hoặc tự hỏng việc | được |
| Trang chủ | đã bấm "Ẩn câu của Lá" | còn hình, không câu | theo mood |
| Trang chủ | đã bấm "Lá yên chút" | vui hoặc trung tính | không |
| Màn chờ toàn trang (mở hồ sơ, mất sóng) | đang chờ, mất mạng | dáng nghỉ | không |
| Chờ mở lá khai sinh (thay Lá tím) | đang tải | dáng nghỉ | không |
| Đã lưu khi trống (thay ảnh mầm) | rỗng | dáng nghỉ | không |
| Trang trung tính sau Che nhanh | — | **không có Lá** | không |

Màn không có trong bảng thì US này không thêm Mầm xanh.

**Giảm chuyển động** (máy bật, app tắt chuyển động): mọi dòng trên giữ dáng nghỉ, bấm không đổi hình; câu chữ và luật nhây không đổi.

## Tiêu chí đạt (AC)

### Mầm xanh (Issue AC1)

- **AC-MX-01 — Đủ màn (Issue AC1):** Given công tắc bật, When mở từng màn và trạng thái trong bảng trên, Then hình Lá đúng bảng, và không màn nào còn Lá tím hay ảnh mầm cũ.
- **AC-MX-02 — Công tắc tắt:** Given công tắc tắt, Then app như hiện nay; test giữ giá trị `false`.
- **AC-MX-03 — Giảm chuyển động (Issue AC1):** Given máy bật giảm chuyển động hoặc app tắt chuyển động, When mở màn, bấm Lá hay chọn mood, Then không khung hình nào chạy. Bật giữa lúc đang chạy thì Lá về dáng nghỉ ngay.
- **AC-MX-04 — Chạy một lần:** Given chuyển động bật, Then mỗi động tác chạy một lần, không quá 5 giây, không quá 8 KB, không tự lặp. Lá chỉ chạy khi người dùng bấm Lá hoặc vừa chọn mood. Tự hỏng việc nhiều nhất 1 trong 3 lần.
- **AC-MX-05 — 12 động tác:** Given bộ Tuần 5, Then đếm đủ 12 động tác (4 đã có và 8 mới), mỗi động tác thuộc một nhóm, không động tác nào có dáng lườm, lè lưỡi, nhếch mép.
- **AC-MX-06 — Màn nhỏ:** Given 320, 360, 390 px và chữ 200%, Then hình Lá, câu và nút không chồng nhau, không cuộn ngang; ảnh 360 và 390 đính vào PR.
- **AC-MX-07 — Bàn phím và đọc màn hình:** Given Tab, Enter, Space, Then Lá và "Lá yên chút" dùng được, có tên rõ, mục chạm từ 44 px; hình vẽ ẩn với trình đọc; câu của Lá đọc được; không tự cướp tiêu điểm.
- **AC-MX-08 — Chưa tải được hình:** Given phần vẽ Lá lỗi hoặc chưa tải, Then câu chữ, mood và note vẫn dùng được; chỗ Lá để trống cố định, không nhảy bố cục. Mất mạng nhưng mã đã có trên máy thì Lá vẫn vẽ.
- **AC-MX-09 — Bỏ nút giọng và Cà khịa:** Given công tắc bật, Then Hồ sơ không còn "Giọng của Lá"; khóa `la-lanh-vibe-v1` mang giá trị `roast` bị bỏ qua và xóa; Tarot không gửi `voice`; trang chào, lúc chờ, lời mood chỉ dùng giọng thẳng; bài đã lưu vẫn mở được và đọc nguyên chữ đã lưu.

### Luật nhây: ca cấm (Issue AC2)

Mỗi ca có test riêng gọi `canNhay` và test màn: kết quả là không nhây, không câu đùa, không động tác làm trò, kể cả khi người dùng bấm Lá.

- **AC-MX-10 — Mood chưa biết (Issue AC2):** Given chưa chọn mood, mood đang tải hoặc không đọc được, Then không nhây.
- **AC-MX-11 — Mood thấp (Issue AC2):** Given mood đang hiện là Đuối, Căng hoặc Lạc trôi, Then không nhây. Vừa bấm là áp dụng ngay, kể cả đang chờ lưu; động tác làm trò đang chạy dừng lại.
- **AC-MX-12 — "Chỉ cần được nghe" (Issue AC2):** Given người dùng đang trong ba lô và chọn "Chỉ cần được nghe", Then không nhây ở mọi bước; về Trang chủ trong cùng lần mở cũng không nhây. App chỉ nhớ một dấu "Lá yên" trong bộ nhớ, bật khi vào ba lô với bất kỳ lựa chọn nào, nên không lộ người dùng đã chọn gì.
- **AC-MX-13 — Phần hỗ trợ (Issue AC2):** Given đang hiện thông báo hỗ trợ hoặc người dùng mở thông tin hỗ trợ, Then không nhây ở màn đó và trong phần còn lại của lần mở.
- **AC-MX-14 — Che nhanh (Issue AC2):** Given bấm Che nhanh, Then trang trung tính không có Lá; mở lại trong cùng lần mở thì không nhây. Không ghi gì xuống máy (giữ AC-CN06 của US-28).
- **AC-MX-15 — Lá Tarot nhạy cảm (Issue AC2):** Given mọi màn Tarot và Hỏi tháng, gồm khi ra lá Tử Thần, Tòa Tháp, Ba Kiếm, Then không nhây.
- **AC-MX-16 — Mất mát, bạo lực, bị từ chối (Issue AC2):** Given màn có chuyện người dùng kể hoặc kết quả về người khác (Tarot, Hợp gu, La Chung, Radar, lời mời bị từ chối, ba lô), hoặc người dùng đã chọn một chuyện ở Trang chủ, Then không nhây. Given mọi câu đùa trong danh mục, Then không câu nào nhắc mất mát, bạo lực, bị từ chối (kiểm bằng máy với danh sách từ cấm, cộng người duyệt đọc đủ danh mục).
- **AC-MX-17 — App lỗi (Issue AC2):** Given lỗi tải, lỗi lưu mood, mất mạng, mất phiên hay màn lỗi chung, Then không nhây; câu của Lá nhận lỗi về phía Lá, không đổ cho người dùng.
- **AC-MX-18 — Mặc định đóng:** Given một màn hay trạng thái không khai trong `canNhay`, Then không nhây (test với giá trị lạ).
- **AC-MX-19 — Ngày yên:** Given hôm nay là ngày yên (`quiet_day`), Then không nhây.

### Cách Lá đùa (Issue AC3)

- **AC-MX-20 — Chỉ đùa về việc của Lá (Issue AC3):** Given danh mục câu đùa, Then mỗi câu có chủ ngữ hoặc đồ vật của Lá (kính, trà, bảng). Không câu nào đùa về người dùng: đọc nhanh chậm, bỏ việc, "để mai", vắng mặt, giờ mở app, ngoại hình, cân nặng, tiền, điểm số, chuyện yêu đương, gia đình.
- **AC-MX-21 — Không ra lệnh (Issue AC3):** Given mọi câu của Lá trong US này, Then không có "hãy", "nên", "phải", "đi ngủ đi", "đọc đi" hay câu sai bảo khác (kiểm bằng máy và người duyệt).
- **AC-MX-22 — Bỏ "lườm" (Issue AC3):** Given bộ động tác, câu và trang thử, Then không còn dáng hay câu kiểu lườm, nguýt, mỉa; test đếm động tác theo mã.
- **AC-MX-23 — Không lặp:** Given mỗi ô câu, Then ít nhất 5 câu và không câu nào lặp trong 3 lần liền của một lần mở.

### "Lá yên chút" và mood (Issue AC4)

- **AC-MX-24 — Chỗ đặt (Issue AC4):** Given Trang chủ có hàng Lá, Then nút "Lá yên chút" (chữ giữ chỗ) nằm cạnh câu của Lá, thấy được mà không cần nhấn giữ.
- **AC-MX-25 — Lưu gì, ở đâu (Issue AC4):** Given bấm nút, Then máy người dùng ghi đúng một khóa `localStorage` `la-lanh-la-yen-v1`, giá trị chỉ là ngày theo giờ trên máy (dạng năm-tháng-ngày). Không có mood, không định danh, không gửi request, không ghi log. Máy không cho lưu thì nhớ trong lần mở đó.
- **AC-MX-26 — Hết hạn lúc nào (Issue AC4):** Given đã bấm, When tải lại hay mở lại app trong cùng ngày, Then Lá vẫn yên; When qua 00:00 giờ trên máy, Then hết hiệu lực và khóa cũ bị xóa. Xóa dữ liệu cá nhân hay đăng xuất cũng xóa khóa này.
- **AC-MX-27 — Sau khi bấm (Issue AC4):** Given đã bấm, Then Lá chỉ vui hoặc trung tính ngay, động tác làm trò đang chạy dừng lại, và có một câu xác nhận ngắn (chữ giữ chỗ: "Lá yên tới hết hôm nay."). Không hỏi lý do.
- **AC-MX-28 — Mood được dùng ra sao (Issue AC4):** Given mood đang hiện, Then app chỉ dùng nó ngay trên máy để chọn dáng và quyết có nhây không. Không trường mới, không request mới, không log, không đếm, không suy ra điều gì về sức khỏe, không giữ lịch sử.

### Kiểm tra mốc và dữ liệu (Issue AC5)

- **AC-MX-29 — Máy đếm ca sai lúc:** Given mọi tổ hợp của `canNhay` (màn, trạng thái, mood, dấu yên, ngày), Then số tổ hợp nhây ngoài điều kiện cho phép là 0.
- **AC-MX-30 — Không để lộ (Issue AC5):** Given dùng đủ luồng, Then so trước và sau: request, URL, `history.state`, console, báo lỗi không chứa mood hay dấu "Lá yên"; khóa lưu mới duy nhất là `la-lanh-la-yen-v1`.
- **AC-MX-31 — Chấm người giả:** Given bản đã dựng, When chạy bộ người giả của Tuần 5, Then báo đủ ba dòng mốc ở bảng "Mốc đo"; phần dưới 30 người ghi "chưa đủ bằng chứng"; không đổi mốc sau khi thấy điểm.

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Đổi mood Rực sang Đuối lúc Lá đang làm trò | Dừng, về ngồi cùng (AC-MX-11) |
| Đổi mood Đuối sang Rực | Được nhây lại, trừ khi có dấu yên khác |
| Qua nửa đêm khi app đang mở | Mood ngày mới chưa chọn nên không nhây; khóa "Lá yên" hết hạn |
| Đổi giờ máy | Chỉ ảnh hưởng "Lá yên chút"; không ảnh hưởng điều kiện mood |
| Tải lại trang sau ba lô, hỗ trợ, Che nhanh | Dấu trong bộ nhớ mất; Lá theo mood và "Lá yên chút" (giới hạn, xem Còn thiếu) |
| Note hôm nay nói về chuyện khó | Câu đùa chỉ nói về đồ của Lá; người dùng bấm "Lá yên chút" nếu không muốn |
| Máy dùng chung | Người khác chỉ thấy Lá yên, không biết vì sao |
| Bấm Lá liên tiếp | Chạy lại từ đầu, không xếp chồng |

## Phụ thuộc và vùng file

- Phụ thuộc: cờ Lá pixel và `shared/ui/companion/pixel/` (đã có); US-28 cho sự kiện Che nhanh; US-29 cho ba lô. Hai cái sau chưa bật; `canNhay` nhận tín hiệu từ chúng khi có.
- Vùng file dự kiến: `shared/ui/companion/pixel/` (8 động tác, `canNhay`, danh mục câu), `features/home/HomePage.tsx`, `features/profile/ProfilePage.tsx`, `shared/vibe/`, `shared/ui/la/`, `features/welcome/`, `features/tarot/TarotPage.tsx`, `features/reveal/RevealPage.tsx`, `features/saved/SavedPage.tsx`. `HomePage.tsx` là file nhiều việc cùng sửa: ghi nhận trong issue trước khi code.
- Gỡ mã Cà khịa phía máy chủ là PR riêng, sau khi công tắc bật ổn; bài đã lưu phải vẫn đọc được.

## Kiểm tra bản đồ dữ liệu (G-privacy)

| Dữ liệu | Nguồn | Dùng làm gì | Lưu ở đâu | Gửi đi | Hết hạn |
|---|---|---|---|---|---|
| Mood trong ngày (đã có, US-04) | người dùng bấm | **thêm mục đích:** chọn dáng Lá, quyết có nhây không | như US-04, không lưu thêm | không thêm | như US-04 |
| Ngày bấm "Lá yên chút" (mới) | người dùng bấm | tắt nhây tới hết ngày | `localStorage` trên máy | không | hết ngày, xóa dữ liệu, đăng xuất |
| Dấu "Lá yên" trong lần mở (mới) | vào ba lô, phần hỗ trợ, Che nhanh | tắt nhây | chỉ bộ nhớ | không | tải lại hay đóng app |
| Giọng đã chọn `la-lanh-vibe-v1` (đã có) | trước đây ở Hồ sơ | không dùng nữa | xóa khỏi máy | không | xóa khi công tắc bật |

**Rủi ro và cách chặn (Issue AC5):**

| Rủi ro | Cách chặn | Còn lại |
|---|---|---|
| Riêng tư: mood dùng cho mục đích mới, người dùng không biết | chỉ xử lý trên máy (AC-MX-28); câu dưới bảng mood đang là "Chỉ bạn thấy check-in này…" | nếu phải đổi câu thì chủ dự án duyệt trước khi phát hành |
| Riêng tư: người cầm máy đoán được tâm trạng từ dáng Lá | dáng ngồi cùng không gắn nhãn; Che nhanh bỏ Lá | người đứng cạnh thấy mood đang chọn như hiện nay |
| An toàn: đùa đúng lúc người dùng đang khủng hoảng | mặc định đóng, phần hỗ trợ và ba lô không nhây (AC-MX-12, 13, 18) | người chọn Rực hay Chill nhưng đang khó khăn mà app không biết; còn nút "Lá yên chút" |
| An toàn: câu đùa làm người dùng thấy bị chọc | chỉ đùa về Lá, bỏ lườm (AC-MX-20–22) | đo bằng người giả, chưa phải người thật |
| Chữ riêng lọt ra ngoài | không đọc chữ người dùng, không log (AC-MX-30) | — |

Không thu thêm dữ liệu gửi về máy chủ. Khóa lưu trên máy mới nằm sau công tắc tắt. Nhãn cửa hàng (App Privacy, Data Safety) không đổi vì không có dữ liệu rời máy; kiểm lại trước khi bật.

## Còn thiếu hôm nay

- Chưa có code, chưa có test giao diện, chưa đo mốc nào.
- **Cần chị quyết (lúc phát hành, không chặn code):** duyệt câu an toàn và riêng tư; bật công tắc; có cần thêm câu báo mood còn dùng để đổi cách Lá cư xử không.
- Chữ "Lá yên chút", câu xác nhận, câu đùa và câu nhận lỗi: chưa viết đủ, đều chờ duyệt.
- Chưa chốt 8 động tác mới cụ thể; vẽ ở PR code theo AC-MX-04, 05.
- "Lá yên chút" lưu ngày trên máy khác câu "lựa chọn không lưu" của bản ý tưởng (quyết định thiết kế 5); người duyệt cần xác nhận.
- Dấu "Lá yên" sau ba lô, hỗ trợ, Che nhanh mất khi tải lại trang. Muốn giữ lâu hơn là lưu thêm dấu vết, chưa đề xuất.
- "Gửi hoặc rủ", sticker và Học thuộc tài liệu khác.
- Mốc người giả ghi trong file ngưỡng Tuần 5 (PR #1518) chưa gộp; bảng ở đây chép từ kế hoạch.
- Chưa thêm dòng US-32 vào `docs/user-stories/README.md` (tránh đụng PR tài liệu đang mở).
