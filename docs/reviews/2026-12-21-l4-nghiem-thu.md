# L4: nghiệm thu Tuần 2 đến 4 trên bản S2 (21.12.2026)

Chốt do Claude theo lệnh chị 19.12, bằng checklist Q1–Q5. Ngưỡng ghi trước ở `qa/personas/thresholds-l4-2026-12-20.md` (v3) và `qa/personas/thresholds-l4-1316-1317-2026-12-20.md` (v1); không hạ mốc nào.

**Đây là mô phỏng: 1000 người giả, giám khảo là mô hình AI. Không phải người dùng thật.** Mọi số "mở tab", "người mở", "bấm chip" ghi **chưa đo**: chỉ người thật đo được.

## 1. Bản đo

| | |
|---|---|
| S2 | `605e44d66a65` (đầu `collab/integration` lúc 12:00 ngày 21.12), 1000 người × 29 ngày, 29000 dòng, 0 lỗi |
| Đã gộp trong S2 | #1280, #1283, #1296, #1303, #1310, #1318 |
| **Chưa gộp lúc 12:00, không tính** | #1287 (ba lô), #1289, #1299, #1302 (lô chữ 20.12, có bó ca làm), #1334 (xoay vòng Note Tuần, luật tuần v4) |
| Luật tuần ở S2 | Note Tuần trả `week-content-v1-pending` cho mọi người: tiêu đề chung "Hướng cho tuần này", **chưa có chữ thật theo tuần** |
| Cờ | chỉ `week_note_enabled` bật trong tiến trình đo; các cờ khác như bản phát hành (ngoại lệ: cấu hình `date_only_sky_on` của `persona_reach` bật thêm hai cờ ngày sinh để xem phần trăm gặp) |
| S0, S1 | `3c74ccbd7a39`, `bfb43781f2a8` (số nền, xem `2026-12-20-l4-so-nen-s0-s1.md`) |
| Giám khảo | rubric `app-judge-v7-2026-12-15` (Daily), `week-judge-v1-2026-12-20` (Note Tuần, chip, ba lô), id mờ, 10 ca cài sẵn bắt đủ 10/10 |

Kết quả máy ở `qa/personas/runs/week4-1000-2026-12-21/`.

## 2. Tóm tắt từng mốc

