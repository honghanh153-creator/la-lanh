# G8: Note Tuần API (`GET /v1/week-note`, #1114)

- Ngày ghi: 12.12.2026. Việc: #1114, PR #1135, sửa theo review vòng 1 (P1 privacy).
- Đây là bản kiểm kỹ thuật theo `docs/operations/product-development-process.md` G8 và `AGENTS.md` mục 3. **Không phải tư vấn pháp lý, không có luật sư xem, không phải lời duyệt của owner hay Codex.**
- Trạng thái endpoint: sau cờ `week_note_enabled`, mặc định TẮT (404). Không thu thêm, không lưu thêm, không bảng, không migration.

## 1. Kiểm kê xử lý dữ liệu

| Dữ liệu | Đọc | Suy ra | Lưu mới | Cache | Log | Gửi ra ngoài | Ghi chú |
|---|---|---|---|---|---|---|---|
| Phiên khách (cookie) và `owner_scope` (`profile_id`) | Có | Không | Không | Không | Không | Không | Chủ lấy từ phiên; không có tham số chọn chủ |
| Chart snapshot của chính phiên (vị trí hành tinh, mức chắc giờ sinh; với `date_only` chỉ cung Mặt Trời) | Có, trong bộ nhớ yêu cầu | Có: tập factor và khuynh hướng của 7 ngày | Không | Không (`no-store, max-age=0`) | Không | Không | Ngày, giờ, nơi sinh, toạ độ không nằm trong snapshot dùng ở đây và không có trong response (test quét payload) |
| Trời công khai (vị trí hành tinh theo ngày) | Có | Không | Không | Không | Không | Không | Tính cục bộ bằng Swiss Ephemeris, không gọi dịch vụ ngoài |
| Bản tuần (factor, khuynh hướng, chữ giữ chỗ, phiên bản) | Dựng | Có | **Không** (dựng lại tất định mỗi lần) | Không | Không | Không | Trả cho đúng chủ; là dữ liệu suy ra |
| `chart_snapshot_id` | Có | Không | Không | Không | Không | Trả lại cho chính chủ | Mã đã có sẵn, không sao chép dữ liệu sinh |
| Log | Chỉ tên bề mặt `week_note` khi lỗi | | | | Có | Không | Không id, không ngày sinh, không factor |

Giới hạn tốc độ 60/phút mỗi peer (`middleware/admission.py`) dùng địa chỉ peer đã có sẵn ở lớp đó; không thêm trường.

## 2. Mục đích và đồng ý

- Mục đích: đọc tuần cho chính người dùng, cùng mục đích với Note ngày đã có. Không dùng cho quảng cáo, không bên thứ ba, không AI ngoài.
- Đồng ý: không thu dữ liệu mới nên không có lúc thu mới cần đồng ý. Dữ liệu sinh đã được thu và đồng ý ở luồng nhập hồ sơ hiện có; endpoint chỉ đọc lại snapshot đó cho cùng mục đích. Không đổi chữ privacy hay consent cho người dùng trong PR này.
- Rút lại/xoá: không có bản tuần nào để xoá; xoá snapshot hay phiên (đường xoá có sẵn) làm tuần ngừng dựng được.
- Kết luận kỹ thuật: **không thêm mục đích mới** (đối chiếu điều luật ở mục 4); nếu sau này có chữ tuần hiển thị cho người dùng thật, câu privacy phải được duyệt riêng (chặn phát hành, không chặn merge).

## 3. Data map và khai báo store

- Data map (`docs/legal/store-privacy-data-map.md`): **không có delta**. Không thêm trường, người nhận, SDK, thời hạn lưu hay đường xuất. Bản tuần là dữ liệu suy ra từ snapshot cùng loại với Note ngày, không lưu.
- Apple App Privacy và Google Play Data Safety: **giữ nguyên** (không thêm loại dữ liệu, không chia sẻ mới, không theo dõi).
- Chính sách privacy và chữ trong app: **không đổi** vì cùng lý do.
- Điều kiện để kết luận trên còn đúng: cờ vẫn tắt; không thêm log có factor; không thêm bộ nhớ đệm phía máy chủ hay phía người dùng cho response. Test route kiểm `no-store` và payload không chứa chuỗi ngày sinh/giờ/nơi sinh/toạ độ.

