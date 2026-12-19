# Quyết định: Gánh hôm nay (ba lô) chạy trên máy, tắt sẵn, không ô gõ

Ngày: 19.12.2026. Chốt do Claude theo lệnh chị 19.12.2026 (bảng kiểm Q1–Q5 của `docs/operations/decision-checklist.md`). Mức: **L** (tính năng mới, có dữ liệu hoàn cảnh sống nhạy cảm, có phần ghim chờ quyết định lưu trữ).

US và AC: [US-27](../user-stories/US-27-ganh-hom-nay-ba-lo.md). Kế hoạch: `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` §Tuần 4 và §Sau tuần 4. Ý gốc: `docs/reviews/2026-11-15-sang-tao-viral.md` mục S1, S12.

## Bối cảnh

Kế hoạch 7 tuần đặt "Gánh hôm nay" là việc nền không được cắt: hơn một nửa người giả dùng, chấm 3,77. Người dùng chọn bằng nút điều đang nặng, Lá đáp đúng điều đã chọn. Dữ liệu là hoàn cảnh sống (tiền, nhà, chuyện chưa dám nói), nên rủi ro chính là: lộ cho người đứng cạnh, lưu ngoài ý muốn, và bị hiểu là Lá chẩn đoán hay hứa hẹn.

Đã có trong repo: khuôn công tắc hằng số tắt sẵn (`features/home/situation/flag.ts` #706, `features/home/money/flag.ts` #712); khuôn bộ nhớ trên máy có xóa theo sự kiện (`shared/storage/situationMemory`, #707); sự kiện `PERSONAL_DATA_CLEARED_EVENT`; `CrisisNotice` cho chữ hỗ trợ đã duyệt; kho câu `copy_registry.json` có cờ `pending`.

## Các lựa chọn đã cân nhắc

| | A. Dựng hoàn toàn trên máy, hàm thuần, kho câu cố định | B. Máy chủ ghép lời đáp từ lựa chọn gửi lên | C. Máy chủ giữ cả kho câu, máy chỉ tải kho |
|---|---|---|---|
| Lựa chọn rời máy | Không | **Có** (mức nặng, món) | Không |
| Hợp "xử lý trên máy, không gửi đi" của kế hoạch | Có | **Không** | Có |
| Chi phí | Không | Hạ tầng và log phải bảo vệ | Thêm API, thêm chỗ lệch phiên bản |
| Đo được "không rời máy" | Dễ (không có request) | Khó | Vừa |
| Kiểm toàn bộ tổ hợp | Test duyệt hết tổ hợp | Cần dựng bộ test chạm máy chủ | Như A cộng contract |
| Rủi ro | Kho câu nằm trong bản web | Rủi ro riêng tư cao nhất | Thêm bề mặt, ít lợi |

**Chọn A.** Chỉ A đáp đúng cam kết "không lưu, không gửi lên máy chủ, không vào nhật ký, báo lỗi, link, bộ nhớ đệm hay ảnh" mà không cần dịch vụ mới (Q3, Q5 "không"). B bị loại vì lựa chọn của người dùng rời máy. C thêm bề mặt mà không thêm lợi.

Quyết định phụ:

- **Không ô gõ (D2).** Kế hoạch xây ba lô bằng nút. Không có chữ tự do thì không có chuyện kiểm câu nguy hiểm khi gõ; đổi lại phải có dòng hỗ trợ cố định ở mọi bước (AC-B21). Có ô gõ trong tương lai thì phải gắn lớp an toàn và viết lại US.
- **State trong bộ nhớ trang, xóa theo sự kiện (D3).** Nguồn: [web.dev, Back/forward cache](https://web.dev/articles/bfcache) cho biết bộ nhớ đệm quay lui giữ ảnh chụp bộ nhớ JavaScript, và `pageshow` có `persisted` cho biết trang được khôi phục. Vì vậy xóa lựa chọn khi `pagehide`, khi ẩn tab và khi `pageshow` có `persisted = true`.
- **Mục chạm 44 px.** WCAG 2.2 SC 2.5.8 đặt mức tối thiểu AA là 24×24 px CSS ([W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/understanding/target-size-minimum.html)); repo giữ 44 px.
- **Ghim (D8).** Dựng tắt sẵn bằng lớp `pinStore` có hai chỗ cắm (máy / máy chủ). Chưa có quyết định của chị thì mặc định là không lưu. Đây là R2 loại 4 (bật thu dữ liệu cá nhân mới) và loại 3 (câu đồng ý).

## Quyết định

Làm theo A. Luồng và lời đáp chạy hoàn toàn trên máy; công tắc `GANH_HOM_NAY_ON = false` và `GHIM_BA_LO_ON = false` là hai hằng số có test giữ nguyên. Không API mới, không bảng mới, không khóa lưu mới (khi chưa ghim).

## Hệ quả

- Kho câu nằm trong bản web (mọi người xem được, chỉ có câu chung đã duyệt, không có dữ liệu người dùng).
- Tuần 5 ("8 bài khớp ba lô", "Học theo bạn") đọc **mã món** của ba lô; mã món là hợp đồng.
- Đo tỉ lệ mở trên người thật chưa làm được mà không thêm dữ liệu; chỉ đo người giả, ghi "chưa xác nhận trên người thật" (câu mở của chị, như tab Tuần).
- Câu nhóm `crisis`, `privacy`, `consent` chặn **phát hành**, không chặn merge (R2). Việc bật là quyết định phát hành (R12).

## Cách hoàn tác

Công tắc là hằng số: đặt `false` (đã là `false`) thì không còn thẻ, route hay request. Bỏ thư mục `features/ganh-hom-nay` và các mục `web.backpack.*` trong kho câu là gỡ sạch. Không migration, không dữ liệu trên máy chủ, không dữ liệu trên máy khi ghim tắt.

## Rủi ro còn lại

- Người đứng cạnh nhìn màn hình: giảm bằng AC-B07 (món chỉ là hình), Che nhanh (AC-B29), ảnh mặc định chung (AC-B31); không loại hết.
- Lời đáp bị đọc như lời khuyên y khoa hay hứa hẹn: giảm bằng AC-B16, AC-B20 và kiểm toàn bộ tổ hợp (AC-B11); Codex duyệt lằn ranh đỏ.
- Phần ghim chưa đạt mốc lo riêng tư trên người giả (10% so với 3%): vì vậy tắt sẵn; không bật khi chưa có quyết định của chị.

## Nguồn đã đối chiếu

- Kế hoạch 7 tuần, mô tả ý S1, S12 và sổ góp ý (trong repo).
- [W3C WCAG 2.2, Understanding SC 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/understanding/target-size-minimum.html).
- [web.dev, Back/forward cache](https://web.dev/articles/bfcache).
- Chưa tìm được trang W3C Understanding 2.3.3 (Animation from Interactions) trong lượt tìm này; AC-B33 dựa vào tùy chọn giảm chuyển động của hệ điều hành và khuôn sẵn có của repo, sẽ đối chiếu lại khi làm giao diện.
