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
- Kết luận kỹ thuật: **không thêm mục đích mới**; nếu sau này có chữ tuần hiển thị cho người dùng thật, câu privacy phải được duyệt riêng (chặn phát hành, không chặn merge).

## 3. Data map và khai báo store

- Data map (`docs/legal/store-privacy-data-map.md`): **không có delta**. Không thêm trường, người nhận, SDK, thời hạn lưu hay đường xuất. Bản tuần là dữ liệu suy ra từ snapshot cùng loại với Note ngày, không lưu.
- Apple App Privacy và Google Play Data Safety: **giữ nguyên** (không thêm loại dữ liệu, không chia sẻ mới, không theo dõi).
- Chính sách privacy và chữ trong app: **không đổi** vì cùng lý do.
- Điều kiện để kết luận trên còn đúng: cờ vẫn tắt; không thêm log có factor; không thêm bộ nhớ đệm phía máy chủ hay phía người dùng cho response. Test route kiểm `no-store` và payload không chứa chuỗi ngày sinh/giờ/nơi sinh/toạ độ.

## 4. Nguồn chính thức đã tra lại (đọc ngày 12.12.2026)

| Nguồn | Phạm vi đọc | Kết quả |
|---|---|---|
| Cổng thông tin văn bản của Chính phủ, Nghị định 356/2025/NĐ-CP: https://vanban.chinhphu.vn/?pageid=27160&docid=216387 và Công báo số 18 ngày 18.01.2026: https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-356-2025-nd-cp-468371.htm | **Chỉ thấy trang và đoạn trích qua công cụ tìm kiếm**, không đọc được toàn văn | Xác nhận có Nghị định 356/2025/NĐ-CP, ban hành 31.12.2025, hướng dẫn Luật Bảo vệ dữ liệu cá nhân, có hiệu lực từ 01.01.2026; có chương về đánh giá tác động |
| Luật 91/2025/QH15 (thông qua 26.06.2025, hiệu lực 01.01.2026) | Chỉ qua kết quả tìm kiếm (thuvienphapluat.vn, vcci.com.vn, sbv.gov.vn) và ghi chú đọc ở spec §1e ngày 03.12.2026 | Ngày thông qua và hiệu lực khớp với ghi chú cũ |

**Chưa kiểm chứng:** nội dung từng điều của Luật và Nghị định trên văn bản gốc (đồng ý, dữ liệu nhạy cảm, hồ sơ đánh giá tác động, thời hạn xử lý yêu cầu của chủ thể dữ liệu, xử phạt theo Nghị định 330/2026/NĐ-CP); việc một hồ sơ chiêm tinh suy ra có thuộc dữ liệu nhạy cảm hay cần hồ sơ đánh giá tác động hay không; cổng vbpl.moj.gov.vn và thuvienphapluat.vn không đọc được (lỗi mạng, 403). Kết luận ở mục 2 và 3 dựa trên việc **không có thu thập, lưu, mục đích hay người nhận mới**, không dựa trên một cách đọc điều luật cụ thể. Phần đánh giá điều luật vẫn theo quyết định hiện hành của owner (không có luật sư); còn mở nếu sau này bật cho người dùng thật.

## 5. Còn lại

- Chữ tuần là giữ chỗ chưa duyệt; chưa vào `copy_registry.json`; không bật cờ production trước khi duyệt (G9).
- Khi có web (#1115): kiểm lại lưu cục bộ/offline của bản tuần ở phía app (có thể thêm cache), vì đó là delta khác.
