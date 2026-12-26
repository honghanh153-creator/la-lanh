# US-40 — Hai khóa Học: "Kết bạn ở chỗ mới" và "Tự tin hơn" (Tuần 7)

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Việc #1473 (T7-01). Viết theo cỡ L (đủ mọi trạng thái, bản đồ dữ liệu, mô hình đe dọa); issue ghi cỡ M, tài liệu này lấy mức chặt hơn. Chưa có code, chưa có số đo, chưa bật cho ai. Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) (lịch Tuần 7, mốc Tuần 7, "Luật chung", "Điều kiện bắt đầu, đã chốt 16.11"); [ghi chép sáng tạo](../reviews/2026-11-15-sang-tao-viral.md) mục B2, B5, B6, B7; [bản nháp bài đầu (#695)](../content/2026-12-12-learn-confidence-friends-first-lessons-draft.md); [lằn ranh đỏ](../content/learn-red-lines.md); US-33 (khung Học và câu hỏi đồng ý, việc #1435, PR #1521, chưa gộp).
>
> **Chữ trong tài liệu này là chữ giữ chỗ.** Tên bài và ý chính là đề cương để viết bài, chưa câu nào được duyệt để hiện cho người dùng. Câu riêng tư, đồng ý, khủng hoảng, an toàn là chữ giữ chỗ, chờ duyệt (owner-release-check). Ngoại lệ duy nhất là câu P2 chị đã chọn, chép nguyên văn ở dưới.

## Hôm nay app đang có gì

- Chưa có màn Học: `apps/web/src/app/router.tsx` không có đường nào cho Học. Khung Học mới ở mức đề xuất (US-33).
- Mỗi khóa mới có **một bài nháp**, trạng thái `pending`, trong `docs/content/2026-12-12-learn-confidence-friends-first-lessons-draft.json` (`learn.ket-ban.01`, `learn.tu-tin.01`). Chưa vào kho câu chữ.
- Kho câu chữ đã nhận mã `learn.<khóa>.<bài>.<phần>` với khóa `ket-ban` và `tu-tin`; phần `safety`, `crisis`, `privacy`, `consent` thuộc nhóm chỉ chị duyệt; câu vướng lằn ranh đỏ không được phục vụ (`apps/api/app/domains/content/copy_approval.py`).

## User story

Là người đang lạ chỗ hoặc hay ngại, tôi muốn đọc từng bài ngắn có một bước nhỏ để tự thử, để làm quen và tự tin hơn theo nhịp của mình, mà không bị bắt phải nhắn hay gặp ai.

## Mốc đo (chép nguyên văn từ kế hoạch, mốc Tuần 7; không sửa sau khi thấy điểm)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Khóa "Kết bạn ở chỗ mới" | Nhóm năm nhất xa nhà và nhóm ở trọ chấm "bớt một mình" từ 3,5 | Cả app 3,24 |
| Khóa "Tự tin hơn" | Người mở bài chấm từ 3,5 | Chưa đo |

Áp cả "Luật chung" (ba điều) và điều kiện cả gói của kế hoạch. Cần ít nhất 30 người giả dùng tới thì mới kết luận; ít hơn thì ghi "chưa đủ bằng chứng". Điểm người giả là mô phỏng, không chứng minh người thật bớt một mình hay tự tin hơn.

## Người dùng đích

- "Năm nhất xa nhà" và "ở trọ" là **nhóm người giả dùng để chấm**, không phải dữ liệu app có hay đoán.
- App không hỏi và không suy ra ai đang cô đơn, lo âu, xa nhà, ở trọ hay là sinh viên: không từ lá số, không từ mood, không từ ba lô, không từ việc đã mở bài nào.
- Ai cũng thấy hai khóa như nhau, cùng thứ tự. Người dùng tự chọn mở.
- Câu bài không giả định người đọc ở gần hay xa nhà, có nhiều hay ít bạn, có bao nhiêu tiền.

## Phạm vi

**Bao gồm:** danh sách 7 bài mỗi khóa và thứ tự; bài nào là ranh giới hoặc an toàn; bài nào cần câu P2; cách hiện hai khóa trong khung Học; cách duyệt chữ; cờ tắt sẵn.

