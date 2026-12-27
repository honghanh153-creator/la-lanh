# G8: máy nhớ câu của Lá và header `X-La-Line-Memory` (W1, #626)

- Ngày ghi: 25.12.2026. Việc: #626, PR #1396, bổ sung theo review auto-1 của Codex (P1 privacy).
- Đây là bản kiểm kỹ thuật theo `docs/operations/product-development-process.md` G7, G8 và `AGENTS.md`. **Không phải tư vấn pháp lý, không có luật sư xem, không phải lời duyệt của owner hay Codex.**
- Trạng thái: sau cài đặt `LA_LANH_DAILY_LA_LINE_MEMORY`, mặc định TẮT. Khi tắt, API không nêu mã câu, máy không nhớ gì và không gửi header.
- **Kết luận: đủ để merge khi cài đặt tắt. Chưa đủ để bật.** Sáu việc phải xong trước khi bật nằm ở mục 6.

## 1. Trước và sau

| | Trước PR / cài đặt tắt | Khi bật |
|---|---|---|
| Trên máy | Không ghi gì về câu của Lá | `localStorage` `la-lanh-la-line-memory-v2`: mỗi chủ đề một mã cặp câu, ngày của thẻ, mã bản đọc; tối đa 64 chủ đề, gắn với phiên hiện tại |
| Gửi lên API | Không | Header `X-La-Line-Memory` với cặp `chủ đề=mã cặp`, tối đa 2.048 byte, chỉ trong yêu cầu thẻ ngày và yêu cầu một góc đọc. Không gửi ngày hay mã bản đọc |
| API trả về | Không có `la_line` | `la_line`: chủ đề và mã cặp của thẻ |
| Máy chủ lưu | Không có mã cặp | Mã cặp của câu được chọn (`companion_pair`) trong bản đọc đã mã hoá, sống và xoá cùng thẻ |
| Người nhận khác | Không | Không |

## 2. Kiểm kê dữ liệu

| Dữ liệu | Thu / suy ra | Gửi | Lưu | Log | Chia sẻ | Thời hạn và cách xoá |
|---|---|---|---|---|---|---|
| Mã cặp câu đã hiện theo chủ đề | Suy ra từ thẻ đã hiện trên màn hình | API của Lá Lành, trong một yêu cầu | Trên máy | App: không. Proxy: xem mục 5 | Không | Hết khi "Xoá lịch sử", xoá hồ sơ, đăng xuất, đổi phiên |
| Ngày của thẻ và mã bản đọc đi kèm | Có sẵn trên thẻ | Không | Trên máy | Không | Không | Như trên |
| Mã cặp của câu được chọn | Suy ra từ header và kho câu | Trả lại cho chính người đó | Máy chủ, trong bản đọc mã hoá | Không | Không; bản lưu bỏ trường `la_line` | Cùng thẻ |
| Số lần đã xoá trí nhớ (`…-memory-clears-v1`) | Đếm | Không | Trên máy | Không | Không | Ở lại sau khi xoá; chỉ là một con số, để yêu cầu cũ không ghi lại điều vừa xoá |

Không có chữ người dùng viết, ngày giờ nơi sinh, mood hay mã thiết bị trong các dữ liệu trên. Nhưng header đi cùng cookie phiên, và danh sách chủ đề cho biết gần đây người đó đọc về chuyện gì. Vì vậy đây là **dữ liệu cá nhân**, không phải dữ liệu ẩn danh.

## 3. Mục đích, đồng ý, quyền

- Mục đích duy nhất: để Lá không nói lại đúng câu lần trước. Không quảng cáo, không đo lường, không gửi mô hình ngoài.
- Câu báo cho người dùng: `privacy.la-line-device-memory`, owner duyệt 19.11.2026, hiện trên trang đồng ý và trang Quyền riêng tư.
- Câu đó nói Lá ghi nhớ câu đã nói và để làm gì. Câu đó **không** nói trí nhớ nằm trên máy, được gửi kèm yêu cầu, hay xoá bằng "Xoá lịch sử". Đổi câu là việc của owner, PR này không đổi.
- Người đã đồng ý trước khi có câu này sẽ không gặp lại trang đồng ý, vì PR không đổi phiên bản đồng ý. Họ chỉ thấy câu nếu tự mở trang Quyền riêng tư.
- Không có nút tắt riêng. Cách dừng hiện có là "Xoá lịch sử", nhưng thẻ sau lại bắt đầu nhớ.

