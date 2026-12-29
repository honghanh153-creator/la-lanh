# Hợp đồng Note Tuần

- Việc: #1113 (mức M, chỉ tài liệu; [comment Plan so phương án](https://github.com/honghanh153-creator/la-lanh/issues/1113#issuecomment-7609747114)). Task kế: #1114 (API, L), #1115 (web, M).
- Câu chuyện người dùng và AC: [US-26](../user-stories/US-26-doc-note-tuan.md). Ma trận kiểm: [la-lanh-week-day-consistency-matrix.md](la-lanh-week-day-consistency-matrix.md).
- Trạng thái: **API đã dựng sau cờ `week_note_enabled` (mặc định TẮT); màn web đã gộp ở #1153 (cập nhật 26.12.2026); chưa đo người thật.** Quyết định của #1114 (plan: https://github.com/honghanh153-creator/la-lanh/issues/1114#issuecomment-7609791408): **dựng lại tất định, không lưu bản tuần** (§3.2, §9 câu 2); đổi phiên bản giữa tuần chỉ có hiệu lực từ thứ Hai (§6.1, §9 câu 3). Route `GET /v1/week-note`, không tham số; code ở `apps/api/app/domains/readings/week_note.py` và `.../routes/week_note.py`. Chữ trong bản tuần là **pending**, chưa duyệt.
- Không mở hướng sản phẩm ngoài [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 3. Mục nào cần thêm so với Plan được ghi ở §9, không tự quyết.

Hợp đồng này **dùng lại** những gì Note ngày đã có (múi giờ, snapshot, phiên bản, replay, độ chắc). Chỗ nào chưa chắc code hiện tại làm đúng, hợp đồng ghi "kiểm lại khi làm #1114" thay vì khẳng định.

## 1. Mục tiêu và giới hạn

- Một hướng đọc cho **tuần hiện tại**, dựa trên đúng chart snapshot của người đọc, không mâu thuẫn Note ngày trong tuần.
- Không dự đoán sự kiện, không đổi độ chắc để có đủ chữ, không thêm dữ liệu cá nhân hay lịch sử để xoay nội dung.
- Không phải Recap Radar (US-18, DEFERRED). Hai thứ không dùng chung bảng, route hay copy.

## 2. Tuần và ngày theo múi giờ

| Khái niệm | Định nghĩa |
|---|---|
| Múi giờ | `MVP_TIMEZONE = "Asia/Ho_Chi_Minh"`, cùng hằng số Note ngày đang dùng (`apps/api/app/domains/readings/application.py`). Không có giờ mùa hè ở múi giờ này nên mọi tuần dài đúng 7 ngày lịch. |
| Ngày | `local_date` = ngày dân sự theo múi giờ trên, tính ở máy chủ. |
| Tuần | 7 ngày liên tiếp từ **thứ Hai** đến **Chủ nhật**. Cửa sổ tính trời: thứ Hai 00:00 đến Chủ nhật 24:00 giờ địa phương, đổi sang UTC để tính. |
| `week_start` | `local_date` của thứ Hai. Là định danh của tuần. |
| `week_index` | `(week_start − 2026-01-05) / 7`, 2026-01-05 là thứ Hai đầu tiên của năm 2026. Dùng cho test và lịch nội dung; không lưu cùng người dùng. |
| Tuần vắt tháng/năm | Vẫn một tuần; `week_start` có thể thuộc tháng/năm trước. Có ca riêng trong ma trận. |
| Ranh giới 00:00 | Request nhận lúc 00:00:00 thứ Hai giờ VN thuộc tuần mới. Request lúc 23:59:59 Chủ nhật thuộc tuần cũ. Test bằng đồng hồ giả, không bằng thời gian thật. |
| Đổi múi giờ sau này | Giống US-21: nếu đổi sang múi giờ của người dùng thì phải nâng phiên bản catalog và ghi rõ trong phát hành. Ngoài phạm vi hợp đồng này. |

Giờ thiết bị sai không đổi tuần: máy chủ là nguồn chuẩn, client chỉ xem trước nhãn.

## 3. Snapshot, factor, phiên bản và replay

### 3.1 Danh tính của một bản tuần

Một bản tuần được định danh bởi bộ:

`(owner_scope, week_start, chart_snapshot_id, rules_version, knowledge_version, renderer_version, content_version, week_catalog_version, config)`

- `owner_scope` và `chart_snapshot_id`: giống Note ngày (owner-bind, snapshot hoạt động của chủ sở hữu).
- `rules_version`, `knowledge_version`, `renderer_version`, `content_version`: bốn phiên bản đã có trên bản đọc hiện tại (US-03 AC19). Hợp đồng không đặt tên mới cho chúng.
- `week_catalog_version`: phiên bản mới, đứng riêng cho thư viện câu và lịch của tuần. Đổi nội dung tuần thì nâng số này, bản đã phục vụ không đổi.
- `config`: hệ đọc và cách tính của US-07 (`Western Tropical`/`Jyotish Sidereal`, `Khuyên dùng`/`Tùy chỉnh`). Mỗi tổ hợp là một snapshot riêng, client không đổi nhãn trên cùng dữ liệu.

### 3.2 Replay

Cùng bộ định danh ở §3.1 thì ra **đúng cùng nội dung và cùng `factor_ref`**, kể cả sau cache miss hoặc khởi động lại máy chủ. Hai cách đạt được. #1114 đã chọn dựng lại tất định, không lưu bản đọc (quyết định ngày 12.12.2026: [note-tuan-dung-lai-tat-dinh](../decisions/2026-12-12-note-tuan-dung-lai-tat-dinh.md)):

- **Dựng lại tất định** từ bộ định danh (không cần lưu bản đọc), hoặc
- **Lưu bản đọc** bằng đúng cơ chế snapshot và thời hạn lưu của Note ngày (không dài hơn).

Cả hai cách đều cấm lưu thêm bảng "lịch sử các tuần đã đọc". Nếu cần lưu bản thì thời hạn không vượt thời hạn Note ngày và đi qua đường xoá dữ liệu có sẵn.

### 3.3 Factor

- Factor của tuần là các yếu tố tính được trong cửa sổ §2: vị trí hành tinh bền trong tuần, ingress, vòng nghịch hành, và góc chiếu của trời trong tuần lên lá số (`transit_version` đã có).
- Mỗi nhận định trong bản tuần mang `factor_ref` trỏ về một factor thật. Không có factor thì không có câu (US-03 AC19, AC18).
- Factor cho tuần được **chọn từ cùng tập factor mà Note ngày của 7 ngày đó có thể dùng**, theo cùng bộ lọc độ chắc. Đây là cách chống mâu thuẫn từ gốc: tuần không có factor nào mà ngày không thể thấy. Chiều ngược lại **không** bị cấm: ngày được dùng factor ngắn hạn (vài giờ đến một ngày) mà tuần không lấy làm nhận định chính, vì tuần và ngày có thang thời gian khác nhau. Điều bị cấm là ngày khẳng định một factor mà tuần đã loại vì **độ chắc dữ kiện sinh** (§4), hoặc nói ngược khuynh hướng với tuần cho cùng factor (C2).
- Các sự kiện trời ngắn hơn một tuần (vài giờ) không được tuần nhận làm nhận định chính. Việc tuần bỏ qua một factor chỉ vì nó ngắn hơn một tuần **không** làm ngày dùng factor đó thành mâu thuẫn.

### 3.4 Quan hệ với Note ngày

| | Note ngày | Note Tuần |
|---|---|---|
| Đơn vị | `note_date` | `week_start` |
| Tạo từ | chart snapshot + ngày | cùng chart snapshot + tuần |
| Seed | `HMAC(K[v], owner_scope ‖ "daily" ‖ catalog_version)` | `HMAC(K[v], owner_scope ‖ "week" ‖ week_catalog_version)` (chuỗi riêng; không chung seed với ngày) |
| Quyền quyết | Quyết định hướng của **ngày** | Quyết định hướng của **tuần**, **không** được điều khiển câu Note ngày |
| Chiều phụ thuộc | Không đọc bản tuần | Đọc **luật và factor** của ngày, không đọc nội dung đã sinh của ngày |

Hai chiều chặn: Note ngày không phụ thuộc bản tuần để sinh (không đổi hành vi Daily đang chạy); bản tuần không tra cứu Note ngày đã sinh của người dùng (không cần lịch sử). Tính nhất quán đến từ chung factor và chung luật độ chắc, rồi được **kiểm bằng ma trận**, không dựa vào việc ngày tra tuần.

> Kiểm lại khi làm #1114: có đúng một nơi trả lời "tập factor ngày D được phép dùng" để cả hai bên gọi chung không. Nếu chưa có thì tách ra một hàm dùng chung, không sao chép logic.
>
> Kết quả kiểm (#1114, sửa theo review vòng 1): trước đó **chưa có** nơi trả lời chung. Nay `day_factor_keys` trong `week_note.py` lấy eligibility từ đúng `ReadingPlanner` mà Daily dùng (`daily_transit_pool`, `daily_natal_placements`) và từ `local_day_sky_contacts` dùng chung với `application.py`; tuần không tự quyết lại. Daily **không đổi hành vi** (hai hàm công khai mới chỉ bọc các hàm đã có; test Daily cũ giữ nguyên). Ma trận so qua nguồn này; **chưa** so toàn đường Daily đã phục vụ (renderer, fallback, bản đã lưu). Quyết định kiến trúc: [docs/decisions/2026-12-12-note-tuan-dung-lai-tat-dinh.md](../decisions/2026-12-12-note-tuan-dung-lai-tat-dinh.md). Kiểm G8: [docs/legal/2026-12-12-week-note-api-g8-review.md](../legal/2026-12-12-week-note-api-g8-review.md).

## 4. Mức chắc

### 4.1 Ánh xạ

| Nhãn Note Tuần | Độ chắc giờ sinh đã có (`TimePrecision`) | Chế độ tính (`astro-engine-spec`) | Được dùng | Cấm |
|---|---|---|---|---|
| `exact` | `exact` | `exact` | Hành tinh, góc chiếu, nhà, cung mọc (nếu snapshot có) | Nói chắc quá phần dữ kiện thật |
| `approx` | `approximate` | `time_window` | Chỉ yếu tố bền trong cả khoảng giờ | Nhà và góc mọc nói như chắc |
| `date_only` | `unknown` | `date_only` | Chỉ vị trí bền theo ngày sinh | Mặt Trăng, cung mọc, nhà, góc (US-21 AC08) |

Chú ý chữ: trong code đang là `approximate`/`unknown`; trong tài liệu engine là `time_window`/`date_only`. Tuần dùng ba nhãn hiển thị ở cột đầu. Việc ánh xạ nằm ở một chỗ trong API (§8), không rải ra web.

### 4.2 Luật

- Mức chắc của bản tuần **không bao giờ cao hơn** mức của chart snapshot.
- Một nhận định cần mức cao hơn thì bị bỏ, không phải làm mềm bằng "có thể".
- Mức chắc của tuần và của Note ngày cùng snapshot là **một**. Hai mức khác nhau cho cùng snapshot là lỗi (lớp mâu thuẫn C3).
- Mức chắc đi kèm trong response và hiện ra ở UI; web không tự suy.

### 4.3 Không đủ dữ kiện (`insufficient`)

Khi sau khi lọc theo §3.3 và §4.2 không còn đủ factor để nói điều gì có căn cứ cho tuần, response là trạng thái `insufficient` (có `week_start`, có mức chắc, không có nội dung đọc). Đây **khác lỗi mạng và khác empty offline**: dữ liệu hợp lệ nhưng chưa đủ để nói. UI phải phân biệt ba trường hợp này. Không điền câu chung để lấp.

## 5. Hình dạng API đề xuất (cho #1114 chốt trong plan)

Chỉ là đề xuất để #1114/#1115 có điểm xuất phát; tên chính thức do #1114 chốt và schema sinh tự động.

- `GET /api/v1/week-note` (cạnh `GET /api/v1/daily-note` ở `apps/api/app/api/v1/routes/daily_notes.py`).
- **Không có tham số ngày/tuần.** Máy chủ tự lấy tuần hiện tại. Gửi tham số ngày hay tham số thừa thì bị từ chối. Đây là cơ chế kỹ thuật chặn duyệt lịch sử (AC-W05).
- Xác thực: phiên khách hiện có (cookie). Đọc không đổi trạng thái nên không cần CSRF cho GET; mọi route ghi (nếu sau này có) phải có CSRF và Origin tin cậy.
- Mọi response (kể cả lỗi): `Cache-Control: no-store, max-age=0`. Lỗi theo định dạng `problem` của các API đọc hiện có, không phản chiếu input.
- Response có: `week_start`, `week_end`, `timezone`, `precision` (`exact|approx|date_only`), `state` (`ready|insufficient`), `content` (khi `ready`), `factors[]` (`factor_ref`, loại, mức chắc), `versions{rules,knowledge,renderer,content,week_catalog,transit}`, `chart_snapshot_id`, `fallback_used`. Không có: ngày sinh, giờ sinh, nơi sinh, tọa độ, mood, token.
- Có thể nhận `expected_chart_snapshot_id` (header hoặc truy vấn không nhạy) để tránh bản cũ, theo mẫu `expected_chart_snapshot_id` đã có ở readings. Quyết định cuối ở #1114.
- Mã lỗi gợi ý: 401 chưa có phiên; 404 chưa có snapshot hoạt động; 409 snapshot đổi (cần tải lại); 422 tham số thừa. Không dùng mã để lộ chủ sở hữu khác.

## 6. Mâu thuẫn tuần–ngày: định nghĩa

Một cặp (tuần W, ngày D thuộc W; cùng chủ sở hữu, cùng snapshot) **mâu thuẫn** nếu xảy ra một trong các lớp sau. Kiểm trên **dữ liệu có cấu trúc** (`factor_ref`, mức chắc, chủ đề, khuynh hướng), không dò chữ trong câu.

| Lớp | Mâu thuẫn |
|---|---|
| C1 | Ngày D khẳng định một factor mà tuần W nằm trong cùng cửa sổ nhưng đã **loại** vì **không đủ độ chắc của dữ kiện sinh** (giờ/nơi sinh không đủ cho factor đó). Factor hợp lệ nhưng chỉ kéo dài ngắn hơn một tuần (ví dụ góc chiếu một ngày) thì tuần không lấy, ngày được dùng, và **không** là C1: bộ kiểm phải tách "loại vì độ chắc" khỏi "khác thang thời gian" bằng trường có cấu trúc, không bằng việc factor có mặt trong tuần hay không. |
| C2 | Tuần và ngày gắn **khuynh hướng ngược nhau** cho cùng một chủ đề của cùng một factor (ví dụ tuần nói nên chậm lại về một chủ đề, ngày nói nên đẩy mạnh về đúng chủ đề đó, cùng nguồn factor). |
| C3 | Mức chắc khác nhau cho cùng một snapshot (ví dụ tuần `date_only` mà ngày nói nhà, hoặc tuần `exact` mà ngày nói là "chưa biết giờ"). |
| C4 | Tuần hoặc ngày dùng phiên bản (`rules`, `knowledge`, `config`) khác nhau mà không có lý do đã ghi (đổi phiên bản giữa tuần phải có quy tắc ở §6.1). |
| C5 | Ngày D nằm ngoài cửa sổ W, hoặc tuần W gắn nhầm tuần (lỗi biên: Chủ nhật/thứ Hai, vắt năm). |
| C6 | Nội dung tuần dùng một sự kiện hay con số mà chính factor của tuần không có (bịa) hoặc câu tuyệt đối/dự báo mà Note ngày bị cấm. |

Một cặp có ngày là `variety_exception` bị **loại khỏi cam kết và báo riêng**, không bao giờ tính là đạt (đúng cách US-21).

### 6.1 Việc đổi phiên bản giữa tuần

Nếu một phiên bản (rules/knowledge/content/renderer) được phát hành giữa tuần, người đọc đã có bản tuần cũ có thể gặp Note ngày theo phiên bản mới. Quy tắc đề xuất: bản tuần của tuần đang chạy **đóng băng theo phiên bản đã phục vụ**; Note ngày mới trong cùng tuần phải qua kiểm C1–C4 với bản tuần đó trước phát hành. Nếu không đạt, bản phát hành giữa tuần không được áp cho người đang giữa tuần (hoặc nâng ở đầu tuần sau). Chọn cách nào là việc của plan #1114 và ghi vào tài liệu phát hành; ở đây chỉ đặt ràng buộc "không mâu thuẫn".

## 7. Quyền riêng tư và dữ liệu (theo AGENTS.md mục 3)

### 7.1 Danh mục dữ liệu

| Dữ liệu | Đọc? | Lưu mới? | Ghi chú |
|---|---|---|---|
| `owner_scope` (phiên khách) | Có | Không | Có sẵn |
| `chart_snapshot_id` | Có | Có trong bản đọc (nếu lưu bản) | Trỏ tới snapshot đã có; không sao chép ngày/giờ/nơi sinh |
| Mức chắc giờ sinh | Có | Có trong bản đọc | Là nhãn, không phải giờ sinh |
| Ngày sinh, giờ sinh, nơi sinh, tọa độ | Đọc nội bộ trong máy chủ để dựng factor (đã có) | **Không thêm bản sao** | Không vào response, log, URL, analytics, cache máy |
| Dữ liệu suy ra (hành tinh, nhà, góc) | Có | Chỉ ở dạng `factor_ref` và nhãn trong bản đọc | Là dữ liệu cá nhân suy ra: đối xử như dữ liệu hồ sơ |
| Mood, quan hệ/ghép đôi, định danh khác | **Không đọc** | Không | Ngoài phạm vi |
| Hành vi mở tab (đếm lượt) | — | **Không thêm** | Xem §9 |
| Dấu thời gian xem (`viewed_at`) | Không thêm | Không thêm | Không ghi lượt xem riêng cho tuần |

### 7.2 Mục đích, tối thiểu, thời hạn

- **Mục đích:** hiển thị hướng tuần cho chính chủ. Không dùng cho quảng cáo, xếp hạng, ghép người, hay đo hành vi cá nhân.
- **Tối thiểu hóa:** không thêm trường nào vào hồ sơ; không lưu "đã đọc những tuần nào". Xoay nội dung chỉ từ `owner_scope` + `week_catalog_version` (seed), không từ lịch sử đã xem. Không thêm dữ liệu cá nhân chỉ để chống lặp: chống lặp giữa các tuần dựa trên lịch tất định (như Daily, US-21 AC05 ghi chú, owner 21.10) chứ không đọc tuần cũ.
- **Thời hạn lưu:** #1114 chọn dựng lại tất định nên không lưu bản đọc và không có thời hạn lưu mới. Nếu sau này đổi sang lưu bản đọc thì thời hạn bằng hoặc ngắn hơn Note ngày, và qua dọn hết hạn có sẵn. Mặc định đề xuất: không giữ bản sau khi tuần kết thúc quá thời hạn dọn của Note ngày.
- **Bộ nhớ trên máy:** bản tuần chỉ ở bộ nhớ tạm theo cùng chính sách Daily (không URL, không localStorage riêng cho nội dung nhạy, mã hoá theo cùng cách nếu Daily mã hoá). Hết tuần là không còn hợp lệ để hiện (AC-W14). Kiểm lại khi làm #1115 cơ chế cache Daily chính xác là gì và dùng đúng nó.
- **Mã hoá, truy cập:** owner-bind ở mọi đọc; mã hoá at rest cùng chuẩn bản đọc hiện có; không route công khai; không link chia sẻ (không có thẻ tuần).
- **Xoá và rút:** reset hồ sơ, xoá guest, "xoá dữ liệu của tôi" phải xoá bản tuần (nếu có) và bộ nhớ trên máy. Bảng/khoá mới nếu có phải thêm vào danh mục xoá và đối chiếu (erasure journal). Chưa có bảng mới trong hợp đồng này.
- **Bên thứ ba/SDK:** không. Không gọi dịch vụ AI ngoài để viết bản tuần (bản tuần dùng renderer tất định). Nếu sau này đổi, phải mở lại review riêng tư.
- **Log và lỗi:** log chỉ có mã lỗi, `week_index` hay phiên bản; không có `owner_scope` thô, ngày sinh, factor đầy đủ. Lỗi không phản chiếu input.
- **Đồng bộ với chữ hiển thị:** nếu tuần thêm một câu giải thích nơi lưu hay quyền riêng tư, câu đó phải đúng với §7 này, và Apple App Privacy / Google Data Safety / chính sách riêng tư phải khớp. Vì không thêm thu thập, hợp đồng này **kỳ vọng không phải sửa** các khai báo đó; #1114/#1115 kiểm lại đúng trên code thật và ghi kết quả vào PR.
- **Luật hiện hành:** đã đọc toàn văn Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP từ Công báo (12.12.2026), áp vào luồng này từng điều ở [docs/legal/2026-12-12-week-note-api-g8-review.md](../legal/2026-12-12-week-note-api-g8-review.md) mục 4. Kết luận: không thêm thu thập, mục đích, bên nhận hay lưu, nên không phát sinh nghĩa vụ mới và đủ để merge sau cờ TẮT; **chưa đủ để bật cho người dùng thật** cho tới khi 4 điều kiện ở mục 4.2 của tài liệu đó được ghi bằng chứng (câu đồng ý hồ sơ sinh bao trùm bản tuần, chữ tuần thật không chạm Điều 4 khoản 1 điểm b/c/d, thời hạn rút/xoá, hồ sơ đánh giá tác động chung). Nếu #1114/#1115 phát hiện phải thêm bất kỳ trường nào, dừng lại và đi theo đường R2 (thu dữ liệu mới), không tự thêm.

### 7.3 Mối đe doạ chính và cách chặn

| Mối đe doạ | Cách chặn |
|---|---|
| Duyệt tuần/ngày tuỳ ý để lấy lịch sử | Không tham số ngày; từ chối tham số thừa |
| Đọc bản của người khác | Owner-bind ở service; test chéo chủ; lỗi không phân biệt "không có" và "của người khác" |
| Bản tuần bị cache chéo người dùng | `no-store` ở mọi response; không URL có dữ liệu |
| Lộ ngày sinh qua factor/chi tiết | Chỉ đưa `factor_ref` và nhãn; test quét payload không có chuỗi ngày sinh/giờ/nơi sinh |
| Bản cũ (tuần trước) hiện như tuần này | AC-W14; đối chiếu `week_start` ở client và server |
| Lỗi đổi phiên bản giữa tuần | §6.1 |
| Dùng số lượt mở để ép hiện tab | Cấm trong Plan (tỉ lệ mở không được tăng bằng cách ép hiện); tab không tự bật, không nhắc ép |

## 8. Ownership

| Phần | Chủ | Việc |
|---|---|---|
| Hợp đồng, US, ma trận (tài liệu) | #1113 | Tài liệu này, review bởi Codex theo vòng tự động |
| Route, DTO, dịch vụ tuần, định danh bản, replay, lỗi, no-store, owner-bind | #1114 | `apps/api/app/api/v1/routes/` (route mới hoặc cạnh daily), `apps/api/app/domains/readings/` hoặc miền riêng nhỏ cho tuần |
| Hàm "tập factor được phép của ngày D" dùng chung ngày và tuần; ánh xạ mức chắc | #1114 | Chung một chỗ, test hai phía |
| Schema (OpenAPI) và client sinh tự động | #1114 | Client sinh từ OpenAPI; web không tự viết tay kiểu dữ liệu |
| Bộ dựng nội dung tuần (renderer), thư viện câu, `week_catalog_version` | #1114 (khung và phiên bản); nội dung chữ là việc nội dung riêng | Chữ mới ở trạng thái pending chờ duyệt; không sửa copy registry trong #1113 |
| Máy chạy ma trận 200 cặp và kết quả | #1114 | Chạy đúng caller thật (route hoặc dịch vụ), kết quả ghi vào ma trận |
| Tab Tuần, route web, trạng thái loading/empty/error/offline, quay lại Note ngày, a11y | #1115 | `apps/web/src/features/week/` và test; chỉ dùng client sinh tự động |
| Công tắc tắt mặc định, không bật production | #1114 (cờ phía máy chủ), #1115 (không hiện tab khi tắt) | Chỉ owner mở khi phát hành |
| Đo người dùng thật | Owner / lượt phát hành | Chưa quyết (§9) |

Thứ tự: #1113 được review xong, rồi #1114, rồi #1115 (#1115 ghi phụ thuộc cả hai). #1114 không bốc trước khi hợp đồng này được review. Hai việc này tránh vùng file của #711 khi trùng.

Phụ thuộc có sẵn, không tạo mới: chart snapshot và độ chắc (US-02/06), `MVP_TIMEZONE` và `local_date`, phiên khách và CSRF/Origin, mẫu lỗi `problem`, kiểm tra tính nhất quán của Daily (variety).

## 9. Câu mở, chưa quyết (không tự quyết ở đây)

1. **Đo tỉ lệ mở tab Tuần trên người thật** mà không thêm analytics hay lưu riêng (#1115 AC3 và Plan cấm ép hiện). Trước khi có cách đo được duyệt, mốc 25% chỉ đo được trên **người giả** và phải ghi "chưa xác nhận trên người thật". Cách đo người thật (đếm gộp không định danh? hay không đo?) thuộc quyền owner (R2 loại 4 nếu cần thu mới).
2. ~~Lưu bản đọc hay dựng lại tất định (§3.2)~~ **Đã chốt:** dựng lại tất định, không lưu bản đọc ([quyết định 12.12.2026](../decisions/2026-12-12-note-tuan-dung-lai-tat-dinh.md), #1114).
3. **Chọn cách xử lý đổi phiên bản giữa tuần** (§6.1).
4. **Chữ hiển thị** (tên tab, câu insufficient, câu offline): chờ duyệt copy theo quy trình; tài liệu này không chứa chữ đã duyệt.
5. **Chia sẻ bản tuần**: không có trong Plan, nên ngoài phạm vi. Nếu người giả đòi thì ghi vào hàng chờ để owner xét, không làm sẵn.

## 10. Nguồn đã đối chiếu

- Plan: §Tuần 3, §Cách đo, mốc chung (3 điều kiện).
- US-03 (AC15, 19, 20, 29, 30 và §9), US-21 (định nghĩa ngày/replay, AC04, AC05, AC08, AC14), US-18 (chỉ để phân biệt), `la-lanh-astro-engine-spec.md` (precision), `daily_notes.py` (mẫu no-store/Origin), `application.py` (`MVP_TIMEZONE`), `astro/models.py` (`TimePrecision`).
- Luật ngoài: Luật 91/2025/QH15 và NĐ 356/2025/NĐ-CP, đã đọc toàn văn từ Công báo ngày 12.12.2026 và áp theo điều ở `docs/legal/2026-12-12-week-note-api-g8-review.md` mục 4. Cách đọc là của người soạn, chưa có cơ quan có thẩm quyền xác nhận; điều kiện trước khi bật cờ ở mục 4.2 của tài liệu đó.