## 4. Đọc nguồn chính thức theo điều (đọc ngày 12.12.2026)

Văn bản đã đọc **toàn văn** từ bản PDF đăng Công báo (không qua trang tóm tắt hay bài báo):

| Văn bản | Hiệu lực | Nguồn đọc | Đọc |
|---|---|---|---|
| Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, thông qua 26.06.2025 | Từ 01.01.2026 (Điều 38 khoản 1) | Công báo số 971+972 ngày 24.07.2025, 25 trang: https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf (trang mục: https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm) | Đủ 39 điều; đọc kỹ Điều 2, 3, 4, 9, 10, 11, 14, 18, 19, 21, 22, 30, 31, 37, 38, 39 |
| Nghị định 356/2025/NĐ-CP ngày 31.12.2025 quy định chi tiết một số điều và biện pháp thi hành Luật 91 (thay Nghị định 13/2023/NĐ-CP, Điều 42) | Từ 01.01.2026 | Công báo số 18 ngày 18.01.2026, 70 trang: https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/356signed-1768638052103952849513.pdf (trang mục: https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-356-2025-nd-cp-468371.htm) | Đủ 42 điều và phụ lục; đọc kỹ Điều 3, 4, 5, 6, 9, 10, 19, 20, 21, 41, 42 |

Chưa đọc: Nghị định 330/2026/NĐ-CP (xử phạt). Không ảnh hưởng kết luận về nghĩa vụ ở dưới, chỉ ảnh hưởng mức phạt nếu sai.

### 4.1 Áp vào luồng này

Luồng: `GET /v1/week-note` dựng bản tuần từ chart snapshot đã lưu của chính phiên (có ngày giờ nơi sinh đã mã hoá ở nơi khác; endpoint chỉ đọc vị trí hành tinh và mức chắc), sau cờ `week_note_enabled` mặc định TẮT. Không thu mới, không lưu bản tuần, không bên ngoài.