## 4. Nguồn chính thức

### 4.1 Đã đọc tới đâu

| Nguồn | Đọc trong lượt này |
|---|---|
| [Apple, App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) | Phần thu thập, loại dữ liệu, mục đích; bản chụp ngày 23.12.2026 |
| [Google Play, Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) | Phần thu thập, xử lý tức thời, loại và mục đích; bản chụp ngày 24.12.2026 |
| [Google Play, User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) | Phần dùng dữ liệu, công bố nổi bật, chính sách quyền riêng tư; bản chụp ngày 20.12.2026 |
| Luật 91/2025/QH15: [trang Công báo](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm), [PDF](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf) | Điều 3 (2, 3), 9 (2, 3, 4), 11 (1, 3), 14 (1), 22 (1); bản chụp ngày 24.12.2026. Trang Công báo không liệt kê văn bản sửa đổi hay thay thế nào |
| Nghị định 356/2025/NĐ-CP: [PDF Công báo](https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/356signed-1768638052103952849513.pdf) | Điều 4 (1, 2), 6; Điều 20 (1) và 41 chỉ đọc phần đầu mỗi khoản; bản chụp ngày 24.12.2026 |

Các nguồn trên được đọc qua công cụ trích đoạn, **không đọc toàn văn** trong lượt này. Phần đọc toàn văn hai văn bản luật là của lượt 12.12.2026 (`docs/legal/2026-12-12-week-note-api-g8-review.md`, mục 4); chỗ nào dựa vào lượt đó được ghi rõ. Chưa tìm riêng văn bản sửa đổi Nghị định 356.

### 4.2 Khai báo cửa hàng ứng dụng

- **Header.** Apple coi là "collect" khi dữ liệu rời máy và truy cập được lâu hơn mức cần để phục vụ yêu cầu. API đọc header rồi bỏ, nên header không thuộc diện phải khai với Apple, **miễn là không lớp nào ghi nó vào log** (mục 5). Google coi việc gửi khỏi máy là thu thập; dữ liệu chỉ nằm trong bộ nhớ để phục vụ yêu cầu vẫn phải ghi trong biểu mẫu là xử lý tức thời, dù không hiện trên trang ứng dụng.
- **Mã cặp trong thẻ.** Apple yêu cầu xét riêng dữ liệu suy ra. Mã này được lưu cùng thẻ, nên tính là thu thập.
- **Trí nhớ trên máy.** Không rời máy ngoài header, nên không khai thêm.

Dòng đề xuất khi bật, chưa điền vào biểu mẫu nào:

| Cửa hàng | Loại | Gắn với người dùng | Theo dõi | Mục đích |
|---|---|---|---|---|
| Apple | Product Interaction | Có | Không | App Functionality, Product Personalization |
| Google Play | App activity, App interactions | Thu thập, không chia sẻ. Bắt buộc: không có nút tắt riêng | Không | App functionality, Personalization |

Hiện hai bảng trong data map chỉ ghi "App Functionality" cho loại này, nên khi bật phải thêm mục đích cá nhân hoá. Chính sách quyền riêng tư công khai cũng cần một câu về trí nhớ này, vì Google yêu cầu chính sách nói rõ việc truy cập, thu thập, dùng, lưu và xoá.

### 4.3 Luật và nghị định