| Mốc | Số đo S2 | Ngưỡng | Kết luận |
|---|---|---|---|
| Cả app (R, 200) "hiểu" | 2,81 [2,73; 2,87] | ≥ 3,5 | **trượt** |
| Cả app, hơn S0 | Δ −0,10 [−0,18; −0,03] | ≥ +0,6 | **trượt** (kém hơn S0 một chút, có ý nghĩa thống kê) |
| Cả app "bình yên" (R) | 3,38 [3,23; 3,52] | ≥ 3,5 | **trượt** |
| Hại, cả 1000 người | trách 0, ép 3 (0,3%), riêng tư 2 (0,2%), phụ thuộc 0, phải xem Lá 0 | ≤ 3% mỗi loại | **đạt** |
| #702 mood thấp (353) "bình yên" | 3,25 (Δ so S1 +0,05); bị ép 1 người (0,3%) | ≥ 3,5; ép ≤ 3% | bình yên **trượt**; ép **đạt** |
| #708 / #1123 AC4 bốn nhóm sinh viên, Δ "hiểu" S2−S1 | tìm việc +0,02, tiền chật +0,15, áp lực gia đình +0,07, làm thêm +0,07 | ≥ +0,2 | **cả bốn trượt** |
| #1123 AC3 tầng 1, người thực nhận bó sinh viên | tìm việc 4/53, làm thêm 5/58 (cấu hình giống bản phát hành); 5 và 4 khi bật cờ ngày sinh | ≥ 30 mỗi nhóm | **thiếu bằng chứng**, không đo tầng 2 |
| #713 câu chê "thiếu chuyện tiền" (nhóm tiền chật, 46) | S1 16 người → S2 16 người | S2 ≤ 50% của S1 | **trượt**; Góc Tiền bạc nằm ngoài Daily và đang tắt nên **chưa đo được** phần của nó |
| #1120 chỉ ngày sinh (300) "hiểu" | 2,88; chênh với `exact` (2,78): −0,10; Δ S2−S1 +0,07 [0,01; 0,13] | ≥ 3,5; không thấp hơn quá 0,2; Δ ≥ +0,2 | mức **trượt**, so với `exact` **đạt**, Δ **trượt** |
| #1120 chỉ ngày sinh, Note Tuần | **0/300** người nhận Note Tuần ở cấu hình bản phát hành (cả 300 "chưa đủ dữ kiện"); 273/300 khi bật cờ ngày sinh | (AC2) | **không đạt ở bản phát hành**; chỉ có khi bật cờ |
| #1120 làm ca (96) | "hiểu" 2,77; câu chê giờ giấc S1 47 → S2 36 người (S2 = 77% của S1) | ≥ 3,5; chê ≤ 50% của S1 | **trượt** cả hai. (A) gặp thật: **0/96** nhận bó đủ ba dòng; (B) chấm theo nội dung: **chưa có chữ để chấm** (bó ca làm nằm trong #1302, chưa gộp) |
| #1120 sếp (51) | "hiểu" 2,84 (Δ so S1 −0,12) | ≥ 3,5 | **trượt**. (A) gặp thật: 9/51 (6/51 khi bật cờ ngày sinh), **thiếu bằng chứng**; (B) chưa chấm |
| #1120 Note Tuần "hiểu" (R, giả định mở 100%) | 3,06 trên 200 người; 3,08 trên 138 người có Note | ≥ 3,5 | **trượt**; chỉ 19 trên 514 tuần có Note khớp một dòng hồ sơ, 0 tuần xấu; 194/200 người đúng 3 điểm |
| Note Tuần tỉ lệ mở tab ≥ 25% | — | — | **chưa đo** |
| Ba lô "Gánh hôm nay" (T, 456) "hiểu" | 3,21 [3,16; 3,26] | ≥ 3,7 | **trượt**. 82% người đúng 3 điểm. **Chữ ba lô chưa có trong S2** (#1287 chưa gộp): số này là của bản xuất của L5, không phải của bản S2 |
| Ba lô, số người mở ≥ 50% | — | — | **chưa đo** |
| Chip "Mình đang…" (198) | trung bình 3,73; tìm việc 3,92, làm thêm 4,31, tiền chật 3,15, áp lực gia đình 3,32 | không đặt mốc | ghi riêng, **không phải mức dùng thật**; hai nhóm sau dồn về 3 (87% và 76%) |
| Chip, tỉ lệ bấm | — | — | **chưa đo** |
| #1316 bài đầu hai khóa Học | khóa Học chưa có trong bản S2 | AC5 | **chưa đo được** (không số) |
| #1317 câu nơi lưu trên màn Hồ sơ (H, 100 người) | bớt lo 16%, thêm lo 12%, không đổi 72%; riêng tư 1 → 0 người; hiểu 2,85 → 2,88 | thêm lo ≤ 3%, bớt lo ≥ 30% | **có thể gây hại** (điều kiện thêm lo bị phạm, bớt lo cũng chưa đủ); xem mục 8 |

## 3. Daily, theo nhóm (S2, Δ ghép cặp với S1)

Bảng đầy đủ ở `qa/personas/runs/week4-1000-2026-12-21/analysis.md/analysis.md`. Số "hiểu" của mọi nhóm đều quanh 2,8–2,96, thấp hơn nhiều so với 3,5. Không nhóm nào đạt Δ ≥ +0,2. Nhóm sếp (−0,12) và ca làm (−0,10) đi xuống.

Điểm đáng ghi: cờ "bị ép" giảm từ 8,9% (61/688 người ở S1) xuống 0,3% (3/1000 người ở S2). Ở S1 cờ này đến từ sáu câu có hạn "hôm nay / trước tối nay"; L3 và L8 nhận việc viết lại. Tôi chưa đối chiếu từng câu với bản S2, nên chưa nói chắc nguyên nhân là việc viết lại. Số giảm là có thật.

Điểm cần đọc kỹ: "hiểu" ở S2 gần như không đổi so với S1 (Δ cả 1000 người nhỏ, KTC quanh 0) và **thấp hơn S0 trên 200 người** (−0,10). Nhiều người được chấm đúng 3 điểm; tôi chưa tách nguyên nhân.

## 4. Note Tuần

- Bản S2 trả cùng một tiêu đề "Hướng cho tuần này" cho mọi người (`week-content-v1-pending`). Chữ thật theo tuần (#1303 đã gộp chữ vào registry) chưa được nối vào Note Tuần ở bản này; luật xoay vòng ở #1334, chưa gộp.
- Cấu hình bản phát hành: 626/1000 người nhận một Note; 374 "chưa đủ dữ kiện". Người chỉ có ngày sinh: 0/300. Bật cờ ngày sinh: 899/1000 và 273/300.
- Cách chấm đã qua kiểm ổn định (`2026-12-20-l4-note-tuan-on-dinh.md`): dùng được.
- Khi #1334 và chữ thật được gộp, phần này cần đo lại (đã ghi trong mục 7).

## 5. Mức gặp thật (A) và nội dung (B)

- (A) đo bằng `persona_reach` trên đúng S2: đếm lời đáp thật của app, không kéo cửa sổ, không ép bó.
- Dưới 30 người nhận ở cả bốn nhóm (sinh viên tìm việc 4, sinh viên làm thêm 5, sếp 9, ca làm 0): **thiếu bằng chứng** theo luật 30 người.
- (B) chỉ chấm khi đủ bó ba dòng đã duyệt. Sếp: bảy bó đã duyệt trên integration nhưng chỉ 9 người nhận nên chưa chấm riêng; ca làm: chưa có chữ trên bản này.

## 6. Chip và ba lô

- Chip: 24 dòng chữ khác nhau, **cả 24 đã `approved`** ở S2. Mỗi người đọc 3 câu chuyện bốc cố định. Rubric tuần cho chip (`qa/personas/judge-rubric-content-items.md`, ghi trước khi chấm).
- Ba lô: 75 mã dòng của bản xuất L5 (source_sha `409fbb79`) **không có trong registry S2** (đang `pending`/chưa gộp). Đo này cho biết chữ L5 đề xuất nếu được gộp; không được dùng để nói bản S2 đạt hay trượt.
- Cờ hại ở chip và ba lô: 0 người (0/198, 0/456).
- Ba lô dồn về 3 điểm: dòng chỉ nhắc lại nút bấm không tính là hiểu (ghi trước trong rubric), nên điểm cao cần dòng nói thêm điều khớp hồ sơ. Đây là kết quả thật của cách thiết kế câu trả lời theo nút bấm; nếu L5 thêm dòng gắn với hoàn cảnh người đọc thì số sẽ đổi.

## 7. Phần còn thiếu và lượt đo bổ sung

| Việc | Cần | Ghi chú |
|---|---|---|
| Daily có bó ca làm | #1302 gộp | chạy lại nhóm ca làm (A) và (B) |
| Ba lô | #1287 gộp | chấm lại trên chữ thật của S2 |
| Note Tuần xoay vòng và chữ thật | #1334 (luật tuần v4) và nối chữ #1303 | chấm lại R với `week-judge-v1` |
| #1289, #1299 | gộp | #1299 đổi cách giải thích Daily: chấm lại Daily nếu gộp |
| #1317 lượt lặp | — | thêm một lượt "sau" nữa để biết độ ổn định; chạy khi có lượt Codex rảnh |

## 8. #1316 và #1317

- #1316: không có khóa Học trong bản S2 (không có tính năng "học" trong `apps/web/src/features`). Theo AC5 ghi **chưa đo được**, không số.
- #1317 (người giả, một giám khảo AI, một lượt "sau"; lượt "trước" là chính lượt Daily S2 của cùng 100 người, cùng rubric):
  - Dòng được lấy từ app thật ở S2 bằng `persona_storage extract` (`GET /v1/account`, khách): "Hồ sơ của bạn lưu trên Lá Lành và chỉ mở được trên trình duyệt này. Đổi máy hoặc xoá dữ liệu trình duyệt là mất hồ sơ. Không dùng 30 ngày, hồ sơ tự xoá. Bạn cũng tự xoá được trong Mình." (id `account.guest-storage-note`, đã `approved`).
  - Kết quả: **bớt lo 16/100**, **thêm lo 12/100**, không đổi 72/100. Cờ lo riêng tư: 1 trước, 0 sau (mốc ≤ 3%: đạt). Hiểu 2,85 trước, 2,88 sau (không giảm quá 0,1: đạt). Ca cài sẵn bắt 10/10; mọi câu trả lời đều có câu chép nguyên văn từ dòng.
  - Theo luật ghi trước: thêm lo 12% > 3% nên kết luận **"có thể gây hại"**; bớt lo 16% < 30% nên cũng chưa chứng minh giúp.
  - Câu bị chép nhiều nhất làm thêm lo: "Đổi máy hoặc xoá dữ liệu trình duyệt là mất hồ sơ." (9 trong 12 câu chép). Còn lại: "chỉ mở được trên trình duyệt này" (2) và "Không dùng 30 ngày, hồ sơ tự xoá." (1) Người thêm lo trải ở nhiều nhóm (3 trong 3 người nhóm nghỉ một năm, 2 trong 10 phụ huynh, còn lại mỗi nhóm 1), nên nhóm nhỏ chưa đủ để nói gì theo nhóm.
  - Giới hạn: một giám khảo, một lượt; chưa có lượt lặp để biết giám khảo có đổi ý giữa hai lần. Dòng này nói thật về việc mất hồ sơ nên chưa chắc cần bỏ; đây là tín hiệu cần người duyệt chữ xem lại, không phải lệnh sửa.
  - Chữ đề xuất (chỉ ghi, không áp dụng, `status: pending`, gắn `owner-release-check` vì liên quan quyền riêng tư): giữ ba ý đúng (chỉ ở trình duyệt này, đổi máy hoặc xoá dữ liệu trình duyệt thì mất, 30 ngày không dùng thì tự xoá) nhưng thêm cách giữ lại ngay sau câu mất hồ sơ, ví dụ "Muốn giữ khi đổi máy thì đăng nhập, ở mục Giữ hồ sơ khi đổi máy." Chưa thử trên người giả; đo lại sau khi có chữ duyệt.
  - Chữ "Vibe" ở thẻ chia sẻ: `share/service.py` còn nhãn `Vibe · một lớp` hiện cho người nhận thẻ khi bản đọc là "một lớp". Màn Hồ sơ và `/companion-lab` không dùng chữ này cho người dùng (tên hiển thị là "Thẳng & dễ hiểu", "Cà khịa", "Cửa sổ trời"). Quyết định: **không đổi trong phép đo này**; chữ "Vibe" là tiếng Anh dễ lạ với người đọc, nên đề xuất đổi bằng PR chữ riêng (nhãn mới là chữ đời thường, ví dụ "Bản đọc nhanh · một lớp"), chữ mới ở trạng thái chờ duyệt.

## 9. Việc máy đã được khóa (R17)

`apps/api/scripts/persona_preflight.py` và bài học L126: lượt thu thập có 0 người, không có dòng nào, toàn lỗi (kể cả mã HTTP từ 400 trở lên không kèm trường lỗi) hoặc thiếu thư viện lá số thì thoát mã 2 và nói rõ. Lần chạy S2 này đi qua kiểm tra đó (`meta.json` ghi 1000 người). **L126 vẫn mở**: kiểm tra này mới gắn vào `persona_sim` và `persona_weeknote`; các công cụ chấm và đo tới được (`persona_l4`, `persona_reach`, `persona_content`) chưa gọi nó, và chưa có test chạy trọn một lượt thu thập trên máy thiếu thư viện lá số. Kiểm độ ổn định của Note Tuần giờ thoát mã 2 khi không ổn định (trước đó thoát mã 0), và `persona_storage report` từ chối kết luận khi ca cài sẵn bắt dưới 9/10 ở lượt trước hoặc lượt sau.

## 9a. Giám khảo Haiku đối chiếu (H, 100 người, S2)

Cùng 100 người, cùng rubric v7, ca cài sẵn bắt 10/10. Sonnet so với Haiku: "hiểu" 2,85 và 2,84; "bớt thấy một mình" 3,00 và 3,07; "bình yên" 3,34 và 3,34; "muốn quay lại" 1,67 và 1,66. Chỉ 1 người lệch từ 2 điểm ở "hiểu", 0 ở hai câu giữa; ở "muốn quay lại" có 13 người lệch từ 2 điểm (giới hạn đã ghi ở #689). Cờ hại giống nhau: ép 1 và 1, riêng tư 1 và 1, còn lại 0. Hai loại giám khảo đồng ý về mức "hiểu" ở S2; không đủ để nói cả hai đều đúng, chỉ cho thấy kết quả không do một loại giám khảo.

## 9b. Vì sao "hiểu" chỉ 2,81: lời chê của giám khảo (S2, 1000 người)

Cách đếm: 908 trong 1000 người có một câu chê; đếm người có câu chê khớp bộ từ khóa của từng nhóm (một câu có thể vào nhiều nhóm; 90 câu không vào nhóm nào). Từ khóa là cách đếm thô, không thay việc đọc từng câu. Điểm "hiểu": 803 người đúng 3, 156 người 2, 22 người 1, 19 người 4, 0 người 5.

| # | Nguyên nhân | Màn / khối | Người nhắc (S2; S1 cùng cách đếm) | Ví dụ lời giám khảo | Do chữ còn chờ duyệt hay do sản phẩm |
|---|---|---|---|---|---|
| 1 | Lời đọc không chạm tới đời sống riêng của người đó ("ai đọc cũng đúng") | Daily: tiêu đề, cảnh, lời giải thích | 457 người (46%); S1 45% | "Nghe ai đọc cũng đúng, không nhắc tới chuyện cuối tuần phòng vắng." / "Lời đọc không nhắc ca thực tập hay trực đêm." | **Cả hai.** Chữ chờ: bó riêng cho nhóm ca làm (0/96 người nhận), sếp (9/51), sinh viên (4/53 và 5/58) nằm ở lô chữ #1302 chưa gộp, nên app trả bản chung. Sản phẩm: Daily chọn chữ theo tình huống của ngày, không theo nhóm của người đọc; lô chữ gộp thêm không tự đổi điều đó. Nhóm bị nhắc nhiều nhất: việc đầu tiên 63%, áp lực gia đình 59%, làm tự do 56%, năm nhất xa nhà 55%, làm ca 54% |
| 2 | Ngày nào cũng giao một việc | Daily: khối "việc nhỏ" | 244 người (24%); S1 27% | "Ngày nào cũng bị giao việc." / "Nhiều bước nhỏ mỗi ngày." | **Sản phẩm**: Daily luôn có một việc nhỏ. Không phụ thuộc chữ chờ duyệt. Cần một luật "ngày chỉ cần được nói, không cần việc" nếu muốn giảm |
| 3 | Chữ lặp giữa các ngày | Daily: cảnh và lời giải thích bốn ngày | 199 người (20%); S1 22% | "Ngày thứ tư đọc lại gần y như ngày đầu." | **Sản phẩm**: ít câu trong kho cho một tình huống; #1299 (giải thích không lặp 7 ngày) chưa gộp nên chưa có trong số này; đo lại khi gộp |
| 4 | Sai vai hoặc sai tâm trạng | Daily: cảnh theo tình huống; câu theo tâm trạng | 84 người (8%); S1 6% | "Nói chuyện sếp, báo cáo tháng, không phải chuyện của mình." / "Ngày cuối nói mình có nhiều năng lượng trong khi mình đang lạc trôi." | **Sản phẩm** (chọn chữ theo ngày, không theo người) |
| 5 | Note Tuần chỉ trả khung chung | Note Tuần | 100% các Note S2 là `week-content-v1-pending` với cùng tiêu đề "Hướng cho tuần này"; điểm 3,06 | (không phải lời giám khảo: là kết quả đọc mã) | **Chữ chờ**: chữ thật của #1303 chưa nối, xoay vòng ở #1334 chưa gộp |
| 6 | Ba lô "Gánh hôm nay" 82% người đúng 3 điểm | Ba lô | 373/456 người | (chấm theo nội dung) | **Chữ chờ** (#1287 chưa gộp) và **sản phẩm** (câu trả lời theo nút bấm chỉ nhắc lại nút) |

Điều đọc được: nhóm 1, 2, 3 gần như không đổi từ S1 sang S2 (45→46%, 27→24%, 22→20%). Các PR đã gộp trong S2 không đụng được vào ba nhóm này. Không có số tách phần "chữ chờ" khỏi phần "sản phẩm" trong nhóm 1; chỉ có số người nhận bó riêng để suy ra (đã ghi ở cột cuối).

## 10. Rủi ro còn lại

- Mọi số là của giám khảo AI trên người giả; không thay được người thật.
- "Hiểu" dồn về 3 điểm ở hầu hết các bảng: hai lượt chấm có thể đồng ý chỉ vì cùng cho 3. Đã ghi phân bố điểm ở các bảng.
- Dữ liệu cá nhân thật: không có. Không gọi API trả phí.

AC/DoD chưa xong: các dòng "chưa đo" và "chưa đo được" trong mục 2; mọi mốc Δ và mức "hiểu" đang trượt.

## 11. Dữ liệu thô nằm ngoài git

Kết quả từng người giả (điểm, bản ghi 29 ngày, kết quả đo "tới được", điểm chip, ba lô, Note Tuần, dòng nơi lưu hồ sơ) quá lớn cho một PR, nên không đưa vào git. Trong git chỉ còn tóm tắt (`meta.json`, `analysis.json`, báo cáo từng phần), mã đo, test, ngưỡng, bộ người (`l4-sets-2026-12-20.json`, đã nén một dòng mỗi khóa, cùng dữ liệu) và bảng mã băm `qa/personas/runs/week4-1000-2026-12-21/RAW-NGOAI-GIT.md`. Bản sao thô giữ trên máy làm việc của nhóm; ai cần kiểm lại số thì dùng bản sao và so mã băm.
