# Học theo bạn: chọn bài phía app, endpoint kiểu luyện, ranh giới kho đồng ý (US-33, #1435, mức L)

Ngày: 27.12.2026. Người viết: Claude. Việc: [#1435](https://github.com/honghanh153-creator/la-lanh/issues/1435). Tài liệu yêu cầu: `docs/user-stories/US-33-hoc-theo-ban-khung-va-dong-y.md`. Trạng thái: **đề xuất**. Chưa có code. Tài liệu này không viết câu chữ đồng ý hay riêng tư nào và không bật cờ nào; câu đồng ý đã duyệt giữ nguyên, câu mới vẫn chờ chủ dự án.

## 1. Bối cảnh

Màn Học gợi ý bài theo ba thứ: lá số, tâm trạng hôm nay và chuyện người dùng chọn trong ba lô. Kế hoạch 7 tuần đã chốt hai điều: chuyện ba lô "không gửi đi", và lá số chỉ là hồ sơ đang lưu ở máy chủ, "không lưu thêm gì". Câu đồng ý và dòng `/privacy` đã được duyệt. Việc chọn nơi giữ câu trả lời đồng ý còn chờ chủ dự án (US-33, "Còn thiếu" mục 1). Có ba quyết định kiến trúc đi kèm nhau nên ghi chung một bản.

## 2. Quyết định 1: chọn bài ở phía app

| | Cách | Kết luận |
|---|---|---|
| A | Máy chủ trả cả bộ bài như nhau cho mọi người; app chọn bài theo món ba lô và mood ngay trên máy | **Chọn** |
| B | App gửi món ba lô (hoặc mood) lên, máy chủ trả đúng một bài | Loại: gửi chuyện của người dùng đi qua đường vòng; nhật ký máy chủ sẽ có "món nào mở bài nào" |
| C | App xin bài theo mã bài, máy chủ trả từng bài | Loại: mã bài mở ra chính là tín hiệu về chuyện người dùng (AC-HH-08 so hai lần dùng hai món khác nhau, danh sách request phải giống hệt) |
| D | Đặt mã bài vào địa chỉ để bài mở được bằng đường dẫn | Loại: lộ qua lịch sử trình duyệt, tiêu đề tab và nhật ký (T2) |

**Hệ quả.** Bảng khớp món với bài nằm trong gói app, phải được Codex duyệt trước khi dựng. Máy chủ không biết người dùng mở bài nào. Mỗi bài tải về cả khi không đọc: gói lớn hơn một chút (số đo thật chờ khi có bài). Không có số đo "bao nhiêu người mở bài" ở máy chủ; đây là điều chấp nhận (không thêm analytics, D8).

**Cách lùi.** Tắt `HOC_THEO_BAN_ON`: không còn mục Học, không còn dòng [Xem bài] trong ba lô; gói bài chung không đổi. Không có migration nào cần lùi.

## 3. Quyết định 2: endpoint mới chỉ trả kiểu luyện

| | Cách | Kết luận |
|---|---|---|
| A | Một endpoint đọc hồ sơ lá số của phiên hiện tại, trả kiểu luyện và căn cứ ngắn; không lưu kết quả; `Cache-Control: no-store`; công tắc máy chủ `LEARN_PERSONAL_ENABLED` (tắt sẵn) | **Chọn** |
| B | Máy khách tải dữ liệu lá số về rồi tự tính | Loại: đưa vị trí hành tinh và nhà ra máy khách, rộng hơn nhiều so với một kiểu luyện; thêm một đường mang dữ liệu sinh |
| C | Tính trước kiểu luyện rồi lưu cạnh hồ sơ | Loại: lưu thêm một dữ liệu suy ra từ lá số, trái "không lưu thêm gì"; phải thêm đường xóa và xuất |
| D | Gọi mô hình ngôn ngữ để chọn kiểu | Loại: thêm chi phí và gửi dữ liệu sinh sang dịch vụ ngoài (Q5, D8) |

**Hệ quả.** Endpoint không nhận mã người dùng hay dữ liệu sinh từ request, chỉ đọc theo phiên; phiên lạ, hết hạn hoặc công tắc tắt thì không trả gì về lá số (AC-HH-21). Cùng hồ sơ cho cùng kiểu (AC-HH-10). Không có giờ sinh thì chỉ dùng phần giữ nguyên trong cả khoảng giờ có thể sinh (AC-HH-11). Thêm một đường vào cần CSRF, giới hạn tần suất như các đường đọc khác, và không đưa kiểu luyện hay căn cứ vào nhật ký (T8). Hợp đồng công khai thêm một đường mới, tương thích với bản cũ.

**Cách lùi.** Tắt `LEARN_PERSONAL_ENABLED`: endpoint không trả gì về lá số; app chỉ còn bài chung. Gỡ hẳn endpoint không đụng dữ liệu nào vì không có gì được lưu.

## 4. Quyết định 3: ranh giới kho đồng ý (`learnConsentStore`)

Mọi chỗ đọc hay ghi câu trả lời đồng ý của Học đi qua một lớp `learnConsentStore`; không chỗ nào khác đọc câu trả lời trực tiếp.

| | Cách | Kết luận |
|---|---|---|
| A | Chỉ trong bộ nhớ trang; mở lại app thì hỏi lại | **Mặc định an toàn tới khi chủ dự án quyết** |
| B | Bản ghi đồng ý ở máy chủ như các đồng ý khác (mục đích, phiên bản, giờ đồng ý, giờ rút; có trong bản tải dữ liệu; xóa theo hồ sơ) | Đề xuất, nhưng là lưu thêm dữ liệu: chờ chủ dự án |
| C | Lưu trên máy (localStorage hay IndexedDB) | Chờ chủ dự án: lưu thêm trên máy dùng chung, phải qua Che nhanh và xóa dữ liệu |
| D | Không nhớ, hỏi lại mỗi lần mở Học | Chắc chắn nhất nhưng hỏi dồn; không chọn |

**Rút đồng ý có hiệu lực ngay ở mọi cửa sổ** (US-33 D9, AC-HH-23 đến 25), ở mọi cách lưu kể cả cách A:

- Tắt trong Mình phát một tín hiệu "đã rút" tới mọi tab cùng trình duyệt qua `BroadcastChannel`. Tín hiệu **không mang nội dung**: không bài, món, mood hay kiểu luyện.
- Tab nhận được xóa gợi ý, kiểu luyện, lựa chọn và câu trả lời đồng ý của chính nó trong tối đa 1 giây, không chờ lần chọn bài sau.
- Mỗi lần dùng dữ liệu cá nhân chụp một số thứ tự rút đồng ý lúc bắt đầu và so lại trước khi vẽ hay ghi bộ nhớ; khác thì bỏ. Request đang chờ bị hủy. Phản hồi về sau khi rút bị bỏ.
- Trình duyệt không có `BroadcastChannel`, tạo kênh bị lỗi hoặc kênh báo `messageerror`: **tắt hẳn cá nhân hóa** ở trình duyệt đó, không hỏi đồng ý, Học chỉ có bài chung. Đây là mặc định an toàn: không có gì cá nhân hóa nên không có gì phải rút. Không dùng sự kiện hiện lại hay focus làm đường dự phòng, vì hai cửa sổ đặt cạnh nhau, cả hai đang hiện, thì cửa sổ không focus không nhận sự kiện nào (Codex r2 trên #1521).
- Giới hạn: `BroadcastChannel` chỉ nối các tab cùng origin trong cùng một hồ sơ trình duyệt. Hồ sơ hay vùng chứa khác là một bản app riêng với câu trả lời riêng; tắt ở bản này không với tới bản kia. Chỉ cách B (bản ghi đồng ý ở máy chủ) phủ được trường hợp đó, qua việc máy chủ từ chối ở request kế tiếp.
- Nếu chọn cách B: máy chủ còn từ chối ở request kế tiếp dựa trên giờ rút, là lớp phụ; lưu thất bại thì coi như chưa đồng ý (AC-HH-06).

Phương án khác cho việc lan tín hiệu, đã loại: (i) chỉ để máy chủ từ chối ở lần chọn bài sau, trái "từ lúc đó Lá chỉ gợi ý bài chung" trong câu đã duyệt và không chạy khi đồng ý chỉ ở bộ nhớ trang (máy chủ không biết); (ii) ghi một khóa vào localStorage để tab khác nghe sự kiện `storage`: thêm một khóa lưu trên máy dùng chung, trái hướng "không để lại gì" (AC-HH-09).

**Hệ quả.** Đổi nơi lưu sau này chỉ sửa trong một lớp, không sửa màn hình. Tín hiệu "đã rút" không phải dữ liệu cá nhân, nhưng vẫn phải có trong bảng dữ liệu của US-33 và qua kiểm trước khi bật (AC-HH-22). Trình duyệt cũ không có `BroadcastChannel` mất tính năng gợi ý theo bạn, vẫn học được bài chung. Hai cửa sổ cần test Playwright cùng một context, gồm ca hai cửa sổ cùng hiện cạnh nhau không focus; tab bị đóng băng được che bằng ẩn-tab-thì-xóa (AC-HH-14).

**Cách lùi.** Tắt cờ web: không có câu hỏi đồng ý và không có tính năng dùng nó. Bỏ tín hiệu giữa các tab thì quay về bản chỉ xóa ở tab hiện tại, trái AC-HH-23 nên không được bỏ khi còn bật tính năng. Nếu đã chọn cách B, bản ghi đồng ý đi theo đường xóa hồ sơ và xuất dữ liệu sẵn có.

## 5. Còn chờ chủ dự án

1. Chọn cách lưu câu trả lời đồng ý (A, B, C hay D). Trong lúc chờ: A, cờ tắt.
2. Mọi câu chữ đồng ý, riêng tư, an toàn, khủng hoảng mới (dòng nói đã dùng gì, nút tắt trong Mình, câu lỗi khi lưu) vẫn là chữ giữ chỗ, chờ duyệt.

## 6. Nguồn

Kế hoạch `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (bảng Tuần 5; điều kiện bắt đầu mục 1, 2, 6, 7, 8); US-29 (ba lô); US-28 (Che nhanh); `docs/decisions/2026-12-24-bien-the-hoan-canh.md` (cùng kiểu: gói gửi chung, máy chọn). MDN: `BroadcastChannel` (chỉ cùng origin; có thể vắng ở trình duyệt cũ, nên có đường dự phòng đóng).