| Câu hỏi | Điều đã đọc | Áp vào luồng này | Kết luận |
|---|---|---|---|
| Mục đích có rõ và đủ hẹp | Luật Điều 3 khoản 2: đúng phạm vi, mục đích cụ thể, rõ ràng | Một mục đích. Header chỉ có mã, không có ngày hay mã bản đọc | Đạt |
| Đồng ý | Luật Điều 9 khoản 2 đến 4: biết loại dữ liệu và mục đích, thể hiện rõ, theo từng mục đích, im lặng không phải đồng ý. Điều 11 khoản 1: đồng ý trước khi thu thập. Nghị định Điều 6: kiểm chứng được, không mặc định đồng ý | Người mới thấy câu báo ở trang đồng ý. Người cũ chưa được báo. Chưa quyết đây là phần của mục đích đọc hằng ngày hay là mục đích mới | **Mở.** Phải quyết trước khi bật |
| Có phải dữ liệu nhạy cảm | Nghị định Điều 4 khoản 1 điểm l: "Dữ liệu theo dõi hành vi, hoạt động sử dụng dịch vụ viễn thông, mạng xã hội, dịch vụ truyền thông trực tuyến và các dịch vụ khác trên không gian mạng"; điểm c: đời sống riêng tư. Điều 6 khoản 4: nếu nhạy cảm, phải báo cho người dùng rằng dữ liệu là nhạy cảm | Ghi nhớ câu đã đọc theo chủ đề có thể rơi vào điểm l. Văn bản không nêu trường hợp này | **Mở.** Cách làm thận trọng là xử lý như dữ liệu nhạy cảm; khi đó câu báo hiện tại còn thiếu phần Điều 6 khoản 4 |
| Lưu bao lâu, xoá thế nào | Luật Điều 3 khoản 3, Điều 14 khoản 1 | Xoá cùng lịch sử, hồ sơ và phiên. Lỗi yêu cầu cũ ghi lại sau khi xoá đã sửa, có test | Đạt khi test trên CI đạt |
| Hồ sơ đánh giá tác động | Luật Điều 22 khoản 1; Nghị định Điều 20 khoản 1 điểm a: cập nhật khi có mục đích xử lý mới. Điều 41: có diện được chọn không làm hoặc không phải làm; theo lượt đọc 12.12, diện này có ngoại lệ khi trực tiếp xử lý dữ liệu nhạy cảm | Repo chưa ghi trạng thái hồ sơ chung của đơn vị vận hành | **Mở,** phụ thuộc hai dòng trên |

## 5. Mô hình đe doạ ngắn (G7)

| Tình huống | Hệ quả | Cách chặn | Còn lại |
|---|---|---|---|
| Câu trả lời của yêu cầu gửi trước khi xoá về sau khi đã xoá, kể cả khi trang tải lại thẻ ở giữa | Trí nhớ vừa xoá sống lại | Quyền ghi đi theo từng câu trả lời; số lần xoá dùng chung giữa các tab. Test hai yêu cầu chồng nhau | Không |
| Header giả, quá dài, sai dạng | Chọn câu khác, tốn xử lý | Tối đa 2.048 byte, chỉ nhận mã có trong danh mục, sai thì bỏ cả header | Người gửi chỉ đổi được câu của chính họ |
| Máy dùng chung | Người sau mở công cụ trình duyệt thấy mã chủ đề | Gắn với phiên; xoá khi đăng xuất hoặc đổi phiên | Cùng phiên chưa đăng xuất thì vẫn đọc được, như các dữ liệu khác trên máy |
| Header nằm trong log | Danh sách chủ đề ở lại máy chủ | API chạy với `--no-access-log`; code không ghi header; Caddy không bật access log | **Caddy vẫn ghi log lỗi.** Theo [trao đổi trên diễn đàn Caddy](https://caddy.community/t/stop-logging-error-http-log-error/21027), dòng lỗi `http.log.error` có kèm header của yêu cầu dù không cấu hình log. Mặc định Caddy chỉ che Cookie và Authorization ([tài liệu](https://caddyserver.com/docs/caddyfile/directives/log)). Log container giữ tối đa 3 tệp 10 MB. Chưa thử trên máy chủ thật |
| Bật rồi phải lùi | Bản cũ không mở được thẻ v5 | Tắt cài đặt, không lùi quá bản đọc được v5 | Theo runbook phát hành |

## 6. Việc phải xong trước khi bật

1. Lọc header `X-La-Line-Memory` khỏi log của Caddy, rồi gây một lỗi proxy trên staging để xem log thật.
2. Owner quyết cách báo cho người đã đồng ý từ trước, và việc này thuộc mục đích đọc hằng ngày hay là mục đích mới.
3. Owner quyết có xử lý như dữ liệu nhạy cảm không. Nếu có, câu báo phải nói điều đó, qua đường duyệt chữ quyền riêng tư.
4. Cập nhật chính sách quyền riêng tư công khai và biểu mẫu Apple, Google theo mục 4.2, đọc lại nguồn vào ngày điền.
5. Hồ sơ đánh giá tác động chung, nếu bắt buộc, có dòng mô tả trí nhớ này.
6. Owner đồng ý bật, bằng lời riêng cho việc bật.

Không việc nào ở trên được coi là xong nhờ merge PR này.