| Câu hỏi | Điều đã đọc (tóm ý) | Áp vào luồng | Kết luận |
|---|---|---|---|
| (a) Cơ sở xử lý, đồng ý, giới hạn mục đích cho một phép suy ra mới từ dữ liệu có sẵn | Luật Điều 2 khoản 6: "xử lý" gồm cả phân tích, tổng hợp, nên dựng bản tuần là xử lý. Điều 3 khoản 2: chỉ xử lý đúng phạm vi và mục đích cụ thể, rõ ràng. Điều 9 khoản 2 và 4: đồng ý chỉ có hiệu lực khi biết loại dữ liệu, mục đích, bên kiểm soát, quyền; đồng ý theo từng mục đích; im lặng không phải đồng ý. Điều 11 khoản 1: đồng ý trước khi thu thập; khoản 3: được phân tích, tổng hợp từ nguồn dữ liệu đã được phép xử lý. Nghị định Điều 6: đồng ý phải kiểm chứng được và lưu; không đặt mặc định "đồng ý" (khoản 3). Luật Điều 39 khoản 1: đồng ý đã có trước 01.01.2026 theo Nghị định 13 vẫn dùng tiếp | Không thu thập mới nên Điều 11 khoản 1 không phát sinh lần thu mới. Điều 11 khoản 3 cho phép phân tích từ dữ liệu đã được phép xử lý. Câu hỏi còn lại là Điều 3 khoản 2 và Điều 9 khoản 4: mục đích đã đồng ý khi nhập hồ sơ (`birth-profile-deep-v1`) có bao trùm "đọc theo tuần" không. Bản tuần cùng mục đích với Note ngày (đọc cho chính người dùng, không bên thứ ba, không AI ngoài) nên là mở rộng cùng mục đích, không phải mục đích mới | **Đạt khi cờ TẮT, có điều kiện trước khi bật:** đọc lại câu đồng ý/chữ privacy của hồ sơ sinh đang chạy, ghi lại trong PR bật cờ; nếu câu đó chỉ nói "ngày" mà không nói "tuần" hoặc "bản đọc", sửa chữ (đường duyệt chữ privacy) trước khi bật. Phần này chưa kiểm trong lượt này |
| (b) Hồ sơ chiêm tinh suy ra có là dữ liệu nhạy cảm không | Nghị định Điều 3: dữ liệu cơ bản gồm ngày tháng năm sinh (khoản 2), nơi sinh (khoản 4), cùng thông tin gắn với một người cụ thể (khoản 11). Điều 4 khoản 1: danh mục nhạy cảm gồm quan điểm chính trị/tôn giáo/tín ngưỡng (b), đời sống riêng tư, bí mật cá nhân (c), sức khoẻ (d), vị trí xác định qua dịch vụ định vị (h), dữ liệu theo dõi hành vi trên không gian mạng (l). Điều 4 khoản 2: dữ liệu nhạy cảm cần phân quyền, quy trình, bảo mật. Luật Điều 31 khoản 1: dữ liệu vị trí là dữ liệu xác định bằng công nghệ định vị | Ngày sinh và nơi sinh thuộc dữ liệu **cơ bản** (Điều 3). Nơi sinh/toạ độ do người dùng tự nhập, không lấy từ dịch vụ định vị, nên không là điểm (h). Bản tuần chỉ nói về xu hướng chung theo trời, không nói về sức khỏe, tôn giáo hay đời sống tình dục. Nhưng Điều 4 điểm (c) ("đời sống riêng tư, bí mật cá nhân") và điểm (b) ("tín ngưỡng") là khái niệm mở: danh mục không nêu hồ sơ chiêm tinh, và không có quy định hay hướng dẫn chính thức nào đọc thấy nói có hay không | **Cách đọc của dự án:** dữ liệu cơ bản, nhưng **xử lý như nhạy cảm** (mã hoá, owner-bind, no-store, không log, không bên ngoài), nên mức bảo vệ đã đủ theo Điều 4 khoản 2 dù phân loại sai theo hướng nào. Đây là cách đọc của người soạn, không phải kết luận của cơ quan có thẩm quyền. **Điều kiện trước khi bật:** nếu chữ tuần hiển thị câu như "bạn là người ...", "mối quan hệ của bạn ..." hay nói về tín ngưỡng, xem lại phân loại với chữ thật |
| (c) Hồ sơ đánh giá tác động / ghi nhận xử lý | Luật Điều 21 khoản 1 và 2: bên kiểm soát lập, lưu hồ sơ đánh giá tác động xử lý, gửi 01 bản chính trong 60 ngày từ ngày đầu xử lý; làm 01 lần cho suốt thời gian hoạt động, rồi cập nhật. Điều 22 khoản 1: cập nhật định kỳ 06 tháng khi có thay đổi; khoản 2: cập nhật ngay khi đổi tổ chức, người cung cấp dịch vụ bảo vệ dữ liệu, hoặc ngành nghề liên quan. Nghị định Điều 19: nội dung hồ sơ (mục đích, loại dữ liệu, sơ đồ luồng, đồng ý, lưu trữ, rủi ro); Điều 20 khoản 1 điểm a: cập nhật khi phát sinh **mục đích xử lý mới** hoặc điểm b khi đổi/phát sinh bên xử lý, bên thứ ba. Luật Điều 38 khoản 2 và 3, Nghị định Điều 41: doanh nghiệp nhỏ/khởi nghiệp được chọn không làm Điều 21, 22 trong 05 năm; hộ kinh doanh, doanh nghiệp siêu nhỏ không phải làm; **trừ** khi kinh doanh dịch vụ xử lý dữ liệu, trực tiếp xử lý dữ liệu nhạy cảm, hoặc từ khi đạt 100 nghìn chủ thể dữ liệu trở lên (tính tích luỹ) | Endpoint không thêm mục đích, bên nhận, bên xử lý hay loại dữ liệu so với Note ngày, nên không làm phát sinh điều kiện cập nhật ở Nghị định Điều 20 khoản 1. Việc Lá Lành có phải lập hồ sơ chung hay thuộc diện miễn (Điều 38, 41) phụ thuộc quy mô, hình thức pháp lý và việc dữ liệu có coi là nhạy cảm (mục b). Trạng thái hồ sơ chung của đơn vị vận hành chưa được ghi trong repo (bản nháp dòng game `docs/legal/2026-10-26-game-line-dpia.md` nói rõ chưa phải hồ sơ nộp). Người soạn không có số liệu về quy mô thật để kết luận miễn hay không | **Luồng này không kích hoạt thêm nghĩa vụ mới. Nhưng không thể ghi "đạt" cho nghĩa vụ nền:** có hay không phải có hồ sơ chung vẫn mở, ghi ở "Còn lại". Điều kiện trước khi bật cho người dùng thật: bản chung phải có dòng "bản đọc theo tuần, suy ra, không lưu" trong mô tả xử lý (nếu hồ sơ chung tồn tại hoặc bắt buộc) |
| (d) Quyền chủ thể dữ liệu, xoá | Luật Điều 4 khoản 1: biết, đồng ý/rút, xem, sửa, xoá, hạn chế, phản đối. Điều 10: rút đồng ý chỉ có hiệu lực từ lúc rút (khoản 4). Điều 14 khoản 1: xoá khi chủ thể yêu cầu hoặc xong mục đích. Nghị định Điều 5: phản hồi trong 02 ngày làm việc; rút đồng ý/hạn chế/phản đối thực hiện trong 15 ngày; xem/sửa 10 ngày; xoá 20 ngày (30 ngày nếu cần bên xử lý/bên thứ ba); gia hạn tối đa một lần | Bản tuần không lưu nên không có bản để xoá; xoá snapshot hay phiên (đường xoá có sẵn) làm tuần không dựng được nữa, và response `no-store` không để lại bản ở máy chủ hay trung gian. Rút đồng ý: tuần là đọc theo yêu cầu, sau khi rút thì snapshot bị xoá/ngừng dùng thì endpoint trả lỗi, không có bản giữ lại. Không có đường xuất hay chia sẻ mới | **Đạt khi cờ TẮT; đạt bằng cấu trúc khi bật** nếu quy trình xoá/rút hiện có đúng với thời hạn Điều 5 Nghị định. Thời hạn 02/15/20 ngày của quy trình hiện có chưa được đối chiếu trong lượt này (việc của luồng xoá hồ sơ, không thuộc #1114) |
| (e) AI / dữ liệu lớn | Luật Điều 30; Nghị định Điều 9 (dữ liệu lớn: quy mô lớn, liên tục, nhiều nguồn, phân tích hành vi, dự đoán xu hướng, phân loại người dùng) | Bản tuần dựng tất định bằng quy tắc và trời công khai, không mô hình học, không tích hợp nhiều nguồn, không phân loại hay chấm điểm người dùng | Không áp dụng |

### 4.2 Trạng thái G8 của PR này

- **Không đạt phần "đã kiểm xong để bật cho người dùng thật".** Đã đủ để **merge sau cờ TẮT**, vì endpoint không thu, không lưu, không thêm mục đích hay bên nhận.
- Điều kiện trước khi bật cờ (ghi vào PR bật cờ, kèm bằng chứng):
  1. Đọc câu đồng ý và chữ privacy của hồ sơ sinh đang chạy; xác nhận bao trùm bản đọc theo tuần, hoặc sửa chữ qua đường duyệt chữ privacy.
  2. Chữ tuần thật không nói điều thuộc Điều 4 khoản 1 (b), (c), (d); nếu có thì xem lại phân loại.
  3. Quy trình rút đồng ý/xoá hiện có đúng thời hạn Nghị định Điều 5.
  4. Hồ sơ đánh giá tác động chung (nếu bắt buộc) có dòng mô tả bản tuần.
- Cách đọc ở (b) và việc có thuộc diện miễn hồ sơ ở (c) là của người soạn dựa trên văn bản gốc, **chưa được cơ quan có thẩm quyền xác nhận** và theo quyết định hiện hành của owner không có luật sư xem. Codex review là lớp kiểm tiếp theo.

## 5. Còn lại

- G8 chưa phải "đạt để bật": xem 4 điều kiện ở mục 4.2. Hồ sơ đánh giá tác động chung của đơn vị vận hành: trạng thái chưa ghi trong repo.
- Chữ tuần là giữ chỗ chưa duyệt; chưa vào `copy_registry.json`; không bật cờ production trước khi duyệt (G9).
- Khi có web (#1115): kiểm lại lưu cục bộ/offline của bản tuần ở phía app (có thể thêm cache), vì đó là delta khác.
