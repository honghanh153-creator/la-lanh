# US-31: Daily đứng trên bầu trời thật của hôm nay (cỡ L)

> Nguồn: chủ dự án, tối 25.12.2026, sau bản phát hành tuần bị giữ vì lặp nội dung. Ý chính: không muốn
> lặp; chiêm tinh có rất nhiều thứ, sao lại cứ chọn một góc để lặp mãi. Chủ dự án gửi một ví dụ đọc
> chiêm tinh từ trợ lý khác. Nội dung riêng của ví dụ không ghi ở đây; chỉ ghi các dạng đọc rút ra từ
> đó (xem #1404).
>
> Việc: #1404. Liên quan: #1401, #1394, #626, #180, #1399, #1400, #1402.

## Không nhầm với

- **US-21 AC19–AC22 (#1399, nháp):** chống lặp *câu* trong 30 ngày bằng cách xoay 6 chủ đề cố định cho
  mỗi người. US-31 thay *nguồn góc đọc*. Sổ không lặp câu của #1399 được giữ làm lớp dưới (mục
  "Quyết định thiết kế" số 5), không bật như giải pháp chính.
- **US-25 (Hỏi Lá theo tháng):** người dùng tự chọn mảng và câu hỏi cho cả tháng. US-31 là thẻ Daily
  tự đến mỗi ngày.

## Vì sao đang lặp (đọc mã ở `collab/integration` `8d6bf0c0`)

1. Daily chọn chủ đề từ lá số gốc. Lá số gốc không đổi, nên mỗi người chỉ gặp khoảng 3 chủ đề
   (`docs/decisions/2026-12-25-khong-lap-30-ngay.md` trên nhánh #1399, mục 1).
2. Phần đọc bầu trời theo ngày đã có mã và test, nhưng chưa nối vào Daily:
   - `apps/api/app/domains/astro/sky_events.py`: đổi chiều, nghịch hành và bóng nghịch hành, trăng
     non, trăng tròn, nhật thực, nguyệt thực, vào cung, Mặt Trăng trống, pha trăng, móc vào lá số
     (sinh nhật Mặt Trời, sao đổi chiều trên điểm gốc, trăng non hoặc tròn trên điểm gốc);
   - `apps/api/app/domains/daily/sky_selection.py`: tiếp xúc của hành tinh đang đi tới lá số trong
     ngày Việt Nam, xếp theo tầng (hôm nay, vài ngày, vài tuần, xu hướng), có nhà đang đi qua, nhà
     của sao gốc và nhà sao gốc cai quản, có cổng chính xác theo độ chắc của giờ sinh;
   - docstring ghi "Nothing in the request path calls it yet".
3. Chạy thử chỉ đọc (#1404, ghi chú 25.12): một người giả tổng hợp trong 14 ngày ra 14 tiếp xúc đứng
   đầu khác nhau. Mặt Trăng đi qua 6 nhà, cùng các sự kiện vào cung, đổi chiều và trăng non.

## User story

Là người mở Lá Lành mỗi ngày, tôi muốn thẻ hôm nay nói về điều đang thật sự diễn ra trên bầu trời
hôm nay và chạm vào lá số của chính tôi: sao nào đi qua nhà nào, chiếu góc tới sao nào của tôi, Mặt
Trăng đang ở đâu, có sự kiện trời nào. Như vậy mỗi ngày tôi đọc một điều khác, thấy mình được hiểu,
và không đọc lại cùng một góc.

## Mốc đo (không hạ)

Đo bằng người giả, cùng bộ chạy của cổng lặp phát hành (1.000 người × 30 ngày), công tắc bật, mọi câu
của bộ đã duyệt:

| Id | Mốc | Hiện tại |
|---|---|---|
| M1 | Số yếu tố bầu trời khác nhau làm gốc thẻ của mỗi người trong 30 ngày: trung vị ≥ 12 | khoảng 3 chủ đề |
| M2 | Trong 7 ngày liền không có 2 ngày cùng một yếu tố gốc, trừ khi yếu tố đó chính xác trong cả hai ngày | chưa đo |
| M3 | "Vì sao hôm nay?" hiện ở ≥ 60% số ngày của người có giờ sinh chính xác | 17,2% (mã hiện tại), 0,7% (#1399) |
| M4 | Không câu nào trên thẻ hiện lại trong 30 ngày (giữ US-21 AC19–AC22) | xem #1399 |
| M5 | An toàn: bắt câu khủng hoảng 100%, báo nhầm ≤ 2%, lọt dữ liệu 0 | đạt |

## Phạm vi

Bao gồm, theo thứ tự PR (mỗi PR một ý, K6):

1. **Tài liệu này** (PR chỉ tài liệu).
2. **Bộ chọn góc ngày (máy chủ, sau công tắc tắt):** gọi `select_daily_sky` và `day_sky_events` trong
   planner của Daily và chọn **một yếu tố gốc** cho thẻ theo thứ tự ưu tiên ở mục "Quyết định thiết
   kế" số 2. Ghi yếu tố gốc vào kế hoạch của note (khóa mới, có phiên bản). Không thu, không lưu dữ
   liệu mới.
3. **Kho câu theo hành tinh × góc chiếu × nhà** (câu `pending`, Codex duyệt theo lô): tiêu đề, cảnh,
   câu giải thích, việc nhỏ, Lời của Lá cho từng yếu tố gốc.
4. **Ghép với sổ không lặp câu** của #1399, để cùng một yếu tố quay lại thì chữ khác.
5. **Đo:** thêm M1–M3 vào `persona_report.py` và cổng lặp phát hành. Đổi luật cổng cần duyệt riêng.
6. **Web:** dòng "Vì sao hôm nay?" lấy từ yếu tố gốc; không thêm màn mới.

Ngoài phạm vi: dự đoán sự kiện đời sống; chọn góc bằng AI sinh chữ; Jyotish (vẫn chỉ đọc lá số gốc,
xem docstring của `sky_selection`); màn Tháng (việc sau, có thể dùng `transit_episodes`).

## Quyết định thiết kế

1. **Nguồn góc là bầu trời của ngày, không phải lá số gốc.** Lá số gốc chỉ trả lời câu hỏi "chạm vào
   đâu của người này".
2. **Thứ tự ưu tiên yếu tố gốc mỗi ngày** (đi xuống tới khi có yếu tố hợp lệ cho mức giờ sinh của
   người đó):
   1. sinh nhật Mặt Trời (`NatalHooks`);
   2. hành tinh đổi chiều trên một điểm gốc;
   3. trăng non, trăng tròn, nhật thực, nguyệt thực trên điểm gốc, đọc theo nhà nếu có nhãn nhà;
   4. tiếp xúc tầng "hôm nay" có điểm cao nhất (Mặt Trăng, hoặc hành tinh nhanh chính xác hôm nay):
      hành tinh × góc chiếu × sao gốc, kèm nhà đang đi qua và nhà của sao gốc;
   5. tiếp xúc tầng "vài ngày" hoặc "vài tuần";
   6. Mặt Trăng đi qua nhà nào hôm nay (cần nhãn nhà);
   7. sự kiện trời chung: hành tinh vào cung, hành tinh đang nghịch hành, pha trăng, Mặt Trăng ở
      cung nào.
3. **Không lặp gốc trong 7 ngày (M2):** nếu yếu tố đứng đầu đã làm gốc trong 6 ngày trước, lấy yếu tố
   kế tiếp trong danh sách. Phép này chỉ tính lại từ lá số và ngày, không đọc lịch sử người dùng.
4. **Nhà theo hành tinh × nhà** (quyết định chủ dự án 03.11): không gắn một nhãn cố định cho mỗi nhà.
   Câu viết theo cặp hành tinh đi qua và nhà, cùng nhà của sao gốc bị chạm. Không đoán sự kiện đời
   sống: viết thành khả năng và việc mình có thể làm, không phán.
5. **Lớp chống lặp câu:** mỗi yếu tố gốc có kệ câu riêng. Sổ không lặp 30 ngày của #1399 chọn câu
   trong kệ đó.
6. **Mức giờ sinh:**
   - chính xác: mọi yếu tố, kể cả nhà và góc trục (theo cổng của `house_confidence`);
   - gần đúng: tiếp xúc giữ được trên cả khoảng giờ; nhà chỉ khi nhãn ổn định;
   - đêm và chỉ ngày sinh: không dùng Mặt Trăng gốc, không dùng nhà. Dùng tiếp xúc tới Mặt Trời và
     các hành tinh trong biên độ an toàn, cùng sự kiện trời chung (bậc 7). M1 đo riêng cho nhóm này.
7. **Công tắc** `LA_LANH_DAILY_SKY_ANCHOR` tắt mặc định. Chỉ bật khi kệ câu của các yếu tố đã duyệt
   đủ; thiếu thì note giữ như hiện tại (giống `edition_ready()` của #1399).

## Điều kiện và kết quả (trạng thái UI)

| Trạng thái | Người dùng thấy |
|---|---|
| Đang tải | Như thẻ Daily hiện tại (khung chờ có sẵn), không đổi |
| Có yếu tố gốc cá nhân | Tiêu đề và cảnh theo yếu tố; "Vì sao hôm nay?" nói yếu tố đó bằng lời thường, không thuật ngữ máy |
| Không có tiếp xúc cá nhân hợp lệ (vd chỉ ngày sinh, ngày yên) | Thẻ đứng trên sự kiện trời chung (bậc 7); không giả vờ nói về riêng người đó |
| Kệ câu của yếu tố chưa duyệt | Note như hiện tại, không lỗi |
| Lỗi tính bầu trời | Note như hiện tại; ghi lỗi không kèm dữ liệu sinh |

## Tiêu chí đạt (AC)

- **AC1:** khi công tắc bật, mỗi note có đúng một yếu tố gốc ghi trong kế hoạch note, có `version`, và
  yếu tố đó có trong kết quả của `select_daily_sky` hoặc `day_sky_events` cho đúng lá số và ngày.
- **AC2:** M1 đạt trên 1.000 người giả × 30 ngày; báo riêng cho 4 mức giờ sinh.
- **AC3:** M2 đạt: không có 2 ngày trong 7 ngày liền cùng một yếu tố gốc, trừ ngoại lệ đã nêu.
- **AC4:** M3 đạt cho người có giờ sinh chính xác.
- **AC5:** M4 đạt: không câu nào lặp trong 30 ngày, ở mọi phần của thẻ.
- **AC6:** người có giờ sinh không chắc không bao giờ nhận yếu tố cần giờ (nhà, Mặt Trăng gốc, góc
  trục). Có test cho từng mức.
- **AC7:** không có câu đoán sự kiện đời sống. Cổng nội dung Daily hiện có chạy trên mọi câu mới.
- **AC8:** công tắc tắt thì note giống hệt bản trước, từng byte, trên bộ note mẫu.
- **AC9:** không thu, không lưu thêm dữ liệu cá nhân; không ghi dữ liệu sinh hay yếu tố gốc vào nhật
  ký lỗi.
- **AC10:** lùi bản an toàn: bản API cũ hơn không vỡ khi gặp khóa yếu tố gốc (phát hành mã với công
  tắc tắt trước, giống #1399 mục 7).

## Edge cases

- Ngày có nhiều sự kiện mạnh cùng lúc (trăng non trên điểm gốc và sinh nhật): lấy theo thứ tự ưu
  tiên; yếu tố thứ hai có thể vào "Vì sao hôm nay?" nếu khác nhóm câu.
- Mặt Trăng đổi cung trong ngày: dùng cung lúc trưa (`MoonContext.observed_at`) và có thể nhắc đổi
  cung.
- Sao nghịch hành kéo dài nhiều tuần: chỉ làm gốc ở bậc 7 và tính theo luật 7 ngày, không đứng mãi.
- Người sinh đúng ngày Mặt Trời đổi cung, chỉ có ngày sinh: chỉ đọc sự kiện chung.
- Sửa ngày hoặc giờ sinh: tính lại từ lá số mới, không mang gốc cũ.
- Lá số Jyotish: giữ hành vi hiện tại.

## Kho câu cần viết (ước lượng cho PR 3)

Đơn vị: một kệ cho mỗi tổ hợp được dùng. Tổ hợp chính:
- 10 hành tinh đi × 5 góc chiếu chính × 10 sao gốc, gộp theo nhóm nghĩa (ví dụ góc chiếu thuận hay
  căng), khoảng 120 nhóm;
- Mặt Trăng đi qua 12 nhà;
- khoảng 20 sự kiện trời chung.

Mỗi kệ cần đủ câu cho 30 ngày theo tần suất gặp. Ước lượng đầu: 3 tiêu đề, 3 cảnh, 3 câu giải thích,
2 việc nhỏ, 3 cặp Lời của Lá, tức khoảng 2.000 câu. Con số này phải đo lại bằng tần suất thật từ người
giả trước khi viết. Câu dùng lại từ kho đã duyệt khi khớp nghĩa.

## Phụ thuộc và vùng file

- Máy chủ: `apps/api/app/domains/daily/` (planner, service), `sky_selection.py` và `sky_events.py`
  chỉ gọi, không đổi luật tính (đổi luật phải tăng phiên bản).
- Kho câu: `packages/content` hoặc kho hiện hành của Daily.
- Đo: `persona_report.py`, cổng lặp phát hành.
- Trùng file với #1399, #1400, #1402: xếp sau #1399 hoặc gộp kế hoạch với phiên đám mây trước khi viết
  mã.

## Kiểm tra dữ liệu và quyền riêng tư

- Dữ liệu dùng: ngày, giờ, nơi sinh đã có, chỉ để tính trong bộ nhớ, như Daily hiện tại.
- Yếu tố gốc là dữ liệu suy ra từ lá số, nằm trong kế hoạch note đã mã hóa như hiện tại. Không thêm
  nơi lưu, không gửi bên thứ ba, không thêm vào xuất dữ liệu ngoài phần note đã có.
- Không đổi câu quyền riêng tư. Nếu PR 2 cần lưu thêm thì dừng và hỏi chủ dự án (K3).

## Còn thiếu hôm nay

- Chưa có mã, chưa có câu.
- Chưa đo tần suất thật của từng tổ hợp để chốt số câu.
- Chưa thống nhất với phiên đám mây (#1399–#1402) về thứ tự gộp.
- Chưa có ảnh màn hình (không có màn mới; chỉ đổi chữ trên thẻ).