**Không bao gồm:** viết chữ bài 2–7 (#1474, #1475, #1477, #1478); đưa lên app (#1476, #1479); bộ chặn câu thao túng (#1458); bố cục chung một bài và lối vào (#1436); khung Học (US-33); khóa Tán crush; dùng lá số trong hai khóa; lưu tiến độ; ô gõ chữ; rủ hay ghép người dùng với nhau; chia sẻ.

## Cấu trúc hai khóa

Mỗi khóa **7 bài**, mỗi bài dưới 3 phút. Thứ tự là thứ tự gợi ý; mở được bài nào cũng được, không khóa bài nào.

### Khóa "Kết bạn ở chỗ mới" (`ket-ban`)

| Bài | Ý chính (chữ giữ chỗ) | Loại | Câu P2 | Nguồn ban đầu | Việc viết |
|---|---|---|---|---|---|
| 01 | Làm bạn cần thời gian | Thường | Không | Hall 2019; bản nháp #695 | Đã có nháp |
| 02 | Gặp lại theo một lịch cố định | Thường | Không | B6; người viết tìm nguồn | #1474 |
| 03 | Vào một nhóm đã có sẵn | Thường | Không | B6; người viết tìm nguồn | #1474 |
| 04 | Gặp người mới mà vẫn giữ mình: nói không, về sớm, chọn chỗ đông người | **Ranh giới, an toàn** | Không | Mới thêm ở US này; người viết tìm nguồn | #1474 |
| 05 | Gửi một lời cảm ơn | Thường | Không | Kumar và Epley 2018 | #1475 |
| 06 | Rủ một việc nhỏ, có lối lui; họ nói không thì xong | Ranh giới | Không | B6; lằn ranh 3, 8, 9 | #1475 |
| 07 | Ở một mình mà không thấy cô đơn | Chạm chuyện nặng | **Có** | B6; người viết tìm nguồn | #1475 |

Bài 04 đứng trước bài rủ (06). B6 có sáu ý; bài 04 là bài thêm, để đủ 7 bài và để không dạy đi gặp người mới mà thiếu phần giữ mình. Mốc giờ làm bạn ghi trong B6 chưa kiểm được nên bài 01 không ghi số.

### Khóa "Tự tin hơn" (`tu-tin`)

| Bài | Ý chính (chữ giữ chỗ) | Loại | Câu P2 | Nguồn ban đầu | Việc viết |
|---|---|---|---|---|---|
| 01 | Không ai soi bạn kỹ như bạn nghĩ | Thường | Không | Gilovich 2000; bản nháp #695 | Đã có nháp |
| 02 | Nói với mình như nói với bạn thân | Chạm chuyện nặng | **Có** | Neff; Ferrari 2019 | #1477 |
| 03 | Bậc thang việc ngại | **An toàn**, chạm chuyện nặng | **Có** | Hướng dẫn NICE | #1477 |
| 04 | Nếu… thì… | Thường | Không | Gollwitzer và Sheeran 2006 (tổng hợp 2024: tác dụng nhỏ hơn) | #1477 |
| 05 | Nhớ lại một lần mình làm được | Thường | Không | Bandura | #1478 |
| 06 | Đứng thẳng: có thể *thấy* vững hơn chút, không hứa gì hơn | Thường | Không | Ranehill 2015 | #1478 |
| 07 | Không cần ai cũng thích mình | Thường | Không | Ý từ sách *Dám bị ghét* (sách phổ thông, không phải nghiên cứu) | #1478 |

Các nguồn ở cột trên lấy từ tài liệu sáng tạo, **chưa đọc toàn văn**. Người viết kiểm và ghi phần chưa kiểm được; không kiểm được thì bỏ số liệu. Không chuyển bài tập hay cấu trúc chương của sách (B7). Bài 01 trùng ý với bài 2 khóa Tán crush; hai khóa giữ mã riêng.

### Mỗi bài gồm

Một ý chính; ví dụ câu nên nói và câu nên tránh khi hợp; một việc thử tùy chọn (một bước cụ thể); **một lối cho người chưa có ai để nhắn** (phần `khong-co-ai`); dòng nguồn và dùng được tới đâu. Bố cục và nút theo US của việc #1436.

### Câu P2 (chị đã chọn, chép nguyên văn)

Cuối ba bài `ket-ban.07`, `tu-tin.02`, `tu-tin.03`:

> Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp.

Cách chọn: bài nói thẳng tới cô đơn, tự trách mình hoặc lo âu thì có P2. Codex thấy bài khác cũng chạm chuyện nặng thì thêm; muốn bớt một trong ba bài trên thì phải ghi lý do trong PR nội dung.

## Quyết định thiết kế (theo [checklist quyết định](../operations/decision-checklist.md), Q1–Q5)

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | 7 bài mỗi khóa, thứ tự như hai bảng trên; giữ mã bài 01 đã nháp | Theo ghi chép sáng tạo; không đổi mã đã có |
| D2 | Hai khóa dùng khung Học và câu hỏi đồng ý của US-33; **không thêm câu hỏi đồng ý mới** | Không có mục đích dùng dữ liệu mới |
| D3 | Hai khóa là bài chung: đọc đủ 14 bài dù chọn [Đồng ý] hay [Học bài chung] | Không đồng ý vẫn học được, đúng câu đã duyệt |
| D4 | Không dùng lá số trong hai khóa: không chọn bài, không chọn kiểu luyện, không câu nào nói về sau này | Không đoán tương lai, không gắn tính cách cho người đang ngại |
| D5 | Không bài nào bắt nhắn hay gặp ai; không nút nào đòi làm việc thử mới sang bài | Rủi ro của việc: ép người đang ngại phải ra ngoài |
| D6 | Bài chỉ hiện khi mọi câu của bài đã duyệt; khóa chỉ hiện khi đủ 7 bài hiện được | Không lọt câu chưa duyệt; không có khóa thiếu bài an toàn |
| D7 | Hai cờ riêng `KHOA_KET_BAN_ON=false`, `KHOA_TU_TIN_ON=false`; khóa chỉ thấy khi khung Học của US-33 cũng bật | Phát hành từng khóa; bật là quyết định của chị |
| D8 | Không lưu tiến độ, không analytics, không gọi AI, không ô gõ chữ | Kế hoạch, "Điều kiện bắt đầu" mục 2 và 7 |

## Đồng ý, mood và dữ liệu (khung US-33)

- Câu hỏi đồng ý, hai nút [Đồng ý] [Học bài chung], dòng `/privacy` và nút tắt trong Mình: **dùng nguyên của US-33**, không chép lại hay sửa ở đây.
- Mood: theo US-33. Đã đồng ý và mood "Đuối" hoặc "Căng" thì bài chỉ có phần đọc. Chưa đồng ý hoặc chưa chọn mood thì việc thử nằm sau nút [Muốn thử].
- Ba lô: hai khóa không thêm món mới. Bảng khớp món ba lô của US-33 trỏ tới các bài ba lô (`learn.ba-lo.*`), không phải 14 bài này.
- Không lưu thêm gì. Mở lại app thì không có "đã học", "còn mấy bài", chuỗi ngày.

## Duyệt chữ và đưa lên app

1. Người viết viết bản nháp `pending`, soát 13 lằn ranh đỏ; chạy bộ chặn câu thao túng (#1458) khi có.
2. Codex duyệt câu thường theo lằn ranh; chị xem ngẫu nhiên. Câu `safety` (bài `ket-ban.04`, dòng gặp chuyên gia ở `tu-tin.03`) và câu `crisis` (P2) thuộc nhóm **chỉ chị duyệt**: chữ giữ chỗ, chờ duyệt (owner-release-check).
3. Nhập kho câu chữ với mã `learn.ket-ban.NN.<phần>`, `learn.tu-tin.NN.<phần>` (#1476, #1479). App chỉ phục vụ câu `approved`.
4. Bật cờ và phát hành do chị quyết. Theo kế hoạch, code tuần 5–6 chỉ làm khi mốc Tuần 4 đã có kết quả; hai khóa Tuần 7 đi sau đó.

## Trạng thái màn hình

| Trạng thái | Người dùng thấy |
|---|---|
| Cờ khóa tắt | Không có tên khóa, không tải bài của khóa |
| Đang tải | Khung giữ chỗ; không có nút bấm nhầm được |
| Rỗng (chưa đủ bài đã duyệt) | Không hiện khóa đó. Cả Học chưa có gì thì theo trạng thái Rỗng của US-33 |
| Lỗi | Một câu ngắn (chữ giữ chỗ) và [Thử lại]; không giải thích kỹ thuật |
| Mất mạng | Bài đã tải vẫn đọc được; chưa tải thì như Lỗi |
| Mood thấp | Chỉ phần đọc, không việc thử. Câu P2 và phần an toàn **vẫn hiện** |
| Chưa hỏi, Đồng ý, Học bài chung, Tắt lại | Theo US-33; danh sách 14 bài không đổi |
| Chưa có lá số | Như mọi người; hai khóa không dùng lá số |
| Giảm chuyển động | Không hoạt hình tự chạy |
| 320/360/390 px, chữ 200% | Một cột, tên bài xuống dòng, không tràn ngang, nút cao ít nhất 44 px |
| Bàn phím | Tới được mọi khóa, bài, nút theo thứ tự đọc; thấy focus; Quay lại trả focus về bài vừa mở |
| Trình đọc màn hình | Tên khóa là tiêu đề, danh sách bài là danh sách có thứ tự; phần an toàn đọc được bằng chữ, không chỉ bằng màu hay hình |

## Tiêu chí đạt (AC)

- **AC-HK-01 — Đủ bài, đúng thứ tự (Issue AC1):** Given cờ khóa bật và đủ câu đã duyệt, When mở khóa, Then thấy đúng 7 bài theo thứ tự trong bảng; bài nào cũng mở được.
- **AC-HK-02 — Không bắt liên lạc ai (Issue AC2):** Given bất kỳ bài nào trong 14 bài, Then có phần `khong-co-ai` nói cách làm khi chưa có ai để nhắn hoặc chưa muốn nhắn; test nội dung kiểm đủ 14.
- **AC-HK-03 — Việc thử là tùy chọn (Issue AC2):** Given bỏ qua hoặc bấm [Chưa sẵn sàng], Then vẫn đọc đủ bài và sang được bài khác, không câu trách, không đếm.
- **AC-HK-04 — P2 đúng bài, đúng chữ (Issue AC3):** Given mở `ket-ban.07`, `tu-tin.02` hoặc `tu-tin.03` ở mọi mood và mọi lựa chọn đồng ý, Then cuối bài có đúng câu P2 ở trên, từng ký tự.
- **AC-HK-05 — Ranh giới và an toàn:** Given khóa Kết bạn, Then bài 04 đứng trước bài 06; bài 04 thiếu câu `safety` đã được chị duyệt thì cả khóa không hiện. Given `tu-tin.03` thiếu câu gặp chuyên gia đã duyệt, Then khóa Tự tin không hiện.
- **AC-HK-06 — Chỉ câu đã duyệt:** Given một câu `pending`, sai digest hoặc vướng lằn ranh đỏ, Then câu đó không được phục vụ và khóa chứa nó không hiện.
- **AC-HK-07 — Cờ tắt:** Given `KHOA_KET_BAN_ON=false` hoặc `KHOA_TU_TIN_ON=false`, Then khóa tương ứng không có trên màn, không request bài; test giữ mặc định tắt.
- **AC-HK-08 — Không đoán người đọc:** Given hai hồ sơ khác lá số, mood và ba lô (cùng cờ), Then danh sách khóa, thứ tự bài và phần đọc giống nhau (việc thử ẩn hiện theo US-33); không câu nào đoán kết quả, đoán người khác nghĩ gì hay gắn tên tình trạng cho người đọc.
- **AC-HK-09 — Không lưu, không lộ:** Given đọc bài bất kỳ, Then không request nào khác đi theo bài đang mở; mã bài và tên khóa đang đọc không nằm trong URL, `history.state`, `document.title`, localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, console, báo lỗi.
- **AC-HK-10 — Che nhanh:** Given đang đọc bài, When bấm [Che nhanh], ẩn tab, đăng xuất, đổi phiên hoặc xóa dữ liệu, Then bài đang mở biến khỏi màn và bộ nhớ.
- **AC-HK-11 — Đủ trạng thái và truy cập:** Given bảng "Trạng thái màn hình", Then mỗi hàng có test; có ảnh 360 và 390 px.
- **AC-HK-12 — Đo trước khi bật:** Given bộ người giả, Then chấm đúng hai mốc ở mục "Mốc đo" (nhóm năm nhất xa nhà và nhóm ở trọ chấm riêng từng nhóm), kèm ba điều của luật chung; dưới 30 người thì ghi "chưa đủ bằng chứng".

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Một câu bị rút duyệt sau khi khóa đã hiện | Khóa ẩn cả khóa ở lần tải sau (D6); không hiện khóa 6 bài |
| Người đang đọc bài lúc cờ tắt đi | Đọc hết bài đang mở; quay lại thì không còn khóa |
| Mood đổi sang "Đuối" hoặc "Căng" khi đang đọc | Giấu việc thử ngay (như US-33) |
| Chữ bài 01 đổi sau khi đã duyệt | Giữ mã; duyệt lại (digest không khớp thì không phục vụ) |
| Máy dùng chung | Không lưu bài đã mở; Che nhanh xóa; Trang chủ không nhắc tên bài |
| Rủ mà bị từ chối | Bài 06 nói trước: "không" là xong; không dạy nhắn thêm |

## Kiểm tra bản đồ dữ liệu

| Dữ liệu | Hai khóa dùng thế nào | Lưu thêm | Gửi đi |
|---|---|---|---|
| Lá số, hồ sơ sinh | Không dùng | Không | Không |
| Mood hôm nay | Theo US-33: chỉ để hiện hay giấu việc thử, trên máy | Không | Không |
| Món ba lô | Không dùng | Không | Không |
| Bài đang mở, bài đã đọc, nút bấm trong bài | Chỉ trong bộ nhớ trang | Không | Không |
| Câu trả lời đồng ý | Theo US-33 (đang chờ chị quyết ở đó) | US này không thêm gì | Không |

Không thêm trường dữ liệu cá nhân, SDK hay dịch vụ ngoài. Riêng US này không làm đổi Apple App Privacy hay Google Data Safety. Khi làm mà phải lưu tiến độ, dừng và ghi vào file việc chờ duyệt.

## Mô hình đe dọa (ngắn)

| Đe dọa | Chặn bằng | Kiểm |
|---|---|---|
| Lộ việc người dùng đang cô đơn hay ngại qua URL, lịch sử, log | Không mã bài trong đường dẫn; tải cả bộ bài như nhau | AC-HK-09 |
| Người bên cạnh thấy tên bài | Che nhanh; không nhắc tên bài ở Trang chủ. Không bảo vệ được khi người đó đang nhìn màn | AC-HK-10 |
| Câu chưa duyệt lọt ra | Chỉ phục vụ câu `approved`; khóa thiếu câu thì ẩn | AC-HK-06 |
| Đi gặp người mới không an toàn | Bài 04 đứng trước bài rủ; câu `safety` do chị duyệt | AC-HK-05 |
| Người đang ngại thấy bị ép; người lo nặng chỉ tự tập một mình | Việc thử tùy chọn; lối không cần nhắn ai; dòng gặp chuyên gia ở bậc thang việc ngại | AC-HK-02, 03, 05 |

## Phụ thuộc và vùng file

- US-33 (khung, đồng ý, mood, cờ Học), việc #1436 (bố cục bài và lối vào), #1458 (bộ chặn), #695 (bài đầu).
- Vùng dự kiến: `docs/content/` (bản nháp bài), `apps/api/app/domains/content/copy_registry.json`, miền `learn` ở `apps/api`, `apps/web/src/features/hoc/**`.

## Còn thiếu

1. Chữ 12 bài (02–07 mỗi khóa) chưa viết; hai bài 01 còn `pending`. Đây là việc #1474, #1475, #1477, #1478.
2. Chờ chị duyệt (owner-release-check): câu `safety` của `ket-ban.04`, câu gặp chuyên gia của `tu-tin.03`, mọi câu an toàn hay đồng ý mới phát sinh.
3. US-33 chưa gộp và còn chờ quyết nơi nhớ câu trả lời đồng ý. Bố cục bài và lối vào (#1436) chưa có trên nhánh chung.
4. Nguồn của các bài chưa đọc toàn văn; bài `ket-ban.02`, `03`, `04`, `07` chưa có nguồn cụ thể.
5. Kế hoạch không đặt mốc tuổi cho hai khóa; US này không thêm hỏi tuổi.
6. Chưa có code, test ứng dụng, ảnh 360/390 px hay số đo. AC-HK-01 tới AC-HK-12 đều chưa đạt; file này chỉ là tài liệu.
7. Dòng README cho US-40 sẽ thêm sau.
